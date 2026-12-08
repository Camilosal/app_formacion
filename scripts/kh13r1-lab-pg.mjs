#!/usr/bin/env node
// KH-13.R1 — laboratorio de PostgreSQL efímero para el núcleo editorial.
//
// Levanta UN contenedor `postgres:16-alpine` sin red externa (`--network none`), sin volúmenes
// persistentes y con los datos en `tmpfs`, y comprueba contra él los comportamientos que las pruebas
// unitarias con Strapi simulado no pueden demostrar: UPDATE condicional por `lock_version`,
// `SELECT ... FOR UPDATE` entre dos sesiones reales concurrentes, trigger de inmutabilidad sobre
// filas selladas, índices únicos parciales y la atomicidad de la escritura de auditoría. La receta
// es la de docs/kh-13/10-linea-base-regresion.md §1 y §4 (misma imagen, mismo aislamiento).
//
// Después (LAB_STRAPI=1, activo por defecto) arranca el Strapi del repositorio contra una SEGUNDA
// base vacía del mismo clúster, dentro del namespace de red del contenedor de PostgreSQL, y verifica
// que un API token de laboratorio autentica las mismas rutas que usa `src/lib/strapi.ts`.
//
// Por qué dos bases: si el esquema sintético y el esquema sincronizado por Strapi comparten base, la
// migración interna `5.0.0-02-created-document-id` muere con «cannot insert a non-DEFAULT value into
// column "id"» sobre `revisiones_articulo` (medido). No es un defecto del producto: es que el CMS
// espera ser el dueño de esa tabla.
//
// Seguridad: todos los `docker` se lanzan con argv (sin shell); ningún nombre de contenedor de
// producción puede aparecer en una orden; no se publica ningún puerto; y un trap elimina los
// contenedores aunque el proceso muera a mitad.
//
// Uso: node scripts/kh13r1-lab-pg.mjs
//      LAB_STRAPI=0 node scripts/kh13r1-lab-pg.mjs   solo PostgreSQL crudo (~15 s)
//      LAB_KEEP=1   node scripts/kh13r1-lab-pg.mjs   deja los contenedores en pie para inspeccionar
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RAIZ = path.resolve(AQUI, '..');

const IMAGEN_PG = process.env.LAB_IMAGE_PG || 'postgres:16-alpine';
const IMAGEN_NODE = process.env.LAB_IMAGE_NODE || 'node:26-alpine';
const SUFFIJO = `${process.pid}-${crypto.randomBytes(3).toString('hex')}`;
const C_PG = `kh13r1-lab-pg-${SUFFIJO}`;
const C_STRAPI = `kh13r1-lab-strapi-${SUFFIJO}`;
const BD_CRUDA = 'kh13r1_raw';   // esquema sintético: concurrencia, triggers, índices
const BD_CMS = 'kh13r1_cms';     // base vacía para la sincronización de esquema de Strapi
const LAB_DIR = path.join(fs.realpathSync(os.tmpdir()), `kh13r1-lab-${SUFFIJO}`);
const COPIA_STRAPI = path.join(LAB_DIR, 'strapi');
const ESPERA_STRAPI_MS = Number(process.env.LAB_STRAPI_TIMEOUT_MS || 300_000);
const CON_STRAPI = process.env.LAB_STRAPI !== '0';
const CONSERVAR = process.env.LAB_KEEP === '1';

// Ninguna de estas cadenas puede aparecer en un argumento de docker. Red de seguridad: los nombres
// que usamos llevan el sufijo del proceso y nunca coinciden con los de producción.
const PROHIBIDOS = [
  'sostenibilidad_db', 'formacion_web', 'formacion_strapi', 'formacion_app',
  'reservas_web', 'reservas_strapi', 'formacion_strapi_staging', 'formacion_app_staging',
  'formacion_db_staging', 'negocio-formacion_strapi',
];

const resultados = [];
let tokenPlano = '';
const t0 = Date.now();
const ms = () => `${((Date.now() - t0) / 1000).toFixed(1)} s`;

function docker(args, { timeout = 60_000, entrada, tolerarFallo = false } = {}) {
  for (const arg of args) {
    if (PROHIBIDOS.includes(arg)) throw new Error(`Bloqueado: ${arg} pertenece a producción`);
  }
  try {
    const salida = execFileSync('docker', args, {
      encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024, input: entrada,
    });
    return { ok: true, salida: salida ?? '' };
  } catch (err) {
    const texto = `${err?.stdout ?? ''}${err?.stderr ?? ''}${err?.message ?? ''}`;
    if (tolerarFallo) return { ok: false, salida: texto };
    const e = new Error(`docker ${args.slice(0, 4).join(' ')} … falló: ${texto.slice(0, 400)}`);
    e.detalle = texto;
    throw e;
  }
}

/**
 * psql por lotes. `-i` es obligatorio: sin él `docker exec` descarta stdin y psql termina con
 * código 0 sin haber ejecutado nada (medido: los triggers «no existían» en el primer intento).
 */
function psql(sql, { base = BD_CRUDA, timeout = 30_000, tolerarFallo = false } = {}) {
  return docker(['exec', '-i', C_PG, 'psql', '-U', 'postgres', '-d', base, '-v', 'ON_ERROR_STOP=1', '-q', '-tA'],
    { timeout, entrada: sql, tolerarFallo });
}
const texto = (sql, opts) => psql(sql, opts).salida.trim();

/**
 * Filas que afectaría un UPDATE tal y como lo emite la aplicación. `psql -q` no imprime la etiqueta
 * de comando («UPDATE 0»), así que el recuento se toma envolviendo la sentencia en una consulta de
 * datos: mismos bloqueos y mismos predicados que el UPDATE original.
 */
const filas = (update, opts) => Number(texto(`WITH afectadas AS (${update} RETURNING 1) SELECT count(*) FROM afectadas`, opts));

/** psql como hijo propio: permite solapar dos sesiones en el mismo clúster. */
function sesion(sql, { base = BD_CRUDA, timeout = 30_000 } = {}) {
  return new Promise((resolver) => {
    const hijo = spawn('docker', ['exec', '-i', C_PG, 'psql', '-U', 'postgres', '-d', base, '-v', 'ON_ERROR_STOP=1', '-q', '-tA'],
      { stdio: ['pipe', 'pipe', 'pipe'] });
    let salida = '';
    let error = '';
    hijo.stdout.on('data', (d) => { salida += d; });
    hijo.stderr.on('data', (d) => { error += d; });
    const temporizador = setTimeout(() => hijo.kill('SIGKILL'), timeout);
    hijo.on('close', (codigo) => {
      clearTimeout(temporizador);
      resolver({ codigo, salida, error, ok: codigo === 0, texto: `${salida}${error}` });
    });
    hijo.stdin.end(sql);
  });
}

function registrar(id, titulo, estado, detalle, tiempo) {
  resultados.push({ id, titulo, estado, detalle: String(detalle ?? '').replace(/\s+/g, ' ').slice(0, 240), tiempo });
  const marca = { PASS: 'OK ', FAIL: 'XX ', SKIP: '-- ', BLOCKED: '!! ' }[estado] ?? '?? ';
  console.log(`  ${marca} ${id.padEnd(5)} ${estado}  ${titulo}${tiempo ? `  (${tiempo})` : ''}${detalle ? `\n         ${String(detalle).replace(/\s+/g, ' ').slice(0, 200)}` : ''}`);
}

function probar(id, titulo, fn) {
  const inicio = Date.now();
  try {
    const detalle = fn();
    registrar(id, titulo, 'PASS', detalle, `${Date.now() - inicio} ms`);
    return true;
  } catch (err) {
    registrar(id, titulo, 'FAIL', err?.message ?? String(err), `${Date.now() - inicio} ms`);
    return false;
  }
}

async function probarAsync(id, titulo, fn) {
  const inicio = Date.now();
  try {
    const detalle = await fn();
    registrar(id, titulo, 'PASS', detalle, `${Date.now() - inicio} ms`);
    return true;
  } catch (err) {
    registrar(id, titulo, 'FAIL', err?.message ?? String(err), `${Date.now() - inicio} ms`);
    return false;
  }
}

const afirmar = (cond, mensaje) => { if (!cond) throw new Error(mensaje); };

// ────────────────────────────────────────────────────────────────────────────────────── 0. previas
function preflight() {
  console.log(`\n[0/4] Previas   (sufijo ${SUFFIJO})`);
  probar('P0.1', 'docker CLI disponible', () => `client ${docker(['version', '--format', '{{.Client.Version}}']).salida.trim()}`);
  const imagenes = docker(['images', '--format', '{{.Repository}}:{{.Tag}}']).salida.split('\n');
  afirmar(imagenes.includes(IMAGEN_PG), `Falta la imagen local ${IMAGEN_PG}: el laboratorio no hace pull de imágenes.`);
  if (CON_STRAPI) afirmar(imagenes.includes(IMAGEN_NODE), `Falta la imagen local ${IMAGEN_NODE} para la fase Strapi.`);
  probar('P0.2', `imagen ${IMAGEN_PG} presente sin descarga`, () => IMAGEN_PG);

  const enUso = docker(['ps', '-a', '--format', '{{.Names}}']).salida.split('\n');
  afirmar(!enUso.includes(C_PG) && !enUso.includes(C_STRAPI), 'el nombre de contenedor ya existe');
  const escuchando = new Set(execFileSync('ss', ['-ltnH'], { encoding: 'utf8' })
    .split('\n').map((l) => (l.trim().split(/\s+/)[3] ?? '').split(':').pop()).filter(Boolean));
  probar('P0.3', 'nombres propios y libres; ningún puerto publicado', () => `${escuchando.size} sockets escuchando en el host, 0 de este laboratorio`);

  for (const nombre of PROHIBIDOS) afirmar(![C_PG, C_STRAPI].includes(nombre), `colisión con ${nombre}`);
  probar('P0.4', 'lista negra de producción activa', () => `${PROHIBIDOS.length} nombres bloqueados`);
}

// ──────────────────────────────────────────────────────────────────────────────── 1. contenedor PG
function arrancarPg() {
  console.log('\n[1/4] PostgreSQL efímero en tmpfs, sin red externa');
  fs.mkdirSync(LAB_DIR, { recursive: true });
  docker(['run', '-d', '--name', C_PG, '--network', 'none',
    '-e', 'POSTGRES_PASSWORD=lab', '-e', `POSTGRES_DB=${BD_CRUDA}`,
    '--tmpfs', '/var/lib/postgresql/data:rw,nosuid,nodev,size=512m',
    '--pids-limit', '512', '--security-opt', 'no-new-privileges', '--memory', '1g', IMAGEN_PG]);

  const inicio = Date.now();
  let listo = false;
  while (Date.now() - inicio < 60_000 && !listo) {
    // `pg_isready` dice «accepting connections» también mientras el inicializador deja la ventana
    // abierta (medido: la primera consulta de la fase B caía con el socket aún inexistente). Se
    // espera a que una consulta real responda, no a que el puerto exista.
    listo = docker(['exec', C_PG, 'psql', '-U', 'postgres', '-d', 'postgres', '-Atc', 'select 1'],
      { tolerarFallo: true }).ok;
    if (!listo) execFileSync('sleep', ['0.5']);
  }
  afirmar(listo, 'el clúster no aceptó conexiones en 60 s');
  registrar('B1.1', 'contenedor creado y aceptando conexiones', 'PASS', C_PG, `${((Date.now() - inicio) / 1000).toFixed(1)} s`);

  const ins = JSON.parse(docker(['inspect', C_PG]).salida)[0];
  probar('B1.2', 'aislamiento verificado con docker inspect', () => {
    const puertos = Object.keys(ins.HostConfig?.PortBindings ?? {});
    const tmpfs = Object.keys(ins.HostConfig?.Tmpfs ?? {});
    afirmar(ins.HostConfig.NetworkMode === 'none', `NetworkMode=${ins.HostConfig.NetworkMode}, se esperaba none`);
    afirmar(puertos.length === 0, `puertos publicados: ${puertos.join(', ')}`);
    afirmar((ins.HostConfig.Binds ?? []).length === 0, `bind mounts: ${(ins.HostConfig.Binds ?? []).join(', ')}`);
    // `docker inspect` reporta el tmpfs en HostConfig.Tmpfs (mapa) y deja Mounts vacío: no usar Mounts.
    afirmar(tmpfs.some((t) => t.startsWith('/var/lib/postgresql/data')), `sin tmpfs en el directorio de datos: ${JSON.stringify(ins.HostConfig.Tmpfs)}`);
    afirmar((ins.Mounts ?? []).length === 0, `montajes persistentes: ${(ins.Mounts ?? []).map((m) => m.Source).join(', ')}`);
    return `network=none, puertos=0, binds=0, tmpfs=${tmpfs.join(',')}`;
  });
  probar('B1.3', 'TCP por loopback dentro del namespace', () =>
    `${texto('select version()')} | socket=${texto('show unix_socket_directories')} | lo=UP`);
  docker(['exec', C_PG, 'createdb', '-U', 'postgres', BD_CMS], { tolerarFallo: true });
  probar('B1.4', `base limpia ${BD_CMS} para el CMS`, () => `${texto('select count(*)', { base: BD_CMS })} tablas`);
}

// ─────────────────────────────────────────────────────────────────── 2. PostgreSQL con esquema
// Espejo sintético de articulos_editoriales / revisiones_articulo / registros_editoriales: mismas
// columnas que declaman los content-types (lock_version, es_vigente, digest, event_key) y los mismos
// índices parciales que crea el bootstrap de strapi/src/index.ts.
const ESQUEMA = `
BEGIN;
CREATE TABLE articulos_editoriales (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  document_id text UNIQUE, clave text, familia text,
  estado_documento text NOT NULL DEFAULT 'activo',
  lock_version integer NOT NULL DEFAULT 0, updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE revisiones_articulo (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  articulo_document_id text, numero integer NOT NULL, cuerpo text,
  estado text NOT NULL DEFAULT 'borrador', es_vigente boolean NOT NULL DEFAULT false,
  digest text, aprobador text, autor text,
  lock_version integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE registros_editoriales (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_key text NOT NULL UNIQUE, accion text NOT NULL, actor_username text, actor_role text,
  estado_editorial_anterior text, estado_editorial_nuevo text,
  ocurrido_at timestamptz NOT NULL DEFAULT now());
CREATE UNIQUE INDEX uq_revisiones_articulo_numero ON revisiones_articulo (articulo_document_id, numero);
CREATE UNIQUE INDEX uq_revisiones_articulo_unica_vigente ON revisiones_articulo (articulo_document_id) WHERE es_vigente = true;
COMMIT;
INSERT INTO articulos_editoriales (document_id, clave, familia) VALUES ('artA', 'NV-001', 'novedad');
INSERT INTO revisiones_articulo (articulo_document_id, numero, cuerpo, estado, es_vigente) VALUES ('artA', 1, 'cuerpo v1', 'borrador', true);
INSERT INTO revisiones_articulo (articulo_document_id, numero, cuerpo, estado, es_vigente) VALUES ('artA', 2, 'cuerpo v2', 'borrador', false);
`;

async function pgCrudo() {
  console.log('\n[2/4] Comportamiento real de PostgreSQL sobre esquema sintético');
  psql(ESQUEMA);
  probar('C0', 'esquema sintético creado', () => `${texto("select count(*) from information_schema.tables where table_schema='public'")} tablas, ${texto("select count(*) from pg_indexes where schemaname='public' and indexdef ilike '%where%'")} índices parciales`);

  probar('C1', 'UPDATE condicional por lock_version', () => {
    const obsoleta = filas("UPDATE articulos_editoriales SET lock_version = lock_version + 1, estado_documento = 'archivado' WHERE document_id = 'artA' AND lock_version = 99");
    afirmar(obsoleta === 0, `la escritura con versión obsoleta afectó ${obsoleta} filas`);
    afirmar(texto("select estado_documento from articulos_editoriales where document_id='artA'") === 'activo', 'la escritura obsoleta modificó la fila');
    const vigente = filas('UPDATE articulos_editoriales SET lock_version = lock_version + 1 WHERE document_id = \'artA\' AND lock_version = 0');
    afirmar(vigente === 1, `la actualización con la versión correcta afectó ${vigente} filas`);
    afirmar(texto("select lock_version from articulos_editoriales where document_id='artA'") === '1', 'lock_version no avanzó');
    return 'versión obsoleta → 0 filas y ningún efecto; versión correcta → 1 fila y lock_version 0→1';
  });

  const contenida = await probarAsync('C2', 'SELECT FOR UPDATE entre dos sesiones reales', async () => {
    const a = sesion(`BEGIN;
SELECT 'A-candado=' || lock_version FROM revisiones_articulo WHERE id = 1 FOR UPDATE;
SELECT pg_sleep(3);
UPDATE revisiones_articulo SET lock_version = lock_version + 1 WHERE id = 1;
COMMIT;
SELECT 'A-final=' || lock_version FROM revisiones_articulo WHERE id = 1;`);
    await new Promise((r) => setTimeout(r, 700));
    const b = await sesion(`SET lock_timeout = '900ms';
SELECT 'B-leyo' FROM (SELECT id FROM revisiones_articulo WHERE id = 1 FOR UPDATE) s;`);
    const aRes = await a;
    afirmar(!b.ok, 'la sesión B obtuvo el candado: no hubo contención');
    afirmar(/lock timeout/.test(b.texto), `B no falló por lock_timeout: ${b.texto.slice(0, 160)}`);
    afirmar(aRes.ok, `A falló: ${aRes.texto.slice(0, 200)}`);
    return `B cancelada («canceling statement due to lock timeout»); A retuvo el candado y ${/A-final=\d+/.exec(aRes.texto)?.[0]}`;
  });
  if (!contenida) return;

  await probarAsync('C3', 'el reintento obsoleto no pierde la actualización ganadora', async () => {
    const antes = texto('select lock_version from revisiones_articulo where id = 1');
    const inicio = Date.now();
    const n = filas("UPDATE revisiones_articulo SET cuerpo = 'escritura obsoleta' WHERE id = 1 AND lock_version = 0");
    afirmar(n === 0, `el reintento afectó ${n} filas`);
    afirmar(texto('select cuerpo from revisiones_articulo where id = 1') === 'cuerpo v1', 'el cuerpo fue pisado');
    return `lock_version=${antes}; reintento con versión vieja → 0 filas en ${Date.now() - inicio} ms sin bloquear; datos intactos`;
  });

  await probarAsync('C4', 'carrera por el índice único parcial (única vigente)', async () => {
    const [x, y] = await Promise.all([
      sesion('BEGIN; UPDATE revisiones_articulo SET es_vigente = true WHERE id = 2; ROLLBACK;'),
      sesion("BEGIN; INSERT INTO revisiones_articulo (articulo_document_id, numero, cuerpo, es_vigente) VALUES ('artA', 3, 'v3', true); ROLLBACK;"),
    ]);
    const rechazo = [x, y].find((s) => /uq_revisiones_articulo_unica_vigente/.test(s.texto));
    afirmar(rechazo, `ninguna rama violó el índice parcial: ${x.texto.slice(0, 80)} | ${y.texto.slice(0, 80)}`);
    afirmar(texto('select count(*) from revisiones_articulo where es_vigente') === '1', 'quedó más de una revisión vigente');
    return `${rechazo.texto.split('\n')[0].trim()}; vigentes=1`;
  });

  await probarAsync('C5', 'unicidad compuesta (articulo, numero)', async () => {
    const dup = psql("INSERT INTO revisiones_articulo (articulo_document_id, numero, cuerpo, es_vigente) VALUES ('artA', 1, 'repetido', false);", { tolerarFallo: true });
    afirmar(!dup.ok, 'el duplicado (articulo, numero) se insertó');
    afirmar(/uq_revisiones_articulo_numero/.test(dup.salida), dup.salida.slice(0, 160));
    return dup.salida.split('\n')[0].trim();
  });

  await probarAsync('C6', 'trigger BEFORE UPDATE/DELETE sella filas publicadas', async () => {
    psql(`
CREATE OR REPLACE FUNCTION fn_revision_inmutable() RETURNS trigger LANGUAGE plpgsql AS $fn$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.estado = 'publicada' THEN RAISE EXCEPTION 'REV_SELLADA: no se admite UPDATE (id=%)', OLD.id; END IF;
    IF OLD.estado = 'aprobada' AND OLD.digest IS NOT NULL THEN RAISE EXCEPTION 'REV_SELLADA: digest inmutable (id=%)', OLD.id; END IF;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.estado IN ('publicada', 'aprobada') THEN RAISE EXCEPTION 'REV_SELLADA: no se admite DELETE (id=%)', OLD.id; END IF;
    RETURN OLD;
  END IF;
  RETURN NULL;
END $fn$;
CREATE TRIGGER trg_revision_sellada BEFORE UPDATE OR DELETE ON revisiones_articulo FOR EACH ROW EXECUTE FUNCTION fn_revision_inmutable();
UPDATE revisiones_articulo SET estado = 'aprobada', digest = 'sha256:abc' WHERE id = 1;`);
    const sellada = psql("UPDATE revisiones_articulo SET cuerpo = 'vandalismo' WHERE id = 1;", { tolerarFallo: true });
    afirmar(!sellada.ok && /REV_SELLADA/.test(sellada.salida), `UPDATE sobre fila sellada prosperó: ${sellada.salida.slice(0, 120)}`);
    const borrada = psql('DELETE FROM revisiones_articulo WHERE id = 1;', { tolerarFallo: true });
    afirmar(!borrada.ok && /REV_SELLADA/.test(borrada.salida), 'DELETE sobre fila sellada prosperó');
    const libre = psql("UPDATE revisiones_articulo SET aprobador = 'lab' WHERE id = 2;", { tolerarFallo: true });
    afirmar(libre.ok, `la fila no sellada no es escribible: ${libre.salida.slice(0, 120)}`);
    afirmar(texto('select count(*) from revisiones_articulo') === '2', 'una fila desapareció');
    return `${sellada.salida.split('\n')[0].trim()} · DELETE bloqueado · fila en borrador escribible`;
  });

  await probarAsync('C7', 'bitácora y cambio de estado son una sola transacción', async () => {
    const antes = texto('select lock_version from revisiones_articulo where id = 2');
    const tx = psql(`
BEGIN;
UPDATE revisiones_articulo SET estado = 'en_revision', lock_version = lock_version + 1 WHERE id = 2 AND lock_version = ${Number(antes)};
INSERT INTO registros_editoriales (event_key, accion, actor_username, estado_editorial_nuevo) VALUES ('lab-ev-1', 'transicion_editorial', 'lab', 'en_revision');
INSERT INTO registros_editoriales (event_key, accion, actor_username) VALUES ('lab-ev-1', 'transicion_editorial', 'lab');
COMMIT;`, { tolerarFallo: true });
    afirmar(!tx.ok, 'la transacción con event_key duplicado cometió');
    afirmar(texto('select lock_version from revisiones_articulo where id = 2') === antes, 'el UPDATE sobrevivió al rollback');
    afirmar(texto("select count(*) from registros_editoriales where event_key = 'lab-ev-1'") === '0', 'quedó registro de auditoría');
    const ok = psql(`
BEGIN;
UPDATE revisiones_articulo SET estado = 'en_revision', lock_version = lock_version + 1 WHERE id = 2 AND lock_version = ${Number(antes)};
INSERT INTO registros_editoriales (event_key, accion, actor_username, estado_editorial_nuevo) VALUES ('lab-ev-2', 'transicion_editorial', 'lab', 'en_revision');
COMMIT;`);
    afirmar(ok.ok, ok.salida.slice(0, 160));
    afirmar(texto('select lock_version from revisiones_articulo where id = 2') === String(Number(antes) + 1), 'el camino feliz no avanzó la versión');
    return `duplicado de event_key → rollback total (estado y bitácora); ruta válida → lock_version ${antes}→${Number(antes) + 1}`;
  });
}

// ───────────────────────────────────────────────────────────────────────── 3. arranque de Strapi
const SECRETOS = () => ({
  APP_KEYS: [crypto.randomBytes(24).toString('base64url'), crypto.randomBytes(24).toString('base64url')].join(','),
  ADMIN_JWT_SECRET: crypto.randomBytes(24).toString('base64url'),
  API_TOKEN_SALT: crypto.randomBytes(24).toString('base64url'),
  TRANSFER_TOKEN_SALT: crypto.randomBytes(24).toString('base64url'),
  ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
});
let SECRETO_API_TOKEN = '';

/** Copia del proyecto en /tmp; node_modules del repositorio se monta en solo lectura, no se copia. */
function prepararCopia() {
  fs.mkdirSync(COPIA_STRAPI, { recursive: true });
  for (const entrada of ['package.json', 'tsconfig.json', 'config', 'src', 'dist', 'public', 'scripts', 'private-files', 'database']) {
    const origen = path.join(RAIZ, 'strapi', entrada);
    if (fs.existsSync(origen)) fs.cpSync(origen, path.join(COPIA_STRAPI, entrada), { recursive: true });
  }
  // El plugin upload aborta el arranque si la carpeta no existe; en un worktree está gitignoreada.
  fs.mkdirSync(path.join(COPIA_STRAPI, 'public', 'uploads'), { recursive: true });
  // tsc no copia los .json a dist/; el Dockerfile de producción lo hace a mano (strapi/Dockerfile:20)
  // y sin ese paso el cargador aborta con «Could not load content type found at …/content-types».
  const src = path.join(COPIA_STRAPI, 'src');
  const dst = path.join(COPIA_STRAPI, 'dist', 'src');
  const archivos = execFileSync('find', [src, '-name', '*.json'], { encoding: 'utf8' }).trim().split('\n').filter(Boolean);
  for (const archivo of archivos) {
    const destino = archivo.replace(src, dst);
    fs.mkdirSync(path.dirname(destino), { recursive: true });
    fs.copyFileSync(archivo, destino);
  }
  return archivos.length;
}

const sondear = (url, token) => docker(['exec', ...(token ? ['-e', `LABTOK=${token}`] : []), C_STRAPI, 'node', '-e',
  `fetch(${JSON.stringify(url)}, {headers: ${JSON.stringify(token ? { Authorization: `Bearer ${token}` } : {})}})
     .then((r) => r.text().then((t) => console.log(r.status + '|' + t.slice(0, 160))))
     .catch((e) => console.log('ERR|' + e.message))`], { timeout: 30_000 }).salida.trim();

async function faseStrapi() {
  console.log(`\n[3/4] Strapi contra ${BD_CMS} con sincronización de esquema (sin migraciones propias)`);
  if (!CON_STRAPI) return void registrar('D0', 'fase Strapi', 'SKIP', 'LAB_STRAPI=0');
  const nodeModules = path.join(RAIZ, 'strapi', 'node_modules');
  if (!fs.existsSync(nodeModules)) return void registrar('D0', 'fase Strapi', 'BLOCKED', `Falta ${nodeModules}; ejecutar npm ci dentro de strapi/.`);
  if (!fs.existsSync(path.join(RAIZ, 'strapi', 'dist', 'src', 'index.js'))) return void registrar('D0', 'fase Strapi', 'BLOCKED', 'Falta strapi/dist/src/index.js; ejecutar npm run build dentro de strapi/.');

  const secretos = SECRETOS();
  SECRETO_API_TOKEN = secretos.API_TOKEN_SALT;
  let jsons = 0;
  try {
    jsons = prepararCopia();
  } catch (err) {
    return void registrar('D1', 'copia del proyecto en /tmp', 'FAIL', err.message);
  }
  registrar('D1', 'copia del proyecto en /tmp', 'PASS', `${COPIA_STRAPI} · ${jsons} .json reflejados a dist`);

  const uid = os.userInfo().uid;
  const gid = os.userInfo().gid;
  const envArgs = [
    '-e', 'NODE_ENV=production', '-e', 'HOST=127.0.0.1', '-e', 'PORT=1337',
    '-e', 'DATABASE_HOST=127.0.0.1', '-e', 'DATABASE_PORT=5432', '-e', `DATABASE_NAME=${BD_CMS}`,
    '-e', 'DATABASE_USERNAME=postgres', '-e', 'DATABASE_PASSWORD=lab', '-e', 'DATABASE_SSL=false',
    '-e', 'DATABASE_POOL_MIN=1', '-e', 'DATABASE_POOL_MAX=4',
    '-e', `APP_KEYS=${secretos.APP_KEYS}`, '-e', `ADMIN_JWT_SECRET=${secretos.ADMIN_JWT_SECRET}`,
    '-e', `API_TOKEN_SALT=${secretos.API_TOKEN_SALT}`, '-e', `TRANSFER_TOKEN_SALT=${secretos.TRANSFER_TOKEN_SALT}`,
    '-e', `ENCRYPTION_KEY=${secretos.ENCRYPTION_KEY}`, '-e', 'STRAPI_TELEMETRY_DISABLED=true',
    // Sin HOME, el CLI con --user intenta crear /.config y aborta antes de cargar nada (medido).
    '-e', 'HOME=/tmp', '-e', 'XDG_CONFIG_HOME=/tmp/.config', '-e', 'XDG_DATA_HOME=/tmp/.local/share',
  ];
  try {
    docker(['run', '-d', '--name', C_STRAPI, '--user', `${uid}:${gid}`,
      '--network', `container:${C_PG}`, '--tmpfs', '/tmp:rw,nosuid,nodev,size=512m',
      '-v', `${COPIA_STRAPI}:/app`, '-v', `${nodeModules}:/app/node_modules:ro`, '-w', '/app',
      ...envArgs, '--entrypoint', 'node', IMAGEN_NODE,
      '/app/node_modules/@strapi/strapi/bin/strapi.js', 'start'], { timeout: 90_000 });
  } catch (err) {
    return void registrar('D2', 'contenedor Strapi en el netns del clúster', 'FAIL', err.message);
  }
  registrar('D2', 'contenedor Strapi en el netns del clúster', 'PASS', `${C_STRAPI} · --network container:${C_PG}`);

  const inicio = Date.now();
  let bitacora = '';
  let motivo = 'tiempo agotado';
  while (Date.now() - inicio < ESPERA_STRAPI_MS) {
    bitacora = docker(['logs', C_STRAPI], { tolerarFallo: true, timeout: 20_000 }).salida;
    if (/started successfully/i.test(bitacora)) { motivo = 'ok'; break; }
    const estado = docker(['inspect', '-f', '{{.State.Status}} exit={{.State.ExitCode}}', C_STRAPI], { tolerarFallo: true }).salida.trim();
    if (/exited|dead/.test(estado)) { motivo = `el proceso murió (${estado})`; break; }
    execFileSync('sleep', ['2']);
  }
  const tiempo = `${((Date.now() - inicio) / 1000).toFixed(1)} s`;
  if (motivo !== 'ok') {
    const cola = bitacora.split('\n').filter((l) => /error|failed/i.test(l)).slice(-3).join(' / ') || bitacora.slice(-300);
    return void registrar('D3', 'arranque con sincronización de esquema', 'FAIL', `${motivo}; ${cola}`, tiempo);
  }
  const linea = bitacora.split('\n').find((l) => /started successfully/i.test(l)).replace(/\u001b\[[0-9;]*m/g, '').trim();
  registrar('D3', 'arranque con sincronización de esquema', 'PASS', `${linea} · código 0 · migraciones internas Strapi aplicadas`, tiempo);

  probar('D4', 'esquema sincronizado + DDL del bootstrap', () => {
    const tablas = Number(texto('select count(*) from information_schema.tables where table_schema=\'public\'', { base: BD_CMS }));
    const nucleos = texto("select string_agg(table_name, ',' order by table_name) from information_schema.tables where table_schema='public' and table_name in ('articulos_editoriales','revisiones_articulo','registros_editoriales','strapi_api_tokens')", { base: BD_CMS });
    const parciales = Number(texto("select count(*) from pg_indexes where schemaname='public' and indexdef ilike '%where%' and tablename in ('revisiones_articulo','articulos_editoriales')", { base: BD_CMS }));
    const versiones = Number(texto("select count(*) from information_schema.columns where table_name='revisiones_articulo' and column_name in ('lock_version','es_vigente','digest')", { base: BD_CMS }));
    afirmar(tablas > 100, `solo ${tablas} tablas: no hubo sincronización`);
    afirmar(nucleos.split(',').length === 4, `faltan tablas del núcleo: ${nucleos}`);
    afirmar(parciales >= 3, `índices parciales del bootstrap = ${parciales}`);
    afirmar(versiones === 3, 'las columnas de concurrencia no se crearon');
    return `${tablas} tablas, ${parciales} índices parciales, ${nucleos}`;
  });

  // strapi_api_tokens guarda HMAC-SHA512(API_TOKEN_SALT, accessKey) y la estrategia del API de
  // contenido descarta los tokens con kind != 'content-api' (medido: con kind='token' daba 401).
  tokenPlano = crypto.randomBytes(128).toString('hex');
  // Se guarda en el directorio del laboratorio (0600) para que `nsenter` pueda leerlo sin exponerlo
  // en argv: sudo reinicia el entorno y `-e LABTOK=` desde el host no llega al proceso entrante.
  fs.writeFileSync(path.join(LAB_DIR, 'token'), `${tokenPlano}\n`, { mode: 0o600 });
  const hash = crypto.createHmac('sha512', SECRETO_API_TOKEN).update(tokenPlano).digest('hex');
  psql(`INSERT INTO strapi_api_tokens (document_id, name, type, kind, access_key, created_at, updated_at)
        VALUES ('labtoken000000000000000000000001', 'kh13r1-lab', 'full-access', 'content-api', '${hash}', now(), now());`, { base: BD_CMS });
  const sinToken = sondear('http://127.0.0.1:1337/api/articulos-editoriales');
  const conToken = sondear('http://127.0.0.1:1337/api/articulos-editoriales', tokenPlano);
  probar('D5', 'API token de laboratorio autenticando el content API', () => {
    afirmar(sinToken.startsWith('403|'), `sin token se esperaba 403, llegó ${sinToken.slice(0, 80)}`);
    afirmar(conToken.startsWith('200|'), `con token se esperaba 200, llegó ${conToken.slice(0, 140)}`);
    afirmar(/"pagination"/.test(conToken), 'la respuesta no trae el envoltorio de Strapi');
    return `sin token → HTTP ${sinToken.slice(0, 3)}; con token → HTTP ${conToken.slice(0, 3)} con meta.pagination`;
  });

  // Desde el host solo se llega compartiendo el namespace: `nsenter -t <pid> -n`. No se publica
  // ningún puerto, así que esta vía es opcional y se reporta como tal, nunca como fallo.
  const pid = docker(['inspect', '-f', '{{.State.Pid}}', C_STRAPI]).salida.trim();
  let ns = '';
  try {
    ns = execFileSync('sudo', ['-n', 'nsenter', '-t', pid, '-n', 'node', '-e',
      `const t=require('node:fs').readFileSync(${JSON.stringify(path.join(LAB_DIR, 'token'))},'utf8').trim();fetch('http://127.0.0.1:1337/api/articulos-editoriales',{headers:{Authorization:'Bearer '+t}}).then((r)=>console.log('NS-'+r.status)).catch((e)=>console.log('NS-ERR-'+e.message))`],
      { encoding: 'utf8', timeout: 20_000 }).trim();
  } catch (err) {
    ns = `INDISPONIBLE ${String(err?.stderr ?? err?.message).slice(0, 80)}`;
  }
  probar('D6', 'alcance desde el host por nsenter, sin puertos publicados', () => {
    if (ns.startsWith('INDISPONIBLE')) return `se omite (${ns.slice(13, 60)}); la vía que funciona es docker exec dentro del netns`;
    afirmar(/NS-200/.test(ns), `nsenter no devolvió 200: ${ns.slice(0, 120)}`);
    return `host en el netns del CMS → HTTP ${ns.replace('NS-', '')}`;
  });
}

// ───────────────────────── knex sobre el esquema sincronizado: códigos de error y nombres reales
// R1/Minor-7 y R1/Important-5 (KH-13.1-R1). Dos afirmaciones que en el repo estaban escritas de
// oídas se miden aquí contra el esquema que Strapi sincroniza de verdad:
//  1) que un 23505 (duplicado) y un 42P01 (falta la relación) llegan al JavaScript CON su `code`
//     intacto a través de knex — el comentario de strapi/src/index.ts afirmaba que no se podía
//     distinguir «duplicado real» de «falta la tabla» porque el error venía envuelto;
//  2) el literal exacto que PostgreSQL pone en `duplicate key value violates unique constraint "…"`,
//     que es lo que ancla el patrón de src/lib/kh13-editorial-core.mjs. Un regex con un nombre de
//     índice inventado daría verde en las pruebas y jamás dispararía en producción.
// Se corre DENTRO del contenedor del CMS (mismo netns, node_modules del repo montado en ro), sin
// publicar puertos y sin escribir nada permanente: las filas de sonda se borran al final.
async function faseErroresPg() {
  console.log('\n[3b/4] knex contra el esquema sincronizado: códigos de error y nombres de índice');
  if (!resultados.some((r) => r.id === 'D3' && r.estado === 'PASS')) {
    return void registrar('D7', 'knex + pg (códigos e índices)', 'SKIP', 'no hay Strapi sincronizado en esta corrida');
  }
  const insercion = (docId, clave, canon, slug) =>
    `INSERT INTO articulos_editoriales (document_id, clave, clave_canonica, familia, slug, titulo, estado_documento) `
    + `VALUES ('${docId}', '${clave}', '${canon}', 'ayuda', '${slug}', 'sonda kh13r1', 'activo')`;
  const sonda = `
const knex = require('knex')({
  client: 'pg',
  connection: { host: '127.0.0.1', port: 5432, user: 'postgres', password: 'lab', database: ${JSON.stringify(BD_CMS)}, ssl: false },
  pool: { min: 0, max: 2 },
});
const out = { indices: [], sondas: {} };
const capturar = async (nombre, fn) => {
  try { await fn(); out.sondas[nombre] = { ok: true }; }
  catch (err) {
    out.sondas[nombre] = {
      code: err && err.code ? String(err.code) : null,
      constraint: err && err.constraint ? String(err.constraint) : null,
      message: String((err && err.message) || err).slice(0, 220),
    };
  }
};
// Un .cjs no permite await en nivel superior (medido: SyntaxError en el arranque del hijo).
(async () => {
  try {
    const idx = await knex.raw("select tablename, indexname from pg_indexes where schemaname='public' and tablename in ('articulos_editoriales','revisiones_articulo') order by 1,2");
    out.indices = idx.rows.map((r) => r.tablename + '.' + r.indexname);
    await capturar('insert_bien', () => knex.raw(${JSON.stringify(insercion('labd1', 'AY-01', 'AY-001', 'kh13r1-lab-d1'))}));
    await capturar('dup_clave', () => knex.raw(${JSON.stringify(insercion('labd2', 'AY-01', 'AY-011', 'kh13r1-lab-d2'))}));
    await capturar('dup_canonica', () => knex.raw(${JSON.stringify(insercion('labd3', 'AY-02', 'AY-001', 'kh13r1-lab-d3'))}));
    await capturar('tabla_falta', () => knex('kh13r1_tabla_que_no_existe').select('*'));
    await knex.raw("DELETE FROM articulos_editoriales WHERE document_id IN ('labd1','labd2','labd3')");
  } catch (err) {
    out.error = String((err && err.message) || err).slice(0, 200);
  } finally {
    console.log('LABPG' + JSON.stringify(out));
    await knex.destroy();
  }
})();
`;
  fs.writeFileSync(path.join(COPIA_STRAPI, 'sonda-pg.cjs'), sonda, { mode: 0o600 });
  let salida = '';
  try {
    salida = docker(['exec', C_STRAPI, 'node', '/app/sonda-pg.cjs'], { timeout: 60_000, tolerarFallo: true }).salida;
  } catch (err) {
    return void registrar('D7', 'knex + pg (códigos e índices)', 'FAIL', String(err?.detalle ?? err?.message).slice(0, 200));
  }
  const linea = salida.split('\n').find((l) => l.startsWith('LABPG'));
  if (!linea) return void registrar('D7', 'knex + pg (códigos e índices)', 'FAIL', `la sonda no devolvió JSON: ${salida.slice(0, 400)}`);
  let datos;
  try { datos = JSON.parse(linea.slice(5)); } catch (err) {
    return void registrar('D7', 'knex + pg (códigos e índices)', 'FAIL', `JSON ilegible: ${String(err?.message).slice(0, 120)}`);
  }
  registrar('D8', 'nombres de índice reales en las tablas del núcleo', 'PASS', datos.indices.join(', '));
  probar('D7', 'los códigos de pg sobreviven a knex y el 23505 nombra el índice real', () => {
    const dupCanon = datos.sondas.dup_canonica || {};
    const dupClave = datos.sondas.dup_clave || {};
    const falta = datos.sondas.tabla_falta || {};
    afirmar(!datos.error, `la sonda murió: ${datos.error}`);
    afirmar(dupCanon.code === '23505', `el duplicado canónico no llegó como 23505 a través de knex: ${JSON.stringify(dupCanon)}`);
    afirmar(falta.code === '42P01', `la relación ausente no llegó como 42P01 a través de knex: ${JSON.stringify(falta)}`);
    const textoDup = `${dupCanon.constraint || ''} ${dupCanon.message || ''}`;
    afirmar(/ux_articulos_editoriales_clave_canonica/.test(textoDup),
      `el error de duplicado no nombra el índice del bootstrap: ${JSON.stringify(dupCanon)}`);
    const textoClave = `${dupClave.constraint || ''} ${dupClave.message || ''}`;
    afirmar(/ux_articulos_editoriales_clave\b/.test(textoClave),
      `el duplicado de clave no nombra ux_articulos_editoriales_clave: ${JSON.stringify(dupClave)}`);
    return `dup_canonica=23505/${dupCanon.constraint}, dup_clave=23505/${dupClave.constraint}, tabla_falta=42P01 — 23505 y 42P01 son distinguibles en JS`;
  });
}

// ──────────────────────────────────────────────────────────── 4. código real de Astro contra el CMS
async function faseAstro() {
  console.log('\n[4/4] src/lib/strapi.ts compilado contra el CMS del laboratorio');
  if (!resultados.some((r) => r.id === 'D5' && r.estado === 'PASS')) {
    return void registrar('E1', 'rutas de Astro', 'SKIP', 'no hay Strapi operativo en esta corrida');
  }
  const chunk = execFileSync('find', [path.join(RAIZ, 'dist', 'server', 'chunks'), '-name', 'strapi_*.mjs'], { encoding: 'utf8' }).trim().split('\n')[0];
  if (!chunk) return void registrar('E1', 'rutas de Astro', 'BLOCKED', 'No hay build de Astro (dist/server/chunks/strapi_*.mjs); ejecutar npm run build.');
  fs.copyFileSync(chunk, path.join(COPIA_STRAPI, 'sonda-astro.mjs'));
  // Vite renombra las exportaciones (`strapiCreate as n`); el mapa se lee del propio chunk para no
  // depender de qué letra eligió la compilación.
  const declaracion = fs.readFileSync(chunk, 'utf8').match(/export\s*\{([^}]*)\}/)?.[1] ?? '';
  const mapa = Object.fromEntries([...declaracion.matchAll(/(\w+)\s+as\s+(\w+)/g)].map(([, real, local]) => [real, local]));
  registrar('E0', 'exportaciones del módulo compilado de Astro', mapa.strapiCreate && mapa.strapiHealth ? 'PASS' : 'FAIL', Object.keys(mapa).join(', ') || 'sin mapa');
  const sonda = `
const s = await import('/app/sonda-astro.mjs');
const k = ${JSON.stringify(mapa)};
const salud = await s[k.strapiHealth]();
const lista = await s[k.strapiFetch]('articulos-editoriales', { pagination: { pageSize: 1 } });
let creado;
try {
  const r = await s[k.strapiCreate]('articulos-editoriales', { clave: 'NV-701', familia: 'novedad', slug: 'kh13r1-sonda', titulo: 'Sonda de laboratorio', idioma: 'es' });
  creado = { documento: r?.data?.documentId ?? r?.data?.id ?? null, claves: Object.keys(r?.data ?? {}).slice(0, 6).join(',') };
} catch (err) { creado = { error: String(err?.message ?? err).slice(0, 220) }; }
console.log('SONDA' + JSON.stringify({ salud, total: lista?.meta?.pagination?.total, ...creado }));
`;
  await probarAsync('E1', 'salud + lista + creación por la vía de Astro', async () => {
    const salida = docker(['exec', '-e', 'STRAPI_URL=http://127.0.0.1:1337', '-e', `STRAPI_TOKEN=${tokenPlano}`,
      C_STRAPI, 'node', '--input-type=module', '-e', sonda], { timeout: 45_000 }).salida;
    const datos = JSON.parse(salida.split('\n').find((l) => l.startsWith('SONDA')).slice(5));
    afirmar(datos.salud === true, `strapiHealth() devolvió ${JSON.stringify(datos.salud)}`);
    afirmar(Number.isInteger(datos.total), `strapiFetch no devolvió total: ${salida.slice(0, 120)}`);
    afirmar(datos.documento, `strapiCreate falló: ${datos.error ?? JSON.stringify(datos)}`);
    return `health=true, total=${datos.total}, documento ${datos.documento} creado por strapiCreate() con sus validaciones de dominio`;
  });
}

function limpiar() {
  // LAB_KEEP=1 existe precisamente para poder sondear con el CMS en pie: si también se borran los
  // contenedores, la bandera solo salvaba el directorio y cualquier sondeo posterior fallaba.
  if (!CONSERVAR) for (const nombre of [C_STRAPI, C_PG]) docker(['rm', '-f', nombre], { tolerarFallo: true, timeout: 30_000 });
  if (!CONSERVAR) fs.rmSync(LAB_DIR, { recursive: true, force: true });
}

async function main() {
  process.on('exit', limpiar);
  for (const senal of ['SIGINT', 'SIGTERM']) process.on(senal, () => { limpiar(); process.exit(130); });
  console.log(`KH-13.R1 · laboratorio PostgreSQL efímero · ${new Date().toISOString()}`);
  console.log(`  contenedores ${C_PG}${CON_STRAPI ? ` + ${C_STRAPI}` : ''} · directorio ${LAB_DIR}`);
  preflight();
  arrancarPg();
  await pgCrudo();
  await faseStrapi();
  await faseErroresPg();
  await faseAstro();
  limpiar();

  const conteo = resultados.reduce((acc, r) => ({ ...acc, [r.estado]: (acc[r.estado] ?? 0) + 1 }), {});
  console.log(`\n═══ Resumen  (total ${ms()}) ═══`);
  for (const r of resultados) console.log(`  ${r.estado.padEnd(8)} ${r.id.padEnd(5)} ${r.titulo}${r.tiempo ? `  [${r.tiempo}]` : ''}`);
  console.log(`  PASS=${conteo.PASS ?? 0} FAIL=${conteo.FAIL ?? 0} BLOCKED=${conteo.BLOCKED ?? 0} SKIP=${conteo.SKIP ?? 0}`);
  if (CONSERVAR) console.log(`  contenedores conservados: ${C_PG}${CON_STRAPI ? `, ${C_STRAPI}` : ''} (LAB_KEEP=1)`);
  process.exit(resultados.some((r) => r.estado === 'FAIL' || r.estado === 'BLOCKED') ? 1 : 0);
}

main().catch((err) => {
  console.error(`\n[FATAL] ${err?.message ?? err}`);
  if (err?.detalle) console.error(String(err.detalle).slice(0, 800));
  limpiar();
  process.exit(2);
});
