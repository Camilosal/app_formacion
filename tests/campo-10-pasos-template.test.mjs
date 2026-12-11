import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CAMPO_10_FIELDS,
  INSIGHT_FAMILY_LABELS,
  NETWORK_CATEGORY_LABELS,
  validateCampo10Inputs,
  applyCampo10Template,
} from '../src/lib/campo-10-pasos-template.mjs';
import {
  evaluateLessonMinimums,
  projectStructureToBloques,
  validateAndNormalizeLessonStructure,
} from '../src/lib/lesson-structure-core.mjs';
import { validateAndNormalizeBloques } from '../src/lib/bloques-builder-core.mjs';

/* ── Field definitions ─────────────────────────────────────── */

test('CAMPO_10_FIELDS define los 10 bloques pedagógicos más campos auxiliares', () => {
  const requiredKeys = [
    'lesson_key',
    'block1_field_question',
    'block2_learning_benefit',
    'block3_plain_explanation',
    'block4_species_stage_example',
    'block5_checklist',
    'block6_practice_task',
    'block7_practice_module_href',
    'block8_follow_up_insight_family',
    'block9_network_category',
    'block10_editorial_meta',
  ];
  for (const key of requiredKeys) {
    const field = CAMPO_10_FIELDS.find((f) => f.key === key);
    assert.ok(field, `Missing field definition for "${key}"`);
    assert.ok(field.label, `Field "${key}" must have a label`);
    assert.ok(field.type, `Field "${key}" must have a type`);
  }

  // Enum fields must have options
  const b8 = CAMPO_10_FIELDS.find((f) => f.key === 'block8_follow_up_insight_family');
  assert.ok(b8.options.length >= 16, 'block8 must have at least 16 insight families');

  const b9 = CAMPO_10_FIELDS.find((f) => f.key === 'block9_network_category');
  assert.ok(b9.options.length >= 9, 'block9 must have at least 9 network categories');

  // Labels cover all enum values
  assert.equal(Object.keys(INSIGHT_FAMILY_LABELS).length, 16);
  assert.equal(Object.keys(NETWORK_CATEGORY_LABELS).length, 9);
});

/* ── Validation ────────────────────────────────────────────── */

test('validateCampo10Inputs rejects missing required fields', () => {
  const result = validateCampo10Inputs({});
  assert.equal(result.ok, false);
  assert.ok(result.errors.length > 0);
  // At least lesson_key, block1-7, block8, block9 should be flagged
  assert.ok(result.errors.some((e) => /Clave de la lección/.test(e)));
  assert.ok(result.errors.some((e) => /bloque 1/.test(e)));
});

test('validateCampo10Inputs rejects invalid enum values', () => {
  const result = validateCampo10Inputs({
    lesson_key: 'test-key',
    block1_field_question: '¿Cómo?',
    block2_learning_benefit: 'Beneficio claro.',
    block3_plain_explanation: 'Explicación.',
    block4_species_stage_example: 'Ejemplo.',
    block5_checklist: ['Paso 1'],
    block6_practice_task: 'Tarea.',
    block7_practice_module_href: '/registros',
    block8_follow_up_insight_family: 'invalid_family',
    block9_network_category: 'invalid_cat',
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => /bloque 8/.test(e)));
  assert.ok(result.errors.some((e) => /bloque 9/.test(e)));
});

test('validateCampo10Inputs rejects invalid practice URL', () => {
  const result = validateCampo10Inputs({
    lesson_key: 'test-key',
    block1_field_question: '¿Cómo?',
    block2_learning_benefit: 'Beneficio.',
    block3_plain_explanation: 'Explicación.',
    block4_species_stage_example: 'Ejemplo.',
    block5_checklist: ['Paso 1'],
    block6_practice_task: 'Tarea.',
    block7_practice_module_href: 'ftp://invalid',
    block8_follow_up_insight_family: 'huevos',
    block9_network_category: 'formacion',
  });
  assert.equal(result.ok, false);
  assert.ok(result.errors.some((e) => /bloque 7/.test(e)));
});

test('validateCampo10Inputs accepts valid inputs and normalizes tags', () => {
  const result = validateCampo10Inputs({
    lesson_key: 'p1-demo',
    purposes: 'Propósito 1\nPropósito 2',
    species: ['gallinas'],
    block1_field_question: '¿Cómo medir?',
    block2_learning_benefit: 'Ahorra insumo.',
    block3_plain_explanation: 'Explicación directa.',
    block4_species_stage_example: 'Ejemplo etapa postura.',
    block5_checklist: 'Paso 1\nPaso 2\n',
    block6_practice_task: 'Registrar 3 días.',
    block7_practice_module_href: '/registros',
    block8_follow_up_insight_family: 'huevos',
    block9_network_category: 'formacion',
    block10_editorial_meta: '{"version":"1.0.0"}',
  });
  assert.equal(result.ok, true);
  assert.deepEqual(result.inputs.purposes, ['Propósito 1', 'Propósito 2']);
  assert.deepEqual(result.inputs.species, ['gallinas']);
  assert.deepEqual(result.inputs.block5_checklist, ['Paso 1', 'Paso 2']);
  assert.deepEqual(result.inputs.block10_editorial_meta, { version: '1.0.0' });
});

/* ── Template application ──────────────────────────────────── */

test('applyCampo10Template rellena las 4 estaciones obligatorias', () => {
  const inputs = {
    lesson_key: 'p1-bioseguridad',
    purposes: ['Diagnosticar riesgos'],
    species: ['gallinas ponedoras'],
    block1_field_question: '¿Cómo blindar el galpón?',
    block2_learning_benefit: 'Reduce mortalidad evitable.',
    block3_plain_explanation: 'Control de accesos y pediluvio.',
    block4_species_stage_example: 'Aplicar antes de ingreso de pollitas.',
    block5_checklist: ['Preparar solución', 'Instalar tapete'],
    block6_practice_task: 'Registra reposición de pediluvio 5 días.',
    block7_practice_module_href: '/registros',
    block8_follow_up_insight_family: 'bioseguridad',
    block9_network_category: 'formacion',
    block10_editorial_meta: { version: '1.0.0' },
    advertencia_seguridad: 'Usar guantes al preparar solución.',
  };

  const result = applyCampo10Template(inputs);
  assert.equal(result.ok, true);

  const est = result.estructura.estaciones;

  // Introducción: block1 + block2 as content, block2 as objective + purposes
  assert.ok(est.introduccion.contenido.includes('¿Cómo blindar el galpón?'));
  assert.ok(est.introduccion.contenido.includes('Reduce mortalidad evitable.'));
  assert.ok(est.introduccion.objetivos.includes('Reduce mortalidad evitable.'));
  assert.ok(est.introduccion.objetivos.includes('Diagnosticar riesgos'));

  // Cápsula: block3 and block4 as text items
  assert.equal(est.capsula.items.length, 2);
  assert.equal(est.capsula.items[0].titulo, 'Explicación práctica');
  assert.equal(est.capsula.items[0].contenido, 'Control de accesos y pediluvio.');
  assert.equal(est.capsula.items[1].titulo, 'Ejemplo aplicado');
  assert.equal(est.capsula.items[1].contenido, 'Aplicar antes de ingreso de pollitas.');

  // Reto: block6 as desafio, block5 as pasos, block7 as enlace, advertencia
  assert.equal(est.reto.desafio, 'Registra reposición de pediluvio 5 días.');
  assert.deepEqual(est.reto.pasos, ['Preparar solución', 'Instalar tapete']);
  assert.equal(est.reto.enlace_practica, '/registros');
  assert.equal(est.reto.advertencia_seguridad, 'Usar guantes al preparar solución.');

  // Minimums: template covers introduccion, capsula, reto but NOT verificacion
  const min = evaluateLessonMinimums(result.estructura);
  assert.equal(min.ok, false);
  assert.equal(min.completedRequired, 3);
  assert.deepEqual(
    min.missing.map((m) => m.key),
    ['verificacion'],
  );
});

test('applyCampo10Template with brand defaults overrides block8/block9', () => {
  const inputs = {
    lesson_key: 'p1-demo',
    block1_field_question: '¿Cómo?',
    block2_learning_benefit: 'Beneficio.',
    block3_plain_explanation: 'Explicación.',
    block4_species_stage_example: 'Ejemplo.',
    block5_checklist: ['Paso 1'],
    block6_practice_task: 'Tarea.',
    block7_practice_module_href: '/practica',
    block8_follow_up_insight_family: 'huevos',
    block9_network_category: 'formacion',
  };

  const brandDefaults = {
    default_insight_family: 'mortalidad',
    default_network_category: 'tecnicos',
  };

  const result = applyCampo10Template(inputs, brandDefaults);
  assert.equal(result.ok, true);
  assert.equal(result.campo10Block.block8_follow_up_insight_family, 'mortalidad');
  assert.equal(result.campo10Block.block9_network_category, 'tecnicos');
});

test('Round-trip: template → estaciones → projectStructureToBloques produces valid blocks', () => {
  const inputs = {
    lesson_key: 'p1-roundtrip',
    purposes: [],
    species: [],
    block1_field_question: '¿Cómo medir temperatura?',
    block2_learning_benefit: 'Detecta estrés térmico temprano.',
    block3_plain_explanation: 'Uso de termómetros y registros.',
    block4_species_stage_example: 'Gallinas en postura.',
    block5_checklist: ['Calibrar termómetro', 'Registrar mañana y tarde'],
    block6_practice_task: 'Registra temperatura 3 días.',
    block7_practice_module_href: '/registros',
    block8_follow_up_insight_family: 'mortalidad',
    block9_network_category: 'formacion',
    block10_editorial_meta: { version: '2.0.0' },
  };

  const template = applyCampo10Template(inputs);
  assert.equal(template.ok, true);

  // Validate the estructura
  const normalized = validateAndNormalizeLessonStructure(template.estructura);
  assert.equal(normalized.ok, true);

  // Project to bloques with the campo10 block as existing
  const existingBloques = [template.campo10Block];
  const projected = projectStructureToBloques(template.estructura, existingBloques);

  // campo-10-pasos block must be preserved
  assert.ok(projected.some((b) => b.__component === 'leccion.campo-10-pasos'));

  // The projected blocks should pass validation
  const validation = validateAndNormalizeBloques(projected);
  assert.equal(validation.ok, true);
});
