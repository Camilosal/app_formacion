import type { APIRoute } from 'astro';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import {
  applyStoreNodeSyncToProject,
  validateStoreNodeSyncPayload,
} from '../../../../lib/kh12-store-sync-core.mjs';
import { getRedis, REDIS_KEY_PREFIX } from '../../../../lib/redis';
import { strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function resolveStudentForSync(cliente: Record<string, any>): Promise<Record<string, any> | null> {
  if (cliente.reservasUserId) {
    const r = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { reservas_user_id: { $eq: String(cliente.reservasUserId) } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    if (r.data?.[0]) return r.data[0];
  }
  if (cliente.reservasClienteId) {
    const r = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { reservas_cliente_id: { $eq: String(cliente.reservasClienteId) } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    if (r.data?.[0]) return r.data[0];
  }
  if (cliente.email) {
    const r = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { email: { $eqi: String(cliente.email).trim().toLowerCase() } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    if (r.data?.[0]) return r.data[0];
  }
  return null;
}

export const POST: APIRoute = async ({ request }) => {
  const rawBody = await request.text();
  const url = new URL(request.url);
  const pathAndQuery = `${url.pathname}${url.search}`;
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();

  const authCheck = verifyCanonicalRequest({
    secret,
    timestampHeader: request.headers.get('x-formacion-timestamp') || request.headers.get('x-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature') || request.headers.get('x-signature'),
    method: request.method,
    pathAndQuery,
    rawBody,
  });

  if (!authCheck.ok) {
    return json({ ok: false, error: authCheck.reason || 'unauthorized' }, 401);
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const check = validateStoreNodeSyncPayload(parsedBody);
  if (!check.ok || !check.payload) {
    return json({ ok: false, error: check.error || 'invalid_payload' }, 400);
  }
  const payload = check.payload;

  const redis = getRedis();
  const dedupKey = `${REDIS_KEY_PREFIX}kh12:store_sync_evt:${payload.eventId}`;
  if (redis) {
    const acquired = await redis.set(dedupKey, '1', 'EX', 604800, 'NX').catch(() => 'OK');
    if (acquired === null) {
      return json({ ok: true, duplicate: true, eventId: payload.eventId });
    }
  }

  try {
    const estudiante = await resolveStudentForSync(payload.cliente);
    if (!estudiante?.subject_key) {
      return json({
        ok: true,
        matchedProjects: 0,
        reason: 'student_not_registered_yet',
        eventId: payload.eventId,
      });
    }

    const projRes = await strapiFetch<Record<string, any>>('proyectos-usuario', {
      filters: {
        subject_key: { $eq: estudiante.subject_key },
      },
      populate: {
        ruta_conocimiento: {
          populate: {
            etapas: { populate: ['nodos'] },
          },
        },
      },
      pagination: { pageSize: 50 },
    });

    const projects = (projRes.data || []).filter((p) => {
      if (!p?.ruta_conocimiento?.slug) return false;
      if (payload.rutaSlug && p.ruta_conocimiento.slug !== payload.rutaSlug) return false;
      return true;
    });

    let updatedCount = 0;
    let duplicateCount = 0;
    const updatedNodes: Array<Record<string, any>> = [];
    const nowIso = new Date().toISOString();

    for (const p of projects) {
      const res = applyStoreNodeSyncToProject({
        proyecto: p,
        rutaEtapas: p.ruta_conocimiento?.etapas || [],
        payload,
        nowIso,
      });
      if (!res.matched) continue;
      if (res.duplicate && !res.updated) {
        duplicateCount += 1;
        continue;
      }
      if (res.updated && p.documentId) {
        await strapiUpdate('proyectos-usuario', p.documentId, {
          metadata_json: res.metadataJson,
        });
        updatedCount += 1;
        updatedNodes.push({
          proyectoDocumentId: p.documentId,
          rutaSlug: p.ruta_conocimiento.slug,
          nodos: res.matchedNodes,
          estado: payload.estadoDestino,
        });
      }
    }

    return json({
      ok: true,
      eventId: payload.eventId,
      duplicate: updatedCount === 0 && duplicateCount > 0,
      updatedProjects: updatedCount,
      updatedNodes,
    });
  } catch (err: any) {
    if (redis) {
      await redis.del(dedupKey).catch(() => {});
    }
    return json({ ok: false, error: err?.message || 'route_node_sync_error' }, 500);
  }
};
