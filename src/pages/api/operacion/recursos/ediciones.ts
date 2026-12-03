import type { APIRoute } from 'astro';
import { computeEditionCapacitySnapshot, validateAndBuildRecursoEdicionPayload } from '../../../../lib/kh-events-core.mjs';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../lib/kh-resource-loader';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { resolveReservasRecursoSlug, syncRecursoToReservas } from '../../../../lib/reservas-sync';
import { strapiCreate, strapiDelete, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../../lib/strapi';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');

async function findCodigoOwner(codigo: string): Promise<string | null> {
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      filters: { codigo: { $eq: codigo } },
      fields: ['documentId', 'codigo'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'draft',
      filters: { codigo: { $eq: codigo } },
      fields: ['documentId', 'codigo'],
      pagination: { pageSize: 1 },
    }),
  ]);
  const hit = pubRes.data?.[0] || draftRes.data?.[0] || null;
  return hit?.documentId || null;
}

async function fetchLiveAvailabilitySlots(recursoSlug: string | null): Promise<Array<Record<string, any>>> {
  if (!recursoSlug) return [];
  try {
    const manana = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const hasta = new Date(manana.getTime() + 60 * 24 * 60 * 60 * 1000);
    const res = await fetch(
      `${RESERVAS_API}/api/disponibilidad?recurso=${encodeURIComponent(recursoSlug)}&desde=${manana.toISOString().slice(0, 10)}&hasta=${hasta.toISOString().slice(0, 10)}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return [];
    const payload = await res.json().catch(() => ({}));
    return Array.isArray(payload?.data) ? payload.data : [];
  } catch {
    return [];
  }
}

async function countActiveEditionParticipants(edicionDocumentId: string): Promise<number> {
  const [conRes, matRes] = await Promise.all([
    strapiFetch<Record<string, any>>('concesiones-acceso', {
      filters: {
        edicion: { documentId: { $eq: edicionDocumentId } },
        estado: { $eq: 'activo' },
      },
      fields: ['subject_key', 'codigo'],
      pagination: { pageSize: 250 },
    }),
    strapiFetch<Record<string, any>>('matriculas', {
      filters: {
        edicion: { documentId: { $eq: edicionDocumentId } },
        estado: { $in: ['activa', 'completada'] },
      },
      populate: { estudiante: { fields: ['subject_key', 'documentId'] } },
      pagination: { pageSize: 250 },
    }),
  ]);

  const participants = new Set<string>();
  for (const c of conRes.data || []) {
    participants.add(c.subject_key || c.codigo);
  }
  for (const m of matRes.data || []) {
    participants.add(m.estudiante?.subject_key || m.estudiante?.documentId || m.codigo);
  }
  return participants.size;
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const recursoSlug = (url.searchParams.get('recursoSlug') || '').trim();
  const recursoDocumentId = (url.searchParams.get('recursoDocumentId') || '').trim();
  if (!recursoSlug && !recursoDocumentId) {
    return opJson({ ok: false, error: 'recursoSlug o recursoDocumentId requerido' }, 400);
  }

  try {
    const bundle =
      (await loadKnowledgeResourceBundle({
        recursoSlug: recursoSlug || undefined,
        recursoDocumentId: recursoDocumentId || undefined,
        status: 'published',
      })) ||
      (await loadKnowledgeResourceBundle({
        recursoSlug: recursoSlug || undefined,
        recursoDocumentId: recursoDocumentId || undefined,
        status: 'draft',
      }));

    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado' }, 404);
    }

    const scopeErr = assertOperatorBrandScope(auth.session, bundle.recurso);
    if (scopeErr) return scopeErr;

    const ediciones = [];
    for (const ed of bundle.ediciones || []) {
      const oferta = selectOfferForRequest(bundle, { edicionCodigo: ed.codigo });
      const rSlug = resolveReservasRecursoSlug(bundle.recurso, ed, oferta);
      const [activeParticipantsCount, reservasSlots] = await Promise.all([
        countActiveEditionParticipants(ed.documentId),
        fetchLiveAvailabilitySlots(rSlug),
      ]);
      const capacity = computeEditionCapacitySnapshot({
        edicion: ed,
        activeParticipantsCount,
        reservasSlots,
      });
      ediciones.push({
        ...ed,
        reservasSlugEfectivo: rSlug,
        capacity,
      });
    }

    return opJson({
      ok: true,
      recursoSlug: bundle.recurso.slug,
      recursoDocumentId: bundle.recurso.documentId,
      ediciones,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando ediciones del recurso' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || '').trim();
  const recursoSlug = String(body.recursoSlug || '').trim();
  const recursoDocumentId = String(body.recursoDocumentId || '').trim();
  const edicionDocumentId = String(body.edicionDocumentId || body.documentId || '').trim();
  const syncReservas = body.syncReservas === true || body.syncReservas === 'true';

  try {
    const bundle =
      (await loadKnowledgeResourceBundle({
        recursoSlug: recursoSlug || undefined,
        recursoDocumentId: recursoDocumentId || undefined,
        status: 'published',
      })) ||
      (await loadKnowledgeResourceBundle({
        recursoSlug: recursoSlug || undefined,
        recursoDocumentId: recursoDocumentId || undefined,
        status: 'draft',
      }));

    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado' }, 404);
    }

    const scopeErr = assertOperatorCapability(
      auth.session,
      bundle.recurso,
      GOVERNANCE_CAPABILITIES.OPERATE_EDITIONS,
    );
    if (scopeErr) return scopeErr;

    const payloadInput = {
      ...body,
      recursoDocumentId: bundle.recurso.documentId,
      programaDocumentId: body.programaDocumentId || bundle.programa?.documentId || null,
    };

    if (action === 'create') {
      const built = validateAndBuildRecursoEdicionPayload(payloadInput, false);
      if (!built.ok || !built.data) return opJson({ ok: false, error: built.error || 'Datos inválidos' }, 400);

      const owner = await findCodigoOwner(String(built.data.codigo));
      if (owner) {
        return opJson({ ok: false, error: `Ya existe otra edición con código ${built.data.codigo}` }, 409);
      }

      if (!built.data.reservas_recurso_slug) {
        built.data.reservas_recurso_slug = `${bundle.recurso.slug}-${String(built.data.codigo).toLowerCase()}`;
      }

      const created = await strapiCreate<Record<string, any>>('ediciones-cohortes', built.data, {
        status: 'published',
      });

      let syncResult: Record<string, any> | null = null;
      let partialFailure = false;
      if (syncReservas) {
        const refreshed =
          (await loadKnowledgeResourceBundle({ recursoDocumentId: bundle.recurso.documentId, status: 'published' })) ||
          bundle;
        const oferta = selectOfferForRequest(refreshed, { edicionCodigo: created.data.codigo });
        const readiness = evaluateBundleReadiness(refreshed, oferta);
        try {
          syncResult = await syncRecursoToReservas(refreshed.recurso, oferta, readiness, created.data);
        } catch (syncErr: any) {
          partialFailure = true;
          syncResult = { ok: false, error: syncErr?.message || 'Error sincronizando con Reservas' };
        }
      }

      await recordGovernanceAudit({
        recurso: bundle.recurso,
        operatorSession: auth.session,
        accion: 'edicion_evento',
        observaciones: `Edición directa creada: ${created.data.codigo} (${created.data.tipo_evento || 'evento'})`,
        metadata: { edicionCodigo: created.data.codigo, syncReservas, partialFailure },
      });

      return opJson({ ok: true, partialFailure, action: 'create', edicion: created.data, syncResult }, partialFailure ? 207 : 200);
    }

    if (action === 'update') {
      if (!edicionDocumentId) {
        return opJson({ ok: false, error: 'edicionDocumentId es requerido' }, 400);
      }
      const built = validateAndBuildRecursoEdicionPayload(payloadInput, true);
      if (!built.ok || !built.data) return opJson({ ok: false, error: built.error || 'Datos inválidos' }, 400);

      const owner = await findCodigoOwner(String(built.data.codigo));
      if (owner && owner !== edicionDocumentId) {
        return opJson({ ok: false, error: `Ya existe otra edición con código ${built.data.codigo}` }, 409);
      }

      const updated = await strapiUpdate<Record<string, any>>('ediciones-cohortes', edicionDocumentId, built.data, {
        status: 'published',
      });

      let syncResult: Record<string, any> | null = null;
      let partialFailure = false;
      if (syncReservas) {
        const refreshed =
          (await loadKnowledgeResourceBundle({ recursoDocumentId: bundle.recurso.documentId, status: 'published' })) ||
          bundle;
        const oferta = selectOfferForRequest(refreshed, { edicionCodigo: updated.data.codigo });
        const readiness = evaluateBundleReadiness(refreshed, oferta);
        try {
          syncResult = await syncRecursoToReservas(refreshed.recurso, oferta, readiness, updated.data);
        } catch (syncErr: any) {
          partialFailure = true;
          syncResult = { ok: false, error: syncErr?.message || 'Error sincronizando con Reservas' };
        }
      }

      return opJson({ ok: true, partialFailure, action: 'update', edicion: updated.data, syncResult }, partialFailure ? 207 : 200);
    }

    if (action === 'sync') {
      if (!edicionDocumentId) {
        return opJson({ ok: false, error: 'edicionDocumentId es requerido para sincronizar' }, 400);
      }
      const edRes = await strapiFetchOne<Record<string, any>>('ediciones-cohortes', edicionDocumentId, {
        status: 'published',
      }).catch(() => null);
      const edicion = edRes?.data || null;
      if (!edicion) {
        return opJson({ ok: false, error: 'Edición no encontrada' }, 404);
      }

      const oferta = selectOfferForRequest(bundle, { edicionCodigo: edicion.codigo });
      const readiness = evaluateBundleReadiness(bundle, oferta);
      let syncResult: Record<string, any>;
      let partialFailure = false;
      try {
        syncResult = await syncRecursoToReservas(bundle.recurso, oferta, readiness, edicion);
      } catch (syncErr: any) {
        partialFailure = true;
        syncResult = { ok: false, error: syncErr?.message || 'Error sincronizando con Reservas' };
      }
      const reservasSlug = resolveReservasRecursoSlug(bundle.recurso, edicion, oferta);
      const [slots, activeParticipantsCount] = await Promise.all([
        fetchLiveAvailabilitySlots(reservasSlug),
        countActiveEditionParticipants(edicion.documentId),
      ]);
      const capacity = computeEditionCapacitySnapshot({
        edicion,
        activeParticipantsCount,
        reservasSlots: slots,
      });

      return opJson(
        {
          ok: true,
          partialFailure,
          action: 'sync',
          recursoSlug: reservasSlug,
          syncResult,
          capacity,
        },
        partialFailure ? 207 : 200,
      );
    }

    if (action === 'delete') {
      if (!edicionDocumentId) {
        return opJson({ ok: false, error: 'edicionDocumentId es requerido para eliminar' }, 400);
      }
      await strapiDelete('ediciones-cohortes', edicionDocumentId);
      await recordGovernanceAudit({
        recurso: bundle.recurso,
        operatorSession: auth.session,
        accion: 'edicion_evento',
        observaciones: `Edición directa eliminada (${edicionDocumentId})`,
        metadata: { deletedEdicionId: edicionDocumentId },
      });
      return opJson({ ok: true, action: 'delete', deleted: edicionDocumentId });
    }

    return opJson({ ok: false, error: 'Acción inválida en ediciones de recurso' }, 400);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error gestionando edición del recurso' }, 500);
  }
};
