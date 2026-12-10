// HU-02-01 · Guarda de la generación de tokens: el CSS versionado tiene que ser el output
// determinista del JSON candidato del IDS, sin ciclos de alias, con el contraste AA medido y sin
// referencias huérfanas en el portal. Cada bloque tiene su control negativo: una guarda que no puede
// fallar no vale (PMR-02).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { execFileSync } from 'node:child_process';

import {
  IDS, IDS_JSON, OUT, SHA_JSON, RUNTIME, ALIAS, RECONCILIO, BLOQUES, EXTERNOS, MAPA,
  generar, resolver, medirContrastes, validarGrafo, validarDisposicion, referenciasHuérfanas,
} from '../scripts/ids-tokens.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const walk = (dir, exts, out = []) => {
  for (const entry of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, entry);
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, exts, out);
    else if (exts.some((e) => rel.endsWith(e))) out.push(rel);
  }
  return out;
};

// Solo las hojas que consumen estilos: ahí vive un var() sin dueño.
const HOJAS = walk(join('src', 'styles'), ['.css'])
  .concat(walk(join('src', 'components'), ['.astro']))
  .concat(walk(join('src', 'pages'), ['.astro']))
  .map((rel) => [rel, read(rel)]);

test('tokens.css es reproducible: la generación es idéntica byte a byte', () => {
  assert.equal(generar(), generar(), 'dos pasadas del generador no coinciden (hay estado o azar)');
  assert.equal(read(OUT), generar(), `${OUT} está rancio: corre node scripts/ids-tokens.mjs`);
  assert.doesNotMatch(generar(), /\d{4}-\d{2}-\d{2}/, 'la hoja generada no puede llevar fechas');
});

test('--check confirma el CSS versionado sin reescribirlo', () => {
  const salida = execFileSync(process.execPath, ['scripts/ids-tokens.mjs', '--check'], { cwd: ROOT, encoding: 'utf8' });
  assert.match(salida, /coincide con la generación determinista/);
  const mermado = generar().replace('--paper: #F5F3EB;', '--paper: #000000;');
  assert.notEqual(read(OUT), mermado, 'el control negativo no puede coincidir con la hoja versionada');
});

test('el grafo de alias no tiene ciclos y el resolver los detecta', () => {
  assert.deepEqual(validarGrafo(), [], 'tokens con referencia cíclica o bloque inconsistente');
  const ciclico = { '--a': 'var(--b)', '--b': 'var(--a)' };
  assert.throws(() => resolver('--a', ciclico), /ciclo de alias/, 'un grafo circular debe romperse, no resolver a undefined');
});

test('todo token del IDS tiene disposición y ningún diferido se queda sin causa', () => {
  assert.ok(Object.keys(IDS).length >= 90, `el JSON candidato se leía vacío: ${Object.keys(IDS).length} hojas`);
  assert.deepEqual(validarDisposicion(), [], 'tokens candidatos huérfanos o grupos diferidos sin justificación');
  const roto = { ...RECONCILIO };
  delete roto['primitive.weight'];
  assert.ok(validarDisposicion(IDS, roto).length > 0, 'retirar un grupo tiene que dejar de cubrir tokens');
  const sinCausa = { ...RECONCILIO, 'primitive.weight': ['diferido', ''] };
  assert.match(validarDisposicion(IDS, sinCausa).join('\n'), /diferido sin causa/);
});

test('el contraste AA queda medido sobre los valores generados', () => {
  const pares = medirContrastes();
  const fallan = pares.filter((p) => !p.ok);
  assert.deepEqual(fallan, [], `pares por debajo del umbral: ${fallan.map((f) => `${f.fg}/${f.bg}=${f.valor}`).join(', ')}`);
  const alterado = { ...MAPA, '--color-text-muted': '#c9d1cb' };
  assert.ok(medirContrastes(alterado).some((p) => !p.ok), 'una paleta ilegible tiene que romper la guarda');
});

test('el límite de un control cumple 3:1 y no se confunde con el separador decorativo', () => {
  // Este par es el defecto real que encontró la reconciliación: con la paleta anterior,
  // --color-border daba 1.24:1 sobre la hoja.
  assert.ok('--color-border-control' in RUNTIME, 'los controles necesitan un borde propio');
  const control = medirContrastes().filter((p) => p.fg === '--color-border-control');
  assert.equal(control.length, 2, 'el borde de control se mide contra la hoja y contra su propio fondo');
  assert.ok(control.every((p) => p.valor >= 3), `borde de control por debajo de WCAG 1.4.11: ${JSON.stringify(control)}`);
  assert.match(
    read(join('src', 'styles', 'components.css')),
    /\.ui-control\s*\{[^}]*border:\s*1px solid var\(--color-border-control\)/,
    '.ui-control debe delimitarse con el token de control',
  );
});

test('ningún var() del portal queda sin dueño', () => {
  const huerfanas = referenciasHuérfanas(HOJAS);
  assert.deepEqual([...huerfanas], [], `tokens referenciados y nunca declarados: ${[...huerfanas].join(', ')}`);
  const inventada = [['src/components/x.astro', '.a { color: var(--no-existe-en-ningun-lado) }']];
  assert.ok(huerfanas.size === 0 && referenciasHuérfanas(inventada).has('--no-existe-en-ningun-lado'),
    'una referencia inexistente tiene que reportarse');
});

test('la hoja generada es compatible con Tailwind v4: custom properties en :root', () => {
  const css = read(OUT);
  assert.match(css, /^:root \{/m, 'los tokens tienen que vivir en :root');
  assert.doesNotMatch(css, /@(apply|media|keyframes|layer)\b/, 'tokens.css no puede contener reglas de componente ni at-rules');
  assert.doesNotMatch(css, /\btheme\(|\$\{/, 'nada de sintaxis de config ni plantillas sin resolver');
  const lineas = css.split('\n').filter((l) => /^\s*--[a-z0-9-]+:/.test(l));
  assert.ok(lineas.every((l) => /;\s*(\/\*.*\*\/)?\s*$/.test(l)), `declaración mal cerrada: ${lineas.find((l) => !/;\s*$/.test(l))}`);
  // Los custom properties se heredan sin configuración: Tailwind los consume vía arbitrary values.
  assert.match(read(join('src', 'styles', 'global.css')), /@import ["']\.\/tokens\.css["']/);
  assert.match(read(join('src', 'styles', 'base.css')), /@import ["']\.\/tokens\.css["']/);
});

test('la capa semántica resuelve a color y no se filtra la primitiva a los componentes', () => {
  const semantica = Object.keys(MAPA).filter((t) => /^--(color|surface|control|focus|action)/.test(t));
  assert.ok(semantica.length >= 25, 'la capa semántica tiene que ser la superficie de trabajo de los componentes');
  for (const token of semantica) {
    const valor = resolver(token);
    if (valor === null) { assert.ok(EXTERNOS.has(token) || /var\(--brand|var\(--focus/.test(String(MAPA[token])), `${token} depende de un externo sin respaldo`); continue; }
    assert.ok(typeof valor === 'string' && valor !== token, `${token} no resuelve`);
  }
  // tokens.css es la capa donde las primitivas se definen y se entrecruzan: ahí sí pueden nombrarse.
  const consumidoras = HOJAS.filter(([rel]) => !rel.endsWith('tokens.css'));
  const primitivasUsadas = consumidoras.filter(([, txt]) => /var\(--(forest|clay|ink|paper)(-?\d*)?\)/.test(txt));
  assert.deepEqual(primitivasUsadas.map(([rel]) => relative(ROOT, join(ROOT, rel))), [],
    'los componentes deben consumir la capa semántica, no la primitiva');
});

test('ninguna familia de tokens se activa en silencio', () => {
  const emitidos = new Set(BLOQUES.flatMap(([, nombres]) => nombres));
  for (const alias of ALIAS) assert.ok(emitidos.has(alias[0]), `alias declarado pero no emitido: ${alias[0]}`);
  for (const nombre of Object.keys(RUNTIME)) assert.ok(emitidos.has(nombre), `token de runtime con valor pinned y fuera de la hoja: ${nombre}`);
  assert.equal(emitidos.size, Object.keys(RUNTIME).length + ALIAS.length, 'la hoja emite tokens duplicados o de más');
  assert.match(read(OUT), new RegExp(`sha256 ${SHA_JSON}`), 'la hoja generada debe citar la fuente del IDS');
});
