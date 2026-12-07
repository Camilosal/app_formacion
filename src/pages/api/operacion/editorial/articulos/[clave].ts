import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../../lib/kh13-editorial-core.mjs';
import { canonizarClaveEditorial } from '../../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

async function buscarArticulo(clave: string) {
  // VE-01: la coincidencia exacta resuelve la forma externa; si falla, se busca por
  // identidad canónica para que `AY-001` encuentre a la fila almacenada como `AY-01`.
  const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
  if (arts.data?.[0]) return arts.data[0];
  const canon = canonizarClaveEditorial(clave);
  if (!canon || canon === clave) return null;
  const porCanonica = await strapiFetch('articulos-editoriales', { filters: { clave_canonica: canon } });
  return porCanonica.data?.[0] || null;
}

export const GET: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  const clave = String(params.clave || '').trim().toUpperCase();
  try {
    const art: any = await buscarArticulo(clave);
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    const revs = await strapiFetch('revisiones-articulo', {
      filters: { articulo_document_id: art.documentId }, sort: 'numero:desc',
    });
    return opJson({ ok: true, data: { ...art, revisiones: revs.data } });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error cargando artículo' }, 500);
  }
};
