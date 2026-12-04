#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildKnowledgeChunksForResource, RAG_EMBEDDING_DIM } from '../src/lib/kh-rag-core.mjs';

function loadEnvFile(filePath) {
  try {
    const raw = readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) continue;
      const k = trimmed.slice(0, idx).trim();
      let v = trimmed.slice(idx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    // optional
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env'));
loadEnvFile('/home/ubuntu/negocio/.env');

const STRAPI_URL = (process.env.STRAPI_URL || process.env.STRAPI_FORMACION_URL || 'http://127.0.0.1:1341').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();
const QDRANT_URL = (process.env.QDRANT_URL || 'http://qdrant:6333').replace(/\/+$/, '');
const QDRANT_COLLECTION = (process.env.QDRANT_COLLECTION || 'kh09_prod_conocimiento').trim() || 'kh09_prod_conocimiento';
const QDRANT_API_KEY = (process.env.QDRANT_API_KEY || '').trim();

if (!STRAPI_TOKEN) {
  console.error('Falta STRAPI_TOKEN / STRAPI_FORMACION_TOKEN en el entorno.');
  process.exit(1);
}

const argSlugIdx = process.argv.indexOf('--slug');
const targetSlug = argSlugIdx >= 0 ? String(process.argv[argSlugIdx + 1] || '').trim() : '';

function qdrantHeaders() {
  return {
    'Content-Type': 'application/json',
    ...(QDRANT_API_KEY ? { 'api-key': QDRANT_API_KEY } : {}),
  };
}

async function ensureCollection() {
  const check = await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}`, {
    headers: qdrantHeaders(),
  });
  if (check.ok) return;
  if (check.status !== 404) {
    throw new Error(`Qdrant GET collection -> HTTP ${check.status}`);
  }
  const createRes = await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}`, {
    method: 'PUT',
    headers: qdrantHeaders(),
    body: JSON.stringify({ vectors: { size: RAG_EMBEDDING_DIM, distance: 'Cosine' } }),
  });
  if (!createRes.ok) {
    throw new Error(`Qdrant PUT collection -> HTTP ${createRes.status}`);
  }
}

async function fetchPublishedResources() {
  const out = [];
  for (let page = 1; page <= (targetSlug ? 1 : 20); page += 1) {
    const qs = new URLSearchParams({
      status: 'published',
      'pagination[page]': String(page),
      'pagination[pageSize]': targetSlug ? '1' : '50',
      'populate[marca]': 'true',
      'populate[programa_aprendizaje][populate][modulos][populate][lecciones][populate][0]': 'bloques',
    });
    if (targetSlug) {
      qs.set('filters[slug][$eq]', targetSlug);
    } else {
      qs.set('filters[estado_editorial][$in][0]', 'publicado');
      qs.set('filters[estado_editorial][$in][1]', 'en_actualizacion');
    }
    const res = await fetch(`${STRAPI_URL}/api/recursos-conocimiento?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${STRAPI_TOKEN}` },
    });
    if (!res.ok) {
      throw new Error(`Strapi recursos-conocimiento HTTP ${res.status}`);
    }
    const json = await res.json();
    const batch = Array.isArray(json?.data) ? json.data : [];
    out.push(...batch);
    if (targetSlug || batch.length < 50) break;
  }
  return out;
}

async function reindexResource(rec) {
  const slug = String(rec?.slug || '').trim();
  if (!slug) return { slug: '', deleted: false, upserted: 0 };

  await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}/points/delete?wait=true`, {
    method: 'POST',
    headers: qdrantHeaders(),
    body: JSON.stringify({
      filter: { must: [{ key: 'recurso_slug', match: { value: slug } }] },
    }),
  });

  const points = buildKnowledgeChunksForResource(rec);
  if (points.length === 0) {
    return { slug, deleted: true, upserted: 0 };
  }

  for (let i = 0; i < points.length; i += 64) {
    const slice = points.slice(i, i + 64);
    const putRes = await fetch(
      `${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}/points?wait=true`,
      {
        method: 'PUT',
        headers: qdrantHeaders(),
        body: JSON.stringify({ points: slice }),
      },
    );
    if (!putRes.ok) {
      const txt = await putRes.text().catch(() => '');
      throw new Error(`Qdrant upsert ${slug} HTTP ${putRes.status}: ${txt.slice(0, 160)}`);
    }
  }
  return { slug, deleted: true, upserted: points.length };
}

async function main() {
  await ensureCollection();
  const resources = await fetchPublishedResources();
  const results = [];
  let totalUpserted = 0;
  for (const r of resources) {
    const res = await reindexResource(r);
    totalUpserted += res.upserted;
    results.push(res);
  }
  const colRes = await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}`, {
    headers: qdrantHeaders(),
  });
  const colJson = await colRes.json().catch(() => ({}));
  console.log(
    JSON.stringify({
      ok: true,
      collection: QDRANT_COLLECTION,
      resourcesProcessed: resources.length,
      totalUpserted,
      collectionPointsCount: colJson?.result?.points_count ?? null,
      sample: results.slice(0, 10),
    }),
  );
}

main().catch((err) => {
  console.error('Error reindexando Qdrant:', err?.message || err);
  process.exit(1);
});
