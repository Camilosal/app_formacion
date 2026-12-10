// HU-02-02 · Guarda de marca y tipografía: el portal se nombra igual en título, encabezado, pie,
// login y operación; la marca legal se preserva; y las familias del rediseño viajan auto-alojadas
// (OFL, subconjunto latin): nada de CDNs ni de @font-face que no exista en public/fonts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const NOMBRE = 'Iwagé Conocimiento';

// El correo transaccional es un área pendiente de lanzamiento (recuperación del correo de bienvenida):
// su marca se unifica con ese tramo, no aquí. Fuera de esa lista, nadie puede nombrar el portal a mano.
const PERMITIDO = ['src/lib/correo.ts'];

const walk = (dir, exts, out = []) => {
  for (const entry of readdirSync(join(ROOT, dir))) {
    const rel = join(dir, entry);
    if (statSync(join(ROOT, rel)).isDirectory()) walk(rel, exts, out);
    else if (exts.some((e) => rel.endsWith(e))) out.push(rel);
  }
  return out;
};

const FUENTES = walk('src', ['.astro', '.ts', '.mjs', '.css']);

function desalineados(textos, viejo = 'Formación Hub') {
  return textos.filter(([rel, txt]) => !PERMITIDO.includes(rel) && txt.includes(viejo)).map(([rel]) => rel);
}

test('el nombre del portal vive en una sola fuente', async () => {
  const mod = await import('../src/lib/marca-producto.mjs');
  assert.equal(mod.NOMBRE_PRODUCTO, NOMBRE);
  assert.equal(mod.MARCA_LEGAL, 'Iwagé', 'la marca legal no se borra del vocabulario del producto');
  assert.match(mod.TITULO_PORTAL, new RegExp(NOMBRE));
  assert.equal(mod.nombreDeMarca({ nombre: 'Biocorral' }), 'Biocorral', 'la sub-marca del registro manda');
  assert.equal(mod.nombreDeMarca({ slug: 'café-iwagé' }), 'café-iwagé');
  assert.equal(mod.nombreDeMarca(null), NOMBRE);
  assert.equal(mod.tituloDePagina('Explorar'), `Explorar · ${NOMBRE}`);
  assert.equal(mod.tituloDePagina(`Catálogo · ${NOMBRE}`), `Catálogo · ${NOMBRE}`, 'no puede duplicar el producto en el título');
});

test('ninguna página, componente ni librería sirve el nombre antiguo', () => {
  const textos = FUENTES.map((rel) => [rel, read(rel)]);
  assert.deepEqual(desalineados(textos), [], 'quedan referencias a "Formación Hub" fuera del correo');
  // Control negativo: el detector tiene que encender con el nombre antiguo.
  assert.deepEqual(desalineados([['src/pages/x.astro', '<title>Formación Hub</title>']]), ['src/pages/x.astro']);
  assert.deepEqual(desalineados([['src/lib/correo.ts', 'Formación Hub Iwagé <info@espaciosplus.com>']]), [],
    'el correo queda excluido mientras su marca sea pendiente de lanzamiento');
});

test('título, encabezado y pie salen del vocabulario único', () => {
  const layout = read('src/components/PortalLayout.astro');
  assert.match(layout, /title = TITULO_PORTAL/, 'el título por defecto no puede ser literal');
  assert.match(layout, /brandName = NOMBRE_PRODUCTO/);
  const shell = read('src/components/shells/ShellFrame.astro');
  assert.ok((shell.match(/alt=\{NOMBRE_PRODUCTO\}/g) || []).length >= 2, 'el logotipo nombra el portal en el encabezado y en el pie');
  assert.match(shell, /aria-label=\{`\$\{NOMBRE_PRODUCTO\}, inicio`\}/, 'el enlace del logotipo tiene nombre accesible del portal');
  assert.match(shell, /<a href="\/"[^>]*>[\s\S]{0,400}?alt=\{NOMBRE_PRODUCTO\}/, 'el logotipo sigue enlazando a la raíz');
  assert.doesNotMatch(shell, /Formación Hub/);
});

test('login de usuario y de operación usan el nombre del portal', () => {
  const usuario = read('src/pages/auth/login.astro');
  assert.match(usuario, /tituloDePagina\("Portal de Usuario"\)/);
  assert.match(usuario, new RegExp(`\\{NOMBRE_PRODUCTO\\}</span>`));
  assert.match(read('src/pages/operacion/login.astro'), /tituloDePagina\("Ingreso Operación"\)/);
  assert.match(read('src/components/operations/OperationsContextPanel.astro'), /: NOMBRE_PRODUCTO\)/, 'el panel operativo nombra el portal');
});

test('las marcas de tenant siguen viniendo del registro, no del código', () => {
  const ficha = read('src/pages/p/[slug].astro');
  assert.match(ficha, /brandName=\{recurso\?\.marca\?\.nombre \|\| NOMBRE_PRODUCTO\}/, 'la sub-marca manda y el producto es solo respaldo');
  assert.match(read('src/pages/marca/[marca].astro'), /title=\{tituloDePagina\(marcaDoc\.nombre\)\}/);
  const biblioteca = read('src/pages/operacion/recursos/index.astro');
  assert.match(biblioteca, /nombreDeMarca\(rec\.marca\)/);
  assert.match(biblioteca, /nombreDeMarca\(prog\.marca\)/);
});

test('la tipografía es propia: webfonts OFL auto-alojados, sin cargas de terceros', () => {
  const textos = FUENTES.map((rel) => [rel, read(rel)]);
  const hojas = textos.map(([, txt]) => txt).join('\n');
  assert.doesNotMatch(hojas, /fonts\.(googleapis|gstatic)\.com|cdn\./i, 'no se cargan fuentes desde un tercero: privacidad y LCP');
  // Cada @font-face se sirve desde public/fonts con font-display: swap: una cara que no exista
  // rompe la promesa de render idéntico en cualquier SO y deja texto invisible en conexiones lentas.
  const caras = [...hojas.matchAll(/@font-face\s*\{[^}]*\}/g)];
  assert.ok(caras.length >= 8, 'las dos familias del rediseño se auto-alojan con sus pesos y su cursiva');
  for (const cara of caras) {
    assert.match(cara[0], /font-display:\s*swap/, 'sin texto invisible en conexiones lentas');
    const url = cara[0].match(/url\("([^"]+)"\)/);
    assert.ok(url && url[1].startsWith('/fonts/'), `@font-face fuera de /fonts: ${cara[0]}`);
    assert.ok(existsSync(join(ROOT, 'public', url[1])), `la cara ${url[1]} no existe en public/`);
  }
  const tokens = read('src/styles/tokens.css');
  const sans = tokens.match(/--font-sans: ([^;]+);/)[1];
  const display = tokens.match(/--font-display: ([^;]+);/)[1];
  assert.match(sans, /^"Inter",\s*"Manrope"/, 'Inter primero, con las familias IDS y el sistema de reserva');
  assert.match(display, /^"Source Serif 4",\s*"Fraunces"/, 'Source Serif 4 primero, con reserva serif del sistema');
  assert.match(sans, /system-ui|-apple-system/);
  assert.match(display, /Georgia, serif/);
});

test('la compilación refleja la marca unificada', { skip: !existsSync(join(ROOT, 'dist', 'server')) }, () => {
  const caminados = [];
  const abrir = (dir) => {
    for (const entry of readdirSync(join(ROOT, dir))) {
      const rel = join(dir, entry);
      if (statSync(join(ROOT, rel)).isDirectory()) { abrir(rel); continue; }
      if (!/\.(mjs|js|html|css)$/.test(rel)) continue;
      const txt = readFileSync(join(ROOT, rel), 'utf8');
      if (txt.includes('Formación Hub')) caminados.push(relative(ROOT, rel));
      if (caminados.length > 1) break;
    }
  };
  abrir(join('dist', 'server'));
  assert.equal(caminados.length, 1, `fragmentos con la marca antigua: ${caminados.join(', ')}`);
  assert.match(caminados[0], /notificar_.*\.mjs$/, 'el único resto debe ser el módulo de correo, excluido de este ciclo');
});
