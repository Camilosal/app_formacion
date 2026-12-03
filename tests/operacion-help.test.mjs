import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FIELD_HELP, helpAttrs, SECTION_HELP } from '../src/lib/operacion-help.mjs';

test('SECTION_HELP cubre las 10 secciones operativas con guía, pasos y variables', () => {
  const expectedSections = [
    'panel_operativo',
    'catalogo_cursos',
    'tab_ficha',
    'tab_curriculo',
    'tab_ediciones',
    'tab_estudiantes',
    'constructor_bloques',
    'asistencia_qr',
    'matriculas_global',
    'entregas_global',
  ];

  for (const key of expectedSections) {
    const entry = SECTION_HELP[key];
    assert.ok(entry, `Falta SECTION_HELP.${key}`);
    assert.ok(entry.title && entry.summary, `Título/resumen faltante en ${key}`);
    assert.ok(Array.isArray(entry.steps) && entry.steps.length >= 2, `Pasos insuficientes en ${key}`);
  }
});

test('FIELD_HELP y helpAttrs producen atributos válidos y seguros para tooltips inline', () => {
  const sampleKeys = [
    'prog_titulo',
    'prog_slug',
    'prog_min_progreso',
    'mod_titulo',
    'lec_preview',
    'importador_md',
    'bloque_video_id',
    'bloque_quiz_correcta',
    'bloque_campo_b8',
    'edicion_codigo',
    'gb_emision_lote',
    'op_qr_input',
  ];

  for (const k of sampleKeys) {
    assert.ok(FIELD_HELP[k], `Falta FIELD_HELP.${k}`);
    const attrs = helpAttrs(k);
    assert.equal(attrs['data-help-title'], FIELD_HELP[k].title);
    assert.equal(attrs['data-help-text'], FIELD_HELP[k].text);
  }

  assert.deepEqual(helpAttrs('clave_inexistente'), {});
});
