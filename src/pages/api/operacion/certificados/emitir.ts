import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { CERTIFICATE_POPULATE_GRAPH, issueCertificateForMatricula } from '../../../../lib/certificado-emision';
import { strapiFetchOne } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const matriculaDocumentId = typeof body?.matriculaDocumentId === 'string' ? body.matriculaDocumentId.trim() : '';
  const forzar = Boolean(body?.forzar);
  if (!matriculaDocumentId) {
    return json({ ok: false, error: 'matriculaDocumentId requerido' }, 400);
  }

  try {
    const matRes = await strapiFetchOne<Record<string, any>>('matriculas', matriculaDocumentId, {
      populate: CERTIFICATE_POPULATE_GRAPH,
    });
    const mat = matRes.data;
    if (!mat) {
      return json({ ok: false, error: 'Matrícula no encontrada' }, 404);
    }

    const result = await issueCertificateForMatricula(mat, { forzar });
    if (!result.ok) {
      return json({ ok: false, error: result.error, missingReasons: result.missingReasons }, result.status);
    }

    return json(result);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error emitiendo certificado' }, 500);
  }
};
