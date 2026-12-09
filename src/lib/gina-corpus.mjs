/**
 * Gina — Corpus unificado del asistente general del sitio.
 *
 * Agrega tres fuentes en un shape común para búsqueda léxica:
 *   1. Centro de Ayuda (revisiones publicadas de familias ayuda/politica/glosario)
 *   2. Catálogo de recursos (metadata pública de recursos-conocimiento publicados)
 *   3. Comunidad (contribuciones públicas)
 *
 * Cache Redis 5 min. Sin PII, sin contenido privado.
 */

import { strapiFetch } from './strapi.js';
import { cacheGet, cacheSet } from './redis.js';
import { cargarCorpusAsistente } from './kh13-asistente-corpus.mjs';
import { textoPlano } from './kh13-asistente-core.mjs';

const CLAVE_CACHE = 'gina:corpus:v1';
const TTL_SEGUNDOS = 300;

const TIPO_RECURSO_LABEL = {
  curso: 'Curso aplicado',
  guia: 'Guía técnica',
  protocolo: 'Protocolo de campo',
  formato: 'Formato operativo',
  plano: 'Plano constructivo',
  kit_tecnico: 'Kit técnico',
  taller: 'Taller práctico',
  evento: 'Evento / Encuentro',
  actividad: 'Actividad en sitio',
  acompanamiento: 'Acompañamiento especializado',
  programa_ruta: 'Ruta de aprendizaje',
  microleccion: 'Microlección',
};

/**
 * @typedef {Object} GinaPieza
 * @property {string} id — Identificador único (clave o slug).
 * @property {'ayuda'|'recurso'|'comunidad'} tipo — Fuente.
 * @property {string} titulo
 * @property {string} resumen
 * @property {string} cuerpo — Texto plano para indexación léxica.
 * @property {string} canonical — URL para citar/enlazar.
 * @property {string} [tipo_recurso] — curso | formato | protocolo | ruta.
 * @property {string} [nivel] — introductorio | intermedio | avanzado.
 * @property {number} peso — 2 (ayuda|recurso) | 1 (comunidad).
 */

/**
 * Carga el corpus unificado. Usa cache Redis si está disponible.
 * @returns {Promise<GinaPieza[]>}
 */
export async function cargarCorpusGina({ forzar = false } = {}) {
  if (!forzar) {
    const cacheado = await cacheGet(CLAVE_CACHE);
    if (cacheado) return cacheado;
  }

  const [ayuda, recursos, comunidad] = await Promise.all([
    cargarAyuda(),
    cargarRecursos(),
    cargarComunidad(),
  ]);

  const corpus = [...ayuda, ...recursos, ...comunidad];
  await cacheSet(CLAVE_CACHE, corpus, TTL_SEGUNDOS);
  return corpus;
}

/**
 * Fuerza el recache del corpus. Útil después de publicar contenido nuevo.
 */
export async function refrescarCorpusGina() {
  return cargarCorpusGina({ forzar: true });
}

// ─── Fuente 1: Centro de Ayuda ──────────────────────────────────────────────

async function cargarAyuda() {
  try {
    const piezas = await cargarCorpusAsistente();
    return piezas.map((p) => ({
      id: `ayuda:${p.clave || p.slug}`,
      tipo: 'ayuda',
      titulo: p.titulo,
      resumen: p.resumen || '',
      cuerpo: p.cuerpo,
      canonical: p.canonical,
      peso: 2,
    }));
  } catch {
    return [];
  }
}

// ─── Fuente 2: Catálogo de recursos ─────────────────────────────────────────

async function cargarRecursos() {
  try {
    const res = await strapiFetch('recursos-conocimiento', {
      status: 'published',
      fields: ['titulo', 'subtitulo', 'resumen', 'descripcion', 'slug', 'tipo_recurso', 'nivel', 'objetivo_aprendizaje'],
      populate: { marca: { fields: ['slug'] } },
      sort: ['titulo:asc'],
      pagination: { pageSize: 250 },
    });

    const piezas = [];
    for (const rec of res.data || []) {
      const slug = String(rec.slug || '').trim();
      if (!slug) continue;

      const tipoRecurso = String(rec.tipo_recurso || 'curso').toLowerCase();
      const marcaSlug = String(rec.marca?.slug || 'iwage_hub');
      const cuerpo = textoPlano(
        [
          rec.titulo || '',
          rec.subtitulo || '',
          rec.resumen || rec.descripcion || '',
          rec.objetivo_aprendizaje || '',
        ]
          .filter(Boolean)
          .join('. '),
      );

      if (cuerpo.length < 20) continue;

      piezas.push({
        id: `recurso:${slug}`,
        tipo: 'recurso',
        titulo: String(rec.titulo || slug),
        resumen: String(rec.resumen || rec.descripcion || '').slice(0, 200),
        cuerpo,
        canonical: `/explorar/${slug}`,
        tipo_recurso: TIPO_RECURSO_LABEL[tipoRecurso] || tipoRecurso,
        nivel: String(rec.nivel || '').toLowerCase() || undefined,
        peso: 2,
      });
    }
    return piezas;
  } catch {
    return [];
  }
}

// ─── Fuente 3: Comunidad ────────────────────────────────────────────────────

async function cargarComunidad() {
  try {
    const res = await strapiFetch('contribucion-comunidad', {
      status: 'published',
      fields: ['titulo', 'descripcion', 'slug', 'objetivo'],
      populate: { grupo: { fields: ['nombre', 'slug'] } },
      sort: ['createdAt:desc'],
      pagination: { pageSize: 100 },
    });

    const piezas = [];
    for (const contrib of res.data || []) {
      const slug = String(contrib.slug || contrib.documentId || '').trim();
      if (!slug) continue;

      const cuerpo = textoPlano(
        [contrib.titulo || '', contrib.descripcion || '', contrib.objetivo || '']
          .filter(Boolean)
          .join('. '),
      );
      if (cuerpo.length < 20) continue;

      const grupoNombre = String(contrib.grupo?.nombre || '').trim();
      const grupoSlug = String(contrib.grupo?.slug || '').trim();
      const canonical = grupoSlug ? `/comunidad/${grupoSlug}` : '/comunidad';

      piezas.push({
        id: `comunidad:${slug}`,
        tipo: 'comunidad',
        titulo: String(contrib.titulo || slug),
        resumen: String(contrib.descripcion || '').slice(0, 200),
        cuerpo,
        canonical,
        peso: 1,
      });
    }
    return piezas;
  } catch {
    return [];
  }
}
