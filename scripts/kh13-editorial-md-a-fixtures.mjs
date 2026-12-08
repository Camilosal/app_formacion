#!/usr/bin/env node
// KH-13.10 — convertidor de contenidos editoriales markdown → payloads de importación.
//
// Lee los 169 markdown de docs/kh-13/contenidos/{ayuda,confianza,institucional,glosario}/
// y produce dos salidas:
//   articulos.json  — identidad editorial, formato de tests/fixtures/kh13-articulos.json,
//                     apto para scripts/kh13-importar-editorial.mjs (solo siembra identidad).
//   revisiones.json — cargas útiles de revision-articulo (numero, titulo, resumen, cuerpo,
//                     fuentes_json) para el paso de publicación, que exige token editorial.
//
// El paso de publicación NUNCA ocurre aquí (spec §9: el importador no publica). Este script
// solo traduce y valida; no escribe en Strapi.
//
// Uso:
//   node scripts/kh13-editorial-md-a-fixtures.mjs [--dry-run] [--out-dir <dir>]
//   --dry-run   valida y reporta sin escribir archivos
//   --out-dir   directorio de salida (default: docs/kh-13/importacion)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarClaveEditorial, canonizarClaveEditorial } from '../src/lib/kh13-editorial-taxonomia.mjs';

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CONTENIDOS = path.join(appRoot, 'docs/kh-13/contenidos');
const FAMILIAS_DISCO = ['ayuda', 'confianza', 'institucional', 'glosario'];

// carpeta en disco -> familia editorial de Strapi. 'confianza' se publica como 'politica'
// (el enum de articulo-editorial no admite 'confianza'; ver 09-diseno-tecnico-minimo).
const FAMILIA_A_ENUM = {
  ayuda: 'ayuda',
  confianza: 'politica',
  institucional: 'institucional',
  glosario: 'glosario',
};

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const outDirIdx = args.indexOf('--out-dir');
const outDir = outDirIdx >= 0
  ? path.resolve(appRoot, args[outDirIdx + 1] || 'docs/kh-13/importacion')
  : path.join(appRoot, 'docs/kh-13/importacion');

// --- frontmatter mínimo: `clave: valor` por línea, con comillas y arrays ---
function parseFrontmatter(raw) {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: null, body: raw };
  const data = {};
  for (const linea of m[1].split(/\r?\n/)) {
    const kv = linea.match(/^([a-z_]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (v.startsWith('[') && v.endsWith(']')) {
      v = v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean);
    } else if (
      (v.startsWith('"') && v.endsWith('"')) ||
      (v.startsWith("'") && v.endsWith("'"))
    ) {
      v = v.slice(1, -1);
    }
    data[kv[1]] = v;
  }
  return { data, body: raw.slice(m[0].length) };
}

// resumen = primer párrafo del cuerpo sin sintaxis markdown. Si el documento arranca
// con listas o subtítulos sin prosa (p. ej. AY-45), cae al primer contenido útil y,
// en último extremo, al título: un resumen vacío no puede ser aprobado.
function extraerResumen(body, titulo = '') {
  const lineas = body.split(/\r?\n/);
  const parrafo = [];
  const primerContenido = [];
  for (const l of lineas) {
    const t = l.trim();
    if (!t) { if (parrafo.length) break; continue; }
    if (/^#{1,6}\s/.test(t)) { if (parrafo.length) break; continue; }
    const limpio = t.replace(/^[-*+]\s+/, '').replace(/^\d+\.\s+/, '').replace(/^>\s+/, '');
    if (/^[-*+>|]/.test(t) || /^\d+\.\s/.test(t) || /^\|?\s*:?-{2,}/.test(t)) {
      if (!primerContenido.length && !/^[|>]/.test(t) && !/^\|?\s*:?-{2,}/.test(t)) primerContenido.push(limpio);
      if (parrafo.length) break;
      continue;
    }
    if (!primerContenido.length) primerContenido.push(limpio);
    parrafo.push(limpio);
    if (parrafo.join(' ').length > 280) break;
  }
  const fuente = parrafo.length ? parrafo : primerContenido;
  const limpio = fuente
    .join(' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#]/g, '')
    .trim()
    .slice(0, 400);
  return limpio || titulo.slice(0, 400);
}

// referencias cruzadas del cuerpo -> trazabilidad en fuentes_json
// Se reconocen la ruta directa `/<familia>/<slug>` y la canónica anidada del glosario
// `/ayuda/glosario/<slug>`: tras el defecto 12 los enlaces del corpus usan esa forma, y una
// expresión que solo aceptaba un segmento perdía la relación sin avisar.
const RUTA_REFERENCIA = /\[([^\]]+)\]\(\/((?:ayuda\/glosario|(?:ayuda|confianza|nosotros|glosario))\/[a-z0-9-]+)\/?\)/g;
function familiaYSlug(ruta) {
  const partes = ruta.split('/');
  if (partes[0] === 'ayuda' && partes[1] === 'glosario') return ['glosario', partes[2]];
  if (partes[0] === 'nosotros') return ['institucional', partes[1]];
  return [partes[0], partes[1]];
}
function extraerReferencias(body) {
  const refs = new Map();
  let m;
  RUTA_REFERENCIA.lastIndex = 0;
  while ((m = RUTA_REFERENCIA.exec(body)) !== null) {
    const [familia, slug] = familiaYSlug(m[2]);
    if (!familia || !slug) continue;
    const key = `${familia}/${slug}`;
    if (!refs.has(key)) refs.set(key, { familia, slug, etiqueta: m[1] });
  }
  return [...refs.values()];
}

// --- recorrido y validación ---
const articulos = [];
const revisiones = [];
const errores = [];
const slugsPorFamilia = new Map();
const clavesVistas = new Map();

for (const dir of FAMILIAS_DISCO) {
  const full = path.join(CONTENIDOS, dir);
  if (!fs.existsSync(full)) { errores.push(`falta directorio ${dir}`); continue; }
  const enumFamilia = FAMILIA_A_ENUM[dir];
  for (const archivo of fs.readdirSync(full).sort()) {
    if (!archivo.endsWith('.md')) continue;
    const ruta = path.join(full, archivo);
    const raw = fs.readFileSync(ruta, 'utf8');
    const { data, body } = parseFrontmatter(raw);
    if (!data) { errores.push(`${archivo}: sin frontmatter`); continue; }

    const id = String(data.id || '').trim();
    const clave = id;
    const titulo = String(data.titulo || '').trim();
    const slug = String(data.slug || '').trim();
    const familiaDisco = String(data.familia || '').trim();

    // 1. clave válida y prefijo coherente con la familia del enum
    const v = validarClaveEditorial(clave, enumFamilia);
    if (!v.ok) { errores.push(`${archivo}: ${v.error}`); continue; }

    // 2. familia declarada = enum esperado para la carpeta ('confianza' declara 'politica')
    if (familiaDisco !== enumFamilia) {
      errores.push(`${archivo}: familia declarada "${familiaDisco}" != enum "${enumFamilia}" para la carpeta ${dir}`);
      continue;
    }

    // 3. slug acorde al formato Strapi
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      errores.push(`${archivo}: slug "${slug}" no cumple ^[a-z0-9]+(-[a-z0-9]+)*$`);
      continue;
    }

    // 4. unicidad de clave (identidad canónica) y de slug por familia
    const canon = canonizarClaveEditorial(clave);
    if (clavesVistas.has(canon)) {
      errores.push(`${archivo}: clave canónica ${canon} repetida (también en ${clavesVistas.get(canon)})`);
      continue;
    }
    clavesVistas.set(canon, archivo);
    const mapaSlugs = slugsPorFamilia.get(enumFamilia) || new Map();
    if (mapaSlugs.has(slug)) {
      errores.push(`${archivo}: slug "${slug}" repetido en ${enumFamilia} (también en ${mapaSlugs.get(slug)})`);
      continue;
    }
    mapaSlugs.set(slug, archivo);
    slugsPorFamilia.set(enumFamilia, mapaSlugs);

    // 5. título presente
    if (!titulo) { errores.push(`${archivo}: sin titulo`); continue; }

    articulos.push({
      clave: v.clave,
      familia: enumFamilia,
      idioma: 'es',
      titulo,
      slug,
    });

    revisiones.push({
      clave: v.clave,
      numero: 1,
      titulo,
      resumen: extraerResumen(body, titulo),
      cuerpo: body.trim(),
      fuentes_json: extraerReferencias(body),
      autor: 'produccion-editorial-kh13',
    });
  }
}

// --- informe ---
const porFamilia = {};
for (const a of articulos) porFamilia[a.familia] = (porFamilia[a.familia] || 0) + 1;

console.log('=== KH-13 convertidor markdown → fixtures ===');
console.log(`artículos válidos : ${articulos.length}`);
console.log(`por familia       : ${Object.entries(porFamilia).map(([k, v]) => `${k}=${v}`).join(' ')}`);
console.log(`revisiones        : ${revisiones.length}`);
console.log(`errores           : ${errores.length}`);
if (errores.length) {
  console.log('\n-- errores --');
  for (const e of errores) console.log('  ✗', e);
}

if (dryRun) {
  console.log('\n[dry-run] no se escribió ningún archivo.');
  process.exit(errores.length ? 1 : 0);
}

if (errores.length) {
  console.error('\nNo se generó salida: corrija los errores antes de importar.');
  process.exit(1);
}

fs.mkdirSync(outDir, { recursive: true });
const rutaArticulos = path.join(outDir, 'articulos.json');
const rutaRevisiones = path.join(outDir, 'revisiones.json');
fs.writeFileSync(rutaArticulos, JSON.stringify(articulos, null, 2) + '\n', 'utf8');
fs.writeFileSync(rutaRevisiones, JSON.stringify(revisiones, null, 2) + '\n', 'utf8');
console.log(`\nescrito: ${path.relative(appRoot, rutaArticulos)}`);
console.log(`escrito: ${path.relative(appRoot, rutaRevisiones)}`);
console.log('\nSiguiente paso (requiere token editorial):');
console.log(`  node scripts/kh13-importar-editorial.mjs ${path.relative(appRoot, rutaArticulos)} --dry-run`);
