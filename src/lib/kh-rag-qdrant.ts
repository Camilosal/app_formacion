import {
  buildKnowledgeChunksForResource,
  buildQdrantAccessFilter,
  embedTextDeterministic,
  RAG_EMBEDDING_DIM,
} from './kh-rag-core.mjs';
import { embedText, getEmbeddingDim, isNeuralAvailable } from './gina-embeddings.mjs';

export function resolveQdrantConfig() {
  const useNeural = process.env.GINA_NEURAL_EMBEDDINGS === 'true';
  const baseCollection = (process.env.QDRANT_COLLECTION || 'kh09_staging_conocimiento').trim() || 'kh09_staging_conocimiento';
  const collection = useNeural ? `${baseCollection}_neural` : baseCollection;
  
  return {
    url: (process.env.QDRANT_URL || 'http://qdrant:6333').replace(/\/+$/, ''),
    collection,
    apiKey: (process.env.QDRANT_API_KEY || '').trim(),
    useNeural,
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

export async function ensureQdrantCollection(): Promise<{ ok: boolean; created: boolean; collection: string; dim: number; error?: string }> {
  const cfg = resolveQdrantConfig();
  const headers = buildHeaders(cfg.apiKey);
  const dim = cfg.useNeural ? getEmbeddingDim() : RAG_EMBEDDING_DIM;

  try {
    const check = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(4000),
    });
    if (check.ok) {
      return { ok: true, created: false, collection: cfg.collection, dim };
    }
    if (check.status !== 404) {
      return { ok: false, created: false, collection: cfg.collection, dim, error: `HTTP ${check.status}` };
    }

    const createRes = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        vectors: {
          size: dim,
          distance: 'Cosine',
        },
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (!createRes.ok) {
      const txt = await createRes.text().catch(() => '');
      return { ok: false, created: false, collection: cfg.collection, dim, error: `PUT collection HTTP ${createRes.status}: ${txt.slice(0, 140)}` };
    }

    for (const fieldName of ['recurso_slug', 'marca_slug']) {
      await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/index`, {
        method: 'PUT',
        headers,
        body: JSON.stringify({ field_name: fieldName, field_schema: 'keyword' }),
        signal: AbortSignal.timeout(3500),
      }).catch(() => {});
    }

    return { ok: true, created: true, collection: cfg.collection, dim };
  } catch (err: any) {
    return { ok: false, created: false, collection: cfg.collection, dim, error: err?.message || 'qdrant_error' };
  }
}

export async function getQdrantCollectionStats(): Promise<{
  reachable: boolean;
  exists: boolean;
  collection: string;
  pointsCount: number;
  status: 'ok' | 'degraded' | 'missing_collection';
  error?: string;
}> {
  const cfg = resolveQdrantConfig();
  try {
    const res = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}`, {
      method: 'GET',
      headers: buildHeaders(cfg.apiKey),
      signal: AbortSignal.timeout(4000),
    });
    if (res.status === 404) {
      return {
        reachable: true,
        exists: false,
        collection: cfg.collection,
        pointsCount: 0,
        status: 'missing_collection',
        error: 'collection_not_found',
      };
    }
    if (!res.ok) {
      return {
        reachable: true,
        exists: false,
        collection: cfg.collection,
        pointsCount: 0,
        status: 'degraded',
        error: `HTTP ${res.status}`,
      };
    }
    const json = (await res.json().catch(() => ({}))) as { result?: { points_count?: number } };
    const pointsCount = Number(json?.result?.points_count ?? 0);
    return {
      reachable: true,
      exists: true,
      collection: cfg.collection,
      pointsCount,
      status: pointsCount > 0 ? 'ok' : 'degraded',
      ...(pointsCount === 0 ? { error: 'collection_empty' } : {}),
    };
  } catch (err: any) {
    return {
      reachable: false,
      exists: false,
      collection: cfg.collection,
      pointsCount: 0,
      status: 'degraded',
      error: err?.message || 'qdrant_unreachable',
    };
  }
}

export async function deleteResourceChunksFromQdrant(
  recursoSlug: string,
): Promise<{ ok: boolean; deleted: boolean; collection: string; recursoSlug: string; error?: string }> {
  const cfg = resolveQdrantConfig();
  const cleanSlug = String(recursoSlug || '').trim();
  if (!cleanSlug) {
    return { ok: false, deleted: false, collection: cfg.collection, recursoSlug: cleanSlug, error: 'recursoSlug vacío' };
  }
  try {
    const res = await fetch(`${cfg.url}/collections/${encodeURIComponent(cfg.collection)}/points/delete?wait=true`, {
      method: 'POST',
      headers: buildHeaders(cfg.apiKey),
      body: JSON.stringify({
        filter: {
          must: [{ key: 'recurso_slug', match: { value: cleanSlug } }],
        },
      }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.status === 404) {
      return { ok: true, deleted: false, collection: cfg.collection, recursoSlug: cleanSlug };
    }
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return {
        ok: false,
        deleted: false,
        collection: cfg.collection,
        recursoSlug: cleanSlug,
        error: `Qdrant delete HTTP ${res.status}: ${txt.slice(0, 140)}`,
      };
    }
    return { ok: true, deleted: true, collection: cfg.collection, recursoSlug: cleanSlug };
  } catch (err: any) {
    return {
      ok: false,
      deleted: false,
      collection: cfg.collection,
      recursoSlug: cleanSlug,
      error: err?.message || 'qdrant_delete_failed',
    };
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

export async function searchPublicQdrantChunks(input: {
  query: string;
  limit?: number;
  brandSlug?: string | null;
}): Promise<{
  ok: boolean;
  available: boolean;
  reason: string;
  neural: boolean;
  hits: Array<{ id: string | number; score: number; payload: Record<string, any> }>;
}> {
  const cfg = resolveQdrantConfig();
  
  // Verificar si el modelo neuronal está realmente disponible
  // Si no, usar la colección determinista aunque GINA_NEURAL_EMBEDDINGS=true
  let effectiveNeural = cfg.useNeural;
  let effectiveCollection = cfg.collection;
  let vector: number[];
  
  if (cfg.useNeural) {
    const neuralAvailable = await isNeuralAvailable();
    if (!neuralAvailable) {
      // Fallback: usar colección determinista
      effectiveNeural = false;
      const baseCollection = (process.env.QDRANT_COLLECTION || 'kh09_staging_conocimiento').trim() || 'kh09_staging_conocimiento';
      effectiveCollection = baseCollection;
      vector = embedTextDeterministic(input.query);
    } else {
      vector = await embedText(input.query);
    }
  } else {
    vector = embedTextDeterministic(input.query);
  }
  
  const limit = Math.min(8, Math.max(1, Number(input.limit || 5)));

  const filter: Record<string, any> | undefined = input.brandSlug
    ? { must: [{ key: 'marca_slug', match: { value: input.brandSlug } }] }
    : undefined;

  try {
    const res = await fetch(`${cfg.url}/collections/${encodeURIComponent(effectiveCollection)}/points/search`, {
      method: 'POST',
      headers: buildHeaders(cfg.apiKey),
      body: JSON.stringify({
        vector,
        ...(filter ? { filter } : {}),
        limit,
        with_payload: true,
        with_vector: false,
      }),
      signal: AbortSignal.timeout(4500),
    });

    if (res.status === 404) {
      return { ok: true, available: false, reason: 'collection_not_initialized', neural: effectiveNeural, hits: [] };
    }
    if (!res.ok) {
      return { ok: true, available: false, reason: `qdrant_http_${res.status}`, neural: effectiveNeural, hits: [] };
    }

    const json = (await res.json().catch(() => ({}))) as { result?: Array<Record<string, any>> };
    const hits = (Array.isArray(json.result) ? json.result : []).map((row) => ({
      id: row.id,
      score: Number(row.score ?? 0),
      payload: (row.payload && typeof row.payload === 'object' ? row.payload : {}) as Record<string, any>,
    }));

    return { ok: true, available: true, reason: 'ok', neural: effectiveNeural, hits };
  } catch {
    return { ok: true, available: false, reason: 'qdrant_timeout_or_unreachable', neural: effectiveNeural, hits: [] };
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
