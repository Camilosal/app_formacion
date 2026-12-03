import {
  buildKnowledgeChunksForResource,
  buildQdrantAccessFilter,
  embedTextDeterministic,
  RAG_EMBEDDING_DIM,
} from './kh-rag-core.mjs';

export function resolveQdrantConfig() {
  return {
    url: (process.env.QDRANT_URL || 'http://qdrant:6333').replace(/\/+$/, ''),
    collection: (process.env.QDRANT_COLLECTION || 'kh09_staging_conocimiento').trim() || 'kh09_staging_conocimiento',
    apiKey: (process.env.QDRANT_API_KEY || '').trim(),
  };
}

function buildHeaders(apiKey: string): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    ...(apiKey ? { 'api-key': apiKey } : {}),
  };
}

export async function checkQdrantHealth(): Promise<{ ok: boolean; status: number; collection?: string; error?: string }> {
  const cfg = resolveQdrantConfig();
  try {
    const res = await fetch(`${cfg.url}/collections`, {
      method: 'GET',
      headers: buildHeaders(cfg.apiKey),
      signal: AbortSignal.timeout(3500),
    });
    return {
      ok: res.ok,
      status: res.status,
      collection: cfg.collection,
    };
  } catch (err: any) {
    return {
      ok: false,
      status: 0,
      collection: cfg.collection,
      error: err?.message || 'qdrant_unreachable',
    };
  }
}

export async function ensureQdrantCollection(): Promise<{ ok: boolean; created: boolean; collection: string; error?: string }> {
  const cfg = resolveQdrantConfig();
  const headers = buildHeaders(cfg.apiKey);

  try {
    const check = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(4000),
    });
    if (check.ok) {
      return { ok: true, created: false, collection: cfg.collection };
    }
    if (check.status !== 404) {
      return { ok: false, created: false, collection: cfg.collection, error: `HTTP ${check.status}` };
    }

    const createRes = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        vectors: {
          size: RAG_EMBEDDING_DIM,
          distance: 'Cosine',
        },
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!createRes.ok) {
      const txt = await createRes.text().catch(() => '');
      return { ok: false, created: false, collection: cfg.collection, error: `PUT collection HTTP ${createRes.status}: ${txt.slice(0, 140)}` };
    }

    for (const fieldName of ['recurso_slug', 'marca_slug']) {
      await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/index`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ field_name: fieldName, field_schema: 'keyword' }),
        signal: AbortSignal.timeout(3500),
      }).catch(() => {});
    }

    return { ok: true, created: true, collection: cfg.collection };
  } catch (err: any) {
    return { ok: false, created: false, collection: cfg.collection, error: err?.message || 'qdrant_error' };
  }
}

export async function upsertResourceChunksToQdrant(
  recurso: Record<string, any>,
): Promise<{ ok: boolean; upserted: number; collection: string; recursoSlug: string; error?: string }> {
  const cfg = resolveQdrantConfig();
  const recursoSlug = String(recurso?.slug || '');
  const points = buildKnowledgeChunksForResource(recurso);
  if (points.length === 0) {
    return { ok: true, upserted: 0, collection: cfg.collection, recursoSlug };
  }

  const ensured = await ensureQdrantCollection();
  if (!ensured.ok) {
    return { ok: false, upserted: 0, collection: cfg.collection, recursoSlug, error: ensured.error };
  }

  try {
    const res = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/points?wait=true`, {
      method: 'PUT',
      headers: buildHeaders(cfg.apiKey),
      body: JSON.stringify({ points }),
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        ok: false,
        upserted: 0,
        collection: cfg.collection,
        recursoSlug,
        error: `Qdrant upsert HTTP ${res.status}: ${txt.slice(0, 160)}`,
      };
    }
    return { ok: true, upserted: points.length, collection: cfg.collection, recursoSlug };
  } catch (err: any) {
    return {
      ok: false,
      upserted: 0,
      collection: cfg.collection,
      recursoSlug,
      error: err?.message || 'qdrant_upsert_failed',
    };
  }
}

export async function searchAuthorizedQdrantChunks(input: {
  query: string;
  authorizedResourceSlugs: string[];
  requestedResourceSlug?: string | null;
  brandSlug?: string | null;
  limit?: number;
}): Promise<{
  ok: boolean;
  blocked: boolean;
  reason: string;
  available: boolean;
  filterApplied: Record<string, any> | null;
  hits: Array<{ id: string | number; score: number; payload: Record<string, any> }>;
}> {
  const access = buildQdrantAccessFilter({
    authorizedResourceSlugs: input.authorizedResourceSlugs,
    requestedResourceSlug: input.requestedResourceSlug || null,
    brandSlug: input.brandSlug || null,
  });

  if (!access.allowed || !access.filter) {
    return {
      ok: false,
      blocked: true,
      reason: access.reason,
      available: true,
      filterApplied: null,
      hits: [],
    };
  }

  const cfg = resolveQdrantConfig();
  const vector = embedTextDeterministic(input.query);
  const limit = Math.min(8, Math.max(1, Number(input.limit || 4)));

  try {
    const res = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/points/search`, {
      method: 'POST',
      headers: buildHeaders(cfg.apiKey),
      body: JSON.stringify({
        vector,
        filter: access.filter,
        limit,
        with_payload: true,
        with_vector: false,
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (res.status === 404) {
      return {
        ok: true,
        blocked: false,
        reason: 'collection_not_initialized',
        available: false,
        filterApplied: access.filter,
        hits: [],
      };
    }
    if (!res.ok) {
      return {
        ok: true,
        blocked: false,
        reason: `qdrant_http_${res.status}`,
        available: false,
        filterApplied: access.filter,
        hits: [],
      };
    }

    const json = (await res.json().catch(() => ({}))) as { result?: Array<Record<string, any>> };
    const hits = (Array.isArray(json.result) ? json.result : []).map((row) => ({
      id: row.id,
      score: Number(row.score ?? 0),
      payload: (row.payload && typeof row.payload === 'object' ? row.payload : {}) as Record<string, any>,
    }));

    return {
      ok: true,
      blocked: false,
      reason: 'ok',
      available: true,
      filterApplied: access.filter,
      hits,
    };
  } catch {
    return {
      ok: true,
      blocked: false,
      reason: 'qdrant_timeout_or_unreachable',
      available: false,
      filterApplied: access.filter,
      hits: [],
    };
  }
}
