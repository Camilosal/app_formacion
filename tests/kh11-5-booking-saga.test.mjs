import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  evaluateCancellationPolicy,
  executePrepaidBookingSaga,
  reconcileUncertainBooking,
  validateMonotonicBookingEvent,
} from '../src/lib/kh11-booking-saga.mjs';
import { applyEntitlementTransition } from '../src/lib/kh11-entitlements-core.mjs';

function makeStore(unidades = 1) {
  let state = {
    estado: 'activo',
    unidades_otorgadas: unidades,
    unidades_disponibles: unidades,
    unidades_retenidas: 0,
    unidades_comprometidas: 0,
    unidades_consumidas: 0,
    unidades_penalizadas: 0,
    unidades_revocadas: 0,
    unidades_expiradas: 0,
  };
  return {
    get: () => state,
    holdUnitFn: async () => {
      const r = applyEntitlementTransition(state, { tipoMovimiento: 'retener', cantidad: 1 });
      if (!r.ok) return r;
      state = { ...state, ...r.patch };
      return { ok: true, derecho: state };
    },
    commitUnitFn: async () => {
      const r = applyEntitlementTransition(state, { tipoMovimiento: 'comprometer', cantidad: 1 });
      if (!r.ok) return r;
      state = { ...state, ...r.patch };
      return { ok: true, derecho: state };
    },
    releaseUnitFn: async () => {
      const r = applyEntitlementTransition(state, { tipoMovimiento: 'liberar', cantidad: 1 });
      if (!r.ok) return r;
      state = { ...state, ...r.patch };
      return { ok: true, derecho: state };
    },
  };
}

test('KH-11.5 Saga happy path retiene, reserva sin cobro adicional y compromete', async () => {
  const store = makeStore(1);
  const res = await executePrepaidBookingSaga({
    derechoId: 'der_1',
    operacionId: 'op_happy_1',
    prestadorOperativoId: 'prest_1',
    inicioIso: '2026-12-10T15:00:00Z',
    finIso: '2026-12-10T16:00:00Z',
    holdUnitFn: store.holdUnitFn,
    reserveFn: async () => ({ status: 'confirmed', reservation: { codigo: 'RAC-1', importe_cobrar_minor: 0 } }),
    commitUnitFn: store.commitUnitFn,
    releaseUnitFn: store.releaseUnitFn,
  });

  assert.equal(res.ok, true);
  assert.equal(res.state, 'confirmed');
  assert.equal(store.get().unidades_disponibles, 0);
  assert.equal(store.get().unidades_retenidas, 0);
  assert.equal(store.get().unidades_comprometidas, 1);
});

test('KH-11.5 rechazo definitivo libera retención; timeout NO libera por suposición y reconcilia con tombstone', async () => {
  // 1. Rechazo definitivo -> libera
  const storeRej = makeStore(1);
  const rej = await executePrepaidBookingSaga({
    derechoId: 'der_2',
    operacionId: 'op_rej_1',
    prestadorOperativoId: 'prest_1',
    inicioIso: '2026-12-10T15:00:00Z',
    finIso: '2026-12-10T16:00:00Z',
    holdUnitFn: storeRej.holdUnitFn,
    reserveFn: async () => ({ status: 'rejected_definitive', code: 'provider_slot_conflict' }),
    commitUnitFn: storeRej.commitUnitFn,
    releaseUnitFn: storeRej.releaseUnitFn,
  });
  assert.equal(rej.ok, false);
  assert.equal(rej.state, 'released_after_rejection');
  assert.equal(storeRej.get().unidades_disponibles, 1);
  assert.equal(storeRej.get().unidades_retenidas, 0);

  // 2. Timeout ANTES de confirmar -> unidad permanece retenida; reconciliación cierra tombstone y libera
  const storeToBefore = makeStore(1);
  const toBefore = await executePrepaidBookingSaga({
    derechoId: 'der_3',
    operacionId: 'op_to_before',
    prestadorOperativoId: 'prest_1',
    inicioIso: '2026-12-10T15:00:00Z',
    finIso: '2026-12-10T16:00:00Z',
    holdUnitFn: storeToBefore.holdUnitFn,
    reserveFn: async () => {
      throw new Error('ETIMEDOUT');
    },
    commitUnitFn: storeToBefore.commitUnitFn,
    releaseUnitFn: storeToBefore.releaseUnitFn,
  });
  assert.equal(toBefore.ok, false);
  assert.equal(toBefore.state, 'pending_reconciliation');
  assert.equal(storeToBefore.get().unidades_disponibles, 0);
  assert.equal(storeToBefore.get().unidades_retenidas, 1);

  const recBefore = await reconcileUncertainBooking({
    derechoId: 'der_3',
    operacionId: 'op_to_before',
    queryReservationFn: async () => ({ status: 'closed_absent', reservation: { estado: 'cerrada_ausente' } }),
    commitUnitFn: storeToBefore.commitUnitFn,
    releaseUnitFn: storeToBefore.releaseUnitFn,
  });
  assert.equal(recBefore.ok, true);
  assert.equal(recBefore.resolvedState, 'released');
  assert.equal(storeToBefore.get().unidades_disponibles, 1);
  assert.equal(storeToBefore.get().unidades_retenidas, 0);

  // 3. Timeout DESPUÉS de confirmar -> unidad retenida -> reconciliación detecta confirmed -> compromete
  const storeToAfter = makeStore(1);
  await executePrepaidBookingSaga({
    derechoId: 'der_4',
    operacionId: 'op_to_after',
    prestadorOperativoId: 'prest_1',
    inicioIso: '2026-12-10T15:00:00Z',
    finIso: '2026-12-10T16:00:00Z',
    holdUnitFn: storeToAfter.holdUnitFn,
    reserveFn: async () => ({ status: 'ambiguous' }),
    commitUnitFn: storeToAfter.commitUnitFn,
    releaseUnitFn: storeToAfter.releaseUnitFn,
  });
  assert.equal(storeToAfter.get().unidades_retenidas, 1);

  const recAfter = await reconcileUncertainBooking({
    derechoId: 'der_4',
    operacionId: 'op_to_after',
    queryReservationFn: async () => ({ status: 'confirmed', reservation: { codigo: 'RAC-LATE' } }),
    commitUnitFn: storeToAfter.commitUnitFn,
    releaseUnitFn: storeToAfter.releaseUnitFn,
  });
  assert.equal(recAfter.ok, true);
  assert.equal(recAfter.resolvedState, 'committed');
  assert.equal(storeToAfter.get().unidades_comprometidas, 1);
  assert.equal(storeToAfter.get().unidades_retenidas, 0);
});

test('KH-11.5 políticas de cancelación y orden monotónico de eventos operativos', () => {
  assert.deepEqual(evaluateCancellationPolicy({ cancelledBy: 'beneficiario', hoursBeforeStart: 30, minNoticeHours: 24 }), {
    movement: 'restituir',
    reason: 'cancelacion_en_plazo_restitucion',
  });
  assert.deepEqual(evaluateCancellationPolicy({ cancelledBy: 'beneficiario', hoursBeforeStart: 4, minNoticeHours: 24 }), {
    movement: 'penalizar',
    reason: 'cancelacion_tardia_penalizacion',
  });
  assert.deepEqual(evaluateCancellationPolicy({ cancelledBy: 'especialista', hoursBeforeStart: 1 }), {
    movement: 'restituir',
    reason: 'cancelacion_especialista_restitucion',
  });
  assert.deepEqual(evaluateCancellationPolicy({ cancelledBy: 'no_show' }), {
    movement: 'penalizar',
    reason: 'inasistencia_penalizacion',
  });

  const prestada = validateMonotonicBookingEvent({
    currentVersion: 2,
    incomingEvent: { estado: 'prestada', versionMonotonica: 3 },
  });
  assert.equal(prestada.ok, true);
  assert.equal(prestada.consumesUnit, true);
  assert.equal(prestada.nextVersion, 3);

  const outOfOrder = validateMonotonicBookingEvent({
    currentVersion: 3,
    incomingEvent: { estado: 'reprogramada', versionMonotonica: 2 },
  });
  assert.equal(outOfOrder.ok, false);
  assert.equal(outOfOrder.outOfOrder, true);
  assert.equal(outOfOrder.reviewRequired, true);
  assert.equal(outOfOrder.consumesUnit, false);
});
