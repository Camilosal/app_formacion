import { createHash } from 'node:crypto';

export const ENTITLEMENT_ORIGINS = [
  'pago_reservas',
  'paquete_incluido',
  'beneficio_institucional',
  'cortesia_admin',
];

export const ENTITLEMENT_TYPES = [
  'sesion_individual',
  'paquete_sesiones',
  'revision_asincrona',
  'hito_acompanamiento',
];

export const ENTITLEMENT_STATES = [
  'activo',
  'agotado',
  'expirado',
  'revocado',
  'en_revision',
];

export const ENTITLEMENT_MOVEMENT_TYPES = [
  'otorgar',
  'retener',
  'comprometer',
  'liberar',
  'consumir',
  'penalizar',
  'restituir',
  'expirar',
  'revocar',
  'ajustar',
];

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

function sha256Hex(raw) {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

export function computeEntitlementOriginKey({
  origen,
  ordenId,
  lineaId,
  componenteId,
  beneficiarioSubjectKey,
  tipoDerecho,
}) {
  const parts = [
    cleanStr(origen),
    cleanStr(ordenId),
    cleanStr(lineaId),
    cleanStr(componenteId),
    cleanStr(beneficiarioSubjectKey),
    cleanStr(tipoDerecho),
  ];
  if (parts.some((p) => !p)) {
    throw new Error('Todos los componentes de la clave de origen del derecho son obligatorios');
  }
  return sha256Hex(parts.join('|'));
}

export function computeOperationIdempotencyKey(derechoId, operacionId) {
  const d = cleanStr(derechoId);
  const o = cleanStr(operacionId);
  if (!d || !o) throw new Error('derechoId y operacionId son obligatorios');
  return sha256Hex(`${d}|${o}`);
}

export function computeOperationPayloadHash({
  tipoMovimiento,
  cantidad = 1,
  reservaRef = '',
  motivo = '',
}) {
  return sha256Hex(
    JSON.stringify([
      cleanStr(tipoMovimiento),
      Number(cantidad),
      cleanStr(reservaRef),
      cleanStr(motivo),
    ]),
  );
}

function deriveNextEntitlementState(counts) {
  if (counts.disponibles === 0 && counts.retenidas === 0 && counts.comprometidas === 0) {
    if (counts.revocadas > 0 && counts.consumidas === 0 && counts.penalizadas === 0 && counts.expiradas === 0) {
      return 'revocado';
    }
    if (counts.expiradas > 0 && counts.consumidas === 0 && counts.penalizadas === 0 && counts.revocadas === 0) {
      return 'expirado';
    }
    return 'agotado';
  }
  return 'activo';
}

export function resolveBaseOperacionId(operacionId = '', metadataJson = null) {
  const metaHold = cleanStr(metadataJson?.holdOperacionId || metadataJson?.hold_operacion_id);
  if (metaHold) return metaHold.replace(/:hold$/, '');
  const metaBase = cleanStr(metadataJson?.baseOperacionId || metadataJson?.base_operacion_id);
  if (metaBase) return metaBase;
  return cleanStr(operacionId).replace(/:(hold|commit|release)$/, '');
}

/**
 * R1-05: valida que comprometer/liberar afecte una retención específica (baseOperacionId)
 * y que consumir/penalizar/restituir afecte un compromiso específico (reservaRef), nunca solo el saldo agregado.
 */
export function validateMovementCorrelation(
  movimientos = [],
  { operacionId = '', tipoMovimiento = '', cantidad = 1, reservaRef = '', metadataJson = null } = {},
) {
  const mov = cleanStr(tipoMovimiento);
  const qty = Number(cantidad);
  const baseOperacionId = resolveBaseOperacionId(operacionId, metadataJson);
  const cleanRef = cleanStr(reservaRef);
  const list = Array.isArray(movimientos) ? movimientos : [];

  if (mov === 'comprometer' || mov === 'liberar') {
    const holdOpId = cleanStr(metadataJson?.holdOperacionId || metadataJson?.hold_operacion_id) || (baseOperacionId ? `${baseOperacionId}:hold` : '');
    let heldQty = 0;
    let settledQty = 0;
    for (const m of list) {
      const mTipo = cleanStr(m?.tipo_movimiento);
      const mQty = Number(m?.cantidad ?? 0);
      const mOpId = cleanStr(m?.operacion_id);
      const mBase = resolveBaseOperacionId(mOpId, m?.metadata_json);
      if (mTipo === 'retener' && (mOpId === holdOpId || (baseOperacionId && mBase === baseOperacionId))) {
        heldQty += mQty;
      } else if ((mTipo === 'comprometer' || mTipo === 'liberar') && baseOperacionId && mBase === baseOperacionId) {
        settledQty += mQty;
      }
    }
    if (heldQty === 0) {
      return {
        ok: false,
        code: 'hold_reference_not_found',
        error: 'No existe una retención activa asociada a esta operación en este derecho.',
      };
    }
    if (heldQty - settledQty < qty) {
      return {
        ok: false,
        code: 'hold_already_settled',
        error: 'La retención específica de esta operación ya fue comprometida o liberada.',
      };
    }
    return { ok: true, baseOperacionId, reservaRef: cleanRef || null, restoreFrom: null };
  }

  if (mov === 'consumir' || mov === 'penalizar' || mov === 'restituir') {
    if (metadataJson?.administrativeOverride === true) {
      return {
        ok: true,
        baseOperacionId,
        reservaRef: cleanRef || null,
        restoreFrom: cleanStr(metadataJson?.restoreSource) || null,
      };
    }
    if (!cleanRef) {
      return {
        ok: false,
        code: 'commitment_reference_required',
        error: `El movimiento ${mov} requiere reservaRef vinculada a un compromiso específico.`,
      };
    }

    let committedTotal = 0;
    let openCommitted = 0;
    let openPenalized = 0;
    let openConsumed = 0;
    for (const m of list) {
      if (cleanStr(m?.reserva_ref) !== cleanRef) continue;
      const mTipo = cleanStr(m?.tipo_movimiento);
      const mQty = Number(m?.cantidad ?? 0);
      if (mTipo === 'comprometer') {
        committedTotal += mQty;
        openCommitted += mQty;
      } else if (mTipo === 'consumir') {
        openCommitted -= mQty;
        openConsumed += mQty;
      } else if (mTipo === 'penalizar') {
        openCommitted -= mQty;
        openPenalized += mQty;
      } else if (mTipo === 'restituir') {
        const rs = cleanStr(m?.metadata_json?.restoreSource);
        if (rs === 'penalizada') openPenalized -= mQty;
        else if (rs === 'consumida') openConsumed -= mQty;
        else if (openCommitted >= mQty) openCommitted -= mQty;
        else if (openPenalized >= mQty) openPenalized -= mQty;
        else openConsumed -= mQty;
      }
    }

    if (committedTotal === 0) {
      return {
        ok: false,
        code: 'commitment_reference_not_found',
        error: 'La referencia de reserva no corresponde a ningún compromiso de este derecho.',
      };
    }

    if (mov === 'consumir' || mov === 'penalizar') {
      if (openCommitted < qty) {
        return {
          ok: false,
          code: 'commitment_already_settled',
          error: 'El compromiso asociado a esta reserva ya fue liquidado o restituido.',
        };
      }
      return { ok: true, baseOperacionId, reservaRef: cleanRef, restoreFrom: 'comprometida' };
    }

    const requestedRestoreSource = cleanStr(metadataJson?.restoreSource);
    if (requestedRestoreSource === 'penalizada') {
      if (openPenalized < qty) {
        return {
          ok: false,
          code: 'commitment_already_settled',
          error: 'No existe saldo penalizado pendiente de restitución para esta reserva.',
        };
      }
      return { ok: true, baseOperacionId, reservaRef: cleanRef, restoreFrom: 'penalizada' };
    }
    if (requestedRestoreSource === 'consumida') {
      if (openConsumed < qty) {
        return {
          ok: false,
          code: 'commitment_already_settled',
          error: 'No existe saldo consumido restituible para esta reserva.',
        };
      }
      return { ok: true, baseOperacionId, reservaRef: cleanRef, restoreFrom: 'consumida' };
    }
    if (openCommitted < qty) {
      return {
        ok: false,
        code: 'commitment_already_settled',
        error: 'El compromiso asociado a esta reserva ya fue consumido, penalizado o restituido.',
      };
    }
    return { ok: true, baseOperacionId, reservaRef: cleanRef, restoreFrom: 'comprometida' };
  }

  return { ok: true, baseOperacionId, reservaRef: cleanRef || null, restoreFrom: null };
}

export function applyEntitlementTransition(
  derecho,
  {
    tipoMovimiento,
    cantidad = 1,
    now = new Date(),
    movimientos = null,
    operacionId = '',
    reservaRef = '',
    metadataJson = null,
  } = {},
) {
  if (!derecho || typeof derecho !== 'object') {
    return { ok: false, code: 'entitlement_not_found', error: 'Derecho no encontrado.' };
  }
  const qty = Number(cantidad);
  const mov = cleanStr(tipoMovimiento);
  if (!Number.isInteger(qty) || qty < 1) {
    return { ok: false, code: 'invalid_quantity', error: 'cantidad debe ser un entero >= 1.' };
  }

  let correlation = null;
  if (Array.isArray(movimientos)) {
    correlation = validateMovementCorrelation(movimientos, {
      operacionId,
      tipoMovimiento: mov,
      cantidad: qty,
      reservaRef,
      metadataJson,
    });
    if (!correlation.ok) {
      return { ok: false, code: correlation.code, error: correlation.error };
    }
  }

  const currentEstado = cleanStr(derecho.estado || 'activo');
  if (currentEstado === 'en_revision') {
    return { ok: false, code: 'entitlement_in_review', error: 'El derecho está en revisión operativa.' };
  }

  let otorgadas = Number(derecho.unidades_otorgadas || 0);
  let disponibles = Number(derecho.unidades_disponibles || 0);
  let retenidas = Number(derecho.unidades_retenidas || 0);
  let comprometidas = Number(derecho.unidades_comprometidas || 0);
  let consumidas = Number(derecho.unidades_consumidas || 0);
  let penalizadas = Number(derecho.unidades_penalizadas || 0);
  let revocadas = Number(derecho.unidades_revocadas || 0);
  let expiradas = Number(derecho.unidades_expiradas || 0);

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  if (mov === 'retener') {
    if (currentEstado === 'revocado' || currentEstado === 'expirado') {
      return { ok: false, code: `entitlement_${currentEstado}`, error: `No se puede retener un derecho ${currentEstado}.` };
    }
    if (derecho.vigencia_desde) {
      const fromMs = Date.parse(String(derecho.vigencia_desde));
      if (!Number.isFinite(fromMs) || nowMs < fromMs) {
        return { ok: false, code: 'entitlement_not_yet_valid', error: 'El derecho aún no entra en vigencia.' };
      }
    }
    if (derecho.vigencia_hasta) {
      const untilMs = Date.parse(String(derecho.vigencia_hasta));
      if (!Number.isFinite(untilMs) || nowMs >= untilMs) {
        return { ok: false, code: 'entitlement_expired', error: 'El derecho ha expirado.' };
      }
    }
    if (disponibles < qty) {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo disponible insuficiente para retener.' };
    }
    disponibles -= qty;
    retenidas += qty;
  } else if (mov === 'comprometer') {
    if (retenidas < qty) {
      return { ok: false, code: 'insufficient_held_balance', error: 'Unidades retenidas insuficientes para comprometer.' };
    }
    retenidas -= qty;
    comprometidas += qty;
  } else if (mov === 'liberar') {
    if (retenidas < qty) {
      return { ok: false, code: 'insufficient_held_balance', error: 'Unidades retenidas insuficientes para liberar.' };
    }
    retenidas -= qty;
    disponibles += qty;
  } else if (mov === 'consumir') {
    if (comprometidas < qty) {
      return { ok: false, code: 'insufficient_committed_balance', error: 'Unidades comprometidas insuficientes para consumir.' };
    }
    comprometidas -= qty;
    consumidas += qty;
  } else if (mov === 'penalizar') {
    const strictCommitment = Boolean(correlation) && metadataJson?.administrativeOverride !== true;
    if (strictCommitment) {
      if (comprometidas < qty) {
        return { ok: false, code: 'insufficient_committed_balance', error: 'Unidades comprometidas insuficientes para penalizar.' };
      }
      comprometidas -= qty;
    } else if (comprometidas >= qty) {
      comprometidas -= qty;
    } else if (retenidas >= qty) {
      retenidas -= qty;
    } else if (disponibles >= qty) {
      disponibles -= qty;
    } else {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo insuficiente para penalizar.' };
    }
    penalizadas += qty;
  } else if (mov === 'restituir') {
    const strictCommitment = Boolean(correlation) && metadataJson?.administrativeOverride !== true;
    if (strictCommitment) {
      if (correlation.restoreFrom === 'penalizada') {
        if (penalizadas < qty) return { ok: false, code: 'insufficient_restorable_balance', error: 'No hay unidades penalizadas para restituir.' };
        penalizadas -= qty;
      } else if (correlation.restoreFrom === 'consumida') {
        if (consumidas < qty) return { ok: false, code: 'insufficient_restorable_balance', error: 'No hay unidades consumidas para restituir.' };
        consumidas -= qty;
      } else {
        if (comprometidas < qty) return { ok: false, code: 'insufficient_committed_balance', error: 'Unidades comprometidas insuficientes para restituir.' };
        comprometidas -= qty;
      }
    } else if (comprometidas >= qty) {
      comprometidas -= qty;
    } else if (penalizadas >= qty) {
      penalizadas -= qty;
    } else if (consumidas >= qty) {
      consumidas -= qty;
    } else {
      return { ok: false, code: 'insufficient_restorable_balance', error: 'No hay unidades para restituir.' };
    }
    disponibles += qty;
  } else if (mov === 'expirar') {
    if (disponibles < qty) {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo disponible insuficiente para expirar.' };
    }
    disponibles -= qty;
    expiradas += qty;
  } else if (mov === 'revocar') {
    if (disponibles < qty) {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo disponible insuficiente para revocar.' };
    }
    disponibles -= qty;
    revocadas += qty;
  } else if (mov === 'ajustar') {
    otorgadas += qty;
    disponibles += qty;
  } else {
    return { ok: false, code: 'unsupported_movement', error: `Movimiento no soportado: ${mov}` };
  }

  const counts = {
    otorgadas,
    disponibles,
    retenidas,
    comprometidas,
    consumidas,
    penalizadas,
    revocadas,
    expiradas,
  };
  const sum = disponibles + retenidas + comprometidas + consumidas + penalizadas + revocadas + expiradas;
  if (
    sum !== otorgadas ||
    Object.values(counts).some((n) => !Number.isInteger(n) || n < 0)
  ) {
    return { ok: false, code: 'balance_invariant_violation', error: 'Violación de invariante de saldo.' };
  }

  const estado = deriveNextEntitlementState(counts);
  return {
    ok: true,
    patch: {
      estado,
      unidades_otorgadas: otorgadas,
      unidades_disponibles: disponibles,
      unidades_retenidas: retenidas,
      unidades_comprometidas: comprometidas,
      unidades_consumidas: consumidas,
      unidades_penalizadas: penalizadas,
      unidades_revocadas: revocadas,
      unidades_expiradas: expiradas,
    },
  };
}

export function reconcileEntitlementBalance(derecho, movimientos = []) {
  const discrepancies = [];
  const actual = {
    otorgadas: Number(derecho?.unidades_otorgadas ?? 0),
    disponibles: Number(derecho?.unidades_disponibles ?? 0),
    retenidas: Number(derecho?.unidades_retenidas ?? 0),
    comprometidas: Number(derecho?.unidades_comprometidas ?? 0),
    consumidas: Number(derecho?.unidades_consumidas ?? 0),
    penalizadas: Number(derecho?.unidades_penalizadas ?? 0),
    revocadas: Number(derecho?.unidades_revocadas ?? 0),
    expiradas: Number(derecho?.unidades_expiradas ?? 0),
  };

  for (const [k, v] of Object.entries(actual)) {
    if (!Number.isInteger(v) || v < 0) {
      discrepancies.push(`valor_negativo_o_invalido:${k}`);
    }
  }

  const sum =
    actual.disponibles +
    actual.retenidas +
    actual.comprometidas +
    actual.consumidas +
    actual.penalizadas +
    actual.revocadas +
    actual.expiradas;

  if (sum !== actual.otorgadas) {
    discrepancies.push(`suma_proyeccion_descuadrada:${sum}!=${actual.otorgadas}`);
  }

  let expected = null;
  if (Array.isArray(movimientos) && movimientos.length > 0) {
    let sim = {
      estado: 'activo',
      unidades_otorgadas: 0,
      unidades_disponibles: 0,
      unidades_retenidas: 0,
      unidades_comprometidas: 0,
      unidades_consumidas: 0,
      unidades_penalizadas: 0,
      unidades_revocadas: 0,
      unidades_expiradas: 0,
    };

    for (let i = 0; i < movimientos.length; i++) {
      const m = movimientos[i];
      const tipo = cleanStr(m?.tipo_movimiento);
      const qty = Number(m?.cantidad ?? 0);
      if (tipo === 'otorgar') {
        sim.unidades_otorgadas += qty;
        sim.unidades_disponibles += qty;
      } else {
        const res = applyEntitlementTransition(sim, {
          tipoMovimiento: tipo,
          cantidad: qty,
          now: m?.createdAt || new Date(),
        });
        if (!res.ok) {
          discrepancies.push(`movimiento_invalido[${i}]:${res.code}`);
        } else {
          sim = { ...sim, ...res.patch };
        }
      }
    }

    expected = {
      otorgadas: sim.unidades_otorgadas,
      disponibles: sim.unidades_disponibles,
      retenidas: sim.unidades_retenidas,
      comprometidas: sim.unidades_comprometidas,
      consumidas: sim.unidades_consumidas,
      penalizadas: sim.unidades_penalizadas,
      revocadas: sim.unidades_revocadas,
      expiradas: sim.unidades_expiradas,
    };

    for (const k of Object.keys(expected)) {
      if (expected[k] !== actual[k]) {
        discrepancies.push(`deriva_historial:${k}:${actual[k]}!=${expected[k]}`);
      }
    }
  }

  return {
    ok: discrepancies.length === 0,
    discrepancies,
    actual,
    expected,
  };
}
