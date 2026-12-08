import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import { canonizarClaveEditorial, validarClaveEditorial } from '../src/lib/kh13-editorial-taxonomia.mjs';
import { cargarLifecyclesArticuloEditorial, leerLifecyclesArticuloEditorial } from './helpers/strapi-lifecycles-articulo.mjs';

/**
 * KH-13.1-R1 · Task 1 — el lifecycle REAL de `articulo-editorial` ejecutado en Node.
 *
 * La tarea anterior solo vigilaba la copia de Strapi estáticamente (el literal de la regex).
 * Aquí se ejecutan `beforeCreate`/`beforeUpdate`, que es donde vive el invariante de
 * `clave_canonica`: R1/Important-2 (una fila con la columna en NULL quedaba invisible para el
 * índice único parcial para siempre) y R1/Minor-1 (la derivación canónica duplicada entre las
 * dos copias de la regla). El módulo se carga desde el árbol de producción vía
 * tests/helpers/strapi-lifecycles-articulo.mjs; si el cable se rompe, la suite falla — nunca se
 * salta.
 */

/** Stub del global `strapi` que usa beforeUpdate: una sola fila, con la clave que le demos. */
function instalarStrapi(filaActual) {
  const lecturas = [];
  globalThis.strapi = {
    db: {
      query(uid) {
        return {
          async findOne({ where, select }) {
            lecturas.push({ uid, where, select });
            return filaActual ? { clave: filaActual.clave } : null;
          },
        };
      },
    },
  };
  return lecturas;
}

async function lifecycle() {
  const { mod } = await cargarLifecyclesArticuloEditorial();
  return mod.default;
}

let carga = null;
let cargaError = null;
try {
  carga = await lifecycle();
} catch (err) {
  cargaError = err;
}

test('el lifecycle de Strapi carga para poder ejecutarlo (no es una guarda estática)', () => {
  assert.equal(
    cargaError,
    null,
    `no se pudo importar el lifecycle de articulo-editorial (${cargaError?.message}); `
      + 'sin este módulo el invariante de clave_canonica queda sin vigilancia y eso es un defecto, no un skip',
  );
  assert.equal(typeof carga.beforeCreate, 'function');
  assert.equal(typeof carga.beforeUpdate, 'function');
});

const lc = () => {
  assert.equal(cargaError, null, 'el lifecycle no cargó');
  return carga;
};

test('beforeCreate: siembra la identidad canónica y rechaza lo que no es identificador AMC', async () => {
  for (const [clave, esperada] of [['AY-01', 'AY-001'], ['ay-1', null], ['AY-001', 'AY-001'], ['GLO-35', 'GLO-035'], ['ZZ-01', null]]) {
    // `titulo` es required en el schema y es la fuente del slug que beforeCreate siembra.
    const event = { params: { data: { clave, titulo: 'Pieza de prueba' } } };
    if (esperada === null) {
      await assert.rejects(lc().beforeCreate(event), `la clave "${clave}" no debía pasar`);
      continue;
    }
    await lc().beforeCreate(event);
    assert.equal(event.params.data.clave_canonica, esperada, `beforeCreate no sembró la canónica de ${clave}`);
  }
});

// R1/Important-2 — el bug era literalmente `delete data.clave_canonica`: cualquier fila con la
// columna en NULL (previa a VE-01, o escrita con knex/SQL crudo) seguía invisible para el
// `CREATE UNIQUE INDEX … WHERE clave_canonica IS NOT NULL` después de cualquier UPDATE.
test('R1/Important-2: beforeUpdate RECALCULA la columna, no la borra', async () => {
  instalarStrapi({ clave: 'AY-01' });
  const event = { params: { data: { titulo: 'solo el título' }, where: { documentId: 'art-1' } } };
  await lc().beforeUpdate(event);
  assert.equal(event.params.data.clave_canonica, 'AY-001', 'un update sin clave recalcula desde la fila almacenada');
});

test('R1/Important-2: una fila con clave_canonica en NULL se sana al actualizarla', async () => {
  instalarStrapi({ clave: 'GLO-09' });
  const event = { params: { data: { titulo: 'reimportado' }, where: { id: 7 } } };
  await lc().beforeUpdate(event);
  assert.equal(event.params.data.clave_canonica, 'GLO-009', 'el UPDATE reingresa la fila al índice único parcial');
  assert.equal('id' in event.params.data, false, 'el update no inventa columnas que nadie pidió');
});

test('R1/Important-2: ningún payload fija la columna; la grafía del cliente tampoco', async () => {
  instalarStrapi({ clave: 'AY-01' });
  const event = { params: { data: { clave_canonica: 'AY-999', clave: 'AY-001' }, where: { documentId: 'art-1' } } };
  await lc().beforeUpdate(event);
  assert.equal(event.params.data.clave_canonica, 'AY-001', 'la canónica se deriva de la fila, no del payload');
  assert.equal(event.params.data.clave, 'AY-01', 'la forma externa almacenada no se renumera');
});

test('VE-01: la inmutabilidad se compara en identidad canónica (variante = no-op, otro documento = 400)', async () => {
  instalarStrapi({ clave: 'AY-01' });
  const noop = { params: { data: { clave: 'AY-001' }, where: { documentId: 'art-1' } } };
  await lc().beforeUpdate(noop);
  assert.equal(noop.params.data.clave, 'AY-01', 'AY-001 sobre la fila AY-01 es la MISMA identidad');

  const otro = { params: { data: { clave: 'INS-001' }, where: { documentId: 'art-1' } } };
  await assert.rejects(lc().beforeUpdate(otro), /inmutable/, 'otra identidad sí debe rechazarse');

  const legible = { params: { data: { clave: 'AY-1' }, where: { documentId: 'art-1' } } };
  await assert.rejects(lc().beforeUpdate(legible), /inmutable/, 'y una grafía que no es identificador válido también');
});

test('R1/Important-2: sin `where` utilizable no se adivina (no se lee una fila ajena)', async () => {
  const lecturas = instalarStrapi({ clave: 'AY-01' });
  const event = { params: { data: { titulo: 'x', clave_canonica: 'AY-777' } } };
  await lc().beforeUpdate(event);
  assert.deepEqual(lecturas, [], 'sin where no se hace el findOne: findOne({}) devolvería la primera fila');
  assert.equal('clave_canonica' in event.params.data, false, 'y el payload no sale disparado hacia la BD');
});

// R1/Minor-1 — la regla vive en dos árboles compilados por separado. La guarda estática compara
// el literal de la regex; esta compara la SALIDA sobre una muestra, que es lo que de verdad
// impide que una copia derive el canónico de otra manera (p. ej. con padStart a otra anchura).
test('R1/Minor-1: paridad de salida app ⇄ Strapi sobre una muestra', async () => {
  const muestra = ['AY-01', 'AY-001', 'ay-10', 'AY-99', 'GLO-35', 'INS-01', 'CF-12', 'NV-07', 'AY-42', 'GLO-001'];
  for (const clave of muestra) {
    instalarStrapi({ clave });
    const app = canonizarClaveEditorial(clave);
    // `titulo` acompaña a `clave` porque es required en el schema y de él deriva el slug.
    const event = { params: { data: { clave, titulo: `Pieza ${clave}` } } };
    await lc().beforeCreate(event);
    assert.equal(event.params.data.clave_canonica, app, `Strapi y la app canonizan distinto "${clave}"`);
    assert.equal(validarClaveEditorial(clave).clave_canonica, app, 'y validarClaveEditorial usa la misma derivación');
  }
});

test('R1/Minor-1: paridad también sobre el inventario real de la AMC', async () => {
  const texto = fs.readFileSync(
    new URL('../docs/kh-13/03-matriz-maestra-contenidos.md', import.meta.url), 'utf8',
  );
  const ids = [...new Set(texto.match(/\b(?:AY|GLO|INS|CF|NV)-\d+\b/g) || [])];
  assert.ok(ids.length >= 150, `la AMC debe aportar el inventario (medidos 170); se leyeron ${ids.length}`);
  for (const clave of ids) {
    const esperado = canonizarClaveEditorial(clave);
    assert.ok(esperado, `la app rechaza ${clave} de la AMC`);
    const event = { params: { data: { clave, titulo: `Pieza ${clave}` } } };
    await lc().beforeCreate(event);
    assert.equal(event.params.data.clave_canonica, esperado, `Strapi canoniza distinto "${clave}"`);
  }
  assert.equal(new Set(ids.map(canonizarClaveEditorial)).size, ids.length, 'una identidad por documento');
});

test('R1/Minor-1: la derivación canónica está escrita en UN solo sitio por árbol', () => {
  const fuenteApp = fs.readFileSync(
    new URL('../src/lib/kh13-editorial-taxonomia.mjs', import.meta.url), 'utf8',
  );
  const fuenteStrapi = leerLifecyclesArticuloEditorial();
  const derivacion = /`\$\{m\[1\]\}-\$\{m\[2\]\.padStart\(3, '0'\)}`/g;
  const enApp = fuenteApp.match(derivacion) || [];
  const enStrapi = fuenteStrapi.match(derivacion) || [];
  assert.equal(enApp.length, 1, `la derivación padStart debe aparecer una sola vez en el validador (hubo ${enApp.length})`);
  assert.equal(enStrapi.length, 1, `la derivación padStart debe aparecer una sola vez en el lifecycle (hubo ${enStrapi.length})`);
  assert.equal(enStrapi[0], enApp[0], 'las dos copias derivan la forma canónica distinto');
  assert.match(fuenteApp, /clave_canonica:\s*canon\b/, 'validarClaveEditorial debe llamar a canonizarClaveEditorial, no repetir el padStart');
});
