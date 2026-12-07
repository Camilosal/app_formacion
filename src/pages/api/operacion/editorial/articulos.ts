import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../lib/kh13-editorial-core.mjs';
import { validarClaveEditorial, normalizarAudiencia } from '../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiCreate, strapiFetch } from '../../../../lib/strapi';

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
    return opJson({ ok: false, error: err?.message || 'Error creando artículo' }, 500);
  }
};
