#!/usr/bin/env node
// Migración de datos de la unificación del Studio.
//
// Fase 1a — Crea un `activo-conocimiento` de enlace externo en la versión vigente de cada recurso
//           "puente de acceso" (programa con 1 módulo + 1 lección cuyo único bloque es
//           `leccion.referencia-externa`), para que el recurso sea dueño de su entrega antes de
//           borrar nada.
// Fase 2  — Borra módulos + lecciones + programa de los recursos puente que no tienen matrículas,
//           ediciones, progreso ni entregas. Los recursos con currículo real no se tocan.
// Reversión 1a — Borra los activos de enlace externo consignados en el reporte de la Fase 1a, que
//                es lo que pide la sección «Reversión» del plan junto con el JSON de la Fase 0.
//
// Cada fase escribe su reporte en .tmp-kh-studio-unificacion/ (scratch, no versionado: se recrea
// solo). La ejecución de producción del 2026-12-09 quedó en dos sitios: los reportes sin datos
// personales, versionados en docs/kh-studio-unificacion/; el resto del scratch, archivado en
// /home/ubuntu/negocio/data/_archivo-evidencia/tmp-kh-studio-unificacion/. Sin esa consignación la
// Reversión 1a no tiene de dónde leer los documentId que debe borrar si se limpia el disco.
//
// Uso:
//   node scripts/kh-studio-unificacion-migracion.mjs --fase 1a            # plan, no escribe
//   node scripts/kh-studio-unificacion-migracion.mjs --fase 1a --apply
//   node scripts/kh-studio-unificacion-migracion.mjs --fase 2             # plan, no escribe
//   node scripts/kh-studio-unificacion-migracion.mjs --fase 2 --apply
//   node scripts/kh-studio-unificacion-migracion.mjs --fase reversion-1a --reporte <fase1a.json>
//   node scripts/kh-studio-unificacion-migracion.mjs --fase reversion-1a --reporte <fase1a.json> --apply
//   Opciones: --base-url <url>  --env-file <ruta>  --only <slug,slug>  --reporte <ruta.json>

import fs from 'node:fs';

function parseArgs(argv) {
  const args = { fase: '', apply: false, envFile: '.env.local', baseUrl: '', only: '', reporte: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--fase' && argv[i + 1]) args.fase = argv[++i];
    else if (a === '--apply') args.apply = true;
    else if (a === '--base-url' && argv[i + 1]) args.baseUrl = argv[++i];
    else if (a === '--only' && argv[i + 1]) args.only = argv[++i];
    else if (a === '--reporte' && argv[i + 1]) args.reporte = argv[++i];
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
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, '');
  }
  return out;
}

function makeClient(env, baseUrl) {
  const base = String(baseUrl || env.STRAPI_URL || '').replace(/\/+$/, '');
  const token = env.STRAPI_TOKEN || '';
  if (!base || !token) throw new Error('Faltan STRAPI_URL o STRAPI_TOKEN.');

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

  return {
    request,
    all,
    create: (col, data) => request('POST', col, { data }).then((j) => j?.data),
    remove: (col, documentId) => request('DELETE', `${col}/${documentId}`),
  };
}

const SOLO_REFERENCIA = 'leccion.referencia-externa';

async function loadState(client) {
  const [recursos, programas, versiones, activos, matriculas, ediciones, progresos, entregas, microlecciones] =
    await Promise.all([
      client.all('recursos-conocimiento?status=draft&populate[programa_aprendizaje]=true'),
      client.all(
        'programas?status=draft&populate[modulos][populate][lecciones][populate][bloques]=true&populate[recurso_conocimiento]=true'
      ),
      client.all('versiones-recurso?populate[recurso]=true&populate[activos]=true'),
      client.all('activos-conocimiento?populate[version]=true'),
      client.all('matriculas?populate[programa]=true&populate[certificado]=true'),
      client.all('ediciones-cohortes?populate[programa]=true'),
      client.all('progresos-lecciones?populate[leccion]=true'),
      client.all('entregas-practicas?populate[leccion]=true'),
      client.all('microlecciones-contextuales?populate[leccion_completa]=true'),
    ]);
  return { recursos, programas, versiones, activos, matriculas, ediciones, progresos, entregas, microlecciones };
}

function countBy(rows, field) {
  const map = new Map();
  for (const row of rows) {
    const id = row?.[field]?.documentId;
    if (!id) continue;
    map.set(id, (map.get(id) || 0) + 1);
  }
  return map;
}

/** Un recurso es "puente de acceso" cuando su programa es exactamente un módulo con una lección de enlace. */
function clasificar(state) {
  const progPorRecurso = new Map();
  for (const p of state.programas) {
    const rid = p.recurso_conocimiento?.documentId;
    if (rid) progPorRecurso.set(rid, p);
  }
  const versionVigente = new Map();
  for (const v of state.versiones) {
    const rid = v.recurso?.documentId;
    if (!rid) continue;
    const actual = versionVigente.get(rid);
    const esVigente = v.es_vigente === true;
    if (!actual || (esVigente && actual.es_vigente !== true)) versionVigente.set(rid, v);
  }

  const matriculasPorProg = countBy(state.matriculas, 'programa');
  const edicionesPorProg = countBy(state.ediciones, 'programa');
  const progresosPorLeccion = countBy(state.progresos, 'leccion');
  const entregasPorLeccion = countBy(state.entregas, 'leccion');
  const microPorLeccion = countBy(state.microlecciones, 'leccion_completa');
  const activosPorVersion = new Map();
  for (const a of state.activos) {
    const vid = a.version?.documentId;
    if (!vid) continue;
    if (!activosPorVersion.has(vid)) activosPorVersion.set(vid, []);
    activosPorVersion.get(vid).push(a);
  }

  const puentes = [];
  const conCurriculo = [];
  for (const r of state.recursos) {
    const p = progPorRecurso.get(r.documentId);
    if (!p) continue;
    const modulos = Array.isArray(p.modulos) ? p.modulos : [];
    const lecciones = modulos.flatMap((m) => m.lecciones || []);
    const esPuente =
      modulos.length === 1 &&
      lecciones.length === 1 &&
      (lecciones[0].bloques || []).length > 0 &&
      (lecciones[0].bloques || []).every((b) => b.__component === SOLO_REFERENCIA);
    const version = versionVigente.get(r.documentId) || null;
    const fila = {
      recursoSlug: r.slug,
      recursoDocumentId: r.documentId,
      tipoRecurso: r.tipo_recurso,
      programaSlug: p.slug,
      programaDocumentId: p.documentId,
      modulos,
      lecciones,
      version,
      activosExistentes: version ? activosPorVersion.get(version.documentId) || [] : [],
      referencias: matriculasPorProg.get(p.documentId) || 0,
      ediciones: edicionesPorProg.get(p.documentId) || 0,
      progresos: lecciones.reduce((n, l) => n + (progresosPorLeccion.get(l.documentId) || 0), 0),
      entregas: lecciones.reduce((n, l) => n + (entregasPorLeccion.get(l.documentId) || 0), 0),
      microlecciones: lecciones.reduce((n, l) => n + (microPorLeccion.get(l.documentId) || 0), 0),
    };
    (esPuente ? puentes : conCurriculo).push(fila);
  }
  return { puentes, conCurriculo };
}

function slugify(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

function planFase1a(puentes) {
  const pasos = [];
  const bloqueos = [];
  for (const p of puentes) {
    const bloque = p.lecciones[0].bloques.find((b) => b.__component === SOLO_REFERENCIA);
    if (!bloque?.url) {
      bloqueos.push(`${p.recursoSlug}: el bloque de referencia no trae url`);
      continue;
    }
    if (!p.version) {
      bloqueos.push(`${p.recursoSlug}: sin versión vigente`);
      continue;
    }
    const semver = String(p.version.semver || '1.0.0').replace(/\./g, '-');
    const assetKey = `ast-${slugify(p.recursoSlug)}-enlace-${semver}`.slice(0, 90);
    const yaExiste = p.activosExistentes.some(
      (a) => a.asset_key === assetKey || (a.storage_driver === 'external_url' && a.url_externa === bloque.url)
    );
    pasos.push({
      recursoSlug: p.recursoSlug,
      recursoDocumentId: p.recursoDocumentId,
      versionDocumentId: p.version.documentId,
      omitido: yaExiste,
      data: {
        asset_key: assetKey,
        version: p.version.documentId,
        titulo: bloque.titulo || p.recursoSlug,
        formato: 'enlace',
        rol_entregable: 'obligatorio',
        visibilidad: 'publico',
        storage_driver: 'external_url',
        url_externa: bloque.url,
        orden: 1,
      },
    });
  }
  return { pasos, bloqueos };
}

function planFase2(puentes) {
  const pasos = [];
  const conservados = [];
  for (const p of puentes) {
    const referencias = p.referencias + p.ediciones + p.progresos + p.entregas + p.microlecciones;
    if (referencias > 0) {
      conservados.push({
        recursoSlug: p.recursoSlug,
        motivo: `referencias vivas: matrículas=${p.referencias}, ediciones=${p.ediciones}, progresos=${p.progresos}, entregas=${p.entregas}, microlecciones=${p.microlecciones}`,
      });
      continue;
    }
    if (!p.activosExistentes.some((a) => a.storage_driver === 'external_url' && a.url_externa)) {
      conservados.push({ recursoSlug: p.recursoSlug, motivo: 'sin activo de enlace externo: la entrega quedaría huérfana' });
      continue;
    }
    pasos.push({
      recursoSlug: p.recursoSlug,
      recursoDocumentId: p.recursoDocumentId,
      programaDocumentId: p.programaDocumentId,
      programaSlug: p.programaSlug,
      lecciones: p.lecciones.map((l) => l.documentId),
      modulos: p.modulos.map((m) => m.documentId),
    });
  }
  return { pasos, conservados };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (!['1a', '2', 'reversion-1a'].includes(args.fase)) {
    throw new Error('--fase debe ser 1a, 2 o reversion-1a');
  }
  const env = { ...loadEnvFile(args.envFile), ...process.env };
  const client = makeClient(env, args.baseUrl);

  if (args.fase === 'reversion-1a') {
    // No se borra por filtro amplio: se borra el documentId consignado en el reporte y solo si
    // sigue siendo el enlace que escribió la migración. Así la reversión no puede llevarse por
    // delante activos creados a mano después.
    const ruta = args.reporte || '.tmp-kh-studio-unificacion/fase1a-activos.json';
    const { creados = [] } = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    const existentes = await client.all('activos-conocimiento');
    const pendientes = [];
    for (const c of creados) {
      const activo = existentes.find((a) => a.documentId === c.documentId);
      if (!activo) {
        console.log(`  ya no existe ${c.recursoSlug} (${c.assetKey})`);
        continue;
      }
      if (activo.storage_driver !== 'external_url' || activo.asset_key !== c.assetKey) {
        console.error(`  OMITE ${c.documentId}: el registro ya no es el enlace de la migración`);
        continue;
      }
      pendientes.push(activo);
    }
    console.log(`Reversión Fase 1a: ${pendientes.length} activos de enlace a borrar (de ${creados.length} reportados en ${ruta}).`);
    if (!args.apply) return console.log('Modo plan: no se escribió nada. Añade --apply para ejecutar.');
    for (const a of pendientes) {
      await client.remove('activos-conocimiento', a.documentId);
      console.log(`  borrado ${a.asset_key}`);
    }
    return;
  }

  const state = await loadState(client);
  const { puentes, conCurriculo } = clasificar(state);
  const only = args.only ? new Set(args.only.split(',').map((s) => s.trim()).filter(Boolean)) : null;
  const objetivo = only ? puentes.filter((p) => only.has(p.recursoSlug)) : puentes;

  console.log(`Recursos: ${state.recursos.length} · programas: ${state.programas.length}`);
  console.log(`Puentes de acceso detectados: ${puentes.length} · con currículo real: ${conCurriculo.length}`);

  if (args.fase === '1a') {
    const { pasos, bloqueos } = planFase1a(objetivo);
    const pendientes = pasos.filter((p) => !p.omitido);
    console.log(`Fase 1a: ${pendientes.length} activos a crear, ${pasos.length - pendientes.length} ya existentes.`);
    for (const b of bloqueos) console.error(`  BLOQUEO ${b}`);
    for (const p of pendientes) console.log(`  + ${p.recursoSlug} -> ${p.data.asset_key} (${p.data.url_externa})`);
    if (!args.apply) return console.log('Modo plan: no se escribió nada. Añade --apply para ejecutar.');
    const creados = [];
    for (const p of pendientes) {
      const creado = await client.create('activos-conocimiento', p.data);
      creados.push({ recursoSlug: p.recursoSlug, assetKey: p.data.asset_key, documentId: creado.documentId });
      console.log(`  creado ${p.data.asset_key}`);
    }
    const destino = args.reporte || '.tmp-kh-studio-unificacion/fase1a-activos.json';
    fs.mkdirSync(destino.replace(/\/[^/]*$/, ''), { recursive: true });
    fs.writeFileSync(destino, JSON.stringify({ creadoEn: new Date().toISOString(), creados }, null, 2));
    console.log(`Reporte escrito en ${destino}`);
    return;
  }

  const { pasos, conservados } = planFase2(objetivo);
  console.log(`Fase 2: ${pasos.length} programas puente a borrar, ${conservados.length} conservados.`);
  for (const c of conservados) console.log(`  CONSERVA ${c.recursoSlug}: ${c.motivo}`);
  for (const p of pasos) console.log(`  - ${p.recursoSlug} (programa ${p.programaSlug})`);
  if (!args.apply) return console.log('Modo plan: no se escribió nada. Añade --apply para ejecutar.');

  const borrados = [];
  for (const p of pasos) {
    for (const leccionId of p.lecciones) await client.remove('lecciones', leccionId);
    for (const moduloId of p.modulos) await client.remove('modulos', moduloId);
    await client.remove('programas', p.programaDocumentId);
    borrados.push(p);
    console.log(`  borrado ${p.recursoSlug}`);
  }
  const destino = args.reporte || '.tmp-kh-studio-unificacion/fase2-borrados.json';
  fs.mkdirSync(destino.replace(/\/[^/]*$/, ''), { recursive: true });
  fs.writeFileSync(destino, JSON.stringify({ borradoEn: new Date().toISOString(), borrados }, null, 2));
  console.log(`Reporte escrito en ${destino}`);
}

main().catch((err) => {
  console.error(err?.message || err);
  process.exit(1);
});
