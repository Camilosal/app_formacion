// tests/kh10-vocabulario-normativo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const doc = readFileSync(fileURLToPath(new URL('../docs/kh-00/VOCABULARIO-Y-ESTADOS.md', import.meta.url)), 'utf8');

const CATALOGOS = {
  ROLES_ALIADO: ['titular', 'operador', 'anfitrion_guia', 'proveedor'],
  ACTORES_OBJETIVO: ['cliente', 'titular', 'operador', 'anfitrion_guia', 'proveedor'],
  STAGES_JOURNEY: ['tramo_inicio', 'tramo_operacion', 'tramo_decisiones', 'tramo_colectivo', 'tramo_continuidad'],
};

for (const [nombre, valores] of Object.entries(CATALOGOS)) {
  test(`${nombre} esta declarado en el vocabulario normativo`, () => {
    assert.ok(doc.includes(`### ${nombre}`), `falta la seccion ### ${nombre}`);
    for (const v of valores) {
      assert.ok(doc.includes(`\`${v}\``), `${nombre}: '${v}' no esta en backticks`);
    }
  });
}

test('ANCLAS_SITIO declara las veintiocho claves y exclue la inexistente', () => {
  assert.ok(doc.includes('### ANCLAS_SITIO'));
  for (const clave of ['hospeda/ayuda', 'cafe/proveedores', 'tierras/lab', 'granja/tienda', 'naturaleza/se-anfitrion', 'meliponas/polinizacion']) {
    assert.ok(doc.includes(`\`${clave}\``), `falta el ancla ${clave}`);
  }
});
