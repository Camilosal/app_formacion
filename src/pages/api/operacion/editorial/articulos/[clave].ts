import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, auditarSelloRevision } from '../../../../../lib/kh13-editorial-core.mjs';
import { canonizarClaveEditorial } from '../../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

async function buscarArticulo(clave: string) {
  // VE-01: la coincidencia exacta resuelve la forma externa; si falla, se busca por
  // identidad canónica. R1/Minor-2: la segunda vuelta corre SIEMPRE que la exacta falló,
  // también cuando la grafía pedida ya es canónica (`AY-042`): la condición antigua
  // (`canon !== clave`) dejaba en 404 la variante de tres dígitos de una fila guardada
  // como `AY-42`, que es exactamente el caso de la Matriz Maestra. El costo extra es
  // cero en el caso dominante: solo se consulta un segundo `find` cuando el primero
  // no trajo nada.
  const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
  if (arts.data?.[0]) return arts.data[0];
  const canon = canonizarClaveEditorial(clave);
  if (!canon) return null;
  // R1/Minor-8: `.catch` en la SEGUNDA lectura. Si el Strapi en marcha todavía no tiene la columna
  // `clave_canonica` (ventana de despliegue: el BFF nuevo contra un CMS sin el bootstrap de VE-01
  // aplicado), filtrar por ella lanza en src/lib/strapi.ts:74-77 y el `catch` del GET lo devolvía
  // como 500 donde antes —y fuera de esa ventana siempre— había 404. Un artículo que no existe no
  // puede convertirse en un error del servidor por un detalle del esquema del CMS.
  const porCanonica = await strapiFetch('articulos-editoriales', { filters: { clave_canonica: canon } })
    .catch(() => ({ data: [] as Array<Record<string, any>> }));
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
    // VE-03 · el sello se REPORTA en Studio, no se re-sella: `digest_esquema` dice si la fila
    // lleva `kh13.digest.v1`, un `kh13.digest.v0` heredado o un valor ilegible, y
    // `digest_verificado` es el resultado de recalcular y comparar (null = la fila todavía no
    // afirma estar sellada, p. ej. un borrador). Es informativo y aditivo: la puerta de
    // mutación sigue siendo la ruta de transición, que sí falla cerrado.
    const revisiones = (revs.data || []).map((rev: any) => {
      const sello = auditarSelloRevision(rev, art.clave);
      return { ...rev, digest_esquema: sello.esquema, digest_verificado: sello.verificado };
    });
    return opJson({ ok: true, data: { ...art, revisiones } });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error cargando artículo' }, 500);
  }
};
