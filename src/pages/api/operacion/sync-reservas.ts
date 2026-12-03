import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import { getAdminSessionToken, validateAdminSession } from '../../../lib/auth';
import { syncAllFormacionToReservas } from '../../../lib/reservas-sync';

function syncTokenMatches(provided: string, expected: string): boolean {
  if (!provided || !expected || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
}

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  const hasAdminSession = await validateAdminSession(adminToken);

  const expectedSync = (process.env.RESERVAS_SYNC_TOKEN || '').trim();
  const providedSync = (request.headers.get('x-sync-token') || '').trim();
  const hasSyncToken = Boolean(expectedSync && syncTokenMatches(providedSync, expectedSync));

  if (!hasAdminSession && !hasSyncToken) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  try {
    const result = await syncAllFormacionToReservas();
    return json(result, result.ok ? 200 : 207);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error sincronizando con Reservas' }, 500);
  }
};
