import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  APPROVED_KH11_PILOT_POLICY,
  planV2EntitlementOperationFromWebhook,
} from '../src/lib/kh11-v2-grant-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('Punto 2 (Formación): planV2EntitlementOperationFromWebhook traduce pago v2 de acompañamiento en otorgamiento idempotente', () => {
  const eventPaid = {
    schemaVersion: 'kh11.event.v2',
    identityVersion: 'v2',
    eventId: 'res_v2_abc123',
    eventType: 'enrollment.paid',
    reference: 'ORD-V2-99',
    snapshotId: 'snp_99',
    origenActivacion: 'pago_reservas',
    lineaId: 'L-1',
    componenteId: 'C-1-1',
    tipoComponente: 'acompanamiento',
    beneficiarioSubjectKey: 'usr:ana_99',
    unidadesPrestacion: 4,
    amountInCents: 40_000_000,
    recursos: [{ recursoSlug: 'mentoria-campo', recursoDocumentId: 'rec-doc-1' }],
  };

  const fixedNow = new Date('2026-12-06T00:00:00.000Z');
  const plan = planV2EntitlementOperationFromWebhook(eventPaid, { now: fixedNow });
  assert.ok(plan);
  assert.equal(plan.action, 'otorgar');
  assert.equal(plan.payload.origen, 'pago_reservas');
  assert.equal(plan.payload.ordenId, 'ORD-V2-99');
  assert.equal(plan.payload.lineaId, 'L-1');
  assert.equal(plan.payload.componenteId, 'C-1-1');
  assert.equal(plan.payload.beneficiarioSubjectKey, 'usr:ana_99');
  assert.equal(plan.payload.tipoDerecho, 'paquete_sesiones');
  assert.equal(plan.payload.unidadesOtorgadas, 4);
  assert.equal(plan.payload.recursoDocumentId, 'rec-doc-1');
  assert.equal(plan.payload.vigenciaDesde, '2026-12-06T00:00:00.000Z');
  assert.equal(plan.payload.vigenciaHasta, '2027-03-06T00:00:00.000Z');
  assert.equal(plan.payload.condicionesCongeladasJson.min_notice_hours, 24);
  assert.equal(plan.payload.condicionesCongeladasJson.vigencia_dias, 90);
  assert.equal(plan.payload.condicionesCongeladasJson.liquidar_no_show, false);
  assert.equal(APPROVED_KH11_PILOT_POLICY.splitsBps.prestadorBps, 5000);

  // Reembolso genera operación revocar usando mismo originKey
  const revPlan = planV2EntitlementOperationFromWebhook({
    ...eventPaid,
    eventType: 'enrollment.refunded',
  });
  assert.ok(revPlan);
  assert.equal(revPlan.action, 'revocar');
  assert.equal(revPlan.originKey, plan.originKey);
  assert.equal(revPlan.payload.cantidad, 4);

  // Evento legacy o sin unidades de acompañamiento retorna null sin alterar concesiones legacy
  assert.equal(planV2EntitlementOperationFromWebhook({ identityVersion: 'legacy', eventType: 'enrollment.paid' }), null);
  assert.equal(
    planV2EntitlementOperationFromWebhook({ ...eventPaid, tipoComponente: 'contenido', unidadesPrestacion: 0 }),
    null,
  );
  // Nunca acepta correo como beneficiarioSubjectKey
  assert.equal(
    planV2EntitlementOperationFromWebhook({ ...eventPaid, beneficiarioSubjectKey: 'ana@example.com' }),
    null,
  );
});

test('Punto 2 (Formación): reservas-grant-handler integra planV2EntitlementOperationFromWebhook y el acta DP-006..DP-011 existe', () => {
  const src = read('src/lib/reservas-grant-handler.ts');
  assert.match(src, /planV2EntitlementOperationFromWebhook/);
  assert.match(src, /derechos-acompanamiento\/otorgar/);
  assert.match(src, /derechos-acompanamiento\/operar/);
  assert.match(src, /entitlementResult/);

  const acta = read('docs/kh-11/14-aprobacion-dp006-dp011-20261206.md');
  for (const id of ['DP-006', 'DP-007', 'DP-008', 'DP-009', 'DP-010', 'DP-011']) {
    assert.match(acta, new RegExp(id));
  }
});
