import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

export const GET: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  const clave = String(params.clave || '').trim().toUpperCase();
  try {
    const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
    const art: any = arts.data?.[0];
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    const revs = await strapiFetch('revisiones-articulo', {
      filters: { articulo_document_id: art.documentId }, sort: 'numero:desc',
    });
    return opJson({ ok: true, data: { ...art, revisiones: revs.data } });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error cargando artículo' }, 500);
  }
};
