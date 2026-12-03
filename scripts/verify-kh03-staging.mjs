#!/usr/bin/env node
/**
 * verify-kh03-staging.mjs
 * Suite E2E integral KH-03 en formacion_staging (Recurso A, Recurso B, KH-03.4,
 * release_readiness, D-03, D-04, D-05, descarga segura por assetKey,
 * outbox durable/fuera-de-orden, slugs reales CAFE-2026-12 / NAT-2026-12).
 *
 * USO EXCLUSIVO EN STAGING. Jamás ejecutar contra producción.
 */
import assert from 'node:assert/strict';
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

const ENV = loadEnv(process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env');
const APP_BASE = (process.env.STAGING_APP_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const STRAPI_BASE = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const SINK_BASE = (process.env.STAGING_SINK_URL || 'http://127.0.0.1:8029').replace(/\/+$/, '');
const STRAPI_TOKEN = ENV.STAGING_STRAPI_TOKEN;
const HMAC_SECRET = ENV.STAGING_RESERVAS_HMAC_SECRET;

assert.ok(STRAPI_TOKEN, 'Falta STAGING_STRAPI_TOKEN');
assert.ok(HMAC_SECRET, 'Falta STAGING_RESERVAS_HMAC_SECRET');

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

async function strapiReq(method, path, body) {
  return reqJson(`${STRAPI_BASE}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function signHmac(method, pathAndQuery, rawBody = '') {
  const ts = String(Math.floor(Date.now() / 1000));
  const bodyHash = crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex');
  const sig = crypto
    .createHmac('sha256', HMAC_SECRET)
    .update(`${ts}.${method.toUpperCase()}.${pathAndQuery}.${bodyHash}`)
    .digest('hex');
  return { ts, sig };
}

async function signedPost(path, payload) {
  const rawBody = JSON.stringify(payload);
  const { ts, sig } = signHmac('POST', path, rawBody);
  return reqJson(`${APP_BASE}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-formacion-timestamp': ts,
      'x-formacion-signature': sig,
    },
    body: rawBody,
  });
}

async function signedGet(pathAndQuery) {
  const { ts, sig } = signHmac('GET', pathAndQuery, '');
  return reqJson(`${APP_BASE}${pathAndQuery}`, {
    method: 'GET',
    headers: {
      'x-formacion-timestamp': ts,
      'x-formacion-signature': sig,
    },
  });
}

async function loginOperator(username, password) {
  const res = await fetch(`${APP_BASE}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user: username, pass: password }),
  });
  assert.equal(res.status, 200, `Login operador ${username} falló HTTP ${res.status}`);
  const match = (res.headers.get('set-cookie') || '').match(/formacion_staging_op_session=([^;]+)/);
  const cookie = match ? `formacion_staging_op_session=${match[1]}` : '';
  assert.ok(cookie, 'Operador debe recibir cookie de sesión');
  return cookie;
}

function buildMinimalPdf(label) {
  const text = `%PDF-1.4\n% ${label}\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [] /Count 0 >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF\n`;
  return Buffer.from(text, 'utf8');
}

async function uploadPdf(cookie, { recursoSlug, semver, titulo, assetKey, pdfBuffer, rol = 'obligatorio' }) {
  const form = new FormData();
  form.append('recursoSlug', recursoSlug);
  form.append('semver', semver);
  form.append('titulo', titulo);
  form.append('asset_key', assetKey);
  form.append('rol_entregable', rol);
  form.append('visibilidad', 'solo_grant');
  form.append('archivo', new Blob([pdfBuffer], { type: 'application/pdf' }), `${assetKey}.pdf`);

  const res = await fetch(`${APP_BASE}/api/operacion/recursos/activos/upload`, {
    method: 'POST',
    headers: { Cookie: cookie },
    body: form,
  });
  const json = await res.json();
  return { status: res.status, json };
}

async function main() {
  const ts = Date.now();

  // 1. Verificar ediciones CAFE-2026-12 / NAT-2026-12 / MELI-2026-11 y 43 ofertas migradas pausadas
  const edsRes = await strapiReq('GET', 'ediciones-cohortes?status=published&pagination[pageSize]=20');
  assert.equal(edsRes.status, 200);
  const edsByCode = new Map((edsRes.json.data || []).map((e) => [e.codigo, e]));
  assert.equal(
    edsByCode.get('CAFE-2026-12')?.reservas_recurso_slug,
    'cafe-cata-calibracion-taza-cafe-2026-12',
    'CAFE-2026-12 debe tener el slug real verificado en Reservas',
  );
  assert.equal(
    edsByCode.get('NAT-2026-12')?.reservas_recurso_slug,
    'nat-diseno-experiencias-bosque-niebla-nat-2026-12',
    'NAT-2026-12 debe tener el slug real verificado en Reservas',
  );
  assert.equal(edsByCode.get('MELI-2026-11')?.estado, 'finalizada');

  const migratedOffers = await strapiReq('GET', 'ofertas-comerciales?filters[codigo][$startsWith]=OF-&pagination[pageSize]=100');
  const legacyOffers = (migratedOffers.json.data || []).filter((o) => o.condiciones_comerciales_json?.batch_id);
  assert.equal(legacyOffers.length, 43, `Deben existir 43 ofertas migradas (halladas=${legacyOffers.length})`);
  assert.ok(
    legacyOffers.every((o) => o.disponibilidad_comercial === 'pausada'),
    'Todas las 43 ofertas migradas deben permanecer pausadas',
  );

  // Intentar iniciar checkout sobre oferta migrada pausada -> 409 resource_not_ready
  const pausedCheckout = await reqJson(`${APP_BASE}/api/checkout/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      programaSlug: 'ep-guia-acabados-barnizado',
      nombre: 'Prueba Bloqueo',
      email: `blocked-${ts}@staging.iwage.local`,
      telefono: '3001112233',
    }),
  });
  assert.equal(pausedCheckout.status, 409);
  assert.equal(pausedCheckout.json?.code, 'resource_not_ready');
  pass('5.3-5.8', 'CAFE-2026-12 / NAT-2026-12 mapeados y 43 ofertas migradas pausadas bloquean checkout (409)');

  // 2. Autenticación operadores + ACL por marca + publicación mínima KH-03.4
  const adminCookie = await loginOperator('stg_admin', 'StgAdmin#2026!');
  const revGranjaCookie = await loginOperator('rev_granja', 'RevGranja#2026!');

  // Operador sin alcance de espacios_plus recibe 403
  const forbiddenCreate = await reqJson(`${APP_BASE}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revGranjaCookie },
    body: JSON.stringify({
      slug: `forbidden-${ts}`,
      titulo: 'Prohibido por marca',
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      marcaSlug: 'espacios_plus',
      estado_editorial: 'publicado',
    }),
  });
  assert.equal(forbiddenCreate.status, 403);

  // Crear programa sintético para Recurso A (relación N:1 AccessGrant -> matricula)
  const progASlug = `stg-kh03-prog-guia-${ts}`;
  const marcasRes = await strapiReq('GET', 'marcas-origen?status=published&pagination[pageSize]=20');
  const marcaGranja = (marcasRes.json.data || []).find((m) => m.slug === 'iwage_granja') || marcasRes.json.data[0];
  const progCreate = await strapiReq('POST', 'programas?status=published', {
    data: {
      titulo: `Programa Sintético KH-03 A (${ts})`,
      slug: progASlug,
      modalidad: 'guia_kit',
      requiere_pago: false,
      nivel_acceso: 'L2_intro_gratis',
      marca: marcaGranja.documentId,
    },
  });
  assert.equal(progCreate.status, 201);

  // Lección legacy asociada al programa A para probar que matrícula legacy jamás elude AccessGrant revocado
  const modCreate = await strapiReq('POST', 'modulos', {
    data: { titulo: 'Módulo A', orden: 1, programa: progCreate.json.data.documentId },
  });
  assert.equal(modCreate.status, 201);
  const lecCreate = await strapiReq('POST', 'lecciones?status=published', {
    data: {
      titulo: 'Lección A',
      slug: `lec-kh03-${ts}`,
      orden: 1,
      duracion_minutos: 10,
      modulo: modCreate.json.data.documentId,
      bloques: [{ __component: 'leccion.recurso-descargable', titulo: 'Doc', tipo_archivo: 'pdf', requiere_matricula: true }],
    },
  });
  assert.equal(lecCreate.status, 201);
  const lecDocId = lecCreate.json.data.documentId;

  // Recurso A (gratuito con programa + archivo privado)
  const slugA = `stg-kh03-guia-gratuita-${ts}`;
  const ofCodeA = `OF-${slugA}-1`;
  const assetKeyA = `stg-kh03-a-${ts}`;
  const pdfA = buildMinimalPdf(`RECURSO A ${ts}`);
  const shaA = crypto.createHash('sha256').update(pdfA).digest('hex');

  const createA = await reqJson(`${APP_BASE}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      slug: slugA,
      titulo: `Recurso Sintético A (Guía Gratuita ${ts})`,
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'abierta_cc_by_nc_sa',
      madurez_tecnica: 'validado',
      estado_editorial: 'publicado',
      estado_produccion: 'publicado',
      marcaSlug: 'iwage_granja',
      programaSlug: progASlug,
    }),
  });
  assert.equal(createA.status, 200);

  const verA = await reqJson(`${APP_BASE}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ recursoSlug: slugA, semver: '1.0.0', estado: 'publicada', es_vigente: true }),
  });
  assert.equal(verA.status, 200);

  // Bloqueo release_readiness antes de subir activo obligatorio y bloqueo de preventa
  const notReadyOfferA = await reqJson(`${APP_BASE}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: slugA,
      codigo: ofCodeA,
      es_gratuita: true,
      precio_cop: 0,
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'disponible',
    }),
  });
  assert.equal(notReadyOfferA.status, 409);
  assert.equal(notReadyOfferA.json?.code, 'resource_not_ready');

  const presaleOffer = await reqJson(`${APP_BASE}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: slugA,
      codigo: `${ofCodeA}-PRE`,
      es_gratuita: false,
      precio_cop: 10000,
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'preventa',
    }),
  });
  assert.equal(presaleOffer.status, 409);
  assert.equal(presaleOffer.json?.code, 'presale_disabled_v1');

  const upA = await uploadPdf(adminCookie, {
    recursoSlug: slugA,
    semver: '1.0.0',
    titulo: 'Guía Gratuita PDF',
    assetKey: assetKeyA,
    pdfBuffer: pdfA,
  });
  assert.equal(upA.status, 200);
  assert.equal(upA.json?.activo?.sha256, shaA);
  assert.equal(
    (upA.json?.readiness?.blockers || []).includes('sin_activos_privados_reales'),
    false,
    'Tras subir el activo privado obligatorio ya no debe faltar binario',
  );

  const okOfferA = await reqJson(`${APP_BASE}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: slugA,
      codigo: ofCodeA,
      es_gratuita: true,
      precio_cop: 0,
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'disponible',
    }),
  });
  assert.equal(okOfferA.status, 200);
  assert.equal(okOfferA.json?.readiness?.eligible, true);
  pass('KH-03.4-recurso-A', `Recurso A publicado, SHA-256 ${shaA.slice(0, 12)} y release_readiness validado`);

  // 3. Adquisición gratuita NO autenticada sin fuga PII ni Set-Cookie + Magic Link + descarga segura Recurso A
  await fetch(`${SINK_BASE}/smtp/messages`, { method: 'DELETE' });
  const buyerEmail = `buyer-${ts}@staging.iwage.local`;
  const freeAnon = await fetch(`${APP_BASE}/api/recursos/adquirir-gratis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      recursoSlug: slugA,
      offerCode: ofCodeA,
      nombre: 'Compradora Staging',
      email: buyerEmail,
    }),
  });
  const freeAnonJson = await freeAnon.json();
  assert.equal(freeAnon.status, 200);
  assert.equal(freeAnonJson.hasActiveSession, false);
  assert.equal(freeAnonJson.verificationRequired, true);
  assert.equal(freeAnon.headers.get('set-cookie'), null, 'Adquisición anónima NUNCA debe emitir cookie de sesión');
  assert.equal('hasPortalAccount' in freeAnonJson, false, 'No exponer existencia previa de cuenta');

  // Verificar descarga anónima de solo_grant -> 401
  const dlAnon = await fetch(`${APP_BASE}/api/assets/${encodeURIComponent(assetKeyA)}/download`);
  assert.equal(dlAnon.status, 401);

  // Verificar envío de correo de verificación en SMTP sink y autenticar sesión vía SSO firmado
  const smtpList = await (await fetch(`${SINK_BASE}/smtp/messages`)).json();
  assert.ok(smtpList.count >= 1, 'Sink SMTP debe recibir correo de verificación/Magic Link');
  assert.ok(
    JSON.stringify(smtpList.messages[0]?.to || []).includes(buyerEmail),
    'Correo SMTP capturado debe ir dirigido al comprador',
  );
  const { payload: ssoPayload, sig: ssoSig } = signSsoPayload({
    secret: ENV.STAGING_RESERVAS_SSO_SECRET,
    payload: {
      email: buyerEmail,
      nombre: 'Compradora Staging',
      nonce: `kh03-${crypto.randomUUID()}`,
      source: 'reservas',
      exp: Math.floor(Date.now() / 1000) + 120,
    },
  });
  const ssoRes = await fetch(
    `${APP_BASE}/auth/sso?source=reservas&payload=${encodeURIComponent(ssoPayload)}&sig=${encodeURIComponent(ssoSig)}`,
    { redirect: 'manual' },
  );
  assert.equal(ssoRes.status, 302);
  const matchSess = (ssoRes.headers.get('set-cookie') || '').match(/formacion_staging_session=([^;]+)/);
  const studentCookie = matchSess ? `formacion_staging_session=${matchSess[1]}` : '';
  assert.ok(studentCookie.includes('formacion_staging_session='), 'Login SSO debe crear sesión');

  const dlAuthA = await fetch(`${APP_BASE}/api/assets/${encodeURIComponent(assetKeyA)}/download`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(dlAuthA.status, 200);
  assert.equal(dlAuthA.headers.get('etag'), `"${shaA}"`);
  assert.match(dlAuthA.headers.get('cache-control') || '', /private/i);
  assert.match(dlAuthA.headers.get('x-content-type-options') || '', /\bnosniff\b/i);
  const dlBufA = Buffer.from(await dlAuthA.arrayBuffer());
  assert.equal(crypto.createHash('sha256').update(dlBufA).digest('hex'), shaA);
  pass('5.1-5.4-recurso-A', 'Adquisición gratuita anónima segura + Magic Link + descarga binary SHA-256 exacta');

  // 4. Recurso B (pago sandbox sin matrícula + versionado 1.0.0 -> 1.1.0 -> 2.0.0 + archivado + borrador + reembolso D-04 + out-of-order)
  const slugB = `stg-kh03-manual-pago-sandbox-${ts}`;
  const ofCodeB = `OF-${slugB}-1`;
  const resSlugB = `frm-${slugB}`;
  await reqJson(`${APP_BASE}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      slug: slugB,
      titulo: `Recurso Sintético B (Manual Pago ${ts})`,
      tipo_recurso: 'protocolo',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'uso_personal_no_redistribuible',
      madurez_tecnica: 'consolidado',
      estado_editorial: 'publicado',
      estado_produccion: 'publicado',
      marcaSlug: 'espacios_plus',
    }),
  });
  await reqJson(`${APP_BASE}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ recursoSlug: slugB, semver: '1.0.0', estado: 'publicada', es_vigente: true }),
  });
  const pdfB1 = buildMinimalPdf(`RECURSO B v1.0.0 ${ts}`);
  const keyB1 = `stg-kh03-b-v100-${ts}`;
  await uploadPdf(adminCookie, { recursoSlug: slugB, semver: '1.0.0', titulo: 'Manual v1.0.0', assetKey: keyB1, pdfBuffer: pdfB1 });

  const ofB = await reqJson(`${APP_BASE}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: slugB,
      codigo: ofCodeB,
      es_gratuita: false,
      precio_cop: 25000,
      moneda: 'COP',
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'disponible',
      reservas_recurso_slug: resSlugB,
    }),
  });
  assert.equal(ofB.status, 200);

  // Sincronizar con sandbox sink y probar checkout
  const bundleB = await reqJson(`${APP_BASE}/api/operacion/recursos?slug=${encodeURIComponent(slugB)}`, {
    headers: { Cookie: adminCookie },
  });
  const chkRes = await reqJson(`${APP_BASE}/api/checkout/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
    body: JSON.stringify({
      recursoSlug: slugB,
      offerCode: ofCodeB,
      precioCop: 1, // intento de manipulación desde cliente -> ignorado por backend
      telefono: '3005556677',
    }),
  });
  assert.equal(chkRes.status, 200, `Checkout Recurso B falló: ${JSON.stringify(chkRes.json)}`);
  assert.equal(chkRes.json?.precioTotal, 25000, 'Backend debe resolver 25000 COP ignorando precio cliente');
  const orderCodeB = chkRes.json.codigo;

  // Pago con monto divergente -> reviewRequired sin activar concesión
  const badPay = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `bad_amt_${ts}`,
    eventType: 'grant.activated',
    origenActivacion: 'pago_reservas',
    reference: orderCodeB,
    offerCode: ofCodeB,
    amountInCents: 100,
    currency: 'COP',
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail, nombre: 'Compradora Staging', reservasUserId: `u_${ts}` },
  });
  assert.equal(badPay.status, 200);
  assert.equal(badPay.json?.reviewRequired, true);
  assert.equal(badPay.json?.reason, 'payment_amount_or_currency_mismatch');

  // Pago válido Recurso B -> activa concesión SIN matrícula
  const okPay = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `ok_pay_${ts}`,
    eventType: 'grant.activated',
    origenActivacion: 'pago_reservas',
    reference: orderCodeB,
    offerCode: ofCodeB,
    amountInCents: 2500000,
    currency: 'COP',
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail, nombre: 'Compradora Staging', reservasUserId: `u_${ts}` },
  });
  assert.equal(okPay.status, 200);
  assert.equal(okPay.json?.enrollmentStatus, 'active');
  assert.equal(okPay.json?.matriculaCodigo, null, 'Recurso B standalone NO debe crear matrícula');

  // Versionado: crear v1.1.0 publicada (archiva v1.0.0), v2.0.0 publicada (mayor distinta), v2.1.0 borrador
  await reqJson(`${APP_BASE}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ recursoSlug: slugB, semver: '1.1.0', estado: 'publicada', es_vigente: true }),
  });
  const pdfB11 = buildMinimalPdf(`RECURSO B v1.1.0 ${ts}`);
  const keyB11 = `stg-kh03-b-v110-${ts}`;
  await uploadPdf(adminCookie, { recursoSlug: slugB, semver: '1.1.0', titulo: 'Manual v1.1.0', assetKey: keyB11, pdfBuffer: pdfB11 });

  await reqJson(`${APP_BASE}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ recursoSlug: slugB, semver: '2.0.0', estado: 'publicada', es_vigente: true }),
  });
  const pdfB2 = buildMinimalPdf(`RECURSO B v2.0.0 ${ts}`);
  const keyB2 = `stg-kh03-b-v200-${ts}`;
  await uploadPdf(adminCookie, { recursoSlug: slugB, semver: '2.0.0', titulo: 'Manual v2.0.0', assetKey: keyB2, pdfBuffer: pdfB2 });

  await reqJson(`${APP_BASE}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({ recursoSlug: slugB, semver: '2.1.0', estado: 'borrador', es_vigente: false }),
  });
  const keyB21 = `stg-kh03-b-v210-${ts}`;
  await uploadPdf(adminCookie, { recursoSlug: slugB, semver: '2.1.0', titulo: 'Manual v2.1.0 borrador', assetKey: keyB21, pdfBuffer: pdfB2 });

  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB1}/download`, { headers: { Cookie: studentCookie } })).status, 200, 'Histórica 1.0.0 archivada accesible');
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB11}/download`, { headers: { Cookie: studentCookie } })).status, 200, 'Minor update 1.1.0 accesible bajo minor_updates');
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB2}/download`, { headers: { Cookie: studentCookie } })).status, 403, 'Major 2.0.0 bloqueada bajo minor_updates');
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB21}/download`, { headers: { Cookie: studentCookie } })).status, 403, 'Borrador bloqueada para estudiante');

  // Reembolso D-04 + evento tardío fuera de orden AJ-13 + nueva compra independiente
  const refundRes = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `ref_${ts}`,
    eventType: 'grant.revoked',
    origenActivacion: 'pago_reservas',
    reference: orderCodeB,
    offerCode: ofCodeB,
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail },
  });
  assert.equal(refundRes.json?.enrollmentStatus, 'revoked');
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB11}/download`, { headers: { Cookie: studentCookie } })).status, 403, 'D-04: tras reembolso descarga futura da 403');

  const latePaid = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `late_paid_${ts}`,
    eventType: 'grant.activated',
    origenActivacion: 'pago_reservas',
    reference: orderCodeB,
    offerCode: ofCodeB,
    amountInCents: 2500000,
    currency: 'COP',
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail },
  });
  assert.equal(latePaid.json?.ignoredOutOfOrder, true, 'AJ-13: pago tardío sobre orden revocada se ignora');
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB11}/download`, { headers: { Cookie: studentCookie } })).status, 403);

  // Nueva compra legítima reactiva acceso con nueva concesión independiente
  const newOrderRes = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `repurchase_${ts}`,
    eventType: 'grant.activated',
    origenActivacion: 'pago_reservas',
    reference: `ORD-REBUY-${ts}`,
    offerCode: ofCodeB,
    amountInCents: 2500000,
    currency: 'COP',
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail },
  });
  assert.equal(newOrderRes.json?.enrollmentStatus, 'active');
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB2}/download`, { headers: { Cookie: studentCookie } })).status, 200, 'Nueva compra inicia en 2.0.0 y habilita descarga');
  pass('5.2-D04-D05-AJ13', `Recurso B validado (${bundleB.json?.recurso?.documentId}): checkout servidor, versionamiento, reembolso D-04, out-of-order y recompra`);

  // 5. Conflicto de identidad sin fusión silenciosa + D-03 IwaGranja + expiración sin revocar compra independiente
  const conflictRes = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `conflict_${ts}`,
    eventType: 'grant.activated',
    origenActivacion: 'pago_reservas',
    reference: `ORD-CONF-${ts}`,
    offerCode: ofCodeB,
    amountInCents: 2500000,
    currency: 'COP',
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail, reservasUserId: `otro_user_${ts}` },
  });
  assert.equal(conflictRes.json?.reviewRequired, true);
  assert.equal(conflictRes.json?.reason, 'reservas_user_id_mismatch');

  const iwgOk = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `iwg_ok_${ts}`,
    eventType: 'grant.activated',
    origen: 'iwagranja',
    origenActivacion: 'suscripcion_iwagranja',
    reference: `IWG-SUB-${ts}`,
    recursos: [{ recursoSlug: 'escuela-operacion-iwagranja' }],
    cliente: { email: buyerEmail, iwagranjaUserId: `iwg_${ts}` },
  });
  assert.equal(iwgOk.json?.enrollmentStatus, 'active');

  const iwgDenied = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `iwg_no_${ts}`,
    eventType: 'grant.activated',
    origen: 'iwagranja',
    origenActivacion: 'suscripcion_iwagranja',
    reference: `IWG-SUB-${ts}`,
    recursos: [{ recursoSlug: slugB }],
    cliente: { email: buyerEmail },
  });
  assert.equal(iwgDenied.json?.reviewRequired, true);
  assert.equal(iwgDenied.json?.reason, 'iwagranja_subscription_not_included');

  const iwgExpire = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `iwg_exp_${ts}`,
    eventType: 'grant.expired',
    origen: 'iwagranja',
    origenActivacion: 'suscripcion_iwagranja',
    reference: `IWG-SUB-${ts}`,
    recursos: [{ recursoSlug: 'escuela-operacion-iwagranja' }],
    cliente: { email: buyerEmail },
  });
  assert.equal(iwgExpire.json?.enrollmentStatus, 'revoked');
  // Compra independiente de Recurso B sigue intacta tras expiración de suscripción
  assert.equal((await fetch(`${APP_BASE}/api/assets/${keyB2}/download`, { headers: { Cookie: studentCookie } })).status, 200);
  pass('D03-identidad', 'D-03 IwaGranja restringido, expiración no revoca compra independiente y conflicto no fusiona');

  // 6. Probar que matrícula legacy NUNCA elude un AccessGrant revocado (5.4) + N:1 múltiples concesiones sobre Recurso A
  const grant2A = await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `beca2_a_${ts}`,
    eventType: 'grant.activated',
    origen: 'admin',
    origenActivacion: 'beca_admin',
    reference: `BEC2-${ts}`,
    offerCode: ofCodeA,
    recursos: [{ recursoSlug: slugA }],
    cliente: { email: buyerEmail },
  });
  assert.equal(grant2A.json?.enrollmentStatus, 'active');
  assert.ok(grant2A.json?.matriculaCodigo, 'Segunda concesión reutiliza matrícula N:1');

  // Revocar SOLO la concesión gratis -> beca_admin sigue activa y conserva matrícula y descarga
  await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `revoke_free_a_${ts}`,
    eventType: 'grant.revoked',
    origenActivacion: 'gratis',
    reference: `FREE-${slugA}`,
    offerCode: ofCodeA,
    recursos: [{ recursoSlug: slugA }],
    cliente: { email: buyerEmail },
  });
  assert.equal((await fetch(`${APP_BASE}/api/assets/${encodeURIComponent(assetKeyA)}/download`, { headers: { Cookie: studentCookie } })).status, 200, 'Segunda concesión independiente mantiene activo el acceso tras revocación parcial');

  // Revocar ahora la segunda concesión -> todas revocadas -> bloquea asset Y bloquea descarga legacy de matrícula (5.4)
  await signedPost('/api/integrations/reservas/access-grant', {
    eventId: `revoke_beca_a_${ts}`,
    eventType: 'grant.revoked',
    origen: 'admin',
    origenActivacion: 'beca_admin',
    reference: `BEC2-${ts}`,
    offerCode: ofCodeA,
    recursos: [{ recursoSlug: slugA }],
    cliente: { email: buyerEmail },
  });
  assert.equal((await fetch(`${APP_BASE}/api/assets/${encodeURIComponent(assetKeyA)}/download`, { headers: { Cookie: studentCookie } })).status, 403);
  const legacyBypass = await fetch(`${APP_BASE}/api/descargas/${lecDocId}/0`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(legacyBypass.status, 403, 'Matrícula legacy jamás debe eludir AccessGrant revocado');

  // Biblioteca consolidada HMAC y de sesión
  const libSession = await reqJson(`${APP_BASE}/api/mi-biblioteca`, { headers: { Cookie: studentCookie } });
  assert.equal(libSession.status, 200);
  assert.ok(libSession.json.subjectKey?.startsWith('SUB-'));
  const itemA = (libSession.json.items || []).find((i) => i.recursoSlug === slugA);
  assert.ok(itemA && itemA.origenes.length >= 2, 'Biblioteca consolida múltiples concesiones en un único recurso A');
  const libHmac = await signedGet(`/api/integrations/reservas/mi-biblioteca?email=${encodeURIComponent(buyerEmail)}`);
  assert.equal(libHmac.status, 200);
  assert.equal(libHmac.json.subjectKey, libSession.json.subjectKey);
  assert.ok(!JSON.stringify(libSession.json).includes('/app/private-files'), 'Biblioteca nunca expone ruta física privada');
  pass('5.4-biblioteca', 'Bloqueo de bypass legacy sobre grant revocado, N:1 parcial y biblioteca consolidada verificados');

  console.log('\n=== RESUMEN VERIFICACIÓN E2E KH-03 STAGING ===');
  console.log(JSON.stringify({ ok: true, checks: summary.length, summary }, null, 2));
}

main().catch((err) => {
  console.error('VERIFY_KH03_FAILED:', err);
  process.exit(1);
});
