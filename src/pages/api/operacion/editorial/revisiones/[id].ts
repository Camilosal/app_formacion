import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, buildEdicionBorrador } from '../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetchOne, strapiUpdate } from '../../../../../lib/strapi';

export const PUT: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.EDIT_DRAFT);
  if (denied) return denied;
  const id = String(params.id || '').trim();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  try {
    const actual = (await strapiFetchOne('revisiones-articulo', id)).data as any;
    const r = buildEdicionBorrador({ actual, campos: body, lockVersion: Number(body.lock_version) });
    if (!r.ok) return opJson({ ok: false, error: r.error, ...(r.code ? { code: r.code } : {}) }, r.status);
    const updated = await strapiUpdate('revisiones-articulo', id, r.data);
    return opJson({ ok: true, data: updated.data });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error editando revisión' }, 500);
  }
};
