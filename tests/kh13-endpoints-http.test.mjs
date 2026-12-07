import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';

import {
  ARTICLE_CAPABILITIES,
  ARTICLE_ROLE_CAPABILITIES,
  computeDigest,
  hasArticleCapability,
} from '../src/lib/kh13-editorial-core.mjs';
import { entryPath } from './helpers/e2e-isolated-harness.mjs';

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
  return {
    'articulos-editoriales': [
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
    ],
    'revisiones-articulo': [
      { id: 101, documentId: 'rev-ay101-1', articulo_document_id: 'art-ay101', numero: 1, titulo: 'Artículo vigente', resumen: 'Resumen público', cuerpo: cuerpoVigente, estado: 'publicada', es_vigente: true, digest: computeDigest(cuerpoVigente), autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-12-01T00:00:00.000Z', motivo: 'Publicación inicial', lock_version: 4 },
      { id: 102, documentId: 'rev-ay102-1', articulo_document_id: 'art-ay102', numero: 1, titulo: 'Artículo en borrador', resumen: null, cuerpo: '<p>Borrador sin publicar.</p>', estado: 'borrador', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 103, documentId: 'rev-ay103-1', articulo_document_id: 'art-ay103', numero: 1, titulo: 'Artículo publicado sin vigencia', resumen: null, cuerpo: '<p>Publicada pero ya no vigente.</p>', estado: 'publicada', es_vigente: false, digest: 'd-no-vigente', autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-11-01T00:00:00.000Z', motivo: 'Reemplazada', lock_version: 3 },
      { id: 104, documentId: 'rev-ay104-1', articulo_document_id: 'art-ay104', numero: 1, titulo: 'Artículo en revisión', resumen: null, cuerpo: '<p>Listo para aprobar.</p>', estado: 'en_revision', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 105, documentId: 'rev-ay105-1', articulo_document_id: 'art-ay105', numero: 1, titulo: 'Artículo aprobado', resumen: null, cuerpo: cuerpoAprobada, estado: 'aprobada', es_vigente: false, digest: computeDigest(cuerpoAprobada), autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: 'Aprobado con atestados', lock_version: 2 },
      { id: 106, documentId: 'rev-ay106-1', articulo_document_id: 'art-ay106', numero: 1, titulo: 'Artículo con vigente previa (v1)', resumen: null, cuerpo: '<p>Vigente anterior.</p>', estado: 'publicada', es_vigente: true, digest: 'd-v1', autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-12-01T00:00:00.000Z', motivo: null, lock_version: 5 },
      { id: 107, documentId: 'rev-ay106-2', articulo_document_id: 'art-ay106', numero: 2, titulo: 'Artículo con vigente previa (v2)', resumen: null, cuerpo: '<p>Versión que será promovida.</p>', estado: 'aprobada', es_vigente: false, digest: computeDigest('<p>Versión que será promovida.</p>'), autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: 'Aprobada', lock_version: 2 },
      { id: 108, documentId: 'rev-ay107-1', articulo_document_id: 'art-ay107', numero: 1, titulo: 'Artículo para rollback de auditoría', resumen: null, cuerpo: '<p>Rollback por auditoría.</p>', estado: 'en_revision', es_vigente: false, digest: null, autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: null, lock_version: 0 },
      { id: 109, documentId: 'rev-ay108-1', articulo_document_id: 'art-ay108', numero: 2, titulo: 'Artículo para rollback de promoción', resumen: null, cuerpo: '<p>Rollback por promoción.</p>', estado: 'aprobada', es_vigente: false, digest: computeDigest('<p>Rollback por promoción.</p>'), autor: 'autor_productor', aprobador: null, publicada_at: null, motivo: 'Aprobada', lock_version: 2 },
      { id: 110, documentId: 'rev-ay108-0', articulo_document_id: 'art-ay108', numero: 1, titulo: 'Vigente previa de AY-108', resumen: null, cuerpo: '<p>Anterior vigente.</p>', estado: 'publicada', es_vigente: true, digest: 'd-ay108-v1', autor: 'autor_productor', aprobador: 'revisor', publicada_at: '2026-12-01T00:00:00.000Z', motivo: null, lock_version: 4 },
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
    const baseUrls = {};
    let redis;
    let strapiServer;
    let store = buildSeedStore();
    let seq = 1000;

    /** Bitácora de llamadas recibidas por el Strapi simulado: prueba del atajo R17. */
    const strapiHits = [];
    /** Inyección de fallos sobre el Strapi simulado (auditoría / promoción). */
    const faults = { auditFailTimes: 0, promotionFailTimes: 0 };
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
        strapiHits.push({ method: req.method, pathname, search: urlObj.search });

        const send = (status, payload) => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        };

        if (pathname === '/_health') return send(200, { status: 'ok' });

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

        const apiMatch = pathname.match(/^\/api\/([a-z0-9-]+)(?:\/([^/?]+))?$/);
        if (!apiMatch) return send(404, { data: null, error: { message: 'Not found' } });
        const [, col, itemId] = apiMatch;
        if (!store[col]) store[col] = [];
        const list = store[col];

        if (req.method === 'GET' && !itemId) {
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
            const clave = String(data.clave || '').toUpperCase();
            if (list.some((a) => String(a.clave).toUpperCase() === clave)) {
              return send(400, { error: { message: `clave duplicada ${clave} (unique)` } });
            }
            if (!data.slug) data.slug = slugify(data.titulo);
          }
          if (col === 'revisiones-articulo') {
            if (!String(data.autor || '').trim()) return send(400, { error: { message: 'revision-articulo requiere autor.' } });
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

      // Bootstrap de operadores idéntico al laboratorio de spec §10: usuarios-rol vía
      // OPERADORES_JSON_B64 con hash bcrypt y login real (Set-Cookie formacion_op_session).
      const roles = [
        { username: 'superadmin', role: 'superadmin', editorialRoles: ['superadmin'] },
        { username: 'autor_productor', role: 'operador', editorialRoles: ['autor_productor'] },
        { username: 'revisor', role: 'revisor', editorialRoles: ['revisor'] },
        { username: 'auditor_lectura', role: 'operador', editorialRoles: ['auditor_lectura'] },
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
        STRAPI_URL: `http://127.0.0.1:${strapiPort}`,
        STRAPI_TOKEN: 'kh13-endpoints-token',
        REDIS_URL: `redis://127.0.0.1:${redisPort}`,
        ADMIN_USER: 'kh13_admin',
        ADMIN_PASS_HASH: bcrypt.hashSync('Kh13_Admin_Pass!', 6),
        OPERADORES_JSON_B64: Buffer.from(JSON.stringify(operadoresJson), 'utf8').toString('base64'),
      };

      // Dos servidores: el flag se lee en runtime desde process.env, pero se prueba también
      // el default apagado y el encendido sobre rutas reales.
      for (const [label, publicFlag] of [['flag-off', 'false'], ['flag-on', 'true']]) {
        const port = await getFreePort();
        const log = `/tmp/kh13-endpoints-${label}.log`;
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
        baseUrls[label] = baseUrl;

        let up = false;
        for (let i = 0; i < 100; i += 1) {
          try {
            const h = await fetch(`${baseUrl}/api/health`);
            if (h.status > 0) {
              up = true;
              break;
            }
          } catch {
            // reintento
          }
          await new Promise((r) => setTimeout(r, 150));
        }
        assert.ok(up, `El servidor "${label}" no respondió en ${baseUrl}; revisar ${log}`);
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
        assert.deepEqual(payload.editorialRoles, role.editorialRoles, `sesión de ${role.username} conserva su rol editorial`);
      }
    });

    after(async () => {
      for (const s of servers) {
        s.proc.kill('SIGTERM');
        fs.closeSync(s.fd);
      }
      if (strapiServer) await new Promise((r) => strapiServer.close(r));
      if (redis?.tcp) await new Promise((r) => redis.tcp.close(r));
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

    test('H-00 harness: dos servidores Astro reales con flag opuesto y sesiones de rol verificadas', () => {
      assert.equal(servers.length, 2);
      assert.equal(new Set(servers.map((s) => s.port)).size, 2, 'cada servidor en puerto libre distinto');
      assert.equal(new Set(servers.map((s) => s.baseUrl)).size, 2);
      for (const u of ['superadmin', 'autor_productor', 'revisor', 'auditor_lectura']) {
        assert.ok(tokens[u], `token de ${u} emitido por el login real`);
      }
      // El Strapi del harness es local: si apuntara a uno real, las aserciones de "nunca consultado"
      // serían vacías. Se verifica el aislamiento de la dependencia (spec §12: sin ello, BLOCKED).
      assert.ok(String(process.env.STRAPI_URL || '').length === 0 || !/strapi/i.test(process.env.STRAPI_URL));
      assert.ok(strapiServer.address().port > 0);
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
      for (const e of GATE_TABLE) {
        for (const [rol, caps] of Object.entries(ARTICLE_ROLE_CAPABILITIES)) {
          if (!tokens[rol]) continue;
          if (caps.includes(e.capability)) continue;
          const r = await call('flag-off', e.path, { method: e.method, user: rol, body: e.body });
          assert.equal(r.status, 403, `${rol} sin ${e.capability} en ${e.id} debe ser 403`);
          assert.equal(r.data.code, 'editorial_role_forbidden');
        }
      }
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
      assert.equal(aprobada.data.data.digest, computeDigest(revisionDe(nueva.documentId).cuerpo), 'el digest se fija sobre el cuerpo canónico');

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
      assert.equal(d.digest, computeDigest(store['revisiones-articulo'].find((x) => x.documentId === 'rev-ay101-1').cuerpo));
      assert.equal(d.canonical, '/articulos/ayuda/articulo-vigente');
      assert.ok(!/<script|onerror|javascript:/i.test(d.cuerpo), 'el lector no reinyecta HTML peligroso');
      assert.deepEqual(
        Object.keys(d).sort(),
        ['canonical', 'cuerpo', 'digest', 'familia', 'clave', 'numero', 'resumen', 'slug', 'titulo'].sort(),
        'la proyección pública expone solo los campos mínimos',
      );
      for (const privado of ['estado', 'es_vigente', 'autor', 'aprobador', 'fuentes_json', 'propietario', 'documentId', 'lock_version']) {
        assert.equal(d[privado], undefined, `el lector no debe filtrar ${privado}`);
      }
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

    test('E-15 rollback: si la bitácora falla, la transición se revierte en DOS escrituras', async () => {
      const antes = { ...revisionDe('rev-ay107-1') };
      assert.equal(antes.estado, 'en_revision');
      faults.auditFailTimes = 1;
      const r = await call('flag-on', OP.transicionar('rev-ay107-1'), {
        method: 'POST', user: 'revisor', body: { accion: 'APPROVE', motivo: 'aprobación con bitácora caída', lock_version: 0 },
      });
      assert.equal(r.status, 500);
      assert.equal(r.data.ok, false);
      assert.match(r.data.error, /revertida/i);
      assert.equal(revisionDe('rev-ay107-1').estado, 'en_revision', 'el estado vuelve al previo');
      assert.equal(revisionDe('rev-ay107-1').lock_version, antes.lock_version, 'el lock_version vuelve al previo');
      assert.equal(revisionDe('rev-ay107-1').digest, null, 'el digest escrito en la transición se revierte (R15)');
      assert.equal(revisionDe('rev-ay107-1').motivo, antes.motivo);
      assert.equal(r.data.code, undefined, 'el rollback correcto no señaliza reversion_fallida');
    });

    test('E-16 rollback: si la promoción de vigente falla, la publicación se revierte → 409', async () => {
      faults.promotionFailTimes = 1;
      const r = await call('flag-on', OP.transicionar('rev-ay108-1'), {
        method: 'POST', user: 'revisor', body: { accion: 'PUBLISH', motivo: 'publicar sin promoting', lock_version: 2 },
      });
      assert.equal(r.status, 409);
      assert.match(r.data.error, /publicación revertida/i);
      assert.equal(revisionDe('rev-ay108-1').estado, 'aprobada', 'la publicación fallida vuelve a aprobada');
      assert.equal(revisionDe('rev-ay108-1').es_vigente, false, 'y no queda vigente');
      assert.equal(revisionDe('rev-ay108-0').es_vigente, true, 'la vigente anterior no se toca');
      assert.equal(revisionDe('rev-ay108-1').lock_version, 2, 'lock_version restaurado');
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
      // La vigencia la fija la acción transaccional de Strapi (promover-vigente), no el patch
      // de la ruta: se comprueba el estado persistido, no el eco del update previo.
      assert.equal(revisionDe(id).es_vigente, true, 'la promoción corre dentro de la misma transición');

      const lector = await call('flag-on', '/api/public/articulos/ayuda/ruta-verificacion', {});
      assert.equal(lector.status, 200);
      assert.equal(lector.data.data.clave, 'AY-207');
      assert.equal(lector.data.data.digest, computeDigest('<p>Cuerpo final de la ruta.</p>'));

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

    test('E-18 invariante transversal: toda respuesta observada llevó Cache-Control: no-store', () => {
      assert.ok(observedResponses >= 60, `se esperaban ≥60 respuestas auditadas y se observaron ${observedResponses}`);
    });
  },
);
