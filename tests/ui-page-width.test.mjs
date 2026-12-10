import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const walk = (dir, out = []) => {
  for (const entry of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, entry);
    const abs = join(ROOT, rel);
    if (statSync(abs).isDirectory()) walk(rel, out);
    else if (abs.endsWith('.astro')) out.push(rel);
  }
  return out;
};

// Las páginas que solo redirigen no tienen hoja y quedan fuera del contrato.
const REDIRECT_ONLY_PAGES = new Set([
  join('src', 'pages', 'auth', 'sso.astro'),
  join('src', 'pages', 'auth', 'magic.astro'),
  join('src', 'pages', 'mis-cursos.astro'),
  join('src', 'pages', 'go', '[slug].astro'),
]);

const contentPages = walk(join('src', 'pages')).filter(
  (rel) => !rel.split(/[\\/]/).includes('api') && !REDIRECT_ONLY_PAGES.has(rel),
);
const componentFiles = walk(join('src', 'components'));

test('el ancho de hoja canónico vive en un token semántico', () => {
  const tokens = read(join('src', 'styles', 'tokens.css'));
  const page = tokens.match(/--container-page:\s*([^;]+);/);
  assert.ok(page, 'tokens.css debe definir --container-page');
  // IC-UX-004 v0.1.0, grilla para viewport ≥1280: «Contenedor máximo 1360 px» = 85rem. Se comparaba este
  // token contra --container-xl (76rem) mientras el home aún se anchaba en ese peldaño; hoy el home usa
  // <Container> sin `size`, que resuelve en --container-page, así que la igualdad cotejaba dos tokens y
  // no el ancho de la página. Medido en Chromium a 1440 px: /, /ayuda y /explorar dan 1360 px.
  assert.equal(page[1].trim(), '85rem', '--container-page debe ser el contenedor máximo del IDS (1360 px)');
  const copias = [...tokens.matchAll(/:\s*85rem\b/g)].length;
  assert.equal(copias, 1, 'el ancho de hoja no puede quedar duplicado en otro token');
  const duras = [...contentPages, ...componentFiles]
    .filter((rel) => /max-w-\[\s*(?:1360px|85rem)/.test(read(rel)))
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(duras, [], `hojas que fijan el ancho de la página a mano en vez de tomar el token: ${duras.join(', ')}`);
});

test('ui-container y Container usan el ancho de hoja canónico por defecto', () => {
  assert.match(
    read(join('src', 'styles', 'components.css')),
    /\.ui-container\s*\{[^}]*max-width:\s*var\(--container-page\)/,
    '.ui-container debe resolverse en --container-page',
  );
  const container = read(join('src', 'components', 'ui', 'Container.astro'));
  const sizes = container.match(/const sizes = \{([^}]*)\}/);
  assert.ok(sizes, 'Container.astro debe declarar su mapa de tamaños');
  assert.match(sizes[1], /page:\s*'var\(--container-page\)'/, 'Container debe exponer el tamaño "page"');
  assert.match(container, /size\s*=\s*'page'/, "el tamaño por defecto de Container debe ser 'page'");
});

test('ninguna hoja fija su ancho con utilidades de marco de Tailwind', () => {
  const offenders = [...contentPages, ...componentFiles]
    .filter((rel) => /max-w-(4xl|5xl|6xl|7xl)\b/.test(read(rel)))
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(offenders, [], `páginas/componentes con ancho propio en lugar de <Container>: ${offenders.join(', ')}`);
});

test('las páginas no reducen el ancho de hoja con size="lg" o size="xl"', () => {
  const offenders = contentPages
    .filter((rel) => /<Container\b[^>]*\bsize="(lg|xl)"/.test(read(rel)))
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(offenders, [], `hojas más estrechas que la página de inicio: ${offenders.join(', ')}`);
});

test('toda hoja con contenido usa el Container canónico', () => {
  const offenders = contentPages
    .filter((rel) => !/import Container from /.test(read(rel)))
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(offenders, [], `páginas sin importación de Container: ${offenders.join(', ')}`);
});
