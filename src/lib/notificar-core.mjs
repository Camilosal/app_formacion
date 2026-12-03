import { signCanonicalRequest } from './hmac.mjs';

export function buildFormacionWebhookRequest({
  eventType,
  eventId,
  data,
  secret = '',
  timestamp,
}) {
  const ts = String(timestamp ?? Math.floor(Date.now() / 1000));
  const payload = {
    schemaVersion: '1.0',
    service: 'app_formacion',
    eventId,
    eventType,
    timestamp: new Date().toISOString(),
    data: data && typeof data === 'object' ? data : {},
  };
  const rawBody = JSON.stringify(payload);
  const headers = {
    'Content-Type': 'application/json',
    'Idempotency-Key': String(eventId || ''),
    'x-formacion-event': String(eventType || ''),
    'x-formacion-timestamp': ts,
  };
  if (secret) {
    const signed = signCanonicalRequest({
      secret,
      timestamp: ts,
      method: 'POST',
      pathAndQuery: '/webhook/formacion-eventos',
      rawBody,
    });
    headers['x-formacion-signature'] = signed.signature;
  }
  return { rawBody, headers, payload };
}

export async function dispatchFormacionWebhook({
  webhookUrl,
  secret = '',
  eventType,
  eventId,
  data,
  fetchImpl = globalThis.fetch,
}) {
  const cleanUrl = String(webhookUrl || '').trim();
  if (!cleanUrl) {
    return { dispatched: false, skipped: true, reason: 'webhook_not_configured' };
  }

  const { rawBody, headers } = buildFormacionWebhookRequest({
    eventType,
    eventId,
    data,
    secret: String(secret || '').trim(),
  });

  try {
    const res = await fetchImpl(cleanUrl, {
      method: 'POST',
      headers,
      body: rawBody,
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) {
      return { dispatched: false, status: res.status, reason: `http_${res.status}` };
    }
    return { dispatched: true, status: res.status };
  } catch (err) {
    return { dispatched: false, reason: err?.message || 'network_error' };
  }
}
