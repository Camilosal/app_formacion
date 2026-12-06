import { createHash, randomBytes } from 'node:crypto';
import { factories } from '@strapi/strapi';

const DERECHO_UID: any = 'api::derecho-acompanamiento.derecho-acompanamiento';
const MOVIMIENTO_UID: any = 'api::movimiento-derecho.movimiento-derecho';

const ALLOWED_ORIGINS = new Set([
  'pago_reservas',
  'paquete_incluido',
  'beneficio_institucional',
  'cortesia_admin',
]);

const ALLOWED_TYPES = new Set([
  'sesion_individual',
  'paquete_sesiones',
  'revision_asincrona',
  'hito_acompanamiento',
]);

const ALLOWED_MOVEMENTS = new Set([
  'retener',
  'comprometer',
  'liberar',
  'consumir',
  'penalizar',
  'restituir',
  'expirar',
  'revocar',
  'ajustar',
]);

function cleanStr(v: unknown): string {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
}

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw, 'utf8').digest('hex');
}

function computeOriginKey(input: {
  origen: string;
  ordenId: string;
  lineaId: string;
  componenteId: string;
  beneficiarioSubjectKey: string;
  tipoDerecho: string;
}): string {
  return sha256Hex(
    [
      input.origen.trim(),
      input.ordenId.trim(),
      input.lineaId.trim(),
      input.componenteId.trim(),
      input.beneficiarioSubjectKey.trim(),
      input.tipoDerecho.trim(),
    ].join('|'),
  );
}

function computeOperationIdempotencyKey(derechoId: string, operacionId: string): string {
  return sha256Hex(`${derechoId.trim()}|${operacionId.trim()}`);
}

function computeOperationPayloadHash(input: {
  tipoMovimiento: string;
  cantidad: number;
  reservaRef: string;
  motivo: string;
}): string {
  return sha256Hex(
    JSON.stringify([
      input.tipoMovimiento.trim(),
      input.cantidad,
      input.reservaRef.trim(),
      input.motivo.trim(),
    ]),
  );
}

function generateDerechoCodigo(): string {
  const year = new Date().getUTCFullYear();
  return `DER-${year}-${randomBytes(4).toString('hex').toUpperCase()}`;
}

function deriveNextState(counts: {
  disponibles: number;
  retenidas: number;
  comprometidas: number;
  consumidas: number;
  penalizadas: number;
  revocadas: number;
  expiradas: number;
}): string {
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

function resolveBaseOperacionId(operacionId: string, metadataJson: Record<string, any> | null | undefined): string {
  const metaHold = cleanStr(metadataJson?.holdOperacionId || metadataJson?.hold_operacion_id);
  if (metaHold) return metaHold.replace(/:hold$/, '');
  const metaBase = cleanStr(metadataJson?.baseOperacionId || metadataJson?.base_operacion_id);
  if (metaBase) return metaBase;
  return cleanStr(operacionId).replace(/:(hold|commit|release)$/, '');
}

function validateMovementCorrelation(
  movimientos: Array<Record<string, any>>,
  input: {
    operacionId: string;
    tipoMovimiento: string;
    cantidad: number;
    reservaRef: string;
    metadataJson?: Record<string, any> | null;
  },
): { ok: true; baseOperacionId: string; restoreFrom: string | null } | { ok: false; code: string; error: string } {
  const mov = cleanStr(input.tipoMovimiento);
  const qty = Number(input.cantidad);
  const baseOperacionId = resolveBaseOperacionId(input.operacionId, input.metadataJson);
  const cleanRef = cleanStr(input.reservaRef);

  if (mov === 'comprometer' || mov === 'liberar') {
    const holdOpId =
      cleanStr(input.metadataJson?.holdOperacionId || input.metadataJson?.hold_operacion_id) ||
      (baseOperacionId ? `${baseOperacionId}:hold` : '');
    let heldQty = 0;
    let settledQty = 0;
    for (const m of movimientos) {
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
    return { ok: true, baseOperacionId, restoreFrom: null };
  }

  if (mov === 'consumir' || mov === 'penalizar' || mov === 'restituir') {
    if (input.metadataJson?.administrativeOverride === true) {
      return {
        ok: true,
        baseOperacionId,
        restoreFrom: cleanStr(input.metadataJson?.restoreSource) || 'administrativa',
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
    for (const m of movimientos) {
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
      return { ok: true, baseOperacionId, restoreFrom: 'comprometida' };
    }

    const requestedRestoreSource = cleanStr(input.metadataJson?.restoreSource);
    if (requestedRestoreSource === 'penalizada') {
      if (openPenalized < qty) {
        return {
          ok: false,
          code: 'commitment_already_settled',
          error: 'No existe saldo penalizado pendiente de restitución para esta reserva.',
        };
      }
      return { ok: true, baseOperacionId, restoreFrom: 'penalizada' };
    }
    if (requestedRestoreSource === 'consumida') {
      if (openConsumed < qty) {
        return {
          ok: false,
          code: 'commitment_already_settled',
          error: 'No existe saldo consumido restituible para esta reserva.',
        };
      }
      return { ok: true, baseOperacionId, restoreFrom: 'consumida' };
    }
    if (openCommitted < qty) {
      return {
        ok: false,
        code: 'commitment_already_settled',
        error: 'El compromiso asociado a esta reserva ya fue consumido, penalizado o restituido.',
      };
    }
    return { ok: true, baseOperacionId, restoreFrom: 'comprometida' };
  }

  return { ok: true, baseOperacionId, restoreFrom: null };
}

function applyTransition(
  derecho: Record<string, any>,
  tipoMovimiento: string,
  cantidad: number,
  nowMs: number,
  options: { administrativeOverride?: boolean; restoreFrom?: string | null } = {},
): { ok: true; patch: Record<string, any> } | { ok: false; code: string; error: string } {
  let otorgadas = Number(derecho.unidades_otorgadas || 0);
  let disponibles = Number(derecho.unidades_disponibles || 0);
  let retenidas = Number(derecho.unidades_retenidas || 0);
  let comprometidas = Number(derecho.unidades_comprometidas || 0);
  let consumidas = Number(derecho.unidades_consumidas || 0);
  let penalizadas = Number(derecho.unidades_penalizadas || 0);
  let revocadas = Number(derecho.unidades_revocadas || 0);
  let expiradas = Number(derecho.unidades_expiradas || 0);

  const currentEstado = cleanStr(derecho.estado || 'activo');
  if (currentEstado === 'en_revision') {
    return { ok: false, code: 'entitlement_in_review', error: 'El derecho está en revisión operativa.' };
  }

  if (tipoMovimiento === 'retener') {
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
    if (disponibles < cantidad) {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo disponible insuficiente para retener.' };
    }
    disponibles -= cantidad;
    retenidas += cantidad;
  } else if (tipoMovimiento === 'comprometer') {
    if (retenidas < cantidad) {
      return { ok: false, code: 'insufficient_held_balance', error: 'Unidades retenidas insuficientes para comprometer.' };
    }
    retenidas -= cantidad;
    comprometidas += cantidad;
  } else if (tipoMovimiento === 'liberar') {
    if (retenidas < cantidad) {
      return { ok: false, code: 'insufficient_held_balance', error: 'Unidades retenidas insuficientes para liberar.' };
    }
    retenidas -= cantidad;
    disponibles += cantidad;
  } else if (tipoMovimiento === 'consumir') {
    if (comprometidas < cantidad) {
      return { ok: false, code: 'insufficient_committed_balance', error: 'Unidades comprometidas insuficientes para consumir.' };
    }
    comprometidas -= cantidad;
    consumidas += cantidad;
  } else if (tipoMovimiento === 'penalizar') {
    if (options.administrativeOverride) {
      if (comprometidas >= cantidad) {
        comprometidas -= cantidad;
      } else if (retenidas >= cantidad) {
        retenidas -= cantidad;
      } else if (disponibles >= cantidad) {
        disponibles -= cantidad;
      } else {
        return { ok: false, code: 'insufficient_balance', error: 'Saldo insuficiente para penalizar.' };
      }
    } else {
      if (comprometidas < cantidad) {
        return { ok: false, code: 'insufficient_committed_balance', error: 'Unidades comprometidas insuficientes para penalizar.' };
      }
      comprometidas -= cantidad;
    }
    penalizadas += cantidad;
  } else if (tipoMovimiento === 'restituir') {
    if (options.administrativeOverride) {
      if (comprometidas >= cantidad) {
        comprometidas -= cantidad;
      } else if (penalizadas >= cantidad) {
        penalizadas -= cantidad;
      } else if (consumidas >= cantidad) {
        consumidas -= cantidad;
      } else {
        return { ok: false, code: 'insufficient_restorable_balance', error: 'No hay unidades comprometidas/consumidas/penalizadas para restituir.' };
      }
    } else if (options.restoreFrom === 'penalizada') {
      if (penalizadas < cantidad) {
        return { ok: false, code: 'insufficient_restorable_balance', error: 'No hay unidades penalizadas para restituir.' };
      }
      penalizadas -= cantidad;
    } else if (options.restoreFrom === 'consumida') {
      if (consumidas < cantidad) {
        return { ok: false, code: 'insufficient_restorable_balance', error: 'No hay unidades consumidas para restituir.' };
      }
      consumidas -= cantidad;
    } else {
      if (comprometidas < cantidad) {
        return { ok: false, code: 'insufficient_committed_balance', error: 'Unidades comprometidas insuficientes para restituir.' };
      }
      comprometidas -= cantidad;
    }
    disponibles += cantidad;
  } else if (tipoMovimiento === 'expirar') {
    if (disponibles < cantidad) {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo disponible insuficiente para expirar.' };
    }
    disponibles -= cantidad;
    expiradas += cantidad;
  } else if (tipoMovimiento === 'revocar') {
    if (disponibles < cantidad) {
      return { ok: false, code: 'insufficient_balance', error: 'Saldo disponible insuficiente para revocar.' };
    }
    disponibles -= cantidad;
    revocadas += cantidad;
  } else if (tipoMovimiento === 'ajustar') {
    otorgadas += cantidad;
    disponibles += cantidad;
  } else {
    return { ok: false, code: 'unsupported_movement', error: `Movimiento no soportado: ${tipoMovimiento}` };
  }

  const sum = disponibles + retenidas + comprometidas + consumidas + penalizadas + revocadas + expiradas;
  if (
    sum !== otorgadas ||
    disponibles < 0 ||
    retenidas < 0 ||
    comprometidas < 0 ||
    consumidas < 0 ||
    penalizadas < 0 ||
    revocadas < 0 ||
    expiradas < 0
  ) {
    return { ok: false, code: 'balance_invariant_violation', error: 'Violación de invariante de saldo.' };
  }

  const estado = deriveNextState({
    disponibles,
    retenidas,
    comprometidas,
    consumidas,
    penalizadas,
    revocadas,
    expiradas,
  });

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

export default factories.createCoreController(DERECHO_UID, ({ strapi }) => ({
  async otorgar(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const origen = cleanStr(body.origen);
    const ordenId = cleanStr(body.ordenId || body.orden_id);
    const lineaId = cleanStr(body.lineaId || body.linea_id);
    const componenteId = cleanStr(body.componenteId || body.componente_id);
    const beneficiarioSubjectKey = cleanStr(body.beneficiarioSubjectKey || body.beneficiario_subject_key);
    const tipoDerecho = cleanStr(body.tipoDerecho || body.tipo_derecho || 'sesion_individual');
    const cantidad = Number(body.unidadesOtorgadas ?? body.unidades_otorgadas ?? 1);
    const operacionId = cleanStr(body.operacionId || body.operacion_id || 'otorgar-inicial');

    if (
      !ALLOWED_ORIGINS.has(origen) ||
      !ALLOWED_TYPES.has(tipoDerecho) ||
      !ordenId ||
      !lineaId ||
      !componenteId ||
      !beneficiarioSubjectKey ||
      !Number.isInteger(cantidad) ||
      cantidad < 1
    ) {
      ctx.status = 400;
      ctx.body = {
        ok: false,
        code: 'invalid_entitlement_payload',
        error: 'origen, ordenId, lineaId, componenteId, beneficiarioSubjectKey, tipoDerecho y unidadesOtorgadas (>=1) son obligatorios.',
      };
      return;
    }

    const originKey = computeOriginKey({
      origen,
      ordenId,
      lineaId,
      componenteId,
      beneficiarioSubjectKey,
      tipoDerecho,
    });

    const result = await strapi.db.transaction(async ({ trx }) => {
      await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?))', [originKey]);

      const existing = await strapi.documents(DERECHO_UID).findMany({
        filters: { origin_key: { $eq: originKey } },
        limit: 1,
      });
      if (existing.length > 0) {
        return { ok: true, idempotentReplay: true, derecho: existing[0] };
      }

      const created = await strapi.documents(DERECHO_UID).create({
        data: {
          codigo: cleanStr(body.codigo) || generateDerechoCodigo(),
          origin_key: originKey,
          origen,
          orden_id: ordenId,
          linea_id: lineaId,
          componente_id: componenteId,
          beneficiario_subject_key: beneficiarioSubjectKey,
          tipo_derecho: tipoDerecho,
          ...(body.recursoDocumentId ? { recurso: cleanStr(body.recursoDocumentId) } : {}),
          ...(body.concesionAccesoDocumentId ? { concesion_acceso: cleanStr(body.concesionAccesoDocumentId) } : {}),
          snapshot_id: cleanStr(body.snapshotId || body.snapshot_id) || null,
          version_semver: cleanStr(body.versionSemver || body.version_semver) || null,
          estado: 'activo',
          unidades_otorgadas: cantidad,
          unidades_disponibles: cantidad,
          unidades_retenidas: 0,
          unidades_comprometidas: 0,
          unidades_consumidas: 0,
          unidades_penalizadas: 0,
          unidades_revocadas: 0,
          unidades_expiradas: 0,
          vigencia_desde: cleanStr(body.vigenciaDesde || body.vigencia_desde) || null,
          vigencia_hasta: cleanStr(body.vigenciaHasta || body.vigencia_hasta) || null,
          condiciones_congeladas_json: body.condicionesCongeladasJson || body.condiciones_congeladas_json || null,
        } as any,
      });

      const idempotencyKey = computeOperationIdempotencyKey(created.documentId, operacionId);
      const payloadHash = computeOperationPayloadHash({
        tipoMovimiento: 'otorgar',
        cantidad,
        reservaRef: '',
        motivo: cleanStr(body.motivo || 'Otorgamiento inicial'),
      });

      const mov = await strapi.documents(MOVIMIENTO_UID).create({
        data: {
          idempotency_key: idempotencyKey,
          derecho: created.documentId,
          operacion_id: operacionId,
          tipo_movimiento: 'otorgar',
          cantidad,
          payload_hash: payloadHash,
          estado_resultado: 'activo',
          actor: cleanStr(body.actor || 'sistema'),
          motivo: cleanStr(body.motivo || 'Otorgamiento inicial'),
          metadata_json: body.metadataJson || null,
        } as any,
      });

      return { ok: true, idempotentReplay: false, derecho: created, movimiento: mov };
    });

    ctx.status = 200;
    ctx.body = result;
  },

  async operar(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const derechoDocumentId = cleanStr(body.derechoDocumentId || body.derecho_document_id);
    const codigo = cleanStr(body.codigo);
    const operacionId = cleanStr(body.operacionId || body.operacion_id);
    const tipoMovimiento = cleanStr(body.tipoMovimiento || body.tipo_movimiento);
    const cantidad = Number(body.cantidad ?? 1);
    const reservaRef = cleanStr(body.reservaRef || body.reserva_ref);
    const motivo = cleanStr(body.motivo);
    const actor = cleanStr(body.actor || 'sistema');

    if ((!derechoDocumentId && !codigo) || !operacionId || !ALLOWED_MOVEMENTS.has(tipoMovimiento) || !Number.isInteger(cantidad) || cantidad < 1) {
      ctx.status = 400;
      ctx.body = {
        ok: false,
        code: 'invalid_operation_payload',
        error: 'derechoDocumentId (o codigo), operacionId, tipoMovimiento válido y cantidad (>=1) son requeridos.',
      };
      return;
    }

    const payloadHash = computeOperationPayloadHash({
      tipoMovimiento,
      cantidad,
      reservaRef,
      motivo,
    });

    const outcome = await strapi.db.transaction(async ({ trx }) => {
      let lockedRow: any = null;
      if (derechoDocumentId) {
        lockedRow = await trx('derechos_acompanamiento')
          .where({ document_id: derechoDocumentId })
          .forUpdate()
          .first();
      } else {
        lockedRow = await trx('derechos_acompanamiento')
          .where({ codigo })
          .forUpdate()
          .first();
      }

      if (!lockedRow?.document_id) {
        return { ok: false, status: 404, code: 'entitlement_not_found', error: 'Derecho no encontrado.' };
      }

      const targetDocId = String(lockedRow.document_id);
      const idempotencyKey = computeOperationIdempotencyKey(targetDocId, operacionId);

      const existingMovs = await strapi.documents(MOVIMIENTO_UID).findMany({
        filters: { idempotency_key: { $eq: idempotencyKey } },
        limit: 1,
      });
      if (existingMovs.length > 0) {
        const existingMov: any = existingMovs[0];
        if (existingMov.payload_hash !== payloadHash) {
          return {
            ok: false,
            status: 409,
            code: 'operation_payload_conflict',
            reviewRequired: true,
            error: 'La misma operacionId ya fue ejecutada con parámetros distintos.',
          };
        }
        const currentDerecho = await strapi.documents(DERECHO_UID).findOne({ documentId: targetDocId });
        return {
          ok: true,
          status: 200,
          idempotentReplay: true,
          derecho: currentDerecho,
          movimiento: existingMov,
        };
      }

      const currentDerecho = await strapi.documents(DERECHO_UID).findOne({ documentId: targetDocId });
      if (!currentDerecho) {
        return { ok: false, status: 404, code: 'entitlement_not_found', error: 'Derecho no encontrado.' };
      }

      const prevMovs = (await strapi.documents(MOVIMIENTO_UID).findMany({
        filters: { derecho: { documentId: { $eq: targetDocId } } },
        sort: ['createdAt:asc'],
        limit: 1000,
      })) as Array<Record<string, any>>;

      const metadataJson =
        body.metadataJson && typeof body.metadataJson === 'object' ? (body.metadataJson as Record<string, any>) : null;
      const correlation = validateMovementCorrelation(prevMovs, {
        operacionId,
        tipoMovimiento,
        cantidad,
        reservaRef,
        metadataJson,
      });
      if (!correlation.ok) {
        return { ok: false, status: 409, code: correlation.code, error: correlation.error };
      }

      const trans = applyTransition(currentDerecho, tipoMovimiento, cantidad, Date.now(), {
        administrativeOverride: metadataJson?.administrativeOverride === true,
        restoreFrom: correlation.restoreFrom,
      });
      if (!trans.ok) {
        return { ok: false, status: 409, code: trans.code, error: trans.error };
      }

      const updatedDerecho = await strapi.documents(DERECHO_UID).update({
        documentId: targetDocId,
        data: trans.patch as any,
      });

      const mov = await strapi.documents(MOVIMIENTO_UID).create({
        data: {
          idempotency_key: idempotencyKey,
          derecho: targetDocId,
          operacion_id: operacionId,
          tipo_movimiento: tipoMovimiento,
          cantidad,
          payload_hash: payloadHash,
          reserva_ref: reservaRef || null,
          estado_resultado: trans.patch.estado,
          actor,
          motivo: motivo || null,
          metadata_json: {
            ...(metadataJson || {}),
            baseOperacionId: correlation.baseOperacionId,
          },
        } as any,
      });

      return {
        ok: true,
        status: 200,
        idempotentReplay: false,
        derecho: updatedDerecho,
        movimiento: mov,
      };
    });

    ctx.status = outcome.status || (outcome.ok ? 200 : 409);
    ctx.body = outcome;
  },
}));
