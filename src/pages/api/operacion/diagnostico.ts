import type { APIRoute } from 'astro';
import { timingSafeEqual } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { getAdminSession, getAdminSessionToken } from '../../../lib/auth';
import { verifySmtpConnection } from '../../../lib/correo';
import { getQdrantCollectionStats } from '../../../lib/kh-rag-qdrant';
import { DEFAULT_PRIVATE_DIR } from '../../../lib/private-storage.mjs';
import { pingRedis } from '../../../lib/redis';
import { strapiFetch, strapiHealth } from '../../../lib/strapi';

type SubsystemStatus = 'ok' | 'degraded' | 'disabled_by_config' | 'pending_work';

function syncTokenMatches(provided: string, expected: string): boolean {
  if (!provided || !expected || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
}

async function checkPrivateStorageWritable(): Promise<{
  status: SubsystemStatus;
  dir: string;
  error?: string;
}> {
  const baseDir = DEFAULT_PRIVATE_DIR;
  try {
    for (const sub of ['recursos', 'evidencias']) {
      const targetDir = path.join(baseDir, sub);
      await fs.mkdir(targetDir, { recursive: true });
      const probe = path.join(targetDir, `.health-probe-${process.pid}`);
      await fs.writeFile(probe, 'ok', 'utf8');
      await fs.unlink(probe);
    }
    return { status: 'ok', dir: baseDir };
  } catch (err: any) {
    return { status: 'degraded', dir: baseDir, error: err?.message || 'storage_unwritable' };
  }
}

export const GET: APIRoute = async ({ request }) => {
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
  if (!hasSyncToken && session?.role !== 'superadmin') {
    return json({ ok: false, error: 'El diagnóstico operativo requiere rol superadmin.' }, 403);
  }

  const reservasApiUrl = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');

  const [
    strapiOk,
    redisOk,
    privateFiles,
    qdrantStats,
    smtpCheck,
    reservasHealthRes,
    outboxRes,
    offersSyncCheck,
    editionsSyncCheck,
    inboxTotalRes,
  ] = await Promise.all([
    strapiHealth(),
    pingRedis(),
    checkPrivateStorageWritable(),
    getQdrantCollectionStats(),
    verifySmtpConnection(),
    fetch(`${reservasApiUrl}/api/recursos?origen=iwage_naturaleza`, { signal: AbortSignal.timeout(4000) })
      .then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => null) }))
      .catch((e: any) => ({ ok: false, status: 0, error: e?.message || 'reservas_unreachable' })),
    expectedSync
      ? fetch(`${reservasApiUrl}/api/admin/formacion-outbox-status`, {
          headers: { 'X-Sync-Token': expectedSync },
          signal: AbortSignal.timeout(4000),
        })
          .then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => null) }))
          .catch((e: any) => ({ ok: false, status: 0, error: e?.message || 'outbox_unreachable' }))
      : Promise.resolve({ ok: false, status: 0, body: null, skipped: true }),
    strapiFetch<Record<string, any>>('ofertas-comerciales', {
      filters: { sincronizado_reservas_estado: { $in: ['error', 'pendiente'] } },
      fields: ['codigo', 'sincronizado_reservas_estado'],
      pagination: { pageSize: 100 },
    }).catch(() => null),
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      filters: { sincronizado_reservas_estado: { $in: ['error', 'pendiente'] } },
      fields: ['codigo', 'sincronizado_reservas_estado'],
      pagination: { pageSize: 100 },
    }).catch(() => null),
    strapiFetch<Record<string, any>>('eventos-inbox', {
      fields: ['documentId'],
      pagination: { pageSize: 1 },
    }).catch(() => null),
  ]);

  const offerErrors = (offersSyncCheck?.data || []).filter((o: any) => o.sincronizado_reservas_estado === 'error').length;
  const offerPending = (offersSyncCheck?.data || []).filter((o: any) => o.sincronizado_reservas_estado === 'pendiente').length;
  const editionErrors = (editionsSyncCheck?.data || []).filter((e: any) => e.sincronizado_reservas_estado === 'error').length;
  const editionPending = (editionsSyncCheck?.data || []).filter((e: any) => e.sincronizado_reservas_estado === 'pendiente').length;

  const reservasSyncStatus: SubsystemStatus =
    !offersSyncCheck || !editionsSyncCheck
      ? 'degraded'
      : offerErrors + editionErrors > 0
        ? 'degraded'
        : offerPending + editionPending > 0
          ? 'pending_work'
          : 'ok';

  const outboxCounts = outboxRes && 'body' in outboxRes && outboxRes.ok ? outboxRes.body?.counts || null : null;
  const outboxPending = Number(outboxRes && 'body' in outboxRes && outboxRes.ok ? outboxRes.body?.pendingWork ?? 0 : 0);
  const outboxStatus: SubsystemStatus = !expectedSync
    ? 'disabled_by_config'
    : !outboxRes?.ok
      ? 'degraded'
      : outboxPending > 0
        ? 'pending_work'
        : 'ok';

  const cronSecretConfigured = Boolean(
    (process.env.FORMACION_INTERNAL_CRON_SECRET || process.env.FORMACION_CACHE_SECRET || '').trim(),
  );
  const haConfigured = Boolean(
    (process.env.HOME_ASSISTANT_URL || '').trim() && (process.env.HOME_ASSISTANT_TOKEN || '').trim(),
  );
  const bridgeBioCorralConfigured = Boolean(
    (process.env.BIOCORRAL_PROJECT_HMAC_SECRET?.trim() || process.env.IWAGRANJA_PROJECT_HMAC_SECRET?.trim()) &&
    (process.env.FORMACION_BIOCORRAL_SSO_SECRET?.trim() || process.env.FORMACION_IWAGRANJA_SSO_SECRET?.trim()),
  );
  const bridgeEspaciosConfigured = Boolean((process.env.FORMACION_ESPACIOS_HMAC_SECRET || '').trim());

  const subsystems = {
    strapi: { status: (strapiOk ? 'ok' : 'degraded') as SubsystemStatus },
    redis: { status: (redisOk ? 'ok' : 'degraded') as SubsystemStatus },
    privateFiles,
    reservas: {
      status: (reservasHealthRes.ok ? 'ok' : 'degraded') as SubsystemStatus,
      httpStatus: reservasHealthRes.status || 0,
      error: 'error' in reservasHealthRes ? reservasHealthRes.error : undefined,
    },
    reservasSync: {
      status: reservasSyncStatus,
      offersError: offerErrors,
      offersPending: offerPending,
      editionsError: editionErrors,
      editionsPending: editionPending,
    },
    outboxAndInbox: {
      status: outboxStatus,
      outboxCounts,
      oldestPendingAt: outboxRes && 'body' in outboxRes ? outboxRes.body?.oldestPendingAt || null : null,
      inboxTotal: inboxTotalRes?.meta?.pagination?.total ?? (inboxTotalRes?.data || []).length ?? null,
    },
    qdrant: {
      status: qdrantStats.status as SubsystemStatus,
      reachable: qdrantStats.reachable,
      exists: qdrantStats.exists,
      collection: qdrantStats.collection,
      pointsCount: qdrantStats.pointsCount,
      error: qdrantStats.error,
    },
    smtp: smtpCheck,
    automatizacionesInternas: {
      status: (cronSecretConfigured && smtpCheck.status === 'ok' ? 'ok' : smtpCheck.status) as SubsystemStatus,
      modo: 'smtp_nativo',
    },
    homeAssistant: { status: (haConfigured ? 'ok' : 'disabled_by_config') as SubsystemStatus, ola: 2 },
    bridgeBioCorral: { status: (bridgeBioCorralConfigured ? 'ok' : 'disabled_by_config') as SubsystemStatus, ola: 2 },
    bridgeEspaciosPlus: { status: (bridgeEspaciosConfigured ? 'ok' : 'disabled_by_config') as SubsystemStatus, ola: 2 },
  };

  const criticalOk =
    subsystems.strapi.status === 'ok' &&
    subsystems.privateFiles.status === 'ok' &&
    subsystems.reservas.status === 'ok';

  return json({
    ok: criticalOk,
    service: 'app_formacion',
    gitSha: (process.env.APP_GIT_SHA || '').trim() || null,
    timestamp: new Date().toISOString(),
    subsystems,
  });
};
