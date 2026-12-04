import type { APIRoute } from 'astro';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import { normalizeExternalPracticeEvent } from '../../../../lib/kh-ecosistema-core.mjs';
import { generateMilestoneCode, generateProjectCode } from '../../../../lib/kh-projects-core.mjs';
import { resolveStudentIdentity } from '../../../../lib/kh-projects-loader';
import { emitLearningEvent } from '../../../../lib/kh-xapi';
import { upsertEstudiante } from '../../../../lib/portal-auth';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

function resolveEcosystemSecret(source: string): string {
  if (source === 'iwagranja_app') {
    return (
      process.env.FORMACION_IWAGRANJA_SSO_SECRET ||
      process.env.FORMACION_ECOSISTEMA_HMAC_SECRET ||
      ''
    ).trim();
  }
  if (source === 'espacios_plus') {
    return (
      process.env.FORMACION_ESPACIOS_HMAC_SECRET ||
      process.env.FORMACION_RESERVAS_HMAC_SECRET ||
      process.env.FORMACION_ECOSISTEMA_HMAC_SECRET ||
      ''
    ).trim();
  }
  return '';
}

export const POST: APIRoute = async ({ request }) => {
  const rawBody = await request.text();
  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody || '{}');
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const normalized = normalizeExternalPracticeEvent(body);
  if (!normalized.ok) {
    return json({ ok: false, error: normalized.error }, 400);
  }
  const ev = normalized.value;
  const secret = resolveEcosystemSecret(ev.origen);
  const url = new URL(request.url);
  const sigCheck = verifyCanonicalRequest({
    secret,
    timestampHeader: request.headers.get('x-formacion-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature'),
    method: request.method,
    pathAndQuery: `${url.pathname}${url.search}`,
    rawBody,
  });
  if (!sigCheck.ok) {
    return json({ ok: false, error: `Firma HMAC inválida: ${sigCheck.reason}` }, 401);
  }

  try {
    // 1. Idempotencia por eventId en eventos-inbox
    const existingInbox = await strapiFetch<Record<string, any>>('eventos-inbox', {
      filters: { event_id: { $eq: ev.eventId } },
      pagination: { pageSize: 1 },
    });
    if (existingInbox.data?.[0]?.documentId) {
      return json({
        ok: true,
        duplicate: true,
        eventId: ev.eventId,
      });
    }

    // 2. Resolver identidad estable del estudiante sin romper IDs externos
    let resolved = await resolveStudentIdentity({
      subjectKey: ev.cliente.subjectKey,
      email: ev.cliente.email,
    });

    if (!resolved.estudiante && ev.cliente.email) {
      const est = await upsertEstudiante({
        email: ev.cliente.email,
        nombre: ev.cliente.nombre,
        iwagranjaUserId: ev.cliente.iwagranjaUserId,
        reservasClienteId: ev.cliente.reservasClienteId,
      });
      resolved = await resolveStudentIdentity({
        estudianteDocumentId: est.documentId,
        email: est.email,
      });
    }

    if (!resolved.estudianteDocumentId || !resolved.subjectKey) {
      return json({ ok: false, error: 'No fue posible resolver o crear la identidad del usuario en Formación.' }, 422);
    }

    let linkedProyectoDocId: string | null = null;
    let linkedHitoDocId: string | null = null;
    let linkedEntregaDocId: string | null = null;
    let linkedRecursoDocId: string | null = null;

    if (ev.recursoSlug) {
      const recRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        filters: { slug: { $eq: ev.recursoSlug } },
        pagination: { pageSize: 1 },
      });
      linkedRecursoDocId = recRes.data?.[0]?.documentId || null;
      if (!linkedRecursoDocId && ev.recursoSlug.startsWith('iwg-ruta-')) {
        const flagshipRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
          status: 'published',
          filters: { slug: { $eq: 'escuela-operacion-iwagranja' } },
          pagination: { pageSize: 1 },
        });
        linkedRecursoDocId = flagshipRes.data?.[0]?.documentId || null;
      }
    }

    // 3. Vincular / completar hito de proyecto personal si aplica
    if (ev.proyectoCodigo || ev.hitoCodigo) {
      let targetProyecto: Record<string, any> | null = null;
      if (ev.proyectoCodigo) {
        const pryRes = await strapiFetch<Record<string, any>>('proyectos-usuario', {
          filters: {
            codigo: { $eq: ev.proyectoCodigo },
            subject_key: { $eq: resolved.subjectKey },
          },
          populate: ['hitos'],
          pagination: { pageSize: 1 },
        });
        targetProyecto = pryRes.data?.[0] || null;
      }

      if (!targetProyecto && ev.recursoSlug) {
        const pryCode = generateProjectCode();
        const createdPry = await strapiCreate<Record<string, any>>('proyectos-usuario', {
          codigo: pryCode,
          subject_key: resolved.subjectKey,
          titulo: `Aplicación desde ${ev.origen === 'iwagranja_app' ? 'IwaGranja' : 'Espacios Plus'}`,
          dominio: ev.origen === 'iwagranja_app' ? 'granja' : 'carpinteria_espacios',
          estado: 'activo',
          fecha_inicio: ev.occurredAt,
          seguimiento_dias_json: [30, 60, 90],
          estudiante: resolved.estudianteDocumentId,
          ...(linkedRecursoDocId ? { recurso: linkedRecursoDocId } : {}),
        });
        targetProyecto = { ...createdPry.data, hitos: [] };
      }

      if (targetProyecto?.documentId) {
        linkedProyectoDocId = targetProyecto.documentId;
        const matchingHito = (targetProyecto.hitos || []).find(
          (h: any) =>
            (ev.hitoCodigo && h.codigo === ev.hitoCodigo) ||
            (h.external_ref && h.external_ref === ev.externalPracticeRef),
        );
        if (matchingHito?.documentId) {
          await strapiUpdate('hitos-proyecto', matchingHito.documentId, {
            estado: 'completado',
            completado_at: ev.occurredAt,
            app_origen: ev.origen,
            external_ref: ev.externalPracticeRef,
            notas_avance: ev.evidenciaTexto,
          });
          linkedHitoDocId = matchingHito.documentId;
        } else {
          const hitCreated = await strapiCreate<Record<string, any>>('hitos-proyecto', {
            codigo: generateMilestoneCode(),
            subject_key: resolved.subjectKey,
            titulo: `Práctica verificada (${ev.externalPracticeRef})`,
            estado: 'completado',
            completado_at: ev.occurredAt,
            app_origen: ev.origen,
            external_ref: ev.externalPracticeRef,
            notas_avance: ev.evidenciaTexto,
            orden: Array.isArray(targetProyecto.hitos) ? targetProyecto.hitos.length + 1 : 1,
            proyecto: targetProyecto.documentId,
          });
          linkedHitoDocId = hitCreated.data?.documentId || null;
        }
      }
    }

    // 4. Vincular entrega-practica de lección si el usuario tiene matrícula activa en programa + lección
    if (ev.programaSlug && ev.leccionSlug) {
      const matRes = await strapiFetch<Record<string, any>>('matriculas', {
        filters: {
          estudiante: { documentId: { $eq: resolved.estudianteDocumentId } },
          programa: { slug: { $eq: ev.programaSlug } },
          estado: { $in: ['activa', 'completada'] },
        },
        populate: ['programa.modulos.lecciones'],
        pagination: { pageSize: 1 },
      });
      const mat = matRes.data?.[0];
      const leccion = mat?.programa?.modulos
        ?.flatMap((m: any) => m.lecciones || [])
        ?.find((l: any) => l.slug === ev.leccionSlug || l.external_lesson_key === ev.leccionSlug);

      if (mat?.documentId && leccion?.documentId) {
        const existingEnt = await strapiFetch<Record<string, any>>('entregas-practicas', {
          filters: {
            external_practice_ref: { $eq: ev.externalPracticeRef },
            origen: { $eq: ev.origen },
            matricula: { documentId: { $eq: mat.documentId } },
          },
          pagination: { pageSize: 1 },
        });
        const entRow = existingEnt.data?.[0];
        if (entRow?.documentId) {
          linkedEntregaDocId = entRow.documentId;
        } else {
          const entCreated = await strapiCreate<Record<string, any>>('entregas-practicas', {
            matricula: mat.documentId,
            leccion: leccion.documentId,
            origen: ev.origen,
            evidencia_texto: ev.evidenciaTexto,
            error_observado_emt: ev.errorObservadoEmt,
            reflexion_metacognitiva: ev.reflexionMetacognitiva,
            external_practice_ref: ev.externalPracticeRef,
            privacidad: 'privada_titular',
            estado_revision: 'pendiente',
            ...(linkedProyectoDocId ? { proyecto: linkedProyectoDocId } : {}),
            ...(linkedHitoDocId ? { hito: linkedHitoDocId } : {}),
            metadata_json: {
              originPracticeDedup: ev.originPracticeDedup,
              eventId: ev.eventId,
              ...(ev.metadata || {}),
            },
          });
          linkedEntregaDocId = entCreated.data?.documentId || null;
        }
      }
    }

    // 5. Registrar inbox idempotente + evento xAPI verified_field_check
    await strapiCreate('eventos-inbox', {
      event_id: ev.eventId,
      origen: ev.origen === 'iwagranja_app' ? 'iwagranja' : 'reservas',
      tipo_evento: 'ecosistema.practice_verified',
      referencia: ev.externalPracticeRef,
      estado: 'procesado',
      payload_resumen_json: {
        origen: ev.origen,
        externalPracticeRef: ev.externalPracticeRef,
        originPracticeDedup: ev.originPracticeDedup,
        linkedProyectoDocId,
        linkedHitoDocId,
        linkedEntregaDocId,
      },
      procesado_at: new Date().toISOString(),
    });

    await emitLearningEvent({
      actorSubjectKey: resolved.subjectKey,
      verb: 'verified_field_check',
      objectType: linkedHitoDocId
        ? 'hito-proyecto'
        : linkedEntregaDocId
          ? 'entrega-practica'
          : 'recurso-conocimiento',
      objectId: linkedHitoDocId || linkedEntregaDocId || ev.recursoSlug || ev.externalPracticeRef,
      objectSlug: ev.recursoSlug || ev.programaSlug || ev.proyectoCodigo || ev.externalPracticeRef,
      marcaSlug: ev.origen === 'iwagranja_app' ? 'iwage-granja' : 'espacios-plus',
      channel: ev.origen,
      result: {
        externalPracticeRef: ev.externalPracticeRef,
        completed: true,
      },
      estudianteDocumentId: resolved.estudianteDocumentId,
      recursoDocumentId: linkedRecursoDocId,
      proyectoDocumentId: linkedProyectoDocId,
    });

    return json({
      ok: true,
      duplicate: false,
      eventId: ev.eventId,
      subjectKey: resolved.subjectKey,
      linkedProyectoDocId,
      linkedHitoDocId,
      linkedEntregaDocId,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error procesando práctica del ecosistema' }, 500);
  }
};
