import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import { getAdminSession, getAdminSessionToken, type OperatorSession } from '../../../../lib/auth';
import { recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import {
  buildExpedienteAuditEntry,
  evaluateSessionClosure,
  projectExpedienteForActor,
  validateExpedientePayload,
} from '../../../../lib/kh11-expediente-core.mjs';
import { callReservasPrepaidBooking } from '../../../../lib/kh11-reservas-client';
import { evaluateHabilitacionEligibility } from '../../../../lib/kh11-specialists-core.mjs';
import { opJson } from '../../../../lib/operacion-recursos-auth';
import { getPortalSession, getPortalSessionToken, type PortalSession } from '../../../../lib/portal-auth';
import { strapiCreate, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../../lib/strapi';

function buildExpedienteCode() {
  return `EXP-${new Date().getUTCFullYear()}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function resolveActor(
  opSession: OperatorSession | null,
  portalSession: PortalSession | null,
  auditReason: string,
) {
  if (opSession) {
    const isSuperadmin =
      opSession.role === 'superadmin' ||
      (Array.isArray(opSession.editorialRoles) && opSession.editorialRoles.includes('superadmin'));
    const verifiedSubject =
      (typeof (opSession as any).subjectKey === 'string' && (opSession as any).subjectKey.trim()) ||
      (portalSession?.subjectKey ? String(portalSession.subjectKey).trim() : '') ||
      (opSession.username ? `op:${opSession.username.trim()}` : '');

    return {
      isSuperadmin,
      actor: {
        role: opSession.role,
        editorialRoles: opSession.editorialRoles,
        username: opSession.username,
        subjectKey: verifiedSubject,
        auditReason,
      },
    };
  }

  if (portalSession?.subjectKey) {
    return {
      isSuperadmin: false,
      actor: {
        role: 'portal',
        editorialRoles: [],
        subjectKey: String(portalSession.subjectKey).trim(),
        auditReason: '',
      },
    };
  }

  return null;
}

async function validateProjectAndMilestoneOwnership(input: {
  proyectoDocId: string;
  hitoDocId: string;
  beneficiarioSubjectKey: string;
}): Promise<{ ok: true } | { ok: false; status: number; code: string; error: string }> {
  const benef = input.beneficiarioSubjectKey.trim();

  if (input.proyectoDocId) {
    try {
      const proyRes = await strapiFetchOne<Record<string, any>>('proyectos-usuario', input.proyectoDocId);
      const proy = proyRes?.data;
      if (!proy || String(proy.subject_key || '').trim() !== benef) {
        return {
          ok: false,
          status: 403,
          code: 'unauthorized_project_reference',
          error: 'El proyecto referido no existe o no pertenece al beneficiario de este expediente.',
        };
      }
    } catch {
      return {
        ok: false,
        status: 403,
        code: 'unauthorized_project_reference',
        error: 'El proyecto referido no pudo verificarse o no pertenece al beneficiario.',
      };
    }
  }

  if (input.hitoDocId) {
    try {
      const hitoRes = await strapiFetchOne<Record<string, any>>('hitos-proyecto', input.hitoDocId, {
        populate: ['proyecto'],
      });
      const hito = hitoRes?.data;
      const hitoOwner = String(hito?.subject_key || hito?.proyecto?.subject_key || '').trim();
      const parentProyId = String(hito?.proyecto?.documentId || '').trim();
      if (!hito || hitoOwner !== benef || (input.proyectoDocId && parentProyId && parentProyId !== input.proyectoDocId)) {
        return {
          ok: false,
          status: 403,
          code: 'unauthorized_milestone_reference',
          error: 'El hito referido no pertenece al beneficiario o al proyecto indicado.',
        };
      }
    } catch {
      return {
        ok: false,
        status: 403,
        code: 'unauthorized_milestone_reference',
        error: 'El hito referido no pudo verificarse o no pertenece al beneficiario.',
      };
    }
  }

  return { ok: true };
}

async function validateReferencedEvidencesOwnership(
  evidenciasRaw: unknown,
  beneficiarioSubjectKey: string,
): Promise<{ ok: true } | { ok: false; status: number; code: string; error: string }> {
  if (!Array.isArray(evidenciasRaw)) return { ok: true };
  const benef = beneficiarioSubjectKey.trim();

  for (let i = 0; i < evidenciasRaw.length; i += 1) {
    const ev = evidenciasRaw[i];
    if (!ev || typeof ev !== 'object') continue;
    const entregaDocId = String(ev.entregaDocumentId || ev.entrega_document_id || '').trim();
    const contribDocId = String(ev.contribucionDocumentId || ev.contribucion_document_id || '').trim();

    if (entregaDocId) {
      try {
        const entRes = await strapiFetchOne<Record<string, any>>('entregas-practicas', entregaDocId, {
          populate: ['proyecto_usuario', 'matricula', 'matricula.estudiante'],
        });
        const ent = entRes?.data;
        const owner = String(
          ent?.subject_key ||
            ent?.actor_subject_key ||
            ent?.proyecto_usuario?.subject_key ||
            ent?.matricula?.subject_key ||
            ent?.matricula?.estudiante?.subject_key ||
            '',
        ).trim();
        if (!ent || !owner || owner !== benef) {
          return {
            ok: false,
            status: 403,
            code: 'unauthorized_evidence_reference',
            error: `La entrega práctica ${entregaDocId} no pertenece al beneficiario del expediente.`,
          };
        }
      } catch {
        return {
          ok: false,
          status: 403,
          code: 'unauthorized_evidence_reference',
          error: `No se pudo verificar titularidad de la entrega ${entregaDocId}.`,
        };
      }
    }

    if (contribDocId) {
      try {
        const contribRes = await strapiFetchOne<Record<string, any>>('contribuciones-comunidad', contribDocId, {
          populate: ['proyecto_usuario'],
        });
        const contrib = contribRes?.data;
        const owner = String(
          contrib?.actor_subject_key ||
            contrib?.subject_key ||
            contrib?.proyecto_usuario?.subject_key ||
            '',
        ).trim();
        if (!contrib || !owner || owner !== benef) {
          return {
            ok: false,
            status: 403,
            code: 'unauthorized_evidence_reference',
            error: `La contribución ${contribDocId} no pertenece al beneficiario del expediente.`,
          };
        }
      } catch {
        return {
          ok: false,
          status: 403,
          code: 'unauthorized_evidence_reference',
          error: `No se pudo verificar titularidad de la contribución ${contribDocId}.`,
        };
      }
    }
  }

  return { ok: true };
}

export const GET: APIRoute = async ({ request, url }) => {
  const [opSession, portalSession] = await Promise.all([
    getAdminSession(getAdminSessionToken(request.headers.get('cookie'))),
    getPortalSession(getPortalSessionToken(request.headers.get('cookie'))),
  ]);

  const auditReason = (
    request.headers.get('x-audit-reason') ||
    url.searchParams.get('auditReason') ||
    ''
  ).trim();

  const resolved = resolveActor(opSession, portalSession, auditReason);
  if (!resolved) {
    return opJson({ ok: false, error: 'Unauthorized' }, 401);
  }

  if (resolved.isSuperadmin && !auditReason) {
    return opJson(
      {
        ok: false,
        code: 'audit_reason_required',
        error: 'El acceso administrativo a expedientes requiere motivo de auditoría explícito.',
      },
      403,
    );
  }

  const documentId = (url.searchParams.get('documentId') || '').trim();
  const reservaRef = (url.searchParams.get('reservaRef') || '').trim();
  const codigo = (url.searchParams.get('codigo') || '').trim();

  try {
    const filters: Record<string, any> = {};
    if (documentId) filters.documentId = { $eq: documentId };
    if (reservaRef) filters.reserva_ref = { $eq: reservaRef };
    if (codigo) filters.codigo = { $eq: codigo };

    const res = await strapiFetch<Record<string, any>>('expedientes-acompanamiento', {
      ...(Object.keys(filters).length > 0 ? { filters } : {}),
      populate: ['recurso', 'recurso.marca', 'derecho', 'proyecto_usuario', 'hito_proyecto'],
      sort: ['updatedAt:desc'],
      pagination: { pageSize: 100 },
    });

    const items = res.data || [];

    if ((documentId || reservaRef || codigo) && items.length === 1) {
      const projection = projectExpedienteForActor({
        expediente: items[0],
        actor: resolved.actor,
      });
      if (!projection.allowed) {
        return opJson(
          { ok: false, code: projection.code, error: projection.error },
          projection.status || 403,
        );
      }

      if (projection.scope === 'superadmin_audit') {
        await recordGovernanceAudit({
          accion: 'expediente_audit_read',
          recursoSlug: items[0]?.recurso?.slug || 'acompanamiento',
          marcaSlug: items[0]?.recurso?.marca?.slug || 'iwage_hub',
          actor: resolved.actor.username || resolved.actor.subjectKey,
          detalles: { reservaRef: items[0]?.reserva_ref, motivo: auditReason },
        });
      }

      return opJson({ ok: true, scope: projection.scope, expedientes: [projection.data] });
    }

    const visible: Array<Record<string, any>> = [];
    for (const exp of items) {
      const projection = projectExpedienteForActor({
        expediente: exp,
        actor: resolved.actor,
      });
      if (projection.allowed && projection.data) {
        visible.push(projection.data);
      }
    }

    if (resolved.isSuperadmin && visible.length > 0) {
      await recordGovernanceAudit({
        accion: 'expediente_audit_read',
        recursoSlug: 'acompanamiento',
        marcaSlug: 'iwage_hub',
        actor: resolved.actor.username || resolved.actor.subjectKey,
        detalles: { count: visible.length, motivo: auditReason },
      });
    }

    return opJson({ ok: true, expedientes: visible });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando expedientes.' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const [opSession, portalSession] = await Promise.all([
    getAdminSession(getAdminSessionToken(request.headers.get('cookie'))),
    getPortalSession(getPortalSessionToken(request.headers.get('cookie'))),
  ]);

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const auditReason = String(
    request.headers.get('x-audit-reason') || body.auditReason || '',
  ).trim();

  const resolved = resolveActor(opSession, portalSession, auditReason);
  if (!resolved) {
    return opJson({ ok: false, error: 'Unauthorized' }, 401);
  }

  if (resolved.isSuperadmin && !auditReason) {
    return opJson(
      {
        ok: false,
        code: 'audit_reason_required',
        error: 'La operación administrativa sobre un expediente requiere motivo de auditoría explícito.',
      },
      403,
    );
  }

  const action = String(body.action || 'preparar').trim().toLowerCase();

  try {
    if (action === 'preparar') {
      const reservaRef = String(body.reserva_ref ?? body.reservaRef ?? '').trim();
      if (!reservaRef) {
        return opJson(
          {
            ok: false,
            code: 'missing_reserva_ref',
            errors: ['reserva_ref es obligatorio para resolver fuentes autorizadas del expediente.'],
          },
          422,
        );
      }

      // 1. Resolver reserva efectiva autorizada en Reservas
      const resQuery = await callReservasPrepaidBooking({
        action: 'consultar',
        codigo: reservaRef,
        cerrarSiAusente: false,
      });
      const reservation = resQuery.data?.reservation;
      if (
        resQuery.httpStatus < 200 ||
        resQuery.httpStatus >= 300 ||
        !resQuery.data?.ok ||
        !reservation ||
        resQuery.data?.status === 'not_found' ||
        resQuery.data?.status === 'closed_absent'
      ) {
        return opJson(
          {
            ok: false,
            code: 'reservation_not_found',
            error: 'La reserva referenciada no existe o no está vigente en Reservas.',
          },
          404,
        );
      }

      const reservationDerechoId = String(reservation.derecho_id || '').trim();
      const reservationBeneficiary = String(reservation.beneficiario_subject_key || '').trim();
      const reservationProvider = String(reservation.prestador_operativo_id || '').trim();
      if (!reservationDerechoId || !reservationBeneficiary || !reservationProvider) {
        return opJson(
          {
            ok: false,
            code: 'reservation_incomplete_authority',
            error: 'La reserva no contiene derecho, beneficiario o prestador autorizados.',
          },
          409,
        );
      }

      // 2. Resolver derecho y servicio autorizados en Strapi
      let derecho: Record<string, any> | undefined;
      try {
        const derechoRes = await strapiFetchOne<Record<string, any>>(
          'derechos-acompanamiento',
          reservationDerechoId,
          { populate: ['recurso'] },
        );
        derecho = derechoRes?.data;
      } catch {
        derecho = undefined;
      }
      if (!derecho) {
        return opJson(
          {
            ok: false,
            code: 'entitlement_not_found',
            error: 'El derecho de acompañamiento de esta reserva no existe.',
          },
          404,
        );
      }

      const authoritativeBeneficiaryKey = String(derecho.beneficiario_subject_key || '').trim();
      if (!authoritativeBeneficiaryKey || authoritativeBeneficiaryKey !== reservationBeneficiary) {
        return opJson(
          {
            ok: false,
            code: 'entitlement_reservation_mismatch',
            error: 'Inconsistencia entre el titular del derecho y el beneficiario de la reserva.',
          },
          409,
        );
      }

      const authoritativeDerechoId = String(derecho.documentId || reservationDerechoId).trim();
      const authoritativeRecursoId = String(derecho.recurso?.documentId || '').trim() || null;

      // 3. Resolver especialista habilitado autorizado para el prestador de la reserva
      const habRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
        filters: {
          prestador_operativo_id: { $eq: reservationProvider },
          estado: { $eq: 'activa' },
        },
        populate: ['recurso'],
        pagination: { pageSize: 20 },
      });
      const subtipo =
        derecho.recurso?.acompanamiento_json?.subtipo || derecho.recurso?.subtipo || null;
      const eligibleHab = (habRes.data || []).find((h) => {
        const check = evaluateHabilitacionEligibility(h, {
          recursoId: authoritativeRecursoId,
          subtipo,
          modalidad: reservation.modalidad || null,
          now: new Date(),
        });
        return check.eligible;
      });
      if (!eligibleHab?.especialista_subject_key) {
        return opJson(
          {
            ok: false,
            code: 'specialist_not_enabled',
            error: 'El prestador de la reserva no cuenta con habilitación activa para preparar este expediente.',
          },
          403,
        );
      }
      const authoritativeSpecialistKey = String(eligibleHab.especialista_subject_key).trim();

      // 4. Rechazar manipulaciones o reasignaciones declaradas por el cliente
      const declaredBenef = String(body.beneficiario_subject_key ?? body.beneficiarioSubjectKey ?? '').trim();
      if (declaredBenef && declaredBenef !== authoritativeBeneficiaryKey) {
        return opJson(
          {
            ok: false,
            code: 'expediente_beneficiary_mismatch',
            error: 'El beneficiario declarado no coincide con el titular autorizado de la reserva.',
          },
          403,
        );
      }
      const declaredSpecialist = String(
        body.especialista_asignado_subject_key ?? body.especialistaAsignadoSubjectKey ?? '',
      ).trim();
      if (declaredSpecialist && declaredSpecialist !== authoritativeSpecialistKey) {
        return opJson(
          {
            ok: false,
            code: 'expediente_reassignment_forbidden',
            error: 'No se permite reasignar implícitamente el especialista autorizado por la reserva.',
          },
          403,
        );
      }
      const declaredDerecho = String(body.derechoDocumentId ?? body.derecho_document_id ?? '').trim();
      if (declaredDerecho && declaredDerecho !== authoritativeDerechoId) {
        return opJson(
          {
            ok: false,
            code: 'expediente_entitlement_mismatch',
            error: 'El derecho declarado no coincide con el derecho de la reserva.',
          },
          403,
        );
      }
      const declaredRecurso = String(body.recursoDocumentId ?? body.recurso_document_id ?? '').trim();
      if (declaredRecurso && authoritativeRecursoId && declaredRecurso !== authoritativeRecursoId) {
        return opJson(
          {
            ok: false,
            code: 'expediente_resource_mismatch',
            error: 'El servicio declarado no coincide con el recurso del derecho autorizado.',
          },
          403,
        );
      }

      // 5. Verificar autorización de acceso/creación sobre el expediente existente o nuevo
      const existingRes = await strapiFetch<Record<string, any>>('expedientes-acompanamiento', {
        filters: { reserva_ref: { $eq: reservaRef } },
        pagination: { pageSize: 1 },
      });
      const existing = existingRes.data?.[0];

      if (existing) {
        const accessCheck = projectExpedienteForActor({
          expediente: existing,
          actor: resolved.actor,
        });
        if (!accessCheck.allowed || accessCheck.scope === 'beneficiario') {
          return opJson(
            {
              ok: false,
              code: accessCheck.code || 'expediente_assignment_required',
              error: accessCheck.error || 'No tienes autorización para modificar este expediente.',
            },
            accessCheck.status || 403,
          );
        }
        if (
          String(existing.especialista_asignado_subject_key || '').trim() !== authoritativeSpecialistKey ||
          String(existing.beneficiario_subject_key || '').trim() !== authoritativeBeneficiaryKey
        ) {
          return opJson(
            {
              ok: false,
              code: 'expediente_reassignment_forbidden',
              error: 'El expediente ya existente no admite reasignación implícita de sus titulares.',
            },
            403,
          );
        }
      } else if (!resolved.isSuperadmin && resolved.actor.subjectKey !== authoritativeSpecialistKey) {
        return opJson(
          {
            ok: false,
            code: 'expediente_assignment_required',
            error: 'Solo el especialista asignado en la reserva o auditoría superadmin puede preparar este expediente.',
          },
          403,
        );
      }

      // 6. Validar titularidad de proyecto, hito y evidencias
      const proyectoUsuarioDocumentId = String(
        body.proyectoUsuarioDocumentId ?? body.proyecto_usuario ?? '',
      ).trim();
      const hitoProyectoDocumentId = String(
        body.hitoProyectoDocumentId ?? body.hito_proyecto ?? '',
      ).trim();

      const ownershipCheck = await validateProjectAndMilestoneOwnership({
        proyectoDocId: proyectoUsuarioDocumentId,
        hitoDocId: hitoProyectoDocumentId,
        beneficiarioSubjectKey: authoritativeBeneficiaryKey,
      });
      if (!ownershipCheck.ok) {
        return opJson(
          { ok: false, code: ownershipCheck.code, error: ownershipCheck.error },
          ownershipCheck.status,
        );
      }

      const evCheck = await validateReferencedEvidencesOwnership(
        body.evidencias_autorizadas_json ?? body.evidenciasAutorizadasJson,
        authoritativeBeneficiaryKey,
      );
      if (!evCheck.ok) {
        return opJson({ ok: false, code: evCheck.code, error: evCheck.error }, evCheck.status);
      }

      // 7. Validar payload imponiendo identidades autoritativas del servidor
      const validation = validateExpedientePayload({
        ...body,
        reserva_ref: reservaRef,
        operacion_id: String(reservation.operacion_id || '').trim() || null,
        beneficiario_subject_key: authoritativeBeneficiaryKey,
        especialista_asignado_subject_key: authoritativeSpecialistKey,
      });
      if (!validation.ok || !validation.data) {
        return opJson(
          { ok: false, code: validation.code || 'validation_error', errors: validation.errors },
          422,
        );
      }

      const auditEntry = buildExpedienteAuditEntry({
        actor: resolved.actor,
        action: existing ? 'preparar_update' : 'preparar_create',
        scope: resolved.isSuperadmin ? 'superadmin_audit' : 'especialista_asignado',
        reason: auditReason || 'Preparación pedagógica',
      });

      const prevAudit = Array.isArray(existing?.auditoria_accesos_json)
        ? existing.auditoria_accesos_json
        : [];

      const payload: Record<string, any> = {
        ...validation.data,
        codigo: existing?.codigo || validation.data.codigo || buildExpedienteCode(),
        derecho: authoritativeDerechoId,
        ...(authoritativeRecursoId ? { recurso: authoritativeRecursoId } : {}),
        ...(proyectoUsuarioDocumentId ? { proyecto_usuario: proyectoUsuarioDocumentId } : {}),
        ...(hitoProyectoDocumentId ? { hito_proyecto: hitoProyectoDocumentId } : {}),
        auditoria_accesos_json: [...prevAudit, auditEntry],
      };

      const saved = existing?.documentId
        ? await strapiUpdate<Record<string, any>>('expedientes-acompanamiento', existing.documentId, payload)
        : await strapiCreate<Record<string, any>>('expedientes-acompanamiento', payload);

      const projection = projectExpedienteForActor({
        expediente: saved.data,
        actor: resolved.actor,
      });

      return opJson(
        { ok: true, expediente: projection.data },
        existing ? 200 : 201,
      );
    }

    if (action === 'cerrar') {
      const documentId = String(body.documentId || '').trim();
      const reservaRef = String(body.reservaRef || body.reserva_ref || '').trim();
      if (!documentId && !reservaRef) {
        return opJson({ ok: false, error: 'documentId o reservaRef requerido para cerrar.' }, 400);
      }

      const existingRes = await strapiFetch<Record<string, any>>('expedientes-acompanamiento', {
        filters: documentId ? { documentId: { $eq: documentId } } : { reserva_ref: { $eq: reservaRef } },
        populate: ['recurso', 'recurso.marca', 'proyecto_usuario', 'hito_proyecto'],
        pagination: { pageSize: 1 },
      });
      const existing = existingRes.data?.[0];
      if (!existing) {
        return opJson({ ok: false, error: 'Expediente no encontrado.' }, 404);
      }

      const accessCheck = projectExpedienteForActor({
        expediente: existing,
        actor: resolved.actor,
      });
      if (!accessCheck.allowed) {
        return opJson(
          { ok: false, code: accessCheck.code, error: accessCheck.error },
          accessCheck.status || 403,
        );
      }
      if (accessCheck.scope === 'beneficiario') {
        return opJson(
          {
            ok: false,
            code: 'specialist_assignment_required',
            error: 'El beneficiario no puede registrar cierres de prestación.',
          },
          403,
        );
      }

      const ownershipCheck = await validateProjectAndMilestoneOwnership({
        proyectoDocId: String(body.proyectoUsuarioDocumentId ?? body.proyecto_usuario ?? '').trim(),
        hitoDocId: String(body.hitoProyectoDocumentId ?? body.hito_proyecto ?? '').trim(),
        beneficiarioSubjectKey: String(existing.beneficiario_subject_key || '').trim(),
      });
      if (!ownershipCheck.ok) {
        return opJson(
          { ok: false, code: ownershipCheck.code, error: ownershipCheck.error },
          ownershipCheck.status,
        );
      }

      const closure = evaluateSessionClosure({
        expediente: existing,
        closureInput: body,
      });
      if (!closure.ok || !closure.patch) {
        return opJson({ ok: false, code: closure.code, error: closure.error }, 422);
      }

      const auditEntry = buildExpedienteAuditEntry({
        actor: resolved.actor,
        action: 'cerrar_prestacion',
        scope: accessCheck.scope || 'especialista_asignado',
        reason: auditReason || 'Cierre pedagógico de sesión',
      });
      const prevAudit = Array.isArray(existing.auditoria_accesos_json)
        ? existing.auditoria_accesos_json
        : [];

      const updated = await strapiUpdate<Record<string, any>>(
        'expedientes-acompanamiento',
        existing.documentId,
        {
          ...closure.patch,
          auditoria_accesos_json: [...prevAudit, auditEntry],
        },
      );

      await recordGovernanceAudit({
        accion: 'expediente_cerrar_prestacion',
        recursoSlug: existing?.recurso?.slug || 'acompanamiento',
        marcaSlug: existing?.recurso?.marca?.slug || 'iwage_hub',
        actor: resolved.actor.username || resolved.actor.subjectKey,
        detalles: {
          reservaRef: existing.reserva_ref,
          competenciaEmitida: closure.patch.competencia_emitida,
        },
      });

      const projection = projectExpedienteForActor({
        expediente: updated.data,
        actor: resolved.actor,
      });

      return opJson({ ok: true, expediente: projection.data });
    }

    return opJson({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error procesando expediente.' }, 500);
  }
};
