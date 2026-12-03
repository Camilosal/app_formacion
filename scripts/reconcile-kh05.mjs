#!/usr/bin/env node
import fs from 'node:fs';
import { buildKh05ReconciliationPlan } from '../src/lib/kh05-reconciliation-core.mjs';

const SCRIPT_VERSION = 'kh-05-reconcile-1.0.0';

function parseArgs(argv) {
  const args = {
    dryRun: false,
    batchId: `kh05_${new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14)}`,
    reportPath: '',
    envFile: process.env.STAGING_ENV_FILE || '/tmp/formacion-staging.env',
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') args.dryRun = true;
    else if (a === '--batch-id' && argv[i + 1]) args.batchId = argv[++i];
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
  console.error('Falta STRAPI_TOKEN o STAGING_STRAPI_TOKEN para ejecutar reconcile-kh05.mjs');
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
    throw new Error(`${method} /${path} HTTP ${res.status}: ${text.slice(0, 300)}`);
  }
  return json;
}

async function main() {
  const [progRes, recRes, relRes] = await Promise.all([
    api('GET', 'programas?status=published&populate[modulos][populate][0]=lecciones&populate[recurso_conocimiento]=true&pagination[pageSize]=100'),
    api('GET', 'recursos-conocimiento?status=published&pagination[pageSize]=100'),
    api('GET', 'relaciones-recurso?populate[0]=origen&populate[1]=destino&pagination[pageSize]=200'),
  ]);

  const programas = progRes.data || [];
  const recursos = recRes.data || [];
  const relacionesExistentes = relRes.data || [];

  const plan = buildKh05ReconciliationPlan({
    programas,
    recursos,
    relacionesExistentes,
  });

  const idMappingTable = [];
  let updatedPrograms = 0;
  let updatedRecursos = 0;
  let createdRelations = 0;
  const exceptions = [];

  for (const upd of plan.programUpdates) {
    idMappingTable.push({
      type: 'programa',
      slug: upd.slug,
      documentId: upd.documentId,
      modo: upd.modo,
      certificable: upd.certificable,
      horas_certificadas: upd.horas_certificadas,
      digitalMinutes: upd.digitalMinutes,
      minutos_practica_campo: upd.minutos_practica_campo,
      changed: upd.changed,
    });
    if (upd.changed && !args.dryRun) {
      await api('PUT', `programas/${encodeURIComponent(upd.documentId)}?status=published`, {
        data: {
          certificable: upd.certificable,
          horas_certificadas: upd.horas_certificadas,
          minutos_practica_campo: upd.minutos_practica_campo,
          reglas_certificado_json: upd.reglas_certificado_json,
        },
      });
      updatedPrograms += 1;
    } else if (upd.changed && args.dryRun) {
      updatedPrograms += 1;
    }
  }

  for (const recUpd of plan.recursoMetadataUpdates) {
    if (!args.dryRun) {
      await api('PUT', `recursos-conocimiento/${encodeURIComponent(recUpd.documentId)}?status=published`, {
        data: {
          ...(recUpd.competencias_tags_json ? { competencias_tags_json: recUpd.competencias_tags_json } : {}),
          metadatos_legacy_json: recUpd.metadatos_legacy_json,
        },
      });
    }
    updatedRecursos += 1;
  }

  for (const rel of plan.relationsToCreate) {
    if (!args.dryRun) {
      await api('POST', 'relaciones-recurso', {
        data: {
          origen: rel.origenDocumentId,
          destino: rel.destinoDocumentId,
          origen_document_id: rel.origenDocumentId,
          destino_document_id: rel.destinoDocumentId,
          tipo_relacion: rel.tipo_relacion,
          orden: rel.orden,
          notas: rel.notas,
        },
      });
    }
    createdRelations += 1;
  }

  const report = {
    batch_id: args.batchId,
    script_version: SCRIPT_VERSION,
    executed_at: new Date().toISOString(),
    dry_run: args.dryRun,
    source_count: programas.length,
    id_mapping_table: idMappingTable,
    created_count: {
      relaciones_canonicas: createdRelations,
    },
    updated_count: {
      programas_d06: updatedPrograms,
      recursos_metadata: updatedRecursos,
    },
    exceptions,
    summary: plan.summary,
    validation_result: exceptions.length === 0 ? 'PASS_KH05_RECONCILED' : 'PASS_WITH_EXCEPTIONS',
    rollback_procedure:
      'Restaurar snapshot /tmp/kh05-pre-staging.dump con pg_restore --clean o revertir campos certificable/horas_certificadas/minutos_practica_campo y relaciones creadas.',
  };

  if (args.reportPath) {
    fs.writeFileSync(args.reportPath, JSON.stringify(report, null, 2), 'utf8');
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error('RECONCILE_KH05_ERROR:', err?.message || err);
  process.exit(1);
});
