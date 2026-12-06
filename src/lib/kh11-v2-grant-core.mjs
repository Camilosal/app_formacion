import { computeEntitlementOriginKey, ENTITLEMENT_ORIGINS, ENTITLEMENT_TYPES } from './kh11-entitlements-core.mjs';

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

function mapEventOriginToEntitlementOrigin(rawOrigin, { amountInCents = 0, autorizadoMontoCero = false } = {}) {
  const clean = cleanStr(rawOrigin);
  if (ENTITLEMENT_ORIGINS.includes(clean)) return clean;
  if (clean === 'admin' || clean === 'gratis' || clean === 'cortesia') return 'cortesia_admin';
  if (clean === 'codigo_bono' || clean === 'institucional') return 'beneficio_institucional';
  if (amountInCents === 0 && autorizadoMontoCero) return 'paquete_incluido';
  return 'pago_reservas';
}

/**
 * Traduce un evento v2 firmado desde el outbox de Reservas a una operación idempotente sobre
 * `derechos-acompanamiento` en Formación. Devuelve `null` para eventos legacy o sin componente de acompañamiento.
 */
export function planV2EntitlementOperationFromWebhook(body) {
  if (!body || typeof body !== 'object') return null;

  const isV2 =
    cleanStr(body.identityVersion) === 'v2' ||
    cleanStr(body.schemaVersion) === 'kh11.event.v2';
  if (!isV2) return null;

  const eventType = cleanStr(body.eventType);
  const unidades = Number(body.unidadesPrestacion ?? body.unidades_prestacion ?? 0);
  const tipoComponente = cleanStr(
    body.tipoComponente || body.recursos?.[0]?.tipoComponente || '',
  );

  if (tipoComponente && tipoComponente !== 'acompanamiento' && unidades < 1) {
    return null;
  }
  if (!Number.isInteger(unidades) || unidades < 1) {
    return null;
  }

  const ordenId = cleanStr(body.reference || body.ordenCodigo);
  const lineaId = cleanStr(body.lineaId || body.recursos?.[0]?.lineaId);
  const componenteId = cleanStr(body.componenteId || body.recursos?.[0]?.componenteId);
  const beneficiarioSubjectKey = cleanStr(
    body.beneficiarioSubjectKey || body.beneficiaryId || body.recursos?.[0]?.beneficiarioSubjectKey,
  );

  if (!ordenId || !lineaId || !componenteId || !beneficiarioSubjectKey || beneficiarioSubjectKey.includes('@')) {
    return null;
  }

  const origen = mapEventOriginToEntitlementOrigin(body.origenActivacion, {
    amountInCents: Number(body.amountInCents ?? 0),
    autorizadoMontoCero: body.autorizadoMontoCero === true,
  });

  const requestedType = cleanStr(body.tipoDerecho);
  const tipoDerecho = ENTITLEMENT_TYPES.includes(requestedType)
    ? requestedType
    : unidades > 1
      ? 'paquete_sesiones'
      : 'sesion_individual';

  const recursoSlug = cleanStr(body.recursoSlug || body.recursos?.[0]?.recursoSlug) || null;
  const recursoDocumentId =
    cleanStr(body.recursoDocumentId || body.recursos?.[0]?.recursoDocumentId) || null;
  const snapshotId = cleanStr(body.snapshotId) || null;

  const originKey = computeEntitlementOriginKey({
    origen,
    ordenId,
    lineaId,
    componenteId,
    beneficiarioSubjectKey,
    tipoDerecho,
  });

  if (eventType === 'enrollment.paid' || eventType === 'grant.activated') {
    return {
      action: 'otorgar',
      originKey,
      payload: {
        origen,
        ordenId,
        lineaId,
        componenteId,
        beneficiarioSubjectKey,
        tipoDerecho,
        unidadesOtorgadas: unidades,
        snapshotId,
        recursoSlug,
        recursoDocumentId,
        operacionId: `grant_v2_${cleanStr(body.eventId || ordenId)}`,
        motivo: `Activación automática v2 (${eventType})`,
      },
    };
  }

  if (eventType === 'enrollment.refunded' || eventType === 'grant.revoked' || eventType === 'enrollment.cancelled') {
    return {
      action: 'revocar',
      originKey,
      payload: {
        origen,
        ordenId,
        lineaId,
        componenteId,
        beneficiarioSubjectKey,
        tipoDerecho,
        cantidad: unidades,
        operacionId: `rev_v2_${ordenId}_${lineaId}_${componenteId}`,
        motivo: `Revocación v2 (${eventType})`,
      },
    };
  }

  return null;
}
