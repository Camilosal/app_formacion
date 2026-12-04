import type { APIRoute } from 'astro';
import { operatorMatchesResourceBrand } from '../../../../lib/kh-governance-core.mjs';
import {
  deleteResourceChunksFromQdrant,
  resolveQdrantConfig,
  upsertResourceChunksToQdrant,
} from '../../../../lib/kh-rag-qdrant';
import { assertOperatorBrandScope, opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';
import { strapiFetch } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any> = {};
  try {
    body = (await request.json().catch(() => ({}))) as Record<string, any>;
  } catch {
    return opJson({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const action = String(body.action || 'upsert').trim().toLowerCase();
  const recursoDocumentId = String(body.recursoDocumentId || '').trim();
  const recursoSlug = String(body.recursoSlug || '').trim();
  const allPublished = Boolean(body.allPublished);
  const cfg = resolveQdrantConfig();

  try {
    if (action === 'remove') {
      if (!recursoSlug && !recursoDocumentId) {
        return opJson({ ok: false, error: 'recursoSlug o recursoDocumentId requerido para retirar del índice.' }, 400);
      }
      const lookup = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        filters: recursoDocumentId ? { documentId: { $eq: recursoDocumentId } } : { slug: { $eq: recursoSlug } },
        populate: ['marca'],
        pagination: { pageSize: 1 },
      }).catch(() => ({ data: [] }));
      const found = lookup.data?.[0];
      if (found) {
        const forbidden = assertOperatorBrandScope(auth.session, found);
        if (forbidden) return forbidden;
      } else if (auth.session.role !== 'superadmin') {
        return opJson({ ok: false, error: 'Recurso no encontrado para retirar del índice.' }, 404);
      }
      const targetSlug = found?.slug || recursoSlug;
      const del = await deleteResourceChunksFromQdrant(targetSlug);
      return opJson({ ok: del.ok, action: 'remove', ...del }, del.ok ? 200 : 502);
    }

    const filters: Record<string, any> = {};
    if (recursoDocumentId) {
      filters.documentId = { $eq: recursoDocumentId };
    } else if (recursoSlug) {
      filters.slug = { $eq: recursoSlug };
    } else if (allPublished) {
      filters.estado_editorial = { $in: ['publicado', 'en_actualizacion'] };
    }

    const recursos: Array<Record<string, any>> = [];
    const singleTarget = Boolean(recursoDocumentId || recursoSlug);
    for (let page = 1; page <= (singleTarget ? 1 : 20); page++) {
      const res = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status: 'published',
        filters: Object.keys(filters).length > 0 ? filters : undefined,
        populate: {
          marca: true,
          programa_aprendizaje: {
            populate: {
              modulos: {
                populate: {
                  lecciones: {
                    populate: ['bloques'],
                  },
                },
              },
            },
          },
        },
        pagination: { page, pageSize: singleTarget ? 1 : 50 },
      });
      const batch = res.data || [];
      recursos.push(...batch);
      if (singleTarget || batch.length < 50) break;
    }

    if (singleTarget && recursos.length === 0) {
      return opJson({ ok: false, error: 'Recurso no encontrado para indexar.' }, 404);
    }

    if (singleTarget) {
      const forbidden = assertOperatorBrandScope(auth.session, recursos[0]);
      if (forbidden) return forbidden;
    }

    const scopedRecursos = recursos.filter((r) => operatorMatchesResourceBrand(auth.session, r));
    const results: Array<Record<string, any>> = [];
    let totalUpserted = 0;
    let skippedEmpty = 0;
    let failed = 0;

    for (const r of scopedRecursos) {
      if (r?.slug) {
        await deleteResourceChunksFromQdrant(r.slug).catch(() => null);
      }
      const idx = await upsertResourceChunksToQdrant(r);
      totalUpserted += idx.upserted || 0;
      if (!idx.ok) failed++;
      else if ((idx.upserted || 0) === 0) skippedEmpty++;
      results.push(idx);
    }

    return opJson({
      ok: failed === 0,
      collection: cfg.collection,
      totalResources: scopedRecursos.length,
      indexedResources: results.filter((r) => r.ok && (r.upserted || 0) > 0).length,
      skippedEmpty,
      failed,
      totalUpserted,
      results,
    }, failed === 0 ? 200 : 207);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error indexando conocimiento en Qdrant.' }, 500);
  }
};
