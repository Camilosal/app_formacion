import type { APIRoute } from 'astro';
import { loadPersonalLibraryByIdentity } from '../../lib/mi-biblioteca-loader';
import { getPortalSession, getPortalSessionToken } from '../../lib/portal-auth';

export const GET: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
    });

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  try {
    const library = await loadPersonalLibraryByIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    return json({ ok: true, ...library });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error cargando biblioteca personal' }, 500);
  }
};
