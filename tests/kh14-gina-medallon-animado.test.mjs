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

const VIDEO = 'public/gina/gina-reposo.mp4';
const POSTER = 'public/gina/gina-reposo.png';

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
  assert.match(derivador, /const CROPE = '336:336:24:60'/, 'el derivador fija el recorte sin letreros');
  assert.match(derivador, /colorkey/, 'y deja documentada por qué NO se transparenta el fondo');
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

test('la cabecera del panel lleva el retrato quieto y los mensajes no se tocan', () => {
  assert.match(retrato, /<img class="gina-panel-retrato" src="\/gina\/gina-reposo\.png" alt="" width="112" height="112"/, 'a 36 px basta el estático: dos <video> serían la misma descarga dos veces');
  assert.doesNotMatch(retrato, /<svg/, 'y sale el brote SVG del retrato');
  // Cada mensaje se clona por JS; meterle un video sería multiplicar peticiones en el historial.
  assert.match(gina, /gina-message-avatar[\s\S]{0,220}<svg/, 'el avatar de mensajes sigue con su glifo');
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
