import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import { getAdminSession, getAdminSessionToken } from '../../../lib/auth';
import { GOVERNANCE_CAPABILITIES } from '../../../lib/kh-governance-core.mjs';
import { loadKnowledgeResourceBundle } from '../../../lib/kh-resource-loader';
import { assertOperatorCapability } from '../../../lib/operacion-recursos-auth';
import { syncAllFormacionToReservas, syncSingleRecursoToReservas } from '../../../lib/reservas-sync';
import { sincronizarRolesAliado } from '../../../lib/roles-reflejo';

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
  const session = await getAdminSession(adminToken);

  const expectedSync = (process.env.RESERVAS_SYNC_TOKEN || '').trim();
  const providedSync = (request.headers.get('x-sync-token') || '').trim();
  const hasSyncToken = Boolean(expectedSync && syncTokenMatches(providedSync, expectedSync));

  if (!session && !hasSyncToken) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any> = {};
  try {
    const rawText = await request.text();
    if (rawText.trim()) body = JSON.parse(rawText);
  } catch {
    return json({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const recursoSlug = typeof body?.recursoSlug === 'string' ? body.recursoSlug.trim() : '';

  if (recursoSlug) {
    if (session && !hasSyncToken) {
      const bundle =
        (await loadKnowledgeResourceBundle({ recursoSlug, status: 'published' })) ||
        (await loadKnowledgeResourceBundle({ recursoSlug, status: 'draft' }));
      if (!bundle) {
        return json({ ok: false, error: 'Recurso no encontrado.' }, 404);
      }
      const capErr = assertOperatorCapability(session, bundle.recurso, GOVERNANCE_CAPABILITIES.MANAGE_OFFERS);
      if (capErr) return capErr;
    }

    try {
      const result = await syncSingleRecursoToReservas(recursoSlug);
      return json(result, result.ok ? 200 : 207);
    } catch (err: any) {
      return json({ ok: false, error: err?.message || 'Error sincronizando recurso con Reservas' }, 500);
    }
  }

  if (!hasSyncToken && session?.role !== 'superadmin') {
    return json(
      {
        ok: false,
        code: 'global_sync_requires_superadmin',
        error: 'La sincronización global con Reservas requiere rol superadmin. Usa recursoSlug para reintentar un recurso de tu marca.',
      },
      403,
    );
  }

  try {
    const result = await syncAllFormacionToReservas();
    const roles = await sincronizarRolesAliado();
    return json({ ...result, roles }, result.ok ? 200 : 207);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error sincronizando con Reservas' }, 500);
  }
};
