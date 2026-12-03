import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../../lib/auth';
import { validateAndNormalizeBloques } from '../../../../../lib/bloques-builder-core.mjs';
import { strapiUpdate } from '../../../../../lib/strapi';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return jsonRes({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const leccionDocumentId = String(body.leccionDocumentId || '').trim();
  if (!leccionDocumentId) {
    return jsonRes({ ok: false, error: 'leccionDocumentId es obligatorio.' }, 400);
  }

  const validated = validateAndNormalizeBloques(body.bloques);
  if (!validated.ok) {
    return jsonRes({ ok: false, error: validated.error }, 400);
  }

  try {
    const updated = await strapiUpdate<Record<string, any>>(
      'lecciones',
      leccionDocumentId,
      { bloques: validated.bloques },
      { status: 'published', populate: { bloques: { populate: '*' } } },
    );
    return jsonRes({
      ok: true,
      leccionDocumentId,
      bloquesCount: validated.bloques.length,
      bloques: updated.data?.bloques || validated.bloques,
    });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error guardando bloques de la lección en Strapi.' }, 500);
  }
};
