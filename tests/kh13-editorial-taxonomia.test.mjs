import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDITORIAL_ROLES,
  EDITORIAL_ROLE_LABELS,
  normalizeEditorialRoles,
} from '../src/lib/kh-governance-core.mjs';
import {
  FAMILIAS_EDITORIALES,
  PREFIJO_POR_FAMILIA,
  familiaDeClave,
  validarClaveEditorial,
  validarSlugEditorial,
  canonicalUrl,
  normalizarAudiencia,
} from '../src/lib/kh13-editorial-taxonomia.mjs';

test('KH-13: EDITORIAL_ROLES incluye revisor', () => {
  assert.ok(EDITORIAL_ROLES.includes('revisor'));
  assert.equal(typeof EDITORIAL_ROLE_LABELS.revisor, 'string');
});

test('KH-13: normalizeEditorialRoles acepta el rol nuevo y sigue retrocompatible', () => {
  assert.deepEqual(normalizeEditorialRoles({ editorialRoles: ['revisor'] }), ['revisor']);
  // roles previos intactos
  assert.ok(EDITORIAL_ROLES.includes('autor_productor'));
  assert.ok(EDITORIAL_ROLES.includes('superadmin'));
});

test('taxonomía: familias y prefijos estables', () => {
  assert.deepEqual(FAMILIAS_EDITORIALES, ['ayuda','institucional','glosario','politica','novedad']);
  assert.equal(PREFIJO_POR_FAMILIA.ayuda, 'AY');
  assert.equal(PREFIJO_POR_FAMILIA.politica, 'CF');
});

test('taxonomía: familiaDeClave y validarClaveEditorial', () => {
  assert.equal(familiaDeClave('AY-042'), 'ayuda');
  assert.equal(familiaDeClave('CF-007'), 'politica');
  assert.equal(familiaDeClave('XX-001'), null);
  assert.equal(validarClaveEditorial('AY-042', 'ayuda').ok, true);
  assert.equal(validarClaveEditorial('AY-42').ok, false);      // formato inválido
  assert.equal(validarClaveEditorial('INS-003', 'ayuda').ok, false); // prefijo no coincide
});

test('taxonomía: slug, canonical URL y audiencia', () => {
  assert.equal(validarSlugEditorial('como-sembrar-cafe').ok, true);
  assert.equal(validarSlugEditorial('Con Espacios').ok, false);
  assert.equal(canonicalUrl({ familia: 'ayuda', slug: 'como-sembrar-cafe' }), '/articulos/ayuda/como-sembrar-cafe');
  assert.deepEqual(normalizarAudiencia('  Agricultor, CAFICULTOR '), ['agricultor','caficultor']);
  assert.deepEqual(normalizarAudiencia(null), []);
});
