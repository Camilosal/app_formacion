import crypto from 'node:crypto';

export const RAG_EMBEDDING_DIM = 256;
export const RAG_MODES = ['tutor_socratico', 'resistencia_calibrada', 'copiloto_aumentacion'];
export const STUDENT_RAG_MODES = ['tutor_socratico', 'resistencia_calibrada'];

const STOPWORDS_ES = new Set([
  'para', 'como', 'esto', 'esta', 'este', 'unos', 'unas', 'pero', 'porque',
  'entre', 'sobre', 'desde', 'hasta', 'donde', 'cuando', 'quien', 'cual',
  'todo', 'toda', 'todos', 'todas', 'cada', 'solo', 'puede', 'pueden',
  'hacer', 'tiene', 'tienen', 'como', 'para', 'aqui', 'alla', 'ante', 'bajo',
]);

function cleanStr(value) {
  return String(value ?? '').trim();
}

export function stripHtmlAndPii(raw) {
  let text = cleanStr(raw)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Redacta correos o teléfonos accidentales en contenido antes de indexar
  text = text
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[redacted-email]')
    .replace(/\+?\d[\d\s\-()]{7,}\d/g, '[redacted-phone]');
  return text;
}

export function normalizeTextForTokens(raw) {
  return stripHtmlAndPii(raw)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function tokenizeForEmbedding(raw) {
  const normalized = normalizeTextForTokens(raw);
  if (!normalized) return [];
  const words = normalized
    .split(' ')
    .filter((w) => w.length >= 2 && !STOPWORDS_ES.has(w));
  const tokens = [...words];
  for (let i = 0; i < words.length - 1; i += 1) {
    tokens.push(`${words[i]}_${words[i + 1]}`);
  }
  return tokens;
}

export function embedTextDeterministic(raw, dim = RAG_EMBEDDING_DIM) {
  const vec = new Array(dim).fill(0);
  const tokens = tokenizeForEmbedding(raw);
  if (tokens.length === 0) {
    vec[0] = 1;
    return vec;
  }
  for (const token of tokens) {
    const digest = crypto.createHash('sha256').update(token).digest();
    const idx = digest.readUInt16BE(0) % dim;
    const sign = (digest[2] & 1) === 0 ? 1 : -1;
    const weight = token.includes('_') ? 1.35 : 1.0;
    vec[idx] += sign * weight;
  }
  let normSq = 0;
  for (let i = 0; i < dim; i += 1) {
    normSq += vec[i] * vec[i];
  }
  const norm = Math.sqrt(normSq);
  if (norm === 0) {
    vec[0] = 1;
    return vec;
  }
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function chunkUuidFromKey(key) {
  const hex = crypto.createHash('sha256').update(cleanStr(key)).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `a${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

export function splitTextIntoChunks(rawText, { maxChars = 750, overlapChars = 120 } = {}) {
  const text = stripHtmlAndPii(rawText);
  if (!text) return [];
  if (text.length <= maxChars) return [text];

  const chunks = [];
  let cursor = 0;
  while (cursor < text.length) {
    let end = Math.min(text.length, cursor + maxChars);
    if (end < text.length) {
      const lastSpace = text.lastIndexOf(' ', end);
      if (lastSpace > cursor + Math.floor(maxChars * 0.5)) {
        end = lastSpace;
      }
    }
    const piece = text.slice(cursor, end).trim();
    if (piece) chunks.push(piece);
    if (end >= text.length) break;
    cursor = Math.max(end - overlapChars, cursor + 1);
  }
  return chunks;
}

function extractBlockTextForRag(block) {
  if (!block || typeof block !== 'object') return '';
  const parts = [];

  for (const key of [
    'titulo',
    'contenido',
    'contenido_html',
    'texto',
    'resumen',
    'descripcion',
    'consigna',
    'block1_field_question',
    'block2_learning_benefit',
    'block3_plain_explanation',
    'block4_species_stage_example',
    'block6_practice_task',
    'error_frecuente_emt',
    'advertencia_seguridad',
  ]) {
    const val = stripHtmlAndPii(block[key] || '');
    if (val) parts.push(val);
  }

  for (const arrKey of ['items_json', 'block5_checklist_json']) {
    if (Array.isArray(block[arrKey])) {
      for (const item of block[arrKey]) {
        const text =
          typeof item === 'string'
            ? stripHtmlAndPii(item)
            : stripHtmlAndPii(item?.label || item?.texto || '');
        if (text) parts.push(text);
      }
    }
  }

  if (Array.isArray(block.preguntas_json)) {
    for (const q of block.preguntas_json) {
      const prompt = stripHtmlAndPii(q?.pregunta || q?.enunciado || q?.question || '');
      if (prompt) parts.push(prompt);
    }
  }

  return parts.join('. ');
}

export function buildKnowledgeChunksForResource(recurso, { maxChars = 750 } = {}) {
  if (!recurso || typeof recurso !== 'object') return [];
  // Barrera de confidencialidad KH-11.8: nunca indexar expedientes privados ni notas restringidas en RAG/Qdrant.
  if (
    recurso.indexable_rag === false ||
    recurso.es_expediente_privado === true ||
    cleanStr(recurso.tipo_entidad) === 'expediente_acompanamiento' ||
    Boolean(cleanStr(recurso.notas_restringidas)) ||
    Boolean(cleanStr(recurso.reserva_ref))
  ) {
    return [];
  }
  const recursoSlug = cleanStr(recurso.slug);
  if (!recursoSlug) return [];

  const marcaSlug = cleanStr(recurso.marca?.slug || 'iwage_hub');
  const semver = cleanStr(recurso.version_actual || '1.0.0');
  const basePayload = {
    recurso_slug: recursoSlug,
    recurso_document_id: cleanStr(recurso.documentId),
    marca_slug: marcaSlug,
    nivel: cleanStr(recurso.nivel || 'introductorio'),
    tipo_recurso: cleanStr(recurso.tipo_recurso || 'curso'),
    estado: cleanStr(recurso.estado || 'publicado'),
    semver,
  };

  const sections = [];
  const summaryParts = [
    cleanStr(recurso.titulo),
    cleanStr(recurso.subtitulo),
    stripHtmlAndPii(recurso.resumen || recurso.descripcion || ''),
    cleanStr(recurso.objetivo_aprendizaje),
    cleanStr(recurso.criterio_evidencia_ltem),
  ].filter(Boolean);

  if (summaryParts.length > 0) {
    sections.push({
      leccionSlug: '__overview__',
      leccionTitulo: cleanStr(recurso.titulo) || recursoSlug,
      rawText: summaryParts.join('. '),
    });
  }

  const prog = recurso.programa_aprendizaje || recurso.programa || {};
  const modulos = Array.isArray(prog.modulos) ? prog.modulos : [];
  for (const mod of modulos) {
    const modTitle = cleanStr(mod?.titulo);
    const lecciones = Array.isArray(mod?.lecciones) ? mod.lecciones : [];
    for (const lec of lecciones) {
      const lecSlug = cleanStr(lec?.slug || lec?.documentId || `leccion-${sections.length + 1}`);
      const lecTitle = cleanStr(lec?.titulo) || lecSlug;
      const bloquesTexto = Array.isArray(lec?.bloques)
        ? lec.bloques.map(extractBlockTextForRag).filter(Boolean).join('. ')
        : '';
      const lecText = [
        modTitle ? `Módulo: ${modTitle}` : '',
        `Lección: ${lecTitle}`,
        stripHtmlAndPii(lec?.resumen || lec?.descripcion || ''),
        stripHtmlAndPii(lec?.contenido_md || lec?.contenido_html || lec?.contenido || ''),
        stripHtmlAndPii(lec?.instruccion_practica || lec?.consigna_practica || lec?.consigna_emt || ''),
        bloquesTexto,
      ]
        .filter(Boolean)
        .join('. ');
      if (lecText.length > 20) {
        sections.push({
          leccionSlug: lecSlug,
          leccionTitulo: lecTitle,
          rawText: lecText,
        });
      }
    }
  }

  const points = [];
  for (const sec of sections) {
    const slices = splitTextIntoChunks(sec.rawText, { maxChars });
    slices.forEach((slice, idx) => {
      const pointKey = `${recursoSlug}:${sec.leccionSlug}:${semver}:${idx}`;
      points.push({
        id: chunkUuidFromKey(pointKey),
        vector: embedTextDeterministic(`${recurso.titulo || ''} ${sec.leccionTitulo} ${slice}`),
        payload: {
          ...basePayload,
          leccion_slug: sec.leccionSlug,
          leccion_titulo: sec.leccionTitulo,
          chunk_index: idx,
          title: cleanStr(recurso.titulo) || recursoSlug,
          text: slice,
        },
      });
    });
  }
  return points;
}

export function resolveAuthorizedResourceSlugs(grantsOrLibraryItems = [], now = new Date()) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const slugs = new Set();

  for (const entry of Array.isArray(grantsOrLibraryItems) ? grantsOrLibraryItems : []) {
    if (!entry || typeof entry !== 'object') continue;
    // Library item shape (`mi-biblioteca-loader`)
    if ('accesoVigente' in entry) {
      if (entry.accesoVigente === true && entry.recursoSlug) {
        slugs.add(cleanStr(entry.recursoSlug));
      }
      continue;
    }
    // Raw `concesion-acceso` shape
    const estado = cleanStr(entry.estado);
    if (estado !== 'vigente') continue;
    if (entry.revocado_at) continue;
    if (entry.hasta_at) {
      const hastaMs = new Date(entry.hasta_at).getTime();
      if (Number.isFinite(hastaMs) && hastaMs <= nowMs) continue;
    }
    const slug = cleanStr(entry.recurso?.slug || entry.recursoSlug);
    if (slug) slugs.add(slug);
  }

  return Array.from(slugs);
}

export function buildQdrantAccessFilter({
  authorizedResourceSlugs = [],
  requestedResourceSlug = null,
  brandSlug = null,
} = {}) {
  const allowedSlugs = Array.from(
    new Set((Array.isArray(authorizedResourceSlugs) ? authorizedResourceSlugs : []).map(cleanStr).filter(Boolean)),
  );
  if (allowedSlugs.length === 0) {
    return { allowed: false, reason: 'no_active_access_grants', filter: null };
  }

  const reqSlug = cleanStr(requestedResourceSlug);
  if (reqSlug && !allowedSlugs.includes(reqSlug)) {
    return { allowed: false, reason: 'access_grant_required', filter: null };
  }

  const targetSlugs = reqSlug ? [reqSlug] : allowedSlugs;
  const must = [
    {
      key: 'recurso_slug',
      match: { any: targetSlugs },
    },
  ];

  const cleanBrand = cleanStr(brandSlug);
  if (cleanBrand) {
    must.push({
      key: 'marca_slug',
      match: { value: cleanBrand },
    });
  }

  return {
    allowed: true,
    reason: 'ok',
    targetSlugs,
    filter: { must },
  };
}

const DISALLOWED_OUTPUT_PATTERNS = [
  /respuesta exacta\s*:/i,
  /copia y pega esta entrega/i,
  /aprobado autom[aá]ticamente por ia/i,
  /certificado emitido autom[aá]ticamente/i,
];

export function validatePedagogicalAssistantOutput(text, mode = 'tutor_socratico') {
  const clean = cleanStr(text);
  if (!clean) {
    return { valid: false, reason: 'empty_output' };
  }
  for (const pattern of DISALLOWED_OUTPUT_PATTERNS) {
    if (pattern.test(clean)) {
      return { valid: false, reason: 'disallowed_resolutive_or_autograde_phrase', pattern: pattern.source };
    }
  }
  if (!RAG_MODES.includes(mode)) {
    return { valid: false, reason: 'invalid_mode' };
  }
  return { valid: true, reason: 'ok' };
}

export function buildPedagogicalAssistantResponse({
  query,
  mode = 'tutor_socratico',
  retrievedChunks = [],
  telemetrySummary = null,
  leccionTitulo = '',
} = {}) {
  const normalizedMode = RAG_MODES.includes(mode) ? mode : 'tutor_socratico';
  const cleanQuery = stripHtmlAndPii(query);
  const citations = (Array.isArray(retrievedChunks) ? retrievedChunks : []).slice(0, 3).map((hit) => {
    const p = hit?.payload || hit || {};
    return {
      recursoSlug: cleanStr(p.recurso_slug),
      recursoTitulo: cleanStr(p.title),
      leccionSlug: cleanStr(p.leccion_slug),
      leccionTitulo: cleanStr(p.leccion_titulo),
      excerpt: cleanStr(p.text).slice(0, 180),
      score: Number((hit?.score ?? 0).toFixed(4)),
    };
  });

  const focusTopic = cleanStr(leccionTitulo) || citations[0]?.leccionTitulo || 'tu práctica en curso';
  const anchorExcerpt = citations[0]?.excerpt
    ? `Fragmento de referencia (${citations[0].leccionTitulo}): "${citations[0].excerpt}..."`
    : 'Aún no hay fragmentos indexados para este criterio en tu recurso autorizado.';

  const telemetryNote =
    telemetrySummary && telemetrySummary.available && Array.isArray(telemetrySummary.summaries) && telemetrySummary.summaries.length > 0
      ? ` Lectura ambiental de referencia: ${telemetrySummary.summaries.map((s) => `${s.label}: ${s.value}${s.unit || ''}`).join(' · ')}.`
      : '';

  let message = '';
  let guidingQuestions = [];

  if (normalizedMode === 'resistencia_calibrada') {
    message =
      `Resistencia calibrada sobre "${focusTopic}": no te daré una plantilla cerrada de entrega. ` +
      `Contrasta tu hipótesis frente a las variables reales de campo y justifica el criterio LTEM de observación.${telemetryNote} ${anchorExcerpt}`;
    guidingQuestions = [
      `Respecto a "${cleanQuery.slice(0, 90)}", ¿qué variable observable medirías antes y después para probar si tu intervención funcionó?`,
      '¿Qué supuesto de tu diseño fallaría primero bajo lluvia intensa, sequía o cambio de sustrato?',
      '¿Qué evidencia fotográfica o bitácora mínima respaldaría tu decisión sin ambigüedades?',
    ];
  } else if (normalizedMode === 'copiloto_aumentacion') {
    message =
      `Copiloto docente de aumentación para "${focusTopic}": resume patrones de duda y contexto técnico autorizado sin calificar ni aprobar entregas automáticamente.${telemetryNote} ${anchorExcerpt}`;
    guidingQuestions = [
      'Revisa en la cohorte qué entregas quedaron en nivel 1 o 2 en ejecución práctica (criterio B).',
      'Comprueba si la brecha proviene de medición de campo o de la comprensión del protocolo base.',
    ];
  } else {
    message =
      `Guía socrática sobre "${focusTopic}": te acompaño con preguntas de diagnóstico basadas únicamente en tus recursos con acceso vigente.${telemetryNote} ${anchorExcerpt}`;
    guidingQuestions = [
      `Sobre "${cleanQuery.slice(0, 90)}", ¿cuál es el resultado práctico que necesitas observar primero en tu entorno real?`,
      '¿Qué paso previo de la lección ya verificaste y qué dato concreto te falta registrar?',
    ];
  }

  const check = validatePedagogicalAssistantOutput(message, normalizedMode);
  if (!check.valid) {
    message =
      `Guía metodológica (${normalizedMode}): formula tu observación de campo y justifica con evidencia real de tu práctica.`;
  }

  return {
    mode: normalizedMode,
    nonResolutive: true,
    autoGradingDisabled: true,
    message,
    guidingQuestions,
    citations,
  };
}

export function clusterCohortEmtDiagnostics(entregas = []) {
  const byCriteria = new Map();
  const pendingReview = [];
  let belowLevel3Count = 0;

  for (const e of Array.isArray(entregas) ? entregas : []) {
    if (!e || typeof e !== 'object') continue;
    const estado = cleanStr(e.estado_revision);
    if (estado === 'pendiente' || estado === 'en_revision') {
      pendingReview.push(cleanStr(e.documentId));
    }
    const exec = Number(e.rubrica_json?.scores?.B_ejecucion ?? e.rubrica_json?.nivelMinimo ?? 0);
    if (Number.isFinite(exec) && exec > 0 && exec < 3) {
      belowLevel3Count += 1;
    }
    const leccionTitulo = cleanStr(e.leccion?.titulo || 'Práctica general');
    const current = byCriteria.get(leccionTitulo) || {
      leccionTitulo,
      totalEntregas: 0,
      bajoUmbral: 0,
      pendientes: 0,
    };
    current.totalEntregas += 1;
    if (exec > 0 && exec < 3) current.bajoUmbral += 1;
    if (estado === 'pendiente' || estado === 'en_revision') current.pendientes += 1;
    byCriteria.set(leccionTitulo, current);
  }

  return {
    totalEntregasAnalizadas: Array.isArray(entregas) ? entregas.length : 0,
    pendientesRevisionHumana: pendingReview.length,
    entregasBajoUmbralNivel3: belowLevel3Count,
    clustersPorLeccion: Array.from(byCriteria.values()).sort((a, b) => b.bajoUmbral - a.bajoUmbral || b.pendientes - a.pendientes),
    disclaimer: 'Diagnóstico asistido de aumento docente; la aprobación de rúbrica Tier 6 es exclusivamente humana.',
  };
}
