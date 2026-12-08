import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import bcrypt from 'bcryptjs';

export const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
export const entryPath = join(appRoot, 'dist', 'server', 'entry.mjs');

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
      // GETDEL es atómico en Redis real; el magic link lo usa para consumo de un solo uso.
      if (cmd === 'GETDEL') {
        const key = args[1];
        if (!kv.has(key)) return sendBulk(null);
        const val = kv.get(key);
        kv.delete(key);
        return sendBulk(val);
      }
      // Contador de tasa de magic links: INCR + EXPIRE (el TTL no se expira en el mock, igual que SET EX).
      if (cmd === 'INCR') {
        const key = args[1];
        const next = Number(kv.get(key) || 0) + 1;
        kv.set(key, String(next));
        return send(`:${next}\r\n`);
      }
      if (cmd === 'EXPIRE' || cmd === 'TTL') {
        return send(kv.has(args[1]) ? ':1\r\n' : ':-2\r\n');
      }
      if (cmd === 'EVAL') {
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

function createInMemorySmtpServer() {
  const messages = [];

  const tcp = net.createServer((socket) => {
    let buffer = '';
    let inData = false;
    let dataBuffer = '';
    let current = { from: '', to: [] };

    function writeLine(line) {
      socket.write(`${line}\r\n`);
    }

    writeLine('220 e2e-smtp.local ESMTP');

    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      while (true) {
        const idx = buffer.indexOf('\r\n');
        if (idx === -1) break;
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 2);

        if (inData) {
          if (line === '.') {
            inData = false;
            messages.push({
              from: current.from,
              to: [...current.to],
              raw: dataBuffer,
            });
            dataBuffer = '';
            current = { from: '', to: [] };
            writeLine('250 2.0.0 Ok: queued');
          } else {
            dataBuffer += `${line.startsWith('..') ? line.slice(1) : line}\n`;
          }
          continue;
        }

        const upper = line.toUpperCase();
        if (upper.startsWith('EHLO') || upper.startsWith('HELO')) {
          writeLine('250-e2e-smtp.local');
          writeLine('250 AUTH PLAIN LOGIN');
        } else if (upper.startsWith('AUTH PLAIN')) {
          writeLine('235 2.7.0 Authentication successful');
        } else if (upper.startsWith('AUTH LOGIN')) {
          writeLine('334 VXNlcm5hbWU6');
        } else if (upper === 'ZTJlX3NtdHA=' || upper === 'ZTJlX3NtdHBfcGFzcw==' || (!upper.includes(' ') && !upper.startsWith('MAIL') && !upper.startsWith('RCPT') && !upper.startsWith('DATA') && !upper.startsWith('QUIT') && !upper.startsWith('NOOP') && !upper.startsWith('RSET'))) {
          writeLine('235 2.7.0 Authentication successful');
        } else if (upper.startsWith('MAIL FROM:')) {
          current.from = line.slice(10).trim();
          current.to = [];
          writeLine('250 2.1.0 Ok');
        } else if (upper.startsWith('RCPT TO:')) {
          current.to.push(line.slice(8).trim());
          writeLine('250 2.1.5 Ok');
        } else if (upper === 'DATA') {
          inData = true;
          dataBuffer = '';
          writeLine('354 End data with <CR><LF>.<CR><LF>');
        } else if (upper === 'RSET' || upper === 'NOOP') {
          if (upper === 'RSET') current = { from: '', to: [] };
          writeLine('250 2.0.0 Ok');
        } else if (upper === 'QUIT') {
          writeLine('221 2.0.0 Bye');
          socket.end();
        } else {
          writeLine('250 2.0.0 Ok');
        }
      }
    });
  });

  return { tcp, messages };
}

function createInMemoryQdrantServer() {
  const collections = new Map();
  const points = new Map(); // collection -> Map(id -> point)
  const requests = [];

  const server = http.createServer(async (req, res) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = urlObj.pathname;
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const rawBody = Buffer.concat(chunks).toString('utf8');
    let body = {};
    if (rawBody) {
      try {
        body = JSON.parse(rawBody);
      } catch {
        body = {};
      }
    }
    requests.push({ method: req.method, path: pathname, body });

    const sendJson = (code, payload) => {
      res.writeHead(code, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (req.method === 'GET' && pathname === '/collections') {
      return sendJson(200, {
        status: 'ok',
        result: { collections: Array.from(collections.keys()).map((name) => ({ name })) },
      });
    }

    const colMatch = pathname.match(/^\/collections\/([^/]+)$/);
    if (colMatch) {
      const colName = decodeURIComponent(colMatch[1]);
      if (req.method === 'GET') {
        if (!collections.has(colName)) return sendJson(404, { status: { error: 'Not found' } });
        const ptsMap = points.get(colName) || new Map();
        return sendJson(200, { status: 'ok', result: { points_count: ptsMap.size } });
      }
      if (req.method === 'PUT') {
        collections.set(colName, body || {});
        if (!points.has(colName)) points.set(colName, new Map());
        return sendJson(200, { status: 'ok', result: true });
      }
    }

    const indexMatch = pathname.match(/^\/collections\/([^/]+)\/index$/);
    if (indexMatch && req.method === 'PUT') {
      return sendJson(200, { status: 'ok', result: { status: 'completed' } });
    }

    const ptsMatch = pathname.match(/^\/collections\/([^/]+)\/points$/);
    if (ptsMatch && req.method === 'PUT') {
      const colName = decodeURIComponent(ptsMatch[1]);
      if (!points.has(colName)) return sendJson(404, { status: { error: 'Collection not found' } });
      const ptsMap = points.get(colName);
      for (const pt of Array.isArray(body?.points) ? body.points : []) {
        ptsMap.set(String(pt.id), pt);
      }
      return sendJson(200, { status: 'ok', result: { status: 'completed' } });
    }

    const delMatch = pathname.match(/^\/collections\/([^/]+)\/points\/delete$/);
    if (delMatch && req.method === 'POST') {
      const colName = decodeURIComponent(delMatch[1]);
      if (!points.has(colName)) return sendJson(404, { status: { error: 'Collection not found' } });
      const ptsMap = points.get(colName);
      const must = Array.isArray(body?.filter?.must) ? body.filter.must : [];
      for (const [id, pt] of ptsMap.entries()) {
        const matches = must.every((cond) => pt?.payload?.[cond.key] === cond?.match?.value);
        if (matches) ptsMap.delete(id);
      }
      return sendJson(200, { status: 'ok', result: { status: 'completed' } });
    }

    return sendJson(404, { status: { error: 'Not found' } });
  });

  return { server, collections, points, requests };
}

export function createInMemoryStrapiServer() {
  const reservasRequests = [];
  const processedGrantEvents = new Map();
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
    estudiantes: [],
    matriculas: [],
    'proyectos-usuario': [],
    'progresos-lecciones': [],
    'entregas-practicas': [],
    'contribuciones-comunidad': [],
    'concesiones-acceso': [],
    'derechos-acompanamiento': [],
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

    if (collection === 'ediciones-cohortes') {
      const progId = copy._programaDocId || extractDocId(copy.programa);
      if (progId) {
        copy.programa = store.programas.find((p) => p.documentId === progId) || null;
      }
      copy.matriculas = store.matriculas
        .filter((m) => m._edicionDocId === copy.documentId || extractDocId(m.edicion) === copy.documentId)
        .map((m) => hydrate('matriculas', m));
    }

    if (collection === 'matriculas') {
      const estId = copy._estudianteDocId || extractDocId(copy.estudiante);
      if (estId) {
        copy.estudiante = store.estudiantes.find((e) => e.documentId === estId) || copy.estudiante;
      }
      const progId = copy._programaDocId || extractDocId(copy.programa);
      if (progId) {
        copy.programa = store.programas.find((p) => p.documentId === progId) || copy.programa;
      }
    }

    if (collection === 'proyectos-usuario') {
      const estId = copy._estudianteDocId || extractDocId(copy.estudiante);
      if (estId) {
        copy.estudiante = store.estudiantes.find((e) => e.documentId === estId) || copy.estudiante;
      }
      // Strapi con populate: ['ruta_conocimiento'] devuelve la ruta sin sus hijos anidados.
      // Sin esta resolución, el filtro por ruta y el lookup de proyecto activo no casan.
      const rutaId = extractDocId(copy.ruta_conocimiento);
      if (rutaId) {
        const ruta = (store['rutas-conocimiento'] || []).find((rt) => rt.documentId === rutaId);
        if (ruta) {
          const { etapas: _etapas, ...shallow } = ruta;
          copy.ruta_conocimiento = shallow;
        }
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
    if (op === '$eqi') return String(actual ?? '').toLowerCase() === String(vals[0] ?? '').toLowerCase();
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

    if (pathname.startsWith('/mock-reservas')) {
      reservasRequests.push({
        method: req.method,
        path: pathname,
        headers: req.headers,
        body,
      });
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ ok: true, synced: true }));
      return;
    }

    const sendJson = (statusCode, payload) => {
      res.writeHead(statusCode, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(payload));
    };

    if (pathname === '/api/upload' && req.method === 'POST') {
      const id = ++seq;
      return sendJson(200, [
        {
          id,
          documentId: `upload-${id}`,
          url: '/images/cursos/col-espacios.webp',
          name: `muestra-p${id}.png`,
        },
      ]);
    }

    if (pathname === '/api/concesiones-acceso/procesar-evento' && req.method === 'POST') {
      const payload = body?.data && typeof body.data === 'object' ? body.data : body;
      const eventId = String(payload.eventId || '').trim();
      if (eventId && processedGrantEvents.has(eventId)) {
        const prev = processedGrantEvents.get(eventId);
        return sendJson(200, { ...prev, duplicate: true });
      }
      const slug =
        payload.recursoSlug ||
        payload.programaSlug ||
        payload.recursos?.[0]?.recursoSlug ||
        'recurso-e2e';
      const grantDocId = `con-${++seq}`;
      const grantCodigo = `GRT-E2E-${seq}`;
      const matriculaCodigo = `MAT-E2E-${seq}`;
      store['concesiones-acceso'].push({
        id: seq,
        documentId: grantDocId,
        codigo: grantCodigo,
        event_id: eventId || null,
        estado: 'activa',
        cliente_email: payload.cliente?.email || null,
        recurso_slug: slug,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        publishedAt: new Date().toISOString(),
      });
      const responsePayload = {
        ok: true,
        duplicate: false,
        ignoredOutOfOrder: false,
        reviewRequired: false,
        enrollmentStatus: String(payload.eventType || '').includes('revoke') ? 'revoked' : 'active',
        grantDocumentId: grantDocId,
        grantCodigo,
        matriculaCodigo,
        programaSlug: slug,
        programaTitulo: payload.programaTitulo || payload.recursoTitulo || slug,
        grants: [{ grantCodigo, recursoSlug: slug }],
      };
      if (eventId) processedGrantEvents.set(eventId, responsePayload);
      return sendJson(200, responsePayload);
    }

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

  return { server, store, reservasRequests };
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

export async function startIsolatedFormacionServer(options = {}) {
  const strapiSetup = createInMemoryStrapiServer();
  const mockStrapi = strapiSetup.server;
  const store = strapiSetup.store;
  const reservasRequests = strapiSetup.reservasRequests;
  const redisSetup = createInMemoryRedisServer();
  const mockRedis = redisSetup.tcp;
  const qdrant = createInMemoryQdrantServer();
  const smtp = options.enableSmtp ? createInMemorySmtpServer() : null;

  await new Promise((resolve) => mockStrapi.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => mockRedis.listen(0, '127.0.0.1', resolve));
  await new Promise((resolve) => qdrant.server.listen(0, '127.0.0.1', resolve));
  if (smtp) {
    await new Promise((resolve) => smtp.tcp.listen(0, '127.0.0.1', resolve));
  }

  const mockStrapiPort = mockStrapi.address().port;
  const mockRedisPort = mockRedis.address().port;
  const qdrantPort = qdrant.server.address().port;
  const smtpPort = smtp ? smtp.tcp.address().port : 0;
  const astroPort = await getFreePort();
  const tmpPrivateDir = fs.mkdtempSync(join(os.tmpdir(), 'formacion-e2e-priv-'));
  const adminUser = 'e2e_admin';
  const adminPass = `E2ePass_${crypto.randomBytes(6).toString('hex')}`;
  const adminHash = bcrypt.hashSync(adminPass, 8);

  const astroProc = spawn(process.execPath, [entryPath], {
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
      RESERVAS_SYNC_TOKEN: 'e2e-reservas-sync-token',
      REDIS_URL: `redis://127.0.0.1:${mockRedisPort}`,
      QDRANT_URL: `http://127.0.0.1:${qdrantPort}`,
      QDRANT_COLLECTION: 'e2e_conocimiento',
      PRIVATE_FILES_DIR: tmpPrivateDir,
      ADMIN_USER: adminUser,
      ADMIN_PASS_HASH: adminHash,
      OPERADORES_JSON: '',
      FORMACION_CACHE_SECRET: 'e2e-cache-secret',
      FORMACION_RESERVAS_HMAC_SECRET: 'e2e-hmac-secret',
      FORMACION_RESERVAS_SSO_SECRET: 'e2e-sso-secret',
      SMTP_HOST: smtp ? '127.0.0.1' : '',
      SMTP_PORT: smtp ? String(smtpPort) : '',
      SMTP_USER: smtp ? 'e2e_smtp' : '',
      SMTP_PASS: smtp ? 'e2e_smtp_pass' : '',
      SMTP_IGNORE_TLS: smtp ? 'true' : '',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  // Se recoge la salida del servidor para exponer degradados silenciosos (p. ej. warn de
  // correo fallido) y evitar que el buffer del pipe se sature bajo corridas completas.
  const serverLogs = [];
  astroProc.stdout.on('data', (c) => serverLogs.push(String(c)));
  astroProc.stderr.on('data', (c) => serverLogs.push(String(c)));

  const baseUrl = `http://127.0.0.1:${astroPort}`;
  await waitForServer(`${baseUrl}/api/health`);

  async function stop() {
    astroProc.kill('SIGTERM');
    await new Promise((resolve) => mockStrapi.close(resolve));
    await new Promise((resolve) => mockRedis.close(resolve));
    await new Promise((resolve) => qdrant.server.close(resolve));
    if (smtp) await new Promise((resolve) => smtp.tcp.close(resolve));
    fs.rmSync(tmpPrivateDir, { recursive: true, force: true });
  }

  return {
    baseUrl,
    store,
    // redisKv permite sembrar sesiones de portal (frm:session:<token>) antes de renderizar una
    // página autenticada: sin esto la única forma de probar un formulario de sesión sería el login
    // completo con correo mágico o HMAC.
    redisKv: redisSetup.kv,
    tmpPrivateDir,
    adminUser,
    adminPass,
    reservasRequests,
    smtpMessages: smtp ? smtp.messages : [],
    serverLogs,
    qdrant,
    stop,
  };
}
