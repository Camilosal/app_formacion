import crypto from 'node:crypto';

export const OUTBOX_RETRY_DELAYS_MS = [30_000, 120_000, 600_000, 1_800_000, 7_200_000, 86_400_000];
export const OUTBOX_MAX_AUTOMATIC_ATTEMPTS = OUTBOX_RETRY_DELAYS_MS.length + 1;
export const OUTBOX_LEASE_MS = 90_000;

export function computeFormacionOutboxEventId({
  reference,
  transactionId = '',
  eventType,
  targetSlug = '',
} = {}) {
  const canonical = [
    String(reference || '').trim(),
    String(transactionId || '').trim(),
    String(eventType || '').trim(),
    String(targetSlug || '').trim(),
  ].join(':');
  const digest = crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
  return `res_frm_${digest}`;
}

export function mapFormacionEventType(rawEventType) {
  switch (String(rawEventType || '').trim()) {
    case 'enrollment.paid':
    case 'grant.activated':
      return 'grant.activated';
    case 'enrollment.refunded':
    case 'enrollment.cancelled':
    case 'grant.revoked':
      return 'grant.revoked';
    case 'grant.expired':
      return 'grant.expired';
    default:
      return String(rawEventType || '').trim();
  }
}

export function computeNextRetryIso(currentAttempts = 0, now = new Date(), retryAfterMs = null) {
  const attempts = Math.max(0, Number(currentAttempts) || 0);
  if (attempts >= OUTBOX_MAX_AUTOMATIC_ATTEMPTS) {
    return null;
  }
  const idx = Math.min(OUTBOX_RETRY_DELAYS_MS.length - 1, Math.max(0, attempts - 1));
  const baseDelay = OUTBOX_RETRY_DELAYS_MS[idx];
  const delayMs = Number.isFinite(Number(retryAfterMs)) && Number(retryAfterMs) > 0
    ? Math.max(baseDelay, Number(retryAfterMs))
    : baseDelay;
  return new Date(now.getTime() + delayMs).toISOString();
}

export function classifyOutboxDeliveryResponse({
  ok = false,
  status = 0,
  body = null,
  networkError = null,
} = {}) {
  if (networkError) {
    return {
      classification: 'retryable',
      status: status || 0,
      error: String(networkError).slice(0, 160),
      retryAfterMs: null,
    };
  }

  if (ok && body && body.reviewRequired) {
    return {
      classification: 'review_required',
      status,
      error: String(body.reason || body.error || 'review_required').slice(0, 160),
      retryAfterMs: null,
    };
  }

  if (ok) {
    return {
      classification: 'accepted',
      status,
      error: null,
      retryAfterMs: null,
    };
  }

  if (status === 429 || status >= 500 || status === 0) {
    return {
      classification: 'retryable',
      status,
      error: String(body?.error || `http_${status || 'network'}`).slice(0, 160),
      retryAfterMs: null,
    };
  }

  if (status === 400 || status === 404 || status === 409 || status === 422) {
    return {
      classification: 'review_required',
      status,
      error: String(body?.error || body?.code || `http_${status}`).slice(0, 160),
      retryAfterMs: null,
    };
  }

  return {
    classification: 'integration_error',
    status,
    error: String(body?.error || `http_${status}`).slice(0, 160),
    retryAfterMs: null,
  };
}

export function buildFormacionAccessGrantPayload({
  eventId,
  eventType,
  occurredAt = new Date().toISOString(),
  origenActivacion = 'pago_reservas',
  reference,
  offerCode = null,
  amountInCents = null,
  currency = 'COP',
  recursos = [],
  cliente = {},
} = {}) {
  const email = String(cliente?.email || '').trim().toLowerCase();
  const normalizedEventId = String(eventId || '').trim();
  const normalizedType = mapFormacionEventType(eventType);

  return {
    eventId: normalizedEventId,
    eventType: normalizedType,
    occurredAt,
    origenActivacion,
    reference: String(reference || '').trim(),
    ...(offerCode ? { offerCode: String(offerCode).trim() } : {}),
    ...(Number.isFinite(Number(amountInCents)) && Number(amountInCents) > 0
      ? { amountInCents: Math.round(Number(amountInCents)) }
      : {}),
    ...(currency ? { currency: String(currency).trim().toUpperCase() } : {}),
    recursos: (Array.isArray(recursos) ? recursos : []).map((r) => ({
      ...(r.recursoSlug ? { recursoSlug: String(r.recursoSlug).trim() } : {}),
      ...(r.recursoDocumentId ? { recursoDocumentId: String(r.recursoDocumentId).trim() } : {}),
      ...(r.programaSlug ? { programaSlug: String(r.programaSlug).trim() } : {}),
      ...(r.programaDocumentId ? { programaDocumentId: String(r.programaDocumentId).trim() } : {}),
      ...(r.edicionCodigo ? { edicionCodigo: String(r.edicionCodigo).trim() } : {}),
      ...(r.edicionDocumentId ? { edicionDocumentId: String(r.edicionDocumentId).trim() } : {}),
      ...(r.offerCode ? { offerCode: String(r.offerCode).trim() } : {}),
    })),
    cliente: {
      email,
      nombre: String(cliente?.nombre || '').trim() || (email ? email.split('@')[0] : 'Estudiante Hub'),
      telefono: cliente?.telefono || null,
      reservasUserId: cliente?.reservasUserId ? String(cliente.reservasUserId).trim() : null,
      reservasClienteId: cliente?.reservasClienteId || cliente?.documentId || null,
      iwagranjaUserId: cliente?.iwagranjaUserId ? String(cliente.iwagranjaUserId).trim() : null,
    },
  };
}
