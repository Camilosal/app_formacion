import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const tokens = read(join('src', 'styles', 'tokens.css'));
const components = read(join('src', 'styles', 'components.css'));
const globalCss = read(join('src', 'styles', 'global.css'));

// Tope del clamp (o valor fijo) de un token de texto, en píxeles.
const tokenMaxPx = (name) => {
  const line = tokens.match(new RegExp(`${name}:\\s*([^;]+);`));
  assert.ok(line, `el token ${name} debe existir en tokens.css`);
  const value = line[1].trim();
  const parts = value.startsWith('clamp(') ? value.slice(6, -1).split(',').map((p) => p.trim()) : [value, value, value];
  const max = parts[parts.length - 1];
  const num = parseFloat(max);
  assert.ok(Number.isFinite(num), `${name} tiene un tope ilegible: ${max}`);
  return max.endsWith('rem') ? num * 16 : num;
};

const astroFiles = (() => {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(join(ROOT, dir))) {
      const rel = join(dir, entry);
      const abs = join(ROOT, rel);
      if (statSync(abs).isDirectory()) walk(rel);
      else if (entry.endsWith('.astro')) out.push(rel);
    }
  };
  walk(join('src', 'pages'));
  walk(join('src', 'components'));
  return out;
})();

const RAW_HEADING_SIZE = /\btext-(?:xs|sm|base|lg|xl|[2-6]xl)\b/;

test('la escala de texto cubre todo el rango que usan las utilidades de Tailwind', () => {
  for (const name of ['--text-lg', '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl', '--text-6xl']) {
    assert.ok(new RegExp(`${name}:`).test(tokens), `${name} debe definirse en tokens.css; si falta, Tailwind usa su valor estático y conviven dos escalas`);
  }
  const ladder = ['--text-lg', '--text-xl', '--text-2xl', '--text-3xl', '--text-4xl', '--text-5xl', '--text-6xl'].map(tokenMaxPx);
  for (let i = 1; i < ladder.length; i += 1) {
    assert.ok(ladder[i] > ladder[i - 1], `la escala debe ser monotónica: ${ladder[i - 1]}px no puede ser ≥ ${ladder[i]}px`);
  }
});

test('los topes de la escala son editoriales, no gigantes', () => {
  assert.ok(tokenMaxPx('--text-2xl') <= 26, '--text-2xl (títulos de sección) debe topar en 26px');
  assert.ok(tokenMaxPx('--text-3xl') <= 32, '--text-3xl (h1 de página) debe topar en 32px');
  assert.ok(tokenMaxPx('--text-5xl') <= 44, '--text-5xl (hero del home) debe topar en 44px');
  assert.ok(tokenMaxPx('--text-6xl') <= 48, '--text-6xl no puede pasar de 48px');
});

test('existen primitivas de título y consumen tokens, no valores sueltos', () => {
  for (const primitive of ['ui-display', 'ui-title', 'ui-section-title', 'ui-card-title']) {
    const rule = components.match(new RegExp(`\\.${primitive}\\s*\\{([^}]*)\\}`));
    assert.ok(rule, `.${primitive} debe definirse en components.css`);
    assert.match(rule[1], /font-size:\s*var\(--text-/, `.${primitive} debe tomar el tamaño de un token`);
    assert.match(rule[1], /line-height:/, `.${primitive} debe fijar el interlineado`);
    assert.match(rule[1], /font-weight:/, `.${primitive} debe fijar el peso`);
  }
});

test('ningún h1 del portal escribe su talla a mano', () => {
  const offenders = astroFiles
    .filter((rel) => [...read(rel).matchAll(/<h1\b[^>]*>/g)].some((m) => RAW_HEADING_SIZE.test(m[0])))
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(offenders, [], `h1 con utilidades de tamaño sueltas: ${offenders.join(', ')}`);
});

test('el h1 de página y el hero salen de las primitivas', () => {
  assert.match(read(join('src', 'components', 'ui', 'PageHeader.astro')), /class="ui-title/, 'PageHeader debe usar .ui-title');
  const hero = read(join('src', 'components', 'ui', 'Hero.astro'));
  assert.match(hero, /ui-display/, 'el hero compone su título con una primitiva, no con utilidades sueltas');
  assert.match(read(join('src', 'pages', 'index.astro')), /class="[^"]*ui-editorial/, 'el home titula con la primitiva editorial');
});

test('la serif se concentra en las primitivas y en el token del portal', () => {
  // La familia serif solo puede salir de var(--font-display) (vía primitiva o utilidad), nunca de una familia suelta.
  const offenders = astroFiles
    .filter((rel) => {
      const usos = [...read(rel).matchAll(/font-\[([^\]]+)\]/g)].map((m) => m[1].trim());
      return usos.some((u) => u !== 'var(--font-display)');
    })
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(offenders, [], 'toda serif debe tomar la familia de var(--font-display): ' + offenders.join(', '));
  const serifRules = [...components.matchAll(/\.([a-z-]+)\s*\{([^}]*)\}/g)].filter((m) => /font-family:\s*var\(--font-display\)/.test(m[2])).map((m) => m[1]);
  // Las tres primitivas serif de nacimiento, más `ui-title` serif sólo dentro del mini-hero. Antes esa
  // misma tipografía vivía en `.ui-mini-hero h1` (selector de etiqueta) y el barrido no la veía: al pasar
  // el anclaje a la primitiva, como exigen kh13-seo-navegacion y el propio contrato de h1 sin tallas a
  // mano, la regla pasa a ser visible para este guard. Se declara aquí en vez de ocultarla.
  assert.deepEqual(serifRules, ['ui-display', 'ui-editorial', 'ui-section-title', 'ui-title'], 'únicas primitivas serif autorizadas (centralizadas, no utilidades sueltas)');
  // Y para que la lista no sirva de salvoconducto: la primitiva base no puede volverse serif global.
  const tituloBase = components.match(/(^|\s)\.ui-title\s*\{([^}]*)\}/);
  assert.ok(tituloBase, '.ui-title debe definirse en components.css');
  assert.doesNotMatch(tituloBase[2], /font-family:/, 'la base de .ui-title no fija familia: el h1 de PageHeader sigue en sans');
  assert.match(components, /\.ui-mini-hero \.ui-title \{[^}]*font-family: var\(--font-display\)/, 'el serif del título de página entra sólo por la superficie del mini-hero');
  const editorial = astroFiles.filter((rel) => /\bui-editorial\b/.test(read(rel)));
  assert.deepEqual(editorial, [join('src', 'pages', 'index.astro')], 'solo el home usa la primitiva editorial');
});

test('el home usa la primitiva de sección para sus títulos de bloque', () => {
  const home = read(join('src', 'pages', 'index.astro'));
  const sueltos = [...home.matchAll(/<h2\b[^>]*>/g)].filter((m) => /text-2xl/.test(m[0])).map((m) => m[0]);
  assert.deepEqual(sueltos, [], 'los h2 de sección del home no fijan su talla con utilidades sueltas');
  assert.match(home, /<h2 class="[^"]*ui-editorial/, 'los títulos de bloque del home usan la primitiva editorial');
});

test('los estados vacíos de nivel página exponen un h1 con la primitiva', () => {
  const empty = read(join('src', 'components', 'ui', 'EmptyState.astro'));
  assert.doesNotMatch(empty, /<h[12][^>]*class="[^"]*\btext-(?:lg|xl|2xl|3xl)\b/, 'EmptyState no fija su talla a mano');
  assert.match(empty, /ui-card-title|ui-title/, 'EmptyState debe tomar la talla de una primitiva');
  assert.match(empty, /as\?:/, 'EmptyState debe poder promover su título a h1 cuando es el título de la página');

  const verificar = read(join('src', 'pages', 'verificar', '[codigo].astro'));
  assert.match(
    verificar,
    /<EmptyState[\s\S]{0,400}?as="h1"/,
    'la página de verificación sin resultado es nivel de página y necesita un h1 real',
  );
});

test('el tema de Tailwind se importa una sola vez', () => {
  const imports = (globalCss.match(/@import\s+["']tailwindcss["']/g) || []).length;
  assert.equal(imports, 0, 'global.css no debe importar tailwindcss: base.css ya es el punto único de entrada del tema');
  const base = read(join('src', 'styles', 'base.css'));
  assert.equal((base.match(/@import\s+["']tailwindcss["']/g) || []).length, 1, 'base.css debe importar tailwindcss exactamente una vez');
});
