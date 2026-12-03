import type { APIRoute } from 'astro';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import { loadPersonalLibraryByIdentity } from '../../../../lib/mi-biblioteca-loader';

export const GET: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const url = new URL(request.url);
  const pathAndQuery = `${url.pathname}${url.search}`;
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();

  const authCheck = verifyCanonicalRequest({
    secret,
    timestampHeader: request.headers.get('x-formacion-timestamp') || request.headers.get('x-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature') || request.headers.get('x-signature'),
    method: request.method,
    pathAndQuery,
    rawBody: '',
  });

  if (!authCheck.ok) {
    return json({ ok: false, error: authCheck.reason || 'unauthorized' }, 401);
  }

  const subjectKey = (url.searchParams.get('subjectKey') || '').trim();
  const email = (url.searchParams.get('email') || '').trim().toLowerCase();
  if (!subjectKey && (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    return json({ ok: false, error: 'subjectKey o email válido requerido' }, 400);
  }

  try {
    const library = await loadPersonalLibraryByIdentity({
      subjectKey: subjectKey || null,
      email: email || null,
    });
    return json({ ok: true, ...library });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando biblioteca personal' }, 500);
  }
};
