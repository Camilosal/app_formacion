import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  SONDAS_OPERACION,
  afirmarSondaOperacion,
  afirmarDuplicados,
  estadoDelFlag,
  afirmarCompuertaDeFlag,
  declaraIndice,
} from '../scripts/kh13-verify-gate-core.mjs';

/**
 * KH-13.1 / ronda de fix 2 — no vacuidad de la puerta de despliegue.
 *
 * La re-revisión de `17c3f8f` (rereview-17c3f8f.md §5 y §7) mostró tres VERDES FALSOS en
 * `scripts/verify-kh13-staging.mjs`: sondas de operación que solo miraban cabeceras (N1), duplicados
 * de vigente sin artículo que se imprimían pero no se afirmaban (N2) y una compuerta de flag que
 * aceptaba un 404 indiferente al valor real del flag (N3). Este fichero ejecuta el estado que los
 * violaba. La lógica de decisión vive en `scripts/kh13-verify-gate-core.mjs` (fuera de `src/lib` a
 * propósito: no es código de la app, así que no entra en el bundle ni dispara la guarda de dist
 * fresco de `tests/kh13-endpoints-http.test.mjs:96`) y el verificador llama
 * exactamente a esas funciones (asertado más abajo), así que lo que se pone rojo aquí es lo que la
 * puerta haría roja en staging.
 */

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const lectorRojo = (fn) => {
  try {
    fn();
  } catch (err) {
    return String(err?.message || err);
  }
  return null;
};

// --- N1: las sondas de operación afirman STATUS --------------------------------------------------

const sano = {
  '/api/operacion/editorial/articulos': {
    status: 200, cacheControl: 'no-store', json: { ok: true, data: [], meta: {} }, texto: '{}',
  },
  '/api/operacion/editorial/articulos/AY-NO-EXISTE': {
    status: 404, cacheControl: 'no-store', json: { ok: false, error: 'Artículo no encontrado' }, texto: '{}',
  },
};

test('N1: el árbol sano (200 listado y 404 clave inexistente, ambos no-store) pasa', () => {
  for (const sonda of SONDAS_OPERACION) {
    afirmarSondaOperacion(sonda, sano[sonda.path]);
  }
});

test('N1: un BFF muerto que responde 500 en todo pone la puerta ROJA (antes verde)', () => {
  // Estado que la re-revisión §5.1 describía: STRAPI_URL/STRAPI_TOKEN rotos → 500 con no-store y
  // `error` string. Las dos comprobaciones viejas (cabecera + "si ok:false entonces error string")
  // pasaban y KH13-NO-STORE salía en verde.
  const muerto = { status: 500, cacheControl: 'no-store', json: { ok: false, error: 'Internal Server Error' }, texto: '{}' };
  for (const sonda of SONDAS_OPERACION) {
    const motivo = lectorRojo(() => afirmarSondaOperacion(sonda, muerto));
    assert.ok(motivo, `${sonda.path} con 500 no falló la puerta`);
    assert.match(motivo, /respondió 500/, `el fallo de ${sonda.path} no menciona el status: ${motivo}`);
  }
});

test('N1: un 200 con sobre invertido o sin Cache-Control también es rojo', () => {
  const sonda = SONDAS_OPERACION[0];
  assert.ok(lectorRojo(() => afirmarSondaOperacion(sonda, {
    status: 200, cacheControl: 'public, max-age=60', json: { ok: true, data: [] }, texto: '{}',
  })), 'un 200 cacheable no puede afirmar no-store');
  assert.ok(lectorRojo(() => afirmarSondaOperacion(sonda, {
    status: 200, cacheControl: 'no-store', json: { ok: false, error: 'x' }, texto: '{}',
  })), 'un 200 con ok:false es un sobre contradictorio');
  assert.ok(lectorRojo(() => afirmarSondaOperacion(sonda, {
    status: 200, cacheControl: 'no-store', json: { ok: true }, texto: '{}',
  })), 'un 200 sin data no es un listado');
  assert.ok(lectorRojo(() => afirmarSondaOperacion(SONDAS_OPERACION[1], {
    status: 200, cacheControl: 'no-store', json: { ok: true, data: {} }, texto: '{}',
  })), 'AY-NO-EXISTE sirviendo 200 significa que la sonda ya no prueba nada');
});

// --- N2: duplicados dentro del subconjunto sin artículo ------------------------------------------

test('N2: dos vigentes con articulo_document_id NULL (estado del laboratorio) ponen la puerta ROJA', () => {
  const motivo = lectorRojo(() => afirmarDuplicados({
    duplicadosNumero: 0, vigentesDobles: 0, huerfas: 2, vigentesHuerfanas: 2,
  }));
  assert.ok(motivo, 'el verificador volvió a medir el hueco sin afirmarlo');
  assert.match(motivo, /uq_revisiones_articulo_unica_vigente|índice parcial/, `el mensaje no apunta al índice parcial: ${motivo}`);
});

test('N2: los duplicados cubiertos por los índices siguen siendo rojos', () => {
  assert.ok(lectorRojo(() => afirmarDuplicados({ duplicadosNumero: 1, vigentesDobles: 0, huerfas: 0, vigentesHuerfanas: 0 })));
  assert.ok(lectorRojo(() => afirmarDuplicados({ duplicadosNumero: 0, vigentesDobles: 1, huerfas: 0, vigentesHuerfanas: 0 })));
});

test('N2: cero duplicados con NULLs legales pasa VERDE pero deja un aviso no-verde', () => {
  // El predicado parcial deja fuera las filas con clave NULL: son un estado LEGAL del esquema, así
  // que no se afirma "no hay NULLs" (haría rojo un despliegue correcto); se afirma "no hay dos
  // vigentes en ese subconjunto" y el conteo de huérfanas se reporta como WARN.
  const avisos = afirmarDuplicados({ duplicadosNumero: 0, vigentesDobles: 0, huerfas: 3, vigentesHuerfanas: 1 });
  assert.equal(avisos.length, 1);
  assert.equal(avisos[0].id, 'KH13-HUERFANAS');
  assert.deepEqual(afirmarDuplicados({ duplicadosNumero: 0, vigentesDobles: 0, huerfas: 0, vigentesHuerfanas: 0 }), []);
});

// --- N3: la compuerta del flag atada al valor efectivo --------------------------------------------

test('N3: el flag se interpreta fail-closed exactamente como el BFF (solo "true" enciende)', () => {
  const casos = [['true', true], ['TRUE', false], ['1', false], ['', false], ['false', false], [undefined, false], [null, false]];
  for (const [valor, esperado] of casos) {
    assert.equal(estadoDelFlag({ valor, fuente: 't' }).activo, esperado, `valor ${JSON.stringify(valor)}`);
  }
});

test('N3: el "caso débil" con el flag encendido pone la puerta ROJA (antes verde)', () => {
  // Estado de la re-revisión §5.3: no hay publicada+vigente, la sonda devuelve 404 y el script lo
  // vendía como KH13-FLAG-APAGADO. El 404 es idéntico con el flag ON (src/pages/api/public/.../
  // [slug].ts:19-20 vs :27-29), así que lo que sostiene la afirmación es el valor efectivo.
  const motivo = lectorRojo(() => afirmarCompuertaDeFlag({
    flag: estadoDelFlag({ valor: 'true', fuente: 'contenedor formacion_web (printenv)' }),
    obs: { status: 404, cacheControl: 'no-store', texto: '{}' },
    hayDatoPublicadoVigente: false,
  }));
  assert.ok(motivo, 'KH13-FLAG-APAGADO volvió a pasar con el flag encendido');
  assert.match(motivo, /KH13_EDITORIAL_PUBLIC_ENABLED está ACTIVO/, `motivo inesperado: ${motivo}`);
});

test('N3: caso débil SIN poder leer el contenedor tampoco es verde', () => {
  const motivo = lectorRojo(() => afirmarCompuertaDeFlag({
    flag: estadoDelFlag({ valor: 'false', fuente: 'env file (NO se pudo leer formacion_web)', leido: false }),
    obs: { status: 404, cacheControl: 'no-store', texto: '{}' },
    hayDatoPublicadoVigente: false,
  }));
  assert.ok(motivo, 'la degradación al env file dejó afirmar el caso débil en verde');
  assert.match(motivo, /caso débil sin lectura del valor efectivo/);
});

test('N3: apagado leído en el contenedor (débil) y caso fuerte pasan; un 200 público es rojo', () => {
  const apagado = estadoDelFlag({ valor: 'false', fuente: 'contenedor formacion_web (printenv)' });
  const ausente = estadoDelFlag({ valor: '', fuente: 'contenedor formacion_web (printenv)' });
  assert.match(afirmarCompuertaDeFlag({
    flag: apagado, obs: { status: 404, cacheControl: 'no-store' }, hayDatoPublicadoVigente: false,
  }), /débil/);
  assert.match(afirmarCompuertaDeFlag({
    flag: ausente, obs: { status: 404, cacheControl: 'no-store' }, hayDatoPublicadoVigente: true,
  }), /fuerte/);
  assert.ok(lectorRojo(() => afirmarCompuertaDeFlag({
    flag: apagado, obs: { status: 200, cacheControl: 'no-store', texto: '{"ok":true}' }, hayDatoPublicadoVigente: true,
  })), 'una publicada+vigente servida con el flag apagado es la fuga que esta puerta prohíbe');
  assert.ok(lectorRojo(() => afirmarCompuertaDeFlag({
    flag: apagado, obs: { status: 404, cacheControl: 'public' }, hayDatoPublicadoVigente: true,
  })), 'el 404 público debe ser no-store');
});

// --- N8: los nombres de índice se comparan como identificadores -----------------------------------

test('N8: renombrar el DDL con sufijo ya no deja la guarda verde (mutación M3)', () => {
  const bootstrapReal = fs.readFileSync(join(appRoot, 'strapi/src/index.ts'), 'utf8');
  assert.ok(declaraIndice(bootstrapReal, 'uq_revisiones_articulo_numero'), 'el bootstrap real debe declararse a sí mismo');
  const renombrado = bootstrapReal.replace(
    /CREATE UNIQUE INDEX IF NOT EXISTS uq_revisiones_articulo_numero/,
    'CREATE UNIQUE INDEX IF NOT EXISTS uq_revisiones_articulo_numero_v2',
  );
  assert.ok(renombrado !== bootstrapReal, 'la mutación no aplicó');
  assert.equal(declaraIndice(renombrado, 'uq_revisiones_articulo_numero'), false, 'substring: el nombre viejo sigue dentro del nuevo');
  assert.equal(declaraIndice(renombrado, 'uq_revisiones_articulo_numero_v2'), true, 'el nombre nuevo sí está declarado');
  assert.equal(declaraIndice('nada que ver', 'uq_revisiones_articulo_numero'), false);
  assert.equal(declaraIndice('pre_uq_revisiones_articulo_numero', 'uq_revisiones_articulo_numero'), false, 'un prefijo no es el identificador');
});

// --- El verificador usa el núcleo (una puerta delegada a código muerto no es puerta) ----------------

test('el script delega en el núcleo y no vuelve a comparar solo cabeceras', () => {
  const script = fs.readFileSync(join(appRoot, 'scripts/verify-kh13-staging.mjs'), 'utf8');
  for (const fn of ['afirmarSondaOperacion(', 'afirmarDuplicados(', 'afirmarCompuertaDeFlag(', 'estadoDelFlag(', 'declaraIndice(']) {
    assert.ok(script.includes(fn), `verify-kh13-staging.mjs dejó de llamar a ${fn}`);
  }
  assert.match(script, /SELECT count\(\*\) FROM revisiones_articulo\s*\n?\s*WHERE es_vigente = true AND articulo_document_id IS NULL/, 'falta el conteo de vigentes sin artículo (N2)');
  assert.match(script, /printenv/, 'falta la lectura del flag efectivo (N3)');
  assert.doesNotMatch(script, /for \(const path of \[\/api\/operacion/, 'volvió el bucle de sondas sin status (N1)');
  // N10: ninguna llamada puede colgar la puerta.
  const llamadas = script.match(/await fetch\(/g) ?? [];
  const conSenaL = script.match(/signal: senal\(\)/g) ?? [];
  assert.ok(llamadas.length >= 4, `se esperaban >=4 fetch, hay ${llamadas.length}`);
  assert.equal(conSenaL.length, llamadas.length, 'hay fetch sin AbortSignal.timeout: un target colgado colgaría la puerta');
  assert.match(script, /execFileSync\([\s\S]{0,160}timeout: LIMITE_MS/, 'los docker exec también necesitan timeout');
});

// --- La puerta corre y falla cerrada contra un objetivo inalcanzable --------------------------------

test('node scripts/verify-kh13-staging.mjs contra un destino que no existe sale ROJO con VERIFY_KH13_FAILED', () => {
  const envFile = join(fs.mkdtempSync(join(os.tmpdir(), 'kh13-gate-')), 'staging.env');
  fs.writeFileSync(envFile, 'STAGING_STRAPI_TOKEN=token-de-fixture\n');
  const r = spawnSync(process.execPath, ['scripts/verify-kh13-staging.mjs'], {
    cwd: appRoot,
    encoding: 'utf8',
    timeout: 60000,
    env: {
      ...process.env,
      STAGING_ENV_FILE: envFile,
      // Ningún nombre real, y el binario `docker` fuera del PATH: la primera consulta falla sin
      // tocar el daemon (rieles de esta ronda) ni ninguna base de staging.
      PATH: '/kh13-fixture-sin-docker',
      STAGING_PG_CONTAINER: 'kh13_fixture_contenedor_inexistente',
      STAGING_APP_URL: 'http://127.0.0.1:1',
      STAGING_STRAPI_URL: 'http://127.0.0.1:1',
      STAGING_APP_CONTAINER: 'kh13_fixture_contenedor_inexistente',
      KH13_VERIFY_TIMEOUT_MS: '3000',
    },
  });
  assert.notEqual(r.status, 0, `la puerta salió 0 contra un destino inexistente: ${r.stdout?.slice(-400)}`);
  assert.match(`${r.stderr}${r.stdout}`, /VERIFY_KH13_FAILED/);
});
