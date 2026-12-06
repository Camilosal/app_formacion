import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { join } from 'node:path';
import { after, before, describe, test } from 'node:test';
import bcrypt from 'bcryptjs';

import { signCanonicalRequest, verifyCanonicalRequest } from '../src/lib/hmac.mjs';
import {
  applyEntitlementTransition,
  computeOperationIdempotencyKey,
  computeOperationPayloadHash,
} from '../src/lib/kh11-entitlements-core.mjs';
import { entryPath } from './helpers/e2e-isolated-harness.mjs';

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
    const f1 = m[1];
    const f2 = m[2];
    if (f2 === '$eq' && String(record?.[f1] ?? '') !== String(value)) return false;
  }
  return true;
}

function nextMondayUtcAt(hourUtc) {
  const d = new Date(Date.now() + 7 * 86400_000);
  const diff = (1 - d.getUTCDay() + 7) % 7 || 7;
  d.setUTCDate(d.getUTCDate() + diff);
  d.setUTCHours(hourUtc, 0, 0, 0);
  return d;
}

describe(
  'Adenda KH-11.10-R1 Pruebas reales: R1-11 disponibilidad/bloqueos, R1-12 booking-event idempotente y reinicio',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    const hmacSecret = 'adenda-hmac-secret';
    let redis;
    let strapiServer;
    let reservasServer;
    let astroProc;
    let baseUrl;
    let tmpPrivDir;
    let strapiPort;
    let reservasPort;
    let redisPort;

    const mondayMorning = nextMondayUtcAt(15); // 10:00 America/Bogota (Lunes)
    const mondayBlocked = nextMondayUtcAt(17); // 12:00 Bogota (Lunes bloqueado)
    const blockedExceptionDate = (() => {
      const t = new Date(mondayMorning);
      t.setUTCDate(t.getUTCDate() + 7);
      return t;
    })();
    const blockedDateKey = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Bogota',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(blockedExceptionDate);

    const strapiStore = {
      'recursos-conocimiento': [
        {
          documentId: 'rec-mel',
          slug: 'mentoria-mel',
          titulo: 'Mentoría Meliponas',
          modalidad_entrega: 'virtual',
          acompanamiento_json: { subtipo: 'mentoria', duracion_minutos: 60, modalidades: ['virtual'] },
        },
        {
          documentId: 'rec-otro',
          slug: 'taller-otro',
          titulo: 'Otro Recurso',
          modalidad_entrega: 'virtual',
          acompanamiento_json: { subtipo: 'mentoria', duracion_minutos: 60 },
        },
      ],
      'habilitaciones-especialistas': [
        {
          documentId: 'hab-camila',
          codigo: 'HAB-CAM',
          estado: 'activa',
          especialista_subject_key: 'esp:camila',
          prestador_operativo_id: 'prov-camila',
          zona_horaria: 'America/Bogota',
          modalidades_habilitadas_json: ['virtual'],
          subtipos_habilitados_json: ['mentoria'],
          recurso: { documentId: 'rec-mel' },
          capacidad_json: {
            zona_horaria: 'America/Bogota',
            buffer_antes_min: 10,
            buffer_despues_min: 10,
            capacidad_simultanea: 1,
            bloques_disponibilidad: [{ dia_semana: 1, hora_inicio: '09:00', hora_fin: '14:00' }],
            bloqueos: [
              {
                inicio_iso: mondayBlocked.toISOString(),
                fin_iso: new Date(mondayBlocked.getTime() + 60 * 60_000).toISOString(),
              },
            ],
            excepciones: [{ fecha: blockedDateKey, disponible: false }],
          },
        },
        {
          documentId: 'hab-otro-recurso',
          codigo: 'HAB-OTRO',
          estado: 'activa',
          especialista_subject_key: 'esp:luis',
          prestador_operativo_id: 'prov-otro-rec',
          zona_horaria: 'America/Bogota',
          modalidades_habilitadas_json: ['virtual'],
          subtipos_habilitados_json: ['mentoria'],
          recurso: { documentId: 'rec-otro' },
        },
      ],
      'derechos-acompanamiento': [
        {
          documentId: 'der-ana-ad',
          codigo: 'DER-ANA-AD',
          origen: 'pago_reservas',
          orden_id: 'ORD-AD-100',
          linea_id: 'L1',
          componente_id: 'C1',
          beneficiario_subject_key: 'usr:ana',
          tipo_derecho: 'paquete_sesiones',
          estado: 'activo',
          unidades_otorgadas: 4,
          unidades_disponibles: 4,
          unidades_retenidas: 0,
          unidades_comprometidas: 0,
          unidades_consumidas: 0,
          unidades_penalizadas: 0,
          unidades_revocadas: 0,
          unidades_expiradas: 0,
          _recursoDocId: 'rec-mel',
          condiciones_congeladas_json: { duracion_minutos: 60, min_notice_hours: 24, valor_unitario_minor: 5_000_000 },
        },
        {
          documentId: 'der-ana-exp',
          codigo: 'DER-ANA-EXP',
          origen: 'pago_reservas',
          orden_id: 'ORD-EXP-1',
          linea_id: 'L1',
          componente_id: 'C1',
          beneficiario_subject_key: 'usr:ana',
          tipo_derecho: 'sesion_individual',
          estado: 'activo',
          vigencia_hasta: '2025-01-01T00:00:00Z',
          unidades_otorgadas: 1,
          unidades_disponibles: 1,
          unidades_retenidas: 0,
          unidades_comprometidas: 0,
          unidades_consumidas: 0,
          unidades_penalizadas: 0,
          unidades_revocadas: 0,
          unidades_expiradas: 0,
          _recursoDocId: 'rec-mel',
          condiciones_congeladas_json: { duracion_minutos: 60 },
        },
      ],
      'movimientos-derechos': [
        { documentId: 'm0', _derechoDocId: 'der-ana-ad', idempotency_key: 'm0', operacion_id: 'otorgar', tipo_movimiento: 'otorgar', cantidad: 4 },
      ],
      'expedientes-acompanamiento': [],
    };

    const reservasMap = new Map();
    let resSeq = 1;
    let strSeq = 10;

    function hydrateDerecho(d) {
      return {
        ...d,
        recurso: strapiStore['recursos-conocimiento'].find((r) => r.documentId === d._recursoDocId) || null,
        movimientos: strapiStore['movimientos-derechos'].filter((m) => m._derechoDocId === d.documentId),
      };
    }

    async function launchAstro(port) {
      const proc = spawn(process.execPath, [entryPath], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          HOST: '127.0.0.1',
          PORT: String(port),
          NODE_ENV: 'production',
          APP_URL: `http://127.0.0.1:${port}`,
          STRAPI_URL: `http://127.0.0.1:${strapiPort}`,
          STRAPI_TOKEN: 'adenda-token',
          RESERVAS_API_URL: `http://127.0.0.1:${reservasPort}`,
          REDIS_URL: `redis://127.0.0.1:${redisPort}`,
          PRIVATE_FILES_DIR: tmpPrivDir,
          ADMIN_USER: 'ad_admin',
          ADMIN_PASS_HASH: bcrypt.hashSync('AdPass!', 6),
          FORMACION_RESERVAS_HMAC_SECRET: hmacSecret,
          KH11_BOOKING_ENABLED: 'true',
          KH11_RECORDING_PILOT_ENABLED: 'false',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      const url = `http://127.0.0.1:${port}`;
      for (let i = 0; i < 60; i += 1) {
        try {
          const r = await fetch(`${url}/api/health`);
          if (r.status > 0) return { proc, url };
        } catch {
          // retry
        }
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new Error('Astro no arrancó a tiempo');
    }

    before(async () => {
      redis = createMemoryRedis();
      await new Promise((r) => redis.tcp.listen(0, '127.0.0.1', r));
      redisPort = redis.tcp.address().port;
      redis.kv.set(
        'frm:session:tok-ana-ad',
        JSON.stringify({ estudianteDocumentId: 'est-ana', subjectKey: 'usr:ana', email: 'ana@ad.invalid', nombre: 'Ana', entitlements: [] }),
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

        const body = rawBody ? JSON.parse(rawBody) : {};
        if (body.action === 'reservar') {
          const codigo = `RAC-AD-${++resSeq}`;
          const rec = {
            documentId: `res-${resSeq}`,
            codigo,
            operacion_id: body.operacionId,
            derecho_id: body.derechoId,
            beneficiario_subject_key: body.beneficiarioSubjectKey,
            prestador_operativo_id: body.prestadorOperativoId,
            recurso_slug: body.recursoSlug,
            inicio_iso: body.inicioIso,
            fin_iso: body.finIso,
            modalidad: body.modalidad || 'virtual',
            meeting_url: `https://meet.jit.si/iwage-acomp-test-${resSeq}`,
            estado: 'confirmada',
            version_monotonica: 1,
          };
          reservasMap.set(codigo, rec);
          return send(200, { ok: true, reservation: rec });
        }
        if (body.action === 'listar') {
          const all = Array.from(reservasMap.values()).filter((r) =>
            body.beneficiarioSubjectKey ? r.beneficiario_subject_key === body.beneficiarioSubjectKey : r.prestador_operativo_id === body.prestadorOperativoId,
          );
          return send(200, { ok: true, reservations: all });
        }
        if (body.action === 'consultar') {
          const found = body.codigo
            ? reservasMap.get(body.codigo)
            : Array.from(reservasMap.values()).find((r) => r.operacion_id === body.operacionId);
          return found
            ? send(200, { ok: true, status: found.estado === 'confirmada' ? 'confirmed' : found.estado, reservation: found })
            : send(200, { ok: true, status: 'not_found', reservation: null });
        }
        return send(400, { ok: false, error: 'Unsupported' });
      });
      await new Promise((r) => reservasServer.listen(0, '127.0.0.1', r));
      reservasPort = reservasServer.address().port;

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
          if (!d) return send(404, { ok: false, code: 'entitlement_not_found' });
          const idKey = computeOperationIdempotencyKey(d.documentId, body.operacionId);
          const pHash = computeOperationPayloadHash({
            tipoMovimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            reservaRef: body.reservaRef || '',
            motivo: body.motivo || '',
          });
          const ex = strapiStore['movimientos-derechos'].find((m) => m.idempotency_key === idKey);
          if (ex) {
            if (ex.payload_hash !== pHash) return send(409, { ok: false, code: 'operation_payload_conflict' });
            return send(200, { ok: true, idempotentReplay: true, derecho: hydrateDerecho(d), movimiento: ex });
          }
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
        const hyd = (r) => (col === 'derechos-acompanamiento' ? hydrateDerecho(r) : { ...r });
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
      strapiPort = strapiServer.address().port;
      tmpPrivDir = fs.mkdtempSync(join(os.tmpdir(), 'kh11-ad-priv-'));

      const astroPort = await getFreePort();
      const launched = await launchAstro(astroPort);
      astroProc = launched.proc;
      baseUrl = launched.url;
    });

    after(async () => {
      if (astroProc) astroProc.kill('SIGTERM');
      if (strapiServer) await new Promise((r) => strapiServer.close(r));
      if (reservasServer) await new Promise((r) => reservasServer.close(r));
      if (redis?.tcp) await new Promise((r) => redis.tcp.close(r));
      if (tmpPrivDir) fs.rmSync(tmpPrivDir, { recursive: true, force: true });
    });

    async function callUserApi(body) {
      const r = await fetch(`${baseUrl}/api/mi-aprendizaje/acompanamiento`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: 'formacion_session=tok-ana-ad' },
        body: JSON.stringify(body),
      });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    }

    async function sendBookingEvent(payload) {
      const pathAndQuery = '/api/integrations/reservas/booking-event';
      const rawBody = JSON.stringify(payload);
      const sig = signCanonicalRequest({ secret: hmacSecret, method: 'POST', pathAndQuery, rawBody });
      const r = await fetch(`${baseUrl}${pathAndQuery}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-formacion-timestamp': sig.timestamp,
          'x-formacion-signature': sig.signature,
        },
        body: rawBody,
      });
      return { status: r.status, data: await r.json().catch(() => ({})) };
    }

    test('R1-11: rechaza prestador no habilitado para recurso, duración distinta, fuera de horario, bloqueo, excepción y vigencia', async () => {
      const sOk = mondayMorning.toISOString();
      const eOk = new Date(mondayMorning.getTime() + 60 * 60_000).toISOString();

      // 1. Prestador habilitado solo para OTRO recurso -> 403
      const wrongRec = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-otro-rec',
        inicioIso: sOk,
        finIso: eOk,
      });
      assert.equal(wrongRec.status, 403);
      assert.equal(wrongRec.data.code, 'specialist_not_eligible');

      // 2. Duración distinta de la contratada (90 min != 60 min) -> 422
      const wrongDur = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-camila',
        inicioIso: sOk,
        finIso: new Date(mondayMorning.getTime() + 90 * 60_000).toISOString(),
      });
      assert.equal(wrongDur.status, 422);
      assert.equal(wrongDur.data.code, 'invalid_booking_duration');

      // 3. Fuera de bloques horarios (ej. 22:00 Bogota = 03:00 UTC día siguiente) -> 422
      const lateStart = new Date(mondayMorning.getTime() + 12 * 3600_000);
      const outHours = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-camila',
        inicioIso: lateStart.toISOString(),
        finIso: new Date(lateStart.getTime() + 60 * 60_000).toISOString(),
      });
      assert.equal(outHours.status, 422);
      assert.equal(outHours.data.code, 'outside_specialist_availability');

      // 4. Franja bloqueada en capacidad_json.bloqueos -> 422 specialist_blocked_slot
      const blocked = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-camila',
        inicioIso: mondayBlocked.toISOString(),
        finIso: new Date(mondayBlocked.getTime() + 60 * 60_000).toISOString(),
      });
      assert.equal(blocked.status, 422);
      assert.equal(blocked.data.code, 'specialist_blocked_slot');

      // 5. Fecha con excepción de no disponibilidad -> 422 outside_specialist_availability
      const exc = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-camila',
        inicioIso: blockedExceptionDate.toISOString(),
        finIso: new Date(blockedExceptionDate.getTime() + 60 * 60_000).toISOString(),
      });
      assert.equal(exc.status, 422);
      assert.equal(exc.data.code, 'outside_specialist_availability');

      // 6. Derecho fuera de vigencia -> 409 entitlement_expired
      const exp = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-exp',
        prestadorOperativoId: 'prov-camila',
        inicioIso: sOk,
        finIso: eOk,
      });
      assert.equal(exp.status, 409);
      assert.equal(exp.data.code, 'entitlement_expired');
    });

    test('R1-12 + reinicio: evento durable prestación/cancelación especialista, no duplicación y recuperación tras reiniciar aplicación', async () => {
      const sOk = mondayMorning.toISOString();
      const eOk = new Date(mondayMorning.getTime() + 60 * 60_000).toISOString();

      // 1. Reservar 2 sesiones válidas (para probar cancelada_especialista en una y prestada en la otra)
      const r1 = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-camila',
        inicioIso: sOk,
        finIso: eOk,
      });
      assert.equal(r1.status, 200);
      const cod1 = r1.data.reservation.codigo;

      const s2 = new Date(mondayMorning.getTime() + 14 * 86400_000).toISOString();
      const e2 = new Date(Date.parse(s2) + 60 * 60_000).toISOString();
      const r2 = await callUserApi({
        action: 'reservar',
        derechoDocumentId: 'der-ana-ad',
        prestadorOperativoId: 'prov-camila',
        inicioIso: s2,
        finIso: e2,
      });
      assert.equal(r2.status, 200);
      const cod2 = r2.data.reservation.codigo;

      // Sembrar expediente previo para cod2 para verificar proyección pedagógica de reserva.prestada
      strapiStore['expedientes-acompanamiento'].push({
        documentId: 'exp-cod2',
        codigo: 'EXP-2',
        reserva_ref: cod2,
        beneficiario_subject_key: 'usr:ana',
        especialista_asignado_subject_key: 'esp:camila',
        estado_prestacion: 'preparacion',
        consumo_unidad_confirmado: false,
        competencia_emitida: false,
        auditoria_accesos_json: [],
      });

      // 2. Cancelación por especialista en cod1 -> restituye 1 unidad
      const evCancelEsp = await sendBookingEvent({
        eventId: 'bev-cancel-esp-1',
        eventType: 'reserva.cancelada_especialista',
        reservationCodigo: cod1,
        derechoId: 'der-ana-ad',
        beneficiarioSubjectKey: 'usr:ana',
        versionMonotonica: 2,
      });
      assert.equal(evCancelEsp.status, 200);
      assert.equal(evCancelEsp.data.ledgerOutcome.movement, 'restituir');
      const dAfterCancel = strapiStore['derechos-acompanamiento'].find((d) => d.documentId === 'der-ana-ad');
      assert.equal(dAfterCancel.unidades_disponibles, 3);
      assert.equal(dAfterCancel.unidades_comprometidas, 1);

      // 3. Evento prestada en cod2 -> consume 1 unidad y actualiza expediente sin emitir competencia
      const evPrest = await sendBookingEvent({
        eventId: 'bev-prestada-2',
        eventType: 'reserva.prestada',
        reservationCodigo: cod2,
        derechoId: 'der-ana-ad',
        beneficiarioSubjectKey: 'usr:ana',
        versionMonotonica: 2,
      });
      assert.equal(evPrest.status, 200);
      assert.equal(evPrest.data.ledgerOutcome.movement, 'consumir');
      assert.equal(evPrest.data.expedienteUpdated, true);
      const exp2 = strapiStore['expedientes-acompanamiento'].find((e) => e.reserva_ref === cod2);
      assert.equal(exp2.estado_prestacion, 'prestada');
      assert.equal(exp2.consumo_unidad_confirmado, true);
      assert.equal(exp2.competencia_emitida, false);

      // 4. Repetición de evento y evento fuera de orden no consumen de nuevo
      const evDup = await sendBookingEvent({
        eventId: 'bev-prestada-2',
        eventType: 'reserva.prestada',
        reservationCodigo: cod2,
        derechoId: 'der-ana-ad',
        beneficiarioSubjectKey: 'usr:ana',
        versionMonotonica: 2,
      });
      assert.equal(evDup.status, 200);
      assert.equal(evDup.data.duplicate, true);
      assert.equal(dAfterCancel.unidades_consumidas, 1);

      // 5. Reinicio completo del servidor Astro sobre el mismo Redis + Strapi + Reservas persistente
      astroProc.kill('SIGTERM');
      await new Promise((r) => setTimeout(r, 300));
      const newPort = await getFreePort();
      const restarted = await launchAstro(newPort);
      astroProc = restarted.proc;
      baseUrl = restarted.url;

      const getAfterRestart = await fetch(`${baseUrl}/api/mi-aprendizaje/acompanamiento`, {
        headers: { Cookie: 'formacion_session=tok-ana-ad' },
      });
      assert.equal(getAfterRestart.status, 200);
      const stateJson = await getAfterRestart.json();
      assert.equal(stateJson.syncStatus, 'ok');
      assert.ok(stateJson.sesiones.some((s) => s.reservaId === cod2));

      // Reenvío del evento tras reinicio sigue siendo idempotente
      const evAfterRestart = await sendBookingEvent({
        eventId: 'bev-prestada-2',
        eventType: 'reserva.prestada',
        reservationCodigo: cod2,
        derechoId: 'der-ana-ad',
        beneficiarioSubjectKey: 'usr:ana',
        versionMonotonica: 2,
      });
      assert.equal(evAfterRestart.status, 200);
      assert.equal(evAfterRestart.data.duplicate, true);
      assert.equal(dAfterCancel.unidades_consumidas, 1);
    });
  },
);
