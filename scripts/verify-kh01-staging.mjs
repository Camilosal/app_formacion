import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { signSsoPayload } from '../src/lib/hmac.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

function loadEnvFile(filePath) {
  const out = {};
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith("'") && val.endsWith("'")) || (val.startsWith('"') && val.endsWith('"'))) {
      val = val.slice(1, -1);
    }
    out[key] = val;
  }
  return out;
}

const envFile = process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env';
const stgEnv = loadEnvFile(envFile);
const APP_BASE = (process.env.STAGING_APP_URL || 'http://127.0.0.1:4338').replace(/\/+$/, '');
const STRAPI_BASE = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const SINK_BASE = (process.env.STAGING_SINK_URL || 'http://127.0.0.1:8029').replace(/\/+$/, '');
const STRAPI_TOKEN = stgEnv.STAGING_STRAPI_TOKEN || '';
const SSO_SECRET = stgEnv.STAGING_RESERVAS_SSO_SECRET || '';

assert.ok(STRAPI_TOKEN, 'STAGING_STRAPI_TOKEN requerido en /tmp/formacion-staging.env');
assert.ok(SSO_SECRET, 'STAGING_RESERVAS_SSO_SECRET requerido en /tmp/formacion-staging.env');

async function strapiReq(method, path, body) {
  const res = await fetch(`${STRAPI_BASE}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

function extractCookie(setCookieHeader, cookieName) {
  if (!setCookieHeader) return '';
  const match = setCookieHeader.match(new RegExp(`${cookieName}=([^;]+)`));
  return match ? `${cookieName}=${match[1]}` : '';
}

async function loginOperator(user, pass) {
  const res = await fetch(`${APP_BASE}/api/operacion/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user, pass }),
  });
  assert.equal(res.status, 200, `Login operador ${user} debe responder 200`);
  const cookie = extractCookie(res.headers.get('set-cookie'), 'formacion_staging_op_session');
  assert.ok(cookie, `Login operador ${user} debe emitir cookie formacion_staging_op_session`);
  return cookie;
}

async function loginStudentSso({ email, nombre, reservasClienteId }) {
  const { payload, sig } = signSsoPayload({
    secret: SSO_SECRET,
    payload: {
      email,
      nombre,
      nonce: `kh01-${crypto.randomUUID()}`,
      source: 'reservas',
      reservasClienteId,
      exp: Math.floor(Date.now() / 1000) + 120,
    },
  });
  const url = `${APP_BASE}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`;
  const res = await fetch(url, { redirect: 'manual' });
  assert.equal(res.status, 302, `SSO login para ${email} debe responder 302`);
  const cookie = extractCookie(res.headers.get('set-cookie'), 'formacion_staging_session');
  assert.ok(cookie, `SSO login para ${email} debe emitir cookie formacion_staging_session`);
  return cookie;
}

const results = [];
function record(id, description, detail) {
  results.push({ id, description, status: 'PASS', detail });
  console.log(`PASS [${id}] ${description}: ${detail}`);
}

async function seedSyntheticData() {
  const ts = Date.now();
  const findOrCreateMarca = async (slug, nombre) => {
    const existing = await strapiReq('GET', `marcas-origen?filters[slug][$eq]=${encodeURIComponent(slug)}`);
    if (existing.status === 200 && existing.json?.data?.[0]) return existing.json.data[0];
    execFileSync(
      'docker',
      [
        'exec',
        'formacion_staging_strapi',
        'node',
        '-e',
        `const { createStrapi } = require('@strapi/strapi'); (async () => { const s = await createStrapi({ distDir: './dist' }).load(); await s.documents('api::marca-origen.marca-origen').create({ data: { slug: ${JSON.stringify(slug)}, nombre: ${JSON.stringify(nombre)}, activa: true }, status: 'published' }); await s.destroy(); process.exit(0); })();`,
      ],
      { stdio: 'pipe' },
    );
    const after = await strapiReq('GET', `marcas-origen?filters[slug][$eq]=${encodeURIComponent(slug)}`);
    assert.equal(after.status, 200);
    assert.ok(after.json?.data?.[0]?.documentId, `Debe existir marca ${slug}`);
    return after.json.data[0];
  };

  const marcaGranja = await findOrCreateMarca('iwage_granja', 'Iwagé Granja');
  const marcaEspacios = await findOrCreateMarca('espacios_plus', 'Espacios Plus');

  const progSlug = `kh01-curso-piloto-${ts}`;
  const progCreate = await strapiReq('POST', 'programas?status=published', {
    data: {
      titulo: 'Curso Sintético KH-01 Seguridad',
      slug: progSlug,
      descripcion_corta: 'Programa sintético para verificación E2E KH-01 en staging.',
      marca: marcaGranja.documentId,
      modalidad: 'curso_asincrono',
      nivel: 'basico',
      nivel_acceso: 'L3_microleccion',
      requiere_pago: true,
      precio_cop: 25000,
      moneda: 'COP',
      certificable: false,
    },
  });
  assert.equal(progCreate.status, 201, `Crear programa sintético HTTP ${progCreate.status}: ${JSON.stringify(progCreate.json)}`);
  const programaDocId = progCreate.json.data.documentId;

  const modCreate = await strapiReq('POST', 'modulos?status=published', {
    data: {
      titulo: 'Módulo 1 Seguridad',
      orden: 1,
      programa: programaDocId,
    },
  });
  assert.equal(modCreate.status, 201, `Crear módulo sintético HTTP ${modCreate.status}: ${JSON.stringify(modCreate.json)}`);
  const moduloDocId = modCreate.json.data.documentId;

  const lecSlug = `kh01-leccion-segura-${ts}`;
  const lecCreate = await strapiReq('POST', 'lecciones?status=published', {
    data: {
      titulo: 'Lección 1 Recursos y Evidencias',
      slug: lecSlug,
      orden: 1,
      duracion_minutos: 15,
      es_preview_gratis: false,
      modulo: moduloDocId,
      bloques: [],
    },
  });
  assert.equal(lecCreate.status, 201, `Crear lección sintética HTTP ${lecCreate.status}: ${JSON.stringify(lecCreate.json)}`);
  const leccionDocId = lecCreate.json.data.documentId;

  const emailA = `est-a-${ts}@staging.iwage.local`;
  const emailB = `est-b-${ts}@staging.iwage.local`;
  const actRes = await strapiReq('POST', 'matriculas/activar-desde-evento', {
    eventId: `kh01_seed_${ts}`,
    eventType: 'enrollment.paid',
    origen: 'admin',
    origenActivacion: 'beca_admin',
    programaDocumentId: programaDocId,
    cliente: { email: emailA, nombre: 'Estudiante A Sintético' },
  });
  assert.equal(actRes.status, 200, `Activar matrícula sintética HTTP ${actRes.status}`);
  assert.equal(actRes.json.ok, true);

  const matsRes = await strapiReq(
    'GET',
    `matriculas?filters[codigo][$eq]=${encodeURIComponent(actRes.json.matriculaCodigo)}&populate=estudiante`,
  );
  assert.equal(matsRes.status, 200);
  const matricula = matsRes.json?.data?.[0];
  assert.ok(matricula?.documentId, 'Debe existir matrícula sintética');

  return {
    marcaGranja,
    marcaEspacios,
    programaDocId,
    progSlug,
    leccionDocId,
    lecSlug,
    emailA,
    emailB,
    matriculaDocId: matricula.documentId,
    estudianteDocIdA: matricula.estudiante.documentId,
  };
}

async function run() {
  // 1. KH-01.4: Health, noindex, SMTP sink, webhook sink, uploads count before
  const healthRes = await fetch(`${APP_BASE}/api/health`);
  assert.equal(healthRes.status, 200);
  const healthJson = await healthRes.json();
  assert.equal(healthJson.ok, true);
  assert.equal(healthJson.strapi, true);
  assert.equal(healthJson.redis, true);
  assert.match(healthRes.headers.get('x-robots-tag') || '', /noindex/i);
  record('KH-01.4-health', 'Healthcheck staging + X-Robots-Tag noindex', '200 OK, strapi=true, redis=true');

  // Clear sink before magic-request
  await fetch(`${SINK_BASE}/smtp/messages`, { method: 'DELETE' });
  const magicEmail = `smtp-check-${Date.now()}@staging.iwage.local`;
  const magicRes = await fetch(`${APP_BASE}/api/auth/magic-request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: magicEmail, redirectTo: '/mi-aprendizaje' }),
  });
  assert.equal(magicRes.status, 200);
  const smtpList = await (await fetch(`${SINK_BASE}/smtp/messages`)).json();
  assert.ok(smtpList.count >= 1, 'SMTP sink debe capturar correo de magic-request sin salida externa');
  record('KH-01.4-smtp', 'Captura SMTP aislada sin envío externo', `capturados=${smtpList.count}`);

  // Seed synthetic entities
  const seed = await seedSyntheticData();
  const adminCookie = await loginOperator('stg_admin', 'StgAdmin#2026!');
  const revGranjaCookie = await loginOperator('rev_granja', 'RevGranja#2026!');
  const revEspaciosCookie = await loginOperator('rev_espacios', 'RevEspacios#2026!');
  const opNoRevCookie = await loginOperator('op_sin_evidencias', 'OpNoRev#2026!');

  const studentACookie = await loginStudentSso({
    email: seed.emailA,
    nombre: 'Estudiante A Sintético',
    reservasClienteId: `cli_a_${Date.now()}`,
  });
  const studentBCookie = await loginStudentSso({
    email: seed.emailB,
    nombre: 'Estudiante B Sintético',
    reservasClienteId: `cli_b_${Date.now()}`,
  });

  // 2. KH-01.1 & KH-01.2: Subir recurso privado -> 0 archivos en public/uploads -> ACL descarga 401/403/200 + traversal 403
  const uploadsBefore = execFileSync(
    'docker',
    ['exec', 'formacion_staging_strapi', 'sh', '-c', 'ls -A /app/public/uploads | wc -l'],
    { encoding: 'utf8' },
  ).trim();

  const pdfBytes = Buffer.from('%PDF-1.4\n%KH01 Sintetico Privado\n1 0 obj <<>> endobj\n%%EOF\n', 'utf8');
  const pdfSha = crypto.createHash('sha256').update(pdfBytes).digest('hex');
  const recursoForm = new FormData();
  recursoForm.append('archivo', new Blob([pdfBytes], { type: 'application/pdf' }), 'guia-kh01.pdf');
  recursoForm.append('recursoSlug', seed.progSlug);
  recursoForm.append('semver', '1.0.0');

  const uploadRes = await fetch(`${APP_BASE}/api/operacion/cursos/lecciones/subir-recurso`, {
    method: 'POST',
    headers: { Cookie: adminCookie },
    body: recursoForm,
  });
  assert.equal(uploadRes.status, 200, `subir-recurso debe responder 200`);
  const uploadJson = await uploadRes.json();
  assert.equal(uploadJson.ok, true);
  assert.match(uploadJson.ruta_privada || '', /^recursos\//);
  assert.equal(uploadJson.archivo?.sha256, pdfSha);

  const uploadsAfterRecurso = execFileSync(
    'docker',
    ['exec', 'formacion_staging_strapi', 'sh', '-c', 'ls -A /app/public/uploads | wc -l'],
    { encoding: 'utf8' },
  ).trim();
  assert.equal(uploadsAfterRecurso, uploadsBefore, 'KH-01.2 no debe escribir ningún archivo en /public/uploads');

  // Guardar bloque descargable con ruta_privada
  const saveBlkRes = await fetch(`${APP_BASE}/api/operacion/cursos/lecciones/bloques`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      leccionDocumentId: seed.leccionDocId,
      bloques: [
        {
          __component: 'leccion.recurso-descargable',
          titulo: 'Guía Privada KH-01',
          tipo_archivo: 'pdf',
          requiere_matricula: true,
          ruta_privada: uploadJson.ruta_privada,
        },
        {
          __component: 'leccion.recurso-descargable',
          titulo: 'Bloque Traversal',
          tipo_archivo: 'pdf',
          requiere_matricula: true,
          ruta_privada: '../etc/passwd',
        },
      ],
    }),
  });
  // Expect 400 because block #2 has traversal path! Let's assert bloques-builder rejects traversal too!
  assert.equal(saveBlkRes.status, 400, 'bloques-builder debe rechazar ruta_privada con ../');

  // Save valid block + test direct traversal via Strapi DB/API bypass protection
  const saveValidBlk = await fetch(`${APP_BASE}/api/operacion/cursos/lecciones/bloques`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
    body: JSON.stringify({
      leccionDocumentId: seed.leccionDocId,
      bloques: [
        {
          __component: 'leccion.recurso-descargable',
          titulo: 'Guía Privada KH-01',
          tipo_archivo: 'pdf',
          requiere_matricula: true,
          ruta_privada: uploadJson.ruta_privada,
        },
      ],
    }),
  });
  assert.equal(saveValidBlk.status, 200, 'Guardar bloque privado válido debe responder 200');

  // HTTP direct exposure checks
  for (const exposedPath of [
    `/${uploadJson.ruta_privada}`,
    `/private-files/${uploadJson.ruta_privada}`,
    `/app/private-files/${uploadJson.ruta_privada}`,
    `/uploads/privado/guia.pdf`,
  ]) {
    const expRes = await fetch(`${APP_BASE}${exposedPath}`);
    assert.ok(expRes.status === 403 || expRes.status === 404, `Ruta directa ${exposedPath} devolvió ${expRes.status}`);
  }

  // ACL checks on /api/descargas/[leccionId]/0
  const dlAnon = await fetch(`${APP_BASE}/api/descargas/${seed.leccionDocId}/0`);
  assert.equal(dlAnon.status, 401);
  const dlOther = await fetch(`${APP_BASE}/api/descargas/${seed.leccionDocId}/0`, {
    headers: { Cookie: studentBCookie },
  });
  assert.equal(dlOther.status, 403);
  const dlAuth = await fetch(`${APP_BASE}/api/descargas/${seed.leccionDocId}/0`, {
    headers: { Cookie: studentACookie },
  });
  assert.equal(dlAuth.status, 200);
  assert.equal(dlAuth.headers.get('cache-control'), 'private, no-store');
  assert.match(dlAuth.headers.get('x-content-type-options') || '', /\bnosniff\b/);
  const dlBuf = Buffer.from(await dlAuth.arrayBuffer());
  assert.equal(crypto.createHash('sha256').update(dlBuf).digest('hex'), pdfSha);

  // Test path traversal resilience if ruta_privada were injected into Strapi directly
  await strapiReq('PUT', `lecciones/${seed.leccionDocId}?status=published`, {
    data: {
      bloques: [
        {
          __component: 'leccion.recurso-descargable',
          titulo: 'Inyección Traversal',
          tipo_archivo: 'pdf',
          requiere_matricula: true,
          ruta_privada: '../../etc/passwd',
        },
      ],
    },
  });
  const dlTraversal = await fetch(`${APP_BASE}/api/descargas/${seed.leccionDocId}/0`, {
    headers: { Cookie: studentACookie },
  });
  assert.equal(dlTraversal.status, 403, 'Descarga con path traversal en Strapi debe devolver 403');
  record(
    'KH-01.1+KH-01.2',
    'Almacenamiento privado y cierre ACL /uploads',
    `ruta=${uploadJson.ruta_privada}, sha256=${pdfSha.slice(0, 12)}, anon=401, no_mat=403, ok=200, traversal=403`,
  );

  // 3. KH-01.3: Evidencias privadas estudiantiles + ACL granular AJ-10
  await fetch(`${SINK_BASE}/n8n/events`, { method: 'DELETE' });
  const evBytes = Buffer.from('EVIDENCIA_CAMPO_SINTETICA_KH01_V1', 'utf8');
  const evSha = crypto.createHash('sha256').update(evBytes).digest('hex');
  const entForm = new FormData();
  entForm.append('matriculaDocumentId', seed.matriculaDocId);
  entForm.append('leccionDocumentId', seed.leccionDocId);
  entForm.append('evidenciaTexto', 'Medición sintética de campo KH-01 para validar almacenamiento privado.');
  entForm.append('archivo', new Blob([evBytes], { type: 'text/plain' }), 'bitacora-campo.txt');

  const entRes = await fetch(`${APP_BASE}/api/aula/entregas`, {
    method: 'POST',
    headers: { Cookie: studentACookie },
    body: entForm,
  });
  assert.equal(entRes.status, 200, `POST /api/aula/entregas devolvió ${entRes.status}`);
  const entJson = await entRes.json();
  assert.equal(entJson.ok, true);
  assert.equal(entJson.entrega?.privacidad, 'privada_titular');
  assert.equal(entJson.entrega?.archivoUrl, `/api/evidencias/${entJson.entrega.documentId}/archivo`);

  const uploadsAfterEvidencia = execFileSync(
    'docker',
    ['exec', 'formacion_staging_strapi', 'sh', '-c', 'ls -A /app/public/uploads | wc -l'],
    { encoding: 'utf8' },
  ).trim();
  assert.equal(uploadsAfterEvidencia, uploadsBefore, 'KH-01.3 no debe escribir evidencias en /public/uploads');

  // Verificar que n8n webhook sink capturó evento entrega.enviada
  await new Promise((r) => setTimeout(r, 300));
  const n8nList = await (await fetch(`${SINK_BASE}/n8n/events`)).json();
  assert.ok(
    Array.isArray(n8nList.events) && n8nList.events.some((e) => e.eventType === 'entrega.enviada'),
    'Webhook n8n staging sink debe capturar entrega.enviada',
  );

  const evUrl = `${APP_BASE}/api/evidencias/${entJson.entrega.documentId}/archivo`;
  const evAnon = await fetch(evUrl);
  assert.equal(evAnon.status, 401);
  const evOther = await fetch(evUrl, { headers: { Cookie: studentBCookie } });
  assert.equal(evOther.status, 403);
  const evNoPerm = await fetch(evUrl, { headers: { Cookie: opNoRevCookie } });
  assert.equal(evNoPerm.status, 403);
  const evWrongBrand = await fetch(evUrl, { headers: { Cookie: revEspaciosCookie } });
  assert.equal(evWrongBrand.status, 403);

  const evOwner = await fetch(evUrl, { headers: { Cookie: studentACookie } });
  assert.equal(evOwner.status, 200);
  assert.equal(evOwner.headers.get('cache-control'), 'private, no-store');
  assert.equal(
    crypto.createHash('sha256').update(Buffer.from(await evOwner.arrayBuffer())).digest('hex'),
    evSha,
  );

  const evRevGranja = await fetch(evUrl, { headers: { Cookie: revGranjaCookie } });
  assert.equal(evRevGranja.status, 200);
  const evSuper = await fetch(evUrl, { headers: { Cookie: adminCookie } });
  assert.equal(evSuper.status, 200);

  // Revisar entrega: rev_espacios -> 403, op_sin_evidencias -> 403, rev_granja -> 200
  const revDeniedBrand = await fetch(`${APP_BASE}/api/operacion/entregas/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revEspaciosCookie },
    body: JSON.stringify({
      entregaDocumentId: entJson.entrega.documentId,
      estadoRevision: 'ajustes_solicitados',
      feedbackInstructor: 'Intento otra marca',
    }),
  });
  assert.equal(revDeniedBrand.status, 403);

  const revAllowed = await fetch(`${APP_BASE}/api/operacion/entregas/revisar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: revGranjaCookie },
    body: JSON.stringify({
      entregaDocumentId: entJson.entrega.documentId,
      estadoRevision: 'ajustes_solicitados',
      feedbackInstructor: 'Revisión válida desde revisor granja-iwage',
    }),
  });
  assert.equal(revAllowed.status, 200);

  record(
    'KH-01.3',
    'Evidencias privadas y ACL granular (titular/rol/marca)',
    'anon=401, otro_est=403, op_sin_rev=403, otra_marca=403, titular=200, rev_marca=200, super=200, revisar_cross_brand=403',
  );

  // 4. KH-01.5: Perímetro Nginx, footer sin /admin, nav público sin /operacion, /admin operativo
  const upRes = await fetch(`${APP_BASE}/users-permissions/roles`);
  assert.equal(upRes.status, 403);
  const ctbRes = await fetch(`${APP_BASE}/content-type-builder/content-types`);
  assert.equal(ctbRes.status, 403);
  const adminRes = await fetch(`${APP_BASE}/admin`);
  assert.equal(adminRes.status, 200);

  const publicHtml = await (await fetch(`${APP_BASE}/explorar`)).text();
  assert.ok(!publicHtml.includes('href="/admin"'), 'Footer público no debe incluir href="/admin"');
  assert.ok(!publicHtml.includes('href="/operacion"'), 'Nav público sin sesión operador no debe mostrar /operacion');
  assert.match(publicHtml, /<meta\s+name="robots"\s+content="noindex,\s*nofollow"\s*\/?>/i);

  const opHtml = await (await fetch(`${APP_BASE}/operacion`, { headers: { Cookie: adminCookie } })).text();
  assert.ok(opHtml.includes('href="/operacion"'), 'Sesión operador autenticada sí ve /operacion');
  const opFooter = opHtml.match(/<footer[\s\S]*?<\/footer>/i)?.[0] || '';
  assert.ok(opFooter.length > 0 && !opFooter.includes('href="/admin"'), 'Tampoco muestra /admin en footer público');

  record(
    'KH-01.5',
    'Perímetro Nginx, higiene UI (D-07) y meta noindex staging',
    '/users-permissions=403, /content-type-builder=403, /admin=200, footer_sin_admin=true, nav_oculta_operacion=true',
  );

  console.log(`\nALL_E2E_CHECKS_PASSED: ${results.length}/${results.length}`);
}

run().catch((err) => {
  console.error('E2E_FAILED:', err);
  process.exit(1);
});
