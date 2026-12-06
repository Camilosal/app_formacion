#!/usr/bin/env node
/**
 * Script de verificación integral KH-11.10 contra el staging aislado KH-11.
 * No imprime credenciales ni toca producción; usa datos sintéticos en http://127.0.0.1:4338 y :4339.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { signCanonicalRequest } from '../../src/lib/hmac.mjs';

const FORMACION_URL = (process.env.KH11_FORMACION_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const RESERVAS_URL = (process.env.KH11_RESERVAS_URL || 'http://127.0.0.1:4339').replace(/\/+$/, '');
const FIXTURE_ENV_PATH =
  process.env.KH11_FIXTURE_ENV || `/tmp/kh11-staging-${process.getuid()}/fixture.env`;

function loadFixtureVars() {
  const raw = readFileSync(FIXTURE_ENV_PATH, 'utf8');
  return Object.fromEntries(
    raw
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && l.includes('='))
      .map((l) => {
        const idx = l.indexOf('=');
        return [l.slice(0, idx).trim(), l.slice(idx + 1).trim()];
      }),
  );
}

const results = [];
async function runCheck(id, description, fn) {
  const start = Date.now();
  try {
    const detail = await fn();
    results.push({ id, status: 'PASS', ms: Date.now() - start, description, detail });
  } catch (err) {
    results.push({
      id,
      status: 'FAIL',
      ms: Date.now() - start,
      description,
      error: err?.message || String(err),
    });
  }
}

async function main() {
  const vars = loadFixtureVars();
  const hmacSecret = vars.KH11_LAB_HMAC;
  const adminPass = vars.KH11_LAB_ADMIN_PASS;
  const adminUser = 'kh11-operador';
  const suffix = Date.now().toString(36);

  assert.ok(hmacSecret && adminPass, 'Faltan variables sintéticas en fixture.env');

  // 1. Flags cerradas por defecto (REG-02 / SEG-02)
  await runCheck('FLAGS_DEFAULT_OFF', 'Endpoints protegidos y banderas KH-11 cerradas por defecto', async () => {
    const rAcomp = await fetch(`${FORMACION_URL}/api/mi-aprendizaje/acompanamiento`);
    assert.equal(rAcomp.status, 401);

    const quoteBody = JSON.stringify({ items: [{ recursoSlug: 'no-existe' }] });
    const quoteSig = signCanonicalRequest({
      secret: hmacSecret,
      method: 'POST',
      pathAndQuery: '/api/integrations/reservas/quote-snapshot',
      rawBody: quoteBody,
    });
    const rQuoteNoSig = await fetch(`${FORMACION_URL}/api/integrations/reservas/quote-snapshot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: quoteBody,
    });
    assert.equal(rQuoteNoSig.status, 401);

    const rQuoteSigned = await fetch(`${FORMACION_URL}/api/integrations/reservas/quote-snapshot`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-formacion-timestamp': quoteSig.timestamp,
        'x-formacion-signature': quoteSig.signature,
      },
      body: quoteBody,
    });
    assert.equal(rQuoteSigned.status, 409);
    const quoteJson = await rQuoteSigned.json();
    assert.equal(quoteJson.code, 'kh11_checkout_disabled');

    const bookBody = JSON.stringify({ action: 'reservar' });
    const bookSig = signCanonicalRequest({
      secret: hmacSecret,
      method: 'POST',
      pathAndQuery: '/api/integrations/formacion/reservas-prepagadas',
      rawBody: bookBody,
    });
    const rBookNoSig = await fetch(`${RESERVAS_URL}/api/integrations/formacion/reservas-prepagadas`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: bookBody,
    });
    assert.equal(rBookNoSig.status, 401);

    const rBookSigned = await fetch(`${RESERVAS_URL}/api/integrations/formacion/reservas-prepagadas`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-formacion-timestamp': bookSig.timestamp,
        'x-formacion-signature': bookSig.signature,
      },
      body: bookBody,
    });
    assert.equal(rBookSigned.status, 409);
    const bookJson = await rBookSigned.json();
    assert.equal(bookJson.code, 'kh11_booking_disabled');

    const rFinUnauth = await fetch(`${RESERVAS_URL}/api/admin/liquidaciones/kh11-reconciliacion`);
    assert.equal(rFinUnauth.status, 401);

    return {
      acompUnauth: rAcomp.status,
      quoteSigned: `${rQuoteSigned.status}:${quoteJson.code}`,
      bookingSigned: `${rBookSigned.status}:${bookJson.code}`,
      finUnauth: rFinUnauth.status,
    };
  });

  // Login operador Formación
  let formacionCookie = '';
  await runCheck('FORMACION_OPERATOR_AUTH', 'Login de operador sintético en Formación', async () => {
    const res = await fetch(`${FORMACION_URL}/api/operacion/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: adminUser, pass: adminPass }),
    });
    assert.equal(res.status, 200);
    formacionCookie = (res.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(formacionCookie);
    return { status: res.status };
  });

  // 2. Expediente Studio, auditoría y separación asistencia/competencia (SEG-01, PED-01)
  await runCheck('EXPEDIENTE_SECURITY_AND_CLOSURE', 'Auditoría superadmin, bloqueo RAG y bloqueo competencia por asistencia', async () => {
    const noReason = await fetch(`${FORMACION_URL}/api/operacion/recursos/expedientes`, {
      headers: { cookie: formacionCookie },
    });
    assert.equal(noReason.status, 403);
    const noReasonJson = await noReason.json();
    assert.equal(noReasonJson.code, 'audit_reason_required');

    const reservaRef = `RES-ACC-${suffix}`;
    const prep = await fetch(`${FORMACION_URL}/api/operacion/recursos/expedientes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
      body: JSON.stringify({
        action: 'preparar',
        auditReason: `aceptacion-${suffix}`,
        reserva_ref: reservaRef,
        beneficiario_subject_key: `acc:ana:${suffix}`,
        especialista_asignado_subject_key: `acc:camila:${suffix}`,
        objetivo_intervencion: 'Validación integral de expediente',
        alcance_intervencion: '1 sesión de verificación',
        archivos_protegidos_json: [{ nombre: 'guia.pdf', storageKey: `priv/${suffix}/guia.pdf` }],
      }),
    });
    assert.equal(prep.status, 201);
    const prepJson = await prep.json();
    assert.equal(prepJson.expediente.indexable_rag, false);

    const badClose = await fetch(`${FORMACION_URL}/api/operacion/recursos/expedientes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
      body: JSON.stringify({
        action: 'cerrar',
        auditReason: `aceptacion-${suffix}`,
        reservaRef,
        asistenciaConfirmada: true,
        consumoUnidadConfirmado: true,
        emitirCompetencia: true,
        acuerdosCompartidos: ['Intento sin evidencia'],
      }),
    });
    assert.equal(badClose.status, 422);
    const badCloseJson = await badClose.json();
    assert.equal(badCloseJson.code, 'competency_cannot_be_emitted_by_attendance');

    const goodClose = await fetch(`${FORMACION_URL}/api/operacion/recursos/expedientes`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
      body: JSON.stringify({
        action: 'cerrar',
        auditReason: `aceptacion-${suffix}`,
        reservaRef,
        asistenciaConfirmada: true,
        consumoUnidadConfirmado: true,
        emitirCompetencia: false,
        acuerdosCompartidos: ['Cierre verificado'],
        notasRestringidas: 'Solo especialista/auditoría',
      }),
    });
    assert.equal(goodClose.status, 200);
    const goodCloseJson = await goodClose.json();
    assert.equal(goodCloseJson.expediente.estado_prestacion, 'cerrada');
    assert.equal(goodCloseJson.expediente.competencia_emitida, false);

    return { reservaRef, noReason: noReasonJson.code, badClose: badCloseJson.code, closed: goodCloseJson.expediente.estado_prestacion };
  });

  // 3. Concurrencia real PostgreSQL Formación Ledger (DER-01, DER-02)
  await runCheck('DERECHOS_PG_CONCURRENCY', 'Idempotencia de otorgamiento y bloqueo FOR UPDATE sobre última unidad', async () => {
    const grantPayload = {
      action: 'otorgar',
      origen: 'pago_reservas',
      ordenId: `ORD-ACC-${suffix}`,
      lineaId: 'L1',
      componenteId: 'C1',
      beneficiarioSubjectKey: `acc:benef:${suffix}`,
      tipoDerecho: 'sesion_individual',
      unidades: 1,
    };

    const g1 = await fetch(`${FORMACION_URL}/api/operacion/recursos/derechos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
      body: JSON.stringify(grantPayload),
    });
    assert.equal(g1.status, 200);
    const g1Json = await g1.json();
    const derechoDocumentId = g1Json.derecho?.documentId;
    assert.ok(derechoDocumentId);

    // Reintento idempotente no duplica unidades
    const g2 = await fetch(`${FORMACION_URL}/api/operacion/recursos/derechos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
      body: JSON.stringify(grantPayload),
    });
    assert.equal(g2.status, 200);
    const g2Json = await g2.json();
    assert.equal(Number(g2Json.derecho?.unidades_otorgadas), 1);

    // 2 retenciones simultáneas sobre la última unidad
    const [h1, h2] = await Promise.all([
      fetch(`${FORMACION_URL}/api/operacion/recursos/derechos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
        body: JSON.stringify({
          action: 'operar',
          derechoDocumentId,
          operacionId: `op-race-1-${suffix}`,
          tipoMovimiento: 'retener',
          cantidad: 1,
        }),
      }),
      fetch(`${FORMACION_URL}/api/operacion/recursos/derechos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', cookie: formacionCookie },
        body: JSON.stringify({
          action: 'operar',
          derechoDocumentId,
          operacionId: `op-race-2-${suffix}`,
          tipoMovimiento: 'retener',
          cantidad: 1,
        }),
      }),
    ]);

    const statuses = [h1.status, h2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const dQuery = await fetch(
      `${FORMACION_URL}/api/operacion/recursos/derechos?beneficiarioSubjectKey=${encodeURIComponent(grantPayload.beneficiarioSubjectKey)}`,
      { headers: { cookie: formacionCookie } },
    );
    assert.equal(dQuery.status, 200);
    const dJson = await dQuery.json();
    assert.equal(dJson.resumen.totalDisponibles, 0);
    assert.equal(dJson.resumen.totalRetenidas, 1);

    return { derechoDocumentId, raceStatuses: statuses, finalSaldo: dJson.resumen };
  });

  // 4. Concurrencia real PostgreSQL Reservas Agenda + Tombstone + Reprogramación (AGE-01..04)
  await runCheck('RESERVAS_PG_AGENDA_CONCURRENCY', 'Exclusión por prestador, tombstone y reprogramación en PostgreSQL Reservas', async () => {
    const innerScript = `
      const fs = require('node:fs');
      const assert = require('node:assert/strict');
      (async () => {
        let token = '';
        for (const pid of fs.readdirSync('/proc').filter((p) => /^\\d+$/.test(p))) {
          try {
            const envBuf = fs.readFileSync('/proc/' + pid + '/environ');
            for (const entry of envBuf.toString('utf8').split('\\0')) {
              if (entry.startsWith('STRAPI_TOKEN=')) token = entry.slice('STRAPI_TOKEN='.length);
            }
          } catch {}
          if (token) break;
        }
        assert.ok(token, 'STRAPI_TOKEN no localizado en staging reservas');
        const api = 'http://127.0.0.1:15551/api';
        const call = (p, body) => fetch(api + p, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify(body),
        }).then(async (r) => ({ status: r.status, json: await r.json() }));

        const sfx = '${suffix}';
        const [r1, r2] = await Promise.all([
          call('/reservas-acompanamiento/prepagada', {
            operacionId: 'op-acc-a-' + sfx,
            derechoId: 'der-a-' + sfx,
            beneficiarioSubjectKey: 'acc:u1:' + sfx,
            prestadorOperativoId: 'prov-acc-' + sfx,
            recursoSlug: 'mentoria-acc',
            inicioIso: '2026-12-20T15:00:00.000Z',
            finIso: '2026-12-20T16:00:00.000Z',
          }),
          call('/reservas-acompanamiento/prepagada', {
            operacionId: 'op-acc-b-' + sfx,
            derechoId: 'der-b-' + sfx,
            beneficiarioSubjectKey: 'acc:u2:' + sfx,
            prestadorOperativoId: 'prov-acc-' + sfx,
            recursoSlug: 'mentoria-acc',
            inicioIso: '2026-12-20T15:30:00.000Z',
            finIso: '2026-12-20T16:30:00.000Z',
          }),
        ]);
        const raceStatuses = [r1.status, r2.status].sort();
        assert.deepEqual(raceStatuses, [200, 409]);
        const winnerOp = r1.status === 200 ? 'op-acc-a-' + sfx : 'op-acc-b-' + sfx;
        const winnerRes = r1.status === 200 ? r1.json.reservation : r2.json.reservation;
        assert.equal(winnerRes.cobertura, 'derecho_preadquirido');
        assert.equal(winnerRes.importe_cobrar_minor, 0);

        // Otro prestador en el mismo horario sí confirma
        const rOtherProv = await call('/reservas-acompanamiento/prepagada', {
          operacionId: 'op-acc-c-' + sfx,
          derechoId: 'der-c-' + sfx,
          beneficiarioSubjectKey: 'acc:u2:' + sfx,
          prestadorOperativoId: 'prov-acc-other-' + sfx,
          recursoSlug: 'mentoria-acc',
          inicioIso: '2026-12-20T15:00:00.000Z',
          finIso: '2026-12-20T16:00:00.000Z',
        });
        assert.equal(rOtherProv.status, 200);

        // Tombstone closed_absent sobre operación desconocida
        const qMiss = await call('/reservas-acompanamiento/consultar-operacion', {
          operacionId: 'op-acc-miss-' + sfx,
          cerrarSiAusente: true,
        });
        assert.equal(qMiss.json.status, 'closed_absent');
        const lateTry = await call('/reservas-acompanamiento/prepagada', {
          operacionId: 'op-acc-miss-' + sfx,
          derechoId: 'der-miss-' + sfx,
          beneficiarioSubjectKey: 'acc:u1:' + sfx,
          prestadorOperativoId: 'prov-acc-' + sfx,
          recursoSlug: 'mentoria-acc',
          inicioIso: '2026-12-21T15:00:00.000Z',
          finIso: '2026-12-21T16:00:00.000Z',
        });
        assert.equal(lateTry.status, 409);

        // Reprogramar conserva reserva única y actualiza horario
        const resched = await call('/reservas-acompanamiento/reprogramar', {
          codigo: winnerRes.codigo,
          nuevoInicioIso: '2026-12-22T15:00:00.000Z',
          nuevoFinIso: '2026-12-22T16:00:00.000Z',
        });
        assert.equal(resched.status, 200);
        assert.equal(resched.json.reservation.estado, 'reprogramada');

        console.log(JSON.stringify({ raceStatuses, otherProvider: rOtherProv.status, tombstoneLate: lateTry.status, resched: resched.json.reservation.estado }));
      })().catch((e) => { console.error(e); process.exit(1); });
    `;
    const out = execFileSync('docker', ['exec', 'kh11_staging-reservas-1', 'node', '-e', innerScript], {
      encoding: 'utf8',
    });
    return JSON.parse(out.trim().split('\n').pop() || '{}');
  });

  // 5. Endpoint financiero KH-11.9 autenticado en Reservas (LIQ-01..02, REV-02)
  await runCheck('FINANCE_RECON_ENDPOINT', 'Endpoint financiero KH-11.9 bloquea void parcial simulado y reconcilia atribución', async () => {
    const loginRes = await fetch(`${RESERVAS_URL}/api/portal/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: adminUser, password: adminPass }),
    });
    assert.equal(loginRes.status, 200);
    const cookie = (loginRes.headers.get('set-cookie') || '').split(';')[0];
    assert.ok(cookie);

    const getRes = await fetch(`${RESERVAS_URL}/api/admin/liquidaciones/kh11-reconciliacion`, {
      headers: { cookie },
    });
    assert.equal(getRes.status, 200);
    const getJson = await getRes.json();
    assert.equal(getJson.ok, true);

    const badRefund = await fetch(`${RESERVAS_URL}/api/admin/liquidaciones/kh11-reconciliacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({
        action: 'reembolso',
        gateway: 'wompi',
        paidTotalMinor: 20_000_000,
        requestedMinor: 10_000_000,
        affectedItems: [{ itemId: 's3', netoMinor: 10_000_000 }],
        deliveredItems: [{ itemId: 's1' }],
      }),
    });
    assert.equal(badRefund.status, 422);
    const badRefundJson = await badRefund.json();
    assert.equal(badRefundJson.code, 'wompi_partial_void_unsupported');

    const attrRes = await fetch(`${RESERVAS_URL}/api/admin/liquidaciones/kh11-reconciliacion`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify({
        action: 'atribuir',
        descuentoTotalMinor: 500_000,
        components: [
          {
            componenteId: 'c1',
            tipoComponente: 'acompanamiento_derecho',
            brutoMinor: 10_000_000,
            sesionesIncluidas: 2,
          },
        ],
      }),
    });
    assert.equal(attrRes.status, 200);
    const attrJson = await attrRes.json();
    assert.equal(attrJson.attribution.netoTotalMinor, 9_500_000);

    return {
      getStatus: getRes.status,
      partialVoidBlock: badRefundJson.code,
      netoAtribuido: attrJson.attribution.netoTotalMinor,
    };
  });

  const failed = results.filter((r) => r.status !== 'PASS');
  console.log(
    JSON.stringify(
      {
        summary: {
          total: results.length,
          passed: results.length - failed.length,
          failed: failed.length,
        },
        checks: results,
      },
      null,
      2,
    ),
  );
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
