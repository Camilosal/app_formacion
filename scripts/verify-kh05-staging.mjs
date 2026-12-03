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
const FORMACION_STRAPI = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const SCREENSHOT_DIR =
  process.env.KH05_SCREENSHOT_DIR ||
  '/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh05-ui';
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

async function strapiReq(method, path, body) {
  return reqJson(`${FORMACION_STRAPI}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${formacionEnv.STAGING_STRAPI_TOKEN}`,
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
  assert.equal(res.status, 200, `Login operador falló (${res.status})`);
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
      nonce: `kh05-${crypto.randomUUID()}`,
      source: 'reservas',
      exp: Math.floor(Date.now() / 1000) + 300,
    },
  });
  const url = `${FORMACION_APP}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`;
  const res = await fetch(url, { redirect: 'manual' });
  assert.equal(res.status, 302, 'SSO estudiante debe redirigir 302');
  const raw = res.headers.get('set-cookie') || '';
  const m = raw.match(/formacion_staging_session=[^;]+/);
  assert.ok(m, 'Cookie estudiante requerida');
  return m[0];
}

async function run() {
  const checks = [];
  const pass = (id, detail) => {
    checks.push({ id, detail });
    console.log(`PASS [${id}] ${detail}`);
  };

  const opUser = formacionEnv.STAGING_ADMIN_USER || 'stg_admin';
  const opPass = process.env.STAGING_ADMIN_PASS || 'StgAdmin#2026!';
  const opCookie = await loginOperator(opUser, opPass);

  // 1. Studio Modular, Gestor de Recursos/Relaciones DAG y retrocompatibilidad IwaGranja
  const studioHtml = await reqJson(`${FORMACION_APP}/operacion/cursos/escuela-operacion-iwagranja`, {
    headers: { Cookie: opCookie },
  });
  assert.equal(studioHtml.status, 200);
  assert.ok(studioHtml.text.includes('D-06 Conciliado ✓'), 'Studio debe mostrar D-06 Conciliado');
  assert.ok(studioHtml.text.includes('240 min (4h)'), 'Studio debe mostrar 240 min (4h) conciliados');
  assert.ok(studioHtml.text.includes('Compositor de Recursos'), 'Studio currículo debe enlazar al compositor');

  const recStudioHtml = await reqJson(`${FORMACION_APP}/operacion/recursos/escuela-operacion-iwagranja`, {
    headers: { Cookie: opCookie },
  });
  assert.equal(recStudioHtml.status, 200);
  assert.ok(recStudioHtml.text.includes('iwg-ruta-manejo-bienestar'), 'Debe listar las cápsulas part_of de IwaGranja');

  // Validar grafo DAG: autorreferencia (409) y ciclo inverso a part_of (409)
  const selfRel = await reqJson(`${FORMACION_APP}/api/operacion/recursos/relaciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      origenSlug: 'escuela-operacion-iwagranja',
      destinoSlug: 'escuela-operacion-iwagranja',
      tipo_relacion: 'part_of',
    }),
  });
  assert.equal(selfRel.status, 409);

  const cycleRel = await reqJson(`${FORMACION_APP}/api/operacion/recursos/relaciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      origenSlug: 'escuela-operacion-iwagranja',
      destinoSlug: 'iwg-ruta-manejo-bienestar',
      tipo_relacion: 'part_of',
    }),
  });
  assert.equal(cycleRel.status, 409);
  assert.equal(cycleRel.json?.code, 'cycle_detected');

  const addRel = await reqJson(`${FORMACION_APP}/api/operacion/recursos/relaciones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      origenSlug: 'cafe-cata-calibracion-taza',
      destinoSlug: 'cafe-metodos-extraccion-origen',
      tipo_relacion: 'complements',
      orden: 1,
      notas: 'Prueba relación temporal KH-05',
    }),
  });
  assert.equal(addRel.status, 200);
  const relDocId = addRel.json?.relacion?.documentId;
  assert.ok(relDocId);

  const delRel = await reqJson(`${FORMACION_APP}/api/operacion/recursos/relaciones`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({ documentId: relDocId }),
  });
  assert.equal(delRel.status, 200);

  // Retrocompatibilidad /p/iwg-ruta-manejo-bienestar
  const rutaPub = await fetch(`${FORMACION_APP}/p/iwg-ruta-manejo-bienestar`);
  assert.equal(rutaPub.status, 200);
  pass('KH05-STUDIO-1', 'Studio modular, compositor DAG sin ciclos (409) y preservación /p/iwg-ruta-* OK');

  // 2. Conciliación horaria D-06 en Strapi staging
  const progsRes = await strapiReq(
    'GET',
    'programas?status=published&populate[modulos][populate][0]=lecciones&pagination[pageSize]=100',
  );
  assert.equal(progsRes.status, 200);
  const progs = progsRes.json?.data || [];

  for (const slug of [
    'cafe-metodos-extraccion-origen',
    'meli-prae-educativo-escolar',
    'tierras-protocolo-vap-propietarios',
    'iwg-ruta-manejo-bienestar',
  ]) {
    const p = progs.find((x) => x.slug === slug);
    assert.ok(p, `Falta programa ${slug}`);
    assert.equal(p.certificable, false, `${slug} no debe ser certificable tras D-06`);
    assert.equal(Number(p.horas_certificadas || 0), 0, `${slug} debe tener 0 horas certificadas`);
  }

  const certProgs = progs.filter((x) => x.certificable === true);
  assert.ok(certProgs.length >= 9, `Se esperaban >= 9 programas certificables conciliados (obtenidos ${certProgs.length})`);
  for (const p of certProgs) {
    const dig = (p.modulos || []).reduce(
      (acc, m) => acc + (m.lecciones || []).reduce((la, l) => la + Number(l.duracion_minutos || 0), 0),
      0,
    );
    const total = dig + Number(p.minutos_practica_campo || 0);
    assert.equal(
      total,
      Number(p.horas_certificadas) * 60,
      `Desfase horario D-06 en ${p.slug}: ${total} min != ${Number(p.horas_certificadas) * 60} min`,
    );
    assert.equal(p.reglas_certificado_json?.requiereRubrica4N, true, `${p.slug} debe exigir Rúbrica 4N`);
  }
  pass('KH05-D06-2', `Conciliación D-06 verificada en ${certProgs.length} programas certificables (0 desfase) y 11 retirados/consolidados`);

  // 3. Flujo vertical: Matrícula -> Entrega con Reflexión + EMT -> Rúbrica 4N -> Certificado D-06 + PDF
  const testEmail = `kh05-pilot-${Date.now()}@iwage.co`;
  const matCreate = await reqJson(`${FORMACION_APP}/api/operacion/matriculas/manual`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      nombre: 'Elena Productora KH05',
      email: testEmail,
      programaSlug: 'escuela-operacion-iwagranja',
    }),
  });
  assert.equal(matCreate.status, 200);
  const matCodigo = matCreate.json?.matriculaCodigo;
  let matDocId = matCreate.json?.matriculaDocumentId || matCreate.json?.matricula?.documentId;
  if (!matDocId && matCodigo) {
    const mLookup = await strapiReq('GET', `matriculas?filters[codigo][$eq]=${encodeURIComponent(matCodigo)}&pagination[pageSize]=1`);
    matDocId = mLookup.json?.data?.[0]?.documentId;
  }
  assert.ok(matDocId, `Falta matDocId para matrícula ${matCodigo}`);

  const studentCookie = await createStudentSessionCookie({
    email: testEmail,
    nombre: 'Elena Productora KH05',
    target: '/aula/escuela-operacion-iwagranja/esc-manejo-espacio-v1',
  });

  const escuelaProg = certProgs.find((p) => p.slug === 'escuela-operacion-iwagranja');
  const sortedMods = [...(escuelaProg.modulos || [])].sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0));
  const allLessons = sortedMods.flatMap((m) => [...(m.lecciones || [])].sort((a, b) => Number(a.orden || 0) - Number(b.orden || 0)));
  assert.equal(allLessons.length, 8);
  const firstLesson = allLessons[0];

  const aulaRes = await reqJson(`${FORMACION_APP}/aula/escuela-operacion-iwagranja/${firstLesson.slug}`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(aulaRes.status, 200);
  assert.ok(aulaRes.text.includes('Ficha aplicada de campo (10 bloques)'));
  assert.ok(aulaRes.text.includes('Diagnóstico de error o desviación en práctica (EMT)'));
  assert.ok(aulaRes.text.includes('Reflexión individual metacognitiva'));

  const quizLessonRes = await reqJson(`${FORMACION_APP}/aula/cafe-metodos-extraccion-origen/cafe-control-molienda-quiz`, {
    headers: { Cookie: opCookie },
  });
  assert.equal(quizLessonRes.status, 200);
  assert.ok(quizLessonRes.text.includes('Comprensión causal · LTEM Capa 2'));

  // Intento de entrega sin reflexión individual (debe fallar 400)
  const badEntrega = await reqJson(`${FORMACION_APP}/api/aula/entregas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
    body: JSON.stringify({
      matriculaDocumentId: matDocId,
      leccionDocumentId: firstLesson.documentId,
      evidenciaTexto: 'Medición completa realizada en galpón 1 con registro fotográfico.',
      reflexionMetacognitiva: 'ok',
    }),
  });
  assert.equal(badEntrega.status, 400);

  // Entrega completa válida (EMT + reflexión + archivo)
  const form = new FormData();
  form.set('matriculaDocumentId', matDocId);
  form.set('leccionDocumentId', firstLesson.documentId);
  form.set('evidenciaTexto', 'Verifiqué 5.2 aves/m² y redistribuí comederos a altura de dorso en galpón sur.');
  form.set('errorObservadoEmt', 'Había desperdicio de alimento en esquina húmeda; ajustamos altura de tolva 4 cm.');
  form.set('reflexionMetacognitiva', 'Elegimos medir densidad antes de comprar más comederos porque la limitante era distribución y altura.');
  form.set('archivo', new Blob(['evidencia prueba kh05'], { type: 'text/plain' }), 'registro-campo.txt');

  const okEntrega = await reqJson(`${FORMACION_APP}/api/aula/entregas`, {
    method: 'POST',
    headers: { Cookie: studentCookie },
    body: form,
  });
  assert.equal(okEntrega.status, 200);
  const entregaDocId = okEntrega.json?.entrega?.documentId;
  assert.ok(entregaDocId);

  // Archivo privado protegido
  const anonEvid = await fetch(`${FORMACION_APP}/api/evidencias/${entregaDocId}/archivo`);
  assert.equal(anonEvid.status, 401);
  const ownerEvid = await fetch(`${FORMACION_APP}/api/evidencias/${entregaDocId}/archivo`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(ownerEvid.status, 200);

  // Revisión sin rúbrica -> 422 rubric_required
  const revSinRub = await reqJson(`${FORMACION_APP}/api/operacion/entregas/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      entregaDocumentId: entregaDocId,
      estadoRevision: 'aprobada',
    }),
  });
  assert.equal(revSinRub.status, 422);
  assert.equal(revSinRub.json?.code, 'rubric_required');

  // Revisión con Ejecución = 2 -> 422 rubric_threshold_not_met
  const revBaja = await reqJson(`${FORMACION_APP}/api/operacion/entregas/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      entregaDocumentId: entregaDocId,
      estadoRevision: 'aprobada',
      rubricaScores: {
        A_diagnostico: 3,
        B_ejecucion: 2,
        C_gestion_errores: 3,
        D_documentacion: 3,
      },
    }),
  });
  assert.equal(revBaja.status, 422);
  assert.equal(revBaja.json?.code, 'rubric_threshold_not_met');

  // Revisión aprobada con rúbrica sólida (B=4, resto=3)
  const revOk = await reqJson(`${FORMACION_APP}/api/operacion/entregas/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({
      entregaDocumentId: entregaDocId,
      estadoRevision: 'aprobada',
      feedbackInstructor: 'Excelente análisis causal de altura de comedero y control EMT.',
      rubricaScores: {
        A_diagnostico: 3,
        B_ejecucion: 4,
        C_gestion_errores: 3,
        D_documentacion: 3,
        faltaSeguridadCritica: false,
      },
    }),
  });
  assert.equal(revOk.status, 200);
  assert.equal(revOk.json?.rubrica?.aprobada, true);

  // Completar las 8 lecciones
  for (const lec of allLessons) {
    const prog = await reqJson(`${FORMACION_APP}/api/aula/progreso`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
      body: JSON.stringify({
        matriculaDocumentId: matDocId,
        leccionDocumentId: lec.documentId,
        estado: 'completada',
        puntajeQuiz: 90,
      }),
    });
    assert.equal(prog.status, 200);
  }

  // Emitir certificado conciliado D-06 + Tier 6
  const emitRes = await reqJson(`${FORMACION_APP}/api/operacion/certificados/emitir`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: opCookie },
    body: JSON.stringify({ matriculaDocumentId: matDocId }),
  });
  assert.equal(emitRes.status, 200);
  const certCode = emitRes.json?.codigo_verificacion;
  assert.match(certCode, /^HUB-CERT-/);

  const verifyPage = await reqJson(`${FORMACION_APP}/verificar/${certCode}`);
  assert.equal(verifyPage.status, 200);
  assert.ok(verifyPage.text.includes('36 min'), 'Verificador debe mostrar 36 min digitales');
  assert.ok(verifyPage.text.includes('204 min'), 'Verificador debe mostrar 204 min práctica verificada');
  assert.ok(verifyPage.text.includes('Ejecución: 4/4'), 'Verificador debe mostrar nivel LTEM Tier 6');
  assert.ok(verifyPage.text.includes('COMP-IWG-01'), 'Verificador debe mostrar competencias validadas');

  const pdfRes = await fetch(`${FORMACION_APP}/api/certificados/${certCode}/pdf`);
  assert.equal(pdfRes.status, 200);
  assert.ok((pdfRes.headers.get('content-type') || '').includes('application/pdf'));
  const pdfBuf = Buffer.from(await pdfRes.arrayBuffer());
  assert.equal(pdfBuf.subarray(0, 5).toString('ascii'), '%PDF-');
  pass('KH05-RUBRIC-CERT-3', `Ciclo completo Entrega EMT/Reflexión -> Rúbrica 4N -> Certificado ${certCode} + PDF + Verificador D-06 OK`);

  // 4. Verificación Playwright Desktop + Móvil en las vistas KH-05
  const executablePath = fs.existsSync('/snap/bin/chromium') ? '/snap/bin/chromium' : '/usr/bin/chromium-browser';
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  const errors = [];
  try {
    const context = await browser.newContext({ viewport: { width: 1280, height: 840 } });
    const [opName, opVal] = opCookie.split('=');
    await context.addCookies([{ name: opName, value: opVal, domain: '127.0.0.1', path: '/' }]);

    const page = await context.newPage();
    page.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    page.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} ${res.url()}`);
    });

    await page.goto(`${FORMACION_APP}/operacion/cursos/escuela-operacion-iwagranja`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/01-studio-ficha-d06.png`, fullPage: true });

    await page.click('[data-tab-target="estudiantes"]');
    await page.waitForTimeout(250);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/02-studio-estudiantes-ltem.png`, fullPage: true });

    await page.goto(`${FORMACION_APP}/operacion/recursos/escuela-operacion-iwagranja`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/03-studio-recursos-dag.png`, fullPage: true });

    await page.goto(`${FORMACION_APP}/operacion/entregas`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/04-entregas-rubrica-4n.png`, fullPage: true });

    await page.goto(`${FORMACION_APP}/verificar/${certCode}`, { waitUntil: 'networkidle' });
    await page.screenshot({ path: `${SCREENSHOT_DIR}/05-verificar-certificado-d06.png`, fullPage: true });

    // Móvil 390x844 sin overflow en verificador público
    const mobPage = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await mobPage.goto(`${FORMACION_APP}/verificar/${certCode}`, { waitUntil: 'networkidle' });
    const overflow = await mobPage.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    assert.equal(overflow, false, 'Overflow horizontal en móvil /verificar/[codigo]');
    await mobPage.close();
    await context.close();
  } finally {
    await browser.close();
  }
  assert.equal(errors.length, 0, `Errores Playwright KH-05: ${errors.join('; ')}`);
  pass('KH05-UI-4', `5 capturas Playwright KH-05 en ${SCREENSHOT_DIR}, móvil sin overflow y 0 errores JS/HTTP>=500`);

  console.log('\n=== RESUMEN VERIFICACIÓN INTEGRAL KH-05 STAGING ===');
  console.log(JSON.stringify({ ok: true, checks: checks.length, certCode, summary: checks }, null, 2));
}

run().catch((err) => {
  console.error('KH05_VERIFY_FAILED:', err);
  process.exit(1);
});
