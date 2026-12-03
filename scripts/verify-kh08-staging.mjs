import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { signCanonicalRequest, signSsoPayload } from '../src/lib/hmac.mjs';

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
const STRAPI_URL = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const STRAPI_TOKEN = formacionEnv.STAGING_STRAPI_TOKEN || '';
const SCREENSHOT_DIR =
  process.env.KH08_SCREENSHOT_DIR ||
  '/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh08-ui';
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

async function strapiReq(method, endpoint, body = null) {
  const res = await fetch(`${STRAPI_URL}/api/${endpoint}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function loginOperator(user, pass) {
  const res = await fetch(`${FORMACION_APP}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user, pass }),
  });
  assert.equal(res.status, 200, `Login operador ${user} falló (${res.status})`);
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(/formacion_staging_op_session=[^;]+/);
  assert.ok(m, `Cookie operador requerida para ${user}`);
  return m[0];
}

async function createStudentSessionCookie({ email, nombre, target = '/mi-aprendizaje' }) {
  const { payload, sig } = signSsoPayload({
    secret: formacionEnv.STAGING_RESERVAS_SSO_SECRET,
    payload: {
      email,
      nombre,
      nonce: `kh08-${crypto.randomUUID()}`,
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
    checks.push({ id, ok: true, detail });
    console.log(`[PASS] ${id}: ${detail}`);
  };

  assert.ok(STRAPI_TOKEN, 'Falta STAGING_STRAPI_TOKEN');
  const opCookie = await loginOperator(
    formacionEnv.STAGING_ADMIN_USER || 'stg_admin',
    process.env.STAGING_ADMIN_PASS || 'StgAdmin#2026!',
  );

  // Anónimo bloqueado en API privada de proyectos y eventos xAPI
  const anonProj = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`);
  assert.equal(anonProj.status, 401);
  const anonEvt = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/eventos`);
  assert.equal(anonEvt.status, 401);

  const ts = Date.now().toString(36);
  const emailA = `kh08-autora-${ts}@iwage.co`;
  const emailB = `kh08-par-${ts}@iwage.co`;
  const emailC = `kh08-externo-${ts}@iwage.co`;

  const cookieA = await createStudentSessionCookie({ email: emailA, nombre: 'Laura Campo' });
  const cookieB = await createStudentSessionCookie({ email: emailB, nombre: 'Andrés Par' });
  const cookieC = await createStudentSessionCookie({ email: emailC, nombre: 'Visitante Externo' });

  // 1. KH-08.1: Proyecto personal + Hitos + 15/45/90d + Tablero LTEM + Recomendador 1..3 + Aislamiento 403
  const createProj = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      action: 'create_project',
      titulo: `Bioseguridad y Cama Seca Galpón Norte (${ts})`,
      dominio: 'granja',
      seguimientoPreset: 'ciclo_biologico_15_45_90',
      recursoSlug: 'escuela-operacion-iwagranja',
      descripcion: 'Reducir humedad en cama y documentar errores EMT en 45 días.',
      impacto: { categoria: 'sanidad', unidad: 'porcentaje humedad', valorReportado: 18, nota: 'Mejora sostenida.' },
      hitos: [{ titulo: 'Instalar tarjeta QR en entrada galpón', appOrigen: 'formacion' }],
    }),
  });
  assert.equal(createProj.status, 200, `create_project falló: ${createProj.text}`);
  const proyecto = createProj.json?.proyecto;
  assert.ok(proyecto?.documentId && proyecto?.codigo?.startsWith('PRY-'));
  assert.deepEqual(proyecto.seguimientoDias, [15, 45, 90]);

  const addHito = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      action: 'add_milestone',
      proyectoDocumentId: proyecto.documentId,
      titulo: 'Validar altura de comederos en la app IwaGranja',
      appOrigen: 'iwagranja_app',
      diaObjetivo: 15,
    }),
  });
  assert.equal(addHito.status, 200);
  const hitoId = addHito.json?.proyecto?.hitos?.[1]?.documentId;
  assert.ok(hitoId);

  const doneHito = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      action: 'update_milestone',
      proyectoDocumentId: proyecto.documentId,
      hitoDocumentId: hitoId,
      estado: 'completado',
      notasAvance: 'Comederos calibrados al nivel del dorso.',
    }),
  });
  assert.equal(doneHito.status, 200);
  assert.equal(doneHito.json?.proyecto?.progresoHitos?.completados, 1);

  // Chequear seguimiento configurable día 15
  const check15 = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      action: 'record_followup',
      proyectoDocumentId: proyecto.documentId,
      dia: 15,
      clasificacionTransferencia: 'autonoma',
      evidenciaTexto: 'Protocolo ejecutado 2 semanas seguidas sin guía oral y con tarjeta QR.',
      usoAyudasQr: true,
    }),
  });
  assert.equal(check15.status, 200);

  // Aislamiento: usuario B no puede mutar ni borrar proyecto de usuario A -> 403
  const crossMut = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieB },
    body: JSON.stringify({
      action: 'update_project',
      proyectoDocumentId: proyecto.documentId,
      titulo: 'Hack cross tenant',
    }),
  });
  assert.equal(crossMut.status, 403);

  const wsA = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/proyectos`, {
    headers: { Cookie: cookieA },
  });
  assert.equal(wsA.status, 200);
  assert.equal(wsA.json?.ltemDashboard?.participacion?.noValidaCompetencia, true);
  assert.equal(wsA.json?.ltemDashboard?.transferencia306090?.clasificacion?.autonoma, 1);
  assert.ok(Array.isArray(wsA.json?.recomendaciones) && wsA.json.recomendaciones.length <= 3);

  pass(
    'KH08-PROJECTS-LTEM-REC-1',
    `Proyecto ${proyecto.codigo}, hitos privados, aislamiento 403, chequeo 15d autónomo y recomendaciones <=3 OK`,
  );

  // 2. KH-08.2: Entrega privada -> Rúbrica 4N -> Peer Review -> Portafolio Abierto + Revocación + xAPI sin PII
  const progRes = await strapiReq(
    'GET',
    'programas?status=published&filters[slug][$eq]=escuela-operacion-iwagranja&populate[modulos][populate][0]=lecciones&pagination[pageSize]=1',
  );
  const escProg = progRes.json?.data?.[0];
  assert.ok(escProg?.documentId, 'Falta programa escuela-operacion-iwagranja en staging');
  const firstLesson = escProg.modulos
    ?.sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))?.[0]
    ?.lecciones?.sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0))?.[0];
  assert.ok(firstLesson?.documentId, 'Falta lección inicial en escuela-operacion-iwagranja');

  // Matricular usuario A y usuario B en la misma cohorte/programa
  const matARes = await reqJson(`${FORMACION_APP}/api/operacion/matriculas/manual`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({ nombre: 'Laura Campo', email: emailA, programaSlug: 'escuela-operacion-iwagranja' }),
  });
  const matBRes = await reqJson(`${FORMACION_APP}/api/operacion/matriculas/manual`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({ nombre: 'Andrés Par', email: emailB, programaSlug: 'escuela-operacion-iwagranja' }),
  });
  assert.equal(matARes.status, 200);
  assert.equal(matBRes.status, 200);
  const matACodigo = matARes.json?.matriculaCodigo;
  let matADocId = matARes.json?.matriculaDocumentId || matARes.json?.matricula?.documentId;
  if (!matADocId && matACodigo) {
    const mLookup = await strapiReq(
      'GET',
      `matriculas?filters[codigo][$eq]=${encodeURIComponent(matACodigo)}&pagination[pageSize]=1`,
    );
    matADocId = mLookup.json?.data?.[0]?.documentId;
  }
  assert.ok(matADocId, `Falta matADocId para matrícula ${matACodigo}`);

  const entForm = new FormData();
  entForm.set('matriculaDocumentId', matADocId);
  entForm.set('leccionDocumentId', firstLesson.documentId);
  entForm.set('evidenciaTexto', `Bitácora KH08 ${ts}: ajustamos densidad en 5 aves/m2 y validamos humedad.`);
  entForm.set('errorObservadoEmt', 'Bebedero goteando generó zona húmeda; cambiamos empaque.');
  entForm.set('reflexionMetacognitiva', 'Medir antes de ampliar evita invertir en infraestructura innecesaria.');
  entForm.set('archivo', new Blob(['evidencia privada portfolio kh08'], { type: 'text/plain' }), 'evidencia-kh08.txt');

  const submitEnt = await reqJson(`${FORMACION_APP}/api/aula/entregas`, {
    method: 'POST',
    headers: { Cookie: cookieA },
    body: entForm,
  });
  assert.equal(submitEnt.status, 200, submitEnt.text);
  const entregaId = submitEnt.json?.entrega?.documentId;
  assert.ok(entregaId);
  assert.equal(submitEnt.json?.entrega?.privacidad, 'privada_titular');

  // Aprobar con rúbrica 4N como operador
  const approveEnt = await reqJson(`${FORMACION_APP}/api/operacion/entregas/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      estadoRevision: 'aprobada',
      feedbackInstructor: 'Excelente documentación EMT y medición verificable.',
      rubricaScores: { A_diagnostico: 4, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 4 },
    }),
  });
  assert.equal(approveEnt.status, 200);

  // Privada por defecto -> archivo público bloqueado (403) y ausente de /portafolio
  const privFileCheck = await fetch(`${FORMACION_APP}/api/portafolio/evidencias/${entregaId}/archivo`);
  assert.equal(privFileCheck.status, 403);
  const portBefore = await reqJson(`${FORMACION_APP}/portafolio`);
  assert.equal(portBefore.status, 200);
  assert.equal(portBefore.text.includes(`Bitácora KH08 ${ts}`), false);

  // Peer Review: auto-evaluación A -> 403; externo C -> 403; compañero cohorte B -> 200
  const selfRev = await reqJson(`${FORMACION_APP}/api/aula/peer-review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      rubricaScores: { A_diagnostico: 4, B_ejecucion: 4, C_gestion_errores: 4, D_documentacion: 4 },
      comentario: 'Auto evaluación prohibida.',
    }),
  });
  assert.equal(selfRev.status, 403);
  assert.equal(selfRev.json?.code, 'self_review_forbidden');

  const outRev = await reqJson(`${FORMACION_APP}/api/aula/peer-review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieC },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      rubricaScores: { A_diagnostico: 3, B_ejecucion: 3, C_gestion_errores: 3, D_documentacion: 3 },
      comentario: 'Usuario externo sin matrícula intenta evaluar.',
    }),
  });
  assert.equal(outRev.status, 403);
  assert.equal(outRev.json?.code, 'peer_not_enrolled');

  const peerRevOk = await reqJson(`${FORMACION_APP}/api/aula/peer-review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieB },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      rubricaScores: { A_diagnostico: 4, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 4 },
      comentario: 'Muy claro el diagnóstico del empaque de bebedero y el criterio de densidad.',
    }),
  });
  assert.equal(peerRevOk.status, 200);

  // Consentimiento explícito publicable_autorizada -> aparece en /portafolio y descarga 200
  const grantPub = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/evidencias/consentimiento`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      privacidad: 'publicable_autorizada',
      autorAliasPublico: `Laura C. (${ts})`,
    }),
  });
  assert.equal(grantPub.status, 200);

  const pubFileOk = await fetch(`${FORMACION_APP}/api/portafolio/evidencias/${entregaId}/archivo`);
  assert.equal(pubFileOk.status, 200);
  const portWith = await reqJson(`${FORMACION_APP}/portafolio`);
  assert.ok(portWith.text.includes(`Bitácora KH08 ${ts}`));
  assert.ok(portWith.text.includes(`Laura C. (${ts})`));
  assert.equal(portWith.text.includes(emailA), false, 'El correo nunca debe exponerse en Portafolio Abierto');

  // Revocación inmediata -> desaparece de /portafolio y devuelve 403
  const revokeConsent = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/evidencias/consentimiento`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      privacidad: 'privada_titular',
    }),
  });
  assert.equal(revokeConsent.status, 200);
  assert.equal((await fetch(`${FORMACION_APP}/api/portafolio/evidencias/${entregaId}/archivo`)).status, 403);
  assert.equal((await reqJson(`${FORMACION_APP}/portafolio`)).text.includes(`Bitácora KH08 ${ts}`), false);

  // Reautorizar como compartible_anonimizada para verificación visual limpia sin exponer archivo bruto
  await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/evidencias/consentimiento`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookieA },
    body: JSON.stringify({
      entregaDocumentId: entregaId,
      privacidad: 'compartible_anonimizada',
    }),
  });
  assert.equal((await fetch(`${FORMACION_APP}/api/portafolio/evidencias/${entregaId}/archivo`)).status, 403);
  assert.ok((await reqJson(`${FORMACION_APP}/portafolio`)).text.includes('Aprendiz del Hub (anónimo)'));

  const xapiList = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/eventos`, {
    headers: { Cookie: cookieA },
  });
  assert.equal(xapiList.status, 200);
  assert.ok(xapiList.json?.total >= 3, 'Se esperaban >=3 eventos xAPI del estudiante A');
  assert.equal(JSON.stringify(xapiList.json).includes(emailA), false, 'PII email prohibido en trazas xAPI');

  pass(
    'KH08-PORTFOLIO-CONSENT-PEER-XAPI-2',
    `Portafolio abierto con consentimiento revocable, Peer Review 4N y ${xapiList.json.total} eventos xAPI sin PII OK`,
  );

  // 3. KH-08.3: Guías contextuales, Estación QR /r/[slug] ACL + Webhook HMAC IwaGranja / Espacios Plus
  const guidesRes = await reqJson(`${FORMACION_APP}/api/public/contextual-guides?limit=4`);
  assert.equal(guidesRes.status, 200);
  assert.ok(Array.isArray(guidesRes.json?.guias) && guidesRes.json.guias.length >= 1);

  const qrPublicSlug = 'escuela-operacion-iwagranja';
  const qrRes = await reqJson(`${FORMACION_APP}/r/${qrPublicSlug}?ctx=qr&estacion=galpon-norte-1`);
  assert.equal(qrRes.status, 200);
  assert.ok(qrRes.text.includes('Estación física: galpon-norte-1'));

  const goRedirect = await fetch(`${FORMACION_APP}/go/${qrPublicSlug}?ctx=qr&estacion=est-01`, { redirect: 'manual' });
  assert.equal(goRedirect.status, 302);
  assert.ok((goRedirect.headers.get('location') || '').includes(`/r/${qrPublicSlug}`));

  const practicePayload = {
    eventId: `iwg_prac_kh08_${ts}`,
    origen: 'iwagranja_app',
    externalPracticeRef: `galpon:norte:${ts}`,
    proyectoCodigo: proyecto.codigo,
    recursoSlug: qrPublicSlug,
    programaSlug: 'escuela-operacion-iwagranja',
    leccionSlug: firstLesson.slug,
    evidenciaTexto: 'Cierre diario validado desde app IwaGranja con densidad y consumo óptimos.',
    cliente: {
      email: emailA,
      nombre: 'Laura Campo',
      iwagranjaUserId: `iwg_${ts}`,
    },
  };
  const rawPr = JSON.stringify(practicePayload);
  const pathPr = '/api/integrations/ecosistema/practice-event';

  // Firma inválida -> 401
  const badHmac = await reqJson(`${FORMACION_APP}${pathPr}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-formacion-timestamp': String(Math.floor(Date.now() / 1000)),
      'x-formacion-signature': '0'.repeat(64),
    },
    body: rawPr,
  });
  assert.equal(badHmac.status, 401);

  // Firma válida -> 200 y reintento -> duplicate: true
  const signedPr = signCanonicalRequest({
    secret: formacionEnv.STAGING_IWAGRANJA_SSO_SECRET,
    method: 'POST',
    pathAndQuery: pathPr,
    rawBody: rawPr,
  });
  const okHmac = await reqJson(`${FORMACION_APP}${pathPr}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-formacion-timestamp': signedPr.timestamp,
      'x-formacion-signature': signedPr.signature,
    },
    body: rawPr,
  });
  assert.equal(okHmac.status, 200, okHmac.text);
  assert.equal(okHmac.json?.duplicate, false);
  assert.ok(okHmac.json?.linkedHitoDocId);

  const dupHmac = await reqJson(`${FORMACION_APP}${pathPr}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-formacion-timestamp': signedPr.timestamp,
      'x-formacion-signature': signedPr.signature,
    },
    body: rawPr,
  });
  assert.equal(dupHmac.status, 200);
  assert.equal(dupHmac.json?.duplicate, true);

  // Webhook HMAC adicional desde Espacios Plus (COT/VIS -> hito de proyecto)
  const epPayload = {
    eventId: `ep_prac_kh08_${ts}`,
    origen: 'espacios_plus',
    externalPracticeRef: `visita:VIS-KH08-${ts}`,
    proyectoCodigo: proyecto.codigo,
    recursoSlug: 'ep-guia-acabados-barnizado',
    evidenciaTexto: 'Acabado y ajuste de herrajes verificados en visita técnica Espacios Plus.',
    cliente: { email: emailA, nombre: 'Laura Campo' },
  };
  const rawEp = JSON.stringify(epPayload);
  const signedEp = signCanonicalRequest({
    secret: formacionEnv.STAGING_RESERVAS_HMAC_SECRET,
    method: 'POST',
    pathAndQuery: pathPr,
    rawBody: rawEp,
  });
  const okEpHmac = await reqJson(`${FORMACION_APP}${pathPr}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-formacion-timestamp': signedEp.timestamp,
      'x-formacion-signature': signedEp.signature,
    },
    body: rawEp,
  });
  assert.equal(okEpHmac.status, 200, okEpHmac.text);
  assert.equal(okEpHmac.json?.duplicate, false);
  assert.ok(okEpHmac.json?.linkedHitoDocId);

  pass(
    'KH08-ECOSISTEMA-APPS-QR-3',
    `Guías contextuales, estación QR /r/${qrPublicSlug} y webhooks HMAC IwaGranja + Espacios Plus idempotentes OK`,
  );

  // 4. UI Playwright Chromium + Capturas reales KH-08
  const executablePath = fs.existsSync('/snap/bin/chromium') ? '/snap/bin/chromium' : '/usr/bin/chromium-browser';
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server'],
  });
  const errors = [];

  try {
    const contextA = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const [aName, aVal] = cookieA.split('=');
    await contextA.addCookies([{ name: aName, value: aVal, domain: '127.0.0.1', path: '/' }]);

    const pageProj = await contextA.newPage();
    pageProj.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    pageProj.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    pageProj.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} en ${res.url()}`);
    });

    await pageProj.goto(`${FORMACION_APP}/mi-aprendizaje/proyectos`, { waitUntil: 'networkidle' });
    const projTxt = await pageProj.innerText('body');
    assert.ok(projTxt.includes(proyecto.codigo), 'La UI debe mostrar el código del proyecto');
    assert.ok(projTxt.includes('Tablero de Evidencia y Transferencia (LTEM Tiers 1–8)'));
    await pageProj.screenshot({ path: `${SCREENSHOT_DIR}/01-laboratorio-proyectos-ltem.png`, fullPage: false });

    await pageProj.goto(`${FORMACION_APP}/portafolio`, { waitUntil: 'networkidle' });
    const portTxt = await pageProj.innerText('body');
    assert.ok(portTxt.includes(`Bitácora KH08 ${ts}`));
    await pageProj.screenshot({ path: `${SCREENSHOT_DIR}/02-portafolio-abierto-consentimiento.png`, fullPage: false });
    await contextA.close();

    // Vista móvil QR 390x844
    const contextMob = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const pageMob = await contextMob.newPage();
    pageMob.on('pageerror', (err) => errors.push(`pageerror mob: ${err.message}`));
    pageMob.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} mob en ${res.url()}`);
    });
    await pageMob.goto(`${FORMACION_APP}/r/${qrPublicSlug}?ctx=qr&estacion=galpon-norte-1`, { waitUntil: 'networkidle' });
    await pageMob.screenshot({ path: `${SCREENSHOT_DIR}/03-estacion-qr-movil.png`, fullPage: false });
    await contextMob.close();
  } finally {
    await browser.close();
  }

  assert.equal(errors.length, 0, `Errores detectados en UI KH-08: ${errors.join(' | ')}`);
  pass('KH08-UI-PLAYWRIGHT-4', `3 capturas Chromium reales (desktop + móvil QR) sin errores en ${SCREENSHOT_DIR}`);

  console.log('\nRESUMEN VERIFY KH-08 STAGING:');
  console.log(JSON.stringify({ ok: true, passed: checks.length, checks, proyectoCodigo: proyecto.codigo, entregaId }, null, 2));
}

run().catch((err) => {
  console.error('VERIFY_KH08_FAILED:', err);
  process.exit(1);
});
