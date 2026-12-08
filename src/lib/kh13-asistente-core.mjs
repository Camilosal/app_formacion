// KH-13.12 — asistente de ayuda fundamentado (REQ-16).
//
// El asistente no genera prosa: recupera párrafos del corpus editorial publicado y los cita.
// Toda frase que devuelve viene literal de un cuerpo vigente, y toda cita lleva su canónica.
// Si nada del corpus cubre la pregunta, el resultado es abstención, nunca una respuesta plausible.
//
// Sin modelo ni servicio externo: 169 piezas caben en un scoring léxico determinista, y un
// resultado determinista es auditable pieza por pieza.

import { canonicalUrl } from './kh13-editorial-taxonomia.mjs';

// Formas sin tilde: tokenizar normaliza antes de comparar, y un stopword acentuado no casaría.
const STOPWORDS = new Set([
  'de', 'del', 'la', 'el', 'los', 'las', 'un', 'una', 'unos', 'unas', 'que', 'con', 'por', 'para',
  'al', 'es', 'son', 'se', 'su', 'sus', 'en', 'y', 'o', 'u', 'a', 'lo', 'como', 'mas', 'pero',
  'muy', 'este', 'esta', 'estos', 'estas', 'eso', 'ese', 'esa', 'estan', 'tiene', 'tienen',
  'tengo', 'puedo', 'pueden', 'cual', 'cuales', 'donde', 'necesito', 'quiero', 'hacer', 'hay',
  'me', 'mi', 'mis', 'yo', 'tu', 'tus', 'te', 'le', 'les', 'nos', 'si', 'no', 'ya', 'ser', 'estar',
  'the', 'and', 'what', 'when', 'how',
]);

export const NORMALIZACION = { version: 'kh13.asistente.v1' };

export function normalizarTexto(texto) {
  return String(texto || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

export function tokenizar(texto) {
  const vistos = [];
  const unicos = new Set();
  for (const bruto of normalizarTexto(texto).split(/[^a-z0-9]+/)) {
    if (bruto.length < 3 || STOPWORDS.has(bruto) || unicos.has(bruto)) continue;
    unicos.add(bruto);
    vistos.push(bruto);
  }
  return vistos;
}

// El español flexiona por desinencia (-ar/-er/-ir/-ado/-iendo/-es/-os): sin raíz común, "descargo"
// no casa con "descargar" y el asistente se abstendría ante preguntas que el corpus sí responde.
// Raíz de 5 caracteres: une las flexiones de una misma palabra y es demasiado larga para que
// 'curso' empareje con 'cursor' o 'taller' con 'tallerito'.
export function raiz(token) {
  return token.length > 6 ? token.slice(0, 5) : token;
}

function raices(texto) {
  const set = new Set();
  for (const t of tokenizar(textoPlano(texto))) set.add(raiz(t));
  return set;
}

// El párrafo citado es el que más términos de la pregunta concentra; los empates se resuelven
// por orden de aparición para que la cita sea reproducible entre ejecuciones.
export function mejorParrafo(cuerpo, preguntaTokens, longitudMaxima = 320) {
  const raicesPregunta = preguntaTokens.map(raiz);
  let mejor = null;
  let mejorGolpes = 0;
  const parrafos = textoPlano(cuerpo).split(/\r?\n\s*\r?\n/);
  for (const parrafo of parrafos) {
    const limpio = parrafo.replace(/^[\s>#*+-]+/, '').replace(/\s+/g, ' ').trim();
    if (limpio.length < 24) continue;
    const fuentes = raices(limpio);
    let golpes = 0;
    for (const t of raicesPregunta) if (fuentes.has(t)) golpes += 1;
    if (golpes > mejorGolpes) {
      mejorGolpes = golpes;
      mejor = limpio;
    }
  }
  if (!mejor) return null;
  if (mejor.length <= longitudMaxima) return mejor;
  const corte = mejor.slice(0, longitudMaxima);
  const punto = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('? '), corte.lastIndexOf('! '));
  return (punto > 80 ? mejor.slice(0, punto + 1) : `${corte.trim()}…`);
}

function coincidencias(raicesPregunta, raicesFuente) {
  let n = 0;
  for (const t of raicesPregunta) if (raicesFuente.has(t)) n += 1;
  return n;
}

// Cobertura de la pregunta sobre cada pieza: título pesa tres veces porque es lo que el autor
// eligió para que lo encontraran, y el cuerpo aporta el resto sin dominar el ranking.
export function puntuarPieza(preguntaTokens, pieza) {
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
  const score =
    (3 * enTitulo + 2 * enResumen + enCuerpo) / (preguntaTokens.length * 3) +
    0.5 * (distintos / preguntaTokens.length);
  return { score: Number(score.toFixed(6)), coincidencias: distintos };
}

// El cuerpo editorial se guarda como HTML saneado. Para citar hay que pasar a texto plano: si no,
// los nombres de atributo ('img', 'src', 'alt') entran al índice y compiten con las palabras reales.
export function textoPlano(html) {
  return String(html || '')
    .replace(/<\s*(script|style)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ')
    .replace(/<\s*(br|\/p|\/li|\/h[1-6]|\/tr)\s*\/?\s*>/gi, '\n\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function proyectarPiezaPublicada(revision) {
  const art = revision?.articulo || {};
  const familia = String(art.familia || '').toLowerCase();
  const slug = String(art.slug || '').toLowerCase();
  return {
    clave: String(art.clave || ''),
    familia,
    slug,
    titulo: revision?.titulo || art.titulo || '',
    resumen: revision?.resumen || '',
    cuerpo: textoPlano(revision?.cuerpo || ''),
    numero: revision?.numero ?? null,
    digest: revision?.digest || null,
    canonical: canonicalUrl({ familia, slug }),
  };
}

// Umbral: sin dos términos distintos coincidentes, o sin un tercio de la pregunta cubierta,
// el corpus no responde y hay que decirlo. Un "no lo sé" cuesta una visita; una respuesta
// inventada sobre temas de salud, datos o dinero cuesta mucho más.
export const UMBRAL_COBERTURA = 1 / 3;

export function responderPregunta({ pregunta, piezas, umbral = UMBRAL_COBERTURA, maximo = 3 } = {}) {
  const tokens = tokenizar(pregunta);
  const textoPregunta = String(pregunta || '').trim();

  if (!textoPregunta) {
    return { tipo: 'abstencion', motivo: 'sin_pregunta', texto: '', fuentes: [] };
  }
  if (!tokens.length) {
    return { tipo: 'abstencion', motivo: 'sin_terminos', texto: '', fuentes: [] };
  }

  const clasificadas = [];
  for (const pieza of piezas || []) {
    if (!pieza?.canonical) continue;
    const { score, coincidencias } = puntuarPieza(tokens, pieza);
    if (score <= 0) continue;
    const cita = mejorParrafo(pieza.cuerpo, tokens);
    clasificadas.push({
      clave: pieza.clave,
      titulo: pieza.titulo,
      canonical: pieza.canonical,
      familia: pieza.familia,
      numero: pieza.numero,
      cita,
      score,
      coincidencias,
    });
  }

  const cubiertas = clasificadas
    .filter((c) => c.coincidencias >= 2 && c.score >= umbral && c.cita)
    .sort((a, b) => (b.score - a.score) || String(a.clave).localeCompare(String(b.clave)));

  if (!cubiertas.length) {
    return {
      tipo: 'abstencion',
      motivo: clasificadas.length ? 'cobertura_insuficiente' : 'sin_coincidencias',
      texto: 'Ninguna pieza publicada del Centro de Ayuda cubre tu pregunta. Te conectamos con una persona.',
      fuentes: [],
    };
  }

  const fuentes = cubiertas.slice(0, maximo);
  return {
    tipo: 'fundamentada',
    texto: fuentes.length === 1
      ? `Lo publicado sobre esto está en ${fuentes[0].titulo}.`
      : `Esto es lo que dicen las ${fuentes.length} piezas publicadas sobre el tema.`,
    fuentes,
  };
}
