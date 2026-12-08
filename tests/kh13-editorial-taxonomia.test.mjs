import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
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
  canonizarClaveEditorial,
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
  assert.equal(validarClaveEditorial('INS-003', 'ayuda').ok, false); // prefijo no coincide
});

// VE-01 (KH-13.1-R1): la AMC escribe los identificadores sobre todo con dos dígitos.
// Un identificador tiene dos representaciones y NO dos identidades: la forma externa
// se conserva tal cual (prohibido renumerar) y la identidad canónica rellena el
// número a tres dígitos. Esta prueba reemplaza la aserción antigua que declaraba
// `AY-42` inválida — la regla que el auditorio encontró equivocada.
test('VE-01: forma externa y forma canónica son la misma identidad', () => {
  const v2 = validarClaveEditorial('AY-01', 'ayuda');
  const v3 = validarClaveEditorial('AY-001', 'ayuda');
  assert.equal(v2.ok, true, 'AY-01 (dos dígitos, como la AMC) debe validar');
  assert.equal(v3.ok, true, 'AY-001 (tres dígitos) debe validar');
  assert.equal(v2.clave, 'AY-01', 'la forma externa se conserva, no se renumera');
  assert.equal(v2.clave_canonica, 'AY-001');
  assert.equal(v3.clave_canonica, 'AY-001');
  assert.equal(v2.clave_canonica, v3.clave_canonica, 'ambas formas canónicas coinciden');
  assert.equal(canonizarClaveEditorial('AY-01'), 'AY-001');
  assert.equal(canonizarClaveEditorial('AY-001'), 'AY-001');
  assert.equal(canonizarClaveEditorial('ay-10'), 'AY-010', 'la misma normalización de mayúsculas de siempre');
  assert.equal(canonizarClaveEditorial(' AY-99 '), 'AY-099', 'y de recorte');
});

test('VE-01: lo que no es identificador AMC sigue siendo inválido', () => {
  assert.equal(validarClaveEditorial('AY-0001').ok, false, 'cuatro dígitos no');
  assert.equal(validarClaveEditorial('AY-1').ok, false, 'un dígito no');
  assert.equal(validarClaveEditorial('AY01').ok, false, 'sin guion no');
  assert.equal(validarClaveEditorial('XX-01').ok, false, 'prefijo desconocido no');
  assert.equal(canonizarClaveEditorial('AY-0001'), null);
  assert.equal(canonizarClaveEditorial('AY-1'), null);
  assert.equal(canonizarClaveEditorial('XX-01'), null);
  assert.equal(familiaDeClave('AY-1'), null, 'una cifra suelta no es familia');
  // La normalización actual convierte a mayúsculas: `ay-01` equivale a `AY-01`.
  const min = validarClaveEditorial('ay-01');
  assert.equal(min.ok, true);
  assert.equal(min.clave, 'AY-01');
  assert.equal(min.clave_canonica, 'AY-001');
  assert.equal(familiaDeClave('ay-01'), 'ayuda');
});

test('VE-01: todo identificador de la AMC real valida (leída de docs, no fixtures)', () => {
  const texto = fs.readFileSync(
    new URL('../docs/kh-13/03-matriz-maestra-contenidos.md', import.meta.url), 'utf8',
  );
  const ids = [...new Set(texto.match(/\b(?:AY|GLO|INS|CF|NV)-\d+\b/g) || [])];
  assert.ok(ids.length >= 150, `la AMC debe aportar el inventario completo (medidos 170); se leyeron ${ids.length}`);
  const malas = ids.filter((x) => !validarClaveEditorial(x).ok);
  assert.deepEqual(malas, [], 'la AMC contiene identificadores que el validador rechaza');
  const canonicas = ids.map(canonizarClaveEditorial);
  assert.equal(new Set(canonicas).size, ids.length,
    'la AMC no debe contener dos variantes externas de una misma identidad');
});

test('taxonomía: slug, canonical URL y audiencia', () => {
  assert.equal(validarSlugEditorial('como-sembrar-cafe').ok, true);
  assert.equal(validarSlugEditorial('Con Espacios').ok, false);
  // T09 (KH-13.1-R1): URLs canónicas según ADR-011 §169-172
  assert.equal(canonicalUrl({ familia: 'ayuda', slug: 'como-sembrar-cafe' }), '/ayuda/como-sembrar-cafe');
  assert.equal(canonicalUrl({ familia: 'politica', slug: 'tratamiento-datos' }), '/confianza/tratamiento-datos');
  assert.equal(canonicalUrl({ familia: 'institucional', slug: 'nosotros' }), '/nosotros/nosotros');
  assert.deepEqual(normalizarAudiencia('  Agricultor, CAFICULTOR '), ['agricultor','caficultor']);
  assert.deepEqual(normalizarAudiencia(null), []);
});
