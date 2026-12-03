import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildFormacionWebhookRequest, dispatchFormacionWebhook } from '../src/lib/notificar-core.mjs';
import { verifyCanonicalRequest } from '../src/lib/hmac.mjs';

test('dispatchFormacionWebhook omite limpiamente cuando no hay webhookUrl configurado', async () => {
  const out = await dispatchFormacionWebhook({
    webhookUrl: '',
    eventType: 'matricula.activada',
    eventId: 'evt-empty-1',
    data: { matriculaCodigo: 'MAT-2026-0001' },
  });
  assert.equal(out.dispatched, false);
  assert.equal(out.skipped, true);
  assert.equal(out.reason, 'webhook_not_configured');
});

test('dispatchFormacionWebhook firma con HMAC-SHA256 e Idempotency-Key verificable', async () => {
  let capturedUrl = '';
  let capturedInit = null;
  const secret = 'n8n-formacion-secret-test';

  const mockFetch = async (url, init) => {
    capturedUrl = String(url);
    capturedInit = init;
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const out = await dispatchFormacionWebhook({
    webhookUrl: 'https://n8n.iwage.co/webhook/formacion-eventos',
    secret,
    eventType: 'certificado.emitido',
    eventId: 'frm_cert_HUB123',
    data: { codigoVerificacion: 'HUB-CERT-123456', email: 'estudiante@iwage.co' },
    fetchImpl: mockFetch,
  });

  assert.equal(out.dispatched, true);
  assert.equal(out.status, 200);
  assert.equal(capturedUrl, 'https://n8n.iwage.co/webhook/formacion-eventos');
  assert.equal(capturedInit.headers['Idempotency-Key'], 'frm_cert_HUB123');
  assert.equal(capturedInit.headers['x-formacion-event'], 'certificado.emitido');

  const check = verifyCanonicalRequest({
    secret,
    timestampHeader: capturedInit.headers['x-formacion-timestamp'],
    signatureHeader: capturedInit.headers['x-formacion-signature'],
    method: 'POST',
    pathAndQuery: '/webhook/formacion-eventos',
    rawBody: capturedInit.body,
  });
  assert.equal(check.ok, true);

  const built = buildFormacionWebhookRequest({
    eventType: 'programa.completado',
    eventId: 'evt-2',
    data: { progress: 100 },
    secret,
  });
  assert.equal(JSON.parse(built.rawBody).service, 'app_formacion');
});
