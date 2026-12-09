/**
 * Gina Embeddings — Embeddings neuronales locales con Transformers.js.
 *
 * Usa el modelo all-MiniLM-L6-v2 (384-dim) convertido a ONNX para generar
 * embeddings de alta calidad. Cachea el modelo en memoria después de la
 * primera carga (~2-3s inicial, luego ~50-100ms por embedding).
 *
 * Fallback: si el modelo no carga (ej. Alpine sin dependencias), usa
 * embeddings deterministas SHA-256 (256-dim) de kh-rag-core.mjs.
 *
 * Configuración:
 *   GINA_EMBEDDINGS_MODEL — Nombre del modelo (default: 'Xenova/all-MiniLM-L6-v2')
 *   GINA_EMBEDDINGS_DIM — Dimensiones (default: 384 para MiniLM, 256 para fallback)
 *   TRANSFORMERS_CACHE_DIR — Directorio cache (default: '/tmp/transformers-cache')
 */

import { embedTextDeterministic, RAG_EMBEDDING_DIM } from './kh-rag-core.mjs';

const MODEL_NAME = process.env.GINA_EMBEDDINGS_MODEL || 'Xenova/all-MiniLM-L6-v2';
const NEURAL_DIM = 384;
const CACHE_DIR = process.env.TRANSFORMERS_CACHE_DIR || '/tmp/transformers-cache';

// Singleton del pipeline de embeddings
let embedder = null;
let loadPromise = null;
let loadFailed = false;
let currentDim = NEURAL_DIM;
let transformersModule = null;

/**
 * Carga dinámicamente @xenova/transformers.
 * El import es dinámico para evitar errores en entornos sin dependencias nativas.
 * Configura el backend WASM para compatibilidad con Alpine/musl.
 */
async function loadTransformers() {
  if (transformersModule) return transformersModule;
  
  try {
    transformersModule = await import('@xenova/transformers');
    
    // Configurar Transformers.js para usar backend WASM (compatible con Alpine/musl)
    transformersModule.env.allowLocalModels = false;
    transformersModule.env.useBrowserCache = false;
    transformersModule.env.cacheDir = CACHE_DIR;
    
    // Forzar backend WASM para onnxruntime (ignora onnxruntime-node)
    // Esto es necesario porque onnxruntime-node tiene bindings para glibc, no musl
    transformersModule.env.backends = transformersModule.env.backends || {};
    transformersModule.env.backends.onnx = transformersModule.env.backends.onnx || {};
    transformersModule.env.backends.onnx.wasm = {};
    
    return transformersModule;
  } catch (err) {
    console.warn(`[gina-embeddings] No se pudo cargar @xenova/transformers: ${err.message}. Usando fallback SHA-256.`);
    return null;
  }
}

/**
 * Carga el modelo de embeddings en memoria. Singleton.
 * @returns {Promise<Object|null>} Pipeline de embeddings o null si falla.
 */
async function loadEmbedder() {
  if (embedder) return embedder;
  if (loadFailed) return null;
  if (loadPromise) return loadPromise;

  loadPromise = (async () => {
    try {
      const transformers = await loadTransformers();
      
      if (!transformers) {
        loadFailed = true;
        currentDim = RAG_EMBEDDING_DIM;
        return null;
      }
      
      console.log(`[gina-embeddings] Cargando modelo ${MODEL_NAME}...`);
      const startTime = Date.now();
      
      // Configurar explícitamente el uso de WASM para onnxruntime
      const pipelineOptions = {
        cacheDir: CACHE_DIR,
      };
      
      // Forzar backend WASM si está disponible
      if (transformers.env.backends?.onnx?.wasm) {
        pipelineOptions.backend = 'wasm';
      }
      
      embedder = await transformers.pipeline('feature-extraction', MODEL_NAME, pipelineOptions);
      
      const elapsed = Date.now() - startTime;
      console.log(`[gina-embeddings] Modelo cargado en ${elapsed}ms`);
      currentDim = NEURAL_DIM;
      return embedder;
    } catch (err) {
      console.warn(`[gina-embeddings] Error cargando modelo: ${err.message}. Usando fallback SHA-256.`);
      loadFailed = true;
      currentDim = RAG_EMBEDDING_DIM;
      return null;
    }
  })();

  return loadPromise;
}

/**
 * Genera un embedding para el texto dado.
 * 
 * @param {string} text — Texto a embedder.
 * @returns {Promise<number[]>} Vector de embeddings (384-dim neuronal o 256-dim fallback).
 */
export async function embedText(text) {
  const cleanText = String(text || '').trim();
  if (!cleanText) {
    // Vector cero para texto vacío
    return new Array(currentDim).fill(0);
  }

  const model = await loadEmbedder();
  
  if (!model) {
    // Fallback a embeddings deterministas
    return embedTextDeterministic(cleanText, RAG_EMBEDDING_DIM);
  }

  try {
    // Generar embedding con el modelo neuronal
    const output = await model(cleanText, { pooling: 'mean', normalize: true });
    
    // Convertir Tensor a array
    const embedding = Array.from(output.data);
    
    // Verificar dimensiones
    if (embedding.length !== NEURAL_DIM) {
      console.warn(`[gina-embeddings] Dimensión inesperada: ${embedding.length} vs ${NEURAL_DIM}`);
      return embedTextDeterministic(cleanText, RAG_EMBEDDING_DIM);
    }
    
    return embedding;
  } catch (err) {
    console.warn(`[gina-embeddings] Error generando embedding: ${err.message}. Usando fallback.`);
    return embedTextDeterministic(cleanText, RAG_EMBEDDING_DIM);
  }
}

/**
 * Genera embeddings para múltiples textos (batch).
 * 
 * @param {string[]} texts — Array de textos.
 * @returns {Promise<number[][]>} Array de vectores.
 */
export async function embedBatch(texts) {
  const cleanTexts = texts.map((t) => String(t || '').trim());
  
  const model = await loadEmbedder();
  
  if (!model) {
    // Fallback: procesar uno por uno
    return Promise.all(cleanTexts.map((t) => embedTextDeterministic(t, RAG_EMBEDDING_DIM)));
  }

  try {
    // Filtrar textos vacíos
    const nonEmpty = cleanTexts.filter((t) => t.length > 0);
    
    if (nonEmpty.length === 0) {
      return cleanTexts.map(() => new Array(NEURAL_DIM).fill(0));
    }

    // Procesar batch
    const output = await model(nonEmpty, { pooling: 'mean', normalize: true });
    
    // Convertir a array de arrays
    const embeddings = [];
    const dim = output.dims[1] || NEURAL_DIM;
    
    for (let i = 0; i < nonEmpty.length; i++) {
      const start = i * dim;
      const end = start + dim;
      embeddings.push(Array.from(output.data.slice(start, end)));
    }
    
    // Mapear de vuelta a los textos originales (incluyendo vacíos)
    const result = [];
    let embIdx = 0;
    for (const text of cleanTexts) {
      if (text.length === 0) {
        result.push(new Array(dim).fill(0));
      } else {
        result.push(embeddings[embIdx++]);
      }
    }
    
    return result;
  } catch (err) {
    console.warn(`[gina-embeddings] Error en batch: ${err.message}. Usando fallback.`);
    return Promise.all(cleanTexts.map((t) => embedTextDeterministic(t, RAG_EMBEDDING_DIM)));
  }
}

/**
 * Obtiene la dimensión actual de los embeddings.
 * @returns {number} Dimensión (384 para neuronal, 256 para fallback).
 */
export function getEmbeddingDim() {
  return currentDim;
}

/**
 * Verifica si el modelo neuronal está disponible.
 * @returns {Promise<boolean>} True si el modelo cargó correctamente.
 */
export async function isNeuralAvailable() {
  const model = await loadEmbedder();
  return model !== null;
}

/**
 * Precarga el modelo en memoria (útil al iniciar el servidor).
 * @returns {Promise<boolean>} True si el modelo está listo.
 */
export async function preloadModel() {
  const model = await loadEmbedder();
  return model !== null;
}

/**
 * Obtiene información del modelo cargado.
 * @returns {Object} Información del modelo (nombre, dimensión, estado).
 */
export function getModelInfo() {
  return {
    modelName: MODEL_NAME,
    dimension: currentDim,
    isNeural: !loadFailed && embedder !== null,
    isLoaded: embedder !== null || loadFailed,
    fallbackDim: RAG_EMBEDDING_DIM,
  };
}
