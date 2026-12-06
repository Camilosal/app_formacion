import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { planV2EntitlementOperationFromWebhook } from '../src/lib/kh11-v2-grant-core.mjs';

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

  const plan = planV2EntitlementOperationFromWebhook(eventPaid);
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

test('Punto 2 (Formación): reservas-grant-handler integra planV2EntitlementOperationFromWebhook con ledger de derechos', () => {
  const src = read('src/lib/reservas-grant-handler.ts');
  assert.match(src, /planV2EntitlementOperationFromWebhook/);
  assert.match(src, /derechos-acompanamiento\/otorgar/);
  assert.match(src, /derechos-acompanamiento\/operar/);
  assert.match(src, /entitlementResult/);
});
