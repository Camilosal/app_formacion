#!/usr/bin/env node
/**
 * Script de re-indexación de Qdrant con embeddings neuronales.
 *
 * Carga todos los recursos publicados desde Strapi, genera embeddings
 * neuronales (all-MiniLM-L6-v2, 384-dim) y los indexa en una nueva
 * colección de Qdrant.
 *
 * Uso:
 *   GINA_NEURAL_EMBEDDINGS=true node scripts/reindex-qdrant-neural.mjs
 *
 * Variables de entorno:
 *   STRAPI_URL — URL de Strapi (default: http://127.0.0.1:1341)
 *   STRAPI_TOKEN — Token de autenticación para Strapi (requerido)
 *   QDRANT_URL — URL de Qdrant (default: http://localhost:6333)
 *   QDRANT_COLLECTION — Colección base (default: kh09_staging_conocimiento)
 *   QDRANT_API_KEY — API key de Qdrant (opcional)
 *   GINA_NEURAL_EMBEDDINGS — Debe ser 'true' para usar embeddings neuronales
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';
import { buildKnowledgeChunksForResource } from '../src/lib/kh-rag-core.mjs';
import { embedBatch, preloadModel, getModelInfo, getEmbeddingDim } from '../src/lib/gina-embeddings.mjs';
import crypto from 'node:crypto';

// ─── Cargar .env ──────────────────────────────────────────────────────────────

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

// ─── Configuración ────────────────────────────────────────────────────────────

const STRAPI_URL = (process.env.STRAPI_URL || process.env.STRAPI_FORMACION_URL || 'http://127.0.0.1:1341').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();
const QDRANT_URL = (process.env.QDRANT_URL || 'http://localhost:6333').replace(/\/+$/, '');
const BASE_COLLECTION = (process.env.QDRANT_COLLECTION || 'kh09_staging_conocimiento').trim() || 'kh09_staging_conocimiento';
const QDRANT_COLLECTION = `${BASE_COLLECTION}_neural`;
const QDRANT_API_KEY = (process.env.QDRANT_API_KEY || '').trim();

if (!STRAPI_TOKEN) {
  console.error('❌ Falta STRAPI_TOKEN / STRAPI_FORMACION_TOKEN en el entorno.');
  process.exit(1);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function qdrantHeaders() {
  return {
    'Content-Type': 'application/json',
    ...(QDRANT_API_KEY ? { 'api-key': QDRANT_API_KEY } : {}),
  };
}

async function ensureCollection() {
  const dim = getEmbeddingDim();
  const check = await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}`, {
    headers: qdrantHeaders(),
  });
  if (check.ok) return { created: false, dim };
  if (check.status !== 404) {
    throw new Error(`Qdrant GET collection -> HTTP ${check.status}`);
  }
  const createRes = await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}`, {
    method: 'PUT',
    headers: qdrantHeaders(),
    body: JSON.stringify({ vectors: { size: dim, distance: 'Cosine' } }),
  });
  if (!createRes.ok) {
    throw new Error(`Qdrant PUT collection -> HTTP ${createRes.status}`);
  }
  
  // Crear índices para filtros
  for (const fieldName of ['recurso_slug', 'marca_slug']) {
    await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}/index`, {
      method: 'PUT',
      headers: qdrantHeaders(),
      body: JSON.stringify({ field_name: fieldName, field_schema: 'keyword' }),
    }).catch(() => {});
  }
  
  return { created: true, dim };
}

async function fetchPublishedResources() {
  const out = [];
  for (let page = 1; page <= 20; page += 1) {
    const qs = new URLSearchParams({
      status: 'published',
      'pagination[page]': String(page),
      'pagination[pageSize]': '50',
      'populate[marca]': 'true',
      'populate[programa_aprendizaje][populate][modulos][populate][lecciones][populate][0]': 'bloques',
      'filters[estado_editorial][$in][0]': 'publicado',
      'filters[estado_editorial][$in][1]': 'en_actualizacion',
    });
    
    const res = await fetch(`${STRAPI_URL}/api/recursos-conocimiento?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${STRAPI_TOKEN}` },
    });
    if (!res.ok) {
      throw new Error(`Strapi recursos-conocimiento HTTP ${res.status}`);
    }
    const json = await res.json();
    const batch = Array.isArray(json?.data) ? json.data : [];
    out.push(...batch);
    if (batch.length < 50) break;
  }
  return out;
}

async function reindexResource(rec, stats) {
  const slug = String(rec?.slug || '').trim();
  if (!slug) {
    stats.skipped++;
    return;
  }

  // Eliminar chunks anteriores de este recurso
  await fetch(`${QDRANT_URL}/collections/${encodeURIComponent(QDRANT_COLLECTION)}/points/delete?wait=true`, {
    method: 'POST',
    headers: qdrantHeaders(),
    body: JSON.stringify({
      filter: { must: [{ key: 'recurso_slug', match: { value: slug } }] },
    }),
  }).catch(() => {});

  // Generar chunks usando la función existente
  const chunks = buildKnowledgeChunksForResource(rec);
  if (chunks.length === 0) {
    stats.skipped++;
    return;
  }

  // Preparar textos para embeddings neuronales
  const textsForEmbedding = chunks.map((chunk) => {
    const title = String(chunk.payload?.title || '');
    const leccionTitulo = String(chunk.payload?.leccion_titulo || '');
    const text = String(chunk.payload?.text || '');
    return `${title} ${leccionTitulo} ${text}`.trim();
  });

  // Generar embeddings neuronales en batch
  const embeddings = await embedBatch(textsForEmbedding);

  // Preparar puntos para Qdrant
  const points = chunks.map((chunk, idx) => ({
    id: chunk.id,
    vector: embeddings[idx],
    payload: {
      ...chunk.payload,
      embedding_model: 'all-MiniLM-L6-v2',
      embedding_dim: embeddings[idx].length,
      indexed_at: new Date().toISOString(),
    },
  }));

  // Indexar en Qdrant en lotes de 64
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
      console.error(`❌ Error indexando ${slug}: HTTP ${putRes.status} - ${txt.slice(0, 100)}`);
      stats.errors++;
      return;
    }
  }

  stats.indexed++;
  stats.chunks += points.length;
  console.log(`✅ ${slug}: ${points.length} chunks indexados`);
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log('🚀 Iniciando re-indexación de Qdrant con embeddings neuronales\n');

  // Precargar el modelo de embeddings
  console.log('🧠 Precargando modelo de embeddings neuronales...');
  const modelReady = await preloadModel();
  const modelInfo = getModelInfo();
  
  if (!modelReady) {
    console.error('❌ Error: No se pudo cargar el modelo de embeddings neuronales');
    process.exit(1);
  }
  
  console.log(`✅ Modelo cargado: ${modelInfo.modelName} (${modelInfo.dimension}-dim)`);
  console.log();

  // Asegurar que la colección existe
  console.log('📦 Verificando colección de Qdrant...');
  const ensured = await ensureCollection();
  console.log(`✅ Colección: ${QDRANT_COLLECTION} (${ensured.dim}-dim${ensured.created ? ', creada' : ''})`);
  console.log();

  // Cargar recursos
  console.log('📚 Cargando recursos desde Strapi...');
  const resources = await fetchPublishedResources();
  console.log(`✅ ${resources.length} recursos cargados`);
  console.log();

  // Indexar cada recurso
  const stats = { indexed: 0, chunks: 0, skipped: 0, errors: 0 };
  const startTime = Date.now();

  for (const resource of resources) {
    try {
      await reindexResource(resource, stats);
    } catch (err) {
      console.error(`❌ Error procesando ${resource.slug}: ${err.message}`);
      stats.errors++;
    }
  }

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

  console.log();
  console.log('═══════════════════════════════════════════════');
  console.log('📊 Resumen de indexación:');
  console.log(`  Recursos indexados: ${stats.indexed}`);
  console.log(`  Total chunks: ${stats.chunks}`);
  console.log(`  Recursos omitidos: ${stats.skipped}`);
  console.log(`  Errores: ${stats.errors}`);
  console.log(`  Tiempo: ${elapsed}s`);
  console.log('═══════════════════════════════════════════════');
  console.log();

  if (stats.errors > 0) {
    console.warn('⚠️  Hubo errores durante la indexación. Revisa los logs.');
    process.exit(1);
  }

  console.log('✅ Indexación completada exitosamente');
}

main().catch((err) => {
  console.error('❌ Error fatal:', err);
  process.exit(1);
});
