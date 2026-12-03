import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { computeOriginDedupKey } from '../src/lib/kh-domain-core.mjs';

function loadEnvFile(filePath) {
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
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
const STRAPI_TOKEN = stgEnv.STAGING_STRAPI_TOKEN || '';

assert.ok(STRAPI_TOKEN, 'STAGING_STRAPI_TOKEN requerido');

async function strapiReq(method, path, body) {
  const res = await fetch(`${STRAPI_BASE}/api/${path.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

function psqlQuery(sql) {
  return execFileSync(
    'docker',
    ['exec', 'formacion_staging_db', 'psql', '-U', 'formacion_stg_user', '-d', 'formacion_staging', '-tAc', sql],
    { encoding: 'utf8' },
  ).trim();
}

const passed = [];
function pass(id, detail) {
  passed.push({ id, detail });
  console.log(`PASS [${id}] ${detail}`);
}

async function run() {
  // 1. Verificar tablas, índices únicos y constraint CHECK en PostgreSQL
  const tables = psqlQuery(`
    SELECT count(*) FROM information_schema.tables
    WHERE table_schema = 'public'
      AND table_name IN (
        'recursos_conocimiento',
        'versiones_recurso',
        'activos_conocimiento',
        'ofertas_comerciales',
        'concesiones_acceso',
        'relaciones_recurso'
      );
  `);
  assert.equal(tables, '6', 'Deben existir exactamente las 6 tablas aditivas KH-02');

  const indexes = psqlQuery(`
    SELECT count(*) FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname IN (
        'uq_versiones_recurso_unica_vigente',
        'uq_versiones_recurso_semver',
        'uq_relaciones_recurso_triple',
        'uq_concesiones_acceso_dedup',
        'uq_estudiantes_subject_key'
      );
  `);
  assert.equal(indexes, '5', 'Deben existir los 5 índices únicos parciales/estrategicos en PostgreSQL');

  const checkCount = psqlQuery(`
    SELECT count(*) FROM pg_constraint WHERE conname = 'chk_relaciones_recurso_no_self';
  `);
  assert.equal(checkCount, '1', 'Debe existir chk_relaciones_recurso_no_self');
  pass('DB-SCHEMA-INDEXES', '6 tablas aditivas, 5 índices únicos PostgreSQL y CHECK no-self verificados');

  // 2. Verificar resultado del backfill 43/43 y regla 4.4 / 4.6
  const pubProgramasCount = psqlQuery(`SELECT count(*) FROM programas WHERE published_at IS NOT NULL;`);
  const pubRecursosCount = psqlQuery(`SELECT count(*) FROM recursos_conocimiento WHERE published_at IS NOT NULL;`);
  const ofertasCount = psqlQuery(`SELECT count(*) FROM ofertas_comerciales;`);
  const activeOrPresaleOffers = psqlQuery(
    `SELECT count(*) FROM ofertas_comerciales WHERE disponibilidad_comercial IN ('disponible', 'preventa');`,
  );
  const meliEstado = psqlQuery(
    `SELECT estado FROM ediciones_cohortes WHERE codigo = 'MELI-2026-11' AND published_at IS NOT NULL LIMIT 1;`,
  );
  const d01RelCount = psqlQuery(
    `SELECT count(*) FROM relaciones_recurso WHERE tipo_relacion = 'derived_from';`,
  );

  assert.equal(pubProgramasCount, '43', 'Debe conservar 43 programas publicados');
  assert.equal(pubRecursosCount, '43', 'Debe haber 43 recursos_conocimiento migrados');
  assert.equal(ofertasCount, '43', 'Debe haber 43 ofertas_comerciales');
  assert.equal(activeOrPresaleOffers, '0', 'Ninguna oferta debe quedar activa ni preventa automáticamente (4.6)');
  assert.equal(meliEstado, 'finalizada', 'Edición vencida MELI-2026-11 debe estar saneada a finalizada');
  assert.ok(Number(d01RelCount) >= 1, 'Debe existir relación derived_from de D-01');
  pass('BACKFILL-43-OF-43', `programas=${pubProgramasCount}, recursos=${pubRecursosCount}, ofertas=${ofertasCount}, activas=0, MELI=${meliEstado}`);

  // 3. Flujo completo administrable + invariantes en vivo vía API Strapi (4.8 + 4.1-4.4)
  const ts = Date.now();
  const marcasRes = await strapiReq('GET', 'marcas-origen?pagination[pageSize]=2');
  assert.equal(marcasRes.status, 200);
  const marcaDocId = marcasRes.json.data?.[0]?.documentId;
  assert.ok(marcaDocId);

  const progsRes = await strapiReq('GET', 'programas?status=published&pagination[pageSize]=5');
  const firstProgDocId = progsRes.json.data?.[0]?.documentId;
  const edRes = await strapiReq('GET', 'ediciones-cohortes?status=published&pagination[pageSize]=2');
  const firstEdDocId = edRes.json.data?.[0]?.documentId;

  // Rechazo VAK
  const vakRes = await strapiReq('POST', 'recursos-conocimiento', {
    data: {
      titulo: `Recurso VAK Inválido ${ts}`,
      slug: `kh02-vak-fail-${ts}`,
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      estilo_vak: 'visual',
    },
  });
  assert.ok(vakRes.status >= 400, 'Debe rechazar atributo VAK');

  // Crear recurso A y B con metadatos pedagógicos D-PED-02, programa y edición opcionales
  const recACreate = await strapiReq('POST', 'recursos-conocimiento?status=published', {
    data: {
      titulo: `Recurso Piloto Test A ${ts}`,
      slug: `kh02-test-a-${ts}`,
      tipo_recurso: 'guia',
      modalidad_entrega: 'descargable',
      nivel: 'basico',
      categoria_slug: 'agroecologia-meliponicultura',
      licencia_tipo: 'abierta_cc_by_nc_sa',
      madurez_tecnica: 'revisado',
      estado_editorial: 'publicado',
      estado_produccion: 'preparado',
      momentos_necesidad: ['aplicar', 'resolver'],
      contextos_uso: ['campo'],
      objetivos_aplicacion_json: [{ accionObservable: 'Registrar inspección en campo', barreraPrincipal: 'entorno' }],
      competencias_tags_json: [{ codigo: 'COMP-CAMPO-1', nombre: 'Trazabilidad operativa', nivelEsperado: 'basico' }],
      modalidad_ayuda_inmediata: 'ficha_visual',
      marca: marcaDocId,
    },
  });
  assert.equal(recACreate.status, 201, `Crear recurso A HTTP ${recACreate.status}: ${JSON.stringify(recACreate.json)}`);
  const recADocId = recACreate.json.data.documentId;

  const recBCreate = await strapiReq('POST', 'recursos-conocimiento?status=published', {
    data: {
      titulo: `Recurso Piloto Test B ${ts}`,
      slug: `kh02-test-b-${ts}`,
      tipo_recurso: 'protocolo',
      modalidad_entrega: 'descargable',
      estado_editorial: 'publicado',
      marca: marcaDocId,
    },
  });
  assert.equal(recBCreate.status, 201);
  const recBDocId = recBCreate.json.data.documentId;

  // Versiones: 1.0.0 vigente ok -> segunda vigente debe fallar -> 1.1.0 no vigente ok -> asset privado -> ruta traversal falla
  const v1Create = await strapiReq('POST', 'versiones-recurso', {
    data: {
      recurso: recADocId,
      semver: '1.0.0',
      titulo_version: 'Inicial',
      estado: 'publicada',
      es_vigente: true,
    },
  });
  assert.equal(v1Create.status, 201);
  const v1DocId = v1Create.json.data.documentId;

  const v2Conflict = await strapiReq('POST', 'versiones-recurso', {
    data: {
      recurso: recADocId,
      semver: '1.1.0',
      estado: 'publicada',
      es_vigente: true,
    },
  });
  assert.ok(v2Conflict.status >= 400, 'Debe rechazar segunda versión es_vigente=true en mismo recurso');

  const v2Draft = await strapiReq('POST', 'versiones-recurso', {
    data: {
      recurso: recADocId,
      semver: '1.1.0',
      estado: 'borrador',
      es_vigente: false,
    },
  });
  assert.equal(v2Draft.status, 201);
  const v2DocId = v2Draft.json.data.documentId;

  // Activo privado válido + rechazo traversal
  const badAsset = await strapiReq('POST', 'activos-conocimiento', {
    data: {
      asset_key: `kh02-bad-asset-${ts}`,
      version: v1DocId,
      titulo: 'Traversal',
      formato: 'pdf',
      storage_driver: 'private_fs',
      ruta_privada: '../../etc/passwd',
    },
  });
  assert.ok(badAsset.status >= 400, 'Debe rechazar ruta_privada con traversal');

  const goodAsset = await strapiReq('POST', 'activos-conocimiento', {
    data: {
      asset_key: `kh02-asset-${ts}`,
      version: v1DocId,
      titulo: 'Ficha PDF Test',
      formato: 'pdf',
      rol_entregable: 'obligatorio',
      visibilidad: 'solo_grant',
      storage_driver: 'private_fs',
      ruta_privada: `recursos/kh02-test-a-${ts}/1.0.0/ficha.pdf`,
      nombre_archivo: 'ficha.pdf',
      mime_type: 'application/pdf',
      tamano_bytes: '1024',
      sha256: 'a'.repeat(64),
    },
  });
  assert.equal(goodAsset.status, 201);
  const assetDocId = goodAsset.json.data.documentId;

  // Oferta preventa rechazada + oferta válida asociada a edición
  const badOffer = await strapiReq('POST', 'ofertas-comerciales', {
    data: {
      codigo: `OF-BAD-${ts}`,
      recurso: recADocId,
      titulo: 'Preventa Prohibida',
      disponibilidad_comercial: 'preventa',
      version_scope: 'minor_updates',
    },
  });
  assert.ok(badOffer.status >= 400, 'Debe rechazar disponibilidad_comercial=preventa en V1');

  const goodOffer = await strapiReq('POST', 'ofertas-comerciales', {
    data: {
      codigo: `OF-KH02-${ts}`,
      recurso: recADocId,
      ...(firstEdDocId ? { edicion: firstEdDocId } : {}),
      titulo: 'Oferta Test KH-02',
      es_gratuita: true,
      precio_cop: 0,
      disponibilidad_comercial: 'pausada',
      version_scope: 'minor_updates',
    },
  });
  assert.equal(goodOffer.status, 201);
  const offerDocId = goodOffer.json.data.documentId;

  // Relaciones: autorreferencia falla, A->B ok, duplicada A->B falla, ciclo B->A falla
  const selfRel = await strapiReq('POST', 'relaciones-recurso', {
    data: { origen: recADocId, destino: recADocId, tipo_relacion: 'requires' },
  });
  assert.ok(selfRel.status >= 400, 'Debe rechazar autorreferencia');

  const relAB = await strapiReq('POST', 'relaciones-recurso', {
    data: { origen: recADocId, destino: recBDocId, tipo_relacion: 'requires', orden: 1 },
  });
  assert.equal(relAB.status, 201);
  const relABDocId = relAB.json.data.documentId;

  const relDup = await strapiReq('POST', 'relaciones-recurso', {
    data: { origen: recADocId, destino: recBDocId, tipo_relacion: 'requires' },
  });
  assert.ok(relDup.status >= 400, 'Debe rechazar relación duplicada');

  const relCycle = await strapiReq('POST', 'relaciones-recurso', {
    data: { origen: recBDocId, destino: recADocId, tipo_relacion: 'requires' },
  });
  assert.ok(relCycle.status >= 400, 'Debe rechazar ciclo DAG en requires');

  // AccessGrant N:1 hacia matrícula + AccessGrant sin matrícula + deduplicación por origin_dedup_key
  const estRes = await strapiReq('POST', 'estudiantes', {
    data: {
      nombre: `Estudiante KH02 ${ts}`,
      email: `kh02-est-${ts}@staging.iwage.local`,
    },
  });
  assert.equal(estRes.status, 201);
  const estDocId = estRes.json.data.documentId;
  const subjectKey = estRes.json.data.subject_key;
  assert.match(subjectKey || '', /^SUB-[a-f0-9]+$/, 'subject_key debe autogenerarse en estudiante');

  const matRes = await strapiReq('POST', 'matriculas', {
    data: {
      codigo: `MAT-KH02-${ts}`,
      estudiante: estDocId,
      ...(firstProgDocId ? { programa: firstProgDocId } : {}),
      estado: 'activa',
      origen_activacion: 'beca_admin',
    },
  });
  assert.equal(matRes.status, 201);
  const matDocId = matRes.json.data.documentId;

  const dedup1 = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: `ORD-1-${ts}`,
    ofertaCodigo: `OF-KH02-${ts}`,
    subjectKey,
    recursoId: recADocId,
  });
  const dedup2 = computeOriginDedupKey({
    origenActivacion: 'suscripcion_iwagranja',
    referenciaExterna: `SUB-2-${ts}`,
    ofertaCodigo: `OF-KH02-${ts}`,
    subjectKey,
    recursoId: recADocId,
  });
  const dedup3 = computeOriginDedupKey({
    origenActivacion: 'gratis',
    referenciaExterna: `FREE-3-${ts}`,
    ofertaCodigo: `OF-KH02-${ts}`,
    subjectKey,
    recursoId: recBDocId,
  });

  const g1 = await strapiReq('POST', 'concesiones-acceso', {
    data: {
      codigo: `GR-KH02-1-${ts}`,
      subject_key: subjectKey,
      estudiante: estDocId,
      recurso: recADocId,
      oferta: offerDocId,
      version_inicial_ref: v1DocId,
      matricula: matDocId,
      estado: 'activo',
      origen_activacion: 'pago_reservas',
      referencia_externa: `ORD-1-${ts}`,
      origin_dedup_key: dedup1,
      oferta_codigo: `OF-KH02-${ts}`,
      version_inicial: '1.0.0',
      version_scope: 'minor_updates',
      otorgado_at: new Date().toISOString(),
    },
  });
  assert.equal(g1.status, 201);

  const g2 = await strapiReq('POST', 'concesiones-acceso', {
    data: {
      codigo: `GR-KH02-2-${ts}`,
      subject_key: subjectKey,
      estudiante: estDocId,
      recurso: recADocId,
      oferta: offerDocId,
      matricula: matDocId,
      estado: 'activo',
      origen_activacion: 'suscripcion_iwagranja',
      referencia_externa: `SUB-2-${ts}`,
      origin_dedup_key: dedup2,
      oferta_codigo: `OF-KH02-${ts}`,
      version_inicial: '1.0.0',
      version_scope: 'minor_updates',
      otorgado_at: new Date().toISOString(),
    },
  });
  assert.equal(g2.status, 201, 'Debe permitir segunda concesión independiente N:1 sobre la misma matrícula');

  const g3NoMat = await strapiReq('POST', 'concesiones-acceso', {
    data: {
      codigo: `GR-KH02-3-${ts}`,
      subject_key: subjectKey,
      estudiante: estDocId,
      recurso: recBDocId,
      estado: 'activo',
      origen_activacion: 'gratis',
      referencia_externa: `FREE-3-${ts}`,
      origin_dedup_key: dedup3,
      version_inicial: '1.0.0',
      version_scope: 'minor_updates',
      otorgado_at: new Date().toISOString(),
    },
  });
  assert.equal(g3NoMat.status, 201, 'Debe permitir AccessGrant sin matrícula (matricula=null)');

  const gDup = await strapiReq('POST', 'concesiones-acceso', {
    data: {
      codigo: `GR-KH02-DUP-${ts}`,
      subject_key: subjectKey,
      estudiante: estDocId,
      recurso: recADocId,
      estado: 'activo',
      origen_activacion: 'pago_reservas',
      origin_dedup_key: dedup1,
      version_inicial: '1.0.0',
      version_scope: 'minor_updates',
      otorgado_at: new Date().toISOString(),
    },
  });
  assert.ok(gDup.status >= 400, 'Debe rechazar origin_dedup_key duplicada');

  // Limpieza sintética de prueba
  for (const gId of [g1.json.data.documentId, g2.json.data.documentId, g3NoMat.json.data.documentId]) {
    await strapiReq('DELETE', `concesiones-acceso/${gId}`);
  }
  await strapiReq('DELETE', `relaciones-recurso/${relABDocId}`);
  await strapiReq('DELETE', `ofertas-comerciales/${offerDocId}`);
  await strapiReq('DELETE', `activos-conocimiento/${assetDocId}`);
  await strapiReq('DELETE', `versiones-recurso/${v2DocId}`);
  await strapiReq('DELETE', `versiones-recurso/${v1DocId}`);
  await strapiReq('DELETE', `recursos-conocimiento/${recADocId}`);
  await strapiReq('DELETE', `recursos-conocimiento/${recBDocId}`);
  await strapiReq('DELETE', `matriculas/${matDocId}`);
  await strapiReq('DELETE', `estudiantes/${estDocId}`);

  pass(
    'DOMAIN-INVARIANTS-AND-STUDIO',
    'Versionado, activo privado, preventa bloqueada, ciclo DAG rechazado, D-PED-02 validado y AccessGrant N:1 + sin matrícula verificados',
  );

  // 4. Retrocompatibilidad rutas públicas y APIs legacy (4.7)
  const checkRoute = async (path, allowedStatuses, checkBody) => {
    const res = await fetch(`${APP_BASE}${path}`, { redirect: 'manual' });
    assert.ok(
      allowedStatuses.includes(res.status),
      `Ruta legacy ${path} devolvió ${res.status} (esperado ${allowedStatuses.join('/')})`,
    );
    if (checkBody) {
      const txt = await res.text();
      checkBody(txt, res);
    }
  };

  await checkRoute('/explorar', [200]);
  await checkRoute('/p/tierras-protocolo-vap-propietarios', [200]);
  await checkRoute('/p/ep-guia-acabados-barnizado', [200]);
  await checkRoute('/p/mp-5-principios-tecnologia-consciente', [200]);
  await checkRoute('/p/mp-principios-tecnologia-consciente', [200]);
  await checkRoute('/mi-aprendizaje', [200, 302]);
  await checkRoute('/verificar/CODIGO-INEXISTENTE', [200, 404]);
  await checkRoute('/api/public/programas', [200], (txt) => {
    const j = JSON.parse(txt);
    assert.equal(Array.isArray(j.programas || j.data), true);
    const list = j.programas || j.data;
    assert.equal(list.length, 43, `GET /api/public/programas debe mantener 43 programas (actual ${list.length})`);
  });
  await checkRoute('/api/public/programas/ep-guia-acabados-barnizado', [200]);
  await checkRoute('/aula/escuela-operacion-iwagranja/bienvenida', [200, 302, 404]);

  pass('BACKWARD-COMPATIBILITY', 'Rutas públicas (/explorar, /p/[slug], /aula, /mi-aprendizaje, /verificar, /api/public/programas) 100% operativas');

  console.log(`\nALL_KH02_E2E_PASSED: ${passed.length}/${passed.length}`);
}

run().catch((err) => {
  console.error('KH02_E2E_FAILED:', err);
  process.exit(1);
});
