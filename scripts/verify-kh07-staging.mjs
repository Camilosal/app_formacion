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
const SCREENSHOT_DIR =
  process.env.KH07_SCREENSHOT_DIR ||
  '/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh07-ui';
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

function buildSamplePdfBuffer(titleText) {
  const safe = String(titleText || 'KH-07').replace(/[()\\]/g, ' ');
  const body = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] /Contents 4 0 R >> endobj\n4 0 obj << /Length ${safe.length + 34} >> stream\nBT /F1 12 Tf 20 80 Td (${safe}) Tj ET\nendstream\nendobj\nxref\n0 5\n0000000000 65535 f \n0000000010 00000 n \n0000000060 00000 n \n0000000117 00000 n \n0000000202 00000 n \ntrailer << /Size 5 /Root 1 0 R >>\nstartxref\n320\n%%EOF\n`;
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
      nonce: `kh07-${crypto.randomUUID()}`,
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

const ALL_PEDAGOGICAL_CRITERIA = {
  proposito_conductual: true,
  clasificacion_necesidad: true,
  techo_carga_cognitiva: true,
  cero_neuromitos: true,
  anticipacion_errores_emt: true,
  accesibilidad_movil_claro: true,
  seguridad_tecnica: true,
  verificacion_minima: true,
};

async function run() {
  const checks = [];
  const pass = (id, detail) => {
    checks.push({ id, status: 'PASS', detail });
    console.log(`[PASS] ${id}: ${detail}`);
  };

  const adminCookie = await loginOperator(
    formacionEnv.STAGING_ADMIN_USER || 'stg_admin',
    process.env.STAGING_ADMIN_PASS || 'StgAdmin#2026!',
  );
  const autorCookie = await loginOperator('autor_granja', 'AutorGranja#2026!');
  const revTecCookie = await loginOperator('rev_tec_granja', 'RevTecGranja#2026!');
  const revEdCookie = await loginOperator('rev_ed_granja', 'RevEdGranja#2026!');
  const auditorCookie = await loginOperator('auditor_granja', 'AuditorGranja#2026!');
  const revEspaciosCookie = await loginOperator('rev_espacios', 'RevEspacios#2026!');

  const ts = Date.now().toString(36);
  const slug = `kh07-guia-riego-${ts}`;
  const slugPublicExp = `kh07-prototipo-exp-${ts}`;

  // 1. RBAC por marca y rol editorial (creación en borrador + bloqueo atajos + aislamiento entre marcas + solo lectura auditor)
  const createDraft = await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      slug,
      titulo: `Protocolo de Biofiltro y Riego (${ts})`,
      subtitulo: 'Guía práctica en finca',
      resumen: 'Construcción de biofiltro familiar sin atajos editoriales.',
      descripcion: 'Instrucciones paso a paso con lista de verificación de seguridad y diagnóstico EMT.',
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'abierta_cc_by_nc_sa',
      madurez_tecnica: 'experimental',
      estado_editorial: 'borrador',
      estado_produccion: 'en_produccion',
      marcaSlug: 'iwage_granja',
      momentos_necesidad: ['aplicar', 'resolver'],
      contextos_uso: ['campo'],
      modalidad_ayuda_inmediata: 'ficha_visual',
    }),
  });
  assert.equal(createDraft.status, 200, `autor_granja crea borrador: ${createDraft.text}`);

  const autorShortcutDirect = await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      slug,
      titulo: `Protocolo de Biofiltro y Riego (${ts})`,
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'abierta_cc_by_nc_sa',
      madurez_tecnica: 'experimental',
      estado_editorial: 'publicado',
      marcaSlug: 'iwage_granja',
    }),
  });
  assert.equal(autorShortcutDirect.status, 409, 'autor no debe publicar por /api/operacion/recursos');

  const crossBrandRead = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza?recursoSlug=${slug}`, {
    headers: { Cookie: revEspaciosCookie },
  });
  assert.equal(crossBrandRead.status, 403, 'rev_espacios no debe ver recursos de iwage_granja');

  const auditorRead = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza?recursoSlug=${slug}`, {
    headers: { Cookie: auditorCookie },
  });
  assert.equal(auditorRead.status, 200, 'auditor_granja sí consulta gobernanza de su marca');

  const auditorWrite = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: auditorCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'revision_tecnica',
    }),
  });
  assert.equal(auditorWrite.status, 403, 'auditor_lectura no puede ejecutar transiciones');

  pass('KH07-RBAC-ROLES-1', 'Roles granulares por marca aislados (autor crea borrador, bloquea atajo 409, marca cruzada 403, auditor lectura 200 / escritura 403)');

  // 2. Flujo borrador -> revision_tecnica -> devolución -> revision_editorial -> Compuerta Pedagógica (8 criterios) -> publicado
  // Mientras es borrador, público no puede verlo ni en /api/public/recursos ni en /p/[slug]
  const publicBeforeRes = await reqJson(`${FORMACION_APP}/api/public/recursos?q=${encodeURIComponent(ts)}`);
  assert.equal(publicBeforeRes.status, 200);
  assert.equal((publicBeforeRes.json?.items || []).some((i) => i.slug === slug), false, 'Borrador oculto en catálogo público');
  const publicDetailBefore = await fetch(`${FORMACION_APP}/p/${slug}`, { redirect: 'manual' });
  assert.equal(publicDetailBefore.status, 302, 'Borrador no accesible públicamente en /p/[slug]');

  // Subir versión + PDF real antes de enviar a revisión (como autor)
  const verCreate = await reqJson(`${FORMACION_APP}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      recursoSlug: slug,
      semver: '1.0.0',
      estado: 'publicada',
      es_vigente: true,
      titulo_version: 'Versión inicial v1.0.0',
    }),
  });
  assert.equal(verCreate.status, 200);

  const pdfBuf = buildSamplePdfBuffer(`Biofiltro KH-07 ${ts}`);
  const uploadForm = new FormData();
  uploadForm.set('archivo', new File([pdfBuf], `biofiltro-${ts}.pdf`, { type: 'application/pdf' }));
  uploadForm.set('recursoSlug', slug);
  uploadForm.set('semver', '1.0.0');
  uploadForm.set('titulo', 'Protocolo PDF Biofiltro KH-07');
  uploadForm.set('rol_entregable', 'obligatorio');
  uploadForm.set('visibilidad', 'solo_grant');
  const assetKey = `kh07-biofiltro-${ts}`;
  uploadForm.set('asset_key', assetKey);
  const uploadRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/activos/upload`, {
    method: 'POST',
    headers: { Cookie: autorCookie },
    body: uploadForm,
  });
  assert.equal(uploadRes.status, 200);

  const offerRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: slug,
      codigo: `OF-KH07-${ts.toUpperCase()}`,
      titulo: 'Acceso gratuito biofiltro KH-07',
      es_gratuita: true,
      precio_cop: 0,
      disponibilidad_comercial: 'pausada',
      version_scope: 'minor_updates',
    }),
  });
  assert.equal(offerRes.status, 200);

  // Atajo ilegal borrador -> publicado vía /gobernanza debe dar 409
  const skipViaGov = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revEdCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'publicado',
      criteriosPedagogicos: ALL_PEDAGOGICAL_CRITERIA,
    }),
  });
  assert.equal(skipViaGov.status, 409);

  // Autor envía a revisión técnica
  const sendTech = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'revision_tecnica',
      observaciones: 'Primer borrador con PDF SHA-256 adjunto para revisión técnica.',
    }),
  });
  assert.equal(sendTech.status, 200);

  // Revisor técnico devuelve sin observaciones -> 400; con observaciones -> 200
  const retNoNotes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revTecCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'borrador',
      observaciones: '',
    }),
  });
  assert.equal(retNoNotes.status, 400);

  const retOk = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revTecCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'borrador',
      observaciones: 'Agregar aclaración de EPP y tiempo mínimo de retención hidráulica.',
    }),
  });
  assert.equal(retOk.status, 200);

  // Autor completa ficha 22 campos y reenvía a revisión técnica
  const saveF22 = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      action: 'save_checklist',
      recursoSlug: slug,
      observaciones: 'Ficha de producción 22 campos actualizada con límites y fuente.',
      fichaProduccion22: {
        autor_responsable: 'Equipo Granja Iwagé',
        fuente_original: 'Bitácora Biofiltro #04',
        proyecto_experimento_ref: 'EXP-AGUA-2026',
        dependencias: 'Ninguna',
        entregables_complementarios: 'Checklist móvil',
        bloqueadores: 'Ninguno',
      },
    }),
  });
  assert.equal(saveF22.status, 200);

  const resendTech = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'revision_tecnica',
      observaciones: 'Observaciones técnicas atendidas.',
    }),
  });
  assert.equal(resendTech.status, 200);

  // Revisor técnico aprueba -> revision_editorial
  const approveTech = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revTecCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'revision_editorial',
      criteriosTecnicos: 'Protocolo hidráulico verificado en parcela demostrativa.',
      observaciones: 'Pasa revisión técnica sin pendientes.',
    }),
  });
  assert.equal(approveTech.status, 200);

  // Revisor técnico NO puede publicar -> 403
  const techCantPub = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revTecCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'publicado',
      criteriosPedagogicos: ALL_PEDAGOGICAL_CRITERIA,
    }),
  });
  assert.equal(techCantPub.status, 403);

  // Revisor editorial falla compuerta si falta 1 criterio -> 409
  const gateIncomplete = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revEdCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'publicado',
      criteriosPedagogicos: { ...ALL_PEDAGOGICAL_CRITERIA, techo_carga_cognitiva: false },
    }),
  });
  assert.equal(gateIncomplete.status, 409);
  assert.equal(gateIncomplete.json?.code, 'pedagogical_gate_failed');

  // Revisor editorial aprueba compuerta con texto VAK prohibido -> 409
  const gateVak = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revEdCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'publicado',
      criteriosPedagogicos: ALL_PEDAGOGICAL_CRITERIA,
      observaciones: 'Aprobado para estilo de aprendizaje visual/kinestésico VARK.',
    }),
  });
  assert.equal(gateVak.status, 409);

  // Publicación legítima tras 8/8 criterios limpios
  const pubOk = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revEdCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'publicado',
      criteriosPedagogicos: ALL_PEDAGOGICAL_CRITERIA,
      observaciones: 'Compuerta Pedagógica KH-PED-016 aprobada (8/8). Recurso publicado.',
    }),
  });
  assert.equal(pubOk.status, 200);
  assert.equal(pubOk.json?.recurso?.estado_editorial, 'publicado');

  // Habilitar oferta ahora que ya está publicado y verificado
  const offerAvail = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      recursoSlug: slug,
      codigo: `OF-KH07-${ts.toUpperCase()}`,
      titulo: 'Acceso gratuito biofiltro KH-07',
      es_gratuita: true,
      precio_cop: 0,
      disponibilidad_comercial: 'disponible',
      version_scope: 'minor_updates',
    }),
  });
  assert.equal(offerAvail.status, 200);

  const publicAfterRes = await reqJson(`${FORMACION_APP}/api/public/recursos?q=${encodeURIComponent(ts)}`);
  assert.equal((publicAfterRes.json?.items || []).some((i) => i.slug === slug), true, 'Publicado visible en catálogo público');

  pass('KH07-WORKFLOW-PEDAGOGICAL-GATE-2', 'Flujo completo borrador -> rev_tecnica -> devolución -> rev_editorial -> Compuerta 8/8 anti-VAK -> publicado verificado');

  // 3. Madurez independiente + preservación de AccessGrant tras archivado + Bitácora completa
  // Autor no puede cambiar madurez -> 403
  const matAutorForbidden = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: autorCookie },
    body: JSON.stringify({
      action: 'update_maturity',
      recursoSlug: slug,
      madurez_tecnica: 'validado',
      observaciones: 'Intento sin rol técnico',
    }),
  });
  assert.equal(matAutorForbidden.status, 403);

  // Recurso experimental publicado permanece visible con badge Experimental antes de escalar madurez
  const pExpRes = await fetch(`${FORMACION_APP}/p/${slug}`);
  const pExpHtml = await pExpRes.text();
  assert.equal(pExpRes.status, 200);
  assert.ok(pExpHtml.includes('Experimental'), 'Badge madurez Experimental visible pese a estar publicado');

  // Revisor técnico certifica madurez 'validado' sin cambiar estado_editorial
  const matOk = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revTecCookie },
    body: JSON.stringify({
      action: 'update_maturity',
      recursoSlug: slug,
      madurez_tecnica: 'validado',
      observaciones: 'Ensayo replicado en 3 ciclos húmedos sin colmatación.',
    }),
  });
  assert.equal(matOk.status, 200);
  assert.equal(matOk.json?.editorialStateUnchanged, 'publicado');
  assert.equal(matOk.json?.recurso?.madurez_tecnica, 'validado');

  // Estudiante adquiere recurso gratis y verifica descarga privada
  const studentEmail = `kh07.student.${ts}@iwage.test`;
  const studentCookie = await createStudentSessionCookie({
    email: studentEmail,
    nombre: `Estudiante KH07 ${ts}`,
  });
  const acqRes = await reqJson(`${FORMACION_APP}/api/recursos/adquirir-gratis`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: studentCookie },
    body: JSON.stringify({
      recursoSlug: slug,
      offerCode: `OF-KH07-${ts.toUpperCase()}`,
    }),
  });
  assert.equal(acqRes.status, 200);

  // Revisor editorial archiva el recurso -> desaparece de descubrimiento público pero estudiante conserva descarga/acceso!
  const archiveRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revEdCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug: slug,
      toState: 'archivado',
      observaciones: 'Retirado de nuevas altas tras cierre de ciclo demostrativo; usuarios previos conservan acceso.',
    }),
  });
  assert.equal(archiveRes.status, 200);

  const catalogArchived = await reqJson(`${FORMACION_APP}/api/public/recursos?q=${encodeURIComponent(ts)}`);
  assert.equal((catalogArchived.json?.items || []).some((i) => i.slug === slug), false, 'Archivado no aparece en catálogo público');
  const dlAfterArchive = await fetch(`${FORMACION_APP}/api/assets/${encodeURIComponent(assetKey)}/download`, {
    headers: { Cookie: studentCookie },
  });
  assert.equal(dlAfterArchive.status, 200, 'AccessGrant previo sigue permitiendo descarga tras archivo editorial');

  // Verificar bitácora completa persistida en registros_editoriales
  const auditRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza?recursoSlug=${slug}`, {
    headers: { Cookie: auditorCookie },
  });
  assert.equal(auditRes.status, 200);
  const actionsLogged = new Set((auditRes.json?.historial || []).map((h) => h.accion));
  for (const expectedAction of ['creacion_recurso', 'transicion_editorial', 'devolucion', 'aprobacion_tecnica', 'publicacion', 'cambio_madurez', 'archivo']) {
    assert.ok(actionsLogged.has(expectedAction), `Falta acción auditada en registros_editoriales: ${expectedAction}`);
  }

  // Crear un recurso público experimental limpio para captura visual pública
  await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      slug: slugPublicExp,
      titulo: `Atrapanieblas Experimental Bosque (${ts})`,
      resumen: 'Prototipo publicado transparentando madurez técnica experimental independiente.',
      tipo_recurso: 'protocolo',
      modalidad_entrega: 'descargable',
      licencia_tipo: 'abierta_cc_by_nc_sa',
      madurez_tecnica: 'experimental',
      estado_editorial: 'publicado',
      estado_produccion: 'publicado',
      marcaSlug: 'iwage_granja',
    }),
  });

  pass('KH07-INDEPENDENCE-ARCHIVE-AUDIT-3', `Madurez independiente, archivo preservando AccessGrant 200 y ${auditRes.json?.historial?.length || 0} eventos en registros_editoriales`);

  // 4. UI Chromium Headless + Screenshots KH-07
  const executablePath = fs.existsSync('/snap/bin/chromium') ? '/snap/bin/chromium' : '/usr/bin/chromium-browser';
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server'],
  });
  const errors = [];

  try {
    const contextEd = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const [edName, edVal] = revEdCookie.split('=');
    await contextEd.addCookies([{ name: edName, value: edVal, domain: '127.0.0.1', path: '/' }]);

    const pageGov = await contextEd.newPage();
    pageGov.on('pageerror', (err) => errors.push(`pageerror: ${err.message}`));
    pageGov.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(`console.error: ${msg.text()}`);
    });
    pageGov.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} en ${res.url()}`);
    });

    await pageGov.goto(`${FORMACION_APP}/operacion/gobernanza`, { waitUntil: 'networkidle' });
    await pageGov.waitForSelector('[data-testid="operator-governance-scope"]');
    const govText = await pageGov.innerText('body');
    assert.ok(govText.includes('rev_ed_granja'), 'Tablero muestra operador rev_ed_granja');
    assert.ok(govText.includes(slug), 'Tablero muestra recurso de iwage_granja');
    await pageGov.screenshot({ path: `${SCREENSHOT_DIR}/01-tablero-gobernanza-kh07.png`, fullPage: false });

    await pageGov.goto(`${FORMACION_APP}/operacion/recursos/${slug}#gobernanza-kh07`, { waitUntil: 'networkidle' });
    await pageGov.waitForSelector('#gobernanza-kh07');
    await pageGov.locator('#gobernanza-kh07').scrollIntoViewIfNeeded();
    await pageGov.waitForSelector('[data-testid="resource-audit-history"]');
    await pageGov.screenshot({ path: `${SCREENSHOT_DIR}/02-studio-compuerta-pedagogica.png`, fullPage: false });
    await contextEd.close();

    // Vista pública de madurez experimental independiente
    const contextPub = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const pagePub = await contextPub.newPage();
    pagePub.on('pageerror', (err) => errors.push(`pageerror pub: ${err.message}`));
    pagePub.on('response', (res) => {
      if (res.status() >= 500) errors.push(`HTTP ${res.status()} pub en ${res.url()}`);
    });
    await pagePub.goto(`${FORMACION_APP}/p/${slugPublicExp}`, { waitUntil: 'networkidle' });
    await pagePub.waitForSelector('[data-testid="madurez-badge"]');
    const badgeText = await pagePub.locator('[data-testid="madurez-badge"]').innerText();
    assert.ok(badgeText.includes('Experimental'), `Badge público madurez debe decir Experimental: ${badgeText}`);
    await pagePub.screenshot({ path: `${SCREENSHOT_DIR}/03-ficha-publica-madurez-experimental.png`, fullPage: false });
    await contextPub.close();

    // Vista de auditor solo lectura
    const contextAud = await browser.newContext({ viewport: { width: 1440, height: 960 } });
    const [audName, audVal] = auditorCookie.split('=');
    await contextAud.addCookies([{ name: audName, value: audVal, domain: '127.0.0.1', path: '/' }]);
    const pageAud = await contextAud.newPage();
    await pageAud.goto(`${FORMACION_APP}/operacion/gobernanza`, { waitUntil: 'networkidle' });
    const quickButtonsCount = await pageAud.locator('.gov-quick-tr-btn').count();
    assert.equal(quickButtonsCount, 0, 'Auditor de solo lectura no debe ver botones de transición mutantes');
    await pageAud.screenshot({ path: `${SCREENSHOT_DIR}/04-tablero-auditor-solo-lectura.png`, fullPage: false });
    await contextAud.close();
  } finally {
    await browser.close();
  }

  assert.equal(errors.length, 0, `Errores detectados en UI: ${errors.join(' | ')}`);
  pass('KH07-UI-PLAYWRIGHT-4', `4 capturas UI reales sin errores JS ni HTTP >= 500 en ${SCREENSHOT_DIR}`);

  console.log('\nRESUMEN VERIFY KH-07 STAGING:');
  console.log(JSON.stringify({ ok: true, passed: checks.length, checks, slug, slugPublicExp }, null, 2));
}

run().catch((err) => {
  console.error('VERIFY_KH07_FAILED:', err);
  process.exit(1);
});
