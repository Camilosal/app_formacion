#!/usr/bin/env node
// KH-13.1.05 — importador de semillas editoriales.
// --dry-run: solo imprime el informe. Sin flag: persiste solo la identidad
// (`estado_documento: 'activo'`), sin crear ni promover revisiones; nunca
// publica (spec §9, R20). Las lecturas parciales de Strapi se avisan (R21/R22)
// y un fallo de escritura hace salir con código 1 (R23).
import fs from 'node:fs';
import { planImport } from '../src/lib/kh13-importar-core.mjs';
import { strapiCreate, strapiFetch } from '../src/lib/strapi.ts';

const USAGE = 'Uso: node scripts/kh13-importar-editorial.mjs <fixtures.json> [--dry-run]';
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error(USAGE);
  process.exit(2);
}
let items;
try {
  items = JSON.parse(fs.readFileSync(file, 'utf8'));
} catch (e) {
  // Archivo ausente o JSON inválido: error de uso, sin stack trace.
  console.error(`Error: no se pudo leer ${file}: ${e.message}`);
  console.error(USAGE);
  process.exit(2);
}
if (!Array.isArray(items)) {
  console.error(`Error: ${file} no contiene un array de artículos.`);
  console.error(USAGE);
  process.exit(2);
}

// T08 (KH-13.1-R1): paginación completa con consulta por claves para evitar el recorte
// de Strapi (maxLimit 200). Si la lectura falla, se bloquea la escritura (no solo aviso).
const clavesImportar = items.map((i) => i.clave).filter(Boolean);
let fetchFailed = false;
let existentes = [];

// Consulta por claves si hay pocas (eficiente), o paginación completa si hay muchas.
if (clavesImportar.length > 0 && clavesImportar.length <= 100) {
  // Consulta por claves: Strapi soporta filtro $in con hasta ~100 valores.
  const existentesRes = await strapiFetch('articulos-editoriales', {
    filters: { clave: { $in: clavesImportar } },
    pagination: { pageSize: 100 },
  }).catch(() => { fetchFailed = true; return { data: [] }; });
  existentes = existentesRes.data || [];
} else {
  // Paginación completa: recorrer todas las páginas hasta agotar.
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages) {
    const existentesRes = await strapiFetch('articulos-editoriales', {
      pagination: { pageSize: 100, page },
    }).catch(() => { fetchFailed = true; return { data: [] }; });
    if (fetchFailed) break;
    existentes.push(...(existentesRes.data || []));
    totalPages = existentesRes?.meta?.pagination?.pageCount || 1;
    page += 1;
  }
}

// T08: bloqueo de escrituras si el inventario no se puede determinar.
// Sin inventario completo, la idempotencia es imposible y se pueden crear duplicados.
if (fetchFailed) {
  console.error('[kh13-importar] ERROR: no se pudieron leer los artículos existentes.');
  console.error('[kh13-importar] Bloqueado: sin inventario completo no se puede garantizar idempotencia.');
  process.exit(3);
}
const plan = planImport({ items, existentes });

console.log(`[kh13-importar] crear=${plan.crear.length} omitir=${plan.omitir.length} variantes=${plan.variantes.length} conflictos=${plan.conflictos.length}`);
// R1/Minor-4: una variante NO se crea (la forma almacenada manda y no se renumera), pero
// antes era invisible: un lote con `AY-001` sobre la fila `AY-01` reportaba omitir=1 y la
// desviación respecto de la Matriz no aparecía en ninguna parte. Ahora se lista.
for (const v of plan.variantes) console.log(`  variante: ${v.clave} → la fila almacenada es ${v.almacenada} (canónica ${v.clave_canonica})`);
for (const c of plan.conflictos) console.log(`  conflicto: ${c.clave} → ${c.motivo}`);

if (dryRun) {
  console.log('[kh13-importar] dry-run: no se escribió nada.');
  // T08: código de salida distingue escenarios para automatización.
  // 0 = éxito total, 10 = hay conflictos (no se puede importar sin resolver),
  // 11 = hay variantes (advertencia, no bloquea), 0 = solo omisiones (idempotente).
  if (plan.conflictos.length > 0) process.exit(10);
  if (plan.variantes.length > 0) process.exit(11);
  process.exit(0);
}
let creados = 0;
let fallos = 0;
for (const a of plan.crear) {
  // Solo siembra identidad; no crea revisiones ni publica (spec §9).
  await strapiCreate('articulos-editoriales', a)
    .then(() => { creados += 1; })
    .catch((e) => { fallos += 1; console.error(`  error ${a.clave}: ${e.message}`); });
}
console.log(`[kh13-importar] creados=${creados} fallos=${fallos}`);
console.log('[kh13-importar] listo.');
// T08: código de salida distingue escenarios para automatización.
// 0 = éxito total, 1 = fallos de escritura, 10 = conflictos sin resolver,
// 11 = variantes detectadas (advertencia).
if (fallos > 0) process.exit(1);
if (plan.conflictos.length > 0) process.exit(10);
if (plan.variantes.length > 0) process.exit(11);
process.exit(0);
