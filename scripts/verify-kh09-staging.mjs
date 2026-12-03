import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { PEDAGOGICAL_GATE_CRITERIA } from '../src/lib/kh-governance-core.mjs';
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
const STRAPI_URL = (process.env.STAGING_STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const STRAPI_TOKEN = formacionEnv.STAGING_STRAPI_TOKEN || '';
const SCREENSHOT_DIR =
  process.env.KH09_SCREENSHOT_DIR ||
  '/home/ubuntu/.gemini/antigravity/brain/704ef452-dfef-4727-8b71-e18a6910a6d1/screenshots-kh09-ui';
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

function parseSetCookies(headers) {
  if (typeof headers.getSetCookie === 'function') {
    return headers.getSetCookie();
  }
  const combined = headers.get('set-cookie') || '';
  return combined ? [combined] : [];
}

async function ssoLogin({ email, nombre, rol = null, aliadoId = null, redirectTo = '/mi-aprendizaje' }) {
  const { payload, sig } = signSsoPayload({
    secret: formacionEnv.STAGING_RESERVAS_SSO_SECRET,
    payload: {
      email,
      nombre,
      nonce: `kh09-${crypto.randomUUID()}`,
      source: 'reservas',
      ...(rol ? { rol } : {}),
      ...(aliadoId ? { aliadoId } : {}),
      redirectTo,
      exp: Math.floor(Date.now() / 1000) + 300,
    },
  });
  const res = await fetch(
    `${FORMACION_APP}/auth/sso?source=reservas&payload=${encodeURIComponent(payload)}&sig=${encodeURIComponent(sig)}`,
    { redirect: 'manual' },
  );
  assert.equal(res.status, 302, `SSO falló con ${res.status}`);
  const cookies = parseSetCookies(res.headers).join('; ');
  const portalMatch = cookies.match(/formacion_staging_session=[^;]+/);
  const opMatch = cookies.match(/formacion_staging_op_session=[^;]+/);
  assert.ok(portalMatch, 'Cookie portal requerida en SSO');
  return {
    location: res.headers.get('location') || '',
    portalCookie: portalMatch[0],
    opCookie: opMatch ? opMatch[0] : null,
  };
}

async function buildSamplePdfBuffer(title) {
  const txt = `%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] >> endobj\ntrailer << /Root 1 0 R >>\n%% ${title}\n%%EOF\n`;
  return Buffer.from(txt, 'utf8');
}

async function run() {
  const checks = [];
  const pass = (id, detail) => {
    checks.push({ id, ok: true, detail });
    console.log(`[PASS] ${id}: ${detail}`);
  };

  assert.ok(STRAPI_TOKEN, 'Falta STAGING_STRAPI_TOKEN');
  const superCookie = await loginOperator(
    formacionEnv.STAGING_ADMIN_USER || 'stg_admin',
    process.env.STAGING_ADMIN_PASS || 'StgAdmin#2026!',
  );

  // Guardrails anónimos 401
  for (const [method, endpoint] of [
    ['GET', '/api/operacion/aliados'],
    ['GET', '/api/operacion/licencias'],
    ['POST', '/api/operacion/qdrant/indexar'],
    ['POST', '/api/operacion/asistente-cohorte'],
    ['GET', '/api/mi-aprendizaje/licencias'],
    ['GET', '/api/mi-aprendizaje/telemetria'],
    ['POST', '/api/aula/asistente'],
  ]) {
    const r = await reqJson(`${FORMACION_APP}${endpoint}`, { method });
    assert.equal(r.status, 401, `Se esperaba 401 anónimo en ${method} ${endpoint}, llegó ${r.status}`);
  }
  pass('KH09-AUTH-0', 'Guardrails 401 anónimos OK en endpoints aliados, licencias, Qdrant RAG y telemetría');

  const ts = Date.now().toString(36);
  const marcaSlug = `red-agro-${ts}`;
  const aliadoId = `al-res-${ts}`;
  const recursoSlug = `taller-biochar-${ts}`;
  const coordEmail = `coord-kh09-${ts}@iwage.co`;
  const studentAEmail = `aprendiz-a-${ts}@iwage.co`;
  const studentBEmail = `aprendiz-b-${ts}@iwage.co`;
  const studentCEmail = `aprendiz-c-${ts}@iwage.co`;
  const allyEmail = `aliado-${ts}@semillas.co`;

  // 1. KH-09.1: Marca Aliada + Productor + SSO + Confianza Progresiva + Oferta con Override
  const createMarca = await reqJson(`${FORMACION_APP}/api/operacion/aliados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      action: 'upsert_marca_aliado',
      nombre: `Red Agroecología ${ts}`,
      slug: marcaSlug,
      tipo_marca: 'aliado',
      reservas_aliado_id: aliadoId,
      estado_curaduria: 'activo',
      nivel_confianza: 'curado',
      descripcion: 'Colectivo regional de biocarbón y restauración de suelos.',
    }),
  });
  assert.ok([200, 201].includes(createMarca.status), createMarca.text);
  const marcaDocId = createMarca.json?.marca?.documentId;
  assert.ok(marcaDocId, 'documentId de marca aliada requerido');

  const createProd = await reqJson(`${FORMACION_APP}/api/operacion/aliados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      action: 'upsert_productor',
      marcaSlug,
      nombre_publico: `Maestra Clara Semillas (${ts})`,
      tipo_productor: 'maestro_campo',
      especialidad: 'Biocarbón agrícola y compostaje térmico',
      territorio: 'Boyacá, Colombia',
      bio_corta: 'Investigadora comunitaria en enmiendas orgánicas con 12 años en campo.',
      reservas_aliado_id: aliadoId,
    }),
  });
  assert.ok([200, 201].includes(createProd.status), createProd.text);
  const prodDocId = createProd.json?.productor?.documentId;
  const prodSlug = createProd.json?.productor?.slug;
  assert.ok(prodDocId && prodSlug);

  // Recurso de conocimiento de la marca aliada (creado por API operativa en borrador)
  const createRec = await reqJson(`${FORMACION_APP}/api/operacion/recursos`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      slug: recursoSlug,
      titulo: `Biocarbón Vivo en Finca (${ts})`,
      subtitulo: 'Pirólisis artesanal segura e inoculación microbiológica',
      resumen: 'Guía aplicada para producir biocarbón sin humo excesivo e inocularlo con abonos fermentados en finca.',
      descripcion: 'Incluye control de temperatura a 450C, relación 25:1 con compost y prueba de germinación en bandejas.',
      tipo_recurso: 'taller',
      modalidad_entrega: 'hibrido',
      licencia_tipo: 'uso_personal_no_redistribuible',
      madurez_tecnica: 'validado',
      estado_editorial: 'borrador',
      estado_produccion: 'en_produccion',
      marcaSlug,
      momentos_necesidad: ['aplicar', 'resolver'],
      contextos_uso: ['campo'],
      modalidad_ayuda_inmediata: 'ficha_visual',
    }),
  });
  assert.equal(createRec.status, 200, `Error creando recurso KH-09: ${createRec.text}`);
  const recursoDocId = createRec.json?.recurso?.documentId;
  assert.ok(recursoDocId, createRec.text);

  // Asociamos productor público al recurso vía API operativa
  const linkProd = await reqJson(`${FORMACION_APP}/api/operacion/aliados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      action: 'link_recurso_productores',
      recursoSlug,
      productorSlugs: [prodSlug],
    }),
  });
  assert.equal(linkProd.status, 200, linkProd.text);

  // SSO como aliado en nivel curado
  const allySsoCurado = await ssoLogin({
    email: allyEmail,
    nombre: 'Clara Aliada',
    rol: 'aliado',
    aliadoId,
    redirectTo: '/operacion/recursos',
  });
  assert.equal(allySsoCurado.location, '/operacion/recursos');
  assert.ok(allySsoCurado.opCookie, 'Aliado SSO debe emitir cookie operativa');

  // Versión 1.0.0 + PDF SHA-256 usando sesión del aliado en alcance de su marca
  const verCreate = await reqJson(`${FORMACION_APP}/api/operacion/recursos/versiones`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoCurado.opCookie },
    body: JSON.stringify({
      recursoSlug,
      semver: '1.0.0',
      estado: 'publicada',
      es_vigente: true,
      titulo_version: 'Versión inicial v1.0.0',
    }),
  });
  assert.equal(verCreate.status, 200, verCreate.text);

  const pdfBuf = await buildSamplePdfBuffer(`Biocarbon KH-09 ${ts}`);
  const uploadForm = new FormData();
  uploadForm.set('archivo', new File([pdfBuf], `biocarbon-${ts}.pdf`, { type: 'application/pdf' }));
  uploadForm.set('recursoSlug', recursoSlug);
  uploadForm.set('semver', '1.0.0');
  uploadForm.set('titulo', 'Protocolo PDF Biocarbón');
  uploadForm.set('rol_entregable', 'obligatorio');
  uploadForm.set('visibilidad', 'solo_grant');
  uploadForm.set('asset_key', `kh09-biocarbon-${ts}`);
  const uploadRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/activos/upload`, {
    method: 'POST',
    headers: { Cookie: allySsoCurado.opCookie },
    body: uploadForm,
  });
  assert.equal(uploadRes.status, 200, uploadRes.text);

  // En nivel curado, aliado NO puede publicar directo de borrador -> publicado
  const criteriaTrue = Object.fromEntries(PEDAGOGICAL_GATE_CRITERIA.map((c) => [c.key, true]));
  const blockedDirectPub = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoCurado.opCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug,
      toState: 'publicado',
      criteriosPedagogicos: criteriaTrue,
      observaciones: 'Intento salto en nivel curado',
    }),
  });
  assert.ok([403, 409].includes(blockedDirectPub.status), blockedDirectPub.text);

  // Superadmin promueve marca aliada a verificado_autonomo
  const promoteRes = await reqJson(`${FORMACION_APP}/api/operacion/aliados`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      action: 'set_confianza',
      slug: marcaSlug,
      nivel_confianza: 'verificado_autonomo',
      estado_curaduria: 'activo',
      observaciones: 'Aliado validado tras auditoría inicial KH-09.',
    }),
  });
  assert.equal(promoteRes.status, 200, promoteRes.text);
  assert.equal(promoteRes.json?.marca?.nivel_confianza, 'verificado_autonomo');

  // Aliado vuelve a entrar vía SSO y recibe director_marca (publicación directa pasando compuerta)
  const allySsoAuto = await ssoLogin({
    email: allyEmail,
    nombre: 'Clara Aliada',
    rol: 'aliado',
    aliadoId,
    redirectTo: '/operacion/recursos',
  });
  assert.ok(allySsoAuto.opCookie);

  // Oferta comercial con reservas_aliado_id + comision_override_pct = 12%
  const offerRes = await reqJson(`${FORMACION_APP}/api/operacion/recursos/ofertas`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({
      recursoSlug,
      codigo: `OF-KH09-${ts}`.toUpperCase(),
      titulo: 'Taller Biocarbón Tarifa Aliada',
      es_gratuita: false,
      precio_cop: 95000,
      disponibilidad_comercial: 'pausada',
      version_scope: 'all_versions',
      reservas_aliado_id: aliadoId,
      comision_override_pct: 12,
    }),
  });
  assert.equal(offerRes.status, 200, offerRes.text);
  assert.equal(offerRes.json?.oferta?.reservas_aliado_id, aliadoId);
  assert.equal(Number(offerRes.json?.oferta?.comision_override_pct), 12);

  // Completar Ficha 22 campos + guardar criterio técnico
  const saveF22 = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({
      action: 'save_checklist',
      recursoSlug,
      observaciones: 'Ficha 22 completa para publicación autónoma verificada.',
      aprobacionTecnicaEstado: 'aprobada',
      criteriosTecnicos: 'Curva pirólisis 450C e inoculación verificadas.',
      fichaProduccion22: {
        autor_responsable: `Maestra Clara (${ts})`,
        audiencia: 'Productores y talleristas agroecológicos',
        fuente_original: 'Bitácora de campo 2026',
        proyecto_experimento_ref: `EXP-KH09-${ts}`,
        entregables_complementarios: 'Medición comparativa de humedad de suelo',
        dependencias: 'Leña seca y compost maduro',
        bloqueadores: 'Ninguno',
      },
    }),
  });
  assert.equal(saveF22.status, 200, saveF22.text);

  // Publicación directa borrador -> publicado en modo verificado_autonomo
  const directPub = await reqJson(`${FORMACION_APP}/api/operacion/recursos/gobernanza`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({
      action: 'transition_editorial',
      recursoSlug,
      toState: 'publicado',
      criteriosPedagogicos: criteriaTrue,
      observaciones: 'Publicación autónoma verificada con 8 criterios LTEM y cero neuromitos.',
    }),
  });
  assert.equal(directPub.status, 200, directPub.text);

  // Verificar páginas públicas de marca y recurso
  const marcaHtml = await reqJson(`${FORMACION_APP}/marca/${marcaSlug}`);
  assert.equal(marcaHtml.status, 200);
  assert.ok(marcaHtml.text.includes(`Red Agroecología ${ts}`));
  assert.ok(marcaHtml.text.includes(`Maestra Clara Semillas (${ts})`));

  pass('KH09-1-ALIADOS-SSO', `Marca ${marcaSlug}, productor, confianza progresiva curado -> verificado_autonomo, SSO y oferta override 12% OK`);

  // 2. KH-09.1b: Licencias Institucionales Híbridas (código + email + cuota 2 + coordinador sin evidencia privada)
  const createLic = await reqJson(`${FORMACION_APP}/api/operacion/licencias`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({
      action: 'create_licencia',
      organizacion_nombre: `Instituto Semillas ${ts}`,
      tipo_entidad: 'educativa',
      cupo_maximo: 2,
      recursoSlugs: [recursoSlug],
      coordinadores: [coordEmail],
    }),
  });
  assert.equal(createLic.status, 201, createLic.text);
  const licCodigo = createLic.json?.licencia?.codigo;
  const plainCode = createLic.json?.codigo_redencion_unico;
  assert.ok(licCodigo && plainCode);

  const ssoA = await ssoLogin({ email: studentAEmail, nombre: 'Aprendiz A' });
  const ssoB = await ssoLogin({ email: studentBEmail, nombre: 'Aprendiz B' });
  const ssoC = await ssoLogin({ email: studentCEmail, nombre: 'Aprendiz C' });
  const ssoCoord = await ssoLogin({ email: coordEmail, nombre: 'Coordinador Inst' });

  // A redime código (cupo 1/2)
  const redeemA = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/licencias`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({ action: 'redeem', codigo: plainCode }),
  });
  assert.equal(redeemA.status, 200, redeemA.text);
  assert.equal(redeemA.json?.cuposUsados, 1);

  // Coordinador asigna directamente a B (cupo 2/2)
  const assignB = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/licencias`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoCoord.portalCookie },
    body: JSON.stringify({
      action: 'assign_seat',
      licenciaCodigo: licCodigo,
      email: studentBEmail,
      nombre: 'Aprendiz B',
    }),
  });
  assert.equal(assignB.status, 200, assignB.text);
  assert.equal(assignB.json?.cuposUsados, 2);

  // C intenta redimir -> 409 quota exceeded
  const overflowC = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/licencias`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoC.portalCookie },
    body: JSON.stringify({ action: 'redeem', codigo: plainCode }),
  });
  assert.equal(overflowC.status, 409, overflowC.text);
  assert.equal(overflowC.json?.code, 'institutional_quota_exceeded');

  // Coordinador consulta resumen institucional agregado
  const coordDash = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/licencias`, {
    headers: { Cookie: ssoCoord.portalCookie },
  });
  assert.equal(coordDash.status, 200);
  const foundLic = coordDash.json?.coordinadas?.find((l) => l.codigo === licCodigo);
  assert.ok(foundLic && foundLic.cuposUsados === 2 && foundLic.cupoMaximo === 2);

  pass('KH09-1-LICENCIAS-INST', `Convenio ${licCodigo} (cupo 2): redención código + asignación email + bloqueo cupo 409 + resumen coordinador OK`);

  // 3. KH-09.2: Comunidad Curada + Peer Mentor + White Hat + Revocación consentimiento
  const postNoConsent = await reqJson(`${FORMACION_APP}/api/comunidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({
      action: 'create',
      recursoSlug,
      tipo: 'aporte',
      contenido_md: 'Sin consentimiento debería fallar en backend.',
      consentimiento_publico: false,
    }),
  });
  assert.equal(postNoConsent.status, 400);
  assert.equal(postNoConsent.json?.code, 'consent_required');

  const postA = await reqJson(`${FORMACION_APP}/api/comunidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({
      action: 'create',
      recursoSlug,
      tipo: 'aporte',
      autor_alias_publico: `Laura Agro ${ts}`,
      contenido_md: `Registramos temperatura estable de 460C por 45 min en pirólisis limpia (${ts}).`,
      consentimiento_publico: true,
      convocatoriaColaboradores: true,
    }),
  });
  assert.equal(postA.status, 201, postA.text);
  const compCodigo = postA.json?.contribucion?.codigo;
  assert.ok(compCodigo);

  // Antes de moderación no es público
  const pubBefore = await reqJson(`${FORMACION_APP}/api/comunidad?recursoSlug=${encodeURIComponent(recursoSlug)}`);
  assert.equal(pubBefore.json?.items?.some((x) => x.codigo === compCodigo), false);

  // Moderación por aliado (en alcance de su marca!) -> publicada + rol peer_mentor
  const modRes = await reqJson(`${FORMACION_APP}/api/operacion/comunidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({
      codigo: compCodigo,
      estado_moderacion: 'publicada',
      rol_participante: 'peer_mentor',
    }),
  });
  assert.equal(modRes.status, 200, modRes.text);

  const pubAfter = await reqJson(`${FORMACION_APP}/api/comunidad?recursoSlug=${encodeURIComponent(recursoSlug)}`);
  const pubItem = pubAfter.json?.items?.find((x) => x.codigo === compCodigo);
  assert.ok(pubItem && pubItem.rol_participante === 'peer_mentor');
  assert.equal('actor_subject_key' in pubItem, false);

  // Auto-voto bloqueado (409), voto par válido + idempotente
  const selfRec = await reqJson(`${FORMACION_APP}/api/comunidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({ action: 'recognize', codigo: compCodigo }),
  });
  assert.equal(selfRec.status, 409);

  const peerRec = await reqJson(`${FORMACION_APP}/api/comunidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoB.portalCookie },
    body: JSON.stringify({ action: 'recognize', codigo: compCodigo }),
  });
  assert.equal(peerRec.status, 200);
  assert.equal(peerRec.json?.reconocimientos_white_hat, 1);

  // Revocar consentimiento desaparece de público
  const revRes = await reqJson(`${FORMACION_APP}/api/comunidad`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({ action: 'revoke_consent', codigo: compCodigo }),
  });
  assert.equal(revRes.status, 200);

  const pubRevoked = await reqJson(`${FORMACION_APP}/api/comunidad?recursoSlug=${encodeURIComponent(recursoSlug)}`);
  assert.equal(pubRevoked.json?.items?.some((x) => x.codigo === compCodigo), false);

  pass('KH09-2-COMUNIDAD', `Aporte ${compCodigo} moderado a peer_mentor, White Hat anti-autovoto, cero PII y revocación inmediata OK`);

  // 4. KH-09.3: OB3 + Qdrant Live RAG Pre-Filtrado + Asistente No Resolutivo + Telemetría HA
  // 4a. Indexar recurso en Qdrant con operador aliado y bloquear indexación ajena (403)
  const crossIdx = await reqJson(`${FORMACION_APP}/api/operacion/qdrant/indexar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({ recursoSlug: 'escuela-operacion-iwagranja' }),
  });
  assert.equal(crossIdx.status, 403, `Aliado no debe indexar recurso ajeno: ${crossIdx.text}`);

  const idxAlly = await reqJson(`${FORMACION_APP}/api/operacion/qdrant/indexar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({ recursoSlug }),
  });
  assert.equal(idxAlly.status, 200, idxAlly.text);
  assert.ok(idxAlly.json?.totalUpserted >= 1);

  // Indexamos también recurso del Hub (superadmin) para probar cero fugas cross-grant
  await reqJson(`${FORMACION_APP}/api/operacion/qdrant/indexar`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: superCookie },
    body: JSON.stringify({ recursoSlug: 'escuela-operacion-iwagranja' }),
  });

  // Aprendiz C (SIN grant) intenta consultar asistente sobre recursoSlug -> 403 antes de Qdrant
  const ragBlockedC = await reqJson(`${FORMACION_APP}/api/aula/asistente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoC.portalCookie },
    body: JSON.stringify({
      query: '¿A qué temperatura se realiza la pirólisis?',
      mode: 'tutor_socratico',
      recursoSlug,
    }),
  });
  assert.equal(ragBlockedC.status, 403, ragBlockedC.text);

  // Aprendiz A (CON grant solo sobre recursoSlug) NO puede pedir escuela-operacion-iwagranja -> 403
  const ragBlockedCrossA = await reqJson(`${FORMACION_APP}/api/aula/asistente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({
      query: 'Protocolos de granja IwaGranja',
      mode: 'tutor_socratico',
      recursoSlug: 'escuela-operacion-iwagranja',
    }),
  });
  assert.equal(ragBlockedCrossA.status, 403, ragBlockedCrossA.text);

  // Aprendiz A SÍ consulta sobre su recurso autorizado en modo resistencia_calibrada -> 200 + filtro Qdrant estricto
  const ragOkA = await reqJson(`${FORMACION_APP}/api/aula/asistente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({
      query: '¿Cómo sé si el biocarbón quedó bien inoculado con compost 25:1?',
      mode: 'resistencia_calibrada',
      recursoSlug,
      leccionTitulo: 'Inoculación biológica',
    }),
  });
  assert.equal(ragOkA.status, 200, ragOkA.text);
  assert.equal(ragOkA.json?.qdrantAvailable, true, `Qdrant debe responder live en staging: ${ragOkA.text}`);
  assert.equal(ragOkA.json?.assistant?.nonResolutive, true);
  assert.equal(ragOkA.json?.assistant?.autoGradingDisabled, true);
  assert.ok(Array.isArray(ragOkA.json?.assistant?.citations) && ragOkA.json.assistant.citations.length >= 1);
  assert.ok(ragOkA.json.assistant.citations.every((c) => c.recursoSlug === recursoSlug));

  // Aprendiz NO puede usar modo copiloto_aumentacion -> 403
  const copStudentBlocked = await reqJson(`${FORMACION_APP}/api/aula/asistente`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: ssoA.portalCookie },
    body: JSON.stringify({
      query: 'Dame diagnósticos de toda la cohorte',
      mode: 'copiloto_aumentacion',
      recursoSlug,
    }),
  });
  assert.equal(copStudentBlocked.status, 403);

  // Operador aliado consulta Copiloto de Aumentación -> 200
  const copOp = await reqJson(`${FORMACION_APP}/api/operacion/asistente-cohorte`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: allySsoAuto.opCookie },
    body: JSON.stringify({ query: 'Temperatura de pirólisis e inoculación', recursoSlug }),
  });
  assert.equal(copOp.status, 200, copOp.text);
  assert.equal(copOp.json?.autoGradingDisabled, true);

  // Telemetría HA degradación silenciosa read-only
  const haTel = await reqJson(`${FORMACION_APP}/api/mi-aprendizaje/telemetria`, {
    headers: { Cookie: ssoA.portalCookie },
  });
  assert.equal(haTel.status, 200);
  assert.equal(haTel.json?.readOnly, true);

  // 4b. Open Badges 3.0 endpoint + verificar UI button (usando certificado sintético en staging)
  const ob3Code = `CRT-KH09-${ts}`.toUpperCase();
  const certRes = await strapiReq('POST', 'certificados', {
    data: {
      codigo_verificacion: ob3Code,
      nombre_titular_snapshot: `Aprendiz A (${ts})`,
      titulo_programa_snapshot: `Biocarbón Vivo en Finca (${ts})`,
      marca_snapshot: `Red Agroecología ${ts}`,
      horas_certificadas: 12,
      horas_digitales_minutos: 240,
      horas_practica_minutos: 480,
      nivel_rubrica_alcanzado: {
        scores: { A_diagnostico: 4, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 4 },
        promedio: 3.75,
      },
      competencias_validadas_json: [{ codigo: 'BIO-01', nombre: 'Inoculación biocarbón', nivelAlcanzadoLabel: 'Excelente' }],
      emitido_at: new Date().toISOString(),
      hash_integridad: crypto.createHash('sha256').update(ob3Code).digest('hex'),
    },
  });
  assert.equal(certRes.status, 201, JSON.stringify(certRes));

  const badgeRes = await reqJson(`${FORMACION_APP}/api/public/certificados/${ob3Code}/badge.json`);
  assert.equal(badgeRes.status, 200, badgeRes.text);
  assert.match(badgeRes.headers.get('content-type') || '', /application\/ld\+json/i);
  assert.deepEqual(badgeRes.json?.type, ['VerifiableCredential', 'OpenBadgeCredential']);

  const verifyPage = await reqJson(`${FORMACION_APP}/verificar/${ob3Code}`);
  assert.equal(verifyPage.status, 200);
  assert.ok(verifyPage.text.includes('Open Badges 3.0'));

  pass('KH09-3-OB3-RAG-HA', `Qdrant live pre-filtrado sin fugas, asistente 3 modos, OB3 JSON-LD (${ob3Code}) y HA graceful fallback OK`);

  // 5. Capturas UI reales con Playwright Chromium
  const executablePath = fs.existsSync('/snap/bin/chromium') ? '/snap/bin/chromium' : '/usr/bin/chromium-browser';
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-proxy-server'],
  });
  const uiErrors = [];

  try {
    const [opName, opVal] = superCookie.split('=');
    const ctxOp = await browser.newContext({ viewport: { width: 1440, height: 920 } });
    await ctxOp.addCookies([{ name: opName, value: opVal, domain: '127.0.0.1', path: '/' }]);
    const pageOp = await ctxOp.newPage();
    pageOp.on('pageerror', (e) => uiErrors.push(e.message));
    pageOp.on('console', (m) => {
      if (m.type() === 'error') uiErrors.push(m.text());
    });
    pageOp.on('response', (r) => {
      if (r.status() >= 500) uiErrors.push(`HTTP ${r.status()} en ${r.url()}`);
    });

    await pageOp.goto(`${FORMACION_APP}/operacion/aliados`, { waitUntil: 'networkidle' });
    await pageOp.screenshot({ path: `${SCREENSHOT_DIR}/01-operacion-aliados-licencias.png`, fullPage: false });

    await pageOp.goto(`${FORMACION_APP}/operacion/asistente`, { waitUntil: 'networkidle' });
    await pageOp.screenshot({ path: `${SCREENSHOT_DIR}/04-operacion-copiloto-qdrant.png`, fullPage: false });
    await ctxOp.close();

    const ctxPub = await browser.newContext({ viewport: { width: 1440, height: 920 } });
    const [pName, pVal] = ssoA.portalCookie.split('=');
    await ctxPub.addCookies([{ name: pName, value: pVal, domain: '127.0.0.1', path: '/' }]);
    const pagePub = await ctxPub.newPage();
    pagePub.on('pageerror', (e) => uiErrors.push(e.message));
    pagePub.on('response', (r) => {
      if (r.status() >= 500) uiErrors.push(`HTTP ${r.status()} en ${r.url()}`);
    });

    await pagePub.goto(`${FORMACION_APP}/marca/${marcaSlug}`, { waitUntil: 'networkidle' });
    await pagePub.screenshot({ path: `${SCREENSHOT_DIR}/02-marca-aliado-publica.png`, fullPage: false });

    await pagePub.goto(`${FORMACION_APP}/comunidad`, { waitUntil: 'networkidle' });
    await pagePub.screenshot({ path: `${SCREENSHOT_DIR}/03-comunidad-curada-publica.png`, fullPage: false });

    await pagePub.goto(`${FORMACION_APP}/mi-aprendizaje/licencias`, { waitUntil: 'networkidle' });
    await pagePub.screenshot({ path: `${SCREENSHOT_DIR}/05-mi-aprendizaje-licencias.png`, fullPage: false });
    await ctxPub.close();
  } finally {
    await browser.close();
  }

  assert.equal(uiErrors.length, 0, `Errores UI Playwright KH-09: ${uiErrors.join(' | ')}`);
  pass('KH09-UI-PLAYWRIGHT', `5 capturas UI reales sin errores en ${SCREENSHOT_DIR}`);

  console.log('\nRESUMEN VERIFY KH-09 STAGING:');
  console.log(JSON.stringify({ ok: true, passed: checks.length, checks, marcaSlug, recursoSlug, licCodigo, ob3Code }, null, 2));
}

run().catch((err) => {
  console.error('VERIFY_KH09_FAILED:', err);
  process.exit(1);
});
