/**
 * Gina — Síntesis de respuesta del asistente general.
 *
 * Sin LLM externo. Usa scoring léxico sobre el corpus unificado y construye
 * respuestas naturales por plantilla con citas, follow-ups y navegación.
 *
 * Memoria de sesión: acepta contexto de conversación previa y resultado del
 * diagnóstico Gina para personalizar la respuesta.
 */

import {
  normalizarTexto,
  tokenizar,
  raiz,
  mejorParrafo,
  textoPlano,
} from './kh13-asistente-core.mjs';

const STOPWORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'que', 'con', 'por', 'para',
  'al', 'es', 'son', 'se', 'su', 'sus', 'en', 'y', 'o', 'u', 'a', 'lo', 'como', 'mas', 'pero',
  'muy', 'este', 'esta', 'estos', 'estas', 'eso', 'ese', 'esa', 'estan', 'tiene', 'tienen',
  'tengo', 'puedo', 'pueden', 'cual', 'cuales', 'donde', 'necesito', 'quiero', 'hacer', 'hay',
  'me', 'mi', 'mis', 'yo', 'tu', 'tus', 'te', 'le', 'les', 'nos', 'si', 'no', 'ya', 'ser', 'estar',
  'gina', 'iwage', 'portal', 'sitio', 'pagina',
]);

const UMBRAL_COBERTURA = 1 / 3;

/**
 * @typedef {Object} GinaContexto
 * @property {string} [pagina] — URL de la página actual.
 * @property {string} [momento] — Resultado del diagnóstico Gina (explorar, comprender, etc.).
 * @property {string[]} [historial] — Queries anteriores de la sesión.
 */

/**
 * @typedef {Object} GinaRagHit
 * @property {string} id — ID del chunk.
 * @property {number} score — Score de similitud vectorial (0-1).
 * @property {Object} payload — Payload del chunk (recurso_slug, title, text, etc.).
 */

/**
 * @typedef {Object} GinaCita
 * @property {string} titulo
 * @property {string} canonical
 * @property {string} excerpt
 * @property {'ayuda'|'recurso'|'comunidad'} tipo
 * @property {string} [tipo_recurso]
 * @property {number} score
 * @property {boolean} [rag] — Si proviene de búsqueda vectorial.
 */

/**
 * @typedef {Object} GinaRespuesta
 * @property {'fundamentada'|'abstencion'|'navegacion'} tipo
 * @property {string} texto — Respuesta natural.
 * @property {GinaCita[]} citas
 * @property {string[]} followUps — Preguntas sugeridas.
 * @property {{label: string, href: string}[]} navegacion
 * @property {{label: string, href: string}[]} escalamiento
 * @property {string} [motivo] — Solo para abstención.
 */

function raices(texto) {
  const set = new Set();
  const tokens = tokenizar(texto);
  for (const t of tokens) set.add(raiz(t));
  return set;
}

function coincidencias(raicesPregunta, raicesFuente) {
  let n = 0;
  for (const t of raicesPregunta) if (raicesFuente.has(t)) n += 1;
  return n;
}

function puntuarPieza(preguntaTokens, pieza) {
  if (!preguntaTokens.length) return { score: 0, coincidencias: 0 };
  const raicesPregunta = preguntaTokens.map(raiz);
  const titulo = raices(pieza.titulo);
  const resumen = raices(pieza.resumen);
  const cuerpo = raices(pieza.cuerpo);

  const enTitulo = coincidencias(raicesPregunta, titulo);
  const enResumen = coincidencias(raicesPregunta, resumen);
  const enCuerpo = coincidencias(raicesPregunta, cuerpo);

  const distintos = new Set(
    raicesPregunta.filter((t) => titulo.has(t) || resumen.has(t) || cuerpo.has(t)),
  ).size;

  if (distintos === 0) return { score: 0, coincidencias: 0 };

  // El título pesa 3x, el resumen 2x, el cuerpo 1x. El peso de la fuente multiplica.
  const raw = (3 * enTitulo + 2 * enResumen + enCuerpo) / (preguntaTokens.length * 3);
  const diversidad = 0.5 * (distintos / preguntaTokens.length);
  const pesoFuente = pieza.peso || 1;
  const score = (raw + diversidad) * (pesoFuente / 3);

  return { score: Number(score.toFixed(6)), coincidencias: distintos };
}

/**
 * Genera preguntas de seguimiento basadas en los términos de la pregunta
 * que no fueron cubiertos por los resultados.
 */
function generarFollowUps(pregunta, resultados, tipoPrincipal) {
  const followUps = [];

  if (tipoPrincipal === 'recurso') {
    followUps.push('¿Qué necesito para inscribirme?');
    followUps.push('¿Hay recursos relacionados?');
  } else if (tipoPrincipal === 'ayuda') {
    followUps.push('¿Dónde encuentro más detalles?');
    followUps.push('¿Cómo contacto al equipo?');
  } else if (tipoPrincipal === 'comunidad') {
    followUps.push('¿Cómo me uno a este grupo?');
    followUps.push('¿Qué otras comunidades hay?');
  } else {
    followUps.push('¿Qué recursos hay sobre este tema?');
    followUps.push('¿Cómo puedo empezar?');
  }

  return followUps.slice(0, 3);
}

/**
 * Genera sugerencias de navegación basadas en los resultados y la página actual.
 */
function generarNavegacion(resultados, pagina) {
  const nav = [];
  const tiposVistos = new Set(resultados.slice(0, 3).map((r) => r.tipo));

  if (tiposVistos.has('recurso')) {
    nav.push({ label: 'Explorar catálogo', href: '/explorar' });
  }
  if (tiposVistos.has('ayuda')) {
    nav.push({ label: 'Centro de Ayuda', href: '/ayuda' });
  }
  if (tiposVistos.has('comunidad')) {
    nav.push({ label: 'Comunidad', href: '/comunidad' });
  }

  // Si hay múltiples tipos, ofrecer búsqueda
  if (tiposVistos.size > 1) {
    const query = resultados[0]?.titulo || '';
    nav.push({ label: `Buscar "${query.slice(0, 30)}"`, href: `/explorar?q=${encodeURIComponent(query.slice(0, 30))}` });
  }

  return nav.slice(0, 3);
}

const ESCALAMIENTO = [
  { etiqueta: 'Centro de Ayuda', url: '/ayuda' },
  { etiqueta: 'Contactar al equipo', url: '/contacto' },
  { etiqueta: 'Comunidad', url: '/comunidad' },
];

/**
 * Respuestas predefinidas para preguntas frecuentes de orientación.
 * Evita depender del scoring léxico cuando la intención es clara.
 */
const RESPUESTAS_PREDEFINIDAS = [
  {
    patrones: ['recursos disponibles', 'qué recursos hay', 'recursos'],
    tipo: 'fundamentada',
    texto: 'Tenemos cursos aplicados, protocolos de campo, formatos y plantillas, rutas de aprendizaje, microlecciones y acompañamientos especializados. Explora el catálogo para ver lo que hay disponible.',
    navegacion: [
      { label: 'Explorar catálogo', href: '/explorar' },
      { label: 'Ver rutas de aprendizaje', href: '/explorar?tab=rutas' },
    ],
  },
  {
    patrones: ['cómo empiezo', 'empezar', 'inicio', 'primer paso'],
    tipo: 'fundamentada',
    texto: 'Para empezar te recomiendo explorar el catálogo y identificar qué momento describes mejor: ¿tienes una idea, necesitas aprender algo específico, o ya estás implementando? Gina puede orientarte con un diagnóstico rápido.',
    navegacion: [
      { label: 'Explorar catálogo', href: '/explorar' },
      { label: 'Diagnóstico Gina', href: '/' },
    ],
  },
  {
    patrones: ['momento de aprendizaje', 'qué es un momento'],
    tipo: 'fundamentada',
    texto: 'Los momentos de aprendizaje describen en qué etapa estás: Explorar (descubrir posibilidades), Comprender (aprender teoría), Preparar (organizar recursos), Experimentar (probar en contexto), Implementar (hacer realidad), o Compartir (transmitir aprendizajes). No hay un orden obligatorio.',
    navegacion: [
      { label: 'Ver momentos', href: '/#momentos' },
      { label: 'Explorar catálogo', href: '/explorar' },
    ],
  },
];

function buscarRespuestaPredefinida(pregunta) {
  const preguntaLower = pregunta.toLowerCase();
  for (const resp of RESPUESTAS_PREDEFINIDAS) {
    for (const patron of resp.patrones) {
      if (preguntaLower.includes(patron)) {
        return { ...resp, citas: [], followUps: [], escalamiento: ESCALAMIENTO };
      }
    }
  }
  return null;
}

/**
 * Convierte hits vectoriales de Qdrant al shape de cita de Gina.
 */
function convertirRagHits(ragHits = []) {
  const vistos = new Map();
  
  for (const hit of ragHits) {
    const p = hit?.payload || {};
    const recursoSlug = String(p.recurso_slug || '').trim();
    if (!recursoSlug) continue;
    
    // Deduplicar por recurso (agrupar chunks del mismo recurso)
    if (vistos.has(recursoSlug)) {
      const existente = vistos.get(recursoSlug);
      // Mantener el chunk con mejor score
      if (hit.score > existente.score) {
        existente.score = hit.score;
        existente.excerpt = String(p.text || '').slice(0, 180);
        existente.leccionTitulo = String(p.leccion_titulo || '');
      }
      existente.chunks += 1;
      continue;
    }
    
    vistos.set(recursoSlug, {
      recursoSlug,
      titulo: String(p.title || recursoSlug),
      canonical: `/explorar/${recursoSlug}`,
      tipo: 'recurso',
      tipo_recurso: String(p.tipo_recurso || 'curso'),
      excerpt: String(p.text || '').slice(0, 180),
      score: hit.score,
      leccionTitulo: String(p.leccion_titulo || ''),
      chunks: 1,
    });
  }
  
  return Array.from(vistos.values());
}

/**
 * Sintetiza la respuesta de Gina.
 *
 * @param {object} opts
 * @param {string} opts.pregunta — Texto de la pregunta.
 * @param {import('./gina-corpus.mjs').GinaPieza[]} opts.corpus — Corpus unificado.
 * @param {GinaContexto} [opts.contexto] — Contexto de sesión.
 * @param {GinaRagHit[]} [opts.ragHits] — Hits de búsqueda vectorial Qdrant.
 * @param {boolean} [opts.ragNeural=false] — Si los ragHits usan embeddings neuronales (ajusta el umbral).
 * @returns {GinaRespuesta}
 */
export function responderGina({ pregunta, corpus, contexto = {}, ragHits = [], ragNeural = false } = {}) {
  const textoPregunta = String(pregunta || '').trim();

  if (!textoPregunta) {
    return {
      tipo: 'abstencion',
      motivo: 'sin_pregunta',
      texto: 'Escribe tu pregunta y te ayudo a encontrar lo que necesitas.',
      citas: [],
      followUps: ['¿Qué recursos hay disponibles?', '¿Cómo empiezo en Iwagé?', '¿Qué es un momento de aprendizaje?'],
      navegacion: [
        { label: 'Explorar catálogo', href: '/explorar' },
        { label: 'Centro de Ayuda', href: '/ayuda' },
      ],
      escalamiento: ESCALAMIENTO,
    };
  }

  const tokens = tokenizar(textoPregunta);
  if (!tokens.length) {
    return {
      tipo: 'abstencion',
      motivo: 'sin_terminos',
      texto: 'No alcanzo a identificar los términos de tu pregunta. ¿Puedes reformularla?',
      citas: [],
      followUps: [],
      navegacion: [{ label: 'Explorar catálogo', href: '/explorar' }],
      escalamiento: ESCALAMIENTO,
    };
  }

  // Respuestas predefinidas para preguntas frecuentes de orientación
  const predefinida = buscarRespuestaPredefinida(textoPregunta);
  if (predefinida) {
    return {
      ...predefinida,
      followUps: ['¿Qué tipos de recursos hay?', '¿Cómo me inscribo?', '¿Hay recursos gratuitos?'],
    };
  }

  // Scoring
  const clasificadas = [];
  for (const pieza of corpus) {
    if (!pieza?.canonical) continue;
    const { score, coincidencias } = puntuarPieza(tokens, pieza);
    if (score <= 0) continue;
    const cita = mejorParrafo(pieza.cuerpo, tokens);
    clasificadas.push({
      id: pieza.id,
      tipo: pieza.tipo,
      titulo: pieza.titulo,
      canonical: pieza.canonical,
      tipo_recurso: pieza.tipo_recurso,
      cita,
      score,
      coincidencias,
    });
  }

  const cubiertas = clasificadas
    .filter((c) => c.coincidencias >= 2 && c.score >= UMBRAL_COBERTURA && c.cita)
    .sort((a, b) => b.score - a.score || String(a.id).localeCompare(String(b.id)));

  // ─── Fusión con resultados vectoriales (RAG) ─────────────────────────────
  const ragCitas = convertirRagHits(ragHits);
  // Umbral adaptativo:
  // - Neural (all-MiniLM-L6-v2, 384-dim): scores relevantes >0.50, irrelevantes ~0.30 → umbral 0.40
  // - Determinista (SHA-256, 256-dim sparse): scores máx ~0.19 → umbral 0.10
  const RAG_UMBRAL = ragNeural ? 0.40 : 0.10;
  const ragUtiles = ragCitas.filter((r) => r.score >= RAG_UMBRAL);
  
  // Si no hay resultados léxicos pero sí vectoriales, usar RAG
  if (!cubiertas.length && ragUtiles.length > 0) {
    const top = ragUtiles.slice(0, 3);
    const texto = `Encontré contenido relevante en recursos del catálogo sobre tu consulta:`;
    
    const citas = top.map((r) => ({
      titulo: r.titulo,
      canonical: r.canonical,
      excerpt: r.excerpt,
      tipo: 'recurso',
      tipo_recurso: r.tipo_recurso,
      score: r.score,
      rag: true,
    }));
    
    const followUps = generarFollowUps(textoPregunta, top, 'recurso');
    const navegacion = generarNavegacion(top.map((r) => ({ ...r, tipo: 'recurso' })), contexto.pagina);
    
    let textoFinal = texto;
    if (contexto.momento) {
      const momentoLabel = {
        explorar: 'Explorar', comprender: 'Comprender', preparar: 'Preparar',
        experimentar: 'Experimentar', implementar: 'Implementar', compartir: 'Compartir',
      }[contexto.momento] || contexto.momento;
      textoFinal += ` Según tu diagnóstico, estás en el momento ${momentoLabel}.`;
    }
    
    return {
      tipo: 'fundamentada',
      texto: textoFinal,
      citas,
      followUps,
      navegacion,
      escalamiento: ESCALAMIENTO,
    };
  }
  
  // Si hay ambos, enrichir citas léxicas con excerpts de RAG cuando coincidan
  if (cubiertas.length > 0 && ragUtiles.length > 0) {
    const ragBySlug = new Map(ragUtiles.map((r) => [r.recursoSlug, r]));
    for (const cita of cubiertas) {
      // Extraer slug del ID (formato: "recurso:slug")
      const slug = String(cita.id || '').replace(/^recurso:/, '');
      const ragHit = ragBySlug.get(slug);
      if (ragHit && ragHit.excerpt) {
        // Usar excerpt de RAG si es más largo/relevante
        if (ragHit.excerpt.length > (cita.cita || '').length) {
          cita.cita = ragHit.excerpt;
          cita.rag = true;
        }
      }
    }
  }

  // Sin resultados
  if (!cubiertas.length) {
    const query = textoPregunta.slice(0, 60);
    return {
      tipo: 'abstencion',
      motivo: clasificadas.length ? 'cobertura_insuficiente' : 'sin_coincidencias',
      texto: `No encontré contenido publicado que cubra "${query}". Te sugiero explorar estas rutas:`,
      citas: [],
      followUps: [
        `Buscar "${query}" en el catálogo`,
        '¿Qué recursos hay disponibles?',
        '¿Cómo contacto al equipo?',
      ],
      navegacion: [
        { label: `Buscar "${query}" en el catálogo`, href: `/explorar?q=${encodeURIComponent(query)}` },
        { label: 'Centro de Ayuda', href: '/ayuda' },
      ],
      escalamiento: ESCALAMIENTO,
    };
  }

  // Construir respuesta
  const top = cubiertas.slice(0, 3);
  const tipoPrincipal = top[0].tipo;

  // Texto de respuesta
  let texto;
  if (top.length === 1) {
    const r = top[0];
    const tipoLabel = r.tipo === 'recurso' ? (r.tipo_recurso || 'recurso') : r.tipo === 'ayuda' ? 'artículo de ayuda' : 'contribución de comunidad';
    texto = `Sobre tu consulta, encontré ${tipoLabel}: "${r.titulo}". ${r.cita ? r.cita : ''}`;
  } else {
    const tipos = [...new Set(top.map((r) => r.tipo))];
    const tipoDescripcion = tipos.length === 1
      ? tipos[0] === 'recurso' ? 'recursos del catálogo' : tipos[0] === 'ayuda' ? 'artículos de ayuda' : 'contribuciones de comunidad'
      : `${tipos.length} tipos de contenido`;
    texto = `Encontré ${tipoDescripcion} relacionados con tu consulta:`;
  }

  // Personalización con momento diagnóstico
  if (contexto.momento) {
    const momentoLabel = {
      explorar: 'Explorar',
      comprender: 'Comprender',
      preparar: 'Preparar',
      experimentar: 'Experimentar',
      implementar: 'Implementar',
      compartir: 'Compartir',
    }[contexto.momento] || contexto.momento;
    texto += ` Según tu diagnóstico, estás en el momento ${momentoLabel}.`;
  }

  // Citas
  const citas = top.map((r) => ({
    titulo: r.titulo,
    canonical: r.canonical,
    excerpt: (r.cita || '').slice(0, 180),
    tipo: r.tipo,
    tipo_recurso: r.tipo_recurso,
    score: r.score,
  }));

  // Follow-ups
  const followUps = generarFollowUps(textoPregunta, top, tipoPrincipal);

  // Navegación
  const navegacion = generarNavegacion(top, contexto.pagina);

  return {
    tipo: 'fundamentada',
    texto,
    citas,
    followUps,
    navegacion,
    escalamiento: ESCALAMIENTO,
  };
}
