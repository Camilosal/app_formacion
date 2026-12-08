// HU-02-02 · Guarda de marca y tipografía: el portal se nombra igual en título, encabezado, pie,
// login y operación; la marca legal se preserva; y mientras Fraunces/Manrope no tengan licencia ni
// presupuesto LCP, la hoja no puede cargar webfonts por sorpresa.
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
  assert.match(shell, new RegExp(`<span class="truncate">\\{brandName\\}</span>`), 'el encabezado muestra el nombre del portal');
  assert.match(shell, /\{NOMBRE_PRODUCTO\} · \{DESCRIPTOR_PRODUCTO\}/, 'el pie nombra el producto');
  assert.match(shell, /<a href="\/"[^>]*>[\s\S]{0,400}?\{brandName\}/, 'el logotipo sigue enlazando a la raíz');
  assert.doesNotMatch(shell, /Formación Hub/);
});

test('login de usuario y de operación usan el nombre del portal', () => {
  const usuario = read('src/pages/auth/login.astro');
  assert.match(usuario, /tituloDePagina\("Portal de Usuario"\)/);
  assert.match(usuario, new RegExp(`\\{NOMBRE_PRODUCTO\\}</span>`));
  assert.match(read('src/pages/operacion/login.astro'), /tituloDePagina\("Ingreso Operación"\)/);
  assert.match(read('src/components/OperacionSidebar.astro'), /: NOMBRE_PRODUCTO\)/, 'la barra operativa nombra el portal');
});

test('las marcas de tenant siguen viniendo del registro, no del código', () => {
  const ficha = read('src/pages/p/[slug].astro');
  assert.match(ficha, /brandName=\{recurso\?\.marca\?\.nombre \|\| NOMBRE_PRODUCTO\}/, 'la sub-marca manda y el producto es solo respaldo');
  assert.match(read('src/pages/marca/[marca].astro'), /title=\{tituloDePagina\(marcaDoc\.nombre\)\}/);
  const biblioteca = read('src/pages/operacion/recursos/index.astro');
  assert.match(biblioteca, /nombreDeMarca\(rec\.marca\)/);
  assert.match(biblioteca, /nombreDeMarca\(prog\.marca\)/);
});

test('la tipografía no incorpora webfonts sin licencia ni presupuesto de carga', () => {
  const hojas = walk('src/styles', ['.css']).map(read).join('\n');
  assert.doesNotMatch(hojas, /@font-face/, 'declarar @font-face sin licencia verificada abre el pendiente de lanzamiento');
  assert.doesNotMatch(hojas, /fonts\.(googleapis|gstatic)\.com|cdn\./i, 'no se cargan fuentes desde un tercero: privacidad y LCP');
  const tokens = read('src/styles/tokens.css');
  const sans = tokens.match(/--font-sans: ([^;]+);/)[1];
  const display = tokens.match(/--font-display: ([^;]+);/)[1];
  assert.match(sans, /^"Manrope",\s*"Avenir Next"/, 'Manrope primero, con reserva del sistema');
  assert.match(display, /^"Fraunces",\s*"Iowan Old Style"/, 'Fraunces primero, con reserva serif del sistema');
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
