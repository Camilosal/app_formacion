import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  ENTITLEMENT_MOVEMENT_TYPES,
  ENTITLEMENT_ORIGINS,
  ENTITLEMENT_STATES,
  ENTITLEMENT_TYPES,
  applyEntitlementTransition,
  computeEntitlementOriginKey,
  computeOperationIdempotencyKey,
  computeOperationPayloadHash,
  reconcileEntitlementBalance,
} from '../src/lib/kh11-entitlements-core.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = (rel) => JSON.parse(readFileSync(join(appRoot, rel), 'utf8'));

function makeBaseEntitlement(overrides = {}) {
  return {
    documentId: 'der_sint_1',
    codigo: 'DER-2026-SINT1',
    origen: 'pago_reservas',
    orden_id: 'ORD-1',
    linea_id: 'L-1',
    componente_id: 'C-1',
    beneficiario_subject_key: 'sub_ben_1',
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
    vigencia_desde: '2026-01-01T00:00:00Z',
    vigencia_hasta: '2028-01-01T00:00:00Z',
    ...overrides,
  };
}

test('KH-11.4.01 esquemas Strapi de derecho-acompanamiento y movimiento-derecho cumplen invariantes', () => {
  const der = readJson('strapi/src/api/derecho-acompanamiento/content-types/derecho-acompanamiento/schema.json');
  const mov = readJson('strapi/src/api/movimiento-derecho/content-types/movimiento-derecho/schema.json');

  assert.equal(der.collectionName, 'derechos_acompanamiento');
  assert.equal(der.options.draftAndPublish, false);
  assert.equal(der.attributes.origin_key.unique, true);
  assert.equal(der.attributes.origin_key.required, true);
  assert.equal(der.attributes.concesion_acceso.relation, 'manyToOne');
  assert.notEqual(der.attributes.concesion_acceso.required, true);
  assert.deepEqual(der.attributes.origen.enum, ENTITLEMENT_ORIGINS);
  assert.deepEqual(der.attributes.tipo_derecho.enum, ENTITLEMENT_TYPES);
  assert.deepEqual(der.attributes.estado.enum, ENTITLEMENT_STATES);

  assert.equal(mov.collectionName, 'movimientos_derechos');
  assert.equal(mov.options.draftAndPublish, false);
  assert.equal(mov.attributes.idempotency_key.unique, true);
  assert.equal(mov.attributes.idempotency_key.required, true);
  assert.deepEqual(mov.attributes.tipo_movimiento.enum, ENTITLEMENT_MOVEMENT_TYPES);
});

test('KH-11.4.02 claves de origen e idempotencia separan línea, componente y beneficiario', () => {
  const k1 = computeEntitlementOriginKey({
    origen: 'pago_reservas',
    ordenId: 'ORD-99',
    lineaId: 'L-1',
    componenteId: 'C-1',
    beneficiarioSubjectKey: 'sub_a',
    tipoDerecho: 'sesion_individual',
  });
  const k2 = computeEntitlementOriginKey({
    origen: 'pago_reservas',
    ordenId: 'ORD-99',
    lineaId: 'L-1',
    componenteId: 'C-2',
    beneficiarioSubjectKey: 'sub_a',
    tipoDerecho: 'sesion_individual',
  });
  const k3 = computeEntitlementOriginKey({
    origen: 'pago_reservas',
    ordenId: 'ORD-99',
    lineaId: 'L-1',
    componenteId: 'C-1',
    beneficiarioSubjectKey: 'sub_b',
    tipoDerecho: 'sesion_individual',
  });
  assert.notEqual(k1, k2);
  assert.notEqual(k1, k3);

  const op1 = computeOperationIdempotencyKey('der_1', 'op_1');
  const op2 = computeOperationIdempotencyKey('der_1', 'op_2');
  assert.notEqual(op1, op2);

  const h1 = computeOperationPayloadHash({ tipoMovimiento: 'retener', cantidad: 1, reservaRef: 'RSV-1' });
  const h2 = computeOperationPayloadHash({ tipoMovimiento: 'retener', cantidad: 2, reservaRef: 'RSV-1' });
  assert.notEqual(h1, h2);
});

test('KH-11.4.03 máquina de estados completa y conciliación de saldo sin negativos', () => {
  let d = makeBaseEntitlement({ unidades_otorgadas: 3, unidades_disponibles: 3 });
  const movs = [{ tipo_movimiento: 'otorgar', cantidad: 3 }];
  const now = '2026-06-01T12:00:00Z';

  const step = (tipoMovimiento, cantidad = 1, testNow = now) => {
    const res = applyEntitlementTransition(d, { tipoMovimiento, cantidad, now: testNow });
    assert.equal(res.ok, true, `Falló ${tipoMovimiento}: ${res.error}`);
    d = { ...d, ...res.patch };
    movs.push({ tipo_movimiento: tipoMovimiento, cantidad, createdAt: testNow });
  };

  // Unidad 1: retener -> liberar -> retener -> comprometer -> consumir
  step('retener', 1);
  assert.equal(d.unidades_disponibles, 2);
  assert.equal(d.unidades_retenidas, 1);

  step('liberar', 1);
  assert.equal(d.unidades_disponibles, 3);
  assert.equal(d.unidades_retenidas, 0);

  step('retener', 1);
  step('comprometer', 1);
  step('consumir', 1);
  assert.equal(d.unidades_consumidas, 1);

  // Unidad 2: retener -> comprometer -> restituir -> retener -> comprometer -> penalizar
  step('retener', 1);
  step('comprometer', 1);
  step('restituir', 1);
  assert.equal(d.unidades_disponibles, 2);
  step('retener', 1);
  step('comprometer', 1);
  step('penalizar', 1);
  assert.equal(d.unidades_penalizadas, 1);

  // Unidad 3: expirar
  step('expirar', 1);
  assert.equal(d.unidades_expiradas, 1);
  assert.equal(d.unidades_disponibles, 0);
  assert.equal(d.estado, 'agotado');

  // Intentar retener cuando ya no hay disponibles -> insufficient_balance
  const overHold = applyEntitlementTransition(d, { tipoMovimiento: 'retener', cantidad: 1, now });
  assert.equal(overHold.ok, false);
  assert.equal(overHold.code, 'insufficient_balance');

  // Ajuste administrativo añade 1 unidad; luego revocar 1 unidad
  step('ajustar', 1);
  assert.equal(d.unidades_otorgadas, 4);
  assert.equal(d.unidades_disponibles, 1);
  assert.equal(d.estado, 'activo');

  step('revocar', 1);
  assert.equal(d.unidades_revocadas, 1);
  assert.equal(d.unidades_disponibles, 0);
  assert.equal(d.estado, 'agotado');

  // Conciliación integral con historial append-only
  const rec = reconcileEntitlementBalance(d, movs);
  assert.equal(rec.ok, true, `Discrepancias: ${JSON.stringify(rec.discrepancies)}`);
  assert.deepEqual(rec.expected, rec.actual);

  // Vigencia vencida bloquea retención
  const expiredEnt = makeBaseEntitlement({ vigencia_hasta: '2026-01-02T00:00:00Z' });
  const expHold = applyEntitlementTransition(expiredEnt, { tipoMovimiento: 'retener', cantidad: 1, now });
  assert.equal(expHold.ok, false);
  assert.equal(expHold.code, 'entitlement_expired');
});
