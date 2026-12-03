import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signSsoPayload } from '../src/lib/hmac.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/ubuntu/negocio/data/app_gallinero/node_modules/playwright');

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function loadEnvFile(filePath) {
  const out = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const formacionEnv = loadEnvFile(process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env');
const reservasEnv = loadEnvFile(process.env.RESERVAS_STAGING_ENV_FILE || '/tmp/reservas-staging.env');

const FORMACION_APP = (process.env.STAGING_APP_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const FORMACION_STRAPI = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const RESERVAS_APP = (process.env.STAGING_RESERVAS_APP_URL || 'http://127.0.0.1:4339').replace(/\/+$/, '');
const RESERVAS_STRAPI = (process.env.STAGING_RESERVAS_STRAPI_URL || 'http://127.0.0.1:1352').replace(/\/+$/, '');
const WOMPI_BASE = 'https://sandbox.wompi.co/v1';

const SCREENSHOT_DIR =
  process.env.KH04_SCREENSHOT_DIR ||
  '/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh04';
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

function sha256Hex(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function buildMinimalPdf(label) {
  const body = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${label.length + 34} >> stream\nBT /F1 12 Tf 20 80 Td (${label}) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000010 00000 n \n0000000060 00000 n \n0000000117 00000 n \n0000000202 00000 n \ntrailer << /Size 5 /Root 1 0 R >>\nstartxref\n320\n%%EOF\n`;
  return Buffer.from(body, 'utf8');
}

async function reqJson(url, options = {}) {
  const res = await fetch(url, options);
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, headers: res.headers, json, text };
}

async function strapiReservasReq(method, path, body) {
  return reqJson(`${RESERVAS_STRAPI}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${reservasEnv.RESERVAS_STAGING_STRAPI_TOKEN}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

async function loginOperator(user, pass) {
  const res = await fetch(`${FORMACION_APP}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user, pass }),
  });
  assert.equal(res.status, 200);
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(/formacion_staging_op_session=[^;]+/);
  assert.ok(m, 'Cookie operador requerida');
  return m[0];
}

async function createStudentSessionCookie({ email, nombre }) {
  const { payload, sig } = signSsoPayload({
    secret: formacionEnv.STAGING_RESERVAS_SSO_SECRET,
    payload: {
      email,
      nombre,
      nonce: `kh04-${crypto.randomUUID()}`,
      source: 'reservas',
      exp: Math.floor(Date.now() / 1000) + 300,
    },
  });
  const res = await fetch(
    `${FORMACION_APP}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`,
    { redirect: 'manual' },
  );
  assert.equal(res.status, 302);
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(/formacion_staging_session=[^;]+/);
  assert.ok(m, 'Cookie sesión estudiante requerida');
  return { cookie: m[0], value: m[0].split('=')[1] };
}

async function uploadPdf(opCookie, { recursoSlug, semver, titulo, assetKey, pdfBuffer }) {
  const form = new FormData();
  form.set('recursoSlug', recursoSlug);
  form.set('semver', semver);
  form.set('titulo', titulo);
  form.set('asset_key', assetKey);
  form.set('rol_entregable', 'obligatorio');
  form.set('visibilidad', 'solo_grant');
  form.set('archivo', new Blob([pdfBuffer], { type: 'application/pdf' }), `${assetKey}.pdf`);
  const res = await fetch(`${FORMACION_APP}/api/operacion/recursos/activos/upload`, {
    method: 'POST',
    headers: { Cookie: opCookie },
    body: form,
  });
  const json = await res.json().catch(() => ({}));
  assert.equal(res.status, 200, `Upload ${assetKey} falló: ${JSON.stringify(json)}`);
  return json;
}

async function payWithWompiSandbox({ reference, amountInCents, customerEmail, cardNumber }) {
  const merchRes = await reqJson(`${WOMPI_BASE}/merchants/${encodeURIComponent(reservasEnv.WOMPI_PUBLIC_KEY)}`);
  assert.equal(merchRes.status, 200, `Merchant Wompi Sandbox falló: ${JSON.stringify(merchRes.json)}`);
  const acceptanceToken = merchRes.json?.data?.presigned_acceptance?.acceptance_token;
  assert.ok(acceptanceToken, 'acceptance_token requerido');

  const tokRes = await reqJson(`${WOMPI_BASE}/tokens/cards`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${reservasEnv.WOMPI_PUBLIC_KEY}`,
    },
    body: JSON.stringify({
      number: cardNumber,
      cvc: '123',
      exp_month: '12',
      exp_year: '29',
      card_holder: 'PRUEBA KH04 IWAGE',
    }),
  });
  assert.ok(tokRes.status === 200 || tokRes.status === 201, `Tokenizar tarjeta Wompi falló: ${JSON.stringify(tokRes.json)}`);
  const cardToken = tokRes.json?.data?.id;
  assert.ok(cardToken);

  const integrityRaw = `${reference}${amountInCents}COP${reservasEnv.WOMPI_INTEGRITY_SECRET}`;
  const signature = sha256Hex(Buffer.from(integrityRaw, 'utf8'));

  const txRes = await reqJson(`${WOMPI_BASE}/transactions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${reservasEnv.WOMPI_PUBLIC_KEY}`,
    },
    body: JSON.stringify({
      acceptance_token: acceptanceToken,
      amount_in_cents: amountInCents,
      currency: 'COP',
      signature,
      customer_email: customerEmail,
      reference,
      payment_method: {
        type: 'CARD',
        token: cardToken,
        installments: 1,
      },
    }),
  });
  assert.ok(txRes.status === 200 || txRes.status === 201, `Transacción Wompi falló: ${JSON.stringify(txRes.json)}`);
  const txId = txRes.json?.data?.id;
  assert.ok(txId);

  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const stRes = await reqJson(`${WOMPI_BASE}/transactions/${encodeURIComponent(txId)}`, {
      headers: { Authorization: `Bearer ${reservasEnv.WOMPI_PUBLIC_KEY}` },
    });
    const status = stRes.json?.data?.status;
    if (status && status !== 'PENDING') {
      return stRes.json.data;
    }
  }
  throw new Error(`Timeout esperando estado final Wompi Sandbox para ${txId}`);
}

function buildWompiEventPayload(tx) {
  const timestamp = Math.floor(Date.now() / 1000);
  const properties = ['transaction.id', 'transaction.status', 'transaction.amount_in_cents'];
  const concat = `${tx.id}${tx.status}${tx.amount_in_cents}${timestamp}${reservasEnv.WOMPI_EVENTS_SECRET}`;
  const checksum = sha256Hex(Buffer.from(concat, 'utf8'));
  return {
    event: 'transaction.updated',
    data: { transaction: tx },
    environment: 'test',
    signature: { properties, checksum },
    timestamp,
  };
}

const checks = [];
function pass(id, detail) {
  checks.push({ id, detail });
  console.log(`PASS [${id}] ${detail}`);
}

async function main() {
  const ts = Date.now();
  const adminCookie = await loginOperator('stg_admin', 'StgAdmin#2026!');

  // 1. Crear fixture KH-04: guía paga descargable v1.0.0 -> v1.1.0, protocolo gratuito y recurso en preparación
  const paidSlug = `stg-kh04-guia-pago-${ts}`;
  const freeSlug = `stg-kh04-protocolo-gratis-${ts}`;
  const pausedSlug = `stg-kh04-en-preparacion-${ts}`;

  const createRec = async (payload) => {
    const res = await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify(payload),
    });
    assert.equal(res.status, 200, `Error creando ${payload.slug}: ${JSON.stringify(res.json)}`);
    return res.json.recurso;
  };

  await createRec({
    titulo: `Guía Constructiva Acabados KH04 ${ts}`,
    slug: paidSlug,
    subtitulo: 'Edición sintética de prueba para recorrido vertical KH-04',
    resumen: 'Guía técnica paso a paso para acabados naturales y control de humedad en obra.',
    descripcion: 'Material técnico verificable con versiones 1.0.0 y 1.1.0, licencia de uso personal y acceso QR.',
    tipo_recurso: 'guia',
    modalidad_entrega: 'descargable',
    licencia_tipo: 'uso_personal_no_redistribuible',
    madurez_tecnica: 'validado',
    estado_editorial: 'publicado',
    estado_produccion: 'publicado',
    categoria_slug: 'arquitectura-mobiliario-espacios',
    marcaSlug: 'espacios_plus',
    momentos_necesidad: ['aplicar', 'resolver'],
    contextos_uso: ['taller', 'campo'],
    objetivos_aplicacion_json: [{ accionObservable: 'Estandarizar acabado natural en carpintería' }],
    modalidad_ayuda_inmediata: 'qr_estacion',
    procedencia_json: {
      autor: 'Equipo Taller Espacios Plus',
      propuesta_valor: 'Aplica terminados consistentes sin solventes tóxicos en taller o sitio.',
      publico_objetivo: 'Carpinteros, instaladores y propietarios en obra.',
      resultados_esperados: ['Preparar superficie según humedad', 'Dosificar aceite y cera sin grumos'],
      requisitos_limitaciones: ['Uso personal no redistribuible', 'Requiere lija grano 120 a 320'],
    },
    publicar: true,
  });

  await createRec({
    titulo: `Protocolo Rápido Medición Humedad ${ts}`,
    slug: freeSlug,
    resumen: 'Protocolo gratuito de campo para verificar madera antes de instalar.',
    tipo_recurso: 'protocolo',
    modalidad_entrega: 'descargable',
    licencia_tipo: 'abierta_cc_by_nc_sa',
    madurez_tecnica: 'consolidado',
    estado_editorial: 'publicado',
    estado_produccion: 'publicado',
    categoria_slug: 'arquitectura-mobiliario-espacios',
    marcaSlug: 'espacios_plus',
    momentos_necesidad: ['resolver'],
    contextos_uso: ['campo'],
    modalidad_ayuda_inmediata: 'checklist_interactivo',
    publicar: true,
  });

  await createRec({
    titulo: `Plano Móvil En Preparación ${ts}`,
    slug: pausedSlug,
    resumen: 'Plano pendiente de validación técnica y binarios.',
    tipo_recurso: 'plano',
    modalidad_entrega: 'descargable',
    licencia_tipo: 'uso_personal_no_redistribuible',
    madurez_tecnica: 'preliminar',
    estado_editorial: 'publicado',
    estado_produccion: 'en_revision_tecnica',
    categoria_slug: 'arquitectura-mobiliario-espacios',
    marcaSlug: 'espacios_plus',
    publicar: true,
  });

  // Versiones 1.0.0 -> 1.1.0 para guía paga
  const mkVer = async (slug, semver, titulo, vigente, notas) => {
    const r = await reqJson(`${FORMACION_APP}/api/operacion/recursos/versiones`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({
        recursoSlug: slug,
        semver,
        titulo_version: titulo,
        notas_cambio: notas,
        estado: 'publicada',
        es_vigente: vigente,
      }),
    });
    assert.equal(r.status, 200);
  };
  await mkVer(paidSlug, '1.0.0', 'Edición inicial', true, 'Versión base 1.0.0');
  const pdfPaid100 = buildMinimalPdf(`KH04 PAID 1.0.0 ${ts}`);
  const keyPaid100 = `kh04-paid-100-${ts}`;
  await uploadPdf(adminCookie, { recursoSlug: paidSlug, semver: '1.0.0', titulo: 'Guía PDF v1.0.0', assetKey: keyPaid100, pdfBuffer: pdfPaid100 });
  const pdfPaid110 = buildMinimalPdf(`KH04 PAID 1.1.0 ${ts}`);
  const keyPaid110 = `kh04-paid-110-${ts}`;

  const paidOfferCode = `OF-KH04-PAID-${ts}`;
  const ofPaidRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: paidSlug,
      codigo: paidOfferCode,
      titulo: 'Licencia Personal Guía KH04',
      es_gratuita: false,
      precio_cop: 35000,
      moneda: 'COP',
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'disponible',
    }),
  });
  assert.equal(ofPaidRes.status, 200);

  await mkVer(freeSlug, '1.0.0', 'Edición abierta', true, 'Versión abierta de campo');
  const pdfFree100 = buildMinimalPdf(`KH04 FREE 1.0.0 ${ts}`);
  const keyFree100 = `kh04-free-100-${ts}`;
  await uploadPdf(adminCookie, { recursoSlug: freeSlug, semver: '1.0.0', titulo: 'Protocolo PDF v1.0.0', assetKey: keyFree100, pdfBuffer: pdfFree100 });
  await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: freeSlug,
      codigo: `OF-KH04-FREE-${ts}`,
      titulo: 'Descarga gratuita',
      es_gratuita: true,
      precio_cop: 0,
      moneda: 'COP',
      version_scope: 'minor_updates',
      disponibilidad_comercial: 'disponible',
    }),
  });

  // 2. API Pública y retrocompatibilidad
  const catAll = await reqJson(`${FORMACION_APP}/api/public/recursos`);
  assert.equal(catAll.status, 200);
  assert.equal(catAll.json?.ok, true);
  assert.equal(catAll.text.includes('private-files'), false, 'Catálogo público no debe exponer rutas privadas');
  assert.equal(catAll.text.includes('origin_dedup_key'), false);

  const catMomento = await reqJson(`${FORMACION_APP}/api/public/recursos?momento=aplicar&contexto=taller&disponibilidad=disponible`);
  assert.equal(catMomento.status, 200);
  assert.ok((catMomento.json?.items || []).some((i) => i.slug === paidSlug), 'Filtro por momento/contexto/disponibilidad debe hallar guía KH04');

  const detailPaused = await reqJson(`${FORMACION_APP}/api/public/recursos/${encodeURIComponent(pausedSlug)}`);
  assert.equal(detailPaused.status, 200);
  assert.equal(detailPaused.json?.recurso?.adquirible, false);

  const legacyProg = await reqJson(`${FORMACION_APP}/api/public/programas`);
  assert.equal(legacyProg.status, 200);

  // Guardrails rutas directas sobre recursos no elegibles (piloto ep-guia-acabados-barnizado + pausedSlug)
  for (const blockedSlug of ['ep-guia-acabados-barnizado', pausedSlug]) {
    const chk = await reqJson(`${FORMACION_APP}/api/checkout/iniciar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recursoSlug: blockedSlug,
        nombre: 'Test Guardrail',
        email: `guard-${ts}@staging.iwage.local`,
        telefono: '+573001112233',
      }),
    });
    assert.equal(chk.status, 409, `${blockedSlug} no elegible debe rechazar /checkout/iniciar con 409`);

    const fr = await reqJson(`${FORMACION_APP}/api/recursos/adquirir-gratis`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        recursoSlug: blockedSlug,
        nombre: 'Test Guardrail',
        email: `guard-${ts}@staging.iwage.local`,
      }),
    });
    assert.equal(fr.status, 409, `${blockedSlug} no elegible debe rechazar /adquirir-gratis con 409`);
  }

  // Retrocompatibilidad /mis-cursos y QR ADR-004 /go/<slug>
  const misCursosRes = await fetch(`${FORMACION_APP}/mis-cursos`, { redirect: 'manual' });
  assert.equal(misCursosRes.status, 302);
  assert.ok((misCursosRes.headers.get('location') || '').includes('/mi-aprendizaje'));

  const goRes = await fetch(`${FORMACION_APP}/go/${encodeURIComponent(paidSlug)}`, { redirect: 'manual' });
  assert.equal(goRes.status, 302);
  assert.ok((goRes.headers.get('location') || '').includes(`/p/${paidSlug}?origen=qr`));

  // Bloqueo anónimo
  assert.equal((await fetch(`${FORMACION_APP}/api/mi-biblioteca/colecciones`)).status, 401);
  assert.equal((await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(keyPaid100)}/download`)).status, 401);
  pass('KH-04-API-guardrails', 'Catálogo público /api/public/recursos, filtros, bloqueo 409 en no elegibles, /mis-cursos, /go/<slug> y 401 anónimos OK');

  // 3. Usuarios y pruebas de Favoritos / Colecciones privadas (sin conceder derechos)
  const buyerEmail = `kh04-buyer-${ts}@staging.iwage.local`;
  const buyerPass = `Kh04Pass#${ts % 10000}!`;
  const otherEmail = `kh04-other-${ts}@staging.iwage.local`;
  const buyerSess = await createStudentSessionCookie({ email: buyerEmail, nombre: 'Compradora KH04' });
  const otherSess = await createStudentSessionCookie({ email: otherEmail, nombre: 'Otra KH04' });

  // Guardar guía paga en Favoritos SIN comprar
  const toggleFav = await reqJson(`${FORMACION_APP}/api/mi-biblioteca/colecciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerSess.cookie },
    body: JSON.stringify({ action: 'toggle_favorite', recursoSlug: paidSlug }),
  });
  assert.equal(toggleFav.status, 200);
  assert.equal(toggleFav.json?.favorited, true);

  const createCol = await reqJson(`${FORMACION_APP}/api/mi-biblioteca/colecciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerSess.cookie },
    body: JSON.stringify({ action: 'create_collection', nombre: `Obra Piloto ${ts % 1000}`, descripcion: 'Lecturas prioritarias' }),
  });
  assert.equal(createCol.status, 200);
  const customColId = createCol.json?.createdDocumentId;
  assert.ok(customColId);

  const addRes = await reqJson(`${FORMACION_APP}/api/mi-biblioteca/colecciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerSess.cookie },
    body: JSON.stringify({ action: 'add_resource', collectionDocumentId: customColId, recursoSlug: paidSlug }),
  });
  assert.equal(addRes.status, 200);

  // Verificar que guardar en favoritos/colecciones NO concede descarga (403)
  const dlSavedNotBought = await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(keyPaid100)}/download`, {
    headers: { Cookie: buyerSess.cookie },
  });
  assert.equal(dlSavedNotBought.status, 403, 'Guardar en favoritos o colección NO debe autorizar descarga');

  // Verificar aislamiento entre usuarios (otra intenta modificar colección ajena -> 403)
  const crossUserForbidden = await reqJson(`${FORMACION_APP}/api/mi-biblioteca/colecciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: otherSess.cookie },
    body: JSON.stringify({ action: 'delete_collection', collectionDocumentId: customColId }),
  });
  assert.equal(crossUserForbidden.status, 403);
  pass('KH-04.5-colecciones', 'Favoritos + colección privada funcionan por subject_key, prohíben acceso cross-user (403) y no conceden descarga (403)');

  // 4. Recorrido vertical: adquirir gratis protocolo + comprar guía con Wompi Sandbox + validar biblioteca + versiones + reembolso D-04
  const freeAcq = await reqJson(`${FORMACION_APP}/api/recursos/adquirir-gratis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerSess.cookie },
    body: JSON.stringify({ recursoSlug: freeSlug, nombre: 'Compradora KH04', email: buyerEmail }),
  });
  assert.equal(freeAcq.status, 200);

  const chkPaid = await reqJson(`${FORMACION_APP}/api/checkout/iniciar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: buyerSess.cookie },
    body: JSON.stringify({
      recursoSlug: paidSlug,
      offerCode: paidOfferCode,
      nombre: 'Compradora KH04',
      email: buyerEmail,
      telefono: '+573105551234',
    }),
  });
  assert.equal(chkPaid.status, 200, `Checkout pago KH04 falló: ${JSON.stringify(chkPaid.json)}`);
  const ordCodigo = chkPaid.json?.codigo;
  assert.ok(ordCodigo);

  const wompiTx = await payWithWompiSandbox({
    reference: ordCodigo,
    amountInCents: 3500000,
    customerEmail: buyerEmail,
    cardNumber: '4242424242424242',
  });
  assert.equal(wompiTx.status, 'APPROVED');

  const whRes = await reqJson(`${RESERVAS_APP}/api/pagos/webhook`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(buildWompiEventPayload(wompiTx)),
  });
  assert.equal(whRes.status, 200, `Webhook Reservas falló: ${JSON.stringify(whRes.json)}`);

  // Registrar cuenta portal en reservas_staging para probar /mi-cuenta/aprendizaje
  const regPortalRes = await reqJson(`${RESERVAS_APP}/api/portal/auth/registro`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: buyerEmail, nombre: 'Compradora KH04', password: buyerPass }),
  });
  assert.ok(regPortalRes.status === 200 || regPortalRes.status === 201 || regPortalRes.status === 409, `Registro portal status=${regPortalRes.status}: ${JSON.stringify(regPortalRes.json)}`);

  // Descargar v1.0.0, publicar actualización menor 1.1.0 tras compra (AJ-07) y verificar descarga 1.1.0 SHA-256
  const dl100 = await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(keyPaid100)}/download`, {
    headers: { Cookie: buyerSess.cookie },
  });
  assert.equal(dl100.status, 200);
  assert.equal(sha256Hex(Buffer.from(await dl100.arrayBuffer())), sha256Hex(pdfPaid100));

  await mkVer(paidSlug, '1.1.0', 'Actualización tablas', true, 'Ajuste de tiempos de secado');
  await uploadPdf(adminCookie, { recursoSlug: paidSlug, semver: '1.1.0', titulo: 'Guía PDF v1.1.0', assetKey: keyPaid110, pdfBuffer: pdfPaid110 });

  const dl110 = await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(keyPaid110)}/download`, {
    headers: { Cookie: buyerSess.cookie },
  });
  assert.equal(dl110.status, 200);
  assert.equal(sha256Hex(Buffer.from(await dl110.arrayBuffer())), sha256Hex(pdfPaid110));

  const bibAntes = await reqJson(`${FORMACION_APP}/api/mi-biblioteca`, {
    headers: { Cookie: buyerSess.cookie },
  });
  assert.equal(bibAntes.status, 200);
  const paidBibEntry = (bibAntes.json?.items || []).find((x) => x.recursoSlug === paidSlug);
  const freeBibEntry = (bibAntes.json?.items || []).find((x) => x.recursoSlug === freeSlug);
  assert.ok(paidBibEntry?.accesoVigente && paidBibEntry.versionesAccesibles.length >= 2);
  assert.ok(freeBibEntry?.accesoVigente);
  pass('KH-04-vertical-compra', `Compra Wompi Sandbox ${ordCodigo} -> AccessGrant -> descargas v1.0.0 & v1.1.0 SHA-256 OK`);

  // 5. Playwright Chromium: UI, Accesibilidad, Mobile 390x844 y 7 Capturas Reales ANTES del reembolso (para mostrar biblioteca viva!)
  const browser = await chromium.launch({
    executablePath: '/snap/bin/chromium',
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  try {
    const errors = [];
    const wire = (page, scope) => {
      page.on('pageerror', (e) => errors.push(`${scope} pageerror: ${e.message}`));
      page.on('console', (m) => { if (m.type() === 'error') errors.push(`${scope} console.error: ${m.text()}`); });
      page.on('response', (r) => { if (r.status() >= 500) errors.push(`${scope} HTTP ${r.status()} ${r.url()}`); });
    };

    const assertA11yAndLayout = async (page, label, isMobile = false) => {
      const stats = await page.evaluate(() => ({
        lang: document.documentElement.getAttribute('lang'),
        hasMain: Boolean(document.querySelector('main')),
        h1Count: document.querySelectorAll('h1').length,
        missingAlts: Array.from(document.querySelectorAll('img')).filter((img) => !img.getAttribute('alt') && img.getAttribute('alt') !== '').length,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      assert.equal(stats.lang, 'es', `${label} debe tener lang="es"`);
      assert.equal(stats.hasMain, true, `${label} debe contener <main>`);
      assert.ok(stats.h1Count >= 1, `${label} debe tener <h1>`);
      assert.equal(stats.missingAlts, 0, `${label} tiene imágenes sin atributo alt`);
      if (isMobile) {
        assert.ok(stats.scrollWidth <= stats.innerWidth + 2, `${label} overflow horizontal en móvil (${stats.scrollWidth} > ${stats.innerWidth})`);
      }
    };

    // Contexto público + anónimo + capturas 1-5
    const pubCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const pubPage = await pubCtx.newPage();
    wire(pubPage, 'public-desktop');

    await pubPage.goto(`${FORMACION_APP}/`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(pubPage, 'home-desktop');
    await pubPage.screenshot({ path: join(SCREENSHOT_DIR, '01-home-desktop.png'), fullPage: false });

    await pubPage.goto(`${FORMACION_APP}/explorar?tipo=guia&disponibilidad=disponible`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(pubPage, 'explorar');
    await pubPage.screenshot({ path: join(SCREENSHOT_DIR, '03-explorar-filtros.png'), fullPage: false });

    await pubPage.goto(`${FORMACION_APP}/p/${encodeURIComponent(paidSlug)}`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(pubPage, 'ficha-descargable');
    const descBody = await pubPage.locator('body').innerText();
    assert.ok(descBody.includes('Contenido y entregables'), 'Ficha descargable debe mostrar entregables');
    assert.equal(descBody.includes('Temario y estructura académica'), false, 'Ficha descargable NO debe mostrar temario ficticio');
    await pubPage.screenshot({ path: join(SCREENSHOT_DIR, '04-ficha-descargable.png'), fullPage: true });

    await pubPage.goto(`${FORMACION_APP}/p/ep-guia-acabados-barnizado`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(pubPage, 'ficha-en-preparacion');
    const prepAcquireBtns = await pubPage.locator('[data-open-enroll-modal]').count();
    assert.equal(prepAcquireBtns, 0, 'Recurso no elegible NO debe renderizar botón de adquisición');
    await pubPage.screenshot({ path: join(SCREENSHOT_DIR, '05-ficha-en-preparacion.png'), fullPage: false });
    await pubCtx.close();

    // Contexto móvil 390x844
    const mobCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobPage = await mobCtx.newPage();
    wire(mobPage, 'mobile');
    await mobPage.goto(`${FORMACION_APP}/`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(mobPage, 'home-mobile', true);
    await mobPage.screenshot({ path: join(SCREENSHOT_DIR, '02-home-mobile.png'), fullPage: false });
    await mobPage.goto(`${FORMACION_APP}/p/${encodeURIComponent(paidSlug)}`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(mobPage, 'ficha-mobile', true);
    await mobCtx.close();

    // Contexto estudiante autenticado en Formación (/mi-aprendizaje) + captura 6
    const buyerCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await buyerCtx.addCookies([{
      name: 'formacion_staging_session',
      value: buyerSess.value,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    }]);
    const buyerPage = await buyerCtx.newPage();
    wire(buyerPage, 'buyer-formacion');
    await buyerPage.goto(`${FORMACION_APP}/mi-aprendizaje`, { waitUntil: 'networkidle' });
    await assertA11yAndLayout(buyerPage, 'mi-biblioteca-formacion');
    const bibText = await buyerPage.locator('body').innerText();
    assert.ok(bibText.includes(`Guía Constructiva Acabados KH04 ${ts}`), 'Mi Biblioteca debe mostrar guía comprada');
    assert.ok(bibText.includes('Compra en Reservas'), 'Mi Biblioteca debe diferenciar origen Compra');
    await buyerPage.screenshot({ path: join(SCREENSHOT_DIR, '06-mi-biblioteca-formacion.png'), fullPage: true });
    await buyerCtx.close();

    // Estado vacío en otra persona antes de colecciones
    const emptyCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await emptyCtx.addCookies([{
      name: 'formacion_staging_session',
      value: otherSess.value,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
    }]);
    const emptyPage = await emptyCtx.newPage();
    wire(emptyPage, 'empty-library');
    await emptyPage.goto(`${FORMACION_APP}/mi-aprendizaje`, { waitUntil: 'networkidle' });
    assert.ok((await emptyPage.locator('body').innerText()).includes('Tu biblioteca está vacía'));
    await emptyCtx.close();

    // Contexto Reservas Mi Cuenta (/mi-cuenta/aprendizaje) + captura 7
    const resCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const resPage = await resCtx.newPage();
    wire(resPage, 'reservas-mi-cuenta');
    await resPage.goto(`${RESERVAS_APP}/mi-cuenta/login`, { waitUntil: 'networkidle' });
    const loginResStatus = await resPage.evaluate(async ({ email, password }) => {
      const r = await fetch('/api/portal/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      return r.status;
    }, { email: buyerEmail, password: buyerPass });
    assert.equal(loginResStatus, 200, 'Login portal cliente en Reservas debe devolver 200');
    await resPage.goto(`${RESERVAS_APP}/mi-cuenta/aprendizaje`, { waitUntil: 'networkidle' });
    const resAprText = await resPage.locator('body').innerText();
    assert.ok(resAprText.includes('Mi Biblioteca de Conocimiento'), '/mi-cuenta/aprendizaje debe mostrar Mi Biblioteca de Conocimiento');
    assert.ok(resAprText.includes(`Guía Constructiva Acabados KH04 ${ts}`), '/mi-cuenta/aprendizaje debe mostrar el recurso adquirido');
    await resPage.screenshot({ path: join(SCREENSHOT_DIR, '07-mi-cuenta-aprendizaje-reservas.png'), fullPage: true });
    await resCtx.close();

    assert.equal(errors.length, 0, `Errores detectados en UI Chromium: ${errors.join('; ')}`);
    pass('KH-04-UI-Playwright', '7 capturas reales generadas, móvil 390x844 sin overflow, a11y base OK y 0 errores JS/HTTP>=500');
  } finally {
    await browser.close();
  }

  // 6. Pasos 8-9 del recorrido vertical: Reembolso D-04 real en Wompi Sandbox y preservación del protocolo gratuito
  const pagoLookup = await strapiReservasReq('GET', `pagos?filters[reference_id][$eq]=${encodeURIComponent(ordCodigo)}`);
  const pagoDocId = pagoLookup.json?.data?.[0]?.documentId;
  assert.ok(pagoDocId, 'Pago de orden KH04 debe existir en Strapi Reservas');

  const adminResLogin = await fetch(`${RESERVAS_APP}/api/portal/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: reservasEnv.RESERVAS_STAGING_ADMIN_USER,
      password: reservasEnv.RESERVAS_STAGING_ADMIN_PASS,
    }),
  });
  assert.equal(adminResLogin.status, 200);
  const resAdminCookie = (adminResLogin.headers.get('set-cookie') || '').match(/admin_session=[^;]+/)?.[0];
  assert.ok(resAdminCookie);

  const refundRes = await reqJson(`${RESERVAS_APP}/api/admin/pagos/${encodeURIComponent(pagoDocId)}/reembolsar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: resAdminCookie },
    body: JSON.stringify({ motivo: 'Prueba reembolso vertical KH-04' }),
  });
  assert.equal(refundRes.status, 200, `Reembolso D-04 falló: ${JSON.stringify(refundRes.json)}`);

  // Verificar que recurso pago quedó revocado (403) pero protocolo gratuito sigue vigente (200)
  const dlAfterRefundPaid = await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(keyPaid110)}/download`, {
    headers: { Cookie: buyerSess.cookie },
  });
  assert.equal(dlAfterRefundPaid.status, 403, 'Descarga de guía reembolsada debe bloquearse con 403');

  const dlAfterRefundFree = await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(keyFree100)}/download`, {
    headers: { Cookie: buyerSess.cookie },
  });
  assert.equal(dlAfterRefundFree.status, 200, 'Otros derechos (protocolo gratuito) deben permanecer intactos (200)');

  const bibDespues = await reqJson(`${FORMACION_APP}/api/mi-biblioteca`, {
    headers: { Cookie: buyerSess.cookie },
  });
  const paidAfter = (bibDespues.json?.items || []).find((x) => x.recursoSlug === paidSlug);
  const freeAfter = (bibDespues.json?.items || []).find((x) => x.recursoSlug === freeSlug);
  assert.equal(paidAfter?.accesoVigente, false, 'Guía reembolsada debe pasar a historial (accesoVigente: false)');
  assert.equal(freeAfter?.accesoVigente, true, 'Protocolo gratuito debe conservar accesoVigente: true');
  pass('KH-04-reembolso-preservacion', 'Pasos 8-9 completos: reembolso D-04 revocó guía paga (403) y preservó protocolo gratuito (200)');

  console.log('\n=== RESUMEN VERIFICACIÓN INTEGRAL KH-04 STAGING ===');
  console.log(JSON.stringify({ ok: true, checks: checks.length, screenshotsDir: SCREENSHOT_DIR, summary: checks }, null, 2));
}

main().catch((err) => {
  console.error('KH04_VERIFY_FAILED:', err);
  process.exit(1);
});
