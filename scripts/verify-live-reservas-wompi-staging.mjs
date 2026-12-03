#!/usr/bin/env node
/**
 * verify-live-reservas-wompi-staging.mjs
 * Prueba E2E en vivo entre formacion_staging <-> reservas_staging <-> Wompi Sandbox real
 * (https://sandbox.wompi.co/v1).
 *
 * USO EXCLUSIVO EN STAGING. Jamás ejecutar contra producción.
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { signSsoPayload } from '../src/lib/hmac.mjs';

function loadEnv(path) {
  const out = {};
  for (const line of fs.readFileSync(path, 'utf8').split('\n')) {
    const t = line.trim();
    if (!t || t.startsWith('#')) continue;
    const eq = t.indexOf('=');
    if (eq <= 0) continue;
    let v = t.slice(eq + 1).trim();
    if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) {
      v = v.slice(1, -1);
    }
    out[t.slice(0, eq).trim()] = v;
  }
  return out;
}

const FENV = loadEnv(process.env.FORMACION_STAGING_ENV || '/tmp/formacion-staging.env');
const RENV = loadEnv(process.env.RESERVAS_STAGING_ENV || '/tmp/reservas-staging.env');

const FORMACION_APP = (process.env.FORMACION_APP_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const RESERVAS_APP = (process.env.RESERVAS_APP_URL || 'http://127.0.0.1:4339').replace(/\/+$/, '');
const RESERVAS_STRAPI = (process.env.RESERVAS_STRAPI_URL || 'http://127.0.0.1:1352').replace(/\/+$/, '');
const SINK_URL = (process.env.FORMACION_SINK_URL || 'http://127.0.0.1:8029').replace(/\/+$/, '');
const WOMPI_API = 'https://sandbox.wompi.co/v1';

assert.ok(RENV.WOMPI_PUBLIC_KEY?.startsWith('pub_test_'), 'WOMPI_PUBLIC_KEY debe ser pub_test_');
assert.ok(RENV.WOMPI_PRIVATE_KEY?.startsWith('prv_test_'), 'WOMPI_PRIVATE_KEY debe ser prv_test_');
assert.ok(RENV.WOMPI_INTEGRITY_SECRET, 'Falta WOMPI_INTEGRITY_SECRET');
assert.ok(RENV.WOMPI_EVENTS_SECRET, 'Falta WOMPI_EVENTS_SECRET');
assert.ok(RENV.RESERVAS_STAGING_STRAPI_TOKEN, 'Falta RESERVAS_STAGING_STRAPI_TOKEN');

const summary = [];
function pass(id, detail) {
  summary.push({ id, detail });
  console.log(`PASS [${id}] ${detail}`);
}

async function reqJson(url, opts = {}) {
  const res = await fetch(url, opts);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function reservasStrapiReq(method, path, body) {
  return reqJson(`${RESERVAS_STRAPI}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RENV.RESERVAS_STAGING_STRAPI_TOKEN}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function buildMinimalPdf(label) {
  const text = `BT /F1 12 Tf 48 720 Td (${label.replace(/[()\\]/g, '')}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${text.length} >> stream
${text}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000340 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
410
%%EOF
`;
  return Buffer.from(pdf, 'utf8');
}

async function loginFormacionOperator(username, password) {
  const res = await fetch(`${FORMACION_APP}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: username, pass: password }),
  });
  assert.equal(res.status, 200, `Login operador formación falló para ${username}`);
  const match = (res.headers.get('set-cookie') || '').match(/formacion_staging_op_session=([^;]+)/);
  assert.ok(match, 'Falta cookie operador formación');
  return `formacion_staging_op_session=${match[1]}`;
}

async function loginFormacionStudent(email, nombre) {
  const { payload, sig } = signSsoPayload({
    secret: FENV.STAGING_RESERVAS_SSO_SECRET,
    payload: {
      email,
      nombre,
      nonce: `live-${crypto.randomUUID()}`,
      source: 'reservas',
      exp: Math.floor(Date.now() / 1000) + 300,
    },
  });
  const res = await fetch(
    `${FORMACION_APP}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`,
    { redirect: 'manual' },
  );
  assert.equal(res.status, 302, 'SSO estudiante debe redirigir con cookie');
  const match = (res.headers.get('set-cookie') || '').match(/formacion_staging_session=([^;]+)/);
  assert.ok(match, 'Falta cookie sesión estudiante');
  return `formacion_staging_session=${match[1]}`;
}

async function loginReservasAdmin() {
  const res = await fetch(`${RESERVAS_APP}/api/portal/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: RENV.RESERVAS_STAGING_ADMIN_USER,
      password: RENV.RESERVAS_STAGING_ADMIN_PASS,
    }),
  });
  assert.equal(res.status, 200, `Login admin reservas falló: ${res.status}`);
  const match = (res.headers.get('set-cookie') || '').match(/admin_session=([^;]+)/);
  assert.ok(match, 'Falta cookie admin_session en reservas_staging');
  return `admin_session=${match[1]}`;
}

async function createWompiSandboxCardTransaction({
  reference,
  amountInCents,
  currency = 'COP',
  email,
  fullName,
  cardNumber,
  cvc,
}) {
  const merchantRes = await reqJson(`${WOMPI_API}/merchants/${encodeURIComponent(RENV.WOMPI_PUBLIC_KEY)}`);
  assert.equal(merchantRes.status, 200, `Wompi /merchants falló: ${merchantRes.text}`);
  const acceptanceToken = merchantRes.json?.data?.presigned_acceptance?.acceptance_token;
  const personalAuthToken = merchantRes.json?.data?.presigned_personal_data_auth?.acceptance_token;
  assert.ok(acceptanceToken, 'Wompi /merchants no devolvió acceptance_token');

  const tokenRes = await reqJson(`${WOMPI_API}/tokens/cards`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RENV.WOMPI_PUBLIC_KEY}`,
    },
    body: JSON.stringify({
      number: cardNumber,
      cvc,
      exp_month: '12',
      exp_year: '29',
      card_holder: fullName,
    }),
  });
  assert.ok(
    tokenRes.status === 200 || tokenRes.status === 201,
    `Wompi /tokens/cards falló (${tokenRes.status}): ${tokenRes.text}`,
  );
  const cardToken = tokenRes.json?.data?.id;
  assert.ok(cardToken, 'Falta token de tarjeta Wompi');

  const signature = crypto
    .createHash('sha256')
    .update(`${reference}${amountInCents}${currency}${RENV.WOMPI_INTEGRITY_SECRET}`)
    .digest('hex');

  const txCreateRes = await reqJson(`${WOMPI_API}/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RENV.WOMPI_PRIVATE_KEY}`,
    },
    body: JSON.stringify({
      acceptance_token: acceptanceToken,
      ...(personalAuthToken ? { accept_personal_auth: personalAuthToken } : {}),
      amount_in_cents: amountInCents,
      currency,
      customer_email: email,
      reference,
      signature,
      payment_method: {
        type: 'CARD',
        token: cardToken,
        installments: 1,
      },
      customer_data: {
        full_name: fullName,
        phone_number: '573005556677',
      },
    }),
  });
  assert.ok(
    txCreateRes.status === 200 || txCreateRes.status === 201,
    `Wompi POST /transactions falló (${txCreateRes.status}): ${txCreateRes.text}`,
  );
  const txId = txCreateRes.json?.data?.id;
  assert.ok(txId, 'Wompi no devolvió id de transacción');

  // Esperar estado terminal en Wompi Sandbox (APPROVED / DECLINED / ERROR)
  for (let i = 0; i < 20; i += 1) {
    const check = await reqJson(`${WOMPI_API}/transactions/${encodeURIComponent(txId)}`, {
      headers: { Authorization: `Bearer ${RENV.WOMPI_PRIVATE_KEY}` },
    });
    assert.equal(check.status, 200, `Wompi GET /transactions/${txId} falló: ${check.text}`);
    const tx = check.json?.data;
    if (tx?.status && tx.status !== 'PENDING') {
      return tx;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error(`Timeout esperando estado terminal Wompi Sandbox para ${txId}`);
}

async function sendSignedWompiWebhook(tx) {
  const ts = Math.floor(Date.now() / 1000);
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  const rawChecksum = `${tx.id}${tx.status}${tx.amount_in_cents}${ts}${RENV.WOMPI_EVENTS_SECRET}`;
  const checksum = crypto.createHash('sha256').update(rawChecksum).digest('hex');

  return reqJson(`${RESERVAS_APP}/api/pagos/webhook`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-event-checksum': checksum,
    },
    body: JSON.stringify({
      event: 'transaction.updated',
      environment: 'test',
      timestamp: ts,
      sent_at: new Date().toISOString(),
      signature: { properties, checksum },
      data: { transaction: tx },
    }),
  });
}

async function waitForFormacionAppHealthy() {
  for (let i = 0; i < 30; i += 1) {
    try {
      const r = await reqJson(`${FORMACION_APP}/api/health`);
      if (r.status === 200 && r.json?.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error('formacion_staging_app no volvió a estado healthy');
}

async function main() {
  const ts = Date.now();
  const adminFormCookie = await loginFormacionOperator('stg_admin', 'StgAdmin#2026!');

  // 1. Publicar un recurso pagado limpio + PDF privado SHA-256 y sincronizar catálogo completo hacia reservas_staging
  const slugLive = `stg-wompi-live-${ts}`;
  const offerCode = `OF-${slugLive}-1`;
  const resSlug = `frm-${slugLive}`;
  const assetKey = `stg-wompi-asset-${ts}`;
  const pdfBuf = buildMinimalPdf(`LIVE WOMPI SANDBOX ${ts}`);
  const pdfSha = crypto.createHash('sha256').update(pdfBuf).digest('hex');

  const recCreate = await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminFormCookie },
    body: JSON.stringify({
      slug: slugLive,
      titulo: `Manual Pago Wompi Live (${ts})`,
      tipo_recurso: 'protocolo',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'uso_personal_no_redistribuible',
      madurez_tecnica: 'consolidado',
      estado_editorial: 'publicado',
      estado_produccion: 'publicado',
      marcaSlug: 'espacios_plus',
      reservas_recurso_slug: resSlug,
    }),
  });
  assert.equal(recCreate.status, 200);

  const verCreate = await reqJson(`${FORMACION_APP}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminFormCookie },
    body: JSON.stringify({ recursoSlug: slugLive, semver: '1.0.0', estado: 'publicada', es_vigente: true }),
  });
  assert.equal(verCreate.status, 200);

  const form = new FormData();
  form.append('recursoSlug', slugLive);
  form.append('semver', '1.0.0');
  form.append('titulo', 'Manual Pago Live PDF');
  form.append('asset_key', assetKey);
  form.append('rol_entregable', 'obligatorio');
  form.append('visibilidad', 'solo_grant');
  form.append('archivo', new Blob([pdfBuf], { type: 'application/pdf' }), `${assetKey}.pdf`);
  const uploadRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/activos/upload`, {
    method: 'POST',
    headers: { Cookie: adminFormCookie },
    body: form,
  });
  assert.equal(uploadRes.status, 200);
  assert.equal(uploadRes.json?.activo?.sha256, pdfSha);

  const offerRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminFormCookie },
    body: JSON.stringify({
      recursoSlug: slugLive,
      codigo: offerCode,
      es_gratuita: false,
      precio_cop: 25000,
      moneda: 'COP',
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'disponible',
      reservas_recurso_slug: resSlug,
    }),
  });
  assert.equal(offerRes.status, 200);
  assert.equal(offerRes.json?.readiness?.eligible, true);

  // Sync completo real a reservas_staging_app
  const syncRes = await reqJson(`${FORMACION_APP}/api/operacion/sync-reservas`, {
    method: 'POST',
    headers: { Cookie: adminFormCookie },
  });
  assert.ok(syncRes.status === 200 || syncRes.status === 207, `Sync falló: ${syncRes.text}`);
  const syncedLive = (syncRes.json?.synced || []).find((x) => x.slug === resSlug);
  assert.ok(syncedLive && syncedLive.eligible === true, 'Recurso live debe sincronizar activo en reservas_staging');

  // Verificar guardrail y visibilidad de catálogo en reservas_staging
  const pubCatalogRes = await reqJson(`${RESERVAS_APP}/api/recursos`);
  assert.equal(pubCatalogRes.status, 200);
  const pubSlugs = new Set((pubCatalogRes.json?.data || []).map((r) => r.slug));
  assert.ok(pubSlugs.has(resSlug), 'Recurso listo sincronizado debe verse en catálogo público de Reservas');
  assert.equal(pubSlugs.has('frm-ep-guia-acabados-barnizado'), false, 'Recurso pausado migrado no debe fugarse al catálogo público');

  const directPaused = await reqJson(`${RESERVAS_APP}/api/ordenes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{ recurso_slug: 'frm-ep-guia-acabados-barnizado', cantidad_personas: 1 }],
      cliente: { nombre: 'Bloqueado Directo', email: `blocked-${ts}@staging.iwage.local`, telefono: '3001112233' },
    }),
  });
  assert.equal(directPaused.status, 409);
  pass('sync-guardrails', `Sync real a reservas_staging OK (${resSlug}) y checkout/catálogo pausado bloqueado en 409`);

  // 2. Checkout real + Wompi Sandbox DECLINED
  const buyerEmail = `wompi-live-${ts}@staging.iwage.local`;
  const studentCookie = await loginFormacionStudent(buyerEmail, 'Compradora Live');
  await fetch(`${SINK_URL}/smtp/messages`, { method: 'DELETE' });

  const chkDecline = await reqJson(`${FORMACION_APP}/api/checkout/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
    body: JSON.stringify({
      recursoSlug: slugLive,
      offerCode,
      telefono: '3005556677',
    }),
  });
  assert.equal(chkDecline.status, 200, `Checkout 1 falló: ${chkDecline.text}`);
  assert.equal(chkDecline.json?.precioTotal, 25000);
  const ordDecline = chkDecline.json.codigo;
  assert.match(ordDecline, /^ORD-/);
  const checkoutUrl = new URL(chkDecline.json.checkoutUrl);
  assert.equal(checkoutUrl.searchParams.get('public-key'), RENV.WOMPI_PUBLIC_KEY);
  assert.equal(checkoutUrl.searchParams.get('reference'), ordDecline);
  assert.equal(checkoutUrl.searchParams.get('amount-in-cents'), '2500000');

  // Transacción real DECLINED en Wompi Sandbox (4111111111111111 -> DECLINED según docs.wompi.co)
  const txDeclined = await createWompiSandboxCardTransaction({
    reference: ordDecline,
    amountInCents: 2500000,
    email: buyerEmail,
    fullName: 'DECLINED',
    cardNumber: '4111111111111111',
    cvc: '123',
  });
  assert.equal(txDeclined.status, 'DECLINED', `Esperado DECLINED de Wompi Sandbox, recibido ${txDeclined.status}`);

  const whDecline = await sendSignedWompiWebhook(txDeclined);
  assert.equal(whDecline.status, 200, `Webhook DECLINED falló: ${whDecline.text}`);

  const pagoDecRes = await reservasStrapiReq('GET', `pagos?filters[reference_id][$eq]=${encodeURIComponent(ordDecline)}&populate=orden`);
  assert.equal(pagoDecRes.json?.data?.[0]?.estado, 'rechazado');
  assert.equal(pagoDecRes.json?.data?.[0]?.orden?.estado, 'expirada');
  assert.equal((await fetch(`${FORMACION_APP}/api/assets/${assetKey}/download`, { headers: { Cookie: studentCookie } })).status, 403);
  pass('wompi-declined', `Transacción Wompi Sandbox real ${txDeclined.id} DECLINED -> pago rechazado, orden expirada, descarga 403`);

  // 3. Checkout 2 + Wompi Sandbox APPROVED + Caída temporal formacion_staging_app + Outbox durable P0 + Recuperación
  const chkApprove = await reqJson(`${FORMACION_APP}/api/checkout/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
    body: JSON.stringify({
      recursoSlug: slugLive,
      offerCode,
      telefono: '3005556677',
    }),
  });
  assert.equal(chkApprove.status, 200, `Checkout 2 falló: ${chkApprove.text}`);
  const ordApprove = chkApprove.json.codigo;

  const txApproved = await createWompiSandboxCardTransaction({
    reference: ordApprove,
    amountInCents: 2500000,
    email: buyerEmail,
    fullName: 'APPROVED',
    cardNumber: '4242424242424242',
    cvc: '123',
  });
  assert.equal(txApproved.status, 'APPROVED', `Esperado APPROVED de Wompi Sandbox, recibido ${txApproved.status}`);

  let whApprove;
  execFileSync('docker', ['stop', 'formacion_staging_app'], { stdio: 'ignore' });
  try {
    whApprove = await sendSignedWompiWebhook(txApproved);
  } finally {
    execFileSync('docker', ['start', 'formacion_staging_app'], { stdio: 'ignore' });
    await waitForFormacionAppHealthy();
  }
  assert.equal(whApprove.status, 200, `Webhook APPROVED durante caída falló: ${whApprove.text}`);

  const pagoAppRes = await reservasStrapiReq('GET', `pagos?filters[reference_id][$eq]=${encodeURIComponent(ordApprove)}&populate=orden`);
  const pagoApproved = pagoAppRes.json?.data?.[0];
  assert.equal(pagoApproved?.estado, 'aprobado');
  assert.equal(pagoApproved?.wompi_transaction_id, txApproved.id);
  assert.equal(pagoApproved?.orden?.estado, 'confirmada');

  // Verificar que pago_eventos guardó el outbox pendiente durante la caída y probar recuperación automática tras backoff (30s)
  const outboxBefore = await reqJson(`${RESERVAS_APP}/api/pagos/outbox-formacion?limit=20`, {
    headers: { Authorization: `Bearer ${RENV.RESERVAS_STAGING_OUTBOX_SECRET}` },
  });
  assert.equal(outboxBefore.status, 200);
  const queuedItem = (outboxBefore.json?.items || []).find((i) => i.reference === ordApprove);
  assert.ok(queuedItem, 'Debe existir fila pago_eventos (target_app=formacion) tras caída');
  assert.equal(queuedItem.deliveryStatus, 'pending', `Esperado pending tras caída, recibido ${queuedItem.deliveryStatus}`);
  assert.ok(queuedItem.deliveryAttempts >= 1, 'Debe registrar al menos 1 intento fallido');

  // Esperar a que venza el backoff inicial (30s) y el worker automático / endpoint de reintentos entregue el evento
  let deliveredItem = null;
  for (let i = 0; i < 20; i += 1) {
    await new Promise((r) => setTimeout(r, 3000));
    await reqJson(`${RESERVAS_APP}/api/pagos/reintentar-resultados`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${RENV.RESERVAS_STAGING_OUTBOX_SECRET}` },
    }).catch(() => {});
    const ob = await reqJson(`${RESERVAS_APP}/api/pagos/outbox-formacion?limit=20`, {
      headers: { Authorization: `Bearer ${RENV.RESERVAS_STAGING_OUTBOX_SECRET}` },
    });
    deliveredItem = (ob.json?.items || []).find((it) => it.reference === ordApprove);
    if (deliveredItem?.deliveryStatus === 'delivered') break;
  }
  assert.equal(deliveredItem?.deliveryStatus, 'delivered', `Outbox no entregó tras recuperación: ${JSON.stringify(deliveredItem)}`);
  assert.ok(deliveredItem.deliveryAttempts >= 2, 'Debe evidenciar reintento posterior tras fallo inicial');

  // Replay webhook idempotente
  const whReplay = await sendSignedWompiWebhook(txApproved);
  assert.equal(whReplay.status, 200);
  assert.equal(whReplay.json?.idempotent, true);

  // Verificar descarga binaria real con SHA-256 y ETag en formacion_staging
  const dlOk = await fetch(`${FORMACION_APP}/api/assets/${assetKey}/download`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(dlOk.status, 200, `Descarga tras entrega outbox falló: ${dlOk.status}`);
  assert.equal(dlOk.headers.get('etag'), `"${pdfSha}"`);
  const dlBuf = Buffer.from(await dlOk.arrayBuffer());
  assert.equal(crypto.createHash('sha256').update(dlBuf).digest('hex'), pdfSha);
  pass('wompi-approved-outbox-recovery', `Wompi Sandbox ${txApproved.id} APPROVED -> outbox sobrevivió caída (pending -> delivered) y habilitó descarga SHA-256`);

  // 4. Reembolso real /void en Wompi Sandbox + D-04 revocación en formacion_staging
  const reservasAdminCookie = await loginReservasAdmin();
  const refundRes = await fetch(`${RESERVAS_APP}/api/admin/pagos/${encodeURIComponent(pagoApproved.documentId)}/reembolsar`, {
    method: 'POST',
    headers: { Cookie: reservasAdminCookie },
    redirect: 'manual',
  });
  assert.equal(refundRes.status, 302);
  const refundLoc = refundRes.headers.get('location') || '';
  assert.match(refundLoc, /\?ok=1/, `Reembolso Wompi falló: ${refundLoc}`);

  const pagoAfterRefund = await reservasStrapiReq('GET', `pagos/${pagoApproved.documentId}`);
  assert.equal(pagoAfterRefund.json?.data?.estado, 'reembolsado');

  // Verificar estado en Wompi Sandbox tras /void
  const txVoidedCheck = await reqJson(`${WOMPI_API}/transactions/${encodeURIComponent(txApproved.id)}`, {
    headers: { Authorization: `Bearer ${RENV.WOMPI_PRIVATE_KEY}` },
  });
  assert.equal(txVoidedCheck.json?.data?.status, 'VOIDED');

  // Descarga inmediata bloqueada (D-04) y evento outbox grant.revoked entregado
  const dlAfterRefund = await fetch(`${FORMACION_APP}/api/assets/${assetKey}/download`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(dlAfterRefund.status, 403, 'Tras reembolso Wompi /void, descarga debe devolver 403 inmediato');

  const outboxFinal = await reqJson(`${RESERVAS_APP}/api/pagos/outbox-formacion?limit=20`, {
    headers: { Authorization: `Bearer ${RENV.RESERVAS_STAGING_OUTBOX_SECRET}` },
  });
  const revokeItem = (outboxFinal.json?.items || []).find(
    (i) => i.reference === ordApprove && (i.eventType === 'grant.revoked' || i.eventType === 'enrollment.refunded'),
  );
  assert.equal(revokeItem?.deliveryStatus, 'delivered');

  const libRes = await reqJson(`${FORMACION_APP}/api/mi-biblioteca`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(libRes.status, 200);
  const libItem = (libRes.json?.items || []).find((i) => i.recursoSlug === slugLive);
  assert.ok(libItem, 'Recurso debe seguir visible en biblioteca histórica tras reembolso D-04');
  assert.equal(libItem.accesoVigente, false, 'accesoVigente debe ser false tras reembolso');
  assert.equal(libItem.versionesAccesibles.length, 0, 'No debe exponer versiones descargables tras reembolso');
  assert.equal(libItem.origenes?.[0]?.estado, 'revocado');
  pass('wompi-void-d04-refund', `Wompi Sandbox /void OK (${txApproved.id} -> VOIDED), outbox grant.revoked delivered y descarga 403`);

  // Verificar endpoint operativo de reenvío manual (auditoría + idempotencia en formación)
  assert.equal((await fetch(`${RESERVAS_APP}/api/pagos/reintentar-formacion-manual`, { method: 'POST' })).status, 401);
  const manualResend = await reqJson(`${RESERVAS_APP}/api/pagos/reintentar-formacion-manual`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${RENV.RESERVAS_STAGING_OUTBOX_SECRET}`,
    },
    body: JSON.stringify({
      eventDocumentId: revokeItem.eventDocumentId,
      eventId: revokeItem.eventId,
      actor: 'qa_staging',
      reason: 'Verificación de reenvío manual idempotente KH-03.5',
      evidenceReference: `E2E-WOMPI-${ts}`,
    }),
  });
  assert.equal(manualResend.status, 200, `Reenvío manual falló: ${manualResend.text}`);
  assert.equal(manualResend.json?.ok, true);
  assert.equal((await fetch(`${FORMACION_APP}/api/assets/${assetKey}/download`, { headers: { Cookie: studentCookie } })).status, 403);
  pass('manual-resend-audit', `Reenvío manual idempotente OK (${revokeItem.eventId}) manteniendo estado revocado 403`);

  // Verificar captura de correos SMTP (orden + bienvenida + reembolso si aplica)
  const smtpMsgs = await reqJson(`${SINK_URL}/smtp/messages`);
  assert.ok((smtpMsgs.json?.count || 0) >= 2, `Esperados >=2 correos SMTP capturados en sink, recibidos ${smtpMsgs.json?.count}`);
  pass('smtp-capture', `Sink SMTP capturó ${smtpMsgs.json.count} correos entre Reservas y Formación`);

  console.log('\n=== RESUMEN PRUEBA E2E EN VIVO RESERVAS + WOMPI SANDBOX + FORMACIÓN ===');
  console.log(JSON.stringify({ ok: true, checks: summary.length, summary }, null, 2));
}

main().catch((err) => {
  console.error('LIVE_WOMPI_E2E_FAILED:', err);
  process.exit(1);
});
