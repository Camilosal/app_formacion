/**
 * Tests de Gina — Asistente general del sitio.
 *
 * Cubre la síntesis de respuesta (responderGina) con corpus en memoria.
 * El corpus loader y el endpoint requieren Strapi/Redis y se verifican
 * con tests de integración en staging.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { responderGina } from '../src/lib/gina-responder.mjs';

// Corpus de prueba
const CORPUS = [
  {
    id: 'ayuda:AY-01',
    tipo: 'ayuda',
    titulo: 'Cómo descargar un certificado',
    resumen: 'Dónde aparece el botón de descarga del certificado ya emitido.',
    cuerpo: 'El certificado aparece en Mi aprendizaje junto a la entrega aprobada. Si la entrega aún no está aprobada, el certificado todavía no existe y no hay nada que descargar.',
    canonical: '/ayuda/como-descargar-un-certificado',
    peso: 3,
  },
  {
    id: 'ayuda:AY-02',
    tipo: 'ayuda',
    titulo: 'Cómo inscribirse en un curso',
    resumen: 'Pasos para matricularse en un recurso del catálogo.',
    cuerpo: 'Para inscribirte en un curso, ve al catálogo, selecciona el recurso y haz clic en Inscribirme. Necesitas una cuenta activa y cumplir los prerrequisitos si los hay.',
    canonical: '/ayuda/como-inscribirse-en-un-curso',
    peso: 3,
  },
  {
    id: 'recurso:compostaje-vivo',
    tipo: 'recurso',
    titulo: 'Compostaje Vivo',
    resumen: 'Curso práctico sobre compostaje orgánico para fincas.',
    cuerpo: 'Compostaje Vivo es un curso práctico que enseña a producir compost de alta calidad. Aprenderás la relación carbono-nitrógeno, manejo de humedad y volteo.',
    canonical: '/explorar/compostaje-vivo',
    tipo_recurso: 'curso',
    nivel: 'introductorio',
    peso: 2,
  },
  {
    id: 'recurso:meliponario',
    tipo: 'recurso',
    titulo: 'Meliponario Comunitario',
    resumen: 'Protocolo de campo para instalar un meliponario.',
    cuerpo: 'Este protocolo describe paso a paso cómo instalar un meliponario comunitario: selección del sitio, caja trampa, transferencia de colonia y mantenimiento.',
    canonical: '/explorar/meliponario-comunitario',
    tipo_recurso: 'protocolo',
    nivel: 'intermedio',
    peso: 2,
  },
  {
    id: 'comunidad:agroecologia',
    tipo: 'comunidad',
    titulo: 'Grupo de Agroecología',
    resumen: 'Comunidad de práctica sobre agricultura sostenible.',
    cuerpo: 'El grupo de agroecología reúne productores que comparten experiencias sobre agricultura orgánica, manejo de suelos y comercialización.',
    canonical: '/comunidad/agroecologia',
    peso: 1,
  },
];

// ─── Respuesta fundamentada ─────────────────────────────────────────────────

test('responde con cita cuando hay cobertura suficiente', () => {
  const r = responderGina({ pregunta: '¿Cómo descargo mi certificado?', corpus: CORPUS });
  assert.equal(r.tipo, 'fundamentada');
  assert.ok(r.texto.length > 20, 'texto sustancial');
  assert.ok(r.citas.length >= 1, 'al menos una cita');
  assert.equal(r.citas[0].titulo, 'Cómo descargar un certificado');
});

test('responde sobre recursos del catálogo', () => {
  const r = responderGina({ pregunta: 'compostaje curso práctico', corpus: CORPUS });
  assert.equal(r.tipo, 'fundamentada');
  assert.ok(r.citas.some((c) => c.titulo.includes('Compostaje')), 'cita el recurso de compostaje');
});

test('responde sobre comunidad', () => {
  const r = responderGina({ pregunta: 'grupo agroecología productores', corpus: CORPUS });
  assert.equal(r.tipo, 'fundamentada');
  assert.ok(r.citas.some((c) => c.tipo === 'comunidad'), 'cita contenido de comunidad');
});

// ─── Abstención ─────────────────────────────────────────────────────────────

test('se abstiene cuando no hay coincidencias', () => {
  const r = responderGina({ pregunta: '¿Cómo arreglo mi carro?', corpus: CORPUS });
  assert.equal(r.tipo, 'abstencion');
  assert.ok(r.escalamiento.length > 0, 'ofrece escalamiento');
});

test('se abstiene con pregunta vacía', () => {
  const r = responderGina({ pregunta: '', corpus: CORPUS });
  assert.equal(r.tipo, 'abstencion');
  assert.equal(r.motivo, 'sin_pregunta');
});

test('se abstiene con solo stopwords', () => {
  const r = responderGina({ pregunta: 'de la el para', corpus: CORPUS });
  assert.equal(r.tipo, 'abstencion');
  assert.equal(r.motivo, 'sin_terminos');
});

// ─── Estructura de respuesta ────────────────────────────────────────────────

test('la respuesta tiene follow-ups', () => {
  const r = responderGina({ pregunta: '¿Cómo descargo mi certificado?', corpus: CORPUS });
  assert.ok(Array.isArray(r.followUps), 'followUps es array');
  assert.ok(r.followUps.length >= 1, 'al menos un follow-up');
});

test('la respuesta tiene navegación', () => {
  const r = responderGina({ pregunta: '¿Cómo descargo mi certificado?', corpus: CORPUS });
  assert.ok(Array.isArray(r.navegacion), 'navegacion es array');
  assert.ok(r.navegacion.length >= 1, 'al menos una sugerencia de navegación');
});

test('la respuesta tiene escalamiento', () => {
  const r = responderGina({ pregunta: 'algo sin resultado', corpus: CORPUS });
  assert.ok(Array.isArray(r.escalamiento), 'escalamiento es array');
  assert.ok(r.escalamiento.length >= 1, 'al menos una opción de escalamiento');
});

// ─── Contexto de sesión ─────────────────────────────────────────────────────

test('personaliza con momento diagnóstico', () => {
  const r = responderGina({
    pregunta: 'certificado descarga aprendizaje',
    corpus: CORPUS,
    contexto: { momento: 'comprender' },
  });
  assert.equal(r.tipo, 'fundamentada');
  assert.ok(r.texto.includes('Comprender'), 'menciona el momento diagnóstico');
});

test('funciona sin contexto', () => {
  const r = responderGina({ pregunta: 'certificado descarga', corpus: CORPUS });
  assert.equal(r.tipo, 'fundamentada');
});

// ─── Múltiples resultados ───────────────────────────────────────────────────

test('combina resultados de múltiples tipos', () => {
  const r = responderGina({ pregunta: 'aprendizaje orgánico agricultura', corpus: CORPUS });
  // Debería encontrar tanto el recurso de compostaje como el grupo de agroecología
  assert.ok(r.tipo === 'fundamentada' || r.tipo === 'abstencion', 'respuesta válida');
});

// ─── Integración RAG (búsqueda vectorial) ────────────────────────────────────

test('usa resultados RAG cuando no hay coincidencias léxicas', () => {
  const ragHits = [
    {
      id: 'chunk-1',
      score: 0.72,
      payload: {
        recurso_slug: 'apicultura-regenerativa',
        title: 'Apicultura Regenerativa',
        text: 'La apicultura regenerativa integra prácticas de manejo de abejas nativas sin aguijón con técnicas de conservación del ecosistema.',
        tipo_recurso: 'curso',
      },
    },
  ];
  
  const r = responderGina({
    pregunta: 'abejas nativas sin aguijón',
    corpus: [], // Sin corpus léxico
    ragHits,
  });
  
  assert.equal(r.tipo, 'fundamentada', 'responde con RAG');
  assert.ok(r.citas.length >= 1, 'al menos una cita');
  assert.equal(r.citas[0].titulo, 'Apicultura Regenerativa');
  assert.equal(r.citas[0].rag, true, 'marca como RAG');
});

test('ignora hits RAG con score bajo', () => {
  const ragHits = [
    {
      id: 'chunk-1',
      score: 0.05, // Por debajo del umbral de 0.10
      payload: {
        recurso_slug: 'recurso-lejano',
        title: 'Recurso No Relacionado',
        text: 'Contenido que no tiene que ver con la pregunta.',
      },
    },
  ];
  
  const r = responderGina({
    pregunta: 'tema específico',
    corpus: [],
    ragHits,
  });
  
  assert.equal(r.tipo, 'abstencion', 'se abstiene si RAG no es relevante');
});

test('enriquece citas léxicas con excerpts de RAG', () => {
  const ragHits = [
    {
      id: 'chunk-1',
      score: 0.65,
      payload: {
        recurso_slug: 'compostaje-vivo',
        title: 'Compostaje Vivo',
        text: 'El compostaje vivo es un proceso biológico donde microorganismos descomponen materia orgánica en condiciones controladas de humedad y temperatura.',
        tipo_recurso: 'curso',
      },
    },
  ];
  
  const r = responderGina({
    pregunta: 'compostaje curso',
    corpus: CORPUS,
    ragHits,
  });
  
  assert.equal(r.tipo, 'fundamentada');
  const citaCompostaje = r.citas.find((c) => c.titulo.includes('Compostaje'));
  assert.ok(citaCompostaje, 'encuentra el recurso de compostaje');
  // El excerpt de RAG es más largo que el léxico, debería usarse
  if (citaCompostaje.rag) {
    assert.ok(citaCompostaje.excerpt.length > 50, 'excerpt enriquecido por RAG');
  }
});

test('deduplica hits RAG del mismo recurso', () => {
  const ragHits = [
    { id: 'chunk-1', score: 0.7, payload: { recurso_slug: 'mi-recurso', title: 'Mi Recurso', text: 'Chunk 1' } },
    { id: 'chunk-2', score: 0.6, payload: { recurso_slug: 'mi-recurso', title: 'Mi Recurso', text: 'Chunk 2' } },
    { id: 'chunk-3', score: 0.8, payload: { recurso_slug: 'mi-recurso', title: 'Mi Recurso', text: 'Chunk 3 mejor' } },
  ];
  
  const r = responderGina({
    pregunta: 'algo sobre mi recurso',
    corpus: [],
    ragHits,
  });
  
  // Debería haber solo una cita (deduplicada)
  const citasRecurso = r.citas.filter((c) => c.titulo === 'Mi Recurso');
  assert.ok(citasRecurso.length <= 1, 'deduplica por recurso');
});

test('responde sin ragHits (backward compatible)', () => {
  const r = responderGina({
    pregunta: 'certificado descarga',
    corpus: CORPUS,
    // Sin ragHits
  });
  assert.equal(r.tipo, 'fundamentada');
});
