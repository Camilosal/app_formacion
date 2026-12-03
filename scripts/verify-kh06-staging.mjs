import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { signSsoPayload } from '../src/lib/hmac.mjs';

const require = createRequire(import.meta.url);
const { chromium } = require('/home/ubuntu/negocio/data/app_gallinero/node_modules/playwright');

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
const FORMACION_APP = (process.env.STAGING_APP_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const SINK_URL = (process.env.STAGING_SINK_URL || 'http://127.0.0.1:8029').replace(/\/+$/, '');
const SCREENSHOT_DIR =
  process.env.KH06_SCREENSHOT_DIR ||
  '/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh06-ui';
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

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

async function loginOperator(user, pass) {
  const res = await fetch(`${FORMACION_APP}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user, pass }),
  });
  assert.equal(res.status, 200, `Login operador falló (${res.status})`);
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(/formacion_staging_op_session=[^;]+/);
  assert.ok(m, 'Cookie operador requerida');
  return m[0];
}

async function createStudentSessionCookie({ email, nombre, target = '/mi-aprendizaje/agenda' }) {
  const { payload, sig } = signSsoPayload({
    secret: formacionEnv.STAGING_RESERVAS_SSO_SECRET,
    payload: {
      email,
      nombre,
      nonce: `kh06-${crypto.randomUUID()}`,
      source: 'reservas',
      redirectTo: target,
      exp: Math.floor(Date.now() / 1000) + 300,
    },
  });
  const res = await fetch(
    `${FORMACION_APP}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`,
    { redirect: 'manual' },
  );
  assert.equal(res.status, 302, `SSO falló con ${res.status}`);
  const setCookie = res.headers.get('set-cookie') || '';
  const m = setCookie.match(/formacion_staging_session=[^;]+/);
  assert.ok(m, 'Cookie de estudiante requerida');
  return m[0];
}

async function run() {
  const checks = [];
  const pass = (id, detail) => {
    checks.push({ id, status: 'PASS', detail });
    console.log(`[PASS] ${id}: ${detail}`);
  };

  const opCookie = await loginOperator(
    formacionEnv.STAGING_ADMIN_USER || 'stg_admin',
    process.env.STAGING_ADMIN_PASS || 'StgAdmin#2026!',
  );

  // 1. Crear recurso tipo 'evento' SIN LearningProgram (sin módulo ni curso) + versión + oferta gratuita + EventEdition
  const ts = Date.now().toString(36);
  const eventoSlug = `kh06-jornada-campo-${ts}`;
  const edicionCodigo = `EVT-KH06-${ts.toUpperCase()}`;
  const reservasSlug = `evt-${eventoSlug}`;
  const futureDate = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);

  const createRec = await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      slug: eventoSlug,
      titulo: `Jornada de Campo KH-06 (${ts})`,
      subtitulo: 'Encuentro práctico directo sin curso',
      resumen: 'Evento presencial verificado en Granja Escuela sin módulos ficticios.',
      tipo_recurso: 'evento',
      modalidad_entrega: 'presencial',
      licencia_tipo: 'abierta_cc_by',
      estado_editorial: 'publicado',
      madurez_tecnica: 'validado',
      marcaSlug: 'iwage_granja',
      momentos_necesidad: ['aplicar'],
      contextos_uso: ['campo'],
      modalidad_ayuda_inmediata: 'qr_estacion',
    }),
  });
  assert.equal(createRec.status, 200, `Error creando recurso evento: ${createRec.text}`);
  const recursoDocId = createRec.json?.recurso?.documentId;
  assert.ok(recursoDocId);

  const createVer = await reqJson(`${FORMACION_APP}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      recursoSlug: eventoSlug,
      semver: '1.0.0',
      titulo_version: 'Edición Jornada KH-06',
      estado: 'publicada',
      es_vigente: true,
      notas_cambio: 'Publicación inicial jornada KH-06',
    }),
  });
  assert.equal(createVer.status, 200, `Error creando versión: ${createVer.text}`);

  // Antes de crear la edición, activar oferta 'disponible' debe bloquearse 409 por sin_ediciones_abiertas
  const blockedOffer = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      recursoSlug: eventoSlug,
      codigo: `OF-FREE-${ts.toUpperCase()}`,
      titulo: 'Inscripción abierta gratuita',
      es_gratuita: true,
      precio_cop: 0,
      disponibilidad_comercial: 'disponible',
      version_scope: 'minor_updates',
      reservas_recurso_slug: reservasSlug,
    }),
  });
  assert.equal(blockedOffer.status, 409);
  assert.ok(blockedOffer.json?.blockers?.includes('sin_ediciones_abiertas'));

  const createEd = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ediciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      action: 'create',
      recursoSlug: eventoSlug,
      recursoDocumentId: recursoDocId,
      codigo: edicionCodigo,
      titulo: 'Jornada Intensiva Granja Escuela',
      tipo_evento: 'jornada',
      modalidad: 'presencial',
      cupo_maximo: 2,
      fecha_inicio: `${futureDate}T09:00:00.000Z`,
      fecha_fin: `${futureDate}T13:00:00.000Z`,
      horario_texto: '09:00 – 13:00 COT',
      ubicacion_o_url: 'Granja Escuela Iwagé · Vereda La Palma',
      instructor_nombre: 'Camila Mendoza',
      reservas_recurso_slug: reservasSlug,
      requiere_qr: true,
      syncReservas: false,
      agenda_sesiones_json: [
        { orden: 1, hora_inicio: '09:00', hora_fin: '10:30', titulo: 'Diagnóstico en parcela', facilitador: 'Camila Mendoza' },
        { orden: 2, hora_inicio: '10:45', hora_fin: '13:00', titulo: 'Práctica aplicada EMT', facilitador: 'Camila Mendoza' },
      ],
    }),
  });
  assert.equal(createEd.status, 200, `Error creando EventEdition directa: ${createEd.text}`);
  const edicionDocId = createEd.json?.edicion?.documentId;
  assert.ok(edicionDocId);

  const createOf = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      recursoSlug: eventoSlug,
      codigo: `OF-FREE-${ts.toUpperCase()}`,
      titulo: 'Inscripción abierta gratuita',
      es_gratuita: true,
      precio_cop: 0,
      disponibilidad_comercial: 'disponible',
      version_scope: 'minor_updates',
      reservas_recurso_slug: reservasSlug,
    }),
  });
  assert.equal(createOf.status, 200, `Error creando oferta: ${createOf.text}`);

  const syncEd = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ediciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      action: 'sync',
      recursoSlug: eventoSlug,
      edicionDocumentId: edicionDocId,
    }),
  });
  assert.equal(syncEd.status, 200, `Error sincronizando edición: ${syncEd.text}`);
  assert.equal(syncEd.json?.syncResult?.ok, true, 'Sync hacia Reservas debe completar');

  // Verificar sincronización en sink y slots compartidos vía BFF
  const syncedRes = await reqJson(`${SINK_URL}/reservas/api/admin/recursos/synced`);
  assert.equal(syncedRes.status, 200);
  const syncedItem = (syncedRes.json?.recursos || []).find((r) => r.slug === reservasSlug);
  assert.ok(syncedItem, `Debe existir ${reservasSlug} en Reservas sink`);
  assert.equal(syncedItem.tipo_disponibilidad, 'slot_horario');
  assert.equal(syncedItem.metadata?.formacion_edicion_codigo, edicionCodigo);

  const dispRes = await reqJson(`${FORMACION_APP}/api/checkout/disponibilidad?recurso=${encodeURIComponent(reservasSlug)}`);
  assert.equal(dispRes.status, 200);
  const slots = dispRes.json?.slots || [];
  assert.ok(slots.length >= 1, `Se esperaba al menos 1 slot disponible para ${reservasSlug}`);
  const targetSlotId = slots[0].documentId;

  pass('KH06-STANDALONE-EDITION-1', `EventEdition ${edicionCodigo} sin programa creada, sincronizada (${reservasSlug}) y con ${slots.length} franjas vivas`);

  // 2. Cupo compartido (2 registros exitosos, 3ero bloqueado 409) + QR + .ics protegido
  const email1 = `kh06-u1-${ts}@iwage.co`;
  const email2 = `kh06-u2-${ts}@iwage.co`;
  const email3 = `kh06-u3-${ts}@iwage.co`;

  const stu1Cookie = await createStudentSessionCookie({ email: email1, nombre: 'Asistente Uno' });
  const stu2Cookie = await createStudentSessionCookie({ email: email2, nombre: 'Asistente Dos' });
  const stu3Cookie = await createStudentSessionCookie({ email: email3, nombre: 'Asistente Tres' });

  const reg1 = await reqJson(`${FORMACION_APP}/api/recursos/adquirir-gratis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: stu1Cookie },
    body: JSON.stringify({
      recursoSlug: eventoSlug,
      edicionCodigo,
      disponibilidadId: targetSlotId,
      nombre: 'Asistente Uno',
      email: email1,
    }),
  });
  assert.equal(reg1.status, 200, `Registro 1 falló: ${reg1.text}`);
  assert.ok(reg1.json?.grantCodigo?.startsWith('CON-'), 'Debe emitir grant CON-...');
  assert.ok(reg1.json?.qrToken?.startsWith('QR-'), 'Debe emitir qrToken directo sin matrícula');
  assert.equal(reg1.json?.matriculaCodigo, null, 'No debe crear matrícula ficticia sin programa');

  const grantCodigo1 = reg1.json.grantCodigo;
  const qrToken1 = reg1.json.qrToken;

  // Verificar descarga .ics: 401 anónimo, 403 otro usuario, 200 titular
  const icsAnon = await fetch(`${FORMACION_APP}/api/agenda/${encodeURIComponent(grantCodigo1)}.ics`);
  assert.equal(icsAnon.status, 401);

  const icsOther = await fetch(`${FORMACION_APP}/api/agenda/${encodeURIComponent(grantCodigo1)}.ics`, {
    headers: { Cookie: stu2Cookie },
  });
  assert.equal(icsOther.status, 403);

  const icsOwner = await reqJson(`${FORMACION_APP}/api/agenda/${encodeURIComponent(grantCodigo1)}.ics`, {
    headers: { Cookie: stu1Cookie },
  });
  assert.equal(icsOwner.status, 200);
  assert.ok((icsOwner.headers.get('content-type') || '').includes('text/calendar'));
  assert.ok(icsOwner.text.includes('BEGIN:VCALENDAR') && icsOwner.text.includes('BEGIN:VEVENT'));

  const reg2 = await reqJson(`${FORMACION_APP}/api/recursos/adquirir-gratis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: stu2Cookie },
    body: JSON.stringify({
      recursoSlug: eventoSlug,
      edicionCodigo,
      disponibilidadId: targetSlotId,
      nombre: 'Asistente Dos',
      email: email2,
    }),
  });
  assert.equal(reg2.status, 200, `Registro 2 falló: ${reg2.text}`);

  const reg3 = await reqJson(`${FORMACION_APP}/api/recursos/adquirir-gratis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: stu3Cookie },
    body: JSON.stringify({
      recursoSlug: eventoSlug,
      edicionCodigo,
      disponibilidadId: targetSlotId,
      nombre: 'Asistente Tres',
      email: email3,
    }),
  });
  assert.equal(reg3.status, 409, `Registro 3 debió bloquearse 409 por cupo lleno y dio ${reg3.status}: ${reg3.text}`);

  pass('KH06-FREE-QUOTA-AND-QR-2', `Cupo máx=2 respetado (3ero -> 409), QR=${qrToken1} emitido sin matrícula y .ics 200/401/403`);

  // 3. Roster operativo + Check-in QR directo sobre concesion-acceso + idempotencia
  const rosterBefore = await reqJson(`${FORMACION_APP}/api/operacion/asistencia/checkin?edicionCodigo=${encodeURIComponent(edicionCodigo)}`, {
    headers: { Cookie: opCookie },
  });
  assert.equal(rosterBefore.status, 200);
  assert.equal(rosterBefore.json?.summary?.totalInscritos, 2);
  assert.equal(rosterBefore.json?.summary?.asistidos, 0);

  const checkin1 = await reqJson(`${FORMACION_APP}/api/operacion/asistencia/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({ qrToken: qrToken1 }),
  });
  assert.equal(checkin1.status, 200, `Check-in QR directo falló: ${checkin1.text}`);
  assert.equal(checkin1.json?.source, 'concesion');
  assert.equal(checkin1.json?.alreadyChecked, false);
  assert.ok(checkin1.json?.asistenciaConfirmadaAt);

  const checkinDup = await reqJson(`${FORMACION_APP}/api/operacion/asistencia/checkin`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({ qrToken: qrToken1 }),
  });
  assert.equal(checkinDup.status, 200);
  assert.equal(checkinDup.json?.alreadyChecked, true);

  pass('KH06-CHECKIN-QR-3', `Roster edición (${rosterBefore.json.summary.totalInscritos} inscritos) y check-in QR directo idempotente sobre ${grantCodigo1} OK`);

  // 4. Verificación Playwright Desktop + Móvil + Capturas KH-06
  const executablePath = fs.existsSync('/snap/bin/chromium') ? '/snap/bin/chromium' : '/usr/bin/chromium-browser';
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server'],
  });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 840 } });
    const [opName, opVal] = opCookie.split('=');
    const [stName, stVal] = stu1Cookie.split('=');
    await context.addCookies([
      { name: opName, value: opVal, domain: '127.0.0.1', path: '/' },
      { name: stName, value: stVal, domain: '127.0.0.1', path: '/' },
    ]);

    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} ${res.url()}`);
    });

    await page.goto(`${FORMACION_APP}/p/${eventoSlug}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-ficha-evento-sin-curso.png`, fullPage: true });

    await page.goto(`${FORMACION_APP}/operacion/recursos/${eventoSlug}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-studio-event-edition.png`, fullPage: true });

    await page.goto(`${FORMACION_APP}/mi-aprendizaje/agenda`, { waitUntil: 'networkidle' });
    const agendaText = await page.locator('body').innerText();
    assert.ok(agendaText.includes(qrToken1), 'La agenda personal debe mostrar el qrToken del asistente');
    assert.ok(agendaText.includes('Asistencia confirmada'), 'La agenda personal debe reflejar check-in confirmado');
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-mi-agenda-qr-ics.png`, fullPage: true });

    await page.goto(`${FORMACION_APP}/operacion/asistencia?edicion=${encodeURIComponent(edicionCodigo)}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-operacion-asistencia-roster.png`, fullPage: true });

    const mobPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await mobPage.context().addCookies([{ name: stName, value: stVal, domain: '127.0.0.1', path: '/' }]);
    await mobPage.goto(`${FORMACION_APP}/mi-aprendizaje/agenda`, { waitUntil: 'networkidle' });
    const overflow = await mobPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    assert.equal(overflow, false, 'Overflow horizontal detectado en móvil /mi-aprendizaje/agenda');
    await mobPage.close();
    await context.close();
  } finally {
    await browser.close();
  }
  assert.equal(errors.length, 0, `Errores Playwright KH-06: ${errors.join('; ')}`);
  pass('KH06-UI-4', `4 capturas Playwright KH-06 en ${SCREENSHOT_DIR}, móvil sin overflow y 0 errores JS/HTTP>=500`);

  console.log('\n=== RESUMEN VERIFICACIÓN INTEGRAL KH-06 STAGING ===');
  console.log(JSON.stringify({ ok: true, checks: checks.length, eventoSlug, edicionCodigo, grantCodigo1, summary: checks }, null, 2));
}

run().catch((err) => {
  console.error('KH06_VERIFY_FAILED:', err);
  process.exit(1);
});
