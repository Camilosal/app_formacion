import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';
import { chromium } from 'playwright';

import { verifyCanonicalRequest } from '../src/lib/hmac.mjs';
import {
  applyEntitlementTransition,
  computeOperationIdempotencyKey,
  computeOperationPayloadHash,
} from '../src/lib/kh11-entitlements-core.mjs';
import { entryPath } from './helpers/e2e-isolated-harness.mjs';

function resolveChromiumPath() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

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
          if (pos >= buf.length || buf[pos] !== 36) { incomplete = true; break; }
          const lenCr = buf.indexOf('\r\n', pos);
          if (lenCr === -1) { incomplete = true; break; }
          const byteLen = Number(buf.slice(pos + 1, lenCr).toString('utf8'));
          pos = lenCr + 2;
          if (pos + byteLen + 2 > buf.length) { incomplete = true; break; }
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

function matchFilters(record, searchParams) {
  for (const [key, value] of searchParams.entries()) {
    const m = key.match(/^filters\[([^\]]+)\](?:\[([^\]]+)\])?$/);
    if (!m) continue;
    if (m[2] === '$eq' && String(record?.[m[1]] ?? '') !== String(value)) return false;
  }
  return true;
}

function toDatetimeLocalValue(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

describe(
  'Adenda R1-13 Playwright (2 identidades + aislamiento + fallo recuperable)',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    const hmacSecret = 'pw-r13-hmac-secret';
    let redis;
    let strapiServer;
    let reservasServer;
    let astroProc;
    let baseUrl;
    let tmpPrivDir;
    let browser;
    let reservasDegraded = false;

    const reservasMap = new Map();
    let resSeq = 1;
    let strSeq = 10;

    const strapiStore = {
      'recursos-conocimiento': [
        {
          documentId: 'rec-pw-1',
          slug: 'mentoria-pw',
          titulo: 'Mentoría Técnica de Campo',
          modalidad_entrega: 'virtual',
          marca: { documentId: 'm1', slug: 'iwage_granja' },
          acompanamiento_json: { subtipo: 'mentoria', duracion_minutos: 60, modalidades: ['virtual'] },
        },
      ],
      'habilitaciones-especialistas': [
        {
          documentId: 'hab-camila',
          codigo: 'HAB-CAM-PW',
          estado: 'activa',
          especialista_subject_key: 'esp:camila',
          prestador_operativo_id: 'prov-camila',
          zona_horaria: 'America/Bogota',
          modalidades_habilitadas_json: ['virtual'],
          subtipos_habilitados_json: ['mentoria'],
          recurso: { documentId: 'rec-pw-1' },
          perfil_productor: { nombre_publico: 'Camila Gómez' },
        },
      ],
      'derechos-acompanamiento': [
        {
          documentId: 'der-pw-ana',
          codigo: 'DER-PW-ANA',
          origen: 'pago_reservas',
          orden_id: 'ORD-PW-1',
          linea_id: 'L1',
          componente_id: 'C1',
          beneficiario_subject_key: 'usr:ana',
          tipo_derecho: 'paquete_sesiones',
          estado: 'activo',
          unidades_otorgadas: 3,
          unidades_disponibles: 3,
          unidades_retenidas: 0,
          unidades_comprometidas: 0,
          unidades_consumidas: 0,
          unidades_penalizadas: 0,
          unidades_revocadas: 0,
          unidades_expiradas: 0,
          _recursoDocId: 'rec-pw-1',
          condiciones_congeladas_json: { duracion_minutos: 60, min_notice_hours: 0 },
        },
      ],
      'movimientos-derechos': [
        { documentId: 'm0', _derechoDocId: 'der-pw-ana', idempotency_key: 'm0', operacion_id: 'otorgar', tipo_movimiento: 'otorgar', cantidad: 3 },
      ],
      'expedientes-acompanamiento': [],
      'registros-editoriales': [],
    };

    function hydrateDerecho(d) {
      return {
        ...d,
        recurso: strapiStore['recursos-conocimiento'].find((r) => r.documentId === d._recursoDocId) || null,
        movimientos: strapiStore['movimientos-derechos'].filter((m) => m._derechoDocId === d.documentId),
      };
    }

    before(async () => {
      redis = createMemoryRedis();
      await new Promise((r) => redis.tcp.listen(0, '127.0.0.1', r));
      const redisPort = redis.tcp.address().port;

      const putPortal = (tok, sk, name) =>
        redis.kv.set(
          `frm:session:${tok}`,
          JSON.stringify({ estudianteDocumentId: `est-${sk}`, subjectKey: sk, email: `${sk}@pw.invalid`, nombre: name, entitlements: [] }),
        );
      putPortal('tok-pw-ana-1', 'usr:ana', 'Ana Sofía');
      putPortal('tok-pw-ana-2', 'usr:ana', 'Ana Sofía');
      putPortal('tok-pw-beto', 'usr:beto', 'Beto Ajeno');
      putPortal('tok-pw-camila', 'esp:camila', 'Camila Gómez');
      redis.kv.set(
        'frm:admin_session:tok-pw-op-camila',
        JSON.stringify({
          username: 'esp_camila',
          role: 'operador',
          editorialRoles: ['instructor'],
          marcas: ['iwage_granja'],
          programas: [],
          canReviewEvidencias: true,
          subjectKey: 'esp:camila',
          prestadorOperativoId: 'prov-camila',
        }),
      );

      reservasServer = http.createServer(async (req, res) => {
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        const send = (status, data) => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(data));
        };
        const sig = verifyCanonicalRequest({
          secret: hmacSecret,
          method: req.method,
          pathAndQuery: `${urlObj.pathname}${urlObj.search}`,
          rawBody,
          timestampHeader: req.headers['x-formacion-timestamp'],
          signatureHeader: req.headers['x-formacion-signature'],
        });
        if (!sig.ok) return send(401, { ok: false, error: sig.reason });

        if (reservasDegraded) {
          return send(503, { ok: false, error: 'Servicio de agenda en mantenimiento temporal' });
        }

        const body = rawBody ? JSON.parse(rawBody) : {};
        if (body.action === 'reservar') {
          const codigo = `RAC-PW-${++resSeq}`;
          const rec = {
            documentId: `res-pw-${resSeq}`,
            codigo,
            operacion_id: body.operacionId,
            derecho_id: body.derechoId,
            beneficiario_subject_key: body.beneficiarioSubjectKey,
            prestador_operativo_id: body.prestadorOperativoId,
            recurso_slug: body.recursoSlug,
            inicio_iso: body.inicioIso,
            fin_iso: body.finIso,
            modalidad: body.modalidad || 'virtual',
            meeting_url: `https://meet.jit.si/iwage-acomp-pw-${resSeq}`,
            estado: 'confirmada',
            version_monotonica: 1,
          };
          reservasMap.set(codigo, rec);
          return send(200, { ok: true, reservation: rec });
        }
        if (body.action === 'listar') {
          const list = Array.from(reservasMap.values()).filter((r) =>
            body.beneficiarioSubjectKey ? r.beneficiario_subject_key === body.beneficiarioSubjectKey : r.prestador_operativo_id === body.prestadorOperativoId,
          );
          return send(200, { ok: true, reservations: list });
        }
        if (body.action === 'consultar') {
          const f = body.codigo
            ? reservasMap.get(body.codigo)
            : Array.from(reservasMap.values()).find((r) => r.operacion_id === body.operacionId);
          return f
            ? send(200, { ok: true, status: f.estado === 'confirmada' || f.estado === 'reprogramada' ? 'confirmed' : f.estado, reservation: f })
            : send(200, { ok: true, status: 'not_found', reservation: null });
        }
        if (body.action === 'reprogramar') {
          const f = reservasMap.get(body.codigo);
          if (!f) return send(404, { ok: false, error: 'No encontrada' });
          f.inicio_iso = body.nuevoInicioIso;
          f.fin_iso = body.nuevoFinIso;
          f.estado = 'reprogramada';
          f.version_monotonica += 1;
          f.meeting_url = `https://meet.jit.si/iwage-acomp-pw-rot-${f.version_monotonica}`;
          return send(200, { ok: true, reservation: f });
        }
        return send(400, { ok: false, error: 'Unsupported' });
      });
      await new Promise((r) => reservasServer.listen(0, '127.0.0.1', r));
      const reservasPort = reservasServer.address().port;

      strapiServer = http.createServer(async (req, res) => {
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const raw = Buffer.concat(chunks).toString('utf8');
        const body = raw ? JSON.parse(raw) : {};
        const send = (status, payload) => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        };

        if (urlObj.pathname === '/api/derechos-acompanamiento/operar' && req.method === 'POST') {
          const d = strapiStore['derechos-acompanamiento'].find((x) => x.documentId === body.derechoDocumentId);
          if (!d) return send(404, { ok: false });
          const idKey = computeOperationIdempotencyKey(d.documentId, body.operacionId);
          const pHash = computeOperationPayloadHash({
            tipoMovimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            reservaRef: body.reservaRef || '',
            motivo: body.motivo || '',
          });
          const ex = strapiStore['movimientos-derechos'].find((m) => m.idempotency_key === idKey);
          if (ex) return send(200, { ok: true, idempotentReplay: true, derecho: hydrateDerecho(d), movimiento: ex });
          const prevMovs = strapiStore['movimientos-derechos'].filter((m) => m._derechoDocId === d.documentId);
          const tr = applyEntitlementTransition(d, {
            tipoMovimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            movimientos: prevMovs,
            operacionId: body.operacionId,
            reservaRef: body.reservaRef || '',
            metadataJson: body.metadataJson || null,
          });
          if (!tr.ok) return send(409, { ok: false, code: tr.code, error: tr.error });
          Object.assign(d, tr.patch);
          const mov = {
            documentId: `mov-${++strSeq}`,
            _derechoDocId: d.documentId,
            idempotency_key: idKey,
            operacion_id: body.operacionId,
            tipo_movimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            payload_hash: pHash,
            reserva_ref: body.reservaRef || null,
            metadata_json: body.metadataJson || null,
          };
          strapiStore['movimientos-derechos'].push(mov);
          return send(200, { ok: true, idempotentReplay: false, derecho: hydrateDerecho(d), movimiento: mov });
        }

        const m = urlObj.pathname.match(/^\/api\/([a-z0-9-]+)(?:\/([^/]+))?$/);
        if (!m) return send(404, { data: null });
        const [, col, id] = m;
        const list = strapiStore[col] || [];
        const hyd = (r) => {
          if (col === 'derechos-acompanamiento') return hydrateDerecho(r);
          if (col === 'expedientes-acompanamiento') {
            return {
              ...r,
              recurso: strapiStore['recursos-conocimiento'].find((x) => x.documentId === (r.recurso || 'rec-pw-1')) || null,
            };
          }
          return { ...r };
        };
        if (req.method === 'GET' && !id) {
          const out = list.map(hyd).filter((r) => matchFilters(r, urlObj.searchParams));
          return send(200, { data: out, meta: { pagination: { total: out.length } } });
        }
        if (req.method === 'GET' && id) {
          const f = list.find((r) => r.documentId === id);
          return f ? send(200, { data: hyd(f) }) : send(404, { data: null });
        }
        if (req.method === 'POST' && !id) {
          const rec = { documentId: `${col.slice(0, 3)}-${++strSeq}`, ...(body.data || {}) };
          if (!strapiStore[col]) strapiStore[col] = [];
          strapiStore[col].push(rec);
          return send(200, { data: hyd(rec) });
        }
        if (req.method === 'PUT' && id) {
          const f = list.find((r) => r.documentId === id);
          if (!f) return send(404, { data: null });
          Object.assign(f, body.data || {});
          return send(200, { data: hyd(f) });
        }
        return send(405, { error: 'method_not_allowed' });
      });
      await new Promise((r) => strapiServer.listen(0, '127.0.0.1', r));
      const strapiPort = strapiServer.address().port;
      const astroPort = await getFreePort();
      tmpPrivDir = fs.mkdtempSync(join(os.tmpdir(), 'kh11-pw-priv-'));

      astroProc = spawn(process.execPath, [entryPath], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          HOST: '127.0.0.1',
          PORT: String(astroPort),
          NODE_ENV: 'production',
          APP_URL: `http://127.0.0.1:${astroPort}`,
          STRAPI_URL: `http://127.0.0.1:${strapiPort}`,
          STRAPI_TOKEN: 'pw-token',
          RESERVAS_API_URL: `http://127.0.0.1:${reservasPort}`,
          REDIS_URL: `redis://127.0.0.1:${redisPort}`,
          PRIVATE_FILES_DIR: tmpPrivDir,
          ADMIN_USER: 'pw_admin',
          ADMIN_PASS_HASH: bcrypt.hashSync('PwPass!', 6),
          FORMACION_RESERVAS_HMAC_SECRET: hmacSecret,
          KH11_BOOKING_ENABLED: 'true',
          KH11_RECORDING_PILOT_ENABLED: 'false',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      baseUrl = `http://127.0.0.1:${astroPort}`;
      for (let i = 0; i < 60; i += 1) {
        try {
          const r = await fetch(`${baseUrl}/api/health`);
          if (r.status > 0) break;
        } catch {
          // retry
        }
        await new Promise((r) => setTimeout(r, 150));
      }

      const executablePath = resolveChromiumPath();
      browser = await chromium.launch({
        headless: true,
        ...(executablePath ? { executablePath } : {}),
        args: ['--no-sandbox', '--disable-dev-shm-usage'],
      });
    });

    after(async () => {
      if (browser) await browser.close().catch(() => {});
      if (astroProc) astroProc.kill('SIGTERM');
      if (strapiServer) await new Promise((r) => strapiServer.close(r));
      if (reservasServer) await new Promise((r) => reservasServer.close(r));
      if (redis?.tcp) await new Promise((r) => redis.tcp.close(r));
      if (tmpPrivDir) fs.rmSync(tmpPrivDir, { recursive: true, force: true });
    });

    test('Playwright 2 identidades: reserva persiste tras recarga/re-login, especialista sin expediente previo prepara acuerdos y Jitsi rota al reprogramar', async () => {
      const origin = new URL(baseUrl);

      // Contexto 1: Beneficiaria Ana agenda en una franja abierta ahora (dentro de ventana -15m..+45m para habilitar enlace Jitsi!)
      const nowStart = new Date(Date.now() + 5 * 60_000);
      const nowEnd = new Date(nowStart.getTime() + 60 * 60_000);
      const ctxAna = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctxAna.addCookies([
        { name: 'formacion_session', value: 'tok-pw-ana-1', domain: origin.hostname, path: '/' },
      ]);
      const pageAna = await ctxAna.newPage();
      await pageAna.goto(`${baseUrl}/mi-aprendizaje/acompanamiento`, { waitUntil: 'networkidle' });

      await pageAna.fill('.acomp-book-form input[name="inicioLocal"]', toDatetimeLocalValue(nowStart));
      await pageAna.fill('.acomp-book-form input[name="finLocal"]', toDatetimeLocalValue(nowEnd));
      await Promise.all([
        pageAna.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }),
        pageAna.click('.acomp-book-form button[type="submit"]'),
      ]);

      // Confirmar que tras la recarga aparece la sesión y su enlace Jitsi activo en ventana
      const jitsiHrefInitial = await pageAna.locator('a[href^="https://meet.jit.si/"]').first().getAttribute('href');
      assert.ok(jitsiHrefInitial, 'Debe mostrarse el enlace Jitsi inicial dentro de la ventana');

      // Recarga explícita
      await pageAna.reload({ waitUntil: 'networkidle' });
      assert.equal(await pageAna.locator('a[href^="https://meet.jit.si/"]').count(), 1);

      // Cerrar sesión/contexto y autenticarse nuevamente con otro token de Ana -> sesión sigue persistente
      await ctxAna.close();
      const ctxAnaRelogin = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctxAnaRelogin.addCookies([
        { name: 'formacion_session', value: 'tok-pw-ana-2', domain: origin.hostname, path: '/' },
      ]);
      const pageAna2 = await ctxAnaRelogin.newPage();
      await pageAna2.goto(`${baseUrl}/mi-aprendizaje/acompanamiento`, { waitUntil: 'networkidle' });
      assert.equal(await pageAna2.locator('a[href^="https://meet.jit.si/"]').count(), 1);

      // Contexto 2: Especialista Camila entra a /operacion/acompanamientos y ve la reserva asignada SIN expediente previo
      const ctxCamila = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctxCamila.addCookies([
        { name: 'formacion_session', value: 'tok-pw-camila', domain: origin.hostname, path: '/' },
        { name: 'formacion_op_session', value: 'tok-pw-op-camila', domain: origin.hostname, path: '/' },
      ]);
      const pageCamila = await ctxCamila.newPage();
      await pageCamila.goto(`${baseUrl}/operacion/acompanamientos`, { waitUntil: 'networkidle' });

      const unassignedCount = await pageCamila.locator('article[data-assigned-reserva]').count();
      assert.equal(unassignedCount, 1, 'Camila debe ver la reserva asignada sin expediente previo');

      await pageCamila.fill('.exp-prepare-form input[name="objetivo"]', 'Diagnóstico de cría');
      await pageCamila.fill('.exp-prepare-form input[name="alcance"]', 'Sesión práctica 60 min');
      await pageCamila.fill('.exp-prepare-form input[name="acuerdoCompartido"]', 'Instalar termohigrómetro calibrado');
      await pageCamila.fill('.exp-prepare-form textarea[name="notasRestringidas"]', 'SOLO_ESPECIALISTA_CONFIDENCIAL');
      await Promise.all([
        pageCamila.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }),
        pageCamila.click('.exp-prepare-form button[type="submit"]'),
      ]);

      // Ahora el expediente creado aparece en Studio con la reserva ya vinculada
      assert.equal(await pageCamila.locator('article[data-reserva-ref]').count(), 1);

      // Ana recarga y visualiza el acuerdo compartido, pero JAMÁS la nota privada restringida
      await pageAna2.reload({ waitUntil: 'networkidle' });
      const anaHtml = await pageAna2.content();
      assert.match(anaHtml, /Instalar termohigrómetro calibrado/);
      assert.doesNotMatch(anaHtml, /SOLO_ESPECIALISTA_CONFIDENCIAL/);

      // Ana reprograma a una nueva franja cercana (+10m) -> enlace Jitsi debe rotar a la versión activa
      const reschStart = new Date(Date.now() + 10 * 60_000);
      const reschEnd = new Date(reschStart.getTime() + 60 * 60_000);
      await pageAna2.fill('.acomp-reschedule-form input[name="nuevoInicioLocal"]', toDatetimeLocalValue(reschStart));
      await pageAna2.fill('.acomp-reschedule-form input[name="nuevoFinLocal"]', toDatetimeLocalValue(reschEnd));
      await Promise.all([
        pageAna2.waitForNavigation({ waitUntil: 'networkidle', timeout: 15000 }),
        pageAna2.click('.acomp-reschedule-form button[type="submit"]'),
      ]);

      const jitsiHrefRotated = await pageAna2.locator('a[href^="https://meet.jit.si/"]').first().getAttribute('href');
      assert.ok(jitsiHrefRotated);
      assert.notEqual(jitsiHrefRotated, jitsiHrefInitial, 'El enlace Jitsi debe corresponder a la nueva versión reprogramada');

      // Contexto 3: Beto (ajeno) NO ve ninguna sesión de Ana
      const ctxBeto = await browser.newContext({ viewport: { width: 1280, height: 800 } });
      await ctxBeto.addCookies([
        { name: 'formacion_session', value: 'tok-pw-beto', domain: origin.hostname, path: '/' },
      ]);
      const pageBeto = await ctxBeto.newPage();
      await pageBeto.goto(`${baseUrl}/mi-aprendizaje/acompanamiento`, { waitUntil: 'networkidle' });
      const betoHtml = await pageBeto.content();
      assert.doesNotMatch(betoHtml, /Instalar termohigrómetro calibrado/);
      assert.equal(await pageBeto.locator('a[href^="https://meet.jit.si/"]').count(), 0);

      // Simular fallo temporal de Reservas -> ambas vistas muestran alerta recuperable visible (no silenciosa)
      reservasDegraded = true;
      await pageAna2.reload({ waitUntil: 'networkidle' });
      assert.equal(await pageAna2.locator('#sync-degraded-alert').isVisible(), true);
      await pageCamila.reload({ waitUntil: 'networkidle' });
      assert.equal(await pageCamila.locator('#specialist-sync-degraded').isVisible(), true);

      await ctxAnaRelogin.close();
      await ctxCamila.close();
      await ctxBeto.close();
    });
  },
);
