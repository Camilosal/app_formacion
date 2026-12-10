#!/usr/bin/env node
// Respaldo y reversión de la unificación del Studio (programas puente → activos externos).
//
// Vuelca a JSON todo lo que la migración puede tocar: recursos, programas, módulos, lecciones (con sus
// bloques), versiones, activos, ediciones, matrículas y concesiones. El volcado es la única vía de
// reversión de la Fase 2, así que debe ser completo y no depender de lecturas posteriores.
//
// El volcado completo lleva matrículas y concesiones de producción, así que no se versiona: se archiva
// fuera del repositorio, en /home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh-studio-unificacion/
// (los dos JSON del 2026-12-09; verificar con `node scripts/kh-studio-unificacion-respaldo.mjs --verify`
// contra el Strapi vigente antes de fiarse de ellos para una reversión). El registro de la ejecución
// (qué se creó, qué se borró, qué se revirtió, con slug y documentId pero sin datos personales) sí está
// versionado en docs/kh-studio-unificacion/.
//
// Uso:
//   node scripts/kh-studio-unificacion-respaldo.mjs                      # escribe el volcado
//   node scripts/kh-studio-unificacion-respaldo.mjs --verify             # relee Strapi y valida
//   node scripts/kh-studio-unificacion-respaldo.mjs --verify-file <ruta> # valida un volcado ya escrito
//   node scripts/kh-studio-unificacion-respaldo.mjs --restore --out <ruta.json> [--only <docId,docId>]
//   node scripts/kh-studio-unificacion-respaldo.mjs --restore --out <ruta.json> --apply
//   node scripts/kh-studio-unificacion-respaldo.mjs --out <ruta.json> [--env-file .env.local]
//
// El modo por defecto NUNCA escribe en Strapi: solo lee. `--apply` es obligatorio para mutar.
//
// La restauración recrea programas, módulos y lecciones con documentId nuevos (Strapi v5 no permite
// fijarlos por REST) y remapea las relaciones internas; las relaciones hacia entidades que no se
// restauran (marca, recurso) conservan su documentId original.

import fs from 'node:fs';
import path from 'node:path';

function parseArgs(argv) {
  const args = { verify: false, verifyFile: '', restore: false, apply: false, out: '', envFile: '.env.local', only: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--verify') args.verify = true;
    else if (a === '--verify-file' && argv[i + 1]) args.verifyFile = argv[++i];
    else if (a === '--restore' || a === '--restore-plan') args.restore = true;
    else if (a === '--apply') args.apply = true;
    else if (a === '--out' && argv[i + 1]) args.out = argv[++i];
    else if (a === '--only' && argv[i + 1]) args.only = argv[++i];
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
    if (eq < 0) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed
      .slice(eq + 1)
      .trim()
      .replace(/^["']|["']$/g, '');
  }
  return out;
}

function makeClient(env) {
  const base = String(env.STRAPI_URL || '').replace(/\/+$/, '');
  const token = env.STRAPI_TOKEN || '';
  if (!base || !token) throw new Error('Faltan STRAPI_URL o STRAPI_TOKEN en el archivo de entorno.');

  async function request(method, urlPath, body) {
    const res = await fetch(`${base}/api/${urlPath}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`${method} ${urlPath} -> ${res.status}: ${text.slice(0, 300)}`);
    return text ? JSON.parse(text) : null;
  }

  async function all(urlPath, pageSize = 200) {
    const out = [];
    let page = 1;
    for (;;) {
      const sep = urlPath.includes('?') ? '&' : '?';
      const json = await request('GET', `${urlPath}${sep}pagination[page]=${page}&pagination[pageSize]=${pageSize}`);
      out.push(...(json?.data || []));
      const meta = json?.meta?.pagination;
      if (!meta || page >= meta.pageCount) break;
      page += 1;
    }
    return out;
  }

  const create = (col, data, status = 'draft') => request('POST', `${col}?status=${status}`, { data }).then((j) => j?.data);
  const update = (col, documentId, data, status = 'draft') =>
    request('PUT', `${col}/${documentId}?status=${status}`, { data }).then((j) => j?.data);

  return { request, all, create, update };
}

// Colecciones y su populate. El anidamiento explícito es obligatorio en Strapi v5 para zonas dinámicas.
const COLLECTIONS = {
  'recursos-conocimiento':
    'recursos-conocimiento?status=draft&populate[marca]=true&populate[programa_aprendizaje]=true&populate[versiones]=true&populate[ofertas]=true&populate[ediciones]=true&populate[concesiones]=true',
  programas:
    'programas?status=draft&populate[marca]=true&populate[recurso_conocimiento]=true&populate[ediciones]=true&populate[matriculas]=true&populate[modulos][populate][lecciones][populate][bloques]=true',
  modulos: 'modulos?status=draft&populate[programa]=true&populate[lecciones]=true',
  lecciones: 'lecciones?status=draft&populate[modulo]=true&populate[bloques]=true',
  'versiones-recurso': 'versiones-recurso?populate[recurso]=true&populate[activos]=true',
  'activos-conocimiento': 'activos-conocimiento?populate[version]=true',
  'ediciones-cohortes': 'ediciones-cohortes?populate[programa]=true&populate[recurso]=true&populate[ofertas]=true&populate[matriculas]=true',
  matriculas: 'matriculas?populate[estudiante]=true&populate[programa]=true&populate[edicion]=true&populate[certificado]=true',
  'concesiones-acceso':
    'concesiones-acceso?populate[estudiante]=true&populate[recurso]=true&populate[oferta]=true&populate[version_inicial_ref]=true&populate[matricula]=true&populate[edicion]=true',
};

// Colecciones con draft&publish: se guarda qué documentId tienen versión publicada para poder republicar.
const PUBLICABLES = ['programas', 'modulos', 'lecciones'];

const RELATION_FIELDS = new Set([
  'marca',
  'programa_aprendizaje',
  'programa',
  'modulo',
  'recurso',
  'recurso_conocimiento',
  'version',
  'version_inicial_ref',
  'edicion',
  'estudiante',
  'oferta',
  'matricula',
  'certificado',
  'modulos',
  'lecciones',
  'ediciones',
  'matriculas',
  'ofertas',
  'versiones',
  'activos',
  'concesiones',
]);

const SYSTEM_FIELDS = new Set(['id', 'documentId', 'createdAt', 'updatedAt', 'publishedAt', 'createdBy', 'updatedBy', 'locale', 'localizations']);

function cleanBloques(bloques) {
  return (Array.isArray(bloques) ? bloques : []).map((bloque) => {
    const limpio = {};
    for (const [bk, bv] of Object.entries(bloque)) {
      if (bk === 'id' || bk === '__component') continue;
      limpio[bk] = bv;
    }
    return { __component: bloque.__component, ...limpio };
  });
}

/** Payload de creación a partir de una fila del volcado, sin relaciones ni campos de sistema. */
function payloadFromRow(row, relOverrides = {}) {
  const data = {};
  for (const [key, value] of Object.entries(row)) {
    if (SYSTEM_FIELDS.has(key) || RELATION_FIELDS.has(key)) continue;
    data[key] = key === 'bloques' ? cleanBloques(value) : value;
  }
  return { ...data, ...relOverrides };
}

async function buildDump(client) {
  const dump = { generadoEn: new Date().toISOString(), colecciones: {}, publicados: {} };
  for (const [nombre, query] of Object.entries(COLLECTIONS)) {
    dump.colecciones[nombre] = await client.all(query);
  }
  for (const nombre of PUBLICABLES) {
    const filas = await client.all(`${nombre}?status=published&fields[0]=documentId`);
    dump.publicados[nombre] = filas.map((f) => f.documentId).filter(Boolean);
  }
  return dump;
}

function verifyDump(dump) {
  const c = dump.colecciones || {};
  const problemas = [];
  const docIds = new Set();

  for (const [nombre, filas] of Object.entries(c)) {
    for (const fila of filas) {
      if (!fila?.documentId) problemas.push(`${nombre}: fila sin documentId`);
      else if (docIds.has(fila.documentId)) problemas.push(`${nombre}: documentId repetido ${fila.documentId}`);
      else docIds.add(fila.documentId);
      if (!fila?.updatedAt) problemas.push(`${nombre}: ${fila?.documentId || '?'} sin updatedAt`);
    }
  }

  const programas = c.programas || [];
  const recursos = c['recursos-conocimiento'] || [];
  for (const r of recursos) {
    const prog = r.programa_aprendizaje?.documentId;
    if (prog && !docIds.has(prog)) problemas.push(`recurso ${r.slug}: programa ${prog} ausente del volcado`);
  }
  for (const p of programas) {
    for (const m of p.modulos || []) {
      if (!docIds.has(m.documentId)) problemas.push(`programa ${p.slug}: módulo ${m.documentId} ausente`);
    }
  }
  const lecciones = c.lecciones || [];
  const conBloques = lecciones.filter((l) => Array.isArray(l.bloques) && l.bloques.length > 0).length;
  if (lecciones.length && conBloques === 0) problemas.push('ninguna lección del volcado trae bloques: el populate anidado falló');

  // Toda relación interna que la restauración necesita debe poder resolverse dentro del propio volcado.
  for (const m of c.modulos || []) {
    if (!m.programa?.documentId) problemas.push(`módulo ${m.documentId}: sin programa`);
  }
  for (const l of lecciones) {
    if (!l.modulo?.documentId) problemas.push(`lección ${l.slug || l.documentId}: sin módulo`);
  }
  for (const [nombre, ids] of Object.entries(dump.publicados || {})) {
    for (const id of ids) if (!docIds.has(id)) problemas.push(`${nombre}: publicado ${id} ausente del volcado`);
  }

  return {
    ok: problemas.length === 0,
    problemas,
    resumen: {
      recursos: recursos.length,
      programas: programas.length,
      modulos: (c.modulos || []).length,
      lecciones: lecciones.length,
      leccionesConBloques: conBloques,
      versiones: (c['versiones-recurso'] || []).length,
      activos: (c['activos-conocimiento'] || []).length,
      ediciones: (c['ediciones-cohortes'] || []).length,
      matriculas: (c.matriculas || []).length,
      concesiones: (c['concesiones-acceso'] || []).length,
      publicados: Object.fromEntries(Object.entries(dump.publicados || {}).map(([k, v]) => [k, v.length])),
    },
  };
}

/** Selección de programas a restaurar y sus dependencias, en orden de creación. */
function planRestore(dump, onlySet) {
  const c = dump.colecciones || {};
  const programas = (c.programas || []).filter((p) => !onlySet || onlySet.has(p.documentId));
  const progIds = new Set(programas.map((p) => p.documentId));
  const modulos = (c.modulos || []).filter((m) => progIds.has(m.programa?.documentId));
  const moduloIds = new Set(modulos.map((m) => m.documentId));
  const lecciones = (c.lecciones || []).filter((l) => moduloIds.has(l.modulo?.documentId));
  const recursos = (c['recursos-conocimiento'] || []).filter((r) => progIds.has(r.programa_aprendizaje?.documentId));
  return { programas, modulos, lecciones, recursos };
}

async function restore(client, dump, onlySet) {
  const { programas, modulos, lecciones, recursos } = planRestore(dump, onlySet);
  const mapa = new Map();
  const pasos = [];
  const publicados = dump.publicados || {};

  for (const p of programas) {
    const data = payloadFromRow(p, { marca: p.marca?.documentId ?? null });
    const creado = await client.create('programas', data, 'draft');
    mapa.set(p.documentId, creado.documentId);
    pasos.push({ coleccion: 'programas', anterior: p.documentId, nuevo: creado.documentId, slug: p.slug });
  }
  for (const m of modulos) {
    const data = payloadFromRow(m, { programa: mapa.get(m.programa.documentId) });
    const creado = await client.create('modulos', data, 'draft');
    mapa.set(m.documentId, creado.documentId);
    pasos.push({ coleccion: 'modulos', anterior: m.documentId, nuevo: creado.documentId, titulo: m.titulo });
  }
  for (const l of lecciones) {
    const data = payloadFromRow(l, { modulo: mapa.get(l.modulo.documentId) });
    const creado = await client.create('lecciones', data, 'draft');
    mapa.set(l.documentId, creado.documentId);
    pasos.push({ coleccion: 'lecciones', anterior: l.documentId, nuevo: creado.documentId, slug: l.slug });
  }
  // El lado propietario de la relación recurso↔programa es el recurso: se religa con el documentId nuevo.
  for (const r of recursos) {
    const nuevo = mapa.get(r.programa_aprendizaje.documentId);
    await client.update('recursos-conocimiento', r.documentId, { programa_aprendizaje: nuevo }, 'draft');
    pasos.push({ coleccion: 'recursos-conocimiento', anterior: r.documentId, programa: nuevo, slug: r.slug });
  }
  // República lo que estaba publicado antes del borrado.
  for (const [coleccion, filas] of [
    ['programas', programas],
    ['modulos', modulos],
    ['lecciones', lecciones],
  ]) {
    const publicadosSet = new Set(publicados[coleccion] || []);
    for (const fila of filas) {
      if (!publicadosSet.has(fila.documentId)) continue;
      const nuevo = mapa.get(fila.documentId);
      await client.update(coleccion, nuevo, payloadFromRow(fila, {}), 'published');
      pasos.push({ coleccion, accion: 'publicar', anterior: fila.documentId, nuevo });
    }
  }
  return pasos;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const env = { ...loadEnvFile(args.envFile), ...process.env };

  if (args.verifyFile) {
    const dump = JSON.parse(fs.readFileSync(args.verifyFile, 'utf8'));
    const verificacion = verifyDump(dump);
    console.log(JSON.stringify(verificacion, null, 2));
    process.exit(verificacion.ok ? 0 : 1);
  }

  const client = makeClient(env);

  if (args.restore) {
    if (!args.out) throw new Error('--restore requiere --out <volcado.json>');
    const dump = JSON.parse(fs.readFileSync(args.out, 'utf8'));
    const onlySet = args.only ? new Set(args.only.split(',').map((s) => s.trim()).filter(Boolean)) : null;
    const plan = planRestore(dump, onlySet);
    console.log(
      `Restauración: ${plan.programas.length} programas, ${plan.modulos.length} módulos, ${plan.lecciones.length} lecciones, ${plan.recursos.length} recursos a religar.`
    );
    if (!args.apply) {
      for (const p of plan.programas.slice(0, 5)) console.log(`  programas ${p.documentId} ${p.slug || ''}`);
      console.log('Modo plan: no se escribió nada. Añade --apply para ejecutar.');
      return;
    }
    const pasos = await restore(client, dump, onlySet);
    console.log(`Restauración aplicada: ${pasos.length} pasos.`);
    const destino = args.out.replace(/\.json$/, '') + '.restaurado.json';
    fs.writeFileSync(destino, JSON.stringify({ restauradoEn: new Date().toISOString(), pasos }, null, 2));
    console.log(`Mapa de documentId escrito en ${destino}`);
    return;
  }

  const dump = await buildDump(client);
  const verificacion = verifyDump(dump);

  if (args.verify) {
    console.log(JSON.stringify(verificacion, null, 2));
    process.exit(verificacion.ok ? 0 : 1);
  }

  const sello = dump.generadoEn.replace(/[-:.TZ]/g, '').slice(0, 14);
  const destino = args.out || path.join('.tmp-kh-studio-unificacion', `respaldo-${sello}.json`);
  fs.mkdirSync(path.dirname(destino), { recursive: true });
  fs.writeFileSync(destino, JSON.stringify(dump, null, 2));

  console.log(`Volcado escrito en ${destino}`);
  console.log(JSON.stringify(verificacion.resumen, null, 2));
  if (!verificacion.ok) {
    console.error('Problemas de integridad en el volcado:');
    for (const p of verificacion.problemas.slice(0, 20)) console.error(`  - ${p}`);
    process.exit(1);
  }
  console.log('Integridad del volcado: OK');
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
