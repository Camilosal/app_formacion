/**
 * Ejecuta la Saga de reserva prepagada:
 * 1) retener unidad localmente en Formación
 * 2) crear reserva en Reservas con misma correlación (operacionId)
 * 3) comprometer solo si confirma; liberar solo si rechazo definitivo; ante timeout/error ambiguo
 *    conservar retención en pending_reconciliation hasta consultar resultado durable.
 */
export async function executePrepaidBookingSaga({
  derechoId,
  operacionId,
  prestadorOperativoId,
  inicioIso,
  finIso,
  holdUnitFn,
  reserveFn,
  commitUnitFn,
  releaseUnitFn,
}) {
  const hold = await holdUnitFn({ derechoId, operacionId });
  if (!hold?.ok) {
    return {
      ok: false,
      state: 'hold_failed',
      requiresReconciliation: false,
      code: hold?.code || 'hold_failed',
      error: hold?.error || 'No fue posible retener la unidad del derecho.',
    };
  }

  let res;
  try {
    res = await reserveFn({
      derechoId,
      operacionId,
      prestadorOperativoId,
      inicioIso,
      finIso,
    });
  } catch (err) {
    return {
      ok: false,
      state: 'pending_reconciliation',
      requiresReconciliation: true,
      error: err?.message || 'Timeout o error ambiguo consultando Reservas.',
    };
  }

  if (res?.status === 'confirmed') {
    const commit = await commitUnitFn({
      derechoId,
      operacionId: `${operacionId}:commit`,
      reservaRef: res?.reservation?.codigo || null,
    });
    return {
      ok: true,
      state: 'confirmed',
      requiresReconciliation: false,
      reservation: res.reservation || null,
      commit,
    };
  }

  if (res?.status === 'rejected_definitive') {
    const release = await releaseUnitFn({
      derechoId,
      operacionId: `${operacionId}:release`,
    });
    return {
      ok: false,
      state: 'released_after_rejection',
      requiresReconciliation: false,
      code: res?.code || 'rejected_definitive',
      error: res?.error || 'La reserva fue rechazada definitivamente.',
      release,
    };
  }

  return {
    ok: false,
    state: 'pending_reconciliation',
    requiresReconciliation: true,
    error: res?.error || 'Resultado ambiguo de reserva; requiere reconciliación.',
  };
}

/**
 * Reconcilia una operación ambigua consultando el estado durable en Reservas con barrera tombstone.
 * Nunca libera por simple TTL sin confirmar ausencia definitiva (closed_absent).
 */
export async function reconcileUncertainBooking({
  derechoId,
  operacionId,
  queryReservationFn,
  commitUnitFn,
  releaseUnitFn,
}) {
  let query;
  try {
    query = await queryReservationFn({ operacionId, cerrarSiAusente: true });
  } catch (err) {
    return {
      ok: false,
      resolvedState: 'pending_reconciliation',
      requiresReconciliation: true,
      error: err?.message || 'Error consultando estado durable en Reservas.',
    };
  }

  if (query?.status === 'confirmed') {
    const commit = await commitUnitFn({
      derechoId,
      operacionId: `${operacionId}:commit`,
      reservaRef: query?.reservation?.codigo || null,
    });
    return {
      ok: true,
      resolvedState: 'committed',
      requiresReconciliation: false,
      reservation: query.reservation || null,
      commit,
    };
  }

  if (query?.status === 'closed_absent') {
    const release = await releaseUnitFn({
      derechoId,
      operacionId: `${operacionId}:release`,
    });
    return {
      ok: true,
      resolvedState: 'released',
      requiresReconciliation: false,
      reservation: query.reservation || null,
      release,
    };
  }

  return {
    ok: false,
    resolvedState: 'pending_reconciliation',
    requiresReconciliation: true,
    error: 'Estado todavía incierto tras consulta.',
  };
}

/**
 * Evalúa política congelada de cancelación o inasistencia sobre 1 unidad.
 */
export function evaluateCancellationPolicy({
  cancelledBy,
  hoursBeforeStart = 0,
  minNoticeHours = 24,
} = {}) {
  const actor = String(cancelledBy || '').trim().toLowerCase();
  if (actor === 'especialista' || actor === 'prestador') {
    return { movement: 'restituir', reason: 'cancelacion_especialista_restitucion' };
  }
  if (actor === 'no_show') {
    return { movement: 'penalizar', reason: 'inasistencia_penalizacion' };
  }
  if (actor === 'beneficiario') {
    const hours = Number(hoursBeforeStart);
    const minH = Number(minNoticeHours);
    if (Number.isFinite(hours) && hours >= minH) {
      return { movement: 'restituir', reason: 'cancelacion_en_plazo_restitucion' };
    }
    return { movement: 'penalizar', reason: 'cancelacion_tardia_penalizacion' };
  }
  return { movement: 'penalizar', reason: 'motivo_cancelacion_no_reconocido' };
}

/**
 * Valida orden monotónico de eventos operativos de agenda y determina consumo de prestación.
 */
export function validateMonotonicBookingEvent({ currentVersion = 0, incomingEvent } = {}) {
  const ver = Number(incomingEvent?.versionMonotonica ?? incomingEvent?.version_monotonica ?? 0);
  const cur = Number(currentVersion || 0);
  if (!Number.isInteger(ver) || ver <= cur) {
    return {
      ok: false,
      outOfOrder: true,
      reviewRequired: true,
      consumesUnit: false,
      nextVersion: cur,
    };
  }
  return {
    ok: true,
    outOfOrder: false,
    reviewRequired: false,
    nextVersion: ver,
    consumesUnit: String(incomingEvent?.estado || '').trim() === 'prestada',
  };
}
