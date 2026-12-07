import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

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
 * Variables que espera (todas con default; ninguna se hardcodea con secretos reales):
 *   STAGING_ENV_FILE       fichero env del entorno (default /tmp/formacion-staging.env). De él se
 *                          lee STAGING_STRAPI_TOKEN (el bearer que usa la app).
 *   STAGING_APP_URL        Astro de staging        (default http://127.0.0.1:4338)
 *   STAGING_STRAPI_URL     Strapi de staging        (default http://127.0.0.1:1351)
 *   STAGING_ADMIN_USER     usuario operador para la sonda de cabeceras (default stg_admin)
 *   STAGING_ADMIN_PASS     contraseña de ese usuario (default StgAdmin#2026!, la misma convención
 *                          de scripts/verify-kh09-staging.mjs; en un entorno real viene del env file)
 *   STAGING_PG_CONTAINER   contenedor PG de staging (default formacion_staging_db; mecanismo de
 *                          psqlQuery heredado de scripts/verify-kh02-staging.mjs:50-56)
 *   STAGING_PG_USER        rol de base (default formacion_stg_user)
 *   STAGING_PG_DATABASE    base   (default formacion_staging)
 *   KH13_STAGING_TOKEN_NAME  opcional: nombre del token que alimenta STRAPI_TOKEN. Si se da, la
 *                          concesión se exige ESE token; si no, se exige al menos un token custom.
 *
 * Uso:  node scripts/verify-kh13-staging.mjs
 */

const appRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadEnvFile(filePath) {
  const out = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split('\n')) {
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

const stgEnv = loadEnvFile(process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env');
const APP_BASE = (process.env.STAGING_APP_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const STRAPI_BASE = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const STRAPI_TOKEN = stgEnv.STAGING_STRAPI_TOKEN || '';
const PG_CONTAINER = process.env.STAGING_PG_CONTAINER || 'formacion_staging_db';
const PG_USER = process.env.STAGING_PG_USER || 'formacion_stg_user';
const PG_DATABASE = process.env.STAGING_PG_DATABASE || 'formacion_staging';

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
    { encoding: 'utf8' },
  ).trim();
}

function psqlRows(sql) {
  return psqlQuery(sql).split('\n').map((l) => l.trim()).filter(Boolean);
}

/**
 * El verificador no puede quedarse atrás del código que vigila: si el bootstrap renombra un
 * índice o el action, esta prueba falla en vez de verificar un contrato viejo.
 */
function assertContratoVivo() {
  const bootstrap = fs.readFileSync(join(appRoot, 'strapi/src/index.ts'), 'utf8');
  for (const { nombre } of INDICES_KH13) {
    assert.ok(bootstrap.includes(nombre), `el bootstrap ya no declara ${nombre}: actualiza este verificador`);
  }
  assert.ok(bootstrap.includes(ACCION_PROPIA), `el bootstrap ya no concede ${ACCION_PROPIA}: actualiza este verificador`);
}

async function reqJson(url, options = {}) {
  const res = await fetch(url, options);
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
  const res = await fetch(`${STRAPI_BASE}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {}),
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

const passed = [];
function pass(id, detail) {
  passed.push({ id, detail });
  console.log(`PASS [${id}] ${detail}`);
}

async function run() {
  assertContratoVivo();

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
  assert.equal(duplicadosNumero, 0, 'Hay (articulo, numero) duplicados con valores no nulos: el índice no está penando');
  const vigentesDobles = Number(psqlQuery(`
    SELECT count(*) FROM (
      SELECT articulo_document_id FROM revisiones_articulo
      WHERE es_vigente = true AND articulo_document_id IS NOT NULL
      GROUP BY 1 HAVING count(*) > 1
    ) v;
  `));
  assert.equal(vigentesDobles, 0, 'Hay artículos con dos vigentes: uq_revisiones_articulo_unica_vigente no está penando');
  const huerfas = Number(psqlQuery('SELECT count(*) FROM revisiones_articulo WHERE articulo_document_id IS NULL;'));
  pass('KH13-SIN-DUPLICADOS', `duplicados (articulo,numero)=0, vigentes dobles=0, revisiones sin articulo_document_id=${huerfas}`);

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
  let control;
  if (publicadaVigente.length > 0) {
    objetivo = publicadaVigente[0].split('|');
    control = 'caso fuerte: el dato publicado+vigente existe en PG y aun así el lector 404';
  } else {
    assert.ok(algunaSlug.length > 0, 'No hay ningún artículo editorial: la sonda del flag sería vacía, importa contenido primero');
    objetivo = algunaSlug[0].split('|');
    control = 'caso débil: no hay publicada+vigente en la base, el 404 no distingue flag de ausencia de datos';
  }
  const lector = await reqJson(`${APP_BASE}/api/public/articulos/${encodeURIComponent(objetivo[0])}/${encodeURIComponent(objetivo[1])}`);
  assert.equal(lector.status, 404, `El lector público respondió ${lector.status} con el flag apagado (${control}): ${lector.text.slice(0, 200)}`);
  assert.equal(lector.headers.get('cache-control'), 'no-store', 'La respuesta pública carece de Cache-Control: no-store');
  pass('KH13-FLAG-APAGADO', `GET /api/public/articulos/${objetivo[0]}/${objetivo[1]} → 404 sin exponer; ${control}`);

  // 4b. Cabeceras en las rutas de operación: sin sesión 401, con sesión 200, siempre no-store.
  const anon = await reqJson(`${APP_BASE}/api/operacion/editorial/articulos`);
  assert.equal(anon.status, 401, `la puerta de operación debe exigir sesión (llegó ${anon.status})`);
  assert.equal(anon.headers.get('cache-control'), 'no-store', 'el 401 de operación carece de Cache-Control: no-store');

  const login = await fetch(`${APP_BASE}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      user: stgEnv.STAGING_ADMIN_USER || process.env.STAGING_ADMIN_USER || 'stg_admin',
      pass: stgEnv.STAGING_ADMIN_PASS || process.env.STAGING_ADMIN_PASS || 'StgAdmin#2026!',
    }),
  });
  assert.equal(login.status, 200, `login de operador falló (${login.status})`);
  const cookie = (/formacion_staging_op_session=[^;]+/.exec(login.headers.get('set-cookie') || '') || [])[0];
  assert.ok(cookie, 'el login no emitió la cookie de operación');
  for (const path of ['/api/operacion/editorial/articulos', '/api/operacion/editorial/articulos/AY-NO-EXISTE']) {
    const r = await reqJson(`${APP_BASE}${path}`, { headers: { Cookie: cookie } });
    assert.equal(r.headers.get('cache-control'), 'no-store', `${path} sin Cache-Control: no-store (${r.status})`);
    if (r.json && r.json.ok === false) assert.equal(typeof r.json.error, 'string', `${path} con envelope ok:false sin error string`);
  }
  pass('KH13-NO-STORE', 'rutas de operación (401 anónimo y sesión de operador) sirven Cache-Control: no-store');

  // 4c. Humo no destructivo de la acción propia sobre el Strapi de staging (sin token → 403).
  const sinToken = await fetch(`${STRAPI_BASE}/api/revisiones-articulo/promover-vigente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ articuloDocumentId: 'smoke', revisionDocumentId: 'smoke' }),
  });
  assert.equal(sinToken.status, 403, `la ruta propia sin token debe responder 403 (llegó ${sinToken.status})`);
  await sinToken.text().catch(() => {});
  const conToken = await strapiReq('POST', 'revisiones-articulo/promover-vigente', {
    articuloDocumentId: 'smoke-inexistente', revisionDocumentId: 'smoke-inexistente',
  });
  assert.ok([404, 409].includes(conToken.status), `smoke de promoción sobre ids falsos: se esperaban 404/409 y llegó ${conToken.status}`);
  pass('KH13-RUTA-PROPIA', `promover-vigente sin token 403; con el token del BFF ${conToken.status} sobre ids falsos (la concesión se ejerce)`);

  console.log('\nRESUMEN VERIFY KH-13 STAGING:');
  console.log(JSON.stringify({
    ok: true,
    passed: passed.length,
    checks: passed,
    indices: INDICES_KH13.map((i) => i.nombre),
    tokenConLaAccion: tokensConAccion,
    controlDelFlag: control,
    revisionesSinArticulo: huerfas,
  }, null, 2));
}

run().catch((err) => {
  console.error('VERIFY_KH13_FAILED:', err);
  process.exit(1);
});
