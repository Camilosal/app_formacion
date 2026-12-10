import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

/**
 * KH-14 · El medallón animado de Gina.
 *
 * Gina se presentaba con un glifo SVG genérico de brote en el FAB. El activo de personaje que
 * entregó dirección es una lámina de poses (384x468, fondo plano #ECE7DB sin alfa, 8 poses con el
 * letrero quemado en la imagen), así que no se puede referenciar tal cual: un FAB de 56 px mostraría
 * un disco gris con texto de letreros parpadeando. El contrato que fija este archivo es el de la
 * derivación — qué se sirve, desde dónde se genera y qué se retira — más el trato del medallón.
 *
 * Dos planos: contrato de fuente (qué pinta el FAB y con qué reglas) y SSR/build servido (los
 * derivados existen, pesan lo presupuestado y el sitio ya no sirve la hoja de poses).
 */

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const size = (rel) => statSync(join(ROOT, rel)).size;

const gina = read('src/components/ui/GinaChat.astro');
const css = read('src/styles/gina-chat.css');
const derivador = read('scripts/kh14-derivar-gina-activos.mjs');

// Recortes por superficie: el FAB, el retrato de la cabecera y los mensajes son tres casos distintos.
// El rebanado de la cabecera cierra en el bloque de título: si se cortara en "Messages area" también
// se llevaría el <svg> del botón de cierre, que es un glifo legítimo.
const fab = gina.slice(gina.indexOf('id="gina-fab"'), gina.indexOf('<!-- Chat panel -->'));
const retrato = gina.slice(gina.indexOf('gina-panel-icon'), gina.indexOf('gina-panel-title-group'));
// Rebanadas del cuerpo del panel: la bienvenida servida, el indicador de escritura y las dos
// funciones que construyen mensajes. Sin separarlas, el <svg> legítimo del botón de cierre o del
// avatar del usuario se colarían en las aserciones de Gina.
const bienvenida = gina.slice(gina.indexOf('data-gina-el="messages"'), gina.indexOf('<!-- Typing indicator -->'));
const escritura = gina.slice(gina.indexOf('data-gina-el="typing"'), gina.indexOf('<!-- Input area -->'));
const fnUsuario = gina.slice(gina.indexOf('function addUserMessage'), gina.indexOf('function addGinaMessage'));
const fnGina = gina.slice(gina.indexOf('function addGinaMessage'), gina.indexOf('async function sendMessage'));

const VIDEO = 'public/gina/gina-reposo.mp4';
const POSTER = 'public/gina/gina-reposo.png';
// Las dos poses de estado se derivan quietas: cada <video autoplay> se descarga aunque esté oculto
// (medido: 10.2 KB con prefers-reduced-motion), así que multiplicar bucles multiplicaría un gasto
// que el navegador no puede evitar. Para un avatar de 44 px y un indicador transitorio basta un PNG.
const POSES_QUIETAS = [
  ['public/gina/gina-notas.png', 32 * 1024],
  ['public/gina/gina-error.png', 32 * 1024],
];

test('la hoja de poses deja de servirse y queda como proveniencia versionada', () => {
  assert.ok(existsSync(join(ROOT, 'docs/Activos/Gina-en-movimiento.mp4')), 'la fuente debe seguir recuperable para re-derivar');
  assert.ok(!existsSync(join(ROOT, 'public/Gina-en-movimiento.mp4')), 'y no debe servirse: 463 KB de lámina que nadie pide');
  assert.doesNotMatch(gina, /Gina-en-movimiento/, 'ningún componente puede referenciar la hoja cruda');
});

test('los derivados existen, salen del mismo script y caben en el presupuesto', () => {
  assert.ok(existsSync(join(ROOT, VIDEO)), `falta ${VIDEO}: corre node scripts/kh14-derivar-gina-activos.mjs`);
  assert.ok(existsSync(join(ROOT, POSTER)), `falta ${POSTER}`);
  // Presupuesto del script reproducido aquí: si alguien re-deriva con otros parámetros y el peso
  // se dispara, esto falla antes de que el FAB pese más que la página que lo contiene.
  assert.ok(size(VIDEO) <= 24 * 1024, `${VIDEO} pesa ${size(VIDEO)} B`);
  assert.ok(size(POSTER) <= 32 * 1024, `${POSTER} pesa ${size(POSTER)} B`);
  // El recorte es lo que quita los letreros quemados (banda y <= 38): sin esa constante el derivado
  // vuelve a ser la hoja entera.
  assert.match(derivador, /colorkey/, 'y deja documentada por qué NO se transparenta el fondo');
});

test('cada pose se recorta por su propia caja medida, no con el encuadre de Reposo', () => {
  // Cajas medidas por píxel sobre la hoja (banda de letreros excluida):
  //   Tomando notas  x 43..341, y 64..455   Algo salió mal  x 30..353, y 170..455
  // La pose del fallo vive baja en la lámina: con el recorte de Reposo (y 60..396) se le cortaba la
  // mitad del cuerpo, que es justo donde está la expresión.
  assert.match(derivador, /nombre: 'gina-notas',[^\n]*crope: '336:336:24:64'/, 'Tomando notas con su encuadre');
  assert.match(derivador, /nombre: 'gina-error',[^\n]*crope: '336:336:24:132'/, 'Algo salió mal con su encuadre');
  // En espera (frames 164..189) se midió y quedó descartada: montada a 44 px es un clon de Reposo.
  assert.match(derivador, /En espera/, 'el descarte queda registrado, no silencioso');
});

test('las poses de estado existen, pesan poco y no traen video', () => {
  for (const [ruta, tope] of POSES_QUIETAS) {
    assert.ok(existsSync(join(ROOT, ruta)), `falta ${ruta}: corre node scripts/kh14-derivar-gina-activos.mjs`);
    assert.ok(size(ruta) <= tope, `${ruta} pesa ${size(ruta)} B (tope ${tope})`);
    assert.equal(existsSync(join(ROOT, ruta.replace(/\.png$/, '.mp4'))), false, `${ruta} no debe tener bucle: se pagaría en red aunque nadie lo vea`);
  }
});

test('Reposo no se mueve: el medallón ya verificado en Chrome no cambia de bytes', () => {
  // Deriva de e3943c3, donde el FAB quedó medido reproduciendo este archivo exacto. Si alguien
  // re-deriva con otros parámetros, el medallón publicado deja de ser lo que se verificó.
  assert.equal(size(VIDEO), 9874, 'gina-reposo.mp4 cambió de peso');
  assert.equal(size(POSTER), 20449, 'gina-reposo.png cambió de peso');
});

test('el FAB es el medallón animado, con su póster estático como respaldo', () => {
  assert.match(fab, /<video[^>]*src="\/gina\/gina-reposo\.mp4"/, 'el FAB reproduce el bucle de reposo');
  assert.match(fab, /poster="\/gina\/gina-reposo\.png"/, 'el póster cubre el primer frame y si el video no arranca');
  assert.match(fab, /<video[^>]*\bmuted\b/, 'sin sonido: un video con audio en el FAB no se reproduce');
  assert.match(fab, /<video[^>]*\bloop\b/, 'bucle cerrado: es un icono, no un clip que termina');
  assert.match(fab, /<video[^>]*\bplaysinline\b/, 'en iOS se reproduce en el FAB en vez de abrirse a pantalla completa');
  assert.match(fab, /<video[^>]*aria-hidden="true"/, 'la ilustración es decorativa: el nombre lo da el aria-label');
  assert.doesNotMatch(fab, /<svg/, 'el brote SVG sale del FAB, que ahora es retrato');
  // El respaldo por prefers-reduced-motion es un <img> real en el DOM, no el póster del <video>:
  // ocultar el video con CSS dejaría el botón vacío (es justo lo que hace .ui-hero__video hoy).
  assert.match(fab, /<img class="gina-fab__poster" src="\/gina\/gina-reposo\.png" alt="" width="112" height="112"/, 'el póster se pinta como imagen hermano');
});

test('la cabecera del panel lleva el retrato quieto', () => {
  assert.match(retrato, /<img class="gina-panel-retrato" src="\/gina\/gina-reposo\.png" alt="" width="112" height="112"/, 'a 36 px basta el estático: dos <video> serían la misma descarga dos veces');
  assert.doesNotMatch(retrato, /<svg/, 'y sale el brote SVG del retrato');
});

test('Gina se reconoce por su retrato en cada mensaje, el usuario no', () => {
  // Un avatar por mensaje es un <img> que el navegador cachea tras la primera respuesta: la página
  // ya pide el mismo derivado en el FAB, así que el historial no añade ni una petición.
  assert.match(bienvenida, /<img class="gina-avatar-img" src="\/gina\/gina-reposo\.png" alt="" width="112" height="112"/, 'la bienvenida usa el retrato, no el brote');
  assert.doesNotMatch(bienvenida.slice(bienvenida.indexOf('gina-message-avatar'), bienvenida.indexOf('gina-message-body')), /<svg/, 'el avatar de Gina ya no es un glifo SVG');
  // Las respuestas de Gina salen por JS: la pose depende del tono de la respuesta.
  assert.match(fnGina, /const retrato = resp\.tono === 'error' \? 'gina-error' : 'gina-reposo';/, 'la pose se elige por tono, no a pelo');
  assert.match(fnGina, /src="\/gina\/\$\{retrato\}\.png"/, 'y el avatar se sirve con esa pose');
  assert.ok(fnGina.includes("'gina-error'"), 'una respuesta de fallo se anuncia con la pose de Algo salió mal');
  // Los dos caminos de fallo tienen que llevar el tono; si uno lo pierde, Gina sonríe ante el error.
  assert.equal((gina.match(/tono: 'error'/g) || []).length, 2, 'respuesta no procesada y corte de conexión');
  // El avatar del usuario es una persona, no la mascota: si se le pone el retrato, Gina le habla.
  assert.match(fnUsuario, /<svg[\s\S]{0,140}<circle/, 'el glifo de persona del usuario se queda');
  assert.doesNotMatch(fnUsuario, /\/gina\//, 'y el usuario no se atribuye el retrato de Gina');
});

test('el indicador de escritura lleva la pose de Tomando notas', () => {
  assert.match(escritura, /<img class="gina-typing-retrato" src="\/gina\/gina-notas\.png" alt="" width="112" height="112" aria-hidden="true"/, 'Gina escribe, se ve');
  assert.match(escritura, /gina-typing-dot/, 'los tres puntos siguen siendo el estado para lector de pantalla');
});

test('el medallón recorta el círculo y cede el movimiento a prefers-reduced-motion', () => {
  assert.match(css, /\.gina-fab \{[^}]*overflow: hidden/, 'la ilustración se recorta al círculo, no se desborda');
  assert.match(css, /\.gina-fab \{[^}]*border: 2px solid var\(--ids-color-forest\)/, 'anillo de marca sobre fondos claros');
  assert.doesNotMatch(css, /\.gina-fab \{[^}]*background: var\(--ids-color-forest\)/, 'el disco plano verde ya no es el fondo del botón');
  assert.match(css, /\.gina-fab__media,\s*\.gina-fab__poster \{[^}]*object-fit: cover/, 'los dos medios llenan el disco igual');
  assert.match(css, /\.gina-fab__poster \{ display: none; \}/, 'en reposo manda el video');
  const reduce = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'), css.indexOf('@media (prefers-reduced-motion: reduce)') + 400);
  assert.match(reduce, /\.gina-fab__media \{ display: none; \}/, 'con movimiento reducido el video se apaga');
  assert.match(reduce, /\.gina-fab__poster \{ display: block; \}/, 'y el retrato quieto toma su lugar');
});

test('los retratos de mensaje recortan el círculo sin desfigurar', () => {
  assert.match(css, /\.gina-avatar-img \{[^}]*width: 100%[^}]*object-fit: cover/, 'el retrato llena el avatar');
  assert.match(css, /\.gina-message-avatar \{[^}]*overflow: hidden/, 'y se recorta al círculo del avatar');
  assert.match(css, /\.gina-typing-retrato \{[^}]*object-fit: cover/, 'el de escritura igual');
});

describe('SSR: medallón servido y derivados accesibles', {
  skip: existsSync(entryPath) ? false : 'Requiere dist/server/entry.mjs compilado (npm run build)',
}, () => {
  let started;

  before(async () => {
    started = await startIsolatedFormacionServer();
  });

  after(async () => {
    await started?.stop();
  });

  test('el HTML de / pinta el medallón con sus dos medios', async () => {
    const res = await fetch(`${started.baseUrl}/`);
    const html = await res.text();
    assert.equal(res.status, 200);
    const tramo = html.slice(html.indexOf('id="gina-fab"'), html.indexOf('gina-panel'));
    assert.match(tramo, /<video[^>]*src="\/gina\/gina-reposo\.mp4"/, 'el FAB servido reproduce el derivado');
    assert.match(tramo, /class="gina-fab__poster"[^>]*src="\/gina\/gina-reposo\.png"/, 'y lleva su respaldo servido');
    assert.doesNotMatch(tramo, /<svg/, 'sin el glifo antiguo');
  });

  test('los derivados se sirven con su tipo y su peso', async () => {
    for (const [ruta, tipo, bytes] of [
      ['/gina/gina-reposo.mp4', 'video/mp4', size(VIDEO)],
      ['/gina/gina-reposo.png', 'image/png', size(POSTER)],
      ['/gina/gina-notas.png', 'image/png', size('public/gina/gina-notas.png')],
      ['/gina/gina-error.png', 'image/png', size('public/gina/gina-error.png')],
    ]) {
      const res = await fetch(`${started.baseUrl}${ruta}`);
      assert.equal(res.status, 200, `${ruta} debería servirse`);
      assert.match(res.headers.get('content-type') || '', new RegExp(tipo), `${ruta} content-type`);
      assert.equal((await res.arrayBuffer()).byteLength, bytes, `${ruta} no coincide con el archivo versionado`);
    }
    const hoja = await fetch(`${started.baseUrl}/Gina-en-movimiento.mp4`);
    assert.equal(hoja.status, 404, 'la lámina de poses no debe estar accesible desde el sitio');
  });
});
