import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../lib/kh13-editorial-core.mjs';
import { validarClaveEditorial, normalizarAudiencia } from '../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiCreate, strapiFetch } from '../../../../lib/strapi';

/**
 * R1/Minor-3: la creación de un artículo puede chocar contra los índices UNIQUE de identidad
 * (`ux_articulos_editoriales_clave` y `ux_articulos_editoriales_clave_canonica`,
 * strapi/src/index.ts:69-77). Antes eso salía por el `catch` genérico como un 500 opaco. El
 * repositorio ya traducía esa firma a 409 en la ruta de revisiones
 * (src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts:44-48, mismo patrón, con
 * el límite medido que allí se documenta: Strapi suele redactar el 500 y la firma llega solo
 * cuando PostgreSQL la señala). Aquí se aplica el mismo criterio: con firma → 409 identificable
 * y la causa al log; sin firma → 500 exactamente como antes (no se degrada ningún otro error).
 * El código es `conflicto_identidad_canonica`, distinto de `conflicto_concurrencia` porque aquí
 * el choque puede ser también del inventario (dos grafías de un mismo documento), no solo de dos
 * escritoras simultáneas.
 */
const FIRMA_DUPLICADO_IDENTIDAD
  = /duplicate key value violates unique constraint|ux_articulos_editoriales_clave(?:_canonica)?/i;

function esViolacionDeUnicidad(err: any): boolean {
  return FIRMA_DUPLICADO_IDENTIDAD.test(String(err?.message || ''));
}

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  try {
    const familia = url.searchParams.get('familia') || undefined;
    const res = await strapiFetch('articulos-editoriales', {
      filters: familia ? { familia } : undefined,
      pagination: { pageSize: Number(url.searchParams.get('pageSize') || 50) },
      sort: 'clave:asc',
    });
    return opJson({ ok: true, data: res.data, meta: res.meta });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error listando artículos' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  const clave = String(body.clave || '').trim().toUpperCase();
  const familia = String(body.familia || '').trim().toLowerCase();
  const v = validarClaveEditorial(clave, familia);
  if (!v.ok) return opJson({ ok: false, error: v.error }, 400);
  try {
    const created = await strapiCreate('articulos-editoriales', {
      clave: v.clave, clave_canonica: v.clave_canonica, familia: v.familia, idioma: body.idioma || 'es',
      titulo: String(body.titulo || '').trim(), slug: body.slug || undefined,
      alias_json: body.alias_json || null,
      audiencia: normalizarAudiencia(body.audiencia).join(', ') || null,
      contexto_json: body.contexto_json || null,
      propietario: auth.session.username, estado_documento: 'activo',
    });
    return opJson({ ok: true, data: created.data }, 201);
  } catch (err: any) {
    if (esViolacionDeUnicidad(err)) {
      // El mensaje crudo va al log (recortado) y nunca al cliente.
      console.error('[kh13][articulos] choque de identidad editorial contra los índices UNIQUE', {
        clave,
        clave_canonica: v.clave_canonica,
        error: String(err?.message || err).slice(0, 500),
      });
      return opJson({
        ok: false,
        error: `Ya existe un artículo con la identidad canónica ${v.clave_canonica}.`,
        code: 'conflicto_identidad_canonica',
      }, 409);
    }
    return opJson({ ok: false, error: err?.message || 'Error creando artículo' }, 500);
  }
};
