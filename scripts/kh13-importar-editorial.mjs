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

// El fallback deja funcionar el dry-run sin Strapi (brief), pero una lectura
// fallida se avisa: sin él, `omitir=0` se leería como corpus vacío (R21).
let fetchFailed = false;
const existentesRes = await strapiFetch('articulos-editoriales', { pagination: { pageSize: 1000 } })
  .catch(() => { fetchFailed = true; return { data: [] }; });
const existentes = existentesRes.data || [];
if (fetchFailed) {
  console.log('[kh13-importar] AVISO: no se pudieron leer los artículos existentes; el informe de omitir no es fiable');
}
// Strapi recorta el pageSize a su maxLimit (200, strapi/config/api.ts); si el
// corpus es mayor, la idempotencia solo cubre la primera página (R22).
const total = existentesRes?.meta?.pagination?.total;
if (typeof total === 'number' && total > existentes.length) {
  console.log(`[kh13-importar] AVISO: el corpus tiene ${total} artículos; solo se compararon ${existentes.length} (idempotencia parcial)`);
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
// Salida 1 si el corpus no quedó como se pidió; sin process.exit para que
// stdout desague (R23).
process.exitCode = fallos > 0 ? 1 : 0;
