import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

import { PEDAGOGICAL_GATE_CRITERIA } from '../src/lib/kh-governance-core.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const entryPath = join(appRoot, 'dist', 'server', 'entry.mjs');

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

function createInMemoryRedisServer() {
  const kv = new Map();

  const tcp = net.createServer((socket) => {
    let buf = Buffer.alloc(0);

    function send(str) {
      socket.write(str);
    }

    function sendBulk(val) {
      if (val === null || val === undefined) {
        send('$-1\r\n');
        return;
      }
      const b = Buffer.from(String(val), 'utf8');
      send(`$${b.length}\r\n`);
      socket.write(b);
      send('\r\n');
    }

    function tryParse() {
      while (buf.length > 0) {
        const text = buf.toString('utf8');
        if (!text.startsWith('*')) {
          const idx = text.indexOf('\r\n');
          if (idx === -1) return;
          const line = text.slice(0, idx).trim();
          buf = buf.subarray(Buffer.byteLength(text.slice(0, idx + 2), 'utf8'));
          const parts = line.split(/\s+/).filter(Boolean);
          handleCmd(parts);
          continue;
        }
        let pos = 0;
        const firstCr = buf.indexOf('\r\n', pos);
        if (firstCr === -1) return;
        const count = Number(buf.slice(1, firstCr).toString('utf8'));
        pos = firstCr + 2;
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
    }

    function handleCmd(args) {
      const cmd = String(args[0] || '').toUpperCase();
      if (cmd === 'PING') return send('+PONG\r\n');
      if (cmd === 'QUIT' || cmd === 'CLIENT' || cmd === 'SELECT' || cmd === 'HELLO') return send('+OK\r\n');
      if (cmd === 'INFO') return sendBulk('# Server\r\nredis_version:7.0.0\r\n');
      if (cmd === 'GET') return sendBulk(kv.has(args[1]) ? kv.get(args[1]) : null);
      if (cmd === 'SET') {
        const key = args[1];
        const val = args[2];
        const opts = args.slice(3).map((x) => x.toUpperCase());
        if (opts.includes('NX') && kv.has(key)) return sendBulk(null);
        kv.set(key, val);
        return send('+OK\r\n');
      }
      if (cmd === 'DEL') {
        let deleted = 0;
        for (const k of args.slice(1)) {
          if (kv.delete(k)) deleted += 1;
        }
        return send(`:${deleted}\r\n`);
      }
      if (cmd === 'EVAL') {
        // Soporte para RELEASE_LOCK_SCRIPT en versiones.ts
        const key = args[3];
        const expected = args[4];
        if (key && kv.get(key) === expected) {
          kv.delete(key);
          return send(':1\r\n');
        }
        return send(':0\r\n');
      }
      return send('+OK\r\n');
    }

    socket.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      tryParse();
    });
  });

  return { tcp, kv };
}

function extractDocId(val) {
  if (!val) return null;
  if (typeof val === 'string') return val;
  if (typeof val === 'object' && typeof val.documentId === 'string') return val.documentId;
  return null;
}

function createInMemoryStrapiServer() {
  const store = {
    'marcas-origen': [
      {
        id: 1,
        documentId: 'marca-iwage-granja',
        slug: 'iwage_granja',
        nombre: 'Iwagé Granja',
        tipo_marca: 'hub',
        estado_curaduria: 'activo',
        nivel_confianza: 'verificado_autonomo',
        tema_json: { primary: '#2d5a27' },
        publishedAt: new Date().toISOString(),
      },
    ],
    'recursos-conocimiento': [],
    'versiones-recurso': [],
    'activos-conocimiento': [],
    'ofertas-comerciales': [],
    'registros-editoriales': [],
    'relaciones-recurso': [],
    'ediciones-cohortes': [],
    'habilitaciones-especialistas': [],
    'perfiles-productores': [],
    programas: [],
    modulos: [],
    lecciones: [],
    matriculas: [],
    'progresos-lecciones': [],
    'entregas-practicas': [],
    'concesiones-acceso': [],
    'colecciones-usuario': [],
  };

  let seq = 10;

  function sortByOrden(arr) {
    return [...arr].sort((a, b) => Number(a?.orden || 0) - Number(b?.orden || 0));
  }

  function hydrateModuloShallow(mod) {
    const mCopy = { ...mod };
    mCopy.programa = mod._programaDocId
      ? store.programas.find((p) => p.documentId === mod._programaDocId) || null
      : null;
    mCopy.lecciones = sortByOrden(
      store.lecciones.filter((l) => l._moduloDocId === mod.documentId).map((l) => ({ ...l })),
    );
    return mCopy;
  }

  function hydrateProgramaShallow(prog) {
    const pCopy = { ...prog };
    const marcaDocId = prog._marcaDocId || extractDocId(prog.marca);
    if (marcaDocId) {
      pCopy.marca = store['marcas-origen'].find((m) => m.documentId === marcaDocId) || null;
    }
    pCopy.modulos = sortByOrden(
      store.modulos.filter((m) => m._programaDocId === prog.documentId).map((m) => hydrateModuloShallow(m)),
    );
    return pCopy;
  }

  function hydrate(collection, record) {
    if (!record) return null;
    const copy = { ...record };

    if (collection === 'recursos-conocimiento') {
      const marcaDocId = copy._marcaDocId || extractDocId(copy.marca);
      if (marcaDocId) {
        copy.marca = store['marcas-origen'].find((m) => m.documentId === marcaDocId) || null;
      }
      const progDocId = copy._programaAprendizajeDocId || extractDocId(copy.programa_aprendizaje);
      if (progDocId) {
        const prog = store.programas.find((p) => p.documentId === progDocId);
        copy.programa_aprendizaje = prog ? hydrateProgramaShallow(prog) : null;
      }
      copy.versiones = store['versiones-recurso'].filter((v) => v._recursoDocId === copy.documentId);
      copy.ofertas = store['ofertas-comerciales'].filter((o) => o._recursoDocId === copy.documentId);
      copy.ediciones = store['ediciones-cohortes'].filter((e) => e._recursoDocId === copy.documentId);
    }

    if (collection === 'versiones-recurso') {
      copy.activos = store['activos-conocimiento'].filter((a) => a._versionDocId === copy.documentId);
      if (copy._recursoDocId) {
        copy.recurso = store['recursos-conocimiento'].find((r) => r.documentId === copy._recursoDocId) || null;
      }
    }

    if (collection === 'ofertas-comerciales' && copy._recursoDocId) {
      copy.recurso = store['recursos-conocimiento'].find((r) => r.documentId === copy._recursoDocId) || null;
    }

    if (collection === 'programas') {
      const hydrated = hydrateProgramaShallow(copy);
      const linkedRec = store['recursos-conocimiento'].find(
        (r) => r._programaAprendizajeDocId === copy.documentId || r.slug === copy.slug,
      );
      hydrated.recurso_conocimiento = linkedRec ? { ...linkedRec } : null;
      return hydrated;
    }

    if (collection === 'modulos') {
      return hydrateModuloShallow(copy);
    }

    if (collection === 'lecciones') {
      if (copy._moduloDocId) {
        const mod = store.modulos.find((m) => m.documentId === copy._moduloDocId);
        copy.modulo = mod ? hydrateModuloShallow(mod) : null;
      }
    }

    return copy;
  }

  function resolvePath(obj, segments) {
    let cur = obj;
    for (let i = 0; i < segments.length; i += 1) {
      if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
      const seg = segments[i];
      if (seg === 'documentId' && cur.documentId !== undefined) {
        cur = cur.documentId;
      } else if (cur[seg] !== undefined) {
        cur = cur[seg];
      } else if (i === segments.length - 2 && segments[i + 1] === 'documentId' && cur[`_${seg}DocId`] !== undefined) {
        return cur[`_${seg}DocId`];
      } else {
        return undefined;
      }
    }
    return cur;
  }

  function matchSingleClause(rec, segments, op, vals) {
    const actual = resolvePath(rec, segments);
    if (op === '$eq') return String(actual ?? '') === String(vals[0] ?? '');
    if (op === '$ne') return String(actual ?? '') !== String(vals[0] ?? '');
    if (op === '$in') return vals.includes(String(actual ?? ''));
    if (op === '$contains') return String(actual ?? '').includes(String(vals[0] ?? ''));
    return true;
  }

  function matchFilters(rec, searchParams) {
    const statusParam = searchParams.get('status');
    if (statusParam === 'published' && rec._draftOnly === true) {
      return false;
    }

    const andGroups = new Map();
    const orBranches = new Map();

    for (const [key, val] of searchParams.entries()) {
      if (!key.startsWith('filters[')) continue;
      const parts = [...key.matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]);
      if (parts.length < 2) continue;

      if (parts[0] === '$or') {
        const branchIdx = parts[1];
        let op = null;
        let segments = [];
        if (parts[parts.length - 2] === '$in' && /^\d+$/.test(parts[parts.length - 1])) {
          op = '$in';
          segments = parts.slice(2, -2);
        } else {
          op = parts[parts.length - 1];
          segments = parts.slice(2, -1);
        }
        if (!orBranches.has(branchIdx)) orBranches.set(branchIdx, new Map());
        const branchMap = orBranches.get(branchIdx);
        const clauseKey = `${segments.join('.')}:${op}`;
        if (!branchMap.has(clauseKey)) branchMap.set(clauseKey, { segments, op, vals: [] });
        branchMap.get(clauseKey).vals.push(val);
        continue;
      }

      let op = null;
      let segments = [];
      if (parts[parts.length - 2] === '$in' && /^\d+$/.test(parts[parts.length - 1])) {
        op = '$in';
        segments = parts.slice(0, -2);
      } else {
        op = parts[parts.length - 1];
        segments = parts.slice(0, -1);
      }
      const clauseKey = `${segments.join('.')}:${op}`;
      if (!andGroups.has(clauseKey)) andGroups.set(clauseKey, { segments, op, vals: [] });
      andGroups.get(clauseKey).vals.push(val);
    }

    for (const clause of andGroups.values()) {
      if (!matchSingleClause(rec, clause.segments, clause.op, clause.vals)) {
        return false;
      }
    }

    if (orBranches.size > 0) {
      let anyBranchMatched = false;
      for (const branchMap of orBranches.values()) {
        let branchOk = true;
        for (const clause of branchMap.values()) {
          if (!matchSingleClause(rec, clause.segments, clause.op, clause.vals)) {
            branchOk = false;
            break;
          }
        }
        if (branchOk) {
          anyBranchMatched = true;
          break;
        }
      }
      if (!anyBranchMatched) return false;
    }

    return true;
  }

  function applySort(list, searchParams) {
    const sortSpecs = [];
    for (const [k, v] of searchParams.entries()) {
      if (k === 'sort' || /^sort(\[\d+\])?$/.test(k)) {
        sortSpecs.push(v);
      }
    }
    if (sortSpecs.length === 0) return list;

    const first = String(sortSpecs[0] || '');
    const [field, dirRaw] = first.split(':');
    const dir = String(dirRaw || 'asc').toLowerCase() === 'desc' ? -1 : 1;
    if (!field) return list;

    return [...list].sort((a, b) => {
      const av = a?.[field];
      const bv = b?.[field];
      if (typeof av === 'number' && typeof bv === 'number') {
        return (av - bv) * dir;
      }
      return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
    });
  }

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = urlObj.pathname;

    if (pathname === '/_health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true }));
      return;
    }

    if (pathname.startsWith('/mock-reservas')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, synced: true }));
      return;
    }

    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const rawBody = Buffer.concat(chunks).toString('utf8');
    let body = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = {};
      }
    }

    const sendJson = (statusCode, payload) => {
      res.writeHead(statusCode, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (pathname === '/api/versiones-recurso/promover-vigente' && req.method === 'POST') {
      const payload = body?.data && typeof body.data === 'object' ? body.data : body;
      const recId = String(payload.recursoDocumentId || '');
      for (const v of store['versiones-recurso']) {
        if (v._recursoDocId === recId) v.es_vigente = false;
      }
      const docId = payload.versionDocumentId || `ver-${++seq}`;
      let target = store['versiones-recurso'].find((v) => v.documentId === docId);
      if (!target) {
        target = {
          id: seq,
          documentId: docId,
          _recursoDocId: recId,
          recurso_document_id: recId,
          semver: payload.semver || '1.0.0',
          titulo_version: payload.titulo_version || `v${payload.semver || '1.0.0'}`,
          changelog: payload.changelog || '',
          estado: payload.estado || 'publicada',
          es_vigente: true,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        store['versiones-recurso'].push(target);
      } else {
        Object.assign(target, {
          estado: payload.estado || target.estado,
          es_vigente: true,
          updatedAt: new Date().toISOString(),
        });
      }
      sendJson(200, { ok: true, data: hydrate('versiones-recurso', target) });
      return;
    }

    const apiMatch = pathname.match(/^\/api\/([a-z0-9-]+)(?:\/([^/]+))?$/);
    if (!apiMatch) {
      sendJson(404, { error: { message: 'Not found' } });
      return;
    }

    const [, collection, itemId] = apiMatch;
    if (!store[collection]) {
      store[collection] = [];
    }

    if (req.method === 'GET' && !itemId) {
      const filtered = store[collection]
        .map((r) => hydrate(collection, r))
        .filter((r) => matchFilters(r, urlObj.searchParams));
      const list = applySort(filtered, urlObj.searchParams);
      sendJson(200, {
        data: list,
        meta: { pagination: { page: 1, pageSize: 100, pageCount: 1, total: list.length } },
      });
      return;
    }

    if (req.method === 'GET' && itemId) {
      const found = store[collection].find((r) => r.documentId === itemId);
      if (!found) {
        sendJson(404, { data: null });
        return;
      }
      if (urlObj.searchParams.get('status') === 'published' && found._draftOnly === true) {
        sendJson(404, { data: null });
        return;
      }
      sendJson(200, { data: hydrate(collection, found) });
      return;
    }

    if (req.method === 'POST' && !itemId) {
      const data = body?.data && typeof body.data === 'object' ? { ...body.data } : {};
      const statusParam = urlObj.searchParams.get('status');
      const docId = `${collection.slice(0, 3)}-${++seq}`;
      const record = {
        id: seq,
        documentId: docId,
        ...data,
        _recursoDocId: extractDocId(data.recurso),
        _versionDocId: extractDocId(data.version),
        _programaDocId: extractDocId(data.programa),
        _moduloDocId: extractDocId(data.modulo),
        _programaAprendizajeDocId: extractDocId(data.programa_aprendizaje),
        _marcaDocId: extractDocId(data.marca),
        _draftOnly: statusParam === 'draft',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: statusParam === 'draft' ? null : new Date().toISOString(),
      };
      store[collection].push(record);
      sendJson(200, { data: hydrate(collection, record) });
      return;
    }

    if (req.method === 'PUT' && itemId) {
      const found = store[collection].find((r) => r.documentId === itemId);
      if (!found) {
        sendJson(404, { error: { message: 'Not found' } });
        return;
      }
      const data = body?.data && typeof body.data === 'object' ? body.data : {};
      const statusParam = urlObj.searchParams.get('status');
      Object.assign(found, data, { updatedAt: new Date().toISOString() });
      if (data.recurso !== undefined) found._recursoDocId = extractDocId(data.recurso);
      if (data.version !== undefined) found._versionDocId = extractDocId(data.version);
      if (data.programa !== undefined) found._programaDocId = extractDocId(data.programa);
      if (data.modulo !== undefined) found._moduloDocId = extractDocId(data.modulo);
      if (data.programa_aprendizaje !== undefined) {
        found._programaAprendizajeDocId = extractDocId(data.programa_aprendizaje);
      }
      if (data.marca !== undefined) found._marcaDocId = extractDocId(data.marca);

      if (statusParam === 'published') {
        found._draftOnly = false;
        found.publishedAt = new Date().toISOString();
      } else if (statusParam === 'draft') {
        found._draftOnly = true;
      }
      sendJson(200, { data: hydrate(collection, found) });
      return;
    }

    sendJson(405, { error: { message: 'Method not allowed' } });
  });

  return { server, store };
}

async function waitForServer(url, timeoutMs = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const r = await fetch(url);
      if (r.status > 0) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Servidor Astro no respondió a tiempo en ${url}`);
}

describe(
  'E2E aislado: ciclos completos de microlección, descargable con upload y curso',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    let mockStrapi;
    let mockRedis;
    let store;
    let astroProc;
    let baseUrl;
    let tmpPrivateDir;
    let cookieHeader;
    let authHeaders;

    const allGateCriteria = Object.fromEntries(PEDAGOGICAL_GATE_CRITERIA.map((c) => [c.key, true]));

    before(async () => {
      const strapiSetup = createInMemoryStrapiServer();
      mockStrapi = strapiSetup.server;
      store = strapiSetup.store;
      mockRedis = createInMemoryRedisServer().tcp;

      await new Promise((resolve) => mockStrapi.listen(0, '127.0.0.1', resolve));
      await new Promise((resolve) => mockRedis.listen(0, '127.0.0.1', resolve));
      const mockStrapiPort = mockStrapi.address().port;
      const mockRedisPort = mockRedis.address().port;
      const astroPort = await getFreePort();
      tmpPrivateDir = fs.mkdtempSync(join(os.tmpdir(), 'formacion-e2e-priv-'));
      const syntheticPass = `E2ePass_${crypto.randomBytes(6).toString('hex')}`;
      const syntheticHash = bcrypt.hashSync(syntheticPass, 8);

      astroProc = spawn(process.execPath, [entryPath], {
        cwd: appRoot,
        env: {
          ...process.env,
          HOST: '127.0.0.1',
          PORT: String(astroPort),
          NODE_ENV: 'production',
          APP_URL: `http://127.0.0.1:${astroPort}`,
          STRAPI_URL: `http://127.0.0.1:${mockStrapiPort}`,
          STRAPI_TOKEN: 'e2e-synthetic-token',
          RESERVAS_API_URL: `http://127.0.0.1:${mockStrapiPort}/mock-reservas`,
          RESERVAS_PUBLIC_URL: 'https://reservas.iwage.co',
          REDIS_URL: `redis://127.0.0.1:${mockRedisPort}`,
          PRIVATE_FILES_DIR: tmpPrivateDir,
          ADMIN_USER: 'e2e_admin',
          ADMIN_PASS_HASH: syntheticHash,
          OPERADORES_JSON: '',
          FORMACION_CACHE_SECRET: 'e2e-cache-secret',
          FORMACION_RESERVAS_HMAC_SECRET: 'e2e-hmac-secret',
          FORMACION_RESERVAS_SSO_SECRET: 'e2e-sso-secret',
          SMTP_HOST: '',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      baseUrl = `http://127.0.0.1:${astroPort}`;
      await waitForServer(`${baseUrl}/api/health`);

      const loginRes = await fetch(`${baseUrl}/api/operacion/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user: 'e2e_admin', pass: syntheticPass }),
      });
      assert.equal(loginRes.status, 200, 'login de operador debe retornar 200');
      const setCookie = loginRes.headers.get('set-cookie') || '';
      cookieHeader = setCookie.split(';')[0];
      assert.ok(cookieHeader.includes('='), 'debe emitir cookie de sesión operativa');

      authHeaders = {
        'Content-Type': 'application/json',
        Cookie: cookieHeader,
      };
    });

    after(async () => {
      if (astroProc) astroProc.kill('SIGTERM');
      if (mockStrapi) await new Promise((resolve) => mockStrapi.close(resolve));
      if (mockRedis) await new Promise((resolve) => mockRedis.close(resolve));
      if (tmpPrivateDir) fs.rmSync(tmpPrivateDir, { recursive: true, force: true });
    });

    test('E2E microleccion: creación, oferta pausada, estructura guiada y activación automática de oferta al publicar', async () => {
      const slug = 'micro-e2e-ventilacion-galpon';

      const createRes = await fetch(`${baseUrl}/api/operacion/recursos`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          slug,
          titulo: 'Ventilación natural en galpón piloto',
          subtitulo: 'Ajuste rápido de cortinas según temperatura',
          resumen: 'Guía práctica en 5 pasos para evitar estrés térmico en galpón familiar.',
          tipo_recurso: 'microleccion',
          modalidad_entrega: 'asincrono',
          marcaSlug: 'iwage_granja',
          estado_editorial: 'borrador',
          madurez_tecnica: 'validado',
          licencia_tipo: 'abierta_cc_by',
          momento_necesidad: 'aplicar',
          objetivo_aprendizaje: 'Calibrar la apertura de cortinas laterales para mantener temperatura estable.',
          resultado_observable: 'Registro de 3 mediciones de temperatura y ajuste de cortina en campo.',
        }),
      });
      const createJson = await createRes.json();
      assert.equal(createRes.status, 200, `creación debe responder 200: ${JSON.stringify(createJson)}`);
      const recursoDocId = createJson.recurso.documentId;
      assert.ok(recursoDocId);

      const verRes = await fetch(`${baseUrl}/api/operacion/recursos/versiones`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          semver: '1.0.0',
          titulo_version: 'Primera edición validada',
          changelog: 'Versión inicial E2E',
          estado: 'publicada',
          es_vigente: true,
        }),
      });
      assert.equal(verRes.status, 200);

      const offerBlocked = await fetch(`${baseUrl}/api/operacion/recursos/ofertas`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          codigo: 'OFE-E2E-VENT-01',
          titulo: 'Acceso libre microlección',
          es_gratuita: true,
          disponibilidad_comercial: 'disponible',
          version_scope: 'minor_updates',
        }),
      });
      assert.equal(offerBlocked.status, 409, 'no debe habilitar oferta disponible antes de publicar');

      const offerRes = await fetch(`${baseUrl}/api/operacion/recursos/ofertas`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          codigo: 'OFE-E2E-VENT-01',
          titulo: 'Acceso libre microlección',
          es_gratuita: true,
          disponibilidad_comercial: 'pausada',
          version_scope: 'minor_updates',
        }),
      });
      assert.equal(offerRes.status, 200);

      // Verificamos en Studio que aparezca el checkbox de activación automática al publicar mientras esté pausada
      const studioBeforePub = await fetch(`${baseUrl}/operacion/recursos/${slug}`, {
        headers: { Cookie: cookieHeader },
      });
      assert.equal(studioBeforePub.status, 200);
      const studioBeforeHtml = await studioBeforePub.text();
      assert.ok(
        studioBeforeHtml.includes('gov-activate-offer-on-publish'),
        'Paso 4 debe mostrar el checkbox para activar la oferta automáticamente al publicar',
      );

      const rev1 = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_tecnica',
          observaciones: 'Envío inicial a revisión técnica E2E',
        }),
      });
      assert.equal(rev1.status, 200);

      const rev2 = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_editorial',
          criteriosTecnicos: 'Validado en galpón piloto con termómetro ambiental.',
          observaciones: 'Aprobación técnica conforme',
        }),
      });
      assert.equal(rev2.status, 200);

      const blockedPub = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Intento sin estructura guiada',
        }),
      });
      const blockedJson = await blockedPub.json();
      assert.equal(blockedPub.status, 409, 'debe bloquear publicación sin secciones mínimas');
      assert.equal(blockedJson.code, 'resource_structure_incomplete');

      const structRes = await fetch(`${baseUrl}/api/operacion/recursos/estructura`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoDocumentId: recursoDocId,
          estructura: {
            version: 1,
            secciones: {
              introduccion: {
                titulo: 'Por qué controlar la ventilación',
                contenido: '<p>El exceso de calor reduce la postura y eleva el estrés del lote.</p>',
                objetivos: ['Medir temperatura a altura de las aves', 'Regular apertura de cortinas'],
              },
              capsula: {
                items: [
                  {
                    tipo: 'texto',
                    titulo: 'Procedimiento en 3 pasos',
                    contenido: '<p>Abre la cortina superior primero cuando superes 26 °C y evita corrientes directas al piso.</p>',
                  },
                ],
              },
              verificacion: {
                pregunta_activa: true,
                pregunta: '¿Qué cortina conviene abrir primero al superar 26 °C?',
                opciones: ['Cortina superior para evacuar aire caliente', 'Cortina inferior directamente al nivel de las aves'],
                correcta: 0,
                explicacion: 'El aire caliente sube y sale por la parte alta sin generar corrientes frías en el piso.',
                reto_titulo: 'Verificación hoy en tu galpón',
                reto_descripcion: 'Mide a las 11:00 a.m. y 2:00 p.m. y registra el ajuste de cortina.',
                reto_pasos: ['Tomar temperatura interior', 'Ajustar cortina superior 20 cm', 'Reevaluar a los 15 minutos'],
              },
            },
          },
        }),
      });
      const structJson = await structRes.json();
      assert.equal(structRes.status, 200, `estructura debe guardar 200: ${JSON.stringify(structJson)}`);
      assert.equal(structJson.minimums.ok, true);

      // Publicar CON activarOfertaAlPublicar: true -> elimina el paso manual de volver a Oferta
      const pubRes = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Publicación E2E con activación automática de oferta',
          activarOfertaAlPublicar: true,
        }),
      });
      const pubJson = await pubRes.json();
      assert.equal(pubRes.status, 200, `publicación debe responder 200: ${JSON.stringify(pubJson)}`);
      assert.equal(pubJson.ok, true);
      assert.equal(pubJson.recurso.estado_editorial, 'publicado');
      assert.equal(pubJson.ofertaActivada, true, 'debe activar automáticamente la oferta pausada al publicar');
      assert.equal(pubJson.oferta?.disponibilidad_comercial, 'disponible');
      assert.equal(pubJson.readiness?.eligible, true, 'readiness debe quedar eligible en el mismo paso');
      assert.ok(store['registros-editoriales'].length >= 3);

      const publicRes = await fetch(`${baseUrl}/p/${slug}`);
      assert.equal(publicRes.status, 200);
      const publicHtml = await publicRes.text();
      assert.ok(publicHtml.includes('Ventilación natural en galpón piloto'));
      assert.ok(publicHtml.includes('data-resource-section-tab'));
      assert.doesNotMatch(
        publicHtml,
        /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant|White Hat|90-9-1)\b/,
      );
    });

    test('E2E descargable: creación, subida real de archivo multipart, guía de uso y publicación con oferta activada', async () => {
      const slug = 'guia-e2e-control-humedad-cama';

      const createRes = await fetch(`${baseUrl}/api/operacion/recursos`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          slug,
          titulo: 'Manual práctico para control de humedad en cama',
          subtitulo: 'Protocolo visual y formato imprimible de seguimiento',
          resumen: 'Manual descargable con pasos de inspección semanal y corrección de humedad en cama.',
          tipo_recurso: 'guia',
          modalidad_entrega: 'descargable',
          marcaSlug: 'iwage_granja',
          estado_editorial: 'borrador',
          madurez_tecnica: 'validado',
          licencia_tipo: 'abierta_cc_by',
          momento_necesidad: 'aplicar',
          objetivo_aprendizaje: 'Detectar exceso de humedad en cama antes de que afecte pododermatitis.',
          resultado_observable: 'Registro de prueba del puño en 4 puntos del galpón.',
        }),
      });
      const createJson = await createRes.json();
      assert.equal(createRes.status, 200, `creación descargable falló: ${JSON.stringify(createJson)}`);
      const recursoDocId = createJson.recurso.documentId;

      const verRes = await fetch(`${baseUrl}/api/operacion/recursos/versiones`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          semver: '1.0.0',
          titulo_version: 'Edición imprimible 1.0',
          changelog: 'Versión inicial descargable',
          estado: 'publicada',
          es_vigente: true,
        }),
      });
      assert.equal(verRes.status, 200);

      // Subida real multipart hacia PRIVATE_FILES_DIR
      const pdfBytes = Buffer.from('%PDF-1.4\n% E2E Manual Control Humedad\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n', 'utf8');
      const form = new FormData();
      form.append('archivo', new Blob([pdfBytes], { type: 'application/pdf' }), 'manual-humedad-cama.pdf');
      form.append('recursoSlug', slug);
      form.append('semver', '1.0.0');
      form.append('titulo', 'Manual PDF control de humedad');
      form.append('rol_entregable', 'obligatorio');
      form.append('visibilidad', 'solo_grant');

      const uploadRes = await fetch(`${baseUrl}/api/operacion/recursos/activos/upload`, {
        method: 'POST',
        headers: { Cookie: cookieHeader },
        body: form,
      });
      const uploadJson = await uploadRes.json();
      assert.equal(uploadRes.status, 200, `upload multipart falló: ${JSON.stringify(uploadJson)}`);
      assert.equal(uploadJson.ok, true);
      assert.ok(uploadJson.activo?.documentId, 'debe registrar activo en Strapi');
      assert.ok(
        String(uploadJson.activo?.downloadUrl || '').includes('/api/assets/'),
        'debe retornar URL de descarga segura',
      );
      const assetInStore = store['activos-conocimiento'].find(
        (a) => a.documentId === uploadJson.activo.documentId,
      );
      const rutaRel = String(assetInStore?.ruta_privada || '');
      assert.ok(rutaRel.startsWith('recursos/'), 'debe guardar ruta_privada dentro de recursos/ en el activo');
      assert.ok(
        fs.existsSync(join(tmpPrivateDir, rutaRel)),
        `debe existir archivo físico guardado en ${join(tmpPrivateDir, rutaRel)}`,
      );

      // Oferta pausada de pago / acceso con Reservas slug
      const offerRes = await fetch(`${baseUrl}/api/operacion/recursos/ofertas`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          codigo: 'OFE-E2E-GUIA-01',
          titulo: 'Manual técnico descargable',
          es_gratuita: true,
          disponibilidad_comercial: 'pausada',
          version_scope: 'minor_updates',
        }),
      });
      assert.equal(offerRes.status, 200);

      // Estructura guiada mínima para familia descargable (introduccion + guia_uso)
      const structRes = await fetch(`${baseUrl}/api/operacion/recursos/estructura`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoDocumentId: recursoDocId,
          estructura: {
            version: 1,
            secciones: {
              introduccion: {
                titulo: 'Para qué sirve este manual',
                contenido: '<p>Permite evaluar rápidamente la humedad de la cama y corregir fugas de bebederos.</p>',
                objetivos: ['Aplicar prueba del puño en campo', 'Registrar zonas críticas de humedad'],
              },
              guia_uso: {
                titulo: 'Instrucciones paso a paso',
                contenido: '<p>Imprime la hoja de campo, recorre 4 cuadrantes y marca el nivel observado.</p>',
                pasos: ['Tomar muestra de viruta a 5 cm', 'Presionar 5 segundos', 'Registrar resultado'],
              },
              checklist: {
                titulo: 'Lista de verificación rápida',
                items: ['Revisar presión de niples', 'Airear cama compactada'],
              },
            },
          },
        }),
      });
      const structJson = await structRes.json();
      assert.equal(structRes.status, 200, `estructura descargable falló: ${JSON.stringify(structJson)}`);
      assert.equal(structJson.minimums.ok, true);

      // Transiciones y publicación activando la oferta automáticamente
      for (const payload of [
        { toState: 'revision_tecnica', observaciones: 'Envío técnica descargable' },
        { toState: 'revision_editorial', criteriosTecnicos: 'PDF y pasos revisados.', observaciones: 'Pasa a editorial' },
      ]) {
        const tr = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
          method: 'POST',
          headers: authHeaders,
          body: JSON.stringify({ action: 'transition_editorial', recursoDocumentId: recursoDocId, ...payload }),
        });
        assert.equal(tr.status, 200);
      }

      const pubRes = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Publicación descargable completa',
          activarOfertaAlPublicar: true,
        }),
      });
      const pubJson = await pubRes.json();
      assert.equal(pubRes.status, 200, `publicación descargable falló: ${JSON.stringify(pubJson)}`);
      assert.equal(pubJson.recurso.estado_editorial, 'publicado');
      assert.equal(pubJson.ofertaActivada, true);
      assert.equal(pubJson.readiness?.eligible, true);

      const publicRes = await fetch(`${baseUrl}/p/${slug}`);
      assert.equal(publicRes.status, 200);
      const publicHtml = await publicRes.text();
      assert.ok(publicHtml.includes('Manual práctico para control de humedad en cama'));
      assert.ok(publicHtml.includes('data-resource-section-tab'));
      assert.doesNotMatch(publicHtml, /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant)\b/);
    });

    test('E2E curso: programa, módulo, lección con herramienta nativa, bloqueo 4/4, publicación y vista en aula', async () => {
      const slug = 'curso-e2e-formulacion-racion';

      // 1. Crear programa en borrador -> auto-genera recurso, versión 1.0.0 y oferta pausada
      const progRes = await fetch(`${baseUrl}/api/operacion/cursos/programa`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'create',
          titulo: 'Formulación práctica de raciones en granja',
          slug,
          subtitulo: 'Ajuste diario por fase productiva',
          descripcion_corta: 'Aprende a balancear consumo diario y conversión alimenticia.',
          descripcion: '<p>Curso modular práctico con calculadora interactiva y reto semanal.</p>',
          modalidad: 'curso_asincrono',
          nivel: 'intermedio',
          nivel_acceso: 'L4_ruta',
          marcaDocumentId: 'marca-iwage-granja',
          estadoPublicacion: 'draft',
          requiere_pago: false,
        }),
      });
      const progJson = await progRes.json();
      assert.equal(progRes.status, 200, `creación programa falló: ${JSON.stringify(progJson)}`);
      const programaDocId = progJson.programa.documentId;
      const recursoDocId = progJson.linkedExpediente?.recurso?.documentId;
      assert.ok(programaDocId);
      assert.ok(recursoDocId, 'debe auto-generar recurso vinculado de tipo curso');
      assert.equal(progJson.linkedExpediente?.recurso?.tipo_recurso, 'curso');
      assert.equal(progJson.linkedExpediente?.oferta?.disponibilidad_comercial, 'pausada');

      // 2. Crear módulo y lección vacía inicial
      const modRes = await fetch(`${baseUrl}/api/operacion/cursos/modulos`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'create',
          programaDocumentId: programaDocId,
          titulo: 'Módulo 1 · Cálculo de ración diaria',
          descripcion: 'Fundamentos y uso de herramienta nativa',
        }),
      });
      const modJson = await modRes.json();
      assert.equal(modRes.status, 200, `creación módulo falló: ${JSON.stringify(modJson)}`);
      const moduloDocId = modJson.modulo.documentId;

      const lecSlug = 'leccion-calculo-racion-diaria';
      const lecRes = await fetch(`${baseUrl}/api/operacion/cursos/lecciones`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'create',
          moduloDocumentId: moduloDocId,
          titulo: 'Cómo calcular la ración diaria del lote',
          slug: lecSlug,
          duracion_minutos: 15,
          es_preview_gratis: true,
        }),
      });
      const lecJson = await lecRes.json();
      assert.equal(lecRes.status, 200, `creación lección falló: ${JSON.stringify(lecJson)}`);
      const leccionDocId = lecJson.leccion.documentId;

      // 3. Intentar publicar programa con lección incompleta -> 409 course_lessons_incomplete
      const progBlocked = await fetch(`${baseUrl}/api/operacion/cursos/programa`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'update',
          documentId: programaDocId,
          titulo: 'Formulación práctica de raciones en granja',
          slug,
          modalidad: 'curso_asincrono',
          nivel: 'intermedio',
          nivel_acceso: 'L4_ruta',
          marcaDocumentId: 'marca-iwage-granja',
          estadoPublicacion: 'published',
        }),
      });
      const progBlockedJson = await progBlocked.json();
      assert.equal(progBlocked.status, 409, 'no debe publicar programa si la lección no cumple 4/4 mínimos');
      assert.equal(progBlockedJson.code, 'course_lessons_incomplete');

      // 4. Completar licencia y publicar versión 1.0.0 del recurso vinculado, luego avanzar revisión técnica y editorial
      const updateCursoRecRes = await fetch(`${baseUrl}/api/operacion/recursos`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          documentId: recursoDocId,
          slug,
          titulo: 'Formulación práctica de raciones en granja',
          subtitulo: 'Ajuste diario por fase productiva',
          resumen: 'Aprende a balancear consumo diario y conversión alimenticia.',
          tipo_recurso: 'curso',
          modalidad_entrega: 'asincrono',
          marcaSlug: 'iwage_granja',
          estado_editorial: 'borrador',
          licencia_tipo: 'abierta_cc_by',
          madurez_tecnica: 'validado',
          momento_necesidad: 'aplicar',
          objetivo_aprendizaje: 'Calcular raciones diarias de alimento en granja.',
          resultado_observable: 'Registro semanal de conversión alimenticia.',
        }),
      });
      assert.equal(updateCursoRecRes.status, 200, 'actualización licencia curso debe responder 200');

      const cursoVerRes = await fetch(`${baseUrl}/api/operacion/recursos/versiones`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          recursoSlug: slug,
          semver: '1.0.0',
          titulo_version: 'Primera edición del curso',
          changelog: 'Versión inicial curso E2E',
          estado: 'publicada',
          es_vigente: true,
        }),
      });
      assert.equal(cursoVerRes.status, 200, 'versión publicada curso debe responder 200');

      await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_tecnica',
          observaciones: 'Envío curso E2E',
        }),
      });
      await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'revision_editorial',
          criteriosTecnicos: 'Validado con tabla de raciones.',
          observaciones: 'Aprobación técnica curso',
        }),
      });

      const gobBlocked = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Intento publicar curso antes de completar lección',
        }),
      });
      const gobBlockedJson = await gobBlocked.json();
      assert.equal(gobBlocked.status, 409);
      assert.equal(gobBlockedJson.code, 'course_lessons_incomplete');

      // 5. Guardar estructura completa de la lección (7 estaciones con mínimos 4/4 + herramienta nativa React biocorral_racion)
      const saveBlocksRes = await fetch(`${baseUrl}/api/operacion/cursos/lecciones/bloques`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          leccionDocumentId: leccionDocId,
          estructura: {
            version: 1,
            estaciones: {
              introduccion: {
                titulo: 'Propósito de la lección',
                contenido: '<p>Aprende a estimar cuántos kilos de alimento requiere tu lote según edad y peso objetivo.</p>',
                objetivos: ['Calcular ración diaria en kg', 'Estimar conversión semanal'],
              },
              capsula: {
                items: [
                  {
                    tipo: 'texto',
                    titulo: 'Fórmula práctica de ración',
                    contenido: '<p>Multiplica el número de aves activas por los gramos diarios recomendados y divide entre 1000.</p>',
                  },
                ],
              },
              herramienta: {
                activo: true,
                modo: 'nativa',
                herramienta_nativa: 'biocorral_racion',
                titulo: 'Calculadora de Ración y Conversión',
                descripcion: 'Simula consumo diario y semanal del lote.',
                instrucciones: 'Ingresa el número de aves y los gramos por ave para obtener los kilos necesarios.',
              },
              evaluacion: {
                activo: true,
                titulo: 'Comprobación rápida',
                modalidad: 'conceptos',
                puntaje_minimo: 70,
                preguntas: [
                  {
                    pregunta: 'Si tienes 100 aves con 110 g/día, ¿cuántos kg diarios consumes?',
                    opciones: ['11 kg/día', '110 kg/día'],
                    correcta: 0,
                    explicacion: '100 × 110 g = 11.000 g = 11 kg diarios.',
                  },
                ],
              },
              reto: {
                titulo: 'Reto en el galpón',
                desafio: '<p>Pesa las tolvas durante 3 días consecutivos y compara contra la meta.</p>',
                pasos: ['Contar aves activas', 'Calcular ración con la calculadora nativa', 'Registrar sobrante vespertino'],
              },
            },
          },
        }),
      });
      const saveBlocksJson = await saveBlocksRes.json();
      assert.equal(saveBlocksRes.status, 200, `guardar estructura lección falló: ${JSON.stringify(saveBlocksJson)}`);
      assert.equal(saveBlocksJson.minimums?.ok, true, 'lección debe cumplir 4/4 mínimos');

      // 6. Publicar programa y recurso activando oferta
      const progPubRes = await fetch(`${baseUrl}/api/operacion/cursos/programa`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'update',
          documentId: programaDocId,
          titulo: 'Formulación práctica de raciones en granja',
          slug,
          modalidad: 'curso_asincrono',
          nivel: 'intermedio',
          nivel_acceso: 'L4_ruta',
          marcaDocumentId: 'marca-iwage-granja',
          estadoPublicacion: 'published',
        }),
      });
      assert.equal(progPubRes.status, 200, 'programa completo debe publicar 200');

      const gobPubRes = await fetch(`${baseUrl}/api/operacion/recursos/gobernanza`, {
        method: 'POST',
        headers: authHeaders,
        body: JSON.stringify({
          action: 'transition_editorial',
          recursoDocumentId: recursoDocId,
          toState: 'publicado',
          criteriosPedagogicos: allGateCriteria,
          observaciones: 'Publicación curso completo E2E',
          activarOfertaAlPublicar: true,
        }),
      });
      const gobPubJson = await gobPubRes.json();
      assert.equal(gobPubRes.status, 200, `publicación recurso curso falló: ${JSON.stringify(gobPubJson)}`);
      assert.equal(gobPubJson.recurso.estado_editorial, 'publicado');
      assert.equal(gobPubJson.ofertaActivada, true);
      assert.equal(gobPubJson.readiness?.eligible, true);

      // 7. Verificar SSR en ficha pública /p/[slug], /aula/[programa]/[leccion] y modo embed
      const publicRes = await fetch(`${baseUrl}/p/${slug}`);
      assert.equal(publicRes.status, 200);
      const publicHtml = await publicRes.text();
      assert.ok(publicHtml.includes('Formulación práctica de raciones en granja'));
      assert.doesNotMatch(publicHtml, /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant)\b/);

      const aulaRes = await fetch(`${baseUrl}/aula/${slug}/${lecSlug}`);
      assert.equal(aulaRes.status, 200, 'lección gratuita preview en /aula debe renderizar 200');
      const aulaHtml = await aulaRes.text();
      assert.ok(aulaHtml.includes('Cómo calcular la ración diaria del lote'));
      assert.ok(aulaHtml.includes('Calculadora de Ración y Conversión'));
      assert.doesNotMatch(aulaHtml, /\b(KH-08|KH-09\.2|LTEM|D-PED-04|AccessGrant)\b/);

      const embedRes = await fetch(`${baseUrl}/aula/${slug}/${lecSlug}?embed=1`);
      assert.equal(embedRes.status, 200, 'modo ?embed=1 en /aula debe renderizar 200');
    });
  },
);
