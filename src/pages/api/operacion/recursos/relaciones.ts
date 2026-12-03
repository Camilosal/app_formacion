import type { APIRoute } from 'astro';
import { validateRelationGraph } from '../../../../lib/kh-domain-core.mjs';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { strapiCreate, strapiDelete, strapiFetch } from '../../../../lib/strapi';

const VALID_RELATION_TYPES = new Set([
  'part_of',
  'requires',
  'complements',
  'derived_from',
  'implements',
  'supersedes',
  'used_in',
  'validated_by',
  'related_to',
]);

async function loadRecursoBySlugOrId({ slug, documentId }: { slug?: string; documentId?: string }) {
  const filters = documentId
    ? { documentId: { $eq: documentId } }
    : { slug: { $eq: slug } };
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'published',
      filters,
      populate: ['marca'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'draft',
      filters,
      populate: ['marca'],
      pagination: { pageSize: 1 },
    }),
  ]);
  return pubRes.data?.[0] || draftRes.data?.[0] || null;
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const slug = (url.searchParams.get('recursoSlug') || '').trim();
  try {
    let targetDocId = '';
    if (slug) {
      const rec = await loadRecursoBySlugOrId({ slug });
      if (!rec) return opJson({ ok: false, error: 'Recurso no encontrado' }, 404);
      const scopeErr = assertOperatorBrandScope(auth.session, rec);
      if (scopeErr) return scopeErr;
      targetDocId = rec.documentId;
    }

    const res = await strapiFetch<Record<string, any>>('relaciones-recurso', {
      ...(targetDocId
        ? {
            filters: {
              $or: [
                { origen: { documentId: { $eq: targetDocId } } },
                { destino: { documentId: { $eq: targetDocId } } },
              ],
            },
          }
        : {}),
      populate: ['origen', 'destino'],
      sort: ['orden:asc', 'createdAt:desc'],
      pagination: { pageSize: 200 },
    });

    return opJson({ ok: true, relaciones: res.data || [] });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error consultando relaciones' }, 500);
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

  const origenSlug = String(body.origenSlug || '').trim();
  const origenDocId = String(body.origenDocumentId || '').trim();
  const destinoSlug = String(body.destinoSlug || '').trim();
  const destinoDocId = String(body.destinoDocumentId || '').trim();
  const tipoRelacion = String(body.tipo_relacion || body.tipoRelacion || '').trim();
  const ordenNum = Number(body.orden ?? 1);
  const orden = Number.isFinite(ordenNum) && ordenNum >= 1 ? Math.round(ordenNum) : 1;
  const notas = typeof body.notas === 'string' && body.notas.trim() ? body.notas.trim() : null;

  if ((!origenSlug && !origenDocId) || (!destinoSlug && !destinoDocId)) {
    return opJson({ ok: false, error: 'origen y destino son obligatorios.' }, 400);
  }
  if (!VALID_RELATION_TYPES.has(tipoRelacion)) {
    return opJson({ ok: false, error: `tipo_relacion inválido: ${tipoRelacion}` }, 400);
  }

  try {
    const [origen, destino] = await Promise.all([
      loadRecursoBySlugOrId({ slug: origenSlug || undefined, documentId: origenDocId || undefined }),
      loadRecursoBySlugOrId({ slug: destinoSlug || undefined, documentId: destinoDocId || undefined }),
    ]);

    if (!origen || !destino) {
      return opJson({ ok: false, error: 'Recurso origen o destino no encontrado.' }, 404);
    }

    const scopeErrOrigen = assertOperatorCapability(
      auth.session,
      origen,
      GOVERNANCE_CAPABILITIES.CURATE_RELATIONS,
    );
    if (scopeErrOrigen) return scopeErrOrigen;

    const allRels = await strapiFetch<Record<string, any>>('relaciones-recurso', {
      populate: ['origen', 'destino'],
      pagination: { pageSize: 500 },
    });

    const existingEdges = (allRels.data || []).map((rel: any) => ({
      origen: rel.origen?.documentId || rel.origen_document_id,
      destino: rel.destino?.documentId || rel.destino_document_id,
      tipo_relacion: rel.tipo_relacion,
    }));

    const graphCheck = validateRelationGraph({
      existingEdges,
      newEdge: {
        origen: origen.documentId,
        destino: destino.documentId,
        tipo_relacion: tipoRelacion,
      },
    });
    if (!graphCheck.ok) {
      const reasonMessages: Record<string, string> = {
        self_reference: 'Un recurso no puede relacionarse consigo mismo.',
        duplicate_relation: 'Esta relación semántica exacta ya existe.',
        cycle_detected: 'La relación generaría un ciclo DAG inválido entre recursos.',
      };
      return opJson(
        { ok: false, code: graphCheck.reason, error: reasonMessages[graphCheck.reason] || graphCheck.reason },
        409,
      );
    }

    const created = await strapiCreate<Record<string, any>>('relaciones-recurso', {
      origen: origen.documentId,
      destino: destino.documentId,
      origen_document_id: origen.documentId,
      destino_document_id: destino.documentId,
      tipo_relacion: tipoRelacion,
      orden,
      notas,
    });

    await recordGovernanceAudit({
      recurso: origen,
      operatorSession: auth.session,
      accion: 'cambio_relacion',
      observaciones: `Vínculo DAG ${tipoRelacion}: ${origen.slug} -> ${destino.slug}`,
      metadata: { relacionId: created.data?.documentId, tipoRelacion, destinoSlug: destino.slug },
    });

    return opJson({ ok: true, relacion: created.data });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error creando relación semántica' }, 500);
  }
};

export const DELETE: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const documentId = String(body.documentId || '').trim();
  if (!documentId) {
    return opJson({ ok: false, error: 'documentId de relación requerido' }, 400);
  }

  try {
    const existingRes = await strapiFetch<Record<string, any>>('relaciones-recurso', {
      filters: { documentId: { $eq: documentId } },
      populate: { origen: { populate: ['marca'] }, destino: { populate: ['marca'] } },
      pagination: { pageSize: 1 },
    });
    const rel = existingRes.data?.[0];
    if (!rel) {
      return opJson({ ok: false, error: 'Relación no encontrada' }, 404);
    }
    const scopeErr = assertOperatorCapability(
      auth.session,
      rel.origen || rel.destino || null,
      GOVERNANCE_CAPABILITIES.CURATE_RELATIONS,
    );
    if (scopeErr) return scopeErr;

    await strapiDelete('relaciones-recurso', documentId);
    await recordGovernanceAudit({
      recurso: rel.origen || rel.destino || { slug: 'relacion' },
      operatorSession: auth.session,
      accion: 'cambio_relacion',
      observaciones: `Eliminación de relación DAG (${rel.tipo_relacion || documentId})`,
      metadata: { deletedRelId: documentId },
    });
    return opJson({ ok: true, deleted: documentId });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error eliminando relación' }, 500);
  }
};
