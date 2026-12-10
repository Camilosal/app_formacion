import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

/**
 * Kh-14 · Header público de controles de icono y ancho real de las fichas de artículo.
 *
 * Dos problemas medidos en el header y en las fichas del conocimiento editorial:
 *  - El header público acumulaba tres accesos (Gina con letrero, pastilla de búsqueda de 180-240px y
 *    el botón "Mi espacio") y vivía dentro del <nav class="hidden lg:flex">: bajo 1024 px no quedaba
 *    ni buscador. Gina además se duplicaba con el FAB del mismo shell.
 *  - Las cuatro fichas de artículo (confianza, ayuda, glosario, nosotros) eran las únicas páginas del
 *    sitio con un contenedor distinto al de página: 768 px dentro de un shell de 1360 px, es decir
 *    ~296 px de margen a cada lado y todo el contenido apilado al centro.
 *
 * Verificación en dos planos: contrato de fuente (qué se pinta y con qué clases) y SSR compilado
 * (el HTML real del header y de una ficha servida desde el catálogo estático).
 */

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const shell = read('src/components/shells/ShellFrame.astro');
const css = read('src/styles/components.css');
const FICHAS = [
  'src/pages/confianza/[slug].astro',
  'src/pages/ayuda/[slug].astro',
  'src/pages/ayuda/glosario/[slug].astro',
  'src/pages/nosotros/[slug].astro',
];

// Recorte del bloque de controles derechos del header: lo que siempre está en la barra, a cualquier
// ancho de viewport.
const controles = shell.slice(shell.indexOf('<!-- Right side controls -->')).split('</header>')[0];
// Recorte del nav público, que solo se pinta desde 1024 px.
const navPublico = shell.slice(
  shell.indexOf("shell === 'public' && ("),
  shell.indexOf('<!-- Learning shell nav -->'),
);

test('Gina deja de tener un segundo acceso en el header y se retira el código que nada renderiza', () => {
  assert.doesNotMatch(shell, /<GinaChat variant="header"/, 'el header no puede repetir el acceso al chat');
  assert.match(shell, /<GinaChat/, 'el FAB del sitio público sigue siendo el acceso');
  const gina = read('src/components/ui/GinaChat.astro');
  assert.doesNotMatch(gina, /gina-header-btn|gina-header-label/, 'la rama header queda inalcanzable');
  assert.doesNotMatch(read('src/styles/gina-chat.css'), /\.gina-header/, 'y su css también');
});

test('buscar y cuenta viajan en los controles siempre visibles, no dentro del nav de escritorio', () => {
  assert.match(controles, /id="header-search-btn"/, 'el buscador sigue en el header');
  assert.match(controles, /href=\{cuenta\.href\}/, 'el acceso a la cuenta sigue saliendo del modelo de navegación');
  assert.match(controles, /aria-label="Buscar en el catálogo"/, 'un icono sin texto necesita su nombre accesible');
  assert.match(controles, /aria-label=\{cuenta\.label\}/, 'igual que el acceso a la cuenta');
  assert.doesNotMatch(navPublico, /header-search-btn|cuenta\.href|GinaChat/, 'dentro del nav oculto bajo 1024px no puede quedar ninguno');
  // Cada control lleva la primitiva como única clase: si además le ponen "hidden" o un "lg:",
  // vuelve a desaparecer del header móvil, que es justo el defecto que se está cerrando.
  assert.equal((controles.match(/class="ui-shell-icon"/g) || []).length, 2, 'los dos controles llevan solo la primitiva, sin clases de visibilidad');
});

test('los dos controles son icono puro, con blanco táctil de 44px y foco visible', () => {
  assert.doesNotMatch(controles, />Buscar…<|<kbd/, 'la pastilla con texto y la tecla ⌘K salen del header');
  assert.match(controles, /class="ui-shell-icon"/, 'los dos comparten la primitiva de control de icono');
  assert.match(controles, /<Icon name="buscar"/, 'la lupa viene del registro de iconos, no de un svg suelto');
  assert.match(controles, /<Icon name="cuenta"/, 'y la cuenta también');

  const iconos = read('src/lib/ui-iconos.mjs');
  assert.match(iconos, /^\s*buscar: 'M/m, 'buscar debe seguir registrado');
  assert.match(iconos, /^\s*cuenta: 'M/m, 'cuenta debe existir en el registro');
  // Cierre real de la capa components en el archivo: todo lo declarado despues queda sin capa y ya no
  // lo gana ninguna utilidad. El control de icono tiene que seguir dentro, para poder ajustarse.
  const capa = css.slice(css.indexOf('@layer components'), css.indexOf('[hidden] { display: none !important; }'));
  // El tratamiento se declara en grupo con `.ui-icon-control` (los controles de icono fuera del header:
  // cerrar un modal, compartir un recurso), porque son el mismo caso y dos reglas gemelas se
  // desincronizan a la primera modificación. El ancla sigue siendo el selector de la primitiva: lo que
  // se comprueba es el tratamiento, no la forma en que se escribió el grupo.
  const G = '\\.ui-shell-icon,\\s*\\.ui-icon-control';
  // En el estado hover el pseudo-elemento se escribe en cada selector del grupo, no detrás de la coma.
  const GH = '\\.ui-shell-icon:hover,\\s*\\.ui-icon-control:hover';
  const g = (sufijo) => new RegExp(`${G}${sufijo}`);
  const gh = (sufijo) => new RegExp(`${GH}${sufijo}`);
  assert.ok(g(' \\{').test(capa), 'la primitiva vive en la capa components');
  assert.match(capa, g(' \\{[^}]*width: 2\\.75rem'), '44px de área útil como el botón del menú móvil');
  assert.match(capa, g(' \\{[^}]*height: 2\\.75rem'));
  // El reporte fue literal: los iconos venían enjaulados. La caja se retira y el control se sostiene
  // con relleno, así que estas dos aserciones son el cambio de tratamiento, no un detalle de gusto.
  assert.doesNotMatch(capa, g(' \\{[^}]*border:'), 'sin recuadro externo');
  assert.match(capa, g(' \\{[^}]*background: var\\(--color-surface-muted\\)'), 'con relleno en reposo');
  assert.match(css, gh(' \\{[^}]*background: var\\(--ids-color-forest\\)'), 'el hover invierte el par');
  assert.match(css, gh(' \\{[^}]*color: var\\(--ids-color-white\\)'), 'y el glifo pasa a blanco (9,61:1 medido)');
  // La primitiva es la única forma de pintar estos controles: si alguien vuelve a enjaular la
  // hamburguesa con utilidades, el header otra vez mezcla dos tratamientos.
  assert.doesNotMatch(shell, /border border-\[var\(--color-border\)\]/, 'ningún control del chrome queda enjaulado');
  // Se cuentan atributos de clase, no apariciones sueltas: la primitiva también se nombra en comentarios.
  // El ✕ del cajón ya no se escribe en el shell: el menú móvil es la primitiva Dialog y el shell le
  // pide para su cierre la misma primitiva de control de icono, para no mezclar dos tratamientos.
  assert.equal((shell.match(/class="ui-shell-icon[^"]*"/g) || []).length, 4, 'los cuatro controles del chrome usan la primitiva');
  assert.match(shell, /cerrarClass="ui-shell-icon"/, 'el ✕ del cajón usa la misma primitiva que el header');
  // El anillo de foco lo da la regla global de base.css, que está fuera de capa y por eso gana a
  // cualquier regla de @layer components (MEDIDO en Chrome: 3px sólido, offset 3px). Declarar uno
  // propio sería código muerto, así que aquí se comprueba justo lo contrario.
  assert.doesNotMatch(css, /\.ui-shell-icon:focus-visible|\.ui-icon-control:focus-visible/, 'sin regla propia de foco: la global sin capa la aplasta');
  assert.match(
    read('src/styles/base.css'),
    /:focus-visible \{ outline: 3px solid var\(--color-focus\)/,
    'el anillo visible viene de la regla global del sitio',
  );
});

test('el icono de cuenta nombra su destino según la sesión', () => {
  // Sin texto visible, el aria-label es lo único que dice adónde lleva: visitante inicia sesión,
  // con sesión abre su espacio. El href viene del modelo de navegación, no se reimprime aquí.
  assert.match(shell, /includes\('\/auth\/login'\)[\s\S]{0,60}Iniciar sesión/, 'el nombre depende de si el destino es el login');
  assert.match(shell, /cta\?\.label \|\| 'Mi espacio'/, 'y respeta la etiqueta del modelo cuando ya hay sesión');
  assert.doesNotMatch(shell, /class="ui-button bg-\[var\(--ids-color-forest\)\]"/, 'el botón con relleno del header ya no existe');
});

test('las cuatro fichas de artículo usan el contenedor de página con rail lateral', () => {
  for (const rel of FICHAS) {
    const page = read(rel);
    assert.doesNotMatch(page, /<Container size="md"/, `${rel} no puede seguir encogido a 768px`);
    assert.match(
      page,
      /grid items-start gap-8 lg:grid-cols-\[minmax\(0,1fr\)_20rem\]/,
      `${rel} debe repartir el ancho de página entre lectura y rail, como la ficha de recurso`,
    );
    assert.match(page, /<aside[^>]*aria-label="[^"]+"/, `${rel} necesita un rail con nombre accesible`);
    assert.match(page, /ui-lectura/, `${rel} debe limitar la medida del párrafo, no la de la página`);
  }
  assert.match(css, /\.ui-lectura \{[^}]*max-width: 76ch/, 'la medida de lectura vive en una primitiva');
  // .prose fija su max-width sin capa (gana a cualquier utilidad), asi que la medida de la ficha solo
  // se cumple si .ui-lectura esta declarada despues: al reves, el renglon seguiria en 65ch.
  assert.ok(css.indexOf('.prose {') < css.indexOf('.ui-lectura {'), '.ui-lectura tiene que ir despues de .prose');
});

// Los controles de icono fuera del header: cerrar un modal o un panel es el mismo caso que buscar.
// `modal-close` vive en el marcado desde hace tiempo pero NO tiene ninguna regla CSS y sí siete
// querySelector: es un gancho de comportamiento, no un nombre de estilo, así que el tratamiento se
// declara aparte y no se le cuelga ahí (estilizar un gancho JS pintaría lo que no debe).
const CONTROLES_ICONO = [
  'src/pages/explorar.astro',
  'src/pages/index.astro',
  'src/components/recurso/ResourceSharePanel.astro',
  'src/components/recurso/ResourcePreviewDialog.astro',
  'src/components/recurso/ResourceEnrollmentDialog.astro',
  'src/components/recurso/ResourceMediaShowcase.astro',
  'src/components/recurso/ResourceProductDialog.astro',
];

test('los controles de icono de modales y paneles comparten el relleno del header', () => {
  // Una sola declaración para las dos superficies: duplicar los valores sería dos reglas que se
  // desincronizan a la primera modificación.
  assert.match(css, /\.ui-shell-icon,\s*\.ui-icon-control \{/, 'el tratamiento vive en una regla compartida');
  const regla = css.match(/\.ui-shell-icon,\s*\.ui-icon-control \{[^}]*\}/)[0];
  assert.doesNotMatch(regla, /border:/, 'ninguno lleva recuadro externo');
  assert.match(regla, /background: var\(--color-surface-muted\)/, 'los dos llevan relleno en reposo');
  assert.match(css, /\.ui-shell-icon:hover,\s*\.ui-icon-control:hover \{/, 'y el hover invertido es el mismo');

  for (const archivo of CONTROLES_ICONO) {
    const fuente = read(archivo);
    // Botones cuadrados de una sola glifo: los que van enjaulados junto a contenido legítimo.
    const botones = fuente.match(/<button[^>]*class="[^"]*(h-9 w-9|h-11 w-11)[^"]*"[^>]*>/g) || [];
    for (const boton of botones) {
      assert.doesNotMatch(boton, /border border-\[var\(--color-border\)\]/, `${archivo}: botón de icono sigue enjaulado`);
      assert.match(boton, /ui-icon-control/, `${archivo}: el botón de icono no usa la primitiva compartida`);
    }
    assert.ok(botones.length > 0, `${archivo} debía aportar al menos un control de icono`);
  }
});

test('el recuadro se quita de los controles de icono, no de las cajas de contenido', () => {
  // Los avisos, pastillas y tarjetas del sitio van sobre fondos de todo tipo: ahí el borde es
  // legibilidad, no decoración. Si la barrida se los lleva por delante, esto falla.
  const fuentes = ['src/pages/auth/login.astro', 'src/pages/comunidad/index.astro', 'src/pages/rutas/[slug].astro'];
  const conservados = fuentes.filter((rel) => /border border-\[var\(--color-border\)\]/.test(read(rel)));
  assert.equal(conservados.length, fuentes.length, `se barrió el borde de cajas que sí lo necesitan: ${fuentes.filter((r) => !conservados.includes(r)).join(', ')}`);
});

describe('SSR: header público y ficha de artículo compilados', {
  skip: existsSync(entryPath) ? false : 'Requiere dist/server/entry.mjs compilado (npm run build)',
}, () => {
  let started;

  before(async () => {
    started = await startIsolatedFormacionServer();
  });

  after(async () => {
    await started?.stop();
  });

  test('el header público pinta dos iconos y ningún letrero de Gina', async () => {
    const res = await fetch(`${started.baseUrl}/`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /<button type="button" id="header-search-btn" class="ui-shell-icon" aria-label="Buscar en el catálogo">/);
    assert.match(html, /<a href="\/auth\/login\?volver=%2Fmi-aprendizaje" class="ui-shell-icon" aria-label="Iniciar sesión">/);
    assert.doesNotMatch(html, /gina-header-btn/, 'el chat solo se abre desde el FAB');
    assert.doesNotMatch(html, /aria-label="Buscar en el catálogo"[^>]*>\s*Buscar/, 'el control no lleva texto visible');
    // Los dos iconos viven en el div de controles, que no lleva clases de visibilidad: está en la
    // barra también bajo 1024px.
    const barra = html.slice(html.indexOf('<div class="flex items-center gap-2">')).split('</header>')[0];
    assert.match(barra, /id="header-search-btn"/, 'en móvil queda el buscador');
    assert.match(barra, /ui-shell-icon" aria-label="Iniciar sesión"/, 'y el acceso a la cuenta');
  });

  test('/nosotros/origen/ sale del contenedor de 768px y usa su rail', async () => {
    const res = await fetch(`${started.baseUrl}/nosotros/origen/`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.doesNotMatch(html, /max-width: var\(--container-md\)/, 'la ficha no puede venir encogida');
    assert.match(html, /grid items-start gap-8 lg:grid-cols-\[minmax\(0,1fr\)_20rem\]/);
    assert.match(html, /<aside class="min-w-0 space-y-4" aria-label="Sobre esta página institucional">/);
    // La medida (.ui-lectura) va sobre el renglón y no sobre la columna, así que en este harness, sin
    // núcleo editorial publicado, no hay cuerpo que la lleve: aquí se comprueba el contenedor y el rail;
    // el renglón medido se verificó en Chrome real contra el Strapi con contenido publicado.
  });
});
