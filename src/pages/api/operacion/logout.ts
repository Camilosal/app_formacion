import type { APIRoute } from 'astro';
import {
  clearAdminCookie,
  destroyAdminSession,
  getAdminSessionToken,
} from '../../../lib/auth';

export const POST: APIRoute = async ({ request }) => {
  const token = getAdminSessionToken(request.headers.get('cookie'));
  await destroyAdminSession(token).catch(() => {});
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'Set-Cookie': clearAdminCookie(),
      'Cache-Control': 'no-store',
    },
  });
};
