import { evaluateVersionAccess } from './kh-domain-core.mjs';

export const DEFAULT_IWAGRANJA_INCLUDED_SLUGS = ['escuela-operacion-iwagranja'];
export const IWAGRANJA_ROUTE_PREFIX = 'iwg-ruta-';

function cleanStr(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function cleanEmail(value) {
  return cleanStr(value).toLowerCase();
}

/**
 * Resuelve la identidad del estudiante siguiendo prioridad estricta:
 * reservas_user_id -> reservas_cliente_id -> iwagranja_user_id -> email.
 * Si hay conflicto entre identificadores o con el dueño del email, nunca fusiona.
 */
export function resolveIdentityCandidate({
  existingByReservasUserId = null,
  existingByReservasClienteId = null,
  existingByIwaGranjaUserId = null,
  existingByEmail = null,
  incoming = {},
} = {}) {
  const email = cleanEmail(incoming.email);
  const reservasUserId = cleanStr(incoming.reservasUserId);
  const reservasClienteId = cleanStr(incoming.reservasClienteId);
  const iwagranjaUserId = cleanStr(incoming.iwagranjaUserId);

  const matched = [
    existingByReservasUserId && { key: 'reservas_user_id', rec: existingByReservasUserId },
    existingByReservasClienteId && { key: 'reservas_cliente_id', rec: existingByReservasClienteId },
    existingByIwaGranjaUserId && { key: 'iwagranja_user_id', rec: existingByIwaGranjaUserId },
    existingByEmail && { key: 'email', rec: existingByEmail },
  ].filter(Boolean);

  if (matched.length === 0) {
    return {
      action: 'create',
      student: null,
      linkFields: {
        ...(reservasUserId ? { reservas_user_id: reservasUserId } : {}),
        ...(reservasClienteId ? { reservas_cliente_id: reservasClienteId } : {}),
        ...(iwagranjaUserId ? { iwagranja_user_id: iwagranjaUserId } : {}),
      },
    };
  }

  const distinctDocIds = new Set(matched.map((m) => cleanStr(m.rec.documentId || String(m.rec.id || ''))));
  if (distinctDocIds.size > 1) {
    return {
      action: 'conflict',
      reason: 'multiple_students_match_identifiers',
      matchedKeys: matched.map((m) => m.key),
    };
  }

  const candidate = matched[0].rec;
  if (
    reservasUserId &&
    cleanStr(candidate.reservas_user_id) &&
    cleanStr(candidate.reservas_user_id) !== reservasUserId
  ) {
    return { action: 'conflict', reason: 'reservas_user_id_mismatch' };
  }
  if (
    reservasClienteId &&
    cleanStr(candidate.reservas_cliente_id) &&
    cleanStr(candidate.reservas_cliente_id) !== reservasClienteId
  ) {
    return { action: 'conflict', reason: 'reservas_cliente_id_mismatch' };
  }
  if (
    iwagranjaUserId &&
    cleanStr(candidate.iwagranja_user_id) &&
    cleanStr(candidate.iwagranja_user_id) !== iwagranjaUserId
  ) {
    return { action: 'conflict', reason: 'iwagranja_user_id_mismatch' };
  }
  if (email && cleanEmail(candidate.email) && cleanEmail(candidate.email) !== email) {
    return { action: 'conflict', reason: 'email_mismatch_for_external_id' };
  }

  const linkFields = {};
  if (reservasUserId && !cleanStr(candidate.reservas_user_id)) {
    linkFields.reservas_user_id = reservasUserId;
  }
  if (reservasClienteId && !cleanStr(candidate.reservas_cliente_id)) {
    linkFields.reservas_cliente_id = reservasClienteId;
  }
  if (iwagranjaUserId && !cleanStr(candidate.iwagranja_user_id)) {
    linkFields.iwagranja_user_id = iwagranjaUserId;
  }

  return {
    action: Object.keys(linkFields).length > 0 ? 'link_and_use' : 'use',
    student: candidate,
    linkFields,
  };
}

export function parseIwaGranjaIncludedSlugs(envValue) {
  const raw = cleanStr(envValue);
  if (!raw) return [...DEFAULT_IWAGRANJA_INCLUDED_SLUGS];
  const parsed = raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
  return parsed.length > 0 ? Array.from(new Set(parsed)) : [...DEFAULT_IWAGRANJA_INCLUDED_SLUGS];
}

/**
 * Decisión D-03: suscripciones elegibles de IwaGranja conceden acceso únicamente a la
 * Escuela de Operación y rutas explícitamente configuradas; nunca acceso indiscriminado.
 */
export function isResourceAllowedForIwaGranjaSubscription({
  recursoSlug,
  oferta = null,
  includedSlugs = DEFAULT_IWAGRANJA_INCLUDED_SLUGS,
} = {}) {
  const slug = cleanStr(recursoSlug).toLowerCase();
  if (!slug) return { allowed: false, reason: 'missing_recurso_slug' };

  const normalizedIncluded = Array.isArray(includedSlugs)
    ? includedSlugs.map((s) => cleanStr(s).toLowerCase()).filter(Boolean)
    : DEFAULT_IWAGRANJA_INCLUDED_SLUGS;

  if (normalizedIncluded.includes(slug)) {
    return { allowed: true, reason: 'configured_included_slug' };
  }

  const isRouteSlug = slug.startsWith(IWAGRANJA_ROUTE_PREFIX);
  const hasExplicitEntitlement = cleanStr(oferta?.entitlement_requerido) === 'iwagranja:paid';
  if (isRouteSlug && hasExplicitEntitlement) {
    return { allowed: true, reason: 'explicit_iwagranja_route_entitlement' };
  }

  return { allowed: false, reason: 'iwagranja_subscription_not_included' };
}

/**
 * Verifica que el evento de pago entrante coincida exactamente con el precio y moneda
 * resueltos desde la oferta en backend (nunca confiar en datos alterados).
 */
export function validateIncomingPaymentConsistency({
  oferta,
  amountInCents = null,
  montoCop = null,
  currency = null,
  origenActivacion = 'pago_reservas',
} = {}) {
  if (origenActivacion !== 'pago_reservas') {
    return { ok: true };
  }
  if (!oferta) {
    return { ok: false, reason: 'missing_offer_for_paid_event' };
  }
  if (oferta.disponibilidad_comercial === 'preventa') {
    return { ok: false, reason: 'presale_disabled_v1' };
  }

  const expectedCurrency = cleanStr(oferta.moneda || 'COP').toUpperCase() || 'COP';
  const actualCurrency = cleanStr(currency || expectedCurrency).toUpperCase();
  if (actualCurrency !== expectedCurrency) {
    return {
      ok: false,
      reason: 'payment_currency_mismatch',
      expectedCurrency,
      actualCurrency,
    };
  }

  const expectedCents = Math.round(Number(oferta.precio_cop || 0) * 100);
  if (oferta.es_gratuita || expectedCents <= 0) {
    if (amountInCents !== null && amountInCents !== undefined && Number(amountInCents) > 0) {
      return {
        ok: false,
        reason: 'free_offer_received_paid_amount',
        expectedAmountInCents: expectedCents,
        actualAmountInCents: Number(amountInCents),
      };
    }
    return { ok: true };
  }

  let providedCents = null;
  if (amountInCents !== null && amountInCents !== undefined && amountInCents !== '') {
    providedCents = Number(amountInCents);
  } else if (montoCop !== null && montoCop !== undefined && montoCop !== '') {
    providedCents = Math.round(Number(montoCop) * 100);
  }

  if (providedCents !== null) {
    if (!Number.isFinite(providedCents) || providedCents !== expectedCents) {
      return {
        ok: false,
        reason: 'payment_amount_mismatch',
        expectedAmountInCents: expectedCents,
        actualAmountInCents: providedCents,
      };
    }
  }

  return { ok: true };
}

function parseIsoMs(value) {
  if (!value) return null;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : null;
}

/**
 * Evalúa la transición de un AccessGrant ante activación, revocación o expiración,
 * aplicando protección AJ-13 contra eventos fuera de orden.
 */
export function evaluateGrantTransition({
  eventType,
  existingGrant = null,
  occurredAt = null,
} = {}) {
  const cleanType = cleanStr(eventType);
  const isActivation = cleanType === 'grant.activated' || cleanType === 'enrollment.paid';
  const isRevocation =
    cleanType === 'grant.revoked' ||
    cleanType === 'enrollment.refunded' ||
    cleanType === 'enrollment.cancelled';
  const isExpiration = cleanType === 'grant.expired';

  if (!isActivation && !isRevocation && !isExpiration) {
    return { action: 'unsupported_event', reason: `unsupported:${cleanType}` };
  }

  if (isActivation) {
    if (!existingGrant) {
      return { action: 'create_active', reason: 'new_grant' };
    }
    if (existingGrant.estado === 'revocado') {
      return { action: 'ignore_out_of_order', reason: 'already_revoked' };
    }
    const occurredMs = parseIsoMs(occurredAt);
    const updatedMs = parseIsoMs(existingGrant.revocado_at || existingGrant.otorgado_at);
    if (existingGrant.estado === 'expirado' && occurredMs !== null && updatedMs !== null && occurredMs <= updatedMs) {
      return { action: 'ignore_out_of_order', reason: 'stale_activation_after_expiration' };
    }
    if (existingGrant.estado === 'activo') {
      return { action: 'idempotent', reason: 'already_active' };
    }
    if (existingGrant.estado === 'pendiente') {
      return { action: 'activate_pending', reason: 'pending_to_active' };
    }
    return { action: 'ignore_out_of_order', reason: `cannot_reactivate_state_${existingGrant.estado}` };
  }

  if (isRevocation) {
    if (!existingGrant) {
      return { action: 'create_revoked_tombstone', reason: 'revoked_before_activation' };
    }
    if (existingGrant.estado === 'revocado') {
      return { action: 'idempotent', reason: 'already_revoked' };
    }
    return { action: 'revoke_existing', reason: 'grant_revoked' };
  }

  // Expiración explícita
  if (!existingGrant) {
    return { action: 'noop', reason: 'missing_grant_for_expiration' };
  }
  if (existingGrant.estado === 'revocado' || existingGrant.estado === 'expirado') {
    return { action: 'idempotent', reason: `already_${existingGrant.estado}` };
  }
  return { action: 'expire_existing', reason: 'grant_expired' };
}

export function isGrantCurrentlyActive(grant, now = new Date()) {
  if (!grant || grant.estado !== 'activo') return false;
  if (!grant.expira_at) return true;
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const expMs = new Date(grant.expira_at).getTime();
  return Number.isFinite(expMs) && expMs > nowMs;
}

/**
 * Recalcula el estado de la matrícula opcional N:1 tras revocación o expiración de una concesión.
 * D-04: preserva progreso, evidencias y certificados; mantiene activa si queda otra concesión válida.
 */
export function computeMatriculaStatusAfterGrantChange({
  currentMatricula = null,
  remainingGrants = [],
  hasCertificado = false,
  now = new Date(),
} = {}) {
  if (!currentMatricula) return null;

  const hasAnotherValidGrant = (Array.isArray(remainingGrants) ? remainingGrants : []).some((g) =>
    isGrantCurrentlyActive(g, now),
  );

  if (hasAnotherValidGrant) {
    return currentMatricula.estado === 'completada' ? 'completada' : 'activa';
  }

  if (hasCertificado || Boolean(currentMatricula.certificado)) {
    return 'en_revision';
  }
  return 'revocada';
}

/**
 * Evalúa la autorización para descargar un activo privado por asset_key.
 * Regla 5.4: el fallback por matrícula legacy aplica únicamente a recursos aún no migrados
 * y JAMÁS puede eludir un AccessGrant revocado, expirado o suspendido.
 */
export function evaluateAssetDownloadAccess({
  activo,
  version = null,
  recurso = null,
  session = null,
  isOperator = false,
  operatorCanAccessBrand = false,
  grants = [],
  legacyMatricula = null,
  isMigratedResource = true,
  now = new Date(),
} = {}) {
  if (!activo || activo.activo === false) {
    return { allowed: false, status: 404, code: 'asset_not_found' };
  }
  if (activo.storage_driver !== 'private_fs' || typeof activo.ruta_privada !== 'string' || !activo.ruta_privada.startsWith('recursos/')) {
    return { allowed: false, status: 404, code: 'asset_not_downloadable' };
  }

  if (version?.estado === 'borrador') {
    if (isOperator && operatorCanAccessBrand) {
      return { allowed: true, status: 200, reason: 'operator_draft_preview' };
    }
    return { allowed: false, status: 403, code: 'version_draft' };
  }

  const securityWithdrawal = cleanStr(version?.motivo_retiro_seguridad || version?.motivo_retiro);
  if (version?.estado === 'retirada' || (version?.estado === 'archivada' && securityWithdrawal)) {
    return { allowed: false, status: 403, code: 'version_withdrawn' };
  }

  if (activo.visibilidad === 'publico' || activo.visibilidad === 'preview') {
    return { allowed: true, status: 200, reason: `visibility_${activo.visibilidad}` };
  }

  if (isOperator) {
    if (!operatorCanAccessBrand) {
      return { allowed: false, status: 403, code: 'operator_brand_forbidden' };
    }
    return { allowed: true, status: 200, reason: 'operator_authorized' };
  }

  if (!session || (!cleanStr(session.subjectKey) && !cleanStr(session.estudianteDocumentId))) {
    return { allowed: false, status: 401, code: 'auth_required' };
  }

  const normalizedGrants = Array.isArray(grants) ? grants : [];
  const targetSemver = cleanStr(version?.semver || version?.version_semver);
  const versionEstado = cleanStr(version?.estado || 'publicada');

  let lastDeniedReason = 'no_grant';
  for (const grant of normalizedGrants) {
    const evalRes = evaluateVersionAccess({
      targetSemver,
      versionEstado,
      grant,
      now,
    });
    if (evalRes.allowed) {
      return {
        allowed: true,
        status: 200,
        reason: evalRes.reason,
        grantCodigo: grant.codigo || null,
      };
    }
    lastDeniedReason = evalRes.reason || lastDeniedReason;
  }

  // Fallback legacy prohibido si el recurso ya está migrado o si existe cualquier historial de concesión
  if (isMigratedResource || normalizedGrants.length > 0 || recurso?.documentId) {
    return {
      allowed: false,
      status: 403,
      code: 'grant_denied',
      reason: lastDeniedReason,
    };
  }

  if (legacyMatricula && (legacyMatricula.estado === 'activa' || legacyMatricula.estado === 'completada')) {
    return { allowed: true, status: 200, reason: 'legacy_matricula_unmigrated' };
  }

  return {
    allowed: false,
    status: 403,
    code: 'grant_denied',
    reason: lastDeniedReason,
  };
}

export function canOperatorAccessRecurso({ operatorSession = null, recurso = null } = {}) {
  if (!operatorSession) return false;
  const role = cleanStr(operatorSession.role).toLowerCase();
  if (role === 'superadmin') return true;
  const marcas = Array.isArray(operatorSession.marcas)
    ? operatorSession.marcas.map((m) => cleanStr(m).toLowerCase()).filter(Boolean)
    : [];
  const programas = Array.isArray(operatorSession.programas)
    ? operatorSession.programas.map((p) => cleanStr(p).toLowerCase()).filter(Boolean)
    : [];
  const marcaSlug = cleanStr(recurso?.marca?.slug).toLowerCase();
  const recursoSlug = cleanStr(recurso?.slug).toLowerCase();
  const progSlug = cleanStr(recurso?.programa_aprendizaje?.slug).toLowerCase();
  if (marcaSlug && marcas.includes(marcaSlug)) return true;
  if (recursoSlug && programas.includes(recursoSlug)) return true;
  if (progSlug && programas.includes(progSlug)) return true;
  return false;
}
