import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  sanitizeRedirectPath,
  signCanonicalRequest,
  signSsoPayload,
  verifyCanonicalRequest,
  verifySsoPayload,
} from '../src/lib/hmac.mjs';

test('firma y verifica petición HMAC canónica dentro de ventana', () => {
  const secret = 'test-hmac-secret-123456';
  const rawBody = JSON.stringify({ eventId: 'evt_1', eventType: 'enrollment.paid' });
  const nowSec = 1_795_000_000;
  const { timestamp, signature } = signCanonicalRequest({
    secret,
    timestamp: nowSec,
    method: 'POST',
    pathAndQuery: '/api/integrations/reservas/enrollment',
    rawBody,
  });

  const okRes = verifyCanonicalRequest({
    secret,
    timestampHeader: timestamp,
    signatureHeader: signature,
    method: 'POST',
    pathAndQuery: '/api/integrations/reservas/enrollment',
    rawBody,
    nowMs: nowSec * 1000 + 30_000,
  });
  assert.equal(okRes.ok, true);

  const tampered = verifyCanonicalRequest({
    secret,
    timestampHeader: timestamp,
    signatureHeader: signature,
    method: 'POST',
    pathAndQuery: '/api/integrations/reservas/enrollment',
    rawBody: rawBody + ' ',
    nowMs: nowSec * 1000,
  });
  assert.equal(tampered.ok, false);
  assert.equal(tampered.reason, 'signature_mismatch');

  const expired = verifyCanonicalRequest({
    secret,
    timestampHeader: timestamp,
    signatureHeader: signature,
    method: 'POST',
    pathAndQuery: '/api/integrations/reservas/enrollment',
    rawBody,
    nowMs: (nowSec + 600) * 1000,
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'timestamp_expired');
});

test('firma y verifica token SSO con expiración corta y sanitización de redirect', () => {
  const secret = 'test-sso-secret-abcdef';
  const nowSec = 1_795_000_000;
  const { payload, sig } = signSsoPayload({
    secret,
    payload: {
      email: 'Productor@Iwage.co ',
      nombre: 'Ana Productora',
      nonce: 'nonce-12345678',
      source: 'iwagranja',
      entitlements: ['iwagranja:PRODUCTOR'],
      redirectTo: '/mi-aprendizaje',
      exp: nowSec + 60,
    },
  });

  const ok = verifySsoPayload({
    secret,
    encodedPayload: payload,
    signature: sig,
    nowMs: nowSec * 1000,
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.claims?.email, 'productor@iwage.co');
  assert.deepEqual(ok.claims?.entitlements, ['iwagranja:PRODUCTOR']);

  const expired = verifySsoPayload({
    secret,
    encodedPayload: payload,
    signature: sig,
    nowMs: (nowSec + 61) * 1000,
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.reason, 'sso_expired');

  assert.equal(sanitizeRedirectPath('https://evil.com'), '/mi-aprendizaje');
  assert.equal(sanitizeRedirectPath('//evil.com'), '/mi-aprendizaje');
  assert.equal(sanitizeRedirectPath('/marca/iwage_granja'), '/marca/iwage_granja');
});
