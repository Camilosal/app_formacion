import type { APIRoute } from 'astro';
import { operatorMatchesResourceBrand } from '../../../../lib/kh-governance-core.mjs';
import { upsertResourceChunksToQdrant } from '../../../../lib/kh-rag-qdrant';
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

  const recursoDocumentId = String(body.recursoDocumentId || '').trim();
  const recursoSlug = String(body.recursoSlug || '').trim();
  const allPublished = Boolean(body.allPublished);

  try {
    const filters: Record<string, any> = {};
    if (recursoDocumentId) {
      filters.documentId = { $eq: recursoDocumentId };
    } else if (recursoSlug) {
      filters.slug = { $eq: recursoSlug };
    } else if (allPublished) {
      filters.estado = { $eq: 'publicado' };
    }

    const res = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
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
      pagination: { pageSize: recursoDocumentId || recursoSlug ? 1 : 50 },
    });

    const recursos = res.data || [];
    if ((recursoDocumentId || recursoSlug) && recursos.length === 0) {
      return opJson({ ok: false, error: 'Recurso no encontrado para indexar.' }, 404);
    }

    if (recursoDocumentId || recursoSlug) {
      const forbidden = assertOperatorBrandScope(auth.session, recursos[0]);
      if (forbidden) return forbidden;
    }

    const scopedRecursos = recursos.filter((r) => operatorMatchesResourceBrand(auth.session, r));
    const results: Array<Record<string, any>> = [];
    let totalUpserted = 0;

    for (const r of scopedRecursos) {
      const idx = await upsertResourceChunksToQdrant(r);
      totalUpserted += idx.upserted || 0;
      results.push(idx);
    }

    return opJson({
      ok: true,
      indexedResources: results.length,
      totalUpserted,
      results,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error indexando conocimiento en Qdrant.' }, 500);
  }
};
