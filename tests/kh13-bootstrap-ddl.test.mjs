import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

/**
 * KH-13.1-R1 · Task 1 — R1/Important-3: el DDL crítico del bootstrap.
 *
 * `strapi/src/index.ts` marca `ux_articulos_editoriales_clave_canonica` como sentencia crítica:
 * sin ese índice, `AY-01` y `AY-001` pueden coexistir como dos documentos. Antes de esta ronda
 * el bucle lanzaba EN MEDIO del arreglo, así que un entorno degradado pero arranqueable
 * (`relation "articulos_editoriales" does not exist`, medido en E-13E-19) abortaba el bootstrap
 * OMITIENDO las sentencias siguientes (los dos `uq_revisiones_articulo_*` y el CHECK de
 * `relaciones_recurso`). Estas pruebas ejecutan `bootstrap()` con un knex de mentira y lo miden.
 *
 * Se importa el `.ts` directamente: Node 22.18+ hace type-stripping y el fichero solo importa
 * `node:crypto` (el mismo mecanismo ya probado en tests/kh13-digest.test.mjs:282).
 */
const fuente = fs.readFileSync(new URL('../strapi/src/index.ts', import.meta.url), 'utf8');

// El arreglo ddlStatements es la única fuente: se cosechan sus literales (los índices y el
// bloque DO $$) para que ninguna prueba pueda quedar verde con el arreglo vaciado.
const inicio = fuente.indexOf('const ddlStatements');
const cierre = inicio < 0 ? -1 : fuente.indexOf('\n    ];', inicio);
assert.ok(inicio >= 0 && cierre > inicio, 'no se encontró el array ddlStatements en strapi/src/index.ts');
const sentencias = fuente.slice(inicio, cierre).split('`').filter((_, i) => i % 2 === 1);
assert.ok(sentencias.length >= 20, `se esperaban ≥20 sentencias DDL y se cosecharon ${sentencias.length}`);

const CRITICA = 'ux_articulos_editoriales_clave_canonica';
const SECUNDARIAS_KH13 = [
  'uq_revisiones_articulo_numero',
  'uq_revisiones_articulo_unica_vigente',
  'chk_relaciones_recurso_no_self',
];

let bootstrap = null;
let errorCarga = null;
try {
  bootstrap = (await import('../strapi/src/index.ts')).default;
} catch (err) {
  errorCarga = err;
}

test('el bootstrap de Strapi carga para poder ejecutarlo', () => {
  assert.equal(
    errorCarga,
    null,
    `no se pudo importar strapi/src/index.ts (${errorCarga?.message}): el orden del DDL deja de estar vigilado`,
  );
  assert.equal(typeof bootstrap.bootstrap, 'function');
});

/**
 * Knex falso: `raw(sql)` registra el intento y aplica `falla(sql)` si la sentencia debe fallar.
 * El resto de la cadena (`knex('tabla')…`) se resuelve en [] para que la fase de permisos
 * `tokenActionGrants` no interfiera con lo que se está midiendo.
 */
function crearKnex(falla) {
  const intentos = [];
  const consulta = () => {
    const cadena = {
      select: () => cadena,
      where: () => cadena,
      whereExists: () => cadena,
      whereNotExists: () => cadena,
      then: (res) => res([]),
    };
    return cadena;
  };
  const knex = Object.assign(consulta, {
    raw: async (sql) => {
      intentos.push(String(sql).replace(/\s+/g, ' ').trim());
      const motivo = falla && falla(String(sql));
      if (motivo) throw new Error(motivo);
      return [];
    },
    transaction: async (cb) => cb(consulta()),
  });
  return { knex, intentos };
}

function crearStrapi(knex) {
  const log = { errores: [], warns: [], infos: [] };
  const fake = {
    db: { connection: knex },
    log: {
      error: (m) => log.errores.push(String(m)),
      warn: (m) => log.warns.push(String(m)),
      info: (m) => log.infos.push(String(m)),
    },
  };
  return { fake, log };
}

const esDe = (sql, nombre) => new RegExp(`${nombre}(?!\\w)`).test(sql);

test('R1/Important-3: todas las sentencias se intentan cuando el DDL crítico falla por datos duplicados', async () => {
  const { knex, intentos } = crearKnex((sql) => (
    esDe(sql, CRITICA)
      ? 'duplicate key value violates unique constraint "ux_articulos_editoriales_clave_canonica"'
      : null
  ));
  const { fake, log } = crearStrapi(knex);
  await assert.rejects(
    bootstrap.bootstrap({ strapi: fake }),
    /duplicate key value violates unique constraint/,
    'un duplicado real DEBE abortar el arranque',
  );
  assert.equal(intentos.length, sentencias.length, 'ninguna sentencia se omitió por el aborto');
  assert.ok(
    SECUNDARIAS_KH13.every((n) => intentos.some((sql) => esDe(sql, n))),
    'los índices y el CHECK vecinos de KH-13 tienen que haberse intentado igual',
  );
  assert.ok(log.errores.some((m) => m.includes(CRITICA)), 'el fallo crítico queda en el log con el nombre del índice');
});

test('R1/Important-3: un entorno degradado (falta la tabla) tampoco deja el resto del DDL sin intentar', async () => {
  const { knex, intentos } = crearKnex((sql) => (
    esDe(sql, CRITICA) ? 'relation "articulos_editoriales" does not exist' : null
  ));
  const { fake } = crearStrapi(knex);
  // Se lanza igual (no hay forma fiable de distinguir el caso desde el mensaje de knex), pero
  // el arreglo ya se recorrió entero: esa es la corrección del hallazgo.
  await assert.rejects(bootstrap.bootstrap({ strapi: fake }), /does not exist/);
  assert.equal(intentos.length, sentencias.length);
  assert.ok(intentos.some((sql) => esDe(sql, 'uq_revisiones_articulo_numero')));
  assert.ok(intentos.some((sql) => esDe(sql, 'chk_relaciones_recurso_no_self')));
});

test('R1/Important-3: la sentencia crítica es la ÚLTIMA en intentarse', async () => {
  const { knex, intentos } = crearKnex(null);
  const { fake } = crearStrapi(knex);
  await bootstrap.bootstrap({ strapi: fake });
  const puesto = intentos.findIndex((sql) => esDe(sql, CRITICA));
  assert.ok(puesto >= 0, 'el índice canónico debe estar en ddlStatements');
  assert.equal(puesto, intentos.length - 1, 'el DDL crítico va al final: su fallo no puede truncar el resto');
});

test('R1/Important-3: una sentencia secundaria que falla sigue siendo warn y no aborta', async () => {
  const { knex, intentos } = crearKnex((sql) => (
    esDe(sql, 'uq_concesiones_acceso_dedup') ? 'relation "concesiones_acceso" does not exist' : null
  ));
  const { fake, log } = crearStrapi(knex);
  await bootstrap.bootstrap({ strapi: fake });
  assert.equal(intentos.length, sentencias.length, 'el recorrido continúa después del warn');
  assert.ok(log.warns.length >= 1, 'el fallo no crítico se registra como warn');
  assert.equal(log.errores.length, 0, 'y no se eleva a error ni aborta el arranque');
});

test('R1/Important-3: con el DDL limpio no se registra ningún fallo', async () => {
  const { knex, intentos } = crearKnex(null);
  const { fake, log } = crearStrapi(knex);
  await bootstrap.bootstrap({ strapi: fake });
  assert.equal(intentos.length, sentencias.length);
  assert.equal(log.errores.length, 0);
  assert.equal(log.warns.length, 0);
});
