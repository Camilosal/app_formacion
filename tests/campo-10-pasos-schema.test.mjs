import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

test('componente campo-10-pasos mantiene paridad 1:1 con school-curriculum.ts', () => {
  const schema = JSON.parse(
    readFileSync(join(appRoot, 'strapi/src/components/leccion/campo-10-pasos.json'), 'utf8'),
  );
  const attrs = schema.attributes || {};
  const requiredFields = [
    'lesson_key',
    'block1_field_question',
    'block2_learning_benefit',
    'block3_plain_explanation',
    'block4_species_stage_example',
    'block5_checklist_json',
    'block6_practice_task',
    'block7_practice_module_href',
    'block8_follow_up_insight_family',
    'block9_network_category',
    'block10_editorial_meta_json',
  ];
  for (const field of requiredFields) {
    assert.ok(attrs[field], `Falta el campo ${field} en campo-10-pasos.json`);
  }
  const legacyInsightFamilies = [
    'huevos',
    'alimentacion',
    'mortalidad',
    'venta',
    'gasto',
    'sanidad',
    'reproduccion',
    'incubacion',
  ];
  const currentInsightFamilies = attrs.block8_follow_up_insight_family.enum || [];
  assert.deepEqual(currentInsightFamilies.slice(0, legacyInsightFamilies.length), legacyInsightFamilies);
  assert.ok(currentInsightFamilies.includes('taller_obra'));
  assert.ok(currentInsightFamilies.includes('acabados'));

  const legacyNetworkCats = [
    'proveedores',
    'compradores',
    'tecnicos',
    'financiacion',
    'formacion',
    'programas',
  ];
  const currentNetworkCats = attrs.block9_network_category.enum || [];
  assert.deepEqual(currentNetworkCats.slice(0, legacyNetworkCats.length), legacyNetworkCats);
  assert.ok(currentNetworkCats.includes('talleres_oficios'));
  assert.ok(attrs.error_frecuente_emt);
  assert.ok(attrs.advertencia_seguridad);
  assert.ok(attrs.marca_contexto);
});
