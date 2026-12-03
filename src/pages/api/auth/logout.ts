import type { APIRoute } from 'astro';
import {
  clearPortalSessionCookie,
  destroyPortalSession,
  getPortalSessionToken,
} from '../../../lib/portal-auth';

export const POST: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  await destroyPortalSession(token).catch(() => {});
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': clearPortalSessionCookie(),
      'Cache-Control': 'no-store',
    },
  });
};
