import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';

import {
  ARTICLE_CAPABILITIES,
  ARTICLE_ROLE_CAPABILITIES,
  computeDigestV0,
  hasArticleCapability,
  sanitizeCuerpo,
  sellarRevision,
} from '../src/lib/kh13-editorial-core.mjs';
import { normalizeEditorialRoles } from '../src/lib/kh-governance-core.mjs';
import { canonizarClaveEditorial } from '../src/lib/kh13-editorial-taxonomia.mjs';
import { appRoot, entryPath } from './helpers/e2e-isolated-harness.mjs';

/**
 * KH-13 · suite HTTP de endpoints (spec 11 §12, divergencia R26).
 *
 * Los cores (kh13-editorial-core / kh13-workflow-acl / kh13-proyeccion-publica) ya demuestran
 * el contrato EN MEMORIA. Esta prueba lo demuestra EN RUTA: arranca el Astro compilado
 * (dist/server/entry.mjs) contra un Strapi simulado en proceso y un Redis simulado, de modo
 * que 401/403/404/409/400/422/201, el `Cache-Control: no-store`, el flag de publicación y el
 * rollback de transiciones se verifican sobre el servidor real, no sobre el core invocado
 * a mano. Patrón de harness tomado de tests/kh11-r1-hardening-endpoints.test.mjs.
 */

const C = ARTICLE_CAPABILITIES;

/**
 * Token que el cliente real manda como `Authorization: Bearer <token>` a Strapi
 * (src/lib/strapi.ts:2,26-28). El Strapi simulado lo EXIGE en todo `/api/*` y responde 403 sin él,
 * igual que el Strapi real (evidencia E1): así el aislamiento de la dependencia deja de ser una
 * suposición sobre el entorno del proceso padre y pasa a ser una propiedad verificada en la red.
 */
const STRAPI_TOKEN = 'kh13-endpoints-token';

/**
 * Superficie de ataque del cuerpo (I2). Se inyecta SIEMPRE por la ruta de escritura; nunca como
 * fixture del store. `sanitizeCuerpo` (src/lib/kh13-editorial-core.mjs:35-47) lo deja en
 * `<p>Agua <img src="x"/><a href="#">ver</a><svg></svg></p>` y es idempotente sobre este valor.
 */
const CUERPO_HOSTIL = '<p>Agua <script>alert(1)</script>'
  + '<img src="x" onerror="evil()"/>'
  + '<a href="javascript:alert(2)">ver</a>'
  + '<svg/onload=alert(3)></svg></p>';

const VECTORES_HOSTILES = [
  ['<script>', /<\s*script/i],
  ['onerror=', /onerror/i],
  ['onload=', /onload/i],
  ['javascript:', /javascript:/i],
];

/** mtime más reciente (ms) bajo `dir`; 0 si la ruta no existe o no es legible. */
function newestMtime(dir) {
  let newest = 0;
  const stack = [dir];
  while (stack.length > 0) {
    const current = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(current, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(full);
        continue;
      }
      if (!entry.isFile()) continue;
      try {
        const st = fs.statSync(full);
        if (st.mtimeMs > newest) newest = st.mtimeMs;
      } catch {
        // archivo desaparecido entre readdir y stat: irrelevante para el guard
      }
    }
  }
  return newest;
}

/**
 * Guard de dist fresco. Esta suite es el bearer del cierre §12: si corre contra chunks viejos de
 * `dist/server` puede dar verde sin haber probado el código de `src/pages/api/**` actual. Se
 * compara el mtime más reciente de `dist/server` (incluido `entry.mjs`, que Astro reescribe en
 * cada build) contra el de las fuentes que alimentan esas rutas.
 */
function assertDistFresco() {
  if (!fs.existsSync(entryPath)) return; // lo cubre la puerta de skip del describe
  const buildMs = newestMtime(join(appRoot, 'dist', 'server'));
  const srcMs = Math.max(
    newestMtime(join(appRoot, 'src', 'pages', 'api')),
    newestMtime(join(appRoot, 'src', 'lib')),
  );
  assert.ok(
    srcMs <= buildMs,
    `dist/server está RANCO respecto a src (src ${new Date(srcMs).toISOString()} > `
      + `build ${new Date(buildMs).toISOString()}): ejecuta "npm run build" antes de esta suite; `
      + 'las rutas HTTP que verifica son las compiladas, no src/.',
  );
}

// Espejo del lifecycle real (strapi/src/api/revision-articulo/content-types/.../lifecycles.ts):
// una revisión inmutable solo admite estas claves en el UPDATE.
const CLAVES_MUTABLES_EN_INMUTABLE = ['es_vigente', 'estado', 'lock_version', 'motivo', 'aprobador', 'publicada_at'];

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
    srv.on('error', reject);
  });
}

// Redis TCP mínimo en memoria (igual que kh11-r1): alcanza para GET/SET/DEL de sesiones.
function createMemoryRedis() {
  const kv = new Map();
  const tcp = net.createServer((socket) => {
    let buf = Buffer.alloc(0);
    const send = (str) => socket.write(str);
    const sendBulk = (val) => {
      if (val === null || val === undefined) return send('$-1\r\n');
      const b = Buffer.from(String(val), 'utf8');
      send(`$${b.length}\r\n`);
      socket.write(b);
      send('\r\n');
    };
    const handleCmd = (args) => {
      const cmd = String(args[0] || '').toUpperCase();
      if (cmd === 'PING') return send('+PONG\r\n');
      if (cmd === 'QUIT' || cmd === 'CLIENT' || cmd === 'SELECT' || cmd === 'HELLO') return send('+OK\r\n');
      if (cmd === 'INFO') return sendBulk('# Server\r\nredis_version:7.0.0\r\n');
      if (cmd === 'GET') return sendBulk(kv.has(args[1]) ? kv.get(args[1]) : null);
      if (cmd === 'SET') {
        if (args.slice(3).map((x) => String(x).toUpperCase()).includes('NX') && kv.has(args[1])) return sendBulk(null);
        kv.set(args[1], args[2]);
        return send('+OK\r\n');
      }
      if (cmd === 'DEL') {
        let deleted = 0;
        for (const k of args.slice(1)) if (kv.delete(k)) deleted += 1;
        return send(`:${deleted}\r\n`);
      }
      return send('+OK\r\n');
    };
    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      while (buf.length > 0) {
        const text = buf.toString('utf8');
        if (!text.startsWith('*')) {
          const idx = text.indexOf('\r\n');
          if (idx === -1) return;
          const line = text.slice(0, idx).trim();
          buf = buf.subarray(Buffer.byteLength(text.slice(0, idx + 2), 'utf8'));
          handleCmd(line.split(/\s+/).filter(Boolean));
          continue;
        }
        const firstCr = buf.indexOf('\r\n');
        if (firstCr === -1) return;
        const count = Number(buf.slice(1, firstCr).toString('utf8'));
        let pos = firstCr + 2;
        const args = [];
        let incomplete = false;
        for (let i = 0; i < count; i += 1) {
          if (pos >= buf.length || buf[pos] !== 36) {
            incomplete = true;
            break;
          }
          const lenCr = buf.indexOf('\r\n', pos);
          if (lenCr === -1) {
            incomplete = true;
            break;
          }
          const byteLen = Number(buf.slice(pos + 1, lenCr).toString('utf8'));
          pos = lenCr + 2;
          if (pos + byteLen + 2 > buf.length) {
            incomplete = true;
            break;
          }
          args.push(buf.slice(pos, pos + byteLen).toString('utf8'));
          pos += byteLen + 2;
        }
        if (incomplete) return;
        buf = buf.subarray(pos);
        handleCmd(args);
      }
    });
  });
  return { tcp, kv };
}

function slugify(raw) {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** El lifecycle real resuelve el artículo por relación o por campo denormalizado. */
function revArticuloDocId(rev) {
  if (!rev) return null;
  if (typeof rev.articulo_document_id === 'string' && rev.articulo_document_id.trim()) return rev.articulo_document_id.trim();
  if (typeof rev.articulo === 'string') return rev.articulo;
  return rev.articulo?.documentId || null;
}

function buildSeedStore() {
  const cuerpoVigente = '<p>Un corral de cosecha de agua. Imagen <img src="/img/a.png" alt="a"/>.</p>';
  const cuerpoAprobada = '<p>Aprobada con digest fijo.</p>';
  // VE-03: cada fila semilla que afirma estar sellada lleva su sello v1 REAL (identidad
  // canónica + numero + titulo + resumen + cuerpo + fuentes). Con un literal inventado la
  // verificación en lectura rechazaría la pieza y la suite probaría otra cosa.
  const sello = (clave, numero, titulo, resumen, cuerpo, fuentes = null) => sellarRevision({
    clave, numero, titulo, resumen, cuerpo, fuentes,
  });
  // R1/Minor-2: las filas de artículo viven aparte porque abajo se siembran con su
  // identidad canónica.
  const articulos = [
      { id: 1, documentId: 'art-ay101', clave: 'AY-101', familia: 'ayuda', slug: 'articulo-vigente', titulo: 'Artículo vigente', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 2, documentId: 'art-ay102', clave: 'AY-102', familia: 'ayuda', slug: 'articulo-borrador', titulo: 'Artículo en borrador', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 3, documentId: 'art-ay103', clave: 'AY-103', familia: 'ayuda', slug: 'articulo-no-vigente', titulo: 'Artículo publicado sin vigencia', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 4, documentId: 'art-ay104', clave: 'AY-104', familia: 'ayuda', slug: 'articulo-en-revision', titulo: 'Artículo en revisión', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 5, documentId: 'art-ay105', clave: 'AY-105', familia: 'ayuda', slug: 'articulo-aprobada', titulo: 'Artículo aprobado', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 6, documentId: 'art-ay106', clave: 'AY-106', familia: 'ayuda', slug: 'articulo-a-publicar', titulo: 'Artículo con vigente previa', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 7, documentId: 'art-ay107', clave: 'AY-107', familia: 'ayuda', slug: 'articulo-auditoria-falla', titulo: 'Artículo para rollback de auditoría', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 8, documentId: 'art-ay108', clave: 'AY-108', familia: 'ayuda', slug: 'articulo-promocion-falla', titulo: 'Artículo para rollback de promoción', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
      { id: 9, documentId: 'art-ay109', clave: 'AY-109', familia: 'ayuda', slug: 'articulo-autoaprobacion', titulo: 'Artículo autoría del revisor', idioma: 'es', propietario: 'revisor', estado_documento: 'activo' },
      { id: 10, documentId: 'art-ins001', clave: 'INS-001', familia: 'institucional', slug: 'manifiesto', titulo: 'Manifiesto', idioma: 'es', propietario: 'superadmin', estado_documento: 'activo' },
      // R1/Minor-2: una fila escrita en la grafía de DOS dígitos que usa la Matriz Maestra.
      // Su identidad canónica (AY-042) es la que siembra arriba el map, así que el fallback
      // canónico de las rutas tiene contra qué correr.
      { id: 11, documentId: 'art-ay42', clave: 'AY-42', familia: 'ayuda', slug: 'articulo-amc-dos-digitos', titulo: 'Artículo AMC de dos dígitos', idioma: 'es', propietario: 'autor_productor', estado_documento: 'activo' },
  ];
  return {
    // R1/Minor-2: `clave_canonica` la escribe la MISMA función de producción
    // (src/lib/kh13-editorial-taxonomia.mjs), no un literal de la prueba. Sin esta columna
    // el falso Strapi nunca podía responder al fallback canónico de las rutas
    // (src/pages/api/operacion/editorial/articulos/[clave].ts:12-15) y ese camino
    // no lo ejecutaba ningún test.
    'articulos-editoriales': articulos.map((a) => ({ ...a, clave_canonica: canonizarClaveEditorial(a.clave) })),
    'revisiones-articulo': [
      { id: 101, documentId: 'rev-ay101-1', articulo_document_id: 'art-ay101', numero: 1, titulo: 'Artículo vigente', resumen: 'Resumen público', cuerpo: cuerpoVigente, estado: 'publicada', es_vigente: true, fuentes_json: [{ url: 'https://example.org/f1', titulo: 'Fuente 1' }], digest: sello('AY-101', 1, 'Artículo vigente', 'Resumen público', cuerpoVigente, [{ url: 'https://example.org/f1', titulo: 'Fuente 1' }]), autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-12-01T00:00:00.000Z', motivo: 'Publicación inicial', lock_version: 4 },
      { id: 102, documentId: 'rev-ay102-1', articulo_document_id: 'art-ay102', numero: 1, titulo: 'Artículo en borrador', resumen: null, cuerpo: '<p>Borrador sin publicar.</p>', estado: 'borrador', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 103, documentId: 'rev-ay103-1', articulo_document_id: 'art-ay103', numero: 1, titulo: 'Artículo publicado sin vigencia', resumen: null, cuerpo: '<p>Publicada pero ya no vigente.</p>', estado: 'publicada', es_vigente: false, digest: sello('AY-103', 1, 'Artículo publicado sin vigencia', null, '<p>Publicada pero ya no vigente.</p>'), autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-11-01T00:00:00.000Z', motivo: 'Reemplazada', lock_version: 3 },
      { id: 104, documentId: 'rev-ay104-1', articulo_document_id: 'art-ay104', numero: 1, titulo: 'Artículo en revisión', resumen: null, cuerpo: '<p>Listo para aprobar.</p>', estado: 'en_revision', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 105, documentId: 'rev-ay105-1', articulo_document_id: 'art-ay105', numero: 1, titulo: 'Artículo aprobado', resumen: null, cuerpo: cuerpoAprobada, estado: 'aprobada', es_vigente: false, fuentes_json: [{ url: 'https://example.org/f2', titulo: 'Fuente 2' }, { url: 'https://example.org/f3', titulo: 'Fuente 3' }], digest: sello('AY-105', 1, 'Artículo aprobado', null, cuerpoAprobada, [{ url: 'https://example.org/f2', titulo: 'Fuente 2' }, { url: 'https://example.org/f3', titulo: 'Fuente 3' }]), autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: 'Aprobado con atestados', lock_version: 2 },
      { id: 106, documentId: 'rev-ay106-1', articulo_document_id: 'art-ay106', numero: 1, titulo: 'Artículo con vigente previa (v1)', resumen: null, cuerpo: '<p>Vigente anterior.</p>', estado: 'publicada', es_vigente: true, digest: sello('AY-106', 1, 'Artículo con vigente previa (v1)', null, '<p>Vigente anterior.</p>'), autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-12-01T00:00:00.000Z', motivo: null, lock_version: 5 },
      { id: 107, documentId: 'rev-ay106-2', articulo_document_id: 'art-ay106', numero: 2, titulo: 'Artículo con vigente previa (v2)', resumen: null, cuerpo: '<p>Versión que será promovida.</p>', estado: 'aprobada', es_vigente: false, digest: sello('AY-106', 2, 'Artículo con vigente previa (v2)', null, '<p>Versión que será promovida.</p>'), autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: 'Aprobada', lock_version: 2 },
      { id: 108, documentId: 'rev-ay107-1', articulo_document_id: 'art-ay107', numero: 1, titulo: 'Artículo para rollback de auditoría', resumen: null, cuerpo: '<p>Rollback por auditoría.</p>', estado: 'en_revision', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 109, documentId: 'rev-ay108-1', articulo_document_id: 'art-ay108', numero: 2, titulo: 'Artículo para rollback de promoción', resumen: null, cuerpo: '<p>Rollback por promoción.</p>', estado: 'aprobada', es_vigente: false, digest: sello('AY-108', 2, 'Artículo para rollback de promoción', null, '<p>Rollback por promoción.</p>'), autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: 'Aprobada', lock_version: 2 },
      { id: 110, documentId: 'rev-ay108-0', articulo_document_id: 'art-ay108', numero: 1, titulo: 'Vigente previa de AY-108', resumen: null, cuerpo: '<p>Anterior vigente.</p>', estado: 'publicada', es_vigente: true, digest: sello('AY-108', 1, 'Vigente previa de AY-108', null, '<p>Anterior vigente.</p>'), autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-12-01T00:00:00.000Z', motivo: null, lock_version: 4 },
      { id: 111, documentId: 'rev-ay109-1', articulo_document_id: 'art-ay109', numero: 1, titulo: 'Artículo autoría del revisor', resumen: null, cuerpo: '<p>El propio revisor es el autor.</p>', estado: 'en_revision', es_vigente: false, digest: null, autor: 'revisor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 112, documentId: 'rev-lock-1', articulo_document_id: 'art-ay102', numero: 2, titulo: 'Borrador con lock adelantado', resumen: null, cuerpo: '<p>Lock 3 en base.</p>', estado: 'borrador', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 3 },
      { id: 113, documentId: 'rev-ay102-0', articulo_document_id: 'art-ay102', numero: 0, titulo: 'Semilla fuera de serie para prueba de max+1', resumen: null, cuerpo: '<p>numero 0 no es válido en serie real.</p>', estado: 'archivada', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 1 },
    ],
    'registros-editoriales': [],
  };
}

describe(
  'KH-13 endpoints HTTP reales (dist/server/entry.mjs + Strapi simulado)',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    /** @type {{label:string, port:number, baseUrl:string, proc:any, fd:number, log:string}[]} */
    const servers = [];
    /** Directorio temporal propio para las bitácoras de los dos servidores Astro. */
    let logDir = '';
    let redis;
    let strapiServer;
    /** URL del Strapi simulado, para sondearlo directamente desde la suite (H-00). */
    let strapiBaseUrl = '';
    let store = buildSeedStore();
    let seq = 1000;

    /** Bitácora de llamadas recibidas por el Strapi simulado: prueba del atajo R17. */
    const strapiHits = [];
    /** Llamadas a `/api/*` rechazadas por falta de bearer (deben ser 0 salvo la sonda de H-00). */
    let strapiAuthRejected = 0;
    /** Llamadas a `/api/*` aceptadas con el bearer esperado: prueba de que la app sí autentica. */
    let strapiAuthAccepted = 0;
    /** Inyección de fallos sobre el Strapi simulado (auditoría / promoción / carrera de índice). */
    const faults = {
      auditFailTimes: 0,
      promotionFailTimes: 0,
      // `revisionDuplicateNumeroTimes`: la perdedora de la carrera choca contra el índice UNIQUE
      //   uq_revisiones_articulo_numero (strapi/src/index.ts:72-74) → 500 con la firma de PG.
      // `revisionCreateBoomTimes`: un 500 SIN firma (cualquier otro fallo del POST) → debe seguir
      //   siendo 500; es la guarda de que F1 no degrada otros errores a 409.
      revisionDuplicateNumeroTimes: 0,
      revisionCreateBoomTimes: 0,
      // R1/Minor-3: 500 SIN firma en el POST de artículos. Sirve de contraprueba de que la
      // traducción a 409 no se tragó cualquier error (mismo criterio que revisionCreateBoom).
      articuloCreateBoomTimes: 0,
      // R1/Important-5: 500 CON la firma de PostgreSQL puesta, pero nombrando OTRO índice UNIQUE
      // del mismo INSERT (el `uid` de `slug`). Con el patrón genérico de antes eso daba 409
      // acusando a la identidad canónica; ahora debe quedar en 500.
      articuloDuplicateOtroIndiceTimes: 0,
      // R1/Minor-8: el Strapi en marcha todavía no tiene la columna `clave_canonica` (ventana de
      // despliegue: BFF nuevo contra un CMS sin el bootstrap de VE-01 aplicado). Cualquier `find`
      // que filtre por ella falla; las rutas deben seguir respondiendo 404, no 500.
      filtroCanonicaFallan: false,
    };
    /** Todas las respuestas observadas por la suite, para el invariante no-store. */
    let observedResponses = 0;

    const tokens = {};
    const pass = {};

    function revisionDe(documentId) {
      return store['revisiones-articulo'].find((r) => r.documentId === documentId) || null;
    }
    function articuloDeClave(clave) {
      return store['articulos-editoriales'].find((a) => a.clave === String(clave || '').toUpperCase()) || null;
    }
    function articuloDeRevision(rev) {
      if (!rev) return null;
      const docId = revArticuloDocId(rev);
      return store['articulos-editoriales'].find((a) => a.documentId === docId) || null;
    }
    /**
     * Sello v1 que la RUTA debe producir para una fila del store (VE-03): identidad canónica
     * del artículo + numero + titulo + resumen + cuerpo + fuentes. Se deriva de la fila, nunca
     * se pinea, para que la aserción compruebe el contrato y no un literal de la prueba.
     */
    function selloDeFila(fila) {
      const art = articuloDeRevision(fila);
      return sellarRevision({
        clave: art?.clave ?? null,
        numero: fila?.numero,
        titulo: fila?.titulo ?? null,
        resumen: fila?.resumen ?? null,
        cuerpo: fila?.cuerpo ?? null,
        fuentes: fila?.fuentes_json ?? null,
      });
    }
    function hydrate(col, rec) {
      if (!rec) return rec;
      const out = { ...rec };
      if (col === 'revisiones-articulo') out.articulo = articuloDeRevision(rec);
      return out;
    }

    function looseEq(actual, expected) {
      if (actual === undefined || actual === null) return expected === null || expected === 'null';
      return String(actual) === String(expected);
    }

    function matchFilters(record, col, searchParams) {
      for (const [key, rawValue] of searchParams.entries()) {
        const m = /^filters\[([^\]]+)\](?:\[([^\]]+)\])?(?:\[([^\]]+)\])?$/.exec(key);
        if (!m) continue;
        const segments = [m[1], m[2], m[3]].filter((s) => s !== undefined);
        let expected = rawValue;
        if (segments[segments.length - 1].startsWith('$')) {
          const op = segments.pop();
          if (op === '$ne') {
            if (looseEq(resolveSegments(record, segments), expected)) return false;
            continue;
          }
          if (op === '$in') {
            const list = expected.split(',');
            const actual = resolveSegments(record, segments);
            if (!list.some((x) => looseEq(actual, x))) return false;
            continue;
          }
        }
        if (!looseEq(resolveSegments(record, segments), expected)) return false;
      }
      return true;
    }

    function resolveSegments(record, segments) {
      let cur = record;
      for (const seg of segments) {
        if (cur === undefined || cur === null) return null;
        cur = cur[seg];
      }
      return cur;
    }

    function applySort(list, searchParams) {
      const clauses = [];
      for (const [key, value] of searchParams.entries()) {
        if (key === 'sort' || /^sort\[\d+\]$/.test(key)) clauses.push(value);
      }
      if (clauses.length === 0) return list;
      const sorted = [...list];
      for (const clause of clauses.reverse()) {
        const [field, dirRaw] = String(clause).split(':');
        const dir = String(dirRaw || 'asc').toLowerCase() === 'desc' ? -1 : 1;
        sorted.sort((a, b) => {
          const av = a?.[field];
          const bv = b?.[field];
          if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
          return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
        });
      }
      return sorted;
    }

    function paginationOf(searchParams) {
      const pageSize = Number(searchParams.get('pagination[pageSize]') || 20);
      const page = Number(searchParams.get('pagination[page]') || 1);
      return { pageSize: Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 20, page: Number.isFinite(page) && page > 0 ? page : 1 };
    }

    before(async () => {
      // Fail-fast: contra chunks rancios toda esta suite sería evidencia falsa (§12 bearer).
      assertDistFresco();
      logDir = fs.mkdtempSync(join(os.tmpdir(), 'kh13-endpoints-'));

      redis = createMemoryRedis();
      await new Promise((r) => redis.tcp.listen(0, '127.0.0.1', r));
      const redisPort = redis.tcp.address().port;

      strapiServer = http.createServer(async (req, res) => {
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        const pathname = urlObj.pathname;
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const rawBody = Buffer.concat(chunks).toString('utf8');
        let body = {};
        try {
          body = rawBody ? JSON.parse(rawBody) : {};
        } catch {
          body = {};
        }
        const autorizado = String(req.headers.authorization || '') === `Bearer ${STRAPI_TOKEN}`;
        strapiHits.push({ method: req.method, pathname, search: urlObj.search, autorizado });

        const send = (status, payload) => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        };

        if (pathname === '/_health') return send(200, { status: 'ok' });

        // Aislamiento real de la dependencia (reemplaza el assert sobre el env del PROCESO PADRE):
        // el Strapi de verdad exige token en `/api/*` y responde 403 sin él (evidencia E1); el
        // cliente lo manda (src/lib/strapi.ts:26-28). Si Astro apuntara a otro Strapi, o llegara
        // sin credencial, las rutas darían 500 y esta suite lo vería: nada puede filtrarse a una
        // instancia real porque ninguna petición anónima es atendida.
        if (pathname.startsWith('/api/') && !autorizado) {
          strapiAuthRejected += 1;
          return send(403, { data: null, error: { message: 'Forbidden' } });
        }
        if (pathname.startsWith('/api/')) strapiAuthAccepted += 1;

        // Acción custom del controlador real: promover la única vigente (transacción PostgreSQL).
        if (pathname === '/api/revisiones-articulo/promover-vigente' && req.method === 'POST') {
          if (faults.promotionFailTimes > 0) {
            faults.promotionFailTimes -= 1;
            return send(500, { ok: false, error: 'promoción simulada rechazada' });
          }
          const articuloDocumentId = String(body.articuloDocumentId || '').trim();
          const revisionDocumentId = String(body.revisionDocumentId || '').trim();
          if (!articuloDocumentId || !revisionDocumentId) return send(400, { ok: false, error: 'articuloDocumentId y revisionDocumentId son obligatorios' });
          const filas = store['revisiones-articulo'].filter((r) => revArticuloDocId(r) === articuloDocumentId);
          const target = filas.find((r) => r.documentId === revisionDocumentId);
          if (!target) return send(404, { ok: false, error: 'Revisión no encontrada' });
          if (String(target.estado) !== 'publicada') return send(409, { ok: false, error: 'Solo una revisión publicada puede ser vigente' });
          for (const r of filas) {
            if (r.documentId !== revisionDocumentId && r.es_vigente === true) {
              r.es_vigente = false;
              r.estado = 'archivada';
            }
          }
          target.es_vigente = true;
          return send(200, { ok: true, documentId: revisionDocumentId });
        }

        // T04+T05: Transición atómica con auditoría en la misma transacción.
        if (pathname === '/api/revisiones-articulo/aplicar-transicion' && req.method === 'POST') {
          const documentId = String(body.documentId || '').trim();
          const lockVersion = Number(body.lockVersion);
          const patch = body.patch || {};
          const auditEntry = body.auditEntry || null;

          if (!documentId || !Number.isSafeInteger(lockVersion)) {
            return send(400, { ok: false, error: 'documentId y lockVersion son obligatorios' });
          }

          const list = store['revisiones-articulo'];
          const rev = list.find((r) => r.documentId === documentId);
          if (!rev) return send(404, { ok: false, error: 'Revisión no encontrada' });

          // T04: Verificación de concurrencia
          if (rev.lock_version !== lockVersion) {
            return send(409, { ok: false, code: 'conflicto_concurrencia', error: 'La revisión fue modificada por otro proceso' });
          }

          // T05: Simular fallo de auditoría ANTES de aplicar el patch
          if (auditEntry && faults.auditFailTimes > 0) {
            faults.auditFailTimes -= 1;
            // Transacción se revierte: no aplicar patch ni auditoría
            return send(500, { ok: false, error: 'bitácora simulada indisponible' });
          }

          // Aplicar patch (transacción exitosa)
          Object.assign(rev, patch);
          rev.lock_version = lockVersion + 1;
          rev.updatedAt = new Date().toISOString();

          // T05: Auditoría en la misma transacción
          if (auditEntry) {
            if (!store['registros-editoriales']) store['registros-editoriales'] = [];
            store['registros-editoriales'].push({
              documentId: `audit-${Date.now()}`,
              ...auditEntry,
              createdAt: new Date().toISOString(),
            });
          }

          return send(200, { ok: true, documentId });
        }

        const apiMatch = pathname.match(/^\/api\/([a-z0-9-]+)(?:\/([^/?]+))?$/);
        if (!apiMatch) return send(404, { data: null, error: { message: 'Not found' } });
        const [, col, itemId] = apiMatch;
        if (!store[col]) store[col] = [];
        const list = store[col];

        if (req.method === 'GET' && !itemId) {
          // R1/Minor-8: ventana de despliegue — el CMS aún no tiene la columna y filtrar por ella
          // es un error de esquema, no un conjunto vacío. `strapiFetch` lanza con este cuerpo
          // (src/lib/strapi.ts:74-77); la ruta debe traducirlo en 404, no en 500.
          if (col === 'articulos-editoriales' && faults.filtroCanonicaFallan
            && [...urlObj.searchParams.keys()].some((k) => /^filters\[clave_canonica\]/.test(k))) {
            return send(400, {
              data: null,
              error: { status: 400, name: 'BadRequest', message: 'Unknown filter key (clave_canonica)' },
            });
          }
          const filtered = applySort(list.map((r) => hydrate(col, r)), urlObj.searchParams)
            .filter((r) => matchFilters(r, col, urlObj.searchParams));
          const { pageSize, page } = paginationOf(urlObj.searchParams);
          const start = (page - 1) * pageSize;
          return send(200, {
            data: filtered.slice(start, start + pageSize),
            meta: { pagination: { page, pageSize, total: filtered.length, pageCount: Math.max(1, Math.ceil(filtered.length / pageSize)) } },
          });
        }

        if (req.method === 'GET' && itemId) {
          const found = list.find((r) => r.documentId === itemId);
          return found ? send(200, { data: hydrate(col, found) }) : send(404, { data: null, error: { message: 'Not Found' } });
        }

        if (req.method === 'POST' && !itemId) {
          const data = { ...(body.data || {}) };
          if (col === 'registros-editoriales' && faults.auditFailTimes > 0) {
            faults.auditFailTimes -= 1;
            return send(500, { error: { message: 'bitácora simulada indisponible' } });
          }
          if (col === 'articulos-editoriales') {
            if (faults.articuloCreateBoomTimes > 0) {
              faults.articuloCreateBoomTimes -= 1;
              return send(500, {
                data: null,
                error: { status: 500, name: 'InternalServerError', message: 'Internal Server Error' },
              });
            }
            if (faults.articuloDuplicateOtroIndiceTimes > 0) {
              faults.articuloDuplicateOtroIndiceTimes -= 1;
              return send(500, {
                data: null,
                error: {
                  status: 500,
                  name: 'InternalServerError',
                  message: 'duplicate key value violates unique constraint "articulos_editoriales_slug_unique"',
                },
              });
            }
            const clave = String(data.clave || '').toUpperCase();
            // R1/Minor-2 y R1/Minor-3: el falso reproduce los DOS índices UNIQUE de identidad de
            // strapi/src/index.ts:69-77 (ux_articulos_editoriales_clave y
            // ux_articulos_editoriales_clave_canonica) con la firma textual de PostgreSQL, que
            // es lo que src/lib/strapi.ts:111-113 mete dentro del Error y lo que la ruta sabe
            // traducir. Se responde 500 y no 400 porque así lo midió el laboratorio: Strapi
            // redacta el error de PG en un 500 (ver el comentario de la ruta de revisiones).
            // Sin esto, el choque canónico de `POST /articulos` no lo ejecutaba ninguna prueba.
            // R1/Minor-10 (fidelidad del falso): la canónica se deriva PRIMERO de `clave` con la
            // función de producción y solo si no canoniza se cree en el valor que envió la ruta.
            // El orden anterior (`data.clave_canonica || canonizar…`) perdonaba una ruta que
            // sembrara una identidad canónica mal rellena: el índice real de PostgreSQL
            // (ux_articulos_editoriales_clave_canonica sobre la columna que mantiene el lifecycle
            // de Strapi) habría chocado igual, porque lo que compara es la columna CANONIZADA.
            const canon = String(canonizarClaveEditorial(clave) || data.clave_canonica || '').toUpperCase();
            if (list.some((a) => String(a.clave).toUpperCase() === clave)) {
              return send(500, {
                data: null,
                error: {
                  status: 500,
                  name: 'InternalServerError',
                  message: 'duplicate key value violates unique constraint "ux_articulos_editoriales_clave"',
                },
              });
            }
            if (canon && list.some((a) => String(a.clave_canonica || canonizarClaveEditorial(a.clave)).toUpperCase() === canon)) {
              return send(500, {
                data: null,
                error: {
                  status: 500,
                  name: 'InternalServerError',
                  message: 'duplicate key value violates unique constraint "ux_articulos_editoriales_clave_canonica"',
                },
              });
            }
            if (!data.slug) data.slug = slugify(data.titulo);
          }
          if (col === 'revisiones-articulo') {
            // Carrera perdida (RH-13-08): el POST llega tarde, el INSERT choca contra el índice
            // UNIQUE por (articulo_document_id, numero) y Strapi lo devuelve dentro del 500. Se
            // SIEMBRA el texto tal como lo emite PostgreSQL (`rh-lab-report.md` §5) y no se crea
            // la fila: es exactamente el caso que antes del fix salía como 500 crudo.
            if (faults.revisionDuplicateNumeroTimes > 0) {
              faults.revisionDuplicateNumeroTimes -= 1;
              return send(500, {
                data: null,
                error: {
                  status: 500,
                  name: 'InternalServerError',
                  message: 'duplicate key value violates unique constraint "uq_revisiones_articulo_numero"',
                },
              });
            }
            // 500 genérico SIN firma: cualquier otro fallo del POST. La ruta debe seguir
            // respondiéndolo 500 (F1 no degrada otros errores a 409).
            if (faults.revisionCreateBoomTimes > 0) {
              faults.revisionCreateBoomTimes -= 1;
              return send(500, {
                data: null,
                error: { status: 500, name: 'InternalServerError', message: 'Internal Server Error' },
              });
            }
            if (!String(data.autor || '').trim()) return send(400, { error: { message: 'revision-articulo requiere autor.' } });
            // Espejo de la ruta de escritura: `buildNuevaRevision`/`buildEdicionBorrador` sanean
            // ANTES de persistir (src/lib/kh13-editorial-core.mjs:150 y :172). El falso aplica el
            // MISMO sanitizeCuerpo para que ninguna fila pueda entrar al store con markup hostil:
            // así la aserción del lector (E-13b) prueba una propiedad del sistema y no un fixture
            // que la propia prueba escribió a mano. `sanitizeCuerpo` es idempotente, de modo que
            // aplicarlo dos veces (ruta y store) no cambia el valor.
            if (typeof data.cuerpo === 'string') data.cuerpo = sanitizeCuerpo(data.cuerpo);
            const docId = data.articulo_document_id || (typeof data.articulo === 'string' ? data.articulo : null);
            if (docId) data.articulo_document_id = docId;
            const n = Number(data.numero);
            if (Number.isInteger(n) && list.some((r) => revArticuloDocId(r) === docId && Number(r.numero) === n)) {
              return send(400, { error: { message: `Ya existe la revisión ${n} para el artículo ${docId} (unique (articulo, numero)).` } });
            }
            if (data.es_vigente === true && docId && list.some((r) => revArticuloDocId(r) === docId && r.es_vigente === true)) {
              return send(400, { error: { message: 'Ya existe una revisión vigente para este artículo.' } });
            }
          }
          const rec = { id: ++seq, documentId: `${col.slice(0, 3)}-${seq}`, createdAt: new Date().toISOString(), ...data };
          list.push(rec);
          return send(201, { data: hydrate(col, rec) });
        }

        if (req.method === 'PUT' && itemId) {
          const found = list.find((r) => r.documentId === itemId);
          if (!found) return send(404, { data: null, error: { message: 'Not Found' } });
          const data = { ...(body.data || {}) };
          if (col === 'revisiones-articulo') {
            // Mismo espejo del write path que en POST (buildEdicionBorrador, core:172).
            if (typeof data.cuerpo === 'string') data.cuerpo = sanitizeCuerpo(data.cuerpo);
            const isInmutable = String(found.estado || '').toLowerCase() === 'publicada'
              || (String(found.estado || '').toLowerCase() === 'aprobada' && String(found.digest || '').trim());
            if (isInmutable && Object.keys(data).some((k) => !CLAVES_MUTABLES_EN_INMUTABLE.includes(k))) {
              return send(400, { error: { message: 'Las revisiones publicadas/aprobadas con digest son inmutables.' } });
            }
            const docId = revArticuloDocId(found);
            const esVigente = data.es_vigente !== undefined ? Boolean(data.es_vigente) : Boolean(found.es_vigente);
            if (esVigente && docId && list.some((r) => r !== found && revArticuloDocId(r) === docId && r.es_vigente === true)) {
              return send(400, { error: { message: 'Ya existe una revisión vigente para este artículo.' } });
            }
          }
          Object.assign(found, data);
          return send(200, { data: hydrate(col, found) });
        }

        return send(405, { error: { message: 'method_not_allowed' } });
      });

      await new Promise((r) => strapiServer.listen(0, '127.0.0.1', r));
      const strapiPort = strapiServer.address().port;
      strapiBaseUrl = `http://127.0.0.1:${strapiPort}`;

      // Bootstrap de operadores idéntico al laboratorio de spec §10: usuarios-rol vía
      // OPERADORES_JSON_B64 con hash bcrypt y login real (Set-Cookie formacion_op_session).
      // `sessionRoles` es el editorialRoles que el login deja en la sesión: coincide con
      // `editorialRoles` salvo en las dos sesiones heredadas (I1), donde
      // `normalizeEditorialRoles` (src/lib/kh-governance-core.mjs:236-247) reconstruye los roles
      // desde el ROL BASE porque llegan vacíos. El mismo fallback se vuelve a aplicar en la puerta
      // de ruta (src/lib/editorial-auth.ts:12), por lo que el resultado en ruta es idéntico.
      const roles = [
        { username: 'superadmin', role: 'superadmin', editorialRoles: ['superadmin'] },
        { username: 'autor_productor', role: 'operador', editorialRoles: ['autor_productor'] },
        { username: 'revisor', role: 'revisor', editorialRoles: ['revisor'] },
        { username: 'auditor_lectura', role: 'operador', editorialRoles: ['auditor_lectura'] },
        // ASIMETRÍA DEL FALLBACK LEGACY (I1):
        //   operador sin editorialRoles  → ['autor_productor','facilitador_mediador'] y
        //     autor_productor sí trae create_draft/edit_draft/view_private
        //     (src/lib/kh13-editorial-core.mjs:17) → la ruta FAIL-OPEN (201).
        //   revisor sin editorialRoles   → ['revisor_tecnico','revisor_editorial'], que NO son
        //     claves de ARTICLE_ROLE_CAPABILITIES (:16-20) → ninguna capability de artículo →
        //     la ruta FAIL-CLOSED (403 editorial_role_forbidden).
        // Se fija aquí, a nivel de ruta, porque el core en memoria solo ejercita
        // `hasArticleCapability` con roles explícitos.
        { username: 'operador_legacy', role: 'operador', editorialRoles: [], sessionRoles: ['autor_productor', 'facilitador_mediador'] },
        { username: 'revisor_legacy', role: 'revisor', editorialRoles: [], sessionRoles: ['revisor_tecnico', 'revisor_editorial'] },
      ];
      const operadoresJson = roles.map((r) => {
        const clave = `Kh13_${crypto.randomBytes(6).toString('hex')}!`;
        pass[r.username] = clave;
        return {
          username: r.username,
          role: r.role,
          editorialRoles: r.editorialRoles,
          marcas: ['iwage_granja'],
          programas: [],
          canReviewEvidencias: true,
          passwordHash: bcrypt.hashSync(clave, 6),
        };
      });

      const commonEnv = {
        HOST: '127.0.0.1',
        NODE_ENV: 'production',
        STRAPI_URL: strapiBaseUrl,
        STRAPI_TOKEN,
        REDIS_URL: `redis://127.0.0.1:${redisPort}`,
        ADMIN_USER: 'kh13_admin',
        ADMIN_PASS_HASH: bcrypt.hashSync('Kh13_Admin_Pass!', 6),
        OPERADORES_JSON_B64: Buffer.from(JSON.stringify(operadoresJson), 'utf8').toString('base64'),
      };

      // Dos servidores: el flag se lee en runtime desde process.env, pero se prueba también
      // el default apagado y el encendido sobre rutas reales.
      for (const [label, publicFlag] of [['flag-off', 'false'], ['flag-on', 'true']]) {
        const port = await getFreePort();
        const log = join(logDir, `astro-${label}.log`);
        const fd = fs.openSync(log, 'w');
        const proc = spawn(process.execPath, [entryPath], {
          cwd: process.cwd(),
          env: {
            ...process.env,
            ...commonEnv,
            PORT: String(port),
            APP_URL: `http://127.0.0.1:${port}`,
            KH13_EDITORIAL_PUBLIC_ENABLED: publicFlag,
          },
          stdio: ['ignore', fd, fd],
        });
        const baseUrl = `http://127.0.0.1:${port}`;
        servers.push({ label, port, baseUrl, proc, fd, log });

        // Señal de preparación REAL: /api/health hace strapiHealth() sobre el falso, así que
        // ok:true demuestra que el proceso Astro arrancó Y que ya ve la dependencia simulada.
        let up = false;
        let health = null;
        for (let i = 0; i < 100; i += 1) {
          try {
            const h = await fetch(`${baseUrl}/api/health`);
            if (h.status > 0) {
              health = await h.json().catch(() => null);
              if (health?.ok === true) {
                up = true;
                break;
              }
            }
          } catch {
            // reintento
          }
          await new Promise((r) => setTimeout(r, 150));
        }
        assert.ok(up, `El servidor "${label}" no quedó listo en ${baseUrl} (health=${JSON.stringify(health)}); revisar ${log}`);
      }

      const off = baseFor('flag-off');
      for (const role of roles) {
        const res = await fetch(`${off.baseUrl}/api/operacion/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ user: role.username, pass: pass[role.username] }),
        });
        assert.equal(res.status, 200, `login de ${role.username} debe validar credenciales bcrypt`);
        assert.equal(res.headers.get('cache-control'), 'no-store');
        observedResponses += 1;
        const setCookie = res.headers.get('set-cookie') || '';
        const m = /formacion_op_session=([^;]+)/.exec(setCookie);
        assert.ok(m, `login de ${role.username} debe fijar la cookie formacion_op_session`);
        tokens[role.username] = m[1];
        const payload = JSON.parse(redis.kv.get(`frm:admin_session:${m[1]}`));
        assert.deepEqual(
          payload.editorialRoles,
          role.sessionRoles || role.editorialRoles,
          `sesión de ${role.username} conserva su rol editorial (o el fallback legacy declarado)`,
        );
        assert.equal(payload.role, role.role, `sesión de ${role.username} conserva su rol base`);
      }
    });

    after(async () => {
      // SIGTERM sin esperar el alta no basta: el proceso Astro puede quedarse escuchando y dejar
      // puertos y fd colgados entre corridas. Se espera el `exit` con tope y se fuerza SIGKILL.
      for (const s of servers) {
        const salida = new Promise((resolve) => {
          if (s.proc.exitCode !== null || s.proc.signalCode !== null) {
            resolve('salio');
            return;
          }
          s.proc.once('exit', (_code, signal) => resolve(signal || 'salio'));
        });
        s.proc.kill('SIGTERM');
        let timer;
        const vencio = await Promise.race([salida, new Promise((resolve) => { timer = setTimeout(() => resolve('vencio'), 3000); })]);
        clearTimeout(timer);
        if (vencio === 'vencio') {
          s.proc.kill('SIGKILL');
          await salida;
        }
        fs.closeSync(s.fd);
      }
      if (strapiServer) await new Promise((r) => strapiServer.close(r));
      if (redis?.tcp) await new Promise((r) => redis.tcp.close(r));
      if (logDir) fs.rmSync(logDir, { recursive: true, force: true });
    });

    function baseFor(label) {
      return servers.find((s) => s.label === label);
    }

    /**
     * Toda llamada de la suite pasa por aquí: se verifica `Cache-Control: no-store` y el
     * envelope { ok:false, error:string } en cualquier respuesta negativa (invariante §6).
     */
    async function call(label, path, { method = 'GET', user = null, body, raw = null } = {}) {
      const base = baseFor(label);
      const headers = { 'Content-Type': 'application/json' };
      if (user) headers.Cookie = `formacion_op_session=${tokens[user]}`;
      const init = { method, headers };
      if (raw !== null) init.body = raw;
      else if (body !== undefined) init.body = JSON.stringify(body);
      const res = await fetch(`${base.baseUrl}${path}`, init);
      const text = await res.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { __noJson: text };
      }
      observedResponses += 1;
      assert.equal(
        res.headers.get('cache-control'),
        'no-store',
        `Cache-Control: no-store ausente en ${method} ${path} [${label}] (${res.status})`,
      );
      if (data && data.ok === false) {
        assert.equal(typeof data.error, 'string', `envelope ok:false sin error string en ${method} ${path}`);
        assert.ok(data.error.length > 0, `envelope ok:false con error vacío en ${method} ${path}`);
      }
      return { status: res.status, data, res };
    }

    const OP = {
      listar: () => '/api/operacion/editorial/articulos',
      crear: () => '/api/operacion/editorial/articulos',
      detalle: (clave = 'AY-101') => `/api/operacion/editorial/articulos/${clave}`,
      nuevaRevision: (clave = 'AY-101') => `/api/operacion/editorial/articulos/${clave}/revisiones`,
      editar: (id = 'rev-ay102-1') => `/api/operacion/editorial/revisiones/${id}`,
      transicionar: (id = 'rev-ay104-1') => `/api/operacion/editorial/revisiones/${id}/transicion`,
    };

    // (endpoint, verbo, capability exigida por la puerta de ruta, body mínimo)
    const GATE_TABLE = [
      { id: 'listar', method: 'GET', path: OP.listar(), capability: C.VIEW_PRIVATE },
      { id: 'crear', method: 'POST', path: OP.crear(), capability: C.CREATE_DRAFT, body: { clave: 'AY-500', familia: 'ayuda', titulo: 'Tabla' } },
      { id: 'detalle', method: 'GET', path: OP.detalle(), capability: C.VIEW_PRIVATE },
      { id: 'nueva_revision', method: 'POST', path: OP.nuevaRevision('AY-102'), capability: C.CREATE_DRAFT, body: { titulo: 'Tabla' } },
      { id: 'editar', method: 'PUT', path: OP.editar('rev-ay102-1'), capability: C.EDIT_DRAFT, body: { titulo: 'Tabla', lock_version: 0 } },
      { id: 'transicionar', method: 'POST', path: OP.transicionar('rev-ay102-1'), capability: C.VIEW_PRIVATE, body: { accion: 'SUBMIT_REVISION', lock_version: 0 } },
    ];

    test('H-00 harness: dos servidores Astro reales con flag opuesto y sesiones de rol verificadas', async () => {
      assert.equal(servers.length, 2);
      assert.equal(new Set(servers.map((s) => s.port)).size, 2, 'cada servidor en puerto libre distinto');
      assert.equal(new Set(servers.map((s) => s.baseUrl)).size, 2);
      for (const u of ['superadmin', 'autor_productor', 'revisor', 'auditor_lectura', 'operador_legacy', 'revisor_legacy']) {
        assert.ok(tokens[u], `token de ${u} emitido por el login real`);
      }

      // Aislamiento de la dependencia, MEDIDO EN RED y no sobre el env del proceso padre
      // (el assert anterior sobre `process.env.STRAPI_URL` miraba el env del runner: nunca habría
      // detectado una fuga, porque el hijo recibe STRAPI_URL inyectado por el propio harness).
      // El Strapi simulado solo sirve `/api/*` con el bearer: una petición anónima real se rechaza,
      // de modo que ninguna prueba puede estar hablando con un Strapi auténtico por error.
      assert.equal(strapiAuthRejected, 0, 'ninguna petición del harness debe haber llegado sin credencial válida');
      const anon = await fetch(`${strapiBaseUrl}/api/articulos-editoriales`);
      assert.equal(anon.status, 403, 'el Strapi simulado debe rechazar llamadas sin bearer');
      assert.equal(strapiAuthRejected, 1, 'y debe contabilizarlas');
      const conToken = await fetch(`${strapiBaseUrl}/api/articulos-editoriales`, {
        headers: { Authorization: `Bearer ${STRAPI_TOKEN}` },
      });
      assert.equal(conToken.status, 200, 'con el bearer del harness la misma llamada sí se sirve');
      assert.ok(Array.isArray((await conToken.json()).data), 'la respuesta autenticada trae la colección');

      // Preparación real del camino Astro → Strapi: si el cliente no presentara el token, la ruta
      // operaría contra 403 y este listado no daría 200.
      const viaApp = await call('flag-off', OP.listar(), { user: 'superadmin' });
      assert.equal(viaApp.status, 200, 'la app autenticada llega al Strapi simulado con su token');
      assert.equal(strapiAuthRejected, 1, 'solo la sonda anónima de esta prueba fue rechazada');
      assert.ok(strapiAuthAccepted > 1, 'el tráfico observado por el Strapi simulado fue autenticado');
      assert.ok(
        servers.every((s) => s.log.startsWith(logDir) && fs.existsSync(s.log)),
        'las bitácoras viven en un directorio temporal propio de la corrida',
      );
    });

    test('E-01 401 sin cookie en los 5 endpoints de operación (6 verbos)', async () => {
      for (const e of GATE_TABLE) {
        const r = await call('flag-off', e.path, { method: e.method, body: e.body });
        assert.equal(r.status, 401, `${e.method} ${e.path} sin sesión debe ser 401`);
        assert.equal(r.data.ok, false);
        assert.equal(r.data.error, 'Unauthorized');
        assert.equal(r.data.data, undefined, 'el 401 no debe exponer data');
      }
      // Cookie basura tampoco autentica.
      const bogus = await fetch(`${baseFor('flag-off').baseUrl}${OP.listar()}`, {
        headers: { Cookie: 'formacion_op_session=token-que-no-existe' },
      });
      assert.equal(bogus.status, 401);
      assert.equal(bogus.headers.get('cache-control'), 'no-store');
      observedResponses += 1;
    });

    test('E-02 403 denegación por defecto según la matriz real de capabilities', async () => {
      // (a) rol del catálogo sin ninguna capability de artículo: 403 en los 6 verbos.
      for (const user of ['auditor_lectura']) {
        for (const cap of Object.values(C)) {
          assert.equal(hasArticleCapability([user], cap), false, `${user} no debe tener ${cap} según la matriz`);
        }
        for (const e of GATE_TABLE) {
          const r = await call('flag-off', e.path, { method: e.method, user, body: e.body });
          assert.equal(r.status, 403, `${user} en ${e.method} ${e.path} debe ser 403`);
          assert.equal(r.data.ok, false);
          assert.equal(r.data.code, 'editorial_role_forbidden');
        }
      }

      // (b) para cada verbo, todo rol de la matriz que NO tenga la capability → 403.
      // `pairsTested` es el suelo de cobertura del bucle derivado de la matriz: sin él, un cambio
      // en ARTICLE_ROLE_CAPABILITIES o en los tokens reduciría la matriz a cero silenciosamente y
      // la suite seguiría verde.
      let pairsTested = 0;
      for (const e of GATE_TABLE) {
        for (const [rol, caps] of Object.entries(ARTICLE_ROLE_CAPABILITIES)) {
          if (!tokens[rol]) continue;
          if (caps.includes(e.capability)) continue;
          pairsTested += 1;
          const r = await call('flag-off', e.path, { method: e.method, user: rol, body: e.body });
          assert.equal(r.status, 403, `${rol} sin ${e.capability} en ${e.id} debe ser 403`);
          assert.equal(r.data.code, 'editorial_role_forbidden');
        }
      }
      assert.ok(pairsTested >= 3, `la matriz debe aportar ≥3 pares (rol,verbo) denegados; hubo ${pairsTested}`);
    });

    test('E-02b fallback legacy: operador sin editorialRoles hereda create (201) y revisor sin editorialRoles no (403)', async () => {
      // FIX R28-1 — la rama legacy de `normalizeEditorialRoles`
      // (src/lib/kh-governance-core.mjs:236-247) no se probaba. Con `editorialRoles` VACÍO la
      // función reconstruye roles desde el ROL BASE de la sesión, y ahí hay una asimetría REAL:
      //
      //   role='operador' → ['autor_productor','facilitador_mediador']  (:243-246)
      //      → autor_productor sí trae create_draft/edit_draft/view_private
      //        (src/lib/kh13-editorial-core.mjs:17) → la ruta FAIL-OPEN: puede crear.
      //   role='revisor'  → ['revisor_tecnico','revisor_editorial']     (:240-242)
      //      → ninguna de esas dos etiquetas es clave de ARTICLE_ROLE_CAPABILITIES (:16-20), así
      //        que hasArticleCapability devuelve false → la ruta FAIL-CLOSED: 403.
      //
      // El fallback corre dos veces en el ciclo de vida y de forma idéntica: en el arranque de
      // sesión (src/lib/auth.ts:68-72, al leer OPERADORES_JSON_B64) y en la puerta de cada ruta
      // (src/lib/editorial-auth.ts:12). Por eso se fijan AQUÍ los resultados a nivel de ruta.
      assert.deepEqual(
        normalizeEditorialRoles({ role: 'operador', editorialRoles: [] }),
        ['autor_productor', 'facilitador_mediador'],
        'el operador legacy hereda autor_productor (lado FAIL-OPEN)',
      );
      assert.deepEqual(
        normalizeEditorialRoles({ role: 'revisor', editorialRoles: [] }),
        ['revisor_tecnico', 'revisor_editorial'],
        'el revisor legacy NO herda ninguno de los roles con capability de artículo (FAIL-CLOSED)',
      );

      // (1) operador sin roles editoriales: la puerta de ruta SÍ le pasa create_draft.
      const crearLegacy = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'operador_legacy', body: { clave: 'AY-900', familia: 'ayuda', titulo: 'Artículo legacy operador' },
      });
      assert.equal(crearLegacy.status, 201, 'operador con editorialRoles=[] crea por el fallback heredado');
      assert.equal(crearLegacy.data.ok, true);
      assert.equal(crearLegacy.data.data.propietario, 'operador_legacy');
      assert.ok(articuloDeClave('AY-900'), 'la fila quedó escrita en el store');

      // (2) revisor sin roles editoriales: 403 en la puerta, antes de mirar el body.
      const crearRevisorLegacy = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'revisor_legacy', body: { clave: 'AY-901', familia: 'ayuda', titulo: 'No debe crearse' },
      });
      assert.equal(crearRevisorLegacy.status, 403, 'revisor con editorialRoles=[] NO obtiene capabilities por el fallback');
      assert.equal(crearRevisorLegacy.data.code, 'editorial_role_forbidden');
      assert.equal(articuloDeClave('AY-901'), null, 'y no deja nada escrito');

      // (3) Las dos sesiones llegaron al servidor con `editorialRoles` reconstruidos, no vacíos.
      assert.ok(
        tokens.operador_legacy && tokens.revisor_legacy,
        'ambas sesiones legacy existen; lo probado arriba es el resultado EN RUTA, no en el core',
      );
    });

    test('E-03 403 capability_denegada en la transición (ACL del workflow, no de la puerta)', async () => {
      // autor_productor pasa la puerta view_private pero no puede aprobar ni publicar.
      const approve = await call('flag-off', OP.transicionar('rev-ay104-1'), {
        method: 'POST',
        user: 'autor_productor',
        body: { accion: 'APPROVE', motivo: 'me apruebo a mí mismo', lock_version: 0 },
      });
      assert.equal(approve.status, 403);
      assert.equal(approve.data.code, 'capability_denegada');

      const publish = await call('flag-on', OP.transicionar('rev-ay105-1'), {
        method: 'POST',
        user: 'autor_productor',
        body: { accion: 'PUBLISH', motivo: 'publico sin ser revisor', lock_version: 2 },
      });
      assert.equal(publish.status, 403);
      assert.equal(publish.data.code, 'capability_denegada');

      // revisor no puede crear artículos ni revisiones ni editar borradores.
      const crear = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'revisor', body: { clave: 'AY-501', familia: 'ayuda', titulo: 'No puede' },
      });
      assert.equal(crear.status, 403);
      assert.equal(crear.data.code, 'editorial_role_forbidden');

      // Y el state de las revisiones involucradas no cambió.
      assert.equal(revisionDe('rev-ay104-1').estado, 'en_revision');
      assert.equal(revisionDe('rev-ay105-1').estado, 'aprobada');
    });

    test('E-04 403 anti-autoaprobación a nivel de ruta (autor == actor)', async () => {
      const r = await call('flag-on', OP.transicionar('rev-ay109-1'), {
        method: 'POST',
        user: 'revisor',
        body: { accion: 'APPROVE', motivo: 'me autoapruebo', lock_version: 0 },
      });
      assert.equal(r.status, 403);
      assert.equal(r.data.code, 'autoaprobacion_prohibida');
      assert.equal(revisionDe('rev-ay109-1').estado, 'en_revision', 'la autoaprobación no muta nada');
      assert.ok(
        !store['registros-editoriales'].some((r) => r.recurso_slug === 'AY-109'),
        'una transición rechazada no deja bitácora',
      );
    });

    test('E-05 404 en recursos inexistentes (detalle, edición, transición, revisión, lector)', async () => {
      const detalle = await call('flag-off', OP.detalle('AY-999'), { user: 'superadmin' });
      assert.equal(detalle.status, 404);
      assert.equal(detalle.data.error, 'Artículo no encontrado');

      const detalleFormatoRaro = await call('flag-off', OP.detalle('no-existe'), { user: 'superadmin' });
      assert.equal(detalleFormatoRaro.status, 404, 'una clave sin formato simplemente no existe');

      const editar = await call('flag-off', OP.editar('rev-fantasma'), {
        method: 'PUT', user: 'autor_productor', body: { titulo: 'x', lock_version: 0 },
      });
      assert.equal(editar.status, 404, 'el 404 de Strapi debe salir como 404 del envelope, no 500');
      assert.equal(editar.data.error, 'Revisión no encontrada');

      const transicionar = await call('flag-off', OP.transicionar('rev-fantasma'), {
        method: 'POST', user: 'superadmin', body: { accion: 'SUBMIT_REVISION', lock_version: 0 },
      });
      assert.equal(transicionar.status, 404);
      assert.equal(transicionar.data.error, 'Revisión no encontrada');

      const nuevaRev = await call('flag-off', OP.nuevaRevision('AY-999'), {
        method: 'POST', user: 'autor_productor', body: { titulo: 'x' },
      });
      assert.equal(nuevaRev.status, 404);

      const lector = await call('flag-on', '/api/public/articulos/ayuda/no-existe', {});
      assert.equal(lector.status, 404);
      assert.equal(lector.data.code, undefined, 'el lector público no revela el motivo del 404');
      assert.equal(lector.data.error, 'no_encontrado');
    });

    test('E-06 409 transición inválida y conflicto de concurrencia optimista', async () => {
      const invalida = await call('flag-off', OP.transicionar('rev-ay102-1'), {
        method: 'POST', user: 'superadmin', body: { accion: 'APPROVE', motivo: 'desde borrador', lock_version: 0 },
      });
      assert.equal(invalida.status, 409);
      assert.equal(invalida.data.code, 'transicion_invalida');
      assert.equal(revisionDe('rev-ay102-1').estado, 'borrador');

      const publicarBorrador = await call('flag-on', OP.transicionar('rev-ay102-1'), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'al vacío', lock_version: 0 },
      });
      assert.equal(publicarBorrador.status, 409);
      assert.equal(publicarBorrador.data.code, 'transicion_invalida');

      // lock_version rancio: la base tiene 3, el cliente manda 1.
      const stale = await call('flag-off', OP.transicionar('rev-lock-1'), {
        method: 'POST', user: 'autor_productor', body: { accion: 'SUBMIT_REVISION', lock_version: 1 },
      });
      assert.equal(stale.status, 409);
      assert.equal(stale.data.code, 'conflicto_concurrencia');
      assert.equal(revisionDe('rev-lock-1').estado, 'borrador');
      assert.equal(revisionDe('rev-lock-1').lock_version, 3, 'un 409 no escribe');
    });

    test('E-07 409 en PUT: revisión inmutable, estado no editable y lock_version rancio', async () => {
      const publicada = await call('flag-off', OP.editar('rev-ay101-1'), {
        method: 'PUT', user: 'autor_productor', body: { titulo: 'hack', lock_version: 4 },
      });
      assert.equal(publicada.status, 409);
      assert.equal(publicada.data.code, 'revision_inmutable');

      const enRevision = await call('flag-off', OP.editar('rev-ay104-1'), {
        method: 'PUT', user: 'autor_productor', body: { titulo: 'x', lock_version: 0 },
      });
      assert.equal(enRevision.status, 409);
      assert.equal(enRevision.data.code, 'solo_borrador_editable');

      const stale = await call('flag-off', OP.editar('rev-lock-1'), {
        method: 'PUT', user: 'autor_productor', body: { titulo: 'x', lock_version: 0 },
      });
      assert.equal(stale.status, 409);
      assert.equal(stale.data.code, 'conflicto_concurrencia');

      // PUT sin lock_version: Number(undefined) es NaN → falla cerrado como conflicto.
      // CROSS-REF R27: el ruling deja DIFERIDO cambiar esto a `400 lock_version ausente` (hoy es
      // 409 conflicto_concurrencia por NaN en checkConcurrency,
      // src/lib/kh13-editorial-core.mjs:73-79). Cuando la ola que aplique ese diferido llegue,
      // ESTA aserción es la que debe actualizarse a 400 — no dejar que siga verde por inercia.
      const sinLock = await call('flag-off', OP.editar('rev-lock-1'), {
        method: 'PUT', user: 'autor_productor', body: { titulo: 'x' },
      });
      assert.equal(sinLock.status, 409);
      assert.equal(sinLock.data.code, 'conflicto_concurrencia');

      assert.equal(revisionDe('rev-ay101-1').titulo, 'Artículo vigente', 'la publicada conserva su título');
    });

    test('E-08 400 JSON inválido y campos obligatorios', async () => {
      const casos = [
        { path: OP.crear(), method: 'POST', user: 'autor_productor' },
        { path: OP.nuevaRevision('AY-102'), method: 'POST', user: 'autor_productor' },
        { path: OP.editar('rev-ay102-1'), method: 'PUT', user: 'autor_productor' },
        { path: OP.transicionar('rev-ay104-1'), method: 'POST', user: 'superadmin' },
      ];
      for (const c of casos) {
        const r = await call('flag-off', c.path, { method: c.method, user: c.user, raw: '{ esto no es json' });
        assert.equal(r.status, 400, `${c.method} ${c.path} con JSON roto debe ser 400`);
        assert.equal(r.data.error, 'JSON inválido');
      }

      // La puerta de auth/capability corre ANTES de parsear: 403 manda sobre 400.
      const forbiddenFirst = await call('flag-off', OP.crear(), { method: 'POST', user: 'auditor_lectura', raw: '{ roto' });
      assert.equal(forbiddenFirst.status, 403);

      const sinClave = await call('flag-off', OP.crear(), { method: 'POST', user: 'autor_productor', body: { familia: 'ayuda', titulo: 'Sin clave' } });
      assert.equal(sinClave.status, 400);
      assert.match(sinClave.data.error, /clave inválida/);

      const claveCorta = await call('flag-off', OP.crear(), { method: 'POST', user: 'autor_productor', body: { clave: 'AY-1', familia: 'ayuda', titulo: 'Formato' } });
      assert.equal(claveCorta.status, 400);

      const familiaContradictoria = await call('flag-off', OP.crear(), { method: 'POST', user: 'autor_productor', body: { clave: 'AY-502', familia: 'glosario', titulo: 'Prefijo no coincide' } });
      assert.equal(familiaContradictoria.status, 400);
      assert.match(familiaContradictoria.data.error, /no corresponde a la familia/);

      const prefijoDesconocido = await call('flag-off', OP.crear(), { method: 'POST', user: 'autor_productor', body: { clave: 'ZZ-502', titulo: 'Prefijo inventado' } });
      assert.equal(prefijoDesconocido.status, 400);

      assert.equal(articuloDeClave('AY-502'), null, 'un 400 no crea nada en Strapi');
    });

    test('E-09 422 motivo requerido en transiciones que lo exigen', async () => {
      const r = await call('flag-off', OP.transicionar('rev-ay104-1'), {
        method: 'POST', user: 'superadmin', body: { accion: 'APPROVE', lock_version: 0 },
      });
      assert.equal(r.status, 422);
      assert.equal(r.data.code, 'motivo_requerido');
      assert.equal(revisionDe('rev-ay104-1').estado, 'en_revision');
    });

    test('E-10 happy path mínimo: POST crear (201) y GET detalle (200) con envelope data', async () => {
      const crear = await call('flag-off', OP.crear(), {
        method: 'POST',
        user: 'autor_productor',
        body: { clave: 'ay-201', familia: 'AYUDA', titulo: '  Cómo mantener el biocorral  ', audiencia: 'Familias, Productores' },
      });
      assert.equal(crear.status, 201);
      assert.equal(crear.data.ok, true);
      assert.equal(Object.prototype.hasOwnProperty.call(crear.data, 'error'), false, 'ok:true no trae error');
      assert.equal(crear.data.data.clave, 'AY-201', 'la clave se normaliza a mayúsculas');
      assert.equal(crear.data.data.familia, 'ayuda', 'la familia se deriva del prefijo');
      assert.equal(crear.data.data.propietario, 'autor_productor', 'el propietario sale de la sesión, no del body');
      assert.equal(crear.data.data.estado_documento, 'activo');

      const detalle = await call('flag-off', OP.detalle('ay-201'), { user: 'autor_productor' });
      assert.equal(detalle.status, 200);
      assert.equal(detalle.data.ok, true);
      assert.equal(detalle.data.data.clave, 'AY-201');
      assert.deepEqual(detalle.data.data.revisiones, [], 'artículo nuevo sin revisiones');

      const listar = await call('flag-off', '/api/operacion/editorial/articulos?familia=ayuda', { user: 'superadmin' });
      assert.equal(listar.status, 200);
      assert.equal(listar.data.ok, true);
      assert.ok(Array.isArray(listar.data.data));
      assert.ok(listar.data.data.some((a) => a.clave === 'AY-201'));
      assert.ok(listar.data.data.every((a) => a.familia === 'ayuda'), 'el filtro por familia se aplica de verdad');
    });

    test('E-11 happy path cadena corta: nueva revisión numerada, edición y SUBMIT con bitácora append-only', async () => {
      const crearRev = await call('flag-off', OP.nuevaRevision('AY-102'), {
        method: 'POST',
        user: 'autor_productor',
        body: {
          titulo: 'Revisión saneada',
          resumen: 'Resumen',
          cuerpo: '<p>Hola <script>alert(1)</script> mundo</p><img src="x" onerror="evil()"/><a href="javascript:alert(1)">ir</a>',
          motivo: 'corrección menor',
        },
      });
      assert.equal(crearRev.status, 201);
      assert.equal(crearRev.data.ok, true);
      const nueva = crearRev.data.data;
      assert.equal(nueva.estado, 'borrador');
      assert.equal(nueva.es_vigente, false);
      assert.equal(nueva.lock_version, 0);
      assert.equal(nueva.autor, 'autor_productor');
      assert.equal(nueva.numero, 3, 'la secuencia es max(numero)+1 por artículo, no conteo');
      assert.ok(!/script/i.test(nueva.cuerpo), 'el cuerpo persistido no conserva <script>');
      assert.ok(!/onerror/i.test(nueva.cuerpo), 'el cuerpo persistido no conserva manejadores on*');
      assert.ok(!/javascript:/i.test(nueva.cuerpo), 'el cuerpo persistido no conserva URLs javascript:');
      assert.ok(revisionDe(nueva.documentId), 'la revisión quedó en el Strapi simulado');

      const editar = await call('flag-off', OP.editar(nueva.documentId), {
        method: 'PUT', user: 'autor_productor', body: { titulo: 'Revisión corregida', lock_version: 0 },
      });
      assert.equal(editar.status, 200);
      assert.equal(editar.data.ok, true);
      assert.equal(editar.data.data.lock_version, 1);
      assert.equal(editar.data.data.titulo, 'Revisión corregida');

      const submit = await call('flag-off', OP.transicionar(nueva.documentId), {
        method: 'POST', user: 'autor_productor', body: { accion: 'SUBMIT_REVISION', lock_version: 1 },
      });
      assert.equal(submit.status, 200);
      assert.equal(submit.data.data.estado, 'en_revision');
      assert.equal(submit.data.data.lock_version, 2);

      const aprobada = await call('flag-off', OP.transicionar(nueva.documentId), {
        method: 'POST', user: 'revisor', body: { accion: 'APPROVE', motivo: 'ateses técnico y editorial OK', lock_version: 2 },
      });
      assert.equal(aprobada.status, 200);
      assert.equal(aprobada.data.data.estado, 'aprobada');
      assert.equal(aprobada.data.data.digest, selloDeFila(revisionDe(nueva.documentId)), 'APPROVE sella la revisión entera en kh13.digest.v1 (VE-03)');
      assert.match(aprobada.data.data.digest, /^kh13\.digest\.v1:[0-9a-f]{64}$/, 'el valor publicado es auto-descriptivo');

      const acciones = store['registros-editoriales'].map((r) => r.accion);
      assert.ok(acciones.includes('creacion_revision'), 'la creación de revisión se auditora');
      assert.ok(acciones.includes('transicion_articulo'), 'la transición sin acción nombrada se auditora');
      assert.ok(acciones.includes('aprobacion_articulo'), 'la aprobación usa su acción de auditoría');
      const audit = store['registros-editoriales'].find((r) => r.accion === 'aprobacion_articulo');
      assert.equal(audit.recurso_slug, 'AY-102', 'la bitácora referencia la clave editorial, no el documentId');
      assert.equal(audit.actor_username, 'revisor');
      assert.equal(audit.estado_editorial_anterior, 'en_revision');
      assert.equal(audit.estado_editorial_nuevo, 'aprobada');
    });

    test('E-12 flag apagado (default): el lector 404 NUNCA consulta Strapi y PUBLISH se rechaza', async () => {
      // El dato existe y ES publicada+vigente: solo el flag puede estar produciendo el 404.
      const seed = store['revisiones-articulo'].find((r) => r.documentId === 'rev-ay101-1');
      assert.equal(seed.estado, 'publicada');
      assert.equal(seed.es_vigente, true);

      const before12 = strapiHits.length;
      const lector = await call('flag-off', '/api/public/articulos/ayuda/articulo-vigente', {});
      assert.equal(lector.status, 404);
      assert.equal(lector.data.ok, false);
      assert.equal(lector.data.error, 'no_encontrado');
      assert.equal(strapiHits.length, before12, 'con el flag apagado la ruta pública no debe tocar Strapi (atajo R17)');

      // Y el flag manda aunque la fila esté lista para publicar.
      const publish = await call('flag-off', OP.transicionar('rev-ay105-1'), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'intentar publicar', lock_version: 2 },
      });
      assert.equal(publish.status, 403);
      assert.equal(publish.data.code, 'publicacion_deshabilitada');
      assert.equal(revisionDe('rev-ay105-1').estado, 'aprobada', 'sin flag no se publica ni a medias');

      // Slug inválido: 404 antes de tocar Strapi también.
      const before12b = strapiHits.length;
      const slugRaro = await call('flag-on', '/api/public/articulos/ayuda/Bad_Slug', {});
      assert.equal(slugRaro.status, 404);
      assert.equal(strapiHits.length, before12b, 'un slug inválido se resuelve sin consultar Strapi');
    });

    test('E-13 flag encendido: lector sirve publicada+vigente con la proyección mínima', async () => {
      const r = await call('flag-on', '/api/public/articulos/ayuda/articulo-vigente', {});
      assert.equal(r.status, 200);
      assert.equal(r.data.ok, true);
      const d = r.data.data;
      assert.equal(d.clave, 'AY-101');
      assert.equal(d.familia, 'ayuda');
      assert.equal(d.slug, 'articulo-vigente');
      assert.equal(d.numero, 1);
      assert.equal(d.digest, selloDeFila(revisionDe('rev-ay101-1')), 'el lector sirve el sello íntegro de la fila');
      // T09 (KH-13.1-R1): URL canónica según ADR-011 §169-172
      assert.equal(d.canonical, '/ayuda/articulo-vigente');
      // Solo una comprobación de forma sobre un cuerpo SEMILLA benigno: la prueba real de que el
      // markup hostil no llega al público está en E-13b, donde el cuerpo entra por la escritura.
      assert.ok(!/<script|onerror|javascript:/i.test(d.cuerpo), 'el lector no reinyecta HTML peligroso');
      assert.deepEqual(
        Object.keys(d).sort(),
        ['audiencia', 'canonical', 'categoria', 'contexto_json', 'cuerpo', 'digest', 'familia', 'clave', 'numero', 'publicada_at', 'resumen', 'slug', 'titulo'].sort(),
        'la proyección pública expone los campos mínimos más metadatos KH-13.2',
      );
      for (const privado of ['estado', 'es_vigente', 'autor', 'aprobador', 'fuentes_json', 'propietario', 'documentId', 'lock_version']) {
        assert.equal(d[privado], undefined, `el lector no debe filtrar ${privado}`);
      }
    });

    test('E-13 flag encendido: la canonical publicada se ancla al origen declarado, no al Host', async () => {
      // Defecto 11 — con output: 'server' el HTML se arma en la petición, y si el origen sale de
      // Astro.url.origin un proxy que no preserva el Host publica la dirección interna del servicio
      // como canónica. Se pide con un Host ajeno y se exige el origen declarado (APP_URL).
      const base = baseFor('flag-on');
      const pagina = await new Promise((resolve, reject) => {
        const req = http.request(
          { host: '127.0.0.1', port: base.port, path: '/ayuda', method: 'GET', headers: { Host: 'huesped-externo.example:9999' } },
          (res) => {
            let texto = '';
            res.on('data', (c) => { texto += c; });
            res.on('end', () => resolve({ status: res.statusCode, texto }));
          },
        );
        req.on('error', reject);
        req.end();
      });
      observedResponses += 1;
      assert.equal(pagina.status, 200);
      const can = /<link rel="canonical" href="([^"]+)"/.exec(pagina.texto);
      assert.ok(can, 'la página servida no declara canonical');
      assert.equal(can[1], `${base.baseUrl}/ayuda`, 'la canonical debe salir del origen declarado, no del Host');
      const og = /<meta property="og:url" content="([^"]+)"/.exec(pagina.texto);
      assert.equal(og?.[1], `${base.baseUrl}/ayuda`, 'og:url debe compartir el origen de la canonical');
    });

    test('E-13b el lector sirve neutralizado lo que la RUTA DE ESCRITURA saneó (el lector no sanea en lectura)', async () => {
      // FIX R28-2 — el assert de saneamiento en E-13 era VACUO: corría sobre el cuerpo benigno de
      // la semilla. La realidad del código es otra:
      //   * LECTURA: src/pages/api/public/articulos/[familia]/[slug].ts:35 devuelve
      //     `cuerpo: revision.cuerpo` VERBATIM, sin llamar a sanitizeCuerpo.
      //   * ESCRITURA: el saneado ocurre al persistir, en buildNuevaRevision (:150) y
      //     buildEdicionBorrador (:172) de src/lib/kh13-editorial-core.mjs, invocados por
      //     src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts:26 y
      //     src/pages/api/operacion/editorial/revisiones/[id].ts:24.
      // Por eso el cuerpo hostil se inyecta AQUÍ por la ruta (nunca como fixture del store) y el
      // falso replica sanitizeCuerpo en POST/PUT, de modo que "neutralizado en lo servido" sea
      // una propiedad observada y no algo que esta prueba eligió sembrar.
      assert.ok(
        /<script|onerror|javascript:|onload/i.test(CUERPO_HOSTIL),
        'el insumo debe ser hostil de verdad; sin esto la aserción final sería vacía otra vez',
      );

      const crear = await call('flag-on', OP.crear(), {
        method: 'POST',
        user: 'autor_productor',
        body: { clave: 'AY-206', familia: 'ayuda', titulo: 'Cuerpo hostil por escritura', slug: 'cuerpo-hostil' },
      });
      assert.equal(crear.status, 201);

      const rev = await call('flag-on', OP.nuevaRevision('AY-206'), {
        method: 'POST', user: 'autor_productor', body: { titulo: 'Cuerpo hostil por escritura', cuerpo: CUERPO_HOSTIL },
      });
      assert.equal(rev.status, 201);
      const id = rev.data.data.documentId;
      const esperado = sanitizeCuerpo(CUERPO_HOSTIL);

      assert.notEqual(rev.data.data.cuerpo, CUERPO_HOSTIL, 'la escritura transformó el cuerpo (no es un passing-through)');
      assert.equal(rev.data.data.cuerpo, esperado, 'el eco trae la forma neutralizada');
      assert.equal(revisionDe(id).cuerpo, esperado, 'y lo PERSISTIDO es la forma neutralizada');

      // Se lleva la revisión hasta publicada+vigente para que el lector la sirva de verdad.
      const submit = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'autor_productor', body: { accion: 'SUBMIT_REVISION', lock_version: 0 },
      });
      assert.equal(submit.status, 200);
      const approve = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'revisor', body: { accion: 'APPROVE', motivo: 'ateses OK sobre cuerpo saneado', lock_version: 1 },
      });
      assert.equal(approve.status, 200);
      const publish = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'publicar ruta saneada', lock_version: 2 },
      });
      assert.equal(publish.status, 200);

      const lector = await call('flag-on', '/api/public/articulos/ayuda/cuerpo-hostil', {});
      assert.equal(lector.status, 200, 'la revisión publicada+vigente con insumo hostil sí se sirve');
      const servido = lector.data.data.cuerpo;

      // NINGÚN vector sobrevive a lo que ve el público.
      for (const [vector, re] of VECTORES_HOSTILES) {
        assert.ok(!re.test(servido), `el lector reinyecta ${vector} en el cuerpo servido`);
      }
      // Y no es una cadena vacía ni un cuerpo distinto del sembrado: se sirve EXACTAMENTE la
      // forma neutralizada, markup legítimo incluido.
      assert.equal(servido, esperado, 'lo servido es byte a byte la forma neutralizada por la escritura');
      assert.ok(servido.includes('<p>Agua'), 'conserva el markup legítimo (no es un borrado total)');
      assert.ok(servido.includes('<img src="x"/>'), 'conserva la etiqueta img sin el manejador on*');
      assert.notEqual(servido, CUERPO_HOSTIL, 'el público no recibe el insumo hostil');
      assert.equal(lector.data.data.digest, selloDeFila(revisionDe(id)), 'el digest publicado firma la revisión entera, no solo el cuerpo servido');
      // El contador solo debe haberse movido por la sonda anónima de H-00: ninguna escritura de
      // esta prueba pudo llegar al falso sin credencial (>=1 y no ==1 para no acoplar el orden).
      assert.ok(strapiAuthRejected <= 1, `escrituras sin credencial en el camino: ${strapiAuthRejected}`);
    });

    test('E-14 flag encendido: borradora, no vigente y familia equivocada → 404 opaco', async () => {
      const borrador = await call('flag-on', '/api/public/articulos/ayuda/articulo-borrador', {});
      assert.equal(borrador.status, 404);
      assert.equal(borrador.data.error, 'no_encontrado');

      const noVigente = await call('flag-on', '/api/public/articulos/ayuda/articulo-no-vigente', {});
      assert.equal(noVigente.status, 404, 'publicada pero sin vigencia no se sirve');

      const familiaMentira = await call('flag-on', '/api/public/articulos/institucional/articulo-vigente', {});
      assert.equal(familiaMentira.status, 404, 'la clave no se sirve cruzando familia');

      // Un borrador jamás se filtra aunque alguien adivine la ruta.
      assert.equal(store['revisiones-articulo'].find((r) => r.documentId === 'rev-ay102-1').estado, 'borrador');
    });

    test('E-15 rollback: si la bitácora falla, la transacción atómica se revierte (T05)', async () => {
      const antes = { ...revisionDe('rev-ay107-1') };
      assert.equal(antes.estado, 'en_revision');
      // La falta se levanta SIEMPRE: si un assert del cuerpo rompe, una `auditFailTimes` residual
      // envenenaría la bitácora de todas las pruebas siguientes (falsos 500 en cadena).
      faults.auditFailTimes = 1;
      try {
        const r = await call('flag-on', OP.transicionar('rev-ay107-1'), {
          method: 'POST', user: 'revisor', body: { accion: 'APPROVE', motivo: 'aprobación con bitácora caída', lock_version: 0 },
        });
        assert.equal(r.status, 500);
        assert.equal(r.data.ok, false);
        // T05: La transacción atómica se revierte automáticamente si falla la auditoría
        assert.match(r.data.error, /bitácora|transición/i);
        assert.equal(revisionDe('rev-ay107-1').estado, 'en_revision', 'el estado vuelve al previo (transacción revertida)');
        assert.equal(revisionDe('rev-ay107-1').lock_version, antes.lock_version, 'el lock_version vuelve al previo');
        assert.equal(revisionDe('rev-ay107-1').digest, null, 'el digest escrito en la transición se revierte');
        assert.equal(revisionDe('rev-ay107-1').motivo, antes.motivo);
      } finally {
        faults.auditFailTimes = 0;
      }
    });

    test('E-16 promoción fallida: si la promoción de vigente falla, la publicación queda pero retorna 409', async () => {
      // T04+T05: La transición atómica ya se commitió. Si la promoción falla después,
      // la publicación queda pero se retorna 409 para señalar el problema.
      // Mismo criterio que en E-15: una falta de promoción colada en E-17 daría un 409 fantasma.
      faults.promotionFailTimes = 1;
      try {
        const r = await call('flag-on', OP.transicionar('rev-ay108-1'), {
          method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'publicar sin promoting', lock_version: 2 },
        });
        assert.equal(r.status, 409);
        assert.match(r.data.error, /promoción/i);
        // La transición ya se commitió (T04+T05), así que el estado cambió
        assert.equal(revisionDe('rev-ay108-1').estado, 'publicada', 'la transición se commitió antes de la promoción');
      } finally {
        faults.promotionFailTimes = 0;
      }
    });

    test('E-16b carrera perdida contra uq_revisiones_articulo_numero → 409 conflicto_concurrencia (y un 500 sin firma sigue siendo 500)', async () => {
      const article = store['articulos-editoriales'].find((a) => a.clave === 'AY-101');
      assert.ok(article, 'semilla AY-101 presente');
      const filasAntes = store['revisiones-articulo'].length;
      const bitacoraAntes = store['registros-editoriales'].filter((r) => r.recurso_slug === 'AY-101').length;

      // (1) La firma del duplicado: la ruta debe responder 409 con el code canónico del ciclo
      // (src/lib/kh13-editorial-core.mjs:73-79), nunca el 500 crudo con el texto de PostgreSQL.
      faults.revisionDuplicateNumeroTimes = 1;
      // N9: el desplazamiento se fija ANTES de la llamada y se afirma solo sobre lo añadido después.
      // Leer el fichero acumulado satisfacía la comprobación con cualquier aparición previa del
      // nombre del índice (p. ej. el 409 de otra prueba), y dejaba la aserción decorativa.
      const logOff = baseFor('flag-off').log;
      const desde = fs.statSync(logOff).size;
      const patronCarrera = /\[kh13\]\[revisiones\][\s\S]{0,400}?uq_revisiones_articulo_numero/;
      try {
        const r = await call('flag-off', OP.nuevaRevision('AY-101'), {
          method: 'POST', user: 'autor_productor', body: { titulo: 'Carrera perdida', cuerpo: '<p>x</p>' },
        });
        assert.equal(r.status, 409, `la carrera perdida debe ser 409, llegó ${r.status}: ${JSON.stringify(r.data)}`);
        assert.equal(r.data.ok, false);
        assert.equal(r.data.code, 'conflicto_concurrencia');
        assert.ok(!/duplicate key|uq_revisiones_articulo_numero/i.test(r.data.error), 'el texto crudo de PG no se filtra al cliente');
        assert.equal(store['revisiones-articulo'].length, filasAntes, 'el perdedor de la carrera no crea fila');
        assert.equal(
          store['registros-editoriales'].filter((x) => x.recurso_slug === 'AY-101').length,
          bitacoraAntes,
          'sin fila no hay bitácora de creacion_revision',
        );

        // F1 exige también que la causa QUEDE ESCRITA: el 500 de Strapi no la registraba en ningún
        // sitio consultable por el operador. La stderr del servidor Astro de la suite va a un
        // fichero (before(): stdio ['ignore', fd, fd]), así que aquí se comprueba de verdad.
        let cola = '';
        for (let i = 0; i < 60 && !patronCarrera.test(cola); i += 1) {
          cola = fs.readFileSync(logOff, 'utf8').slice(desde);
          if (!patronCarrera.test(cola)) await new Promise((r) => setTimeout(r, 50));
        }
        assert.match(
          cola,
          patronCarrera,
          'la carrera perdida debe quedar registrada en el log del proceso con la causa '
            + `(solo los bytes añadidos tras el desplazamiento ${desde}; cola: ${cola.slice(0, 300)})`,
        );
      } finally {
        faults.revisionDuplicateNumeroTimes = 0;
      }

      // (2) Un 500 sin la firma NO se degrada a 409: se conserva el comportamiento previo.
      faults.revisionCreateBoomTimes = 1;
      try {
        const otro = await call('flag-off', OP.nuevaRevision('AY-104'), {
          method: 'POST', user: 'autor_productor', body: { titulo: 'Fallo ajeno', cuerpo: '<p>y</p>' },
        });
        assert.equal(otro.status, 500, `un 500 sin firma debe seguir siendo 500, llegó ${otro.status}`);
        assert.equal(otro.data.ok, false);
        assert.equal(otro.data.code, undefined, 'sin firma no hay code de conflicto');
        assert.equal(store['revisiones-articulo'].length, filasAntes, 'el 500 tampoco crea fila');
      } finally {
        faults.revisionCreateBoomTimes = 0;
      }
    });

    test('E-17 recorrido completo en ruta: submit → approve → publish con promoción y lectura pública', async () => {
      const created = await call('flag-on', OP.crear(), {
        method: 'POST',
        user: 'autor_productor',
        body: { clave: 'AY-207', familia: 'ayuda', titulo: 'Ruta de verificación KH-13', slug: 'ruta-verificacion' },
      });
      assert.equal(created.status, 201);

      const rev = await call('flag-on', OP.nuevaRevision('AY-207'), {
        method: 'POST',
        user: 'autor_productor',
        body: { titulo: 'Ruta de verificación KH-13', cuerpo: '<p>Cuerpo final de la ruta.</p>' },
      });
      assert.equal(rev.status, 201);
      const id = rev.data.data.documentId;

      const submit = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'autor_productor', body: { accion: 'SUBMIT_REVISION', lock_version: 0 },
      });
      assert.equal(submit.status, 200);
      const approve = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'revisor', body: { accion: 'APPROVE', motivo: 'OK', lock_version: 1 },
      });
      assert.equal(approve.status, 200);
      const publish = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'gate superado', lock_version: 2 },
      });
      assert.equal(publish.status, 200);
      assert.equal(publish.data.data.estado, 'publicada');
      assert.ok(publish.data.data.publicada_at, 'publicada_at fijado al publicar');
      // T04+T05: El BFF recarga la revisión después de la promoción, así que el eco trae
      // es_vigente: true (a diferencia del comportamiento anterior donde el eco era previo
      // a la promoción).
      assert.equal(publish.data.data.es_vigente, true, 'el eco trae el estado actualizado tras la promoción');
      // Y el estado PERSISTIDO sí es vigente: se comprueba en el store, no en el eco.
      assert.equal(revisionDe(id).es_vigente, true, 'la promoción corre dentro de la misma transición');

      const lector = await call('flag-on', '/api/public/articulos/ayuda/ruta-verificacion', {});
      assert.equal(lector.status, 200);
      assert.equal(lector.data.data.clave, 'AY-207');
      assert.equal(lector.data.data.digest, selloDeFila(revisionDe(id)), 'el sello de la ruta completa verifica en lectura');

      // ARCHIVE de la vigente la retira en el mismo paso (spec §4 paso 7).
      const archive = await call('flag-on', OP.transicionar(id), {
        method: 'POST', user: 'revisor', body: { accion: 'ARCHIVE', motivo: 'fin de ciclo', lock_version: 3 },
      });
      assert.equal(archive.status, 200);
      assert.equal(archive.data.data.estado, 'archivada');
      assert.equal(archive.data.data.es_vigente, false);
      const lectorTrasArchivo = await call('flag-on', '/api/public/articulos/ayuda/ruta-verificacion', {});
      assert.equal(lectorTrasArchivo.status, 404, 'archivada deja de servirse');

      const detalle = await call('flag-on', OP.detalle('AY-207'), { user: 'superadmin' });
      assert.equal(detalle.status, 200);
      assert.equal(detalle.data.data.revisiones.length, 1);

      // Promoción sobre un artículo con vigente previa: nunca dos vigentes.
      const publishOtra = await call('flag-on', OP.transicionar('rev-ay106-2'), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'reemplazo de vigente', lock_version: 2 },
      });
      assert.equal(publishOtra.status, 200);
      const vigentes = store['revisiones-articulo'].filter((r) => r.articulo_document_id === 'art-ay106' && r.es_vigente === true);
      assert.equal(vigentes.length, 1, 'exactamente una vigente por artículo');
      assert.equal(vigentes[0].documentId, 'rev-ay106-2');
      assert.equal(revisionDe('rev-ay106-1').estado, 'archivada', 'la vigente anterior se archiva');
      const lector106 = await call('flag-on', '/api/public/articulos/ayuda/articulo-a-publicar', {});
      assert.equal(lector106.status, 200);
      assert.equal(lector106.data.data.numero, 2, 'el lector sirve la revisión recién promovida');

      const auditoria = store['registros-editoriales'].filter((r) => r.recurso_slug === 'AY-106');
      assert.ok(auditoria.some((r) => r.accion === 'publicacion_articulo'));
    });

    test('VE-03 el lector RECHAZA una fila publicada cuyo contenido no verifica el sello (503, no 404, no re-sello)', async () => {
      // Pieza limpia: se recorre la ruta real hasta publicada+vigente, así que su sello v1 es
      // el que escribió APPROVE y no un fixture.
      const crear = await call('flag-on', OP.crear(), {
        method: 'POST', user: 'autor_productor',
        body: { clave: 'AY-208', familia: 'ayuda', titulo: 'Sello en lectura', slug: 'sello-en-lectura' },
      });
      assert.equal(crear.status, 201);
      const rev = await call('flag-on', OP.nuevaRevision('AY-208'), {
        method: 'POST', user: 'autor_productor',
        body: { titulo: 'Sello en lectura', cuerpo: '<p>Contenido sellado.</p>', fuentes_json: [{ url: 'https://example.org/fuente' }] },
      });
      assert.equal(rev.status, 201);
      const id = rev.data.data.documentId;
      for (const [accion, user, lock] of [
        ['SUBMIT_REVISION', 'autor_productor', 0], ['APPROVE', 'revisor', 1], ['PUBLISH', 'revisor', 2],
      ]) {
        const paso = await call('flag-on', OP.transicionar(id), {
          method: 'POST', user, body: { accion, motivo: 'recorrido de sello', lock_version: lock },
        });
        assert.equal(paso.status, 200, `${accion} debía pasar la verificación del propio sello`);
      }
      const fila = revisionDe(id);
      assert.match(fila.digest, /^kh13\.digest\.v1:[0-9a-f]{64}$/, 'APPROVE fijó el esquema v1');
      const limpio = await call('flag-on', '/api/public/articulos/ayuda/sello-en-lectura', {});
      assert.equal(limpio.status, 200, 'con el sello íntegro la pieza se sirve');

      // MANUMISIÓN: el contenido de una fila publicada cambia sin pasar por la transición.
      // Se escribe DERECHO en el store (es exactamente el camino que hoy no tiene guard:
      // knex directo / script). La verificación en lectura es la que lo ve.
      const cuerpoOriginal = fila.cuerpo;
      fila.cuerpo = '<p>Contenido alterado después del sello.</p>';
      const alterada = await call('flag-on', '/api/public/articulos/ayuda/sello-en-lectura', {});
      assert.equal(alterada.status, 503, 'una fila sellada que no verifica no se sirve');
      assert.equal(alterada.data.ok, false);
      assert.equal(alterada.data.error, 'integridad_no_verificable');
      assert.equal(alterada.data.code, 'sello_no_verificable');
      assert.equal(alterada.res.headers.get('cache-control'), 'no-store');
      assert.equal(alterada.data.data, undefined, 'no se filtra contenido bajo ningún formato');
      // El fallo se registra con la causa (el log del proceso Astro es el sitio consultable).
      assert.match(
        fs.readFileSync(baseFor('flag-on').log, 'utf8'),
        /\[kh13\]\[publico\][\s\S]{0,400}?digest_inconsistente/,
        'la retirada por sello debe quedar en el log con su código',
      );

      // Y el legado NO se equipara: un digest v0 (regla antigua, cuerpo-only) sobre la misma
      // fila se reporta como legacy y la pieza tampoco se sirve.
      fila.cuerpo = cuerpoOriginal;
      const selloV1 = fila.digest;
      fila.digest = computeDigestV0(cuerpoOriginal);
      const legacy = await call('flag-on', '/api/public/articulos/ayuda/sello-en-lectura', {});
      assert.equal(legacy.status, 503, 'un sello kh13.digest.v0 nunca se acepta como verificación v1');
      assert.equal(legacy.data.code, 'sello_no_verificable');
      assert.match(
        fs.readFileSync(baseFor('flag-on').log, 'utf8'),
        /\[kh13\]\[publico\][\s\S]{0,400}?digest_legacy_v0/,
        'el caso legado debe quedar registrado como tal',
      );
      assert.notEqual(fila.digest, selloV1, 'trazabilidad: v0 y v1 de la misma fila son hashes distintos');

      // Reposición del sello: la reparación es re-sellar (APPROVE), no confiar en el formato viejo.
      fila.digest = selloV1;
      const restaurada = await call('flag-on', '/api/public/articulos/ayuda/sello-en-lectura', {});
      assert.equal(restaurada.status, 200, 'verificado el sello, la pieza vuelve a servirse');
    });

    test('VE-03 (v2): alterar titulo o fuentes_json en una fila publicada también rompe el sello', async () => {
      // La fila 101 (AY-101) tiene fuentes_json reales y está publicada+vigente.
      const fila = revisionDe('rev-ay101-1');
      assert.equal(fila.estado, 'publicada');
      assert.ok(fila.fuentes_json && fila.fuentes_json.length > 0, 'semilla con fuentes_json reales');
      assert.equal(fila.digest, selloDeFila(fila), 'semilla con sello íntegro antes del ataque');

      // (1) Alterar titulo: la lectura pública debe rechazar la pieza.
      const tituloOriginal = fila.titulo;
      fila.titulo = 'Título alterado sin transición';
      const alteradaTitulo = await call('flag-on', '/api/public/articulos/ayuda/articulo-vigente', {});
      assert.equal(alteradaTitulo.status, 503, 'titulo alterado rompe el sello y la pieza no se sirve');
      assert.equal(alteradaTitulo.data.code, 'sello_no_verificable');
      fila.titulo = tituloOriginal;

      // (2) Alterar fuentes_json: igual, la lectura pública debe rechazar.
      const fuentesOriginal = fila.fuentes_json;
      fila.fuentes_json = [{ url: 'https://evil.example/x' }];
      const alteradaFuentes = await call('flag-on', '/api/public/articulos/ayuda/articulo-vigente', {});
      assert.equal(alteradaFuentes.status, 503, 'fuentes_json alteradas rompen el sello y la pieza no se sirve');
      assert.equal(alteradaFuentes.data.code, 'sello_no_verificable');
      fila.fuentes_json = fuentesOriginal;

      // Restaurado todo, la pieza vuelve a servirse.
      const restaurada = await call('flag-on', '/api/public/articulos/ayuda/articulo-vigente', {});
      assert.equal(restaurada.status, 200, 'restaurado todo, la pieza vuelve a servirse');
    });

    test('VE-03 la transición RECHAZA una fila cuyo sello no verifica y no muta nada (409)', async () => {
      const fila = revisionDe('rev-ay105-1');
      assert.equal(fila.estado, 'aprobada');
      const antes = { ...fila };
      assert.equal(antes.digest, selloDeFila(antes), 'semilla con sello íntegro antes del ataque');

      // Contenido cambiado bajo un sello que sigue afirmando lo contrario: PUBLISH debe
      // negarse ANTES de mutar (la verificación va después de validateTransition y antes
      // del primer write, así que no hay nada que revertir).
      fila.cuerpo = '<p>Cuerpo cambiado sin transición.</p>';
      const intento = await call('flag-on', OP.transicionar('rev-ay105-1'), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'publicar con sello roto', lock_version: antes.lock_version },
      });
      assert.equal(intento.status, 409, `esperaba 409, llegó ${intento.status}: ${JSON.stringify(intento.data)}`);
      assert.equal(intento.data.ok, false);
      assert.equal(intento.data.code, 'sello_no_verificable');
      assert.match(intento.data.error, /digest almacenado/i);
      const despues = revisionDe('rev-ay105-1');
      assert.equal(despues.estado, 'aprobada', 'ni estado cambió');
      assert.equal(despues.lock_version, antes.lock_version, 'ni lock_version subió');
      assert.equal(despues.digest, antes.digest, 'ni el digest se tocó (no se re-sella en silencio)');
      assert.equal(despues.publicada_at, antes.publicada_at);
      assert.equal(
        store['registros-editoriales'].filter((r) => r.recurso_slug === 'AY-105' && r.accion === 'publicacion_articulo').length,
        0,
        'una transición rechazada no deja bitácora de publicación',
      );

      // El camino de reparación es APPROVE, que re-sella: con el contenido alterado de vuelta
      // la fila vuelve a poder publicarse.
      fila.cuerpo = antes.cuerpo;
      const reSello = await call('flag-on', OP.transicionar('rev-ay105-1'), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'publicar tras restaurar', lock_version: antes.lock_version },
      });
      assert.equal(reSello.status, 200, 'restaurado el contenido, la verificación pasa');
    });

    // R1/Minor-2 — el buscador canónico de las rutas (la segunda vuelta del `strapiFetch` por
    // `clave_canonica`) no lo ejecutaba NINGÚN test: todas las claves sembradas eran de tres
    // dígitos y el falso no traía la columna. Se siembra arriba con la función de producción y
    // se pide la variante de tres dígitos de una fila guardada en forma de dos.
    test('R1/Minor-2: la variante de tres dígitos de una fila AMC resuelve en la MISMA identidad', async () => {
      const semilla = store['articulos-editoriales'].find((a) => a.clave === 'AY-42');
      assert.equal(semilla.clave_canonica, 'AY-042', 'el falso siembra la canónica con canonizarClaveEditorial');
      const antes = store['articulos-editoriales'].length;

      // (1) GET /articulos/AY-042 → 200 (no 404) sobre la fila `AY-42`.
      const detalle = await call('flag-off', OP.detalle('AY-042'), { user: 'superadmin' });
      assert.equal(detalle.status, 200, `la variante canónica no puede ser 404: ${JSON.stringify(detalle.data)}`);
      assert.equal(detalle.data.ok, true);
      assert.equal(detalle.data.data.documentId, 'art-ay42', 'es la misma fila, no una segunda');
      assert.equal(detalle.data.data.clave, 'AY-42', 'y se sirve la forma externa almacenada (prohibido renumerar)');

      // (2) POST /articulos/AY-042/revisiones → 201 colgado de esa misma fila.
      const rev = await call('flag-off', OP.nuevaRevision('AY-042'), {
        method: 'POST', user: 'autor_productor',
        body: { titulo: 'Revisión pedida por variante', cuerpo: '<p>Riego al amanecer.</p>' },
      });
      assert.equal(rev.status, 201, `la variante no puede fallar: ${JSON.stringify(rev.data)}`);
      assert.equal(rev.data.data.articulo_document_id, 'art-ay42', 'la revisión cuelga de la identidad existente');
      assert.equal(rev.data.data.numero, 1, 'y arranca la serie de ESA fila');
      assert.equal(store['articulos-editoriales'].length, antes, 'no se duplicó el documento');
      assert.equal(
        store['articulos-editoriales'].filter((a) => a.clave_canonica === 'AY-042').length,
        1,
        'una identidad canónica, una fila',
      );

      // R1/Important-1 — la bitácora NO conserva la grafía del llamante: `AY-001` sobre la fila
      // `AY-01` escribía `recurso_slug: 'AY-001'` y `event_key: kh13:AY-001:…`, o sea dos
      // identidades del mismo documento en el registro auditable.
      const bitacora = store['registros-editoriales'].filter((r) => r.accion === 'creacion_revision');
      const deLaFila = bitacora.filter((r) => r.recurso_slug === 'AY-42');
      assert.equal(deLaFila.length, 1, 'la creacion_revision se auditora bajo la forma almacenada');
      assert.ok(deLaFila[0].event_key.startsWith('kh13:AY-42:'), 'el event_key también usa la forma almacenada');
      assert.ok(
        !bitacora.some((r) => r.recurso_slug === 'AY-042'),
        'ninguna entrada de bitácora conserva la grafía que tecleó el cliente',
      );

      // El detalle por la variante sigue viendo la revisión recién creada.
      const detalleDespues = await call('flag-off', OP.detalle('AY-042'), { user: 'superadmin' });
      assert.equal(detalleDespues.status, 200);
      assert.equal(detalleDespues.data.data.revisiones.length, 1);
    });

    // R1/Minor-3 — el choque canónico del POST de artículos era un 500 opaco. El repositorio ya
    // sabía traducir la firma de duplicado a 409 en la ruta de revisiones; ahora también aquí.
    // R1/Important-4 (ronda 2): desde entonces este caso entra por la PRE-LECTURA de identidad
    // canónica, no por la firma; la rama que traduce la firma sigue cubierta, pero por el test de
    // Important-4 (segunda capa), que es el que la ejecuta de verdad.
    test('R1/Minor-3: crear la variante de una identidad existente es 409 identificable, no 500', async () => {
      const antes = store['articulos-editoriales'].length;

      const variante = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'autor_productor',
        body: { clave: 'AY-042', familia: 'ayuda', titulo: 'Desdoblamiento evitado' },
      });
      assert.equal(variante.status, 409, `el choque canónico debía ser 409, llegó ${variante.status}: ${JSON.stringify(variante.data)}`);
      assert.equal(variante.data.ok, false);
      assert.equal(variante.data.code, 'conflicto_identidad_canonica');
      assert.match(variante.data.error, /AY-042/, 'el 409 nombra la identidad en conflicto');
      assert.ok(
        !/duplicate key|ux_articulos_editoriales/i.test(variante.data.error),
        'el texto crudo de PostgreSQL no se filtra al cliente',
      );

      // La grafía exacta choca contra el otro índice y sale por la misma puerta.
      const exacta = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'autor_productor',
        body: { clave: 'AY-42', familia: 'ayuda', titulo: 'Repetida literal' },
      });
      assert.equal(exacta.status, 409, `duplicado exacto debía ser 409, llegó ${exacta.status}`);
      assert.equal(exacta.data.code, 'conflicto_identidad_canonica');

      assert.equal(store['articulos-editoriales'].length, antes, 'ningún 409 deja fila escrita');
      assert.equal(
        store['articulos-editoriales'].filter((a) => a.clave_canonica === 'AY-042').length,
        1,
        'y la identidad sigue teniendo una sola fila',
      );

      // Un fallo SIN firma sigue siendo 500: no se degradó cualquier error a conflicto
      // (el mismo criterio que E-16b en la ruta de revisiones).
      faults.articuloCreateBoomTimes = 1;
      try {
        const caido = await call('flag-off', OP.crear(), {
          method: 'POST', user: 'autor_productor',
          body: { clave: 'CF-42', familia: 'politica', titulo: 'Strapi caído' },
        });
        assert.equal(caido.status, 500, `un 500 sin firma debe seguir siendo 500, llegó ${caido.status}`);
        assert.equal(caido.data.ok, false);
        assert.equal(caido.data.code, undefined, 'sin firma no hay code de conflicto');
      } finally {
        faults.articuloCreateBoomTimes = 0;
      }
      assert.equal(articuloDeClave('CF-42'), null, 'y el 500 tampoco dejó fila escrita');

      const nueva = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'autor_productor',
        body: { clave: 'GLO-77', familia: 'glosario', titulo: 'Identidad nueva' },
      });
      assert.equal(nueva.status, 201, 'crear una identidad nueva no puede confundirse con un conflicto');
      assert.equal(nueva.data.data.clave_canonica, 'GLO-077', 'la ruta siembra la identidad canónica al crear');
    });

    // R1/Important-4 (KH-13.1-R1) — el 409 de R1/Minor-3 no cambiaba lo que ve el operador: colgaba
    // de que el cuerpo del POST trajera la firma textual de PostgreSQL, y el repo tiene medido que
    // esa firma no llega (docs/kh-13/14-runbook-despliegue-kh13-1.md:197 «traducción best-effort de
    // una firma que hoy no llega»; RH-13-14: 0 de 3 carreras salieron por el 409). A diferencia de
    // la carrera, crear la variante de una identidad EXISTENTE es determinista: la ruta lo comprueba
    // con una lectura cheap antes del INSERT. Se fuerza con el POST de artículos caído (500 sin
    // firma) y aún así debe dar 409 — y el INSERT no debe intentarse.
    test('R1/Important-4: el 409 canónico no depende de que Strapi señale la firma', async () => {
      const antes = store['articulos-editoriales'].length;
      const postsAntes = strapiHits.filter((h) => h.method === 'POST' && h.pathname === '/api/articulos-editoriales').length;
      faults.articuloCreateBoomTimes = 1;
      let variante;
      try {
        variante = await call('flag-off', OP.crear(), {
          method: 'POST', user: 'autor_productor',
          body: { clave: 'AY-042', familia: 'ayuda', titulo: 'Variante con el POST caído' },
        });
        assert.equal(faults.articuloCreateBoomTimes, 1,
          'la ruta intentó el POST: el 409 depende todavía de lo que Strapi responda');
      } finally {
        faults.articuloCreateBoomTimes = 0;
      }
      assert.equal(variante.status, 409, `sin firma en el POST el conflicto debía seguir siendo 409, llegó ${variante.status}: ${JSON.stringify(variante.data)}`);
      assert.equal(variante.data.code, 'conflicto_identidad_canonica');
      assert.match(variante.data.error, /AY-042/, 'el 409 nombra la identidad canónica en conflicto');
      assert.match(variante.data.error, /AY-42/, 'y nombra la forma externa REALMENTE almacenada');
      assert.ok(!/duplicate key|ux_articulos_editoriales/i.test(variante.data.error), 'sin texto crudo de PG');
      assert.equal(
        strapiHits.filter((h) => h.method === 'POST' && h.pathname === '/api/articulos-editoriales').length,
        postsAntes, 'no se intentó el INSERT: el corte es por lectura, no por la respuesta del POST',
      );
      assert.equal(store['articulos-editoriales'].length, antes, 'y no se escribió ninguna fila');

      // La lectura cheap tampoco puede abrir un 500 cuando el CMS aún no tiene la columna: si el
      // `find` por identidad falla, se continúa al INSERT y decide la segunda capa (Minor-8).
      faults.filtroCanonicaFallan = true;
      faults.articuloCreateBoomTimes = 1;
      try {
        const conLecturaRota = await call('flag-off', OP.crear(), {
          method: 'POST', user: 'autor_productor',
          body: { clave: 'AY-043', familia: 'ayuda', titulo: 'Ventana de despliegue' },
        });
        assert.equal(conLecturaRota.status, 500, 'sin lectura y sin firma, el resultado es el de siempre: 500');
        assert.equal(conLecturaRota.data.code, undefined, 'la lectura rota no fabrica un conflicto');
      } finally {
        faults.filtroCanonicaFallan = false;
        faults.articuloCreateBoomTimes = 0;
      }

      // Segunda capa VIVA (R1/Minor-3): si la lectura cheap no puede ver la identidad —ventana de
      // despliegue, la columna todavía no existe— el INSERT se intenta y la firma del POST sigue
      // traduciendo a 409. Sin este caso la rama del `catch` se habría quedado sin cobertura desde
      // Important-4, que es justo lo que la revisión llamó aserción que se vende como cobertura.
      faults.filtroCanonicaFallan = true;
      try {
        const porFirma = await call('flag-off', OP.crear(), {
          method: 'POST', user: 'autor_productor',
          body: { clave: 'AY-042', familia: 'ayuda', titulo: 'Conflicto visto por la firma' },
        });
        assert.equal(porFirma.status, 409,
          `la segunda capa debe traducir el duplicado firmado: llegó ${porFirma.status} ${JSON.stringify(porFirma.data)}`);
        assert.equal(porFirma.data.code, 'conflicto_identidad_canonica');
        assert.match(porFirma.data.error, /AY-042/, 'el 409 por firma nombra la identidad canónica');
        assert.ok(!/duplicate key|ux_articulos_editoriales/i.test(porFirma.data.error), 'sin texto crudo de PG');
      } finally {
        faults.filtroCanonicaFallan = false;
      }
      assert.equal(store['articulos-editoriales'].length, antes, 'ninguna de las dos capas escribió fila');
    });

    // R1/Important-5 (KH-13.1-R1) — el patrón de la ruta usaba la firma GENÉRICA de PostgreSQL, así
    // que un choque de cualquier otro UNIQUE del mismo INSERT (p. ej. el `uid` de `slug`,
    // strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:19) respondía
    // 409 acusando a la identidad canónica. El anclaje es por NOMBRE de índice.
    test('R1/Important-5: un duplicado de otro índice no se disfraza de conflicto de identidad', async () => {
      const antes = store['articulos-editoriales'].length;
      faults.articuloDuplicateOtroIndiceTimes = 1;
      try {
        const r = await call('flag-off', OP.crear(), {
          method: 'POST', user: 'autor_productor',
          body: { clave: 'NV-77', familia: 'novedad', titulo: 'Choque contra el uid de slug' },
        });
        assert.equal(r.status, 500,
          `otro índice UNIQUE no puede producir 409 de identidad: llegó ${r.status} ${JSON.stringify(r.data)}`);
        assert.equal(r.data.code, undefined, 'sin code de conflicto: el culpable no es la identidad canónica');
      } finally {
        faults.articuloDuplicateOtroIndiceTimes = 0;
      }
      assert.equal(store['articulos-editoriales'].length, antes, 'el 500 tampoco dejó fila escrita');

      // Contraprueba positiva: con el mismo mecanismo, el nombre del índice de identidad SÍ entra
      // por la puerta de 409 (el caso lo cubre R1/Minor-3 arriba; aquí se afirma que el anclaje no
      // desactivó el camino que funciona).
      const choque = await call('flag-off', OP.crear(), {
        method: 'POST', user: 'autor_productor',
        body: { clave: 'AY-042', familia: 'ayuda', titulo: 'Repetida canónica' },
      });
      assert.equal(choque.status, 409, 'el choque de identidad sigue siendo 409');
      assert.equal(choque.data.code, 'conflicto_identidad_canonica');
    });

    // R1/Minor-8 (KH-13.1-R1) — las dos rutas que rehacen la búsqueda por identidad canónica
    // ([clave].ts y [clave]/revisiones.ts) consultaban `clave_canonica` sin guarda: si el Strapi en
    // marcha todavía no tiene la columna, strapiFetch lanza (src/lib/strapi.ts:74-77) y un recurso
    // inexistente pasaba de 404 a 500 justo en la ventana de despliegue.
    test('R1/Minor-8: sin la columna canónica en el CMS, lo inexistente sigue siendo 404', async () => {
      faults.filtroCanonicaFallan = true;
      try {
        const detalle = await call('flag-off', OP.detalle('AY-999'), { user: 'superadmin' });
        assert.equal(detalle.status, 404,
          `la segunda vuelta no puede volver 500 un 404: ${JSON.stringify(detalle.data)}`);
        assert.equal(detalle.data.error, 'Artículo no encontrado');

        const rev = await call('flag-off', OP.nuevaRevision('AY-999'), {
          method: 'POST', user: 'autor_productor', body: { titulo: 'sin artículo' },
        });
        assert.equal(rev.status, 404,
          `la ruta de revisiones tampoco puede dar 500 por el fallback: ${JSON.stringify(rev.data)}`);
        assert.equal(rev.data.error, 'Artículo no encontrado');

        // Límite asumido y consignado: una fila que SOLO se resuelve por la columna (la variante
        // `AY-042` de la fila `AY-42`) es 404 mientras el CMS no tenga la columna. Es degradación
        // visible de una ventana de despliegue, no un error: el 500 tampoco la resolvía.
        const variante = await call('flag-off', OP.detalle('AY-042'), { user: 'superadmin' });
        assert.equal(variante.status, 404, 'con la columna ausente la variante no puede resolverse');
      } finally {
        faults.filtroCanonicaFallan = false;
      }

      // Y con el CMS completo la variante vuelve a resolver: la inyección no dejó estado.
      const recuperada = await call('flag-off', OP.detalle('AY-042'), { user: 'superadmin' });
      assert.equal(recuperada.status, 200, 'fuera de la ventana la canónica vuelve a encontrar la fila');
      assert.equal(recuperada.data.data.documentId, 'art-ay42');
    });

    test('E-18 invariante transversal: toda respuesta observada llevó Cache-Control: no-store', () => {
      assert.ok(observedResponses >= 60, `se esperaban ≥60 respuestas auditadas y se observaron ${observedResponses}`);
    });

    // KH-13.12 — asistente fundamentado sobre la ruta real. El core ya demuestra la selección en
    // memoria (tests/kh13-asistente.test.mjs); aquí se prueba que la ruta sirve el corpus vigente,
    // cita en texto plano, se abstiene sin cobertura y NO filtra un borrador.
    //
    // El fixture lleva `articulo` poblado en la propia fila porque el Strapi simulado no hidrata
    // esa relación (hydrate no tiene rama para 'revisiones-articulo'); Strapi real sí la devuelve
    // así con `populate`, que es lo que ya consumen /ayuda y el sitemap.
    test('KH-13.12 /api/ayuda/asistente cita el corpus vigente y se abstiene sin cobertura', async () => {
      const on = baseFor('flag-on');
      const antes = store['revisiones-articulo'].length;
      store['revisiones-articulo'].push(
        {
          id: 901, documentId: 'rev-asist-vigente', numero: 1,
          articulo: { documentId: 'art-asist', clave: 'AY-901', familia: 'ayuda', slug: 'corral-de-cosecha' },
          titulo: 'Corral de cosecha de agua', resumen: 'Cómo se usa el corral.',
          cuerpo: '<p>Un corral de cosecha de agua recoge la lluvia del techo para reutilizarla en el huerto urbano de la casa.</p>',
          estado: 'publicada', es_vigente: true, publicada_at: '2026-12-01T00:00:00.000Z',
        },
        {
          id: 902, documentId: 'rev-asist-borrador', numero: 1,
          articulo: { documentId: 'art-asist-2', clave: 'AY-902', familia: 'ayuda', slug: 'apunte-privado' },
          titulo: 'Apunte en borrador', resumen: null,
          cuerpo: '<p>El zigurat de platino cuántico se regula con licencias.</p>',
          estado: 'borrador', es_vigente: false, publicada_at: null,
        },
      );

      try {
        const golpe = await fetch(`${on.baseUrl}/api/ayuda/asistente?q=corral%20de%20cosecha%20de%20agua`);
        assert.equal(golpe.status, 200);
        const respondida = await golpe.json();
        assert.equal(respondida.ok, true);
        assert.equal(respondida.tipo, 'fundamentada', JSON.stringify(respondida));
        assert.ok(respondida.total_corpus >= 1, 'el corpus debe leer revisiones publicada+vigente');
        const claves = respondida.fuentes.map((f) => f.clave);
        assert.ok(claves.length >= 1);
        assert.ok(!claves.includes('AY-902'), 'una revisión en borrador nunca puede citarse');
        for (const f of respondida.fuentes) {
          assert.match(f.canonical, /^\/ayuda\//, 'la fuente apunta a la canónica publicada');
          assert.doesNotMatch(f.cita, /[<>]/, 'la cita sale en texto plano');
          assert.match(f.cita, /corral de cosecha de agua/);
        }

        // El único texto con esas palabras está en un borrador: citar sería filtrar contenido
        // no publicado. La abstención es el resultado correcto.
        const filtracion = await (await fetch(`${on.baseUrl}/api/ayuda/asistente?q=zigurat%20de%20platino%20cuantico`)).json();
        assert.equal(filtracion.tipo, 'abstencion');
        assert.equal(filtracion.fuentes.length, 0);
        assert.ok(filtracion.texto.length > 0, 'la abstención debe declararse');
        assert.ok(Array.isArray(filtracion.escalamiento) && filtracion.escalamiento.length >= 2);

        const porPost = await fetch(`${on.baseUrl}/api/ayuda/asistente`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ pregunta: 'corral de cosecha de agua' }),
        });
        assert.equal(porPost.status, 200);
        assert.equal((await porPost.json()).tipo, 'fundamentada');

        const sinPregunta = await fetch(`${on.baseUrl}/api/ayuda/asistente`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        assert.equal(sinPregunta.status, 400, 'una pregunta vacía no puede responderse con abstención a 200');

        // Flag apagado: la superficie editorial no está publicada y el asistente no la filtra.
        const off = await (await fetch(`${baseFor('flag-off').baseUrl}/api/ayuda/asistente?q=corral%20de%20cosecha`)).json();
        assert.equal(off.tipo, 'no_disponible');
        assert.equal(off.fuentes.length, 0);
      } finally {
        store['revisiones-articulo'].length = antes;
      }
    });
  },
);
