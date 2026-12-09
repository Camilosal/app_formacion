/**
 * Motor de búsqueda TF-IDF para el catálogo público de Formación.
 *
 * Adaptado del search-engine de app_espacios_plus. Reemplaza la búsqueda
 * vectorial Qdrant (que requiere embeddings nativos no disponibles en Alpine)
 * con scoring TF-IDF local tokenizado, normalización de diacríticos en
 * español, stop-words y ponderación por campo.
 *
 * Arquitectura:
 *   1. Cargar catálogo público (ya cacheado por loadPublicCatalog).
 *   2. Tokenizar query → extraer términos significativos (sin stop-words).
 *   3. Score de cada recurso con TF-IDF ponderado por campo.
 *   4. Retornar resultados planos + agrupados por tipo de recurso.
 */

// ── Scoring primitives ──────────────────────────────────────────────────────

export function tokenize(text) {
  if (!text) return [];
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length > 2);
}

const STOP_WORDS = new Set([
  'que', 'los', 'las', 'una', 'uno', 'del', 'por', 'con', 'para', 'como',
  'mas', 'pero', 'sus', 'este', 'esta', 'son', 'hay', 'fue', 'ser', 'muy',
  'cual', 'donde', 'cuando', 'cuanto', 'tambien', 'sobre', 'entre', 'desde',
  'hasta', 'hacia', 'sin', 'nos', 'les', 'ese', 'esa', 'esos', 'esas',
  'esto', 'estos', 'estas', 'otro', 'otra', 'otros', 'otras', 'tiene',
  'tengo', 'necesito', 'quiero', 'gustaria', 'busco', 'hace', 'hacer',
  'puede', 'puedo', 'estan', 'mio', 'mia', 'nuestro', 'nuestra', 'todo',
  'toda', 'todos', 'todas', 'cualquier', 'cualquiera', 'asi', 'cada',
  'luego', 'ante', 'bajo', 'contra', 'segun', 'durante', 'traves',
]);

export function extractTerms(query) {
  return tokenize(query).filter((t) => !STOP_WORDS.has(t));
}

export function termScore(fieldText, terms, weight) {
  if (!fieldText) return 0;
  const tokens = new Set(tokenize(fieldText));
  let score = 0;
  for (const term of terms) {
    if (tokens.has(term)) {
      score += weight;
    } else {
      // partial / prefix match (40% weight)
      for (const tok of Array.from(tokens)) {
        if (tok.length > 3 && (tok.startsWith(term) || term.startsWith(tok))) {
          score += weight * 0.4;
          break;
        }
      }
    }
  }
  return score;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function stripHtml(text) {
  if (!text) return '';
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/[#*_`~[\]]/g, '')
    .trim();
}

function truncate(text, max) {
  if (!text || text.length <= max) return text || '';
  return text.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

// ── Types ────────────────────────────────────────────────────────────────────

/**
 * @typedef {Object} SearchResult
 * @property {string} type - tipo de recurso (guia, curso, taller, etc.)
 * @property {string} title
 * @property {string} description
 * @property {string} url
 * @property {string|null} image
 * @property {string} badge - etiqueta legible del tipo
 * @property {number} score
 * @property {string} slug
 * @property {object} [meta]
 */

/**
 * @typedef {Object} SearchResponse
 * @property {string} query
 * @property {SearchResult[]} results
 * @property {Record<string, SearchResult[]>} grouped
 * @property {number} total
 */

// ── Badge labels ─────────────────────────────────────────────────────────────

const TYPE_BADGES = {
  guia: 'Guía',
  curso: 'Curso',
  taller: 'Taller',
  protocolo: 'Protocolo',
  formato: 'Formato',
  plano: 'Plano',
  ruta: 'Ruta',
  microleccion: 'Microlección',
  acompanamiento: 'Acompañamiento',
  evento: 'Evento',
  recurso: 'Recurso',
};

function resolveBadge(item) {
  const tipo = item.tipoRecurso || '';
  return TYPE_BADGES[tipo] || item.tipoRecursoLabel || 'Recurso';
}

function resolveType(item) {
  const tipo = item.tipoRecurso || '';
  if (tipo in TYPE_BADGES) return tipo;
  return 'recurso';
}

// ── Main search function ─────────────────────────────────────────────────────

/**
 * @param {string} rawQuery
 * @param {Array<Record<string, any>>} catalogItems - items del catálogo público
 * @returns {SearchResponse}
 */
export function searchCatalog(rawQuery, catalogItems) {
  const q = stripHtml(rawQuery).slice(0, 120).trim();
  const terms = extractTerms(q);

  if (terms.length === 0) {
    return { query: q, results: [], grouped: {}, total: 0 };
  }

  /** @type {SearchResult[]} */
  const results = [];

  for (const item of catalogItems) {
    let score = 0;

    // Campos principales con ponderación descendente
    score += termScore(item.titulo, terms, 4);
    score += termScore(item.subtitulo, terms, 3);
    score += termScore(item.resumen, terms, 2.5);
    score += termScore(item.descripcion, terms, 1.5);

    // Categoría / mundo de conocimiento
    score += termScore(item.categoria?.nombreCorto, terms, 2);
    score += termScore(item.categoria?.nombre, terms, 1.5);

    // Tipo de recurso (label)
    score += termScore(item.tipoRecursoLabel, terms, 1.5);

    // Marca
    score += termScore(item.marca?.nombre, terms, 1);

    // Momentos de necesidad
    if (Array.isArray(item.momentosNecesidad)) {
      for (const m of item.momentosNecesidad) {
        score += termScore(m, terms, 1);
      }
    }
    if (Array.isArray(item.momentosNecesidadLabels)) {
      for (const m of item.momentosNecesidadLabels) {
        score += termScore(m, terms, 0.8);
      }
    }

    // Modalidad
    score += termScore(item.modalidadEntregaLabel, terms, 0.5);

    // Nivel
    score += termScore(item.nivel, terms, 0.5);

    // Type-intent boosts
    const tipo = item.tipoRecurso || '';
    if (tipo === 'curso' && terms.some((t) => ['curso', 'capacitacion', 'aprender', 'formacion', 'certificar'].includes(t))) {
      score += 4;
    }
    if (tipo === 'taller' && terms.some((t) => ['taller', 'practico', 'manos', 'armar', 'construir', 'hacer'].includes(t))) {
      score += 4;
    }
    if (tipo === 'guia' && terms.some((t) => ['guia', 'aprender', 'manual', 'tutorial', 'instruccion'].includes(t))) {
      score += 4;
    }
    if (tipo === 'protocolo' && terms.some((t) => ['protocolo', 'procedimiento', 'paso', 'operar'].includes(t))) {
      score += 4;
    }
    if (tipo === 'ruta' && terms.some((t) => ['ruta', 'camino', 'secuencia', 'etapa', 'progresion'].includes(t))) {
      score += 4;
    }
    if (tipo === 'acompanamiento' && terms.some((t) => ['mentor', 'asesoria', 'acompanar', 'consultar', 'experto'].includes(t))) {
      score += 4;
    }
    if (tipo === 'evento' && terms.some((t) => ['evento', 'charla', 'demostracion', 'feria', 'encuentro'].includes(t))) {
      score += 3;
    }

    // Gratuitos tienen ligero boost
    if (item.condicionAcceso === 'gratuito') score += 1;

    if (score <= 0) continue;

    const type = resolveType(item);
    results.push({
      type,
      title: item.titulo || '',
      description: truncate(stripHtml(item.resumen || item.descripcion || ''), 140),
      url: `/p/${item.slug}`,
      image: item.portadaUrl || null,
      badge: resolveBadge(item),
      score,
      slug: item.slug,
      meta: {
        categoria: item.categoria?.nombreCorto || null,
        modalidad: item.modalidadEntregaLabel || null,
        nivel: item.nivel || null,
        madurez: item.madurezLabel || null,
        marca: item.marca?.nombre || null,
      },
    });
  }

  // Ordenar por score descendente
  results.sort((a, b) => b.score - a.score);

  // Agrupar por tipo
  const grouped = {};
  for (const r of results) {
    if (!grouped[r.type]) grouped[r.type] = [];
    grouped[r.type].push(r);
  }

  return {
    query: q,
    results,
    grouped,
    total: results.length,
  };
}
