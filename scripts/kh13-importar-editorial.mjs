#!/usr/bin/env node
// KH-13.1.05 — importador de semillas editoriales.
// --dry-run: solo imprime el informe. Sin flag: persiste solo la identidad
// (`estado_documento: 'activo'`), sin crear ni promover revisiones; nunca
// publica (spec §9, R20).
import fs from 'node:fs';
import { planImport } from '../src/lib/kh13-importar-core.mjs';
import { strapiCreate, strapiFetch } from '../src/lib/strapi.ts';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Uso: node scripts/kh13-importar-editorial.mjs <fixtures.json> [--dry-run]');
  process.exit(2);
}
const items = JSON.parse(fs.readFileSync(file, 'utf8'));
const existentesRes = await strapiFetch('articulos-editoriales', { pagination: { pageSize: 1000 } }).catch(() => ({ data: [] }));
const plan = planImport({ items, existentes: existentesRes.data || [] });

console.log(`[kh13-importar] crear=${plan.crear.length} omitir=${plan.omitir.length} conflictos=${plan.conflictos.length}`);
for (const c of plan.conflictos) console.log(`  conflicto: ${c.clave} → ${c.motivo}`);

if (dryRun) {
  console.log('[kh13-importar] dry-run: no se escribió nada.');
  process.exit(0);
}
for (const a of plan.crear) {
  // Solo siembra identidad; no crea revisiones ni publica (spec §9).
  await strapiCreate('articulos-editoriales', a).catch((e) => console.error(`  error ${a.clave}: ${e.message}`));
}
console.log('[kh13-importar] listo.');
