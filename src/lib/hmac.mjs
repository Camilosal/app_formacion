import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

export const DEFAULT_MAX_SKEW_SECONDS = 300;
export const DEFAULT_SSO_TTL_SECONDS = 60;

export function sha256Hex(rawBody) {
  return createHash('sha256').update(rawBody || '', 'utf8').digest('hex');
}

export function buildCanonicalMessage({ timestamp, method, pathAndQuery, rawBody }) {
  return `${timestamp}.${String(method || 'POST').toUpperCase()}.${pathAndQuery}.${sha256Hex(rawBody)}`;
}

export function signCanonicalRequest({ secret, timestamp, method, pathAndQuery, rawBody }) {
  const ts = String(timestamp ?? Math.floor(Date.now() / 1000));
  const message = buildCanonicalMessage({ timestamp: ts, method, pathAndQuery, rawBody });
  const signature = createHmac('sha256', secret).update(message).digest('hex');
  return { timestamp: ts, signature, message };
}

export function verifyCanonicalRequest({
  secret,
  timestampHeader,
  signatureHeader,
  method,
  pathAndQuery,
  rawBody,
  nowMs = Date.now(),
  maxSkewSeconds = DEFAULT_MAX_SKEW_SECONDS,
}) {
  if (!secret || !timestampHeader || !signatureHeader) {
    return { ok: false, reason: 'missing_credentials' };
  }

  const tsNum = Number(String(timestampHeader).trim());
  if (!Number.isFinite(tsNum) || tsNum <= 0) {
    return { ok: false, reason: 'invalid_timestamp' };
  }

  const nowSec = Math.floor(nowMs / 1000);
  if (Math.abs(nowSec - tsNum) > maxSkewSeconds) {
    return { ok: false, reason: 'timestamp_expired' };
  }

  const expected = createHmac('sha256', secret)
    .update(buildCanonicalMessage({ timestamp: String(timestampHeader).trim(), method, pathAndQuery, rawBody }))
    .digest('hex');

  const provided = String(signatureHeader).trim().replace(/^sha256=/i, '');
  if (provided.length !== expected.length) {
    return { ok: false, reason: 'signature_mismatch' };
  }

  const match = timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
  return match ? { ok: true } : { ok: false, reason: 'signature_mismatch' };
}

export function signSsoPayload({ secret, payload }) {
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = createHmac('sha256', secret).update(encoded).digest('base64url');
  return { payload: encoded, sig };
}

export function verifySsoPayload({ secret, encodedPayload, signature, nowMs = Date.now() }) {
  if (!secret || !encodedPayload || !signature) {
    return { ok: false, reason: 'missing_sso_params' };
  }

  const expectedSig = createHmac('sha256', secret).update(encodedPayload).digest('base64url');
  const providedSig = String(signature).trim();
  if (providedSig.length !== expectedSig.length) {
    return { ok: false, reason: 'invalid_signature' };
  }
  if (!timingSafeEqual(Buffer.from(providedSig, 'utf8'), Buffer.from(expectedSig, 'utf8'))) {
    return { ok: false, reason: 'invalid_signature' };
  }

  let parsed;
  try {
    parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    return { ok: false, reason: 'malformed_payload' };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, reason: 'malformed_payload' };
  }

  const nowSec = Math.floor(nowMs / 1000);
  const exp = Number(parsed.exp);
  if (!Number.isFinite(exp) || exp < nowSec) {
    return { ok: false, reason: 'sso_expired' };
  }
  if (exp - nowSec > 300) {
    return { ok: false, reason: 'sso_ttl_too_long' };
  }

  const email = typeof parsed.email === 'string' ? parsed.email.trim().toLowerCase() : '';
  const nonce = typeof parsed.nonce === 'string' ? parsed.nonce.trim() : '';
  if (!email || !email.includes('@') || !nonce || nonce.length < 8) {
    return { ok: false, reason: 'invalid_claims' };
  }

  return {
    ok: true,
    claims: {
      email,
      nombre: typeof parsed.nombre === 'string' && parsed.nombre.trim() ? parsed.nombre.trim() : email.split('@')[0],
      nonce,
      source: typeof parsed.source === 'string' ? parsed.source : 'unknown',
      reservasUserId: typeof parsed.reservasUserId === 'string' ? parsed.reservasUserId : null,
      reservasClienteId: typeof parsed.reservasClienteId === 'string' ? parsed.reservasClienteId : null,
      iwagranjaUserId: typeof parsed.biocorralUserId === 'string' && parsed.biocorralUserId.trim()
        ? parsed.biocorralUserId.trim()
        : typeof parsed.iwagranjaUserId === 'string' ? parsed.iwagranjaUserId : null,
      rol: typeof parsed.rol === 'string' ? parsed.rol : null,
      aliadoId: typeof parsed.aliadoId === 'string' ? parsed.aliadoId : null,
      entitlements: Array.isArray(parsed.entitlements)
        ? parsed.entitlements.filter((item) => typeof item === 'string')
        : [],
      redirectTo: typeof parsed.redirectTo === 'string' ? parsed.redirectTo : '/mi-aprendizaje',
    },
  };
}

export function sanitizeRedirectPath(rawPath, fallback = '/mi-aprendizaje') {
  if (typeof rawPath !== 'string') return fallback;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  return trimmed;
}
