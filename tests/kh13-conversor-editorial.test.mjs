import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { planImport } from '../src/lib/kh13-importar-core.mjs';

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(appRoot, 'scripts/kh13-editorial-md-a-fixtures.mjs');

// El enum de articulo-editorial es la autoridad: 'confianza' no existe ahí.
const ENUM_STRAPI = ['ayuda', 'institucional', 'glosario', 'politica', 'novedad'];
const FAMILIAS_ESPERADAS = { ayuda: 107, politica: 12, institucional: 15, glosario: 35 };

function convertir() {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh13-fixtures-'));
  const stdout = execFileSync(process.execPath, [SCRIPT, '--out-dir', outDir], { encoding: 'utf8' });
  const articulos = JSON.parse(fs.readFileSync(path.join(outDir, 'articulos.json'), 'utf8'));
  const revisiones = JSON.parse(fs.readFileSync(path.join(outDir, 'revisiones.json'), 'utf8'));
  fs.rmSync(outDir, { recursive: true, force: true });
  return { stdout, articulos, revisiones };
}

test('convierte los 169 contenidos sin errores y con el desglose MMC', () => {
  const { stdout, articulos } = convertir();
  assert.match(stdout, /errores\s+:\s+0/);
  assert.equal(articulos.length, 169);
  const porFamilia = {};
  for (const a of articulos) porFamilia[a.familia] = (porFamilia[a.familia] || 0) + 1;
  assert.deepEqual(porFamilia, FAMILIAS_ESPERADAS);
});

test('los fixtures son aptos para planImport: todo se crea, nada se publica', () => {
  const { articulos } = convertir();
  const plan = planImport({ items: articulos, existentes: [] });
  assert.equal(plan.conflictos.length, 0, JSON.stringify(plan.conflictos.slice(0, 3)));
  assert.equal(plan.variantes.length, 0, JSON.stringify(plan.variantes.slice(0, 3)));
  assert.equal(plan.omitir.length, 0);
  assert.equal(plan.crear.length, 169);
  assert.ok(plan.crear.every((x) => x.estado_documento === 'activo'));
  assert.ok(plan.crear.every((x) => x.estado_documento !== 'publicada'));
});

test('toda familia declarada existe en el enum de articulo-editorial', () => {
  const { articulos } = convertir();
  for (const a of articulos) {
    assert.ok(ENUM_STRAPI.includes(a.familia), `familia inválida para Strapi: ${a.familia} (${a.clave})`);
  }
});

test('slug cumple el formato uid de Strapi y es único dentro de su familia', () => {
  const { articulos } = convertir();
  const vistos = new Map();
  for (const a of articulos) {
    assert.match(a.slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `slug malformado: ${a.slug}`);
    const k = `${a.familia}/${a.slug}`;
    assert.ok(!vistos.has(k), `slug repetido en ${a.familia}: ${a.slug} (${a.clave} y ${vistos.get(k)})`);
    vistos.set(k, a.clave);
  }
});

test('cada revisión lleva cuerpo, resumen y número, sin estado publicado', () => {
  const { revisiones } = convertir();
  assert.equal(revisiones.length, 169);
  for (const r of revisiones) {
    assert.equal(r.numero, 1);
    assert.ok(typeof r.cuerpo === 'string' && r.cuerpo.trim().length > 0, `cuerpo vacío en ${r.clave}`);
    assert.ok(typeof r.resumen === 'string' && r.resumen.length > 0, `resumen vacío en ${r.clave}`);
    assert.ok(Array.isArray(r.fuentes_json), `fuentes_json no es array en ${r.clave}`);
    assert.ok(!('estado' in r) || r.estado === 'borrador', `estado no inicial en ${r.clave}`);
  }
});

test('dry-run no escribe archivos y sale con 0 cuando no hay errores', () => {
  const outDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kh13-dry-'));
  const stdout = execFileSync(process.execPath, [SCRIPT, '--dry-run', '--out-dir', outDir], { encoding: 'utf8' });
  assert.match(stdout, /\[dry-run\] no se escribió ningún archivo/);
  assert.equal(fs.readdirSync(outDir).length, 0);
  fs.rmSync(outDir, { recursive: true, force: true });
});
