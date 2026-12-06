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

export function applyEntitlementTransition(derecho, { tipoMovimiento, cantidad = 1, now = new Date() } = {}) {
  if (!derecho || typeof derecho !== 'object') {
    return { ok: false, code: 'entitlement_not_found', error: 'Derecho no encontrado.' };
  }
  const qty = Number(cantidad);
  const mov = cleanStr(tipoMovimiento);
  if (!Number.isInteger(qty) || qty < 1) {
    return { ok: false, code: 'invalid_quantity', error: 'cantidad debe ser un entero >= 1.' };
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
    if (comprometidas >= qty) {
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
    if (comprometidas >= qty) {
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
