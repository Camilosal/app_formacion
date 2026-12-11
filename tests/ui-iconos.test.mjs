import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(appRoot, rel), 'utf8');
const CATEGORIAS = [
  'agroecologia-meliponicultura',
  'arquitectura-mobiliario-espacios',
  'cafe-gastronomia-origen',
  'turismo-hospitalidad-naturaleza',
  'tierras-finanzas-gestion-rural',
  'tecnologia-ia-sistemas',
];

function archivosAstro(dir, acumulado = []) {
  for (const entrada of readdirSync(join(appRoot, dir), { withFileTypes: true })) {
    const rel = `${dir}/${entrada.name}`;
    if (entrada.isDirectory()) archivosAstro(rel, acumulado);
    else if (entrada.name.endsWith('.astro')) acumulado.push(rel);
  }
  return acumulado;
}

const iconos = await import('../src/lib/ui-iconos.mjs').catch(() => ({}));
const ICONOS = iconos.ICONOS ?? {};
const icono = iconos.icono ?? (() => '');
const iconoCategoria = iconos.iconoCategoria ?? (() => '');

test('el registro entrega trazos de retícula 24 y no inventa iconos desconocidos', () => {
  const nombres = Object.keys(ICONOS);
  assert.ok(nombres.length >= 20, 'hay repertorio suficiente para encabezados y acciones');
  for (const [nombre, trazo] of Object.entries(ICONOS)) {
    assert.equal(typeof trazo, 'string', `${nombre} es dato de trazo`);
    assert.match(trazo, /^M[\d.]/, `${nombre} empieza en un punto de la retícula`);
    assert.doesNotMatch(trazo, /[<>"'&]/, `${nombre} no trae marcado suelto`);
  }
  assert.equal(icono('no_existe'), '', 'un nombre mal escrito no dibuja una caja vacía');
  assert.equal(icono('compartir'), ICONOS.compartir);
});

test('todo nombre de icono usado en el portal está registrado', () => {
  const usados = [];
  for (const archivo of archivosAstro('src')) {
    for (const coincidencia of read(archivo).matchAll(/<Icon\b[^>]*\bname="([a-z0-9_]+)"/g)) {
      usados.push([coincidencia[1], archivo]);
    }
  }
  assert.ok(usados.length >= 25, 'los títulos del portal van acompañados de iconos');
  const huerfanos = usados.filter(([nombre]) => !ICONOS[nombre]);
  assert.deepEqual(huerfanos, [], 'ningún encabezado pide un icono que no existe');
});

test('el registro no acumula trazos que ninguna pantalla pide', () => {
  // Un glifo sin consumidor no pesa en el bundle (Icon solo pinta el trazo pedido), pero engaña:
  // quien amplíe la ficha asume que esa forma ya está en uso y puede duplicarla con otro nombre.
  const pedidos = new Set([...CATEGORIAS, 'sin-categoria'].map(iconoCategoria));
  for (const archivo of archivosAstro('src')) {
    for (const coincidencia of read(archivo).matchAll(/<Icon\b[^>]*?\bname=(?:"([a-z0-9_]+)"|\{([^}]*)\})/g)) {
      if (coincidencia[1]) pedidos.add(coincidencia[1]);
      for (const literal of (coincidencia[2] || '').matchAll(/'([a-z0-9_]+)'/g)) pedidos.add(literal[1]);
    }
  }
  const sobrantes = Object.keys(ICONOS).filter((nombre) => !pedidos.has(nombre));
  assert.deepEqual(sobrantes, [], 'todo trazo registrado tiene una pantalla que lo dibuja');
});

test('las temáticas del catálogo tienen icono propio y caída segura', () => {
  // El mapeo entrega nombres: el que dibuja siempre es Icon, así que un slug nuevo no puede
  // terminar pintando una caja vacía ni un trazo suelto.
  assert.equal(iconoCategoria('agroecologia-meliponicultura'), 'hoja');
  assert.equal(iconoCategoria('arquitectura-mobiliario-espacios'), 'regla');
  assert.equal(iconoCategoria('cafe-gastronomia-origen'), 'taza');
  assert.equal(iconoCategoria('turismo-hospitalidad-naturaleza'), 'casa');
  assert.equal(iconoCategoria('tierras-finanzas-gestion-rural'), 'finanzas');
  assert.equal(iconoCategoria('tecnologia-ia-sistemas'), 'rayo');
  assert.equal(iconoCategoria('sin-categoria'), 'documento', 'sin categoría cae en el icono genérico');
  assert.equal(iconoCategoria(''), 'documento');
  for (const slug of [...CATEGORIAS, 'sin-categoria']) {
    assert.notEqual(icono(iconoCategoria(slug)), '', `${slug} aterriza en un trazo que existe`);
  }
});

test('Icon acepta nombre, sigue siendo decorativo y no pinta nada sin trazo', () => {
  const componente = read('src/components/ui/Icon.astro');
  assert.match(componente, /name/, 'el componente se usa por nombre registrado');
  assert.match(componente, /icono\(/, 'el trazo se resuelve en el registro compartido');
  assert.match(componente, /viewBox="0 0 24 24"/, 'la retícula y el trazo actual se conservan');
  assert.match(componente, /aria-hidden="true"/, 'el icono acompaña, nunca informa solo');
  assert.match(componente, /\{trazo && <svg/, 'sin trazo no se dibuja una caja vacía');
  assert.match(componente, /d=\{trazo\}/, 'el trazo llega desde el registro');
});

test('la ficha acompaña sus encabezados con iconos del registro', () => {
  const fichas = [
    'src/components/recurso/ResourceContents.astro',
    'src/components/recurso/ResourceAccessPanel.astro',
    'src/components/recurso/ResourceSharePanel.astro',
    'src/components/recurso/ResourceVersions.astro',
    'src/components/recurso/ResourceProvenance.astro',
    'src/components/recurso/ResourceCollectionsPanel.astro',
  ];
  for (const archivo of fichas) {
    const fuente = read(archivo);
    assert.match(fuente, /<Icon name="/, `${archivo} titula con icono`);
  }

  const contenidos = read('src/components/recurso/ResourceContents.astro');
  assert.equal((contenidos.match(/<Icon name="/g) || []).length >= 5, true, 'cada sección de la ficha tiene su icono');
  const acceso = read('src/components/recurso/ResourceAccessPanel.astro');
  assert.match(acceso, /<h2 id="access-title"[^>]*>\s*<Icon name="acceso"/, 'el encabezado de acceso abre con su icono');
  const compartir = read('src/components/recurso/ResourceSharePanel.astro');
  for (const nombre of ['whatsapp', 'correo', 'x', 'qr']) {
    assert.match(compartir, new RegExp(`<Icon name="${nombre}"`), `la acción ${nombre} se reconoce por su forma`);
  }
});

test('las páginas públicas usan iconos de línea en lugar de emojis en los encabezados', () => {
  const explorar = read('src/pages/explorar.astro');
  assert.match(explorar, /<h2 id=\{`grupo-\$\{grupo\.slug\}`\}[^>]*>[\s\S]{0,120}<Icon name=\{iconoCategoria\(grupo\.slug\)\}/, 'los grupos de categoría abren con icono');
  assert.doesNotMatch(explorar, /\{grupo\.icono\}/, 'el emoji deja de hacer de icono en el catálogo');
  assert.match(explorar, /<Icon name="filtro"/, 'filtrar se anuncia con su forma');

  for (const archivo of ['src/pages/portafolio/index.astro', 'src/pages/comunidad/index.astro', 'src/pages/mi-aprendizaje/index.astro']) {
    assert.match(read(archivo), /<Icon name="/, `${archivo} titula con icono`);
  }
});

test('el emoji de categoría se queda en el API y en los select, fuera del HTML público', () => {
  // `icono` es campo publicado: /api/public/programas y la integración de reservas lo entregan a
  // consumidores externos, así que no se retira por muy decorativo que parezca dentro del portal.
  for (const endpoint of ['src/pages/api/public/programas.ts', 'src/pages/api/integrations/reservas/mis-cursos.ts']) {
    assert.match(read(endpoint), /icono:\s*\w+\.icono/, `${endpoint} dejó de publicar el icono de categoría`);
  }

  // En el panel el emoji vive dentro de un <option>, donde un svg no se renderiza: ahí es útil.
  assert.match(read('src/components/operacion/studio/StudioFichaTab.astro'), /\{cat\.icono\} \{cat\.nombreCorto\}/, 'los select del Studio conservan su señal visual');

  const pintaEmoji = (fuente) => /\{(cat|categoria|grupo)\.icono\}/.test(fuente);
  assert.equal(pintaEmoji('<h2>{cat.icono} Café de origen</h2>'), true, 'el guard tiene dientes: detecta el emoji pintado');

  // Toda página pública pinta su encabezado con nombre de registro, no con el emoji del catálogo.
  for (const pagina of archivosAstro('src/pages').filter((rel) => !rel.startsWith('src/pages/operacion'))) {
    assert.equal(pintaEmoji(read(pagina)), false, `${pagina} vuelve a usar el emoji como icono`);
  }
});
