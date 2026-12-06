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

import { verifyCanonicalRequest } from '../src/lib/hmac.mjs';
import {
  applyEntitlementTransition,
  computeOperationIdempotencyKey,
  computeOperationPayloadHash,
  validateMovementCorrelation,
} from '../src/lib/kh11-entitlements-core.mjs';
import {
  evaluatePriorRightsRecognition,
  KH11_ROUTE_EXTENSION_SCHEMA_VERSION,
} from '../src/lib/kh11-extensibility-contract.mjs';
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
        const opts = args.slice(3).map((x) => x.toUpperCase());
        if (opts.includes('NX') && kv.has(args[1])) return sendBulk(null);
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

function matchFilters(record, searchParams) {
  for (const [key, value] of searchParams.entries()) {
    const m = key.match(/^filters\[([^\]]+)\](?:\[([^\]]+)\])?(?:\[([^\]]+)\])?$/);
    if (!m) continue;
    const f1 = m[1];
    const f2 = m[2];
    const f3 = m[3];
    if (f3 === '$eq' && f2) {
      if ((record?.[f1]?.[f2] ?? null) !== value) return false;
      continue;
    }
    if (f2 === '$eq') {
      if (String(record?.[f1] ?? '') !== String(value)) return false;
      continue;
    }
    if (f2 === '$eqi') {
      if (String(record?.[f1] ?? '').toLowerCase() !== String(value).toLowerCase()) return false;
      continue;
    }
  }
  return true;
}

describe(
  'KH-11.10-R1 Pruebas de endpoints reales (HTTP sobre dist/server/entry.mjs)',
  { skip: !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false },
  () => {
    const hmacSecret = 'r1-endpoints-hmac-secret';
    let redis;
    let strapiServer;
    let reservasServer;
    let astroProc;
    let baseUrl;
    let tmpPrivDir;

    // Estado de inyección de fallos para probar recuperación
    const faultHooks = {
      rejectLedgerOpPrefixes: new Set(),
      rejectBookingOpPrefixes: new Set(),
    };

    const strapiStore = {
      'marcas-origen': [{ id: 1, documentId: 'marca-1', slug: 'iwage_granja', nombre: 'Iwagé Granja' }],
      'recursos-conocimiento': [
        {
          id: 10,
          documentId: 'rec-ment-1',
          slug: 'mentoria-meliponas',
          titulo: 'Mentoría Meliponas',
          modalidad_entrega: 'virtual',
          acompanamiento_json: { subtipo: 'mentoria', duracion_minutos: 60, modalidades: ['virtual'] },
          marca: { documentId: 'marca-1', slug: 'iwage_granja' },
        },
      ],
      'habilitaciones-especialistas': [
        {
          id: 20,
          documentId: 'hab-camila',
          codigo: 'HAB-CAM',
          estado: 'activa',
          especialista_subject_key: 'esp:camila',
          prestador_operativo_id: 'prov-camila',
          zona_horaria: 'America/Bogota',
          modalidades_habilitadas_json: ['virtual'],
          subtipos_habilitados_json: ['mentoria'],
          recurso: { documentId: 'rec-ment-1' },
          capacidad_json: { buffer_antes_min: 10, buffer_despues_min: 10, capacidad_simultanea: 1 },
        },
        {
          id: 21,
          documentId: 'hab-susp',
          codigo: 'HAB-SUSP',
          estado: 'suspendida',
          especialista_subject_key: 'esp:carlos',
          prestador_operativo_id: 'prov-susp',
          modalidades_habilitadas_json: ['virtual'],
          subtipos_habilitados_json: ['mentoria'],
          recurso: { documentId: 'rec-ment-1' },
        },
      ],
      'derechos-acompanamiento': [],
      'movimientos-derechos': [],
      'expedientes-acompanamiento': [],
      'proyectos-usuario': [
        { documentId: 'proy-ana', codigo: 'PRY-ANA', subject_key: 'usr:ana', titulo: 'Meliponario Ana' },
        { documentId: 'proy-beto', codigo: 'PRY-BETO', subject_key: 'usr:beto', titulo: 'Finca Beto' },
      ],
      'hitos-proyecto': [
        {
          documentId: 'hito-ana',
          codigo: 'HIT-ANA',
          subject_key: 'usr:ana',
          titulo: 'Hito 1 Ana',
          proyecto: { documentId: 'proy-ana', subject_key: 'usr:ana' },
        },
        {
          documentId: 'hito-beto',
          codigo: 'HIT-BETO',
          subject_key: 'usr:beto',
          titulo: 'Hito 1 Beto',
          proyecto: { documentId: 'proy-beto', subject_key: 'usr:beto' },
        },
      ],
      'entregas-practicas': [
        { documentId: 'ent-ana', subject_key: 'usr:ana', proyecto_usuario: { documentId: 'proy-ana', subject_key: 'usr:ana' } },
        { documentId: 'ent-beto', subject_key: 'usr:beto', proyecto_usuario: { documentId: 'proy-beto', subject_key: 'usr:beto' } },
      ],
      'contribuciones-comunidad': [],
      'registros-editoriales': [],
    };

    const reservasMap = new Map();
    let resSeq = 100;
    let strapiSeq = 100;

    function hydrateDerecho(d) {
      const movs = strapiStore['movimientos-derechos'].filter((m) => m._derechoDocId === d.documentId);
      const rec = strapiStore['recursos-conocimiento'].find((r) => r.documentId === d._recursoDocId) || d.recurso || null;
      return { ...d, recurso: rec, movimientos: movs };
    }

    before(async () => {
      const startSoon = new Date(Date.now() + 2 * 3600_000).toISOString();
      const endSoon = new Date(Date.now() + 3 * 3600_000).toISOString();
      const startFar = new Date(Date.now() + 72 * 3600_000).toISOString();
      const endFar = new Date(Date.now() + 73 * 3600_000).toISOString();

      // Derechos iniciales: Ana (5 unidades con 2 reservas confirmadas iniciales) y Beto (2 unidades)
      strapiStore['derechos-acompanamiento'].push(
        {
          id: 1,
          documentId: 'der-ana-1',
          codigo: 'DER-ANA-1',
          origen: 'pago_reservas',
          orden_id: 'ORD-A1',
          linea_id: 'L1',
          componente_id: 'C1',
          beneficiario_subject_key: 'usr:ana',
          tipo_derecho: 'paquete_sesiones',
          estado: 'activo',
          unidades_otorgadas: 6,
          unidades_disponibles: 3,
          unidades_retenidas: 0,
          unidades_comprometidas: 3,
          unidades_consumidas: 0,
          unidades_penalizadas: 0,
          unidades_revocadas: 0,
          unidades_expiradas: 0,
          _recursoDocId: 'rec-ment-1',
          condiciones_congeladas_json: { duracion_minutos: 60, min_notice_hours: 24 },
        },
        {
          id: 2,
          documentId: 'der-beto-1',
          codigo: 'DER-BETO-1',
          origen: 'pago_reservas',
          orden_id: 'ORD-B1',
          linea_id: 'L1',
          componente_id: 'C1',
          beneficiario_subject_key: 'usr:beto',
          tipo_derecho: 'paquete_sesiones',
          estado: 'activo',
          unidades_otorgadas: 2,
          unidades_disponibles: 2,
          unidades_retenidas: 0,
          unidades_comprometidas: 0,
          unidades_consumidas: 0,
          unidades_penalizadas: 0,
          unidades_revocadas: 0,
          unidades_expiradas: 0,
          _recursoDocId: 'rec-ment-1',
          condiciones_congeladas_json: { duracion_minutos: 60, min_notice_hours: 24 },
        },
      );

      // Movimientos semilla para los 3 compromisos de Ana: RAC-ANA-1 (lejana), RAC-ANA-SOON (2h), RAC-ANA-RETRY (lejana)
      strapiStore['movimientos-derechos'].push(
        { documentId: 'mov-0', _derechoDocId: 'der-ana-1', idempotency_key: 'k0', operacion_id: 'otorgar-inicial', tipo_movimiento: 'otorgar', cantidad: 6, createdAt: '2026-12-01T00:00:00Z' },
        { documentId: 'mov-1', _derechoDocId: 'der-ana-1', idempotency_key: 'k1', operacion_id: 'op-ana-1:hold', tipo_movimiento: 'retener', cantidad: 1, createdAt: '2026-12-01T00:01:00Z' },
        { documentId: 'mov-2', _derechoDocId: 'der-ana-1', idempotency_key: 'k2', operacion_id: 'op-ana-1:commit', tipo_movimiento: 'comprometer', cantidad: 1, reserva_ref: 'RAC-ANA-1', metadata_json: { holdOperacionId: 'op-ana-1:hold' }, createdAt: '2026-12-01T00:02:00Z' },
        { documentId: 'mov-3', _derechoDocId: 'der-ana-1', idempotency_key: 'k3', operacion_id: 'op-ana-soon:hold', tipo_movimiento: 'retener', cantidad: 1, createdAt: '2026-12-01T00:03:00Z' },
        { documentId: 'mov-4', _derechoDocId: 'der-ana-1', idempotency_key: 'k4', operacion_id: 'op-ana-soon:commit', tipo_movimiento: 'comprometer', cantidad: 1, reserva_ref: 'RAC-ANA-SOON', metadata_json: { holdOperacionId: 'op-ana-soon:hold' }, createdAt: '2026-12-01T00:04:00Z' },
        { documentId: 'mov-5', _derechoDocId: 'der-ana-1', idempotency_key: 'k5', operacion_id: 'op-ana-retry:hold', tipo_movimiento: 'retener', cantidad: 1, createdAt: '2026-12-01T00:05:00Z' },
        { documentId: 'mov-6', _derechoDocId: 'der-ana-1', idempotency_key: 'k6', operacion_id: 'op-ana-retry:commit', tipo_movimiento: 'comprometer', cantidad: 1, reserva_ref: 'RAC-ANA-RETRY', metadata_json: { holdOperacionId: 'op-ana-retry:hold' }, createdAt: '2026-12-01T00:06:00Z' },
      );

      reservasMap.set('RAC-ANA-1', {
        documentId: 'res-ana-1',
        codigo: 'RAC-ANA-1',
        operacion_id: 'op-ana-1',
        derecho_id: 'der-ana-1',
        beneficiario_subject_key: 'usr:ana',
        prestador_operativo_id: 'prov-camila',
        recurso_slug: 'mentoria-meliponas',
        inicio_iso: startFar,
        fin_iso: endFar,
        modalidad: 'virtual',
        estado: 'confirmada',
        version_monotonica: 1,
      });
      reservasMap.set('RAC-ANA-SOON', {
        documentId: 'res-ana-soon',
        codigo: 'RAC-ANA-SOON',
        operacion_id: 'op-ana-soon',
        derecho_id: 'der-ana-1',
        beneficiario_subject_key: 'usr:ana',
        prestador_operativo_id: 'prov-camila',
        recurso_slug: 'mentoria-meliponas',
        inicio_iso: startSoon,
        fin_iso: endSoon,
        modalidad: 'virtual',
        estado: 'confirmada',
        version_monotonica: 1,
      });
      reservasMap.set('RAC-ANA-RETRY', {
        documentId: 'res-ana-retry',
        codigo: 'RAC-ANA-RETRY',
        operacion_id: 'op-ana-retry',
        derecho_id: 'der-ana-1',
        beneficiario_subject_key: 'usr:ana',
        prestador_operativo_id: 'prov-camila',
        recurso_slug: 'mentoria-meliponas',
        inicio_iso: startFar,
        fin_iso: endFar,
        modalidad: 'virtual',
        estado: 'confirmada',
        version_monotonica: 1,
      });

      // Redis en memoria + sesiones de prueba reales
      redis = createMemoryRedis();
      await new Promise((r) => redis.tcp.listen(0, '127.0.0.1', r));
      const redisPort = redis.tcp.address().port;

      const setPortalSession = (token, subjectKey, email) => {
        redis.kv.set(
          `frm:session:${token}`,
          JSON.stringify({
            estudianteDocumentId: `est-${subjectKey}`,
            subjectKey,
            email,
            nombre: subjectKey,
            entitlements: [],
            source: 'reservas_sso',
          }),
        );
      };
      setPortalSession('tok-ana', 'usr:ana', 'ana@test.invalid');
      setPortalSession('tok-beto', 'usr:beto', 'beto@test.invalid');
      setPortalSession('tok-camila', 'esp:camila', 'camila@test.invalid');
      setPortalSession('tok-diana', 'esp:diana', 'diana@test.invalid');

      redis.kv.set(
        'frm:admin_session:tok-op-camila',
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
      redis.kv.set(
        'frm:admin_session:tok-op-diana',
        JSON.stringify({
          username: 'esp_diana',
          role: 'operador',
          editorialRoles: ['instructor'],
          marcas: ['iwage_granja'],
          programas: [],
          canReviewEvidencias: true,
          subjectKey: 'esp:diana',
          prestadorOperativoId: 'prov-diana',
        }),
      );

      // Mock Reservas HTTP bilateral con verificación HMAC, ownership, consulta, rechazo y replay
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
        const action = String(body.action || '').trim();

        if (action === 'reservar') {
          const opId = String(body.operacionId || '');
          for (const prefix of faultHooks.rejectBookingOpPrefixes) {
            if (opId.startsWith(prefix)) {
              return send(409, { ok: false, code: 'provider_slot_conflict', error: 'Franja ocupada (simulado).' });
            }
          }
          const codigo = `RAC-GEN-${++resSeq}`;
          const rec = {
            documentId: `res-${resSeq}`,
            codigo,
            operacion_id: opId,
            derecho_id: body.derechoId,
            beneficiario_subject_key: body.beneficiarioSubjectKey,
            prestador_operativo_id: body.prestadorOperativoId,
            recurso_slug: body.recursoSlug,
            inicio_iso: body.inicioIso,
            fin_iso: body.finIso,
            modalidad: body.modalidad || 'virtual',
            estado: 'confirmada',
            version_monotonica: 1,
          };
          reservasMap.set(codigo, rec);
          return send(200, { ok: true, reservation: rec });
        }

        if (action === 'consultar') {
          const opId = String(body.operacionId || '').trim();
          const codigo = String(body.codigo || '').trim();
          let found = codigo ? reservasMap.get(codigo) : null;
          if (!found && opId) {
            found = Array.from(reservasMap.values()).find((r) => r.operacion_id === opId) || null;
          }
          if (found) {
            if (body.beneficiarioSubjectKey && found.beneficiario_subject_key !== body.beneficiarioSubjectKey) {
              return send(403, { ok: false, code: 'reservation_ownership_mismatch', error: 'Reserva ajena al beneficiario.' });
            }
            if (body.derechoId && found.derecho_id !== body.derechoId) {
              return send(403, { ok: false, code: 'reservation_entitlement_mismatch', error: 'Reserva ajena al derecho.' });
            }
            const status =
              found.estado === 'cerrada_ausente'
                ? 'closed_absent'
                : found.estado === 'confirmada' || found.estado === 'reprogramada'
                  ? 'confirmed'
                  : found.estado;
            return send(200, { ok: true, status, reservation: found });
          }
          if (body.cerrarSiAusente && opId) {
            const tomb = {
              documentId: `res-tomb-${++resSeq}`,
              codigo: `RAC-TOMB-${resSeq}`,
              operacion_id: opId,
              derecho_id: body.derechoId || 'reconciliacion',
              beneficiario_subject_key: body.beneficiarioSubjectKey || 'reconciliacion',
              estado: 'cerrada_ausente',
            };
            reservasMap.set(tomb.codigo, tomb);
            return send(200, { ok: true, status: 'closed_absent', reservation: tomb });
          }
          return send(200, { ok: true, status: 'not_found', reservation: null });
        }

        if (action === 'reprogramar' || action === 'cancelar') {
          const found = reservasMap.get(String(body.codigo || '').trim());
          if (!found) return send(404, { ok: false, error: 'Reserva no encontrada' });
          if (body.beneficiarioSubjectKey && found.beneficiario_subject_key !== body.beneficiarioSubjectKey) {
            return send(403, { ok: false, code: 'reservation_ownership_mismatch', error: 'Reserva ajena' });
          }
          if (body.derechoId && found.derecho_id !== body.derechoId) {
            return send(403, { ok: false, code: 'reservation_entitlement_mismatch', error: 'Derecho ajeno' });
          }
          if (action === 'cancelar') {
            const destino = body.estadoDestino || 'cancelada_beneficiario';
            if (found.estado === destino) {
              return send(200, { ok: true, idempotentReplay: true, reservation: found });
            }
            found.estado = destino;
            found.version_monotonica += 1;
            return send(200, { ok: true, reservation: found });
          }
          found.inicio_iso = body.nuevoInicioIso;
          found.fin_iso = body.nuevoFinIso;
          found.estado = 'reprogramada';
          found.version_monotonica += 1;
          return send(200, { ok: true, reservation: found });
        }

        return send(400, { ok: false, error: 'Unsupported action' });
      });
      await new Promise((r) => reservasServer.listen(0, '127.0.0.1', r));
      const reservasPort = reservasServer.address().port;

      // Mock Strapi con ledger real (correlación + idempotencia + transacciones)
      strapiServer = http.createServer(async (req, res) => {
        const urlObj = new URL(req.url, 'http://127.0.0.1');
        const pathname = urlObj.pathname;
        const chunks = [];
        for await (const c of req) chunks.push(c);
        const rawBody = Buffer.concat(chunks).toString('utf8');
        const body = rawBody ? JSON.parse(rawBody) : {};
        const send = (status, payload) => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        };

        if (pathname === '/api/derechos-acompanamiento/operar' && req.method === 'POST') {
          const opId = String(body.operacionId || '');
          for (const prefix of faultHooks.rejectLedgerOpPrefixes) {
            if (opId.startsWith(prefix)) {
              return send(500, { ok: false, code: 'simulated_ledger_outage', error: 'Fallo simulado en ledger.' });
            }
          }

          const derecho = strapiStore['derechos-acompanamiento'].find((d) => d.documentId === body.derechoDocumentId);
          if (!derecho) return send(404, { ok: false, code: 'entitlement_not_found', error: 'Derecho no encontrado.' });

          const idempotencyKey = computeOperationIdempotencyKey(derecho.documentId, opId);
          const payloadHash = computeOperationPayloadHash({
            tipoMovimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            reservaRef: body.reservaRef || '',
            motivo: body.motivo || '',
          });
          const existingMov = strapiStore['movimientos-derechos'].find((m) => m.idempotency_key === idempotencyKey);
          if (existingMov) {
            if (existingMov.payload_hash && existingMov.payload_hash !== payloadHash) {
              return send(409, { ok: false, code: 'operation_payload_conflict', error: 'Conflicto de payload.' });
            }
            return send(200, { ok: true, idempotentReplay: true, derecho: hydrateDerecho(derecho), movimiento: existingMov });
          }

          const prevMovs = strapiStore['movimientos-derechos'].filter((m) => m._derechoDocId === derecho.documentId);
          const trans = applyEntitlementTransition(derecho, {
            tipoMovimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            movimientos: prevMovs,
            operacionId: opId,
            reservaRef: body.reservaRef || '',
            metadataJson: body.metadataJson || null,
          });
          if (!trans.ok) return send(409, { ok: false, code: trans.code, error: trans.error });

          Object.assign(derecho, trans.patch);
          const mov = {
            documentId: `mov-${++strapiSeq}`,
            _derechoDocId: derecho.documentId,
            idempotency_key: idempotencyKey,
            operacion_id: opId,
            tipo_movimiento: body.tipoMovimiento,
            cantidad: body.cantidad ?? 1,
            payload_hash: payloadHash,
            reserva_ref: body.reservaRef || null,
            metadata_json: body.metadataJson || null,
            createdAt: new Date().toISOString(),
          };
          strapiStore['movimientos-derechos'].push(mov);
          return send(200, { ok: true, idempotentReplay: false, derecho: hydrateDerecho(derecho), movimiento: mov });
        }

        const m = pathname.match(/^\/api\/([a-z0-9-]+)(?:\/([^/]+))?$/);
        if (!m) return send(404, { data: null });
        const [, col, itemId] = m;
        const list = strapiStore[col] || [];
        const hydrateCol = (rec) => {
          if (col === 'derechos-acompanamiento') return hydrateDerecho(rec);
          if (col === 'expedientes-acompanamiento') {
            return {
              ...rec,
              recurso: strapiStore['recursos-conocimiento'].find((r) => r.documentId === (rec.recurso || rec._recursoDocId)) || null,
              proyecto_usuario: strapiStore['proyectos-usuario'].find((p) => p.documentId === (rec.proyecto_usuario || rec._proyId)) || null,
              hito_proyecto: strapiStore['hitos-proyecto'].find((h) => h.documentId === (rec.hito_proyecto || rec._hitoId)) || null,
            };
          }
          return { ...rec };
        };

        if (req.method === 'GET' && !itemId) {
          const filtered = list.map(hydrateCol).filter((r) => matchFilters(r, urlObj.searchParams));
          return send(200, { data: filtered, meta: { pagination: { total: filtered.length } } });
        }
        if (req.method === 'GET' && itemId) {
          const found = list.find((r) => r.documentId === itemId);
          return found ? send(200, { data: hydrateCol(found) }) : send(404, { data: null });
        }
        if (req.method === 'POST' && !itemId) {
          const rec = { documentId: `${col.slice(0, 3)}-${++strapiSeq}`, ...(body.data || {}) };
          if (!strapiStore[col]) strapiStore[col] = [];
          strapiStore[col].push(rec);
          return send(200, { data: hydrateCol(rec) });
        }
        if (req.method === 'PUT' && itemId) {
          const found = list.find((r) => r.documentId === itemId);
          if (!found) return send(404, { data: null });
          Object.assign(found, body.data || {});
          return send(200, { data: hydrateCol(found) });
        }
        return send(405, { error: 'method_not_allowed' });
      });

      await new Promise((r) => strapiServer.listen(0, '127.0.0.1', r));
      const strapiPort = strapiServer.address().port;
      const astroPort = await getFreePort();
      tmpPrivDir = fs.mkdtempSync(join(os.tmpdir(), 'kh11-r1-priv-'));

      astroProc = spawn(process.execPath, [entryPath], {
        cwd: process.cwd(),
        env: {
          ...process.env,
          HOST: '127.0.0.1',
          PORT: String(astroPort),
          NODE_ENV: 'production',
          APP_URL: `http://127.0.0.1:${astroPort}`,
          STRAPI_URL: `http://127.0.0.1:${strapiPort}`,
          STRAPI_TOKEN: 'r1-strapi-token',
          RESERVAS_API_URL: `http://127.0.0.1:${reservasPort}`,
          REDIS_URL: `redis://127.0.0.1:${redisPort}`,
          PRIVATE_FILES_DIR: tmpPrivDir,
          ADMIN_USER: 'r1_admin',
          ADMIN_PASS_HASH: bcrypt.hashSync('R1_Pass!', 6),
          FORMACION_RESERVAS_HMAC_SECRET: hmacSecret,
          KH11_BOOKING_ENABLED: 'true',
          KH11_RECORDING_PILOT_ENABLED: 'false',
        },
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      baseUrl = `http://127.0.0.1:${astroPort}`;
      for (let i = 0; i < 60; i += 1) {
        try {
          const h = await fetch(`${baseUrl}/api/health`);
          if (h.status > 0) break;
        } catch {
          // retry
        }
        await new Promise((r) => setTimeout(r, 150));
      }
    });

    after(async () => {
      if (astroProc) astroProc.kill('SIGTERM');
      if (strapiServer) await new Promise((r) => strapiServer.close(r));
      if (reservasServer) await new Promise((r) => reservasServer.close(r));
      if (redis?.tcp) await new Promise((r) => redis.tcp.close(r));
      if (tmpPrivDir) fs.rmSync(tmpPrivDir, { recursive: true, force: true });
    });

    async function api(path, { method = 'GET', opCookie = '', portalCookie = '', body = null } = {}) {
      const cookies = [];
      if (opCookie) cookies.push(`formacion_op_session=${opCookie}`);
      if (portalCookie) cookies.push(`formacion_session=${portalCookie}`);
      const headers = { 'Content-Type': 'application/json' };
      if (cookies.length > 0) headers.Cookie = cookies.join('; ');
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers,
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return { status: res.status, data: await res.json().catch(() => ({})) };
    }

    test('R1-02 + R1-07: expedientes rechaza acceso cruzado, reasignación implícita, proyecto/hito ajenos y grabación en piloto', async () => {
      // 1. Otro especialista (Diana) intenta preparar expediente para reserva asignada a Camila -> 403
      const crossSpec = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-diana',
        body: {
          action: 'preparar',
          reserva_ref: 'RAC-ANA-1',
          objetivo_intervencion: 'Objetivo',
          alcance_intervencion: 'Alcance',
        },
      });
      assert.equal(crossSpec.status, 403);
      assert.equal(crossSpec.data.code, 'expediente_assignment_required');

      // 2. Camila intenta manipular beneficiario a usr:beto -> 403
      const fakeBenef = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-camila',
        body: {
          action: 'preparar',
          reserva_ref: 'RAC-ANA-1',
          beneficiario_subject_key: 'usr:beto',
          objetivo_intervencion: 'Objetivo',
          alcance_intervencion: 'Alcance',
        },
      });
      assert.equal(fakeBenef.status, 403);
      assert.equal(fakeBenef.data.code, 'expediente_beneficiary_mismatch');

      // 3. Camila intenta asociar proyecto o hito de otro usuario (Beto) -> 403
      const badProy = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-camila',
        body: {
          action: 'preparar',
          reserva_ref: 'RAC-ANA-1',
          proyectoUsuarioDocumentId: 'proy-beto',
          objetivo_intervencion: 'Objetivo',
          alcance_intervencion: 'Alcance',
        },
      });
      assert.equal(badProy.status, 403);
      assert.equal(badProy.data.code, 'unauthorized_project_reference');

      // 4. Camila intenta habilitar grabación durante el piloto -> 422
      const recPilot = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-camila',
        body: {
          action: 'preparar',
          reserva_ref: 'RAC-ANA-1',
          objetivo_intervencion: 'Objetivo',
          alcance_intervencion: 'Alcance',
          grabacion_habilitada: true,
          consentimiento_grabacion_json: {
            otorgado: true,
            beneficiarioSubjectKey: 'usr:ana',
            fechaIso: '2026-12-06T00:00:00Z',
            finalidad: 'Revisión posterior',
          },
        },
      });
      assert.equal(recPilot.status, 422);
      assert.equal(recPilot.data.code, 'recording_disabled_in_pilot');

      // 5. Preparación legítima por Camila usando solo reserva_ref + proyecto/hito/entrega de Ana -> 201
      const okPrep = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-camila',
        body: {
          action: 'preparar',
          reserva_ref: 'RAC-ANA-1',
          proyectoUsuarioDocumentId: 'proy-ana',
          hitoProyectoDocumentId: 'hito-ana',
          objetivo_intervencion: 'Evaluar colmenas nativas',
          alcance_intervencion: 'Diagnóstico inicial 60 min',
          notas_compartidas: 'Revisar sombra y humedad',
          notas_restringidas: 'Privado clínica',
          evidencias_autorizadas_json: [{ entregaDocumentId: 'ent-ana', autorizada: true }],
        },
      });
      assert.equal(okPrep.status, 201);
      assert.equal(okPrep.data.expediente.beneficiario_subject_key, 'usr:ana');
      assert.equal(okPrep.data.expediente.notas_restringidas, 'Privado clínica');

      // 6. Lectura GET cruzada por Beto -> 403; lectura por Ana -> 200 sin notas privadas
      const readBeto = await api('/api/operacion/recursos/expedientes?reservaRef=RAC-ANA-1', { portalCookie: 'tok-beto' });
      assert.equal(readBeto.status, 403);

      const readAna = await api('/api/operacion/recursos/expedientes?reservaRef=RAC-ANA-1', { portalCookie: 'tok-ana' });
      assert.equal(readAna.status, 200);
      assert.equal(readAna.data.expedientes[0].notas_compartidas, 'Revisar sombra y humedad');
      assert.equal(readAna.data.expedientes[0].notas_restringidas, undefined);

      // 7. Diana intenta cerrar expediente ajeno -> 403; Camila cierra con evidencia -> 200
      const closeDiana = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-diana',
        body: { action: 'cerrar', reserva_ref: 'RAC-ANA-1', acuerdosCompartidos: ['Acuerdo'] },
      });
      assert.equal(closeDiana.status, 403);

      const closeCamila = await api('/api/operacion/recursos/expedientes', {
        method: 'POST',
        opCookie: 'tok-op-camila',
        body: {
          action: 'cerrar',
          reserva_ref: 'RAC-ANA-1',
          asistenciaConfirmada: true,
          consumoUnidadConfirmado: true,
          acuerdosCompartidos: ['Medir temperatura de cría en 7 días'],
        },
      });
      assert.equal(closeCamila.status, 200);
      assert.equal(closeCamila.data.expediente.estado_prestacion, 'cerrada');
    });

    test('R1-03 + R1-04: agenda rechaza reservas/operaciones ajenas, prestador no habilitado, mala duración y manipulación de fecha', async () => {
      // Beto intenta cancelar y reprogramar reserva de Ana usando su propio derecho der-beto-1 -> 403
      const cancelOther = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: { action: 'cancelar', derechoDocumentId: 'der-beto-1', codigo: 'RAC-ANA-1' },
      });
      assert.equal(cancelOther.status, 403);
      assert.equal(cancelOther.data.code, 'reservation_not_owned_by_entitlement');

      const reschOther = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: {
          action: 'reprogramar',
          derechoDocumentId: 'der-beto-1',
          codigo: 'RAC-ANA-1',
          inicioIso: new Date(Date.now() + 96 * 3600_000).toISOString(),
          finIso: new Date(Date.now() + 97 * 3600_000).toISOString(),
        },
      });
      assert.equal(reschOther.status, 403);

      // Beto intenta reconciliar una operacionId ajena -> 403
      const recOther = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: { action: 'reconciliar', derechoDocumentId: 'der-beto-1', operacionId: 'op-ana-1' },
      });
      assert.equal(recOther.status, 403);
      assert.equal(recOther.data.code, 'operation_not_owned_by_entitlement');

      // Prestador suspendido bloqueado -> 403
      const suspProv = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: {
          action: 'reservar',
          derechoDocumentId: 'der-beto-1',
          prestadorOperativoId: 'prov-susp',
          inicioIso: new Date(Date.now() + 48 * 3600_000).toISOString(),
          finIso: new Date(Date.now() + 49 * 3600_000).toISOString(),
        },
      });
      assert.equal(suspProv.status, 403);
      assert.equal(suspProv.data.code, 'specialist_not_eligible');

      // Duración distinta a 60m bloqueada -> 422
      const badDur = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: {
          action: 'reservar',
          derechoDocumentId: 'der-beto-1',
          prestadorOperativoId: 'prov-camila',
          inicioIso: new Date(Date.now() + 48 * 3600_000).toISOString(),
          finIso: new Date(Date.now() + 49.5 * 3600_000).toISOString(),
        },
      });
      assert.equal(badDur.status, 422);
      assert.equal(badDur.data.code, 'invalid_booking_duration');

      // R1-04: manipulación de inicioIso y hoursBeforeStart en cancelación de reserva a 2h (<24h) -> servidor penaliza
      const manipCancel = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-ana',
        body: {
          action: 'cancelar',
          derechoDocumentId: 'der-ana-1',
          codigo: 'RAC-ANA-SOON',
          inicioIso: new Date(Date.now() + 200 * 3600_000).toISOString(),
          hoursBeforeStart: 200,
        },
      });
      assert.equal(manipCancel.status, 200);
      assert.equal(manipCancel.data.policy.movement, 'penalizar');
      assert.equal(manipCancel.data.policy.reason, 'cancelacion_tardia_penalizacion');
    });

    test('R1-06: fallo de commit, fallo de release y cancelación repetida tras interrupción devuelven 202 y recuperan', async () => {
      const sIso = new Date(Date.now() + 60 * 3600_000).toISOString();
      const eIso = new Date(Date.now() + 61 * 3600_000).toISOString();

      // 1. Fallo de compromiso posterior a reserva confirmada -> 202 pending_reconciliation; luego reconciliar -> 200 committed
      faultHooks.rejectLedgerOpPrefixes.add('op-commit-fail:commit');
      const commitFailRes = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: {
          action: 'reservar',
          derechoDocumentId: 'der-beto-1',
          operacionId: 'op-commit-fail',
          prestadorOperativoId: 'prov-camila',
          inicioIso: sIso,
          finIso: eIso,
        },
      });
      assert.equal(commitFailRes.status, 202);
      assert.equal(commitFailRes.data.ok, false);
      assert.equal(commitFailRes.data.state, 'pending_reconciliation');

      faultHooks.rejectLedgerOpPrefixes.clear();
      const recCommit = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: { action: 'reconciliar', derechoDocumentId: 'der-beto-1', operacionId: 'op-commit-fail' },
      });
      assert.equal(recCommit.status, 200);
      assert.equal(recCommit.data.resolvedState, 'committed');

      // 2. Fallo de liberación posterior a rechazo definitivo -> 202 pending_reconciliation; luego reconciliar tombstone -> 200 released
      faultHooks.rejectBookingOpPrefixes.add('op-rel-fail');
      faultHooks.rejectLedgerOpPrefixes.add('op-rel-fail:release');
      const relFailRes = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: {
          action: 'reservar',
          derechoDocumentId: 'der-beto-1',
          operacionId: 'op-rel-fail',
          prestadorOperativoId: 'prov-camila',
          inicioIso: sIso,
          finIso: eIso,
        },
      });
      assert.equal(relFailRes.status, 202);
      assert.equal(relFailRes.data.state, 'pending_reconciliation');

      faultHooks.rejectLedgerOpPrefixes.clear();
      faultHooks.rejectBookingOpPrefixes.clear();
      const recRel = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-beto',
        body: { action: 'reconciliar', derechoDocumentId: 'der-beto-1', operacionId: 'op-rel-fail' },
      });
      assert.equal(recRel.status, 200);
      assert.equal(recRel.data.resolvedState, 'released');

      // 3. Cancelación repetida tras interrupción de ledger -> 1.º 202, 2.º 200 restituir, 3.º 200 idempotentReplay
      faultHooks.rejectLedgerOpPrefixes.add('cancel_RAC-ANA-RETRY');
      const c1 = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-ana',
        body: { action: 'cancelar', derechoDocumentId: 'der-ana-1', codigo: 'RAC-ANA-RETRY' },
      });
      assert.equal(c1.status, 202);
      assert.equal(c1.data.state, 'pending_reconciliation');

      faultHooks.rejectLedgerOpPrefixes.clear();
      const c2 = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-ana',
        body: { action: 'cancelar', derechoDocumentId: 'der-ana-1', codigo: 'RAC-ANA-RETRY' },
      });
      assert.equal(c2.status, 200);
      assert.equal(c2.data.policy.movement, 'restituir');

      const c3 = await api('/api/mi-aprendizaje/acompanamiento', {
        method: 'POST',
        portalCookie: 'tok-ana',
        body: { action: 'cancelar', derechoDocumentId: 'der-ana-1', codigo: 'RAC-ANA-RETRY' },
      });
      assert.equal(c3.status, 200);
      assert.equal(c3.data.idempotentReplay, true);
    });

    test('R1-05 + R1-08: correlación unitaria en ledger (no afecta retención ajena) y concesiones activo/expira_at sin doble asignación', () => {
      // Ledger con 2 retenciones paralelas: op-1 y op-2; op-1 se compromete a RAC-1
      const d = {
        estado: 'activo',
        unidades_otorgadas: 3,
        unidades_disponibles: 1,
        unidades_retenidas: 1,
        unidades_comprometidas: 1,
        unidades_consumidas: 0,
        unidades_penalizadas: 0,
        unidades_revocadas: 0,
        unidades_expiradas: 0,
      };
      const movs = [
        { tipo_movimiento: 'otorgar', cantidad: 3, operacion_id: 'otorgar' },
        { tipo_movimiento: 'retener', cantidad: 1, operacion_id: 'op-1:hold' },
        { tipo_movimiento: 'comprometer', cantidad: 1, operacion_id: 'op-1:commit', reserva_ref: 'RAC-1' },
        { tipo_movimiento: 'retener', cantidad: 1, operacion_id: 'op-2:hold' },
      ];

      // Intentar liberar op-1 cuando ya fue comprometida NO debe tocar op-2:hold
      const stealHold = applyEntitlementTransition(d, {
        tipoMovimiento: 'liberar',
        cantidad: 1,
        movimientos: movs,
        operacionId: 'op-1:release',
      });
      assert.equal(stealHold.ok, false);
      assert.equal(stealHold.code, 'hold_already_settled');

      // Intentar restituir reserva ajena RAC-AJENA NO debe tocar RAC-1
      const wrongRef = applyEntitlementTransition(d, {
        tipoMovimiento: 'restituir',
        cantidad: 1,
        movimientos: movs,
        operacionId: 'cancel_RAC-AJENA',
        reservaRef: 'RAC-AJENA',
      });
      assert.equal(wrongRef.ok, false);
      assert.equal(wrongRef.code, 'commitment_reference_not_found');

      // Validar que validateMovementCorrelation autoriza op-2:release y RAC-1
      assert.equal(
        validateMovementCorrelation(movs, { operacionId: 'op-2:release', tipoMovimiento: 'liberar', cantidad: 1 }).ok,
        true,
      );
      assert.equal(
        validateMovementCorrelation(movs, {
          operacionId: 'cancel_RAC-1',
          tipoMovimiento: 'restituir',
          cantidad: 1,
          reservaRef: 'RAC-1',
        }).ok,
        true,
      );

      // R1-08: estado canónico 'activo' + 'expira_at' y reconocimiento cuantitativo sin duplicación
      const now = new Date('2026-12-06T12:00:00Z');
      const routeSpec = {
        schemaVersion: KH11_ROUTE_EXTENSION_SCHEMA_VERSION,
        rutaId: 'ruta-meliponas',
        titulo: 'Ruta Aplicada Meliponas',
        estructuraPedagogica: [
          {
            etapaId: 'e1',
            nodos: [
              { tipoNodo: 'recurso', recursoSlug: 'guia-vigente' },
              { tipoNodo: 'recurso', recursoSlug: 'guia-expirada' },
              { tipoNodo: 'acompanamiento', recursoSlug: 'mentoria-paq', unidadesRequeridas: 2 },
              { tipoNodo: 'acompanamiento', recursoSlug: 'mentoria-paq', unidadesRequeridas: 2 },
            ],
          },
        ],
      };

      const recon = evaluatePriorRightsRecognition({
        routeSpec,
        now,
        concesionesPrevias: [
          { documentId: 'c-ok', estado: 'activo', recursoSlug: 'guia-vigente', expira_at: '2027-01-01T00:00:00Z' },
          { documentId: 'c-exp', estado: 'activo', recursoSlug: 'guia-expirada', expira_at: '2026-06-01T00:00:00Z' },
        ],
        derechosPrevios: [
          { documentId: 'd-3u', estado: 'activo', recursoSlug: 'mentoria-paq', unidades_disponibles: 3, vigencia_hasta: '2027-01-01T00:00:00Z' },
        ],
      });

      assert.equal(recon.ok, true);
      assert.equal(recon.reconocidos.find((r) => r.recursoSlug === 'guia-vigente')?.grantRef, 'c-ok');
      const expRec = recon.complementosRecomendados.find((r) => r.recursoSlug === 'guia-expirada');
      assert.equal(expRec?.motivo, 'licencia_expirada_o_inactiva');

      // Primer nodo acompañamiento recibe 2u completas; segundo nodo solo 1u disponible -> falta 1u y NO se excluye de cobro
      const acompRecs = recon.reconocidos.filter((r) => r.recursoSlug === 'mentoria-paq');
      assert.equal(acompRecs.length, 2);
      assert.equal(acompRecs[0].unidadesReconocidas, 2);
      assert.equal(acompRecs[1].unidadesReconocidas, 1);
      const partialComp = recon.complementosRecomendados.find((r) => r.recursoSlug === 'mentoria-paq');
      assert.equal(partialComp?.unidadesFaltantes, 1);
      assert.equal(partialComp?.motivo, 'unidades_insuficientes');
      assert.deepEqual(recon.itemsExcluidosDeCobro, ['guia-vigente', 'mentoria-paq']);
    });
  },
);
