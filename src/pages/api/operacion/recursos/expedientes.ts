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
import { opJson } from '../../../../lib/operacion-recursos-auth';
import { getPortalSession, getPortalSessionToken, type PortalSession } from '../../../../lib/portal-auth';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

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
      const validation = validateExpedientePayload(body);
      if (!validation.ok || !validation.data) {
        return opJson(
          { ok: false, code: validation.code || 'validation_error', errors: validation.errors },
          422,
        );
      }

      if (
        !resolved.isSuperadmin &&
        resolved.actor.subjectKey !== validation.data.especialista_asignado_subject_key
      ) {
        return opJson(
          {
            ok: false,
            code: 'expediente_assignment_required',
            error: 'Solo el especialista asignado o auditoría superadmin puede preparar este expediente.',
          },
          403,
        );
      }

      const existingRes = await strapiFetch<Record<string, any>>('expedientes-acompanamiento', {
        filters: { reserva_ref: { $eq: validation.data.reserva_ref } },
        pagination: { pageSize: 1 },
      });
      const existing = existingRes.data?.[0];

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
        ...(body.derechoDocumentId ? { derecho: String(body.derechoDocumentId).trim() } : {}),
        ...(body.recursoDocumentId ? { recurso: String(body.recursoDocumentId).trim() } : {}),
        ...(body.proyectoUsuarioDocumentId
          ? { proyecto_usuario: String(body.proyectoUsuarioDocumentId).trim() }
          : {}),
        ...(body.hitoProyectoDocumentId
          ? { hito_proyecto: String(body.hitoProyectoDocumentId).trim() }
          : {}),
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
