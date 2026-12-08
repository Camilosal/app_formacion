/**
 * Tests de aceptación para Gina — Orientación de punto de partida.
 *
 * Verifica la función determinista evaluarGina() contra los criterios
 * de aceptación definidos en el spec.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluarGina,
  GINA_PREGUNTAS,
  MOMENTOS_GINA,
  MOMENTO_GINA_LABEL,
  MOMENTO_GINA_ICONO,
  MOMENTO_GINA_ORIENTACION,
  MOMENTO_GINA_RECURSOS,
  MOMENTO_GINA_DESTINO,
  MOMENTO_GINA_CTA_LABEL,
  MOMENTO_GINA_FACETA,
} from '../src/lib/gina-orientacion-core.mjs';

// ─── Criterios de aceptación ────────────────────────────────────────────────

test('0,0,0,0 → Explorar', () => {
  const r = evaluarGina({ proposito: 0, conocimiento: 0, preparacion: 0, experiencia: 0 });
  assert.equal(r.momento, 'explorar');
});

test('1,1,1,1 → Comprender', () => {
  const r = evaluarGina({ proposito: 1, conocimiento: 1, preparacion: 1, experiencia: 1 });
  assert.equal(r.momento, 'comprender');
});

test('2,2,1,0 → Preparar', () => {
  const r = evaluarGina({ proposito: 2, conocimiento: 2, preparacion: 1, experiencia: 0 });
  assert.equal(r.momento, 'preparar');
});

test('2,2,2,1 → Experimentar', () => {
  const r = evaluarGina({ proposito: 2, conocimiento: 2, preparacion: 2, experiencia: 1 });
  assert.equal(r.momento, 'experimentar');
});

test('2,2,3,2 → Implementar', () => {
  const r = evaluarGina({ proposito: 2, conocimiento: 2, preparacion: 3, experiencia: 2 });
  assert.equal(r.momento, 'implementar');
});

test('3,3,3,4 → Compartir', () => {
  const r = evaluarGina({ proposito: 3, conocimiento: 3, preparacion: 3, experiencia: 4 });
  assert.equal(r.momento, 'compartir');
});

// ─── Integridad del resultado ───────────────────────────────────────────────

test('el resultado tiene todos los campos requeridos', () => {
  const r = evaluarGina({ proposito: 2, conocimiento: 2, preparacion: 2, experiencia: 1 });
  for (const field of ['momento', 'label', 'orientacion', 'recursos', 'destino', 'ctaLabel', 'facetas', 'explicacion']) {
    assert.ok(r[field] !== undefined, `Falta campo: ${field}`);
  }
});

test('el momento del resultado es uno de los seis momentos válidos', () => {
  const inputs = [
    { proposito: 0, conocimiento: 0, preparacion: 0, experiencia: 0 },
    { proposito: 1, conocimiento: 1, preparacion: 1, experiencia: 1 },
    { proposito: 2, conocimiento: 2, preparacion: 1, experiencia: 0 },
    { proposito: 2, conocimiento: 2, preparacion: 2, experiencia: 1 },
    { proposito: 2, conocimiento: 2, preparacion: 3, experiencia: 2 },
    { proposito: 3, conocimiento: 3, preparacion: 3, experiencia: 4 },
  ];
  for (const input of inputs) {
    const r = evaluarGina(input);
    assert.ok(MOMENTOS_GINA.includes(r.momento), `${r.momento} no está en MOMENTOS_GINA`);
  }
});

// ─── Integridad de datos ────────────────────────────────────────────────────

test('GINA_PREGUNTAS tiene 4 preguntas con opciones', () => {
  assert.equal(GINA_PREGUNTAS.length, 4);
  for (const q of GINA_PREGUNTAS) {
    assert.ok(q.id, 'Cada pregunta tiene id');
    assert.ok(q.enunciado, 'Cada pregunta tiene enunciado');
    assert.ok(q.opciones.length >= 4, 'Cada pregunta tiene al menos 4 opciones');
    for (const o of q.opciones) {
      assert.equal(typeof o.valor, 'number', 'Cada opción tiene valor numérico');
      assert.ok(o.texto, 'Cada opción tiene texto');
    }
  }
});

test('todos los momentos tienen datos completos en los mapas', () => {
  for (const m of MOMENTOS_GINA) {
    assert.ok(MOMENTO_GINA_LABEL[m], `Falta label para ${m}`);
    assert.ok(MOMENTO_GINA_ICONO[m], `Falta icono para ${m}`);
    assert.ok(MOMENTO_GINA_ORIENTACION[m], `Falta orientacion para ${m}`);
    assert.ok(MOMENTO_GINA_RECURSOS[m], `Falta recursos para ${m}`);
    assert.ok(MOMENTO_GINA_DESTINO[m], `Falta destino para ${m}`);
    assert.ok(MOMENTO_GINA_CTA_LABEL[m], `Falta ctaLabel para ${m}`);
    assert.ok(Array.isArray(MOMENTO_GINA_FACETA[m]), `Falta facetas para ${m}`);
  }
});

// ─── Lógica de orientación ──────────────────────────────────────────────────

test('propósito = 0 siempre resulta en Explorar (independiente de otras respuestas)', () => {
  const r = evaluarGina({ proposito: 0, conocimiento: 3, preparacion: 3, experiencia: 4 });
  assert.equal(r.momento, 'explorar');
});

test('experiencia = 4 con propósito ≥ 2 resulta en Compartir', () => {
  const r = evaluarGina({ proposito: 2, conocimiento: 3, preparacion: 3, experiencia: 4 });
  assert.equal(r.momento, 'compartir');
});

test('conocimiento = 0 resulta en Comprender', () => {
  const r = evaluarGina({ proposito: 2, conocimiento: 0, preparacion: 2, experiencia: 2 });
  assert.equal(r.momento, 'comprender');
});

test('la explicación del resultado es un texto no vacío', () => {
  const r = evaluarGina({ proposito: 1, conocimiento: 1, preparacion: 1, experiencia: 1 });
  assert.ok(r.explicacion.length > 20, 'La explicación debe ser sustancial');
});
