import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  SONDAS_OPERACION,
  FLAG_PUBLICACION,
  CLAVE_NOMBRE_CONTENEDOR,
  afirmarSondaOperacion,
  afirmarDuplicados,
  estadoDelFlag,
  estadoDelFlagDesdeVolcado,
  contenedorDeDestino,
  afirmarCoherenciaDestino,
  parsearVolcadoEnv,
  origenDe,
  afirmarCompuertaDeFlag,
  afirmarPuertaAnonima,
  afirmarLoginDeOperador,
  afirmarHumoDeRutaPropia,
  declaraIndice,
} from '../scripts/kh13-verify-gate-core.mjs';

/**
 * KH-13.1 / rondas de fix 2 y 3 — no vacuidad de la puerta de despliegue.
 *
 * La re-revisión de `17c3f8f` (rereview-17c3f8f.md §5 y §7) mostró tres VERDES FALSOS en
 * `scripts/verify-kh13-staging.mjs`: sondas de operación que solo miraban cabeceras (N1), duplicados
 * de vigente sin artículo que se imprimían pero no se afirmaban (N2) y una compuerta de flag que
 * aceptaba un 404 indiferente al valor real del flag (N3). La de `840e2e7` añadió I1: la comprobación
 * del flag leía `docker exec formacion_web printenv` (default de producción) y llamaba "leído" a que
 * el comando funcionara, con lo que podía afirmar el flag de un despliegue distinto del sondeado.
 * Este fichero ejecuta el estado que los violaba. Cómo lo ejecuta, sin prometer un arnés que no hay
 * (N6): el grueso son llamadas directas al núcleo (`kh13-verify-gate-core.mjs`), que es donde vive la
 * lógica de decisión — ahí se prueban tanto el verde de la atadura como el rojo por contenedor mal
 * atado. La única corrida de extremo a extremo del script entero es la del final, que lo lanza con
 * `docker` FUERA del PATH: esa ejercita el rojo por destino inalcanzable, no el verde. No existe
 * ningún `fixture/gate` con un `docker` y un Astro de juguete dentro del repo: la corrida verde con
 * shim de `docker` se hizo a mano fuera del árbol y está transcrita en las re-revisiones
 * (`rereview-6d4c6f8.md` §4), no es reproducible desde aquí. La lógica de decisión vive en
 * `scripts/kh13-verify-gate-core.mjs`
 * (fuera de `src/lib` a propósito: no es código de la app, así que no entra en el bundle ni dispara la
 * guarda de dist fresco de `tests/kh13-endpoints-http.test.mjs:96`) y el verificador llama exactamente
 * a esas funciones (asertado más abajo), así que lo que se pone rojo aquí es lo que la puerta haría
 * roja en staging.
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

// --- I1: el contenedor del que se lee tiene que SER el del destino sondeado --------------------------
//
// `rereview-840e2e7.md` §4 (I1) reprodujo un VERDE FALSO ejecutable: `verify-kh13-staging.mjs:84` fijaba
// `STAGING_APP_CONTAINER = 'formacion_web'` —el nombre de un contenedor de producción— y `:156` llamaba
// `leido:true` a "el printenv funcionó". Resultado: la compuerta afirmaba `KH13-FLAG-APAGADO` leyendo el
// entorno de un despliegue distinto del que sondaba (`n3_contenedor_equivocado EXIT=0`). Se pinea el
// rojo en las cuatro formas del mismo agujero: nombre sin configurar, contenedor ilegible, contenedor
// que declara otro destino y volcado donde la clave no aparece.

test('I1: origenDe compara origins, no cadenas (puerto implícito, mayúsculas, barra final)', () => {
  assert.equal(origenDe('http://127.0.0.1:4338'), origenDe('http://127.0.0.1:4338/'));
  assert.equal(origenDe('HTTP://Formacion.Local'), 'http://formacion.local:80');
  assert.equal(origenDe('https://formacion.local'), 'https://formacion.local:443');
  assert.notEqual(origenDe('http://127.0.0.1:4338'), origenDe('http://localhost:4338'), 'otro host es otro destino');
  assert.notEqual(origenDe('http://127.0.0.1:4338'), origenDe('http://127.0.0.1:4328'), 'otro puerto es otro destino');
  assert.equal(origenDe('no-es-una-url'), null);
  assert.equal(origenDe(''), null);
});

test('I1: sin STAGING_APP_CONTAINER la puerta es roja ANTES de tocar docker (el default de producción se fue)', () => {
  const motivo = lectorRojo(() => contenedorDeDestino({ nombre: '', baseURL: 'http://127.0.0.1:4338' }));
  assert.ok(motivo, 'la puerta volvió a aceptar un contenedor sin configurar');
  assert.match(motivo, /STAGING_APP_CONTAINER no está configurado/, `motivo inesperado: ${motivo}`);
  assert.match(motivo, /formacion_web/, 'el mensaje debe nombrar el default heredado que se elimina');
  assert.ok(
    lectorRojo(() => contenedorDeDestino({ nombre: 'app; curl -s http://malo', baseURL: 'http://127.0.0.1:4338' })),
    'un nombre con sintaxis de shell no se pasa a docker exec',
  );
  assert.ok(
    lectorRojo(() => contenedorDeDestino({ nombre: 'formacion_staging_app', baseURL: 'no-es-una-url' })),
    'una STAGING_APP_URL sin origin tampoco se adivina',
  );
  assert.deepEqual(
    contenedorDeDestino({ nombre: ' formacion_staging_app ', baseURL: 'http://127.0.0.1:4338/' }),
    { nombre: 'formacion_staging_app', origenSondeado: 'http://127.0.0.1:4338' },
  );
});

test('I1: un contenedor que no sirve la URL sondada es rojo aunque su printenv funcione (el verde del reviewer)', () => {
  // El estado literal de I1: flag apagado en `formacion_web` (producción, :4328), ON en el contenedor
  // que sirve el puerto sondeado (:4338). Con la atadura, la lectura ni siquiera llega a usarse.
  const volcadoProd = parsearVolcadoEnv(`APP_URL=http://127.0.0.1:4328\n${FLAG_PUBLICACION}=false\n`);
  const motivo = lectorRojo(() => afirmarCoherenciaDestino({
    nombre: 'formacion_web', origenSondeado: origenDe('http://127.0.0.1:4338'), volcado: volcadoProd,
  }));
  assert.ok(motivo, 'la puerta volvió a fiarse de un contenedor no atado al destino');
  assert.match(motivo, /el contenedor sondeado no es el que sirve esta URL/, `motivo inesperado: ${motivo}`);
  assert.match(motivo, /formacion_web/, 'el motivo debe nombrar el contenedor implicado');

  // Contenedor renombrado o docker caído: antes degradaba al env file y seguía; ahora es rojo.
  assert.match(
    lectorRojo(() => afirmarCoherenciaDestino({
      nombre: 'formacion_staging_app', origenSondeado: origenDe('http://127.0.0.1:4338'),
      volcado: null, motivoLectura: 'spawnSync docker ENOENT',
    })) || '',
    /no se pudo leer el entorno del contenedor formacion_staging_app/,
  );
  // Contenedor que no declara APP_URL: no se puede atar a ningún destino.
  assert.match(
    lectorRojo(() => afirmarCoherenciaDestino({
      nombre: 'app_sin_url', origenSondeado: origenDe('http://127.0.0.1:4338'),
      volcado: parsearVolcadoEnv('NODE_ENV=production\n'),
    })) || '',
    /no declara APP_URL/,
  );
  // El caso bueno: el contenedor de staging declara el mismo origin que se sondea.
  const atado = afirmarCoherenciaDestino({
    nombre: 'formacion_staging_app', origenSondeado: origenDe('http://127.0.0.1:4338'),
    volcado: parsearVolcadoEnv(`APP_URL=http://127.0.0.1:4338\nHOST=127.0.0.1\nPORT=4328\n${FLAG_PUBLICACION}=false\n`),
  });
  assert.equal(atado.nombre, 'formacion_staging_app');
  assert.equal(atado.puerto, '4328');
});

test('I1: un volcado sin la clave NO es una lectura (leido:false), por coherente que esté el contenedor', () => {
  const flag = estadoDelFlagDesdeVolcado({
    volcado: parsearVolcadoEnv('APP_URL=http://127.0.0.1:4338\nNODE_ENV=production\n'),
    fuente: 'contenedor app (printenv)',
  });
  assert.equal(flag.leido, false, 'printenv funcionó pero la clave no está: no puede contar como lectura');
  assert.equal(flag.activo, false, 'la regla del flag sigue siendo fail-closed: ausente = apagado');
  assert.match(flag.fuente, /no aparece en el volcado/);
  // Y el rojo que eso produce en el caso débil (el estado `n3_flag_invisible` de la re-revisión).
  assert.match(
    lectorRojo(() => afirmarCompuertaDeFlag({
      flag, obs: { status: 404, cacheControl: 'no-store' }, hayDatoPublicadoVigente: false,
    })) || '',
    /caso débil sin lectura del valor efectivo/,
  );
  // Con la clave declarada apagada, la misma comprobación es verde y el caso débil se sostiene.
  const declarado = estadoDelFlagDesdeVolcado({
    volcado: parsearVolcadoEnv(`${FLAG_PUBLICACION}=false\n`), fuente: 'contenedor app (printenv)',
  });
  assert.equal(declarado.leido, true);
  assert.match(afirmarCompuertaDeFlag({
    flag: declarado, obs: { status: 404, cacheControl: 'no-store' }, hayDatoPublicadoVigente: false,
  }), /débil/);
  // La regla estricta del código se conserva: solo `true` literal enciende.
  assert.equal(estadoDelFlagDesdeVolcado({ volcado: parsearVolcadoEnv(`${FLAG_PUBLICACION}=true\n`) }).activo, true);
  assert.equal(estadoDelFlagDesdeVolcado({ volcado: parsearVolcadoEnv(`${FLAG_PUBLICACION}=TRUE\n`) }).activo, false);
  assert.equal(estadoDelFlagDesdeVolcado({ volcado: parsearVolcadoEnv(`${FLAG_PUBLICACION}=\n`) }).activo, false);
});

test('I1: parsearVolcadoEnv parte por el PRIMER = y descarta basura (el volcado real trae valores con =)', () => {
  assert.deepEqual(parsearVolcadoEnv('A=1\nSIN_IGUAL\n=9\nB=x=y\n\r\nC=\n'), { A: '1', B: 'x=y', C: '' });
  assert.deepEqual(parsearVolcadoEnv(undefined), {});
});

// --- M-R1: los assert que estaban inline y sin prueba (401, login/cookie, humo 4c) --------------------
//
// Menor M-R1 de la re-revisión: borrar cualquiera de ellos no fallaba ninguna prueba. Ahora viven en el
// núcleo y cada uno tiene aquí su estado rojo.

test('M-R1: el 401 anónimo exige sesión y no-store (un 200 o un 500 son rojo)', () => {
  afirmarPuertaAnonima({ status: 401, cacheControl: 'no-store', texto: '{}' });
  assert.match(lectorRojo(() => afirmarPuertaAnonima({ status: 200, cacheControl: 'no-store', texto: '{}' })) || '', /llegó 200/);
  assert.match(lectorRojo(() => afirmarPuertaAnonima({ status: 500, cacheControl: 'no-store', texto: '{}' })) || '', /llegó 500/);
  assert.match(lectorRojo(() => afirmarPuertaAnonima({ status: 401, cacheControl: 'private', texto: '{}' })) || '', /no-store/);
});

test('M-R1: el login tiene que responder 200 y emitir LA cookie de operación, con el nombre del despliegue', () => {
  assert.equal(
    afirmarLoginDeOperador({ status: 200, setCookie: 'formacion_staging_op_session=abc; Path=/; HttpOnly' }),
    'formacion_staging_op_session=abc',
  );
  assert.match(lectorRojo(() => afirmarLoginDeOperador({ status: 500, setCookie: '' })) || '', /login de operador falló \(500\)/);
  assert.match(
    lectorRojo(() => afirmarLoginDeOperador({ status: 200, setCookie: 'otra_cookie=1; Path=/' })) || '',
    /no emitió la cookie de operación/,
  );
  assert.equal(
    afirmarLoginDeOperador({ status: 200, setCookie: 'lab_op_session=9; Path=/', nombreCookie: 'lab_op_session' }),
    'lab_op_session=9',
    'el nombre de la cookie es configuración del despliegue (ADMIN_COOKIE_NAME), no una cadena fija',
  );
});

test('M-R1: el humo de la ruta propia sin token es 403 y con token 404/409; un 200 o un 500 son rojo', () => {
  afirmarHumoDeRutaPropia({ sinToken: { status: 403 }, conToken: { status: 404 } });
  afirmarHumoDeRutaPropia({ sinToken: { status: 403 }, conToken: { status: 409 } });
  assert.match(
    lectorRojo(() => afirmarHumoDeRutaPropia({ sinToken: { status: 200 }, conToken: { status: 404 } })) || '',
    /sin token debe responder 403/,
  );
  assert.match(lectorRojo(() => afirmarHumoDeRutaPropia({ sinToken: { status: 403 }, conToken: { status: 200 } })) || '', /llegó 200/);
  assert.match(lectorRojo(() => afirmarHumoDeRutaPropia({ sinToken: { status: 403 }, conToken: { status: 500 } })) || '', /llegó 500/);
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
  for (const fn of [
    'afirmarSondaOperacion(', 'afirmarDuplicados(', 'afirmarCompuertaDeFlag(', 'estadoDelFlagDesdeVolcado(',
    'contenedorDeDestino(', 'afirmarCoherenciaDestino(', 'declaraIndice(', 'afirmarPuertaAnonima(',
    'afirmarLoginDeOperador(', 'afirmarHumoDeRutaPropia(',
  ]) {
    assert.ok(script.includes(fn), `verify-kh13-staging.mjs dejó de llamar a ${fn}`);
  }
  assert.match(script, /SELECT count\(\*\) FROM revisiones_articulo\s*\n?\s*WHERE es_vigente = true AND articulo_document_id IS NULL/, 'falta el conteo de vigentes sin artículo (N2)');
  assert.match(script, /printenv/, 'falta la lectura del flag efectivo (N3)');
  assert.doesNotMatch(script, /for \(const path of \[\/api\/operacion/, 'volvió el bucle de sondas sin status (N1)');
  // I1: ningún nombre de contenedor de producción puede volver como default, y la atadura al destino
  // tiene que evaluarse ANTES de cualquier consulta (si viniera después, un fallo de PG la taparía).
  // El literal del enunciado sí puede aparecer (documenta qué default se eliminó); lo que no puede
  // volver es una cadena de JS con ese nombre, que es lo que sería un default.
  assert.doesNotMatch(script, /['"]formacion_web['"]/, 'volvió un default que nombra producción (I1)');
  assert.doesNotMatch(script, /STAGING_APP_CONTAINER\s*\|\|/, 'el contenedor de la app volvió a llevar un default (I1)');
  // Alcance honesto de estas dos: son guardas de TEXTO, no de comportamiento. Un default reescrito en
  // otra forma (p. ej. `config(CLAVE_NOMBRE_CONTENEDOR, '') || 'otro'`) seguiría verde aquí; lo que
  // impide el falso verde de I1 no es este regex sino la atadura al destino, probada arriba (N2).
  assert.doesNotMatch(script, /assert\.equal\((?:anon|sinToken)\.status/, 'volvió un assert inline de 401/403 sin delegar (M-R1)');
  assert.match(script, /config\(CLAVE_NOMBRE_CONTENEDOR, ''\)/, 'el contenedor de la app ya no viene también del env file (M-R3)');
  const cuerpoRun = script.slice(script.indexOf('async function run()'));
  assert.ok(
    cuerpoRun.indexOf('leerContenedorDestino(') < cuerpoRun.indexOf('psqlRows('),
    'la atadura del contenedor se evalúa después de las consultas a PG: un fallo de identidad podría quedar tapado (I1)',
  );
  // N10: ninguna llamada puede colgar la puerta. Desde esta ronda hay UN solo `fetch` crudo (el de
  // fetchConTimeout) y todo lo demás pasa por esa función: así un fetch nuevo que olvide el signal no
  // cuela, y el fallo de transporte nombra la URL intentada en vez de dejar un `TypeError: fetch failed`.
  const crudos = script.match(/await fetch\(/g) ?? [];
  assert.equal(crudos.length, 1, `debe quedar exactly un fetch crudo (el de fetchConTimeout), hay ${crudos.length}`);
  assert.match(
    script,
    /async function fetchConTimeout[\s\S]{0,220}await fetch\(url, \{ signal: senal\(\)/,
    'el fetch central perdió su AbortSignal.timeout: un target colgado colgaría la puerta',
  );
  const llamadas = script.match(/await fetchConTimeout\(/g) ?? [];
  assert.ok(llamadas.length >= 4, `se esperaban >=4 llamadas con timeout, hay ${llamadas.length}`);
  assert.match(script, /no se pudo alcanzar \$\{url\}/, 'un destino inalcanzable debe nombrar la URL en el rojo');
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
