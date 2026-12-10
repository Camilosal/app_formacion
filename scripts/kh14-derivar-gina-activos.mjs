#!/usr/bin/env node
/**
 * kh14-derivar-gina-activos.mjs — deriva el medallón de Gina a partir de la hoja de poses.
 *
 * La hoja original (docs/Activos/Gina-en-movimiento.mp4) NO es un icono utilizable tal cual:
 * es una lámina de personaje de 384x468 con fondo plano #ECE7DB sin canal alfa (h264 yuv420p)
 * y OCHO poses con el letrero quemado en la imagen, medidas por píxel:
 *   banda de letreros  -> y <= 38, x hasta 214 ("Carrera a la izquierda" es el más largo)
 *   caja de la abeja   -> x 12..354, y 24..454 (las antenas arrancan en y=24, las patas cierran en y=454)
 *   poses por frame    -> Reposo 0..24, Carrera der. 25..56, Carrera izq. 57..88, Salto 89..131,
 *                        Algo salió mal 132..163, En espera 164..189, Tomando notas 190..215, Revisión 216..233
 * Un FAB circular de 56 px con la hoja cruda mostraría un disco gris con texto de letreros parpadeando.
 *
 * De ahí las dos decisiones técnicas de este script, ambas verificadas contra la hoja:
 *  1. Se recorta a 336x336 en (24,60): por encima de la banda de letreros y centrado en la abeja.
 *     Se montaron las tres geometrías posibles a tamaño real de FAB: las dos de 384 px de lado
 *     encogen la abeja dentro del círculo, y la alineada más abajo (y=84) además le corta las
 *     patas contra el borde. Esta conserva antenas y libro y llena el disco.
 *  2. Se conserva el fondo propio de la ilustración (medallón opaco) en vez de transparentarlo.
 *     El `colorkey` sobre #ECE7DB sí produce alpha real (esquinas a 0), pero se come las alas
 *     translúcidas y deja halo; y WebM con alfa no está garantizado en Safari, así que daría un
 *     icono distinto por navegador. Opaco = idéntico en todos.
 *
 * ffmpeg es herramienta del taller, no dependencia del build: se corre a mano y los resultados se
 * versionan en public/gina/. El script es idempotente y auto-verifica frames, dimensiones y peso,
 * porque un derivado que crezca sin control termina pesando más que lo que reemplaza.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const FUENTE = join(appRoot, 'docs', 'Activos', 'Gina-en-movimiento.mp4');
const SALIDA = join(appRoot, 'public', 'gina');
const VIDEO = join(SALIDA, 'gina-reposo.mp4');
const POSTER = join(SALIDA, 'gina-reposo.png');

// Recorte cuadrado sobre la pose "Reposo" (frames 0..24 de 25 fps ≈ 1 s), sin la banda de letreros.
const CROPE = '336:336:24:60';
const LADO = 112; // 2x del FAB de 56 px: alcanza para pantallas de densidad 2 sin regalar peso
const FPS = 12; // la animación original va a ~24 fps; a 12 el aleteo sigue fluido y pesa la mitad
const DURACION = 1.3; // un ciclo de la pose de reposo
const PRESUPUESTO = { video: 24 * 1024, poster: 32 * 1024, frames: 20 };

for (const bin of ['ffmpeg', 'ffprobe']) {
  try {
    execFileSync(bin, ['-version'], { stdio: 'ignore' });
  } catch {
    console.error(`[gina-activos] Falta ${bin} en el PATH. Es herramienta del taller, no del build.`);
    process.exit(1);
  }
}
if (!existsSync(FUENTE)) {
  console.error(`[gina-activos] No se encontró la hoja de poses en ${FUENTE}`);
  process.exit(1);
}

mkdirSync(SALIDA, { recursive: true });

// `-ss`/`-t` van ANTES de -i: con `trim=start_frame:end_frame` dentro del grafo ffmpeg entregaba
// 98 frames y 3,92 s en lugar de los 25 pedidos, así que el recorte por tiempo es el que funciona.
const filtroBase = `crop=${CROPE},scale=${LADO}:${LADO}:flags=lanczos`;

execFileSync(
  'ffmpeg',
  [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-ss', '0', '-t', String(DURACION), '-i', FUENTE,
    '-vf', `${filtroBase},fps=${FPS}`,
    '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '24',
    '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    VIDEO,
  ],
  { stdio: 'inherit' },
);

// Póster: un frame al medio de la pose, que es el que mejor cae el retrato. `-pred largest` +
// compresión máxima bajan el PNG sin pérdida visible a este tamaño (lo comprobó la verificación).
execFileSync(
  'ffmpeg',
  [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-ss', '0.5', '-i', FUENTE,
    '-vf', filtroBase, '-frames:v', '1',
    '-pred', '5', '-compression_level', '100',
    POSTER,
  ],
  { stdio: 'inherit' },
);

function sonda(archivo) {
  const campo = execFileSync(
    'ffprobe',
    ['-hide_banner', '-loglevel', 'error', '-count_frames', '-select_streams', 'v:0',
      '-show_entries', 'stream=width,height,nb_read_frames,duration',
      '-of', 'default=noprint_wrappers=1', archivo],
    { encoding: 'utf8' },
  );
  const leido = Object.fromEntries(campo.trim().split('\n').map((l) => l.split('=')));
  return { ...leido, bytes: statSync(archivo).size };
}

const v = sonda(VIDEO);
const p = sonda(POSTER);
const fallos = [];
if (Number(v.width) !== LADO || Number(v.height) !== LADO) fallos.push(`video ${v.width}x${v.height} != ${LADO}x${LADO}`);
if (Number(v.nb_read_frames) > PRESUPUESTO.frames) fallos.push(`video con ${v.nb_read_frames} frames (tope ${PRESUPUESTO.frames})`);
if (v.bytes > PRESUPUESTO.video) fallos.push(`video de ${v.bytes} B excede ${PRESUPUESTO.video} B`);
if (Number(p.width) !== LADO || Number(p.height) !== LADO) fallos.push(`póster ${p.width}x${p.height} != ${LADO}x${LADO}`);
if (p.bytes > PRESUPUESTO.poster) fallos.push(`póster de ${p.bytes} B excede ${PRESUPUESTO.poster} B`);

console.log(`[gina-activos] ${VIDEO}  ${v.width}x${v.height}  ${v.nb_read_frames} frames  ${v.duration} s  ${v.bytes} B`);
console.log(`[gina-activos] ${POSTER} ${p.width}x${p.height}  ${p.bytes} B`);

if (fallos.length) {
  console.error(`[gina-activos] Derivado fuera de presupuesto:\n- ${fallos.join('\n- ')}`);
  process.exit(1);
}
console.log('[gina-activos] Derivados dentro del presupuesto de peso y frames.');
