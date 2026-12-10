// KH-UX: la página /explorar se simplifica.
// Contrato: la barra lateral solo ofrece tipo de recurso, necesidad y contexto (con tooltip
// accesible); la búsqueda pasa a una barra centrada bajo el hero; el cinturón de temáticas se
// sustituye por resultados agrupados por categoría. Los parámetros retirados como controles
// siguen siendo válidos en la URL (enlaces profundos y contratos de API intactos).
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { agruparPorCategoria } from '../src/lib/kh-catalog-core.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (relative) => fs.readFileSync(join(appRoot, relative), 'utf8');

const page = read('src/pages/explorar.astro');
const filterForm = read('src/components/recurso/CatalogFilterForm.astro');
const componentsCss = read('src/styles/components.css');

const item = (slug, nombreCorto, titulo) => ({ slug, titulo, categoria: slug ? { slug, nombreCorto, nombre: nombreCorto } : null });

test('agruparPorCategoria respeta el orden del catálogo, omite grupos vacíos y deja lo sin categoría al final', () => {
  const grupos = agruparPorCategoria([
    item('arquitectura-mobiliario-espacios', 'Arquitectura y Mobiliario', 'b'),
    item('cafe-gastronomia-origen', 'Café y Origen', 'c'),
    item('arquitectura-mobiliario-espacios', 'Arquitectura y Mobiliario', 'a'),
    item(null, null, 'huerfano'),
  ]);

  assert.deepEqual(grupos.map((g) => g.slug), ['arquitectura-mobiliario-espacios', 'cafe-gastronomia-origen', 'sin-categoria'], 'los grupos vacíos no se renderizan');
  assert.equal(grupos[0].slug, 'arquitectura-mobiliario-espacios');
  assert.deepEqual(grupos[0].items.map((r) => r.titulo), ['b', 'a'], 'conserva el orden interno recibido');
  assert.equal(grupos[0].total, 2);
  assert.equal(grupos.at(-1).slug, 'sin-categoria');
  assert.equal(grupos.at(-1).nombreCorto, 'Sin categoría');
  assert.equal(grupos.at(-1).total, 1);
});

test('agruparPorCategoria con lista vacía no inventa grupos', () => {
  assert.deepEqual(agruparPorCategoria([]), []);
});

test('la barra lateral de filtros solo ofrece tipo de recurso, necesidad y contexto', () => {
  const controls = [...filterForm.matchAll(/select\('([a-z]+)'/g)].map((match) => match[1]).sort();
  assert.deepEqual(controls, ['contexto', 'momento', 'tipo'], `solo tres controles visibles, se encontró: ${controls.join(', ')}`);

  for (const retirado of ['marca', 'modalidad', 'acceso', 'disponibilidad', 'objetivo']) {
    assert.doesNotMatch(filterForm, new RegExp(`select\\('${retirado}'`), `${retirado} dejó de ser un control de la barra lateral`);
  }

  const visibles = [...filterForm.matchAll(/<input\b[^>]*>/g)].filter((match) => !/type="hidden"/.test(match[0]));
  assert.equal(visibles.length, 0, 'la barra lateral no añade campos visibles además de los tres select');
  assert.doesNotMatch(filterForm, /type="search"/, 'la búsqueda dejó de vivir en la barra lateral');
});

test('contexto explica qué clasifica con un tooltip activable por cursor y por teclado', () => {
  assert.match(filterForm, /aria-describedby=/, 'el disparador del tooltip referencia su descripción');
  assert.match(filterForm, /role="tooltip"/, 'el texto explicativo usa el rol tooltip');
  assert.match(filterForm, /data-ui-tooltip/, 'el disparador se marca para el CSS del tooltip');

  const hover = componentsCss.match(/\.ui-field:has\(\.ui-tooltip-trigger:hover\)[^{]*\{([^}]*)\}/);
  const focus = componentsCss.match(/\.ui-field:has\(\.ui-tooltip-trigger:focus-visible\)[^{]*\{([^}]*)\}/);
  assert.ok(hover, 'el tooltip se muestra al señalar el icono');
  assert.ok(focus, 'y también al recibir foco de teclado');
  assert.match(hover[1], /display: block/, 'el hover revela la descripción');
  assert.match(focus[1], /display: block/, 'el foco revela la descripción');
  assert.match(componentsCss, /\.ui-tooltip \{[^}]*display: none/, 'por defecto está oculto (no es texto siempre visible)');
});

test('explorar concentra la búsqueda en la barra de filtros y retira el cinturón de temáticas', () => {
  assert.doesNotMatch(page, /Temáticas del catálogo/, 'el cinturón de chips de temas desaparece');
  assert.doesNotMatch(page, /CATEGORIAS_MARKETPLACE\.map/, 'la categoría dejó de renderizarse como filtro horizontal en la página');

  const search = page.match(/<form[^>]*method="get"[^>]*>[\s\S]*?name="q"[\s\S]*?<\/form>/);
  assert.ok(search, 'debe existir un único formulario de búsqueda GET');
  assert.match(search[0], /Buscar en el catálogo/, 'la búsqueda vive en la barra de filtros');
  assert.match(search[0], /type="submit"|<button/, 'con su control de aplicación');

  // El hero ya no aloja un buscador propio: el único input de búsqueda es el de la barra de filtros.
  const hero = page.slice(0, page.indexOf('<!-- Tabs'));
  assert.doesNotMatch(hero, /type="search"/, 'el hero no repite la barra de búsqueda');
});

test('explorar agrupa los recursos por categoría con su encabezado', () => {
  assert.match(page, /agruparPorCategoria\(/, 'la agrupación viene del core del catálogo');
  assert.match(page, /<h2[^>]*ui-section-title/, 'cada grupo expone un encabezado con la tipografía de sección');
  assert.match(page, /grupo\.items\.map/, 'las tarjetas se renderizan dentro de su grupo');
  assert.match(page, /<ResourceTileCard/, 'cada recurso del grupo se renderiza como tarjeta compacta que abre su ficha (modelo del home)');
});

test('el texto de ayuda de los campos usa un token legible en lugar del gris del navegador', () => {
  assert.match(componentsCss, /\.ui-control::placeholder \{[^}]*color: var\(--color-text-muted\)/, 'el placeholder se apoya en el token de texto suave (5.5:1 sobre blanco)');
});

test('los parámetros retirados como control siguen filtrando y siguen siendo retirables', () => {
  for (const key of ['marca', 'modalidad', 'acceso', 'disponibilidad', 'objetivo', 'categoria']) {
    assert.ok(page.includes(`'${key}'`), `${key} sigue entrando en el contrato de query de /explorar`);
    assert.match(page, new RegExp(`${key}: '[A-ZÁÉÍÓÚ]`), `${key} conserva etiqueta en los chips de filtros activos`);
  }
  assert.match(page, /filterPublicResources\(allItems, values\)/, 'el filtrado sigue delegando en el core sin recortar parámetros');
});

test('el tooltip se despliega dentro del campo y no se dibuja encima de otros controles', () => {
  assert.match(filterForm, /<div class="ui-field">/, 'el contenedor del campo es la referencia del tooltip');
  assert.match(filterForm, /<\/select>\$\{help \? panel\(key, help\)/, 'el panel va después del select, para empujar el campo en lugar de taparlo');
  assert.doesNotMatch(componentsCss, /\.ui-tooltip \{[^}]*position: absolute/, 'ningún tooltip queda flotando sobre el catálogo');
});
