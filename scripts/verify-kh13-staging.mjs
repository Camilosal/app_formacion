import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  SONDAS_OPERACION,
  FLAG_PUBLICACION,
  CLAVE_NOMBRE_CONTENEDOR,
  afirmarSondaOperacion,
  afirmarDuplicados,
  estadoDelFlagDesdeVolcado,
  contenedorDeDestino,
  afirmarCoherenciaDestino,
  parsearVolcadoEnv,
  afirmarCompuertaDeFlag,
  afirmarPuertaAnonima,
  afirmarLoginDeOperador,
  afirmarHumoDeRutaPropia,
  declaraIndice,
} from './kh13-verify-gate-core.mjs';

/**
 * Verificador de despliegue KH-13.1 (staging).
 *
 * Puerta de despliegue, no prueba de navegador ni smoke de contenido: afirma sobre la BASE DE
 * DATOS y sobre el binario en ejecución las cuatro cosas que un arranque "sin avisos" NO prueba,
 * porque el bootstrap envuelve cada DDL en un try/catch que solo emite
 * `strapi.log.warn('[kh-02 bootstrap] DDL omitido o pendiente: …')`
 * (`strapi/src/index.ts:88-94` del repo, código de la app). Sobre una base poblada con duplicados
 * el `CREATE UNIQUE INDEX` falla y el contenedor queda "sano": por eso esta comprobación es
 * obligatoria y no opcional (docs/kh-13/14-runbook-despliegue-kh13-1.md §3.1).
 *
 * A diferencia de scripts/verify-kh09-staging.mjs no usa Playwright: KH-13.1 es esquema, permisos
 * y cabeceras, todo observable desde SQL y HTTP.
 *
 * Variables que espera (ninguna se hardcodea con secretos reales):
 *   STAGING_ENV_FILE       fichero env del entorno (default /tmp/formacion-staging.env). Se lee con
 *                          pereza en el primer uso: un env file ilegible ya no revienta el módulo con
 *                          una pila de `node:fs` (N10), queda registrado, se avisa con una línea
 *                          `WARN [KH13-ENV-FILE]` en stderr (N4: el JSON del RESUMEN solo se imprime
 *                          en verde y el aviso quedaba invisible en los rojos) y la puerta sigue
 *                          fallando cerrado por la vía de las aserciones. De él se leen
 *                          STAGING_STRAPI_TOKEN, STAGING_ADMIN_USER/PASS y también STAGING_APP_CONTAINER.
 *   STAGING_APP_URL        Astro de staging        (default http://127.0.0.1:4338)
 *   STAGING_STRAPI_URL     Strapi de staging        (default http://127.0.0.1:1351)
 *   STAGING_ADMIN_USER     usuario operador para la sonda de cabeceras (default stg_admin)
 *   STAGING_ADMIN_PASS     contraseña de ese usuario (default StgAdmin#2026!, la misma convención
 *                          de scripts/verify-kh09-staging.mjs; en un entorno real viene del env file)
 *   STAGING_ADMIN_COOKIE   nombre de la cookie de operación (default formacion_staging_op_session,
 *                          que es ADMIN_COOKIE_NAME del compose: docker-compose.staging.yml:121)
 *   STAGING_PG_CONTAINER   contenedor PG de staging (default formacion_staging_db; mecanismo de
 *                          psqlQuery heredado de scripts/verify-kh02-staging.mjs:50-56)
 *   STAGING_PG_USER        rol de base (default formacion_stg_user)
 *   STAGING_PG_DATABASE    base   (default formacion_staging)
 *   STAGING_APP_CONTAINER  SIN DEFAULT (era `formacion_web`, un contenedor de producción: I1). Es el
 *                          contenedor del que se lee el valor EFECTIVO de KH13_EDITORIAL_PUBLIC_ENABLED,
 *                          así que tiene que ser el que sirve STAGING_APP_URL y tiene que declararlo:
 *                          la puerta compara el `APP_URL` del volcado con el origin que está sondando
 *                          y, si no concuerdan —o si la variable falta, o si el contenedor no lee, o si
 *                          el volcado no menciona la clave—, sale en rojo en vez de adivinar.
 *   KH13_VERIFY_TIMEOUT_MS timeout de cada fetch y de cada docker exec (default 15000). Sin timeout,
 *                          un Strapi o un contenedor colgados COLGARÍAN la puerta en vez de fallarla.
 *   KH13_STAGING_TOKEN_NAME  opcional: nombre del token que alimenta STRAPI_TOKEN. Si se da, la
 *                          concesión se exige ESE token; si no, se exige al menos un token custom.
 *
 * Premisa: esta puerta verifica el estado "flag de publicación apagado" que fija el runbook §3.3. Si
 * Dirección enciende KH13_EDITORIAL_PUBLIC_ENABLED, KH13-FLAG-APAGADO falla a propósito: hay que
 * reescribir la sonda (y ese es otro gate, no este).
 *
 * Uso:  STAGING_APP_CONTAINER=formacion_staging_app node scripts/verify-kh13-staging.mjs
 */

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function parsearEnvTexto(texto) {
  const out = {};
  for (const rawLine of String(texto).split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const ENV_FILE = process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env';

// N10 (segunda mitad): el env file se lee una vez, perezoso y tolerante. Un `/tmp/formacion-staging.env`
// que no existe era un `ENOENT` en ámbito de módulo — pila cruda de `node:fs`, sin el marcador
// VERIFY_KH13_FAILED — y tapaba cualquier otro fallo. Ahora queda registrado en `estadoEnvFile()`, se
// degrada a `{}` (así que STRAPI_TOKEN='' y la sonda 4c sale roja por autenticación: sigue cerrado)
// y —N4— el fallo se AVISA EN STDERR en el mismo instante de la lectura, no solo dentro del JSON del
// RESUMEN: ese JSON solo se imprime en verde, así que un rojo posterior (p. ej. el 403 del humo 4c)
// podía dejar el env file ilegible sin ninguna línea que lo nombrara. La lectura se dispara en el
// arranque del módulo (el primer `config()`), así que la línea sale esté la puerta verde o roja.
// NO es un fallo duro: un env file ausente es legítimo si todo viene del entorno; solo se avisa.
let envFileCache = null;
function estadoEnvFile() {
  if (envFileCache === null) {
    try {
      envFileCache = { ruta: ENV_FILE, datos: parsearEnvTexto(fs.readFileSync(ENV_FILE, 'utf8')), error: '' };
    } catch (err) {
      envFileCache = { ruta: ENV_FILE, datos: {}, error: String(err?.code || err?.message || err).slice(0, 120) };
      console.warn(
        `WARN [KH13-ENV-FILE] no se pudo leer ${ENV_FILE} (${envFileCache.error}): las variables que no`
        + ' vengan del entorno salen vacías y la puerta sigue fallando cerrado por sus aserciones.',
      );
    }
  }
  return envFileCache;
}
function stgEnv() {
  return estadoEnvFile().datos;
}
/** El bearer que usa la app: env file (fuente canónica del entorno) o entorno, sin default. */
function strapiToken() {
  return config('STAGING_STRAPI_TOKEN', '');
}
/** Valor de configuración: entorno primero, luego el env file (la convención de scripts/verify-kh02-*). */
function config(clave, defaultValor = '') {
  const delEntorno = process.env[clave];
  if (delEntorno !== undefined && delEntorno !== '') return delEntorno;
  const delFichero = stgEnv()[clave];
  if (delFichero !== undefined && delFichero !== '') return delFichero;
  return defaultValor;
}

const APP_BASE = config('STAGING_APP_URL', 'http://127.0.0.1:4338').replace(/\/+$/, '');
const STRAPI_BASE = config('STAGING_STRAPI_URL', 'http://127.0.0.1:1351').replace(/\/+$/, '');
const PG_CONTAINER = config('STAGING_PG_CONTAINER', 'formacion_staging_db');
const PG_USER = config('STAGING_PG_USER', 'formacion_stg_user');
const PG_DATABASE = config('STAGING_PG_DATABASE', 'formacion_staging');
const ADMIN_COOKIE = config('STAGING_ADMIN_COOKIE', 'formacion_staging_op_session');
// I1: sin default. Un nombre heredado de otra pila (aquí: producción) haría que la puerta lea el flag
// de un despliegue distinto del sondeado, y `docker exec` en producción de paso. `contenedorDeDestino`
// pone esto en rojo antes de ejecutar nada.
const APP_CONTAINER_CONFIG = config(CLAVE_NOMBRE_CONTENEDOR, '');
// Ninguna llamada de esta puerta puede quedarse colgada: un target que no responde debe FALLAR.
const LIMITE_MS = Number(process.env.KH13_VERIFY_TIMEOUT_MS || 15000);
const senal = () => AbortSignal.timeout(LIMITE_MS);

// --- Contrato que se verifica (una sola fuente: el propio bootstrap) --------------------------

const TABLAS_KH13 = [
  'articulos_editoriales',
  'revisiones_articulo',
  'articulos_editoriales_revision_vigente_lnk',
  'revisiones_articulo_articulo_lnk',
];

// Nombre del índice → predicados que su `indexdef` debe contener. PostgreSQL normaliza el
// WHERE con paréntesis (`WHERE ((es_vigente = true) AND (articulo_document_id IS NOT NULL))`),
// así que la comparación se hace sobre el texto sin paréntesis y con espacios colapsados.
const INDICES_KH13 = [
  {
    nombre: 'ux_articulos_editoriales_clave',
    tabla: 'articulos_editoriales',
    columnas: ['clave'],
    predicados: ['clave IS NOT NULL'],
  },
  {
    // VE-01 (KH-13.1-R1): identidad canónica — sin este índice, `AY-01` y `AY-001`
    // pueden coexistir como dos documentos.
    nombre: 'ux_articulos_editoriales_clave_canonica',
    tabla: 'articulos_editoriales',
    columnas: ['clave_canonica'],
    predicados: ['clave_canonica IS NOT NULL'],
  },
  {
    nombre: 'uq_revisiones_articulo_numero',
    tabla: 'revisiones_articulo',
    columnas: ['articulo_document_id', 'numero'],
    predicados: ['articulo_document_id IS NOT NULL'],
  },
  {
    nombre: 'uq_revisiones_articulo_unica_vigente',
    tabla: 'revisiones_articulo',
    columnas: ['articulo_document_id'],
    predicados: ['es_vigente = true', 'articulo_document_id IS NOT NULL'],
  },
];

const ACCION_PROPIA = 'api::revision-articulo.revision-articulo.promoverVigenteArticulo';
const ACCION_BASE = 'api::revision-articulo.revision-articulo.update';

const sqlQuote = (s) => `'${String(s).replace(/'/g, "''")}'`;
const normaliza = (s) => String(s || '').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();

function psqlQuery(sql) {
  return execFileSync(
    'docker',
    ['exec', PG_CONTAINER, 'psql', '-U', PG_USER, '-d', PG_DATABASE, '-tAc', sql],
    { encoding: 'utf8', timeout: LIMITE_MS },
  ).trim();
}

function psqlRows(sql) {
  return psqlQuery(sql).split('\n').map((l) => l.trim()).filter(Boolean);
}

/**
 * I1: el contenedor del que se lee el flag tiene que estar (a) CONFIGURADA su identidad —nunca
 * adivinada con un default que nombre otro despliegue— y (b) ATADO al destino que esta puerta está
 * sondando. Se hace UNA sola lectura de `printenv` y del mismo volcado salen las dos cosas (la prueba
 * de coherencia y el valor efectivo), así que no existe el camino de "la coherencia se midió en un
 * contenedor y el flag se leyó en otro".
 *
 * El valor se lee en el contenedor, no en el env file: el runbook §3.3 pide el valor EFECTIVO, y un
 * env file desactualizado afirmaría "flag apagado" contra un proceso que corre con el flag encendido.
 */
function leerContenedorDestino({ nombre, origenSondeado }) {
  let volcado = null;
  let motivoLectura = '';
  try {
    volcado = parsearVolcadoEnv(execFileSync('docker', ['exec', nombre, 'printenv'], {
      encoding: 'utf8',
      timeout: LIMITE_MS,
      stdio: ['ignore', 'pipe', 'ignore'],
    }));
  } catch (err) {
    // Ni una palabra de verde desde aquí: `afirmarCoherenciaDestino` falla la puerta. Antes esta rama
    // degradaba al env file con `leido:true` implícito; degradar la identidad del contenedor no es
    // degradar un detalle, es cambiar de despliegue.
    motivoLectura = String(err?.message || err).replace(/\s+/g, ' ').slice(0, 140);
  }
  const destino = afirmarCoherenciaDestino({ nombre, origenSondeado, volcado, motivoLectura });
  const flag = estadoDelFlagDesdeVolcado({
    volcado,
    fuente: `contenedor ${nombre} (printenv; declara ${destino.appUrl})`,
  });
  return { destino, flag };
}

/**
 * El verificador no puede quedarse atrás del código que vigila: si el bootstrap renombra un
 * índice o el action, esta prueba falla en vez de verificar un contrato viejo.
 *
 * N8: la búsqueda es por IDENTIFICADOR completo (`declaraIndice`), no por substring. Con substring,
 * renombrar el DDL a `uq_revisiones_articulo_numero_v2` dejaba el contrato "vivo" en verde porque el
 * nombre viejo sigue dentro del nuevo (mutación M3 de la re-revisión).
 */
function assertContratoVivo() {
  const bootstrap = fs.readFileSync(join(appRoot, 'strapi/src/index.ts'), 'utf8');
  for (const { nombre } of INDICES_KH13) {
    assert.ok(declaraIndice(bootstrap, nombre), `el bootstrap ya no declara ${nombre}: actualiza este verificador`);
  }
  assert.ok(bootstrap.includes(ACCION_PROPIA), `el bootstrap ya no concede ${ACCION_PROPIA}: actualiza este verificador`);
}

async function reqJson(url, options = {}) {
  const res = await fetchConTimeout(url, options);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function strapiReq(method, path, body) {
  const res = await fetchConTimeout(`${STRAPI_BASE}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(strapiToken() ? { Authorization: `Bearer ${strapiToken()}` } : {}),
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json, headers: res.headers };
}

/**
 * `fetch` con el timeout de la puerta y un fallo legible: un target que no escucha debe aparecer como
 * "no pude alcanzar X" con la causa (`ECONNREFUSED`, `ETIMEDOUT`, abort por timeout), no como un
 * `TypeError: fetch failed` pelado que no dice a qué URL se intentó llegar.
 */
async function fetchConTimeout(url, options = {}) {
  try {
    return await fetch(url, { signal: senal(), ...options });
  } catch (err) {
    const causa = err?.cause?.code || err?.cause?.message || err?.message || String(err);
    const porTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
    throw new Error(
      `no se pudo alcanzar ${url} (${porTimeout ? `sin respuesta en ${LIMITE_MS} ms` : causa}): `
        + 'compruebe que STAGING_APP_URL/STAGING_STRAPI_URL apuntan al despliegue en marcha.',
      { cause: err },
    );
  }
}

const passed = [];
function pass(id, detail) {  passed.push({ id, detail });
  console.log(`PASS [${id}] ${detail}`);
}

// Un WARN NO es un verde: es un estado que la puerta ve pero que el esquema no prohíbe. Vive en su
// propio array y en el JSON de salida para que el acta no lo lea como comprobación superada.
const avisos = [];
function warn(id, detail) {
  avisos.push({ id, detail });
  console.log(`WARN [${id}] ${detail}`);
}

async function run() {
  assertContratoVivo();

  // I1 (parte 1 de 2): la identidad del contenedor de la app es CONFIGURACIÓN obligatoria, no un
  // default. Se comprueba aquí, antes de cualquier `docker exec`, para que un despliegue mal
  // parametrizado no ejecute ni una lectura — y para que ningún default pueda apuntar a producción.
  const destinoConfig = contenedorDeDestino({ nombre: APP_CONTAINER_CONFIG, baseURL: APP_BASE });

  // I1 (parte 2 de 2): y el contenedor nombrado tiene que RESULTAR ser el que sirve APP_BASE, probado
  // con su propio volcado de entorno. Se hace lo primero de todo: si la atadura falla, la puerta es
  // roja pase lo que pase en PG, así que ningún verde posterior puede tapar un flag leído en otro
  // despliegue. Del mismo volcado sale el valor efectivo del flag (una sola lectura, sin caminos
  // separados para "el contenedor atado" y "el contenedor del que se lee").
  const { destino, flag } = leerContenedorDestino(destinoConfig);
  pass('KH13-DESTINO-CONTENEDOR', `${destino.nombre} es el contenedor del destino sondado: declara `
    + `${destino.appUrl} (origen ${destino.origen}) = STAGING_APP_URL ${APP_BASE}; bind declarado `
    + `HOST=${destino.host ?? '(sin declarar)'} PORT=${destino.puerto ?? '(sin declarar)'}; `
    + `${FLAG_PUBLICACION} aparece en su entorno: ${flag.leido ? 'sí' : 'NO'}`);

  // 1. Las cuatro tablas KH-13 existen (las dos colecciones y sus dos link tables).
  const tablaRows = psqlRows(`
    SELECT table_name FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN (${TABLAS_KH13.map(sqlQuote).join(',')});
  `);
  const faltantes = TABLAS_KH13.filter((t) => !tablaRows.includes(t));
  assert.equal(faltantes.length, 0, `Faltan tablas KH-13 en el esquema: ${faltantes.join(', ')}`);
  pass('KH13-TABLAS', `${tablaRows.length}/4 tablas KH-13 presentes: ${TABLAS_KH13.join(', ')}`);

  // 2. Los tres índices UNIQUE crudos existen Y su definición trae el predicado parcial.
  //    "El arranque no avisó" no prueba nada: el DDL fallido solo emite un warn.
  for (const { nombre, tabla, columnas, predicados } of INDICES_KH13) {
    const filas = psqlRows(`
      SELECT indexdef FROM pg_indexes WHERE schemaname = 'public' AND indexname = ${sqlQuote(nombre)};
    `);
    assert.equal(filas.length, 1, `El índice ${nombre} no está en pg_indexes (0 o varias filas)`);
    const def = String(filas[0]).replace(/\s+/g, ' ').trim();
    assert.match(def, new RegExp(`^CREATE UNIQUE INDEX ${nombre} ON public\\.${tabla}`), `${nombre} cambió de forma: ${def}`);
    // Lista de columnas en el orden declarado (PG la escribe tal cual: `USING btree (a, b)`).
    assert.ok(def.includes(`(${columnas.join(', ')})`), `${nombre} no indexa (${columnas.join(', ')}): ${def}`);
    // El WHERE se compara sin paréntesis: PostgreSQL los añade al normalizar el predicado, p. ej.
    // `WHERE ((es_vigente = true) AND (articulo_document_id IS NOT NULL))` (rh-lab-report.md §2).
    const where = normaliza(def.slice(def.indexOf('WHERE')));
    for (const predicado of predicados) {
      assert.ok(where.includes(predicado), `${nombre} perdió el predicado parcial "${predicado}": ${def}`);
    }
    assert.match(where, /WHERE .*IS NOT NULL/, `${nombre} dejó de ser un índice parcial: ${def}`);
    pass('KH13-INDICES', `${nombre} presente con su predicado parcial (${def.slice(0, 120)}…)`);
  }

  // 2b. Duplicados residuales: si el índice se creó, no puede haberlos sobre filas no nulas.
  const duplicadosNumero = Number(psqlQuery(`
    SELECT count(*) FROM (
      SELECT articulo_document_id, numero FROM revisiones_articulo
      WHERE articulo_document_id IS NOT NULL AND numero IS NOT NULL
      GROUP BY 1,2 HAVING count(*) > 1
    ) d;
  `));
  const vigentesDobles = Number(psqlQuery(`
    SELECT count(*) FROM (
      SELECT articulo_document_id FROM revisiones_articulo
      WHERE es_vigente = true AND articulo_document_id IS NOT NULL
      GROUP BY 1 HAVING count(*) > 1
    ) v;
  `));
  const huerfas = Number(psqlQuery('SELECT count(*) FROM revisiones_articulo WHERE articulo_document_id IS NULL;'));
  // N2: el subconjunto sin artículo queda FUERA del índice parcial, así que hay que medir los
  // duplicados QUE ALLÍ Y NO ESTÁN CUBIERTOS. Antes `huerfas` solo se imprimía y el caso aparecía
  // bajo el id KH13-SIN-DUPLICADOS sin que ninguna aserción lo mirara: verde vacío.
  const vigentesHuerfanas = Number(psqlQuery(`
    SELECT count(*) FROM revisiones_articulo
    WHERE es_vigente = true AND articulo_document_id IS NULL;
  `));
  for (const aviso of afirmarDuplicados({ duplicadosNumero, vigentesDobles, huerfas, vigentesHuerfanas })) {
    warn(aviso.id, aviso.detalle);
  }
  pass('KH13-SIN-DUPLICADOS', `duplicados (articulo,numero)=0, vigentes dobles=0, vigentes sin articulo=${vigentesHuerfanas} (debe ser <=1: fuera del índice parcial), revisiones sin articulo_document_id=${huerfas}`);

  // 3. La concesión del token interno, leída en las tablas (no en el log).
  const tokensConAccion = psqlRows(`
    SELECT t.id || '|' || t.name || '|' || t.type
    FROM strapi_api_tokens t
    JOIN strapi_api_token_permissions_token_lnk l ON l.api_token_id = t.id
    JOIN strapi_api_token_permissions p ON p.id = l.api_token_permission_id
    WHERE p.action = ${sqlQuote(ACCION_PROPIA)};
  `);
  const nombreEsperado = process.env.KH13_STAGING_TOKEN_NAME || '';
  if (nombreEsperado) {
    assert.ok(
      tokensConAccion.some((fila) => fila.split('|')[1] === nombreEsperado),
      `El token ${nombreEsperado} no tiene concedida ${ACCION_PROPIA} (tokens con la acción: ${tokensConAccion.join(', ') || 'ninguno'})`,
    );
  } else {
    assert.ok(
      tokensConAccion.length >= 1,
      `Ningún token tiene ${ACCION_PROPIA}: el bucle tokenActionGrants no concedió nada `
        + '(revisar que el token del BFF sea type=custom y tenga ' + ACCION_BASE + ')',
    );
  }
  for (const fila of tokensConAccion) {
    const [, , tipo] = fila.split('|');
    assert.equal(tipo, 'custom', `El token ${fila} tiene la acción pero no es custom: la concesión vino de otra parte`);
  }
  const baseEnToken = Number(psqlQuery(`
    SELECT count(*)
    FROM strapi_api_tokens t
    JOIN strapi_api_token_permissions_token_lnk l ON l.api_token_id = t.id
    JOIN strapi_api_token_permissions p ON p.id = l.api_token_permission_id
    WHERE p.action = ${sqlQuote(ACCION_BASE)}
      AND t.type = 'custom'
      AND t.id IN (
        SELECT l2.api_token_id FROM strapi_api_token_permissions_token_lnk l2
        JOIN strapi_api_token_permissions p2 ON p2.id = l2.api_token_permission_id
        WHERE p2.action = ${sqlQuote(ACCION_PROPIA)}
      );
  `));
  assert.ok(baseEnToken >= 1, `Ningún token con la acción propia tiene la base ${ACCION_BASE}`);
  pass('KH13-TOKEN', `concesión presente en ${tokensConAccion.length} token(s): ${tokensConAccion.join(', ')} (todos con la acción base update)`);

  // 4a. Con el flag de publicación apagado, la ruta pública NO expone una publicada+vigente.
  //     N3: el 404 NO distingue flag apagado de ausencia de datos ni de un Strapi inalcanzable, así
  //     que la afirmación se ata al valor EFECTIVO del flag (`=== 'true'`, la regla del BFF) leído en
  //     el contenedor cuyo destino se acreditó arriba (KH13-DESTINO-CONTENEDOR, I1).
  const publicadaVigente = psqlRows(`
    SELECT a.familia || '|' || a.slug
    FROM revisiones_articulo r
    JOIN articulos_editoriales a ON a.document_id = r.articulo_document_id
    WHERE r.estado = 'publicada' AND r.es_vigente = true AND a.slug IS NOT NULL
    LIMIT 1;
  `);
  const algunaSlug = psqlRows(`
    SELECT familia || '|' || slug FROM articulos_editoriales WHERE slug IS NOT NULL LIMIT 1;
  `);
  let objetivo;
  if (publicadaVigente.length > 0) {
    objetivo = publicadaVigente[0].split('|');
  } else {
    assert.ok(algunaSlug.length > 0, 'No hay ningún artículo editorial: la sonda del flag sería vacía, importa contenido primero');
    objetivo = algunaSlug[0].split('|');
  }
  const lector = await reqJson(`${APP_BASE}/api/public/articulos/${encodeURIComponent(objetivo[0])}/${encodeURIComponent(objetivo[1])}`);
  const control = afirmarCompuertaDeFlag({
    flag,
    obs: { status: lector.status, cacheControl: lector.headers.get('cache-control'), texto: lector.text },
    hayDatoPublicadoVigente: publicadaVigente.length > 0,
  });
  pass('KH13-FLAG-APAGADO', `GET /api/public/articulos/${objetivo[0]}/${objetivo[1]} → 404 sin exponer; `
    + `${FLAG_PUBLICACION}="${flag.valor}" (efectivo en ${flag.fuente}, apagado=${!flag.activo}); ${control}`);

  // 4b. Cabeceras AND status en las rutas de operación: sin sesión 401, con sesión 200/404, no-store.
  //     N1: antes el bucle solo miraba cabeceras, de modo que un BFF con STRAPI_URL/STRAPI_TOKEN
  //     rotos respondía 500 en todo, pasaba KH13-NO-STORE y la puerta salía en verde.
  //     M-R1: el 401 anónimo, el login y el smoke de 4c vivían inline sin prueba; ahora están en el
  //     núcleo y cada uno tiene su estado rojo en tests/kh13-verify-gate.test.mjs.
  const anon = await reqJson(`${APP_BASE}/api/operacion/editorial/articulos`);
  afirmarPuertaAnonima({ status: anon.status, cacheControl: anon.headers.get('cache-control'), texto: anon.text });

  const login = await fetchConTimeout(`${APP_BASE}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user: config('STAGING_ADMIN_USER', 'stg_admin'),
      pass: config('STAGING_ADMIN_PASS', 'StgAdmin#2026!'),
    }),
  });
  const cookie = afirmarLoginDeOperador({
    status: login.status,
    setCookie: login.headers.get('set-cookie'),
    nombreCookie: ADMIN_COOKIE,
  });
  for (const sonda of SONDAS_OPERACION) {
    const r = await reqJson(`${APP_BASE}${sonda.path}`, { headers: { Cookie: cookie } });
    afirmarSondaOperacion(sonda, {
      status: r.status,
      cacheControl: r.headers.get('cache-control'),
      json: r.json,
      texto: r.text,
    });
  }
  pass('KH13-NO-STORE', `rutas de operación: 401 anónimo y ${SONDAS_OPERACION.map((s) => `${s.path}→${s.espera.join('/')}`).join(', ')} con sesión, siempre no-store`);

  // 4c. Humo no destructivo de la acción propia sobre el Strapi de staging (sin token → 403).
  const sinToken = await fetchConTimeout(`${STRAPI_BASE}/api/revisiones-articulo/promover-vigente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ articuloDocumentId: 'smoke', revisionDocumentId: 'smoke' }),
  });
  await sinToken.text().catch(() => {});
  const conToken = await strapiReq('POST', 'revisiones-articulo/promover-vigente', {
    articuloDocumentId: 'smoke-inexistente', revisionDocumentId: 'smoke-inexistente',
  });
  afirmarHumoDeRutaPropia({ sinToken: { status: sinToken.status }, conToken: { status: conToken.status } });
  pass('KH13-RUTA-PROPIA', `promover-vigente sin token 403; con el token del BFF ${conToken.status} sobre ids falsos (la concesión se ejerce)`);

  console.log('\nRESUMEN VERIFY KH-13 STAGING:');
  console.log(JSON.stringify({
    ok: true,
    passed: passed.length,
    checks: passed,
    // Los WARN no son verdes: estado legal para el esquema que el acta debe registrar aparte.
    avisos,
    indices: INDICES_KH13.map((i) => i.nombre),
    tokenConLaAccion: tokensConAccion,
    controlDelFlag: control,
    // I1: el destino del que se leyó el flag, con la prueba de atadura, para que el acta la cite.
    contenedorSondeado: {
      nombre: destino.nombre,
      appUrlDeclarada: destino.appUrl,
      origen: destino.origen,
      urlSondada: APP_BASE,
      bindDeclarado: { host: destino.host, puerto: destino.puerto },
    },
    flagEfectivo: { valor: flag.valor, fuente: flag.fuente, leido: flag.leido, activo: flag.activo },
    envFile: { ruta: estadoEnvFile().ruta, leido: !estadoEnvFile().error, error: estadoEnvFile().error },
    revisionesSinArticulo: huerfas,
    revisionesVigentesSinArticulo: vigentesHuerfanas,
    limiteMs: LIMITE_MS,
  }, null, 2));
}

run().catch((err) => {
  console.error('VERIFY_KH13_FAILED:', err);
  process.exit(1);
});
