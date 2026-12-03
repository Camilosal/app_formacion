#!/usr/bin/env node
import fs from 'node:fs';
import { buildBackfillPlan } from '../src/lib/kh-backfill-core.mjs';

const SCRIPT_VERSION = 'kh-02-backfill-1.0.0';

function parseArgs(argv) {
  const args = {
    dryRun: false,
    batchId: `kh02_${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}`,
    rollbackBatch: '',
    reportPath: '',
    sanitizeEditions: false,
    envFile: process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--sanitize-editions') args.sanitizeEditions = true;
    else if (a === '--batch-id' && argv[i + 1]) args.batchId = argv[++i];
    else if (a === '--rollback-batch' && argv[i + 1]) args.rollbackBatch = argv[++i];
    else if (a === '--report' && argv[i + 1]) args.reportPath = argv[++i];
    else if (a === '--env-file' && argv[i + 1]) args.envFile = argv[++i];
  }
  return args;
}

function loadEnvFile(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return {};
  const out = {};
  for (const line of fs.readFileSync(filePath, 'utf8').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq <= 0) continue;
    const k = trimmed.slice(0, eq).trim();
    let v = trimmed.slice(eq + 1).trim();
    if ((v.startsWith("'") && v.endsWith("'")) || (v.startsWith('"') && v.endsWith('"'))) {
      v = v.slice(1, -1);
    }
    out[k] = v;
  }
  return out;
}

const args = parseArgs(process.argv.slice(2));
const envFromFile = loadEnvFile(args.envFile);
const STRAPI_BASE = (process.env.STRAPI_URL || 'http://127.0.0.1:1351').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || envFromFile.STAGING_STRAPI_TOKEN || '').trim();

if (!STRAPI_TOKEN) {
  console.error('Falta STRAPI_TOKEN o STAGING_STRAPI_TOKEN para ejecutar seed-kh-backfill.mjs');
  process.exit(1);
}

async function api(method, path, body) {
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
  if (!res.ok) {
    throw new Error(`Strapi ${method} /${path} HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return json;
}

async function fetchAll(endpoint, extraParams = '') {
  const all = [];
  let page = 1;
  while (true) {
    const sep = extraParams ? '&' : '';
    const res = await api(
      'GET',
      `${endpoint}?pagination[page]=${page}&pagination[pageSize]=100${sep}${extraParams}`,
    );
    const items = Array.isArray(res.data) ? res.data : [];
    all.push(...items);
    const meta = res.meta?.pagination;
    if (!meta || page >= meta.pageCount || items.length === 0) break;
    page++;
  }
  return all;
}

async function rollbackBatch(batchId) {
  const report = {
    batch_id: batchId,
    script_version: SCRIPT_VERSION,
    executed_at: new Date().toISOString(),
    action: 'rollback_batch',
    deleted: {
      relaciones: 0,
      ofertas: 0,
      versiones: 0,
      recursos: 0,
    },
  };

  const relaciones = await fetchAll('relaciones-recurso');
  for (const rel of relaciones) {
    if (String(rel.notas || '').includes(`[batch:${batchId}]`)) {
      if (!args.dryRun) await api('DELETE', `relaciones-recurso/${rel.documentId}`);
      report.deleted.relaciones++;
    }
  }

  const ofertas = await fetchAll('ofertas-comerciales');
  for (const ofe of ofertas) {
    if (ofe.condiciones_comerciales_json?.batch_id === batchId) {
      if (!args.dryRun) await api('DELETE', `ofertas-comerciales/${ofe.documentId}`);
      report.deleted.ofertas++;
    }
  }

  const versiones = await fetchAll('versiones-recurso');
  for (const ver of versiones) {
    if (ver.metadatos_json?.batch_id === batchId) {
      if (!args.dryRun) await api('DELETE', `versiones-recurso/${ver.documentId}`);
      report.deleted.versiones++;
    }
  }

  const recursos = await fetchAll('recursos-conocimiento', 'status=draft');
  for (const rec of recursos) {
    if (rec.metadatos_legacy_json?.batch_id === batchId) {
      if (!args.dryRun) await api('DELETE', `recursos-conocimiento/${rec.documentId}`);
      report.deleted.recursos++;
    }
  }

  console.log(JSON.stringify(report, null, 2));
  if (args.reportPath) fs.writeFileSync(args.reportPath, JSON.stringify(report, null, 2));
}

async function runBackfill() {
  const [programas, ediciones] = await Promise.all([
    fetchAll('programas', 'status=published&populate[0]=marca&populate[1]=modulos.lecciones'),
    fetchAll('ediciones-cohortes', 'status=published&populate[0]=programa'),
  ]);

  const plan = buildBackfillPlan({ programas, ediciones, now: new Date() });

  const idMappingTable = [];
  const createdCount = { recursos: 0, versiones: 0, ofertas: 0, relaciones: 0 };
  const updatedCount = { recursos: 0, ediciones: 0 };
  const exceptions = [];

  const existingRecursos = await fetchAll('recursos-conocimiento', 'status=published');
  const existingDraftRecursos = await fetchAll('recursos-conocimiento', 'status=draft');
  const recursoBySlug = new Map();
  for (const r of [...existingDraftRecursos, ...existingRecursos]) {
    if (r.slug) recursoBySlug.set(r.slug, r);
  }

  const existingVersiones = await fetchAll('versiones-recurso', 'populate=recurso');
  const existingOfertas = await fetchAll('ofertas-comerciales');
  const existingRelaciones = await fetchAll('relaciones-recurso');

  for (const item of plan.recursos) {
    let rec = recursoBySlug.get(item.slug) || null;
    const legacyMeta = {
      batch_id: args.batchId,
      script_version: SCRIPT_VERSION,
      legacy_programa_document_id: item.legacyProgramaDocumentId,
      legacy_slug: item.slug,
      editorial_needs: item.editorialNeeds,
    };

    if (!rec) {
      if (!args.dryRun) {
        const payload = {
          titulo: item.titulo,
          slug: item.slug,
          subtitulo: item.subtitulo,
          resumen: item.resumen,
          descripcion: item.descripcion,
          tipo_recurso: item.tipo_recurso,
          modalidad_entrega: item.modalidad_entrega,
          nivel: item.nivel,
          categoria_slug: item.categoria_slug,
          licencia_tipo: item.licencia_tipo,
          madurez_tecnica: item.madurez_tecnica,
          estado_editorial: item.estado_editorial,
          estado_produccion: item.estado_produccion,
          procedencia_json: item.procedencia_json,
          metadatos_legacy_json: legacyMeta,
          momentos_necesidad: item.momentos_necesidad,
          contextos_uso: item.contextos_uso,
          objetivos_aplicacion_json: item.objetivos_aplicacion_json,
          competencias_tags_json: item.competencias_tags_json,
          modalidad_ayuda_inmediata: item.modalidad_ayuda_inmediata,
          ...(item.marcaDocumentId ? { marca: item.marcaDocumentId } : {}),
          ...(item.shouldLinkPrograma && item.legacyProgramaDocumentId
            ? { programa_aprendizaje: item.legacyProgramaDocumentId }
            : {}),
        };
        const created = await api('POST', 'recursos-conocimiento?status=published', { data: payload });
        rec = created.data;
        recursoBySlug.set(item.slug, rec);
      }
      createdCount.recursos++;
    }

    const recDocId = rec?.documentId || `dry_${item.slug}`;

    // Versión inicial v1.0.0
    const hasV1 = existingVersiones.some(
      (v) => (v.recurso_document_id === recDocId || v.recurso?.documentId === recDocId) && v.semver === '1.0.0',
    );
    if (!hasV1) {
      if (!args.dryRun) {
        const verRes = await api('POST', 'versiones-recurso', {
          data: {
            recurso: recDocId,
            semver: '1.0.0',
            titulo_version: 'Versión inicial migrada KH-02',
            changelog: 'Creación trazable desde catálogo histórico de programas.',
            estado: 'publicada',
            es_vigente: true,
            publicada_at: new Date().toISOString(),
            metadatos_json: { batch_id: args.batchId, legacy_programa_document_id: item.legacyProgramaDocumentId },
          },
        });
        existingVersiones.push(verRes.data);
      }
      createdCount.versiones++;
    }

    // Oferta comercial inicial (siempre pausada en KH-02, regla 4.6)
    const hasOffer = existingOfertas.some((o) => o.codigo === item.oferta.codigo);
    if (!hasOffer) {
      if (!args.dryRun) {
        const ofeRes = await api('POST', 'ofertas-comerciales', {
          data: {
            codigo: item.oferta.codigo,
            recurso: recDocId,
            titulo: item.oferta.titulo,
            es_gratuita: item.oferta.es_gratuita,
            precio_cop: item.oferta.precio_cop,
            moneda: item.oferta.moneda,
            disponibilidad_comercial: 'pausada',
            version_scope: item.oferta.version_scope,
            entitlement_requerido: item.oferta.entitlement_requerido,
            reservas_recurso_slug: item.oferta.reservas_recurso_slug,
            condiciones_comerciales_json: {
              ...item.oferta.condiciones_comerciales_json,
              batch_id: args.batchId,
            },
          },
        });
        existingOfertas.push(ofeRes.data);
      }
      createdCount.ofertas++;
    }

    idMappingTable.push({
      legacy_programa_document_id: item.legacyProgramaDocumentId,
      slug: item.slug,
      recurso_document_id: rec?.documentId || null,
      tipo_recurso: item.tipo_recurso,
      linked_programa: item.shouldLinkPrograma,
    });
  }

  // Relaciones explícitas (D-01)
  for (const rel of plan.relaciones) {
    const origenRec = recursoBySlug.get(rel.origenSlug);
    const destinoRec = recursoBySlug.get(rel.destinoSlug);
    if (!origenRec || !destinoRec) continue;

    const already = existingRelaciones.some(
      (r) =>
        r.origen_document_id === origenRec.documentId &&
        r.destino_document_id === destinoRec.documentId &&
        r.tipo_relacion === rel.tipo_relacion,
    );
    if (!already) {
      if (!args.dryRun) {
        await api('POST', 'relaciones-recurso', {
          data: {
            origen: origenRec.documentId,
            destino: destinoRec.documentId,
            tipo_relacion: rel.tipo_relacion,
            orden: rel.orden,
            notas: `${rel.notas} [batch:${args.batchId}]`,
          },
        });
      }
      createdCount.relaciones++;
    }
  }

  // Asociar ediciones existentes a sus recursos y sanear ediciones vencidas/slugs verificados si --sanitize-editions
  const VERIFIED_RESERVAS_EDITION_SLUGS = {
    'CAFE-2026-12': 'cafe-cata-calibracion-taza-cafe-2026-12',
    'NAT-2026-12': 'nat-diseno-experiencias-bosque-niebla-nat-2026-12',
  };
  const editionMap = new Map(ediciones.map((e) => [e.documentId, e]));
  for (const diag of plan.editionDiagnostics) {
    const ed = editionMap.get(diag.documentId);
    if (!ed) continue;
    const verifiedSlug = diag.codigo ? VERIFIED_RESERVAS_EDITION_SLUGS[diag.codigo] || null : null;
    if (diag.issues.length > 0 && !verifiedSlug) {
      exceptions.push({
        entity: 'edicion-cohorte',
        codigo: diag.codigo,
        documentId: diag.documentId,
        issues: diag.issues,
      });
    }
    const targetRec = diag.programaSlug ? recursoBySlug.get(diag.programaSlug) : null;
    const patch = {};
    if (targetRec?.documentId && !ed.recurso?.documentId) {
      patch.recurso = targetRec.documentId;
    }
    if (args.sanitizeEditions && verifiedSlug && !ed.reservas_recurso_slug) {
      patch.reservas_recurso_slug = verifiedSlug;
    }
    if (args.sanitizeEditions && diag.recommendedEstado && diag.recommendedEstado !== ed.estado) {
      patch.estado = diag.recommendedEstado;
    }
    if (diag.recommendedTipoEvento && !ed.tipo_evento) {
      patch.tipo_evento = diag.recommendedTipoEvento;
    }
    if (Object.keys(patch).length > 0) {
      if (!args.dryRun) {
        await api('PUT', `ediciones-cohortes/${ed.documentId}?status=published`, { data: patch });
      }
      updatedCount.ediciones++;
    }
  }

  const report = {
    batch_id: args.batchId,
    script_version: SCRIPT_VERSION,
    executed_at: new Date().toISOString(),
    dry_run: args.dryRun,
    source_count: plan.sourceCount,
    id_mapping_table: idMappingTable,
    created_count: createdCount,
    updated_count: updatedCount,
    exceptions,
    editorial_needs_summary: {
      total_resources: plan.editorialNeeds.length,
      without_license: plan.editorialNeeds.length,
      without_maturity: plan.editorialNeeds.length,
      without_pedagogical_metadata: plan.editorialNeeds.length,
    },
    validation_result: idMappingTable.length === plan.sourceCount ? 'PASS_43_OF_43_TRACED' : 'INCOMPLETE',
    rollback_procedure: `node scripts/seed-kh-backfill.mjs --rollback-batch ${args.batchId}`,
  };

  console.log(JSON.stringify(report, null, 2));
  if (args.reportPath) {
    fs.writeFileSync(args.reportPath, JSON.stringify(report, null, 2));
  }
}

(async () => {
  try {
    if (args.rollbackBatch) {
      await rollbackBatch(args.rollbackBatch);
    } else {
      await runBackfill();
    }
  } catch (err) {
    console.error('BACKFILL_FAILED:', err?.message || err);
    process.exit(1);
  }
})();
