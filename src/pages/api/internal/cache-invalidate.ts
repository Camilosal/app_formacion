import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import { cacheInvalidatePattern } from '../../../lib/redis';

function tokenMatches(provided: string, expected: string): boolean {
  if (!provided || !expected || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
}

export const POST: APIRoute = async ({ request }) => {
  const expected = (process.env.FORMACION_CACHE_SECRET || '').trim();
  const auth = request.headers.get('authorization') || '';
  const provided = auth.replace(/^Bearer\s+/i, '').trim();

  if (!expected || !tokenMatches(provided, expected)) {
    return new Response(JSON.stringify({ ok: false, error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const deleted = await cacheInvalidatePattern('public:*');
  return new Response(JSON.stringify({ ok: true, cleared: deleted }), {
    status: 200,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
};
