import type { APIRoute } from 'astro';
import { fetchReadOnlyHaTelemetry } from '../../../lib/kh-ha';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const GET: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  if (!session) {
    return json({ ok: false, error: 'Inicia sesión para consultar telemetría pedagógica.' }, 401);
  }

  const telemetry = await fetchReadOnlyHaTelemetry();
  return json({
    ok: true,
    readOnly: true,
    available: telemetry.available,
    reason: telemetry.reason || null,
    cached: Boolean(telemetry.cached),
    summaries: telemetry.summaries,
  });
};
