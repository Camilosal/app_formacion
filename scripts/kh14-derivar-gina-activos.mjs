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
 *
 * Pose por estado (medida, no adivinada). Cada pose vive en otra parte de la lámina, así que cada
 * una lleva su recorte: compartir el de Reposo cortaba el cuerpo de `Algo salió mal` (y 170..455).
 *   gina-reposo  FAB animado + retratos quietos   (frames 0..24,   caja x 38..347 y 72..455)
 *   gina-notas   indicador de escritura           (frames 190..215, caja x 43..341 y 64..455)
 *   gina-error   respuestas de fallo              (frames 132..163, caja x 30..353 y 170..455)
 * `En espera` (frames 164..189) se midió y se descartó: montada a 44 px es un clon de Reposo, y un
 * activo que no se distingue no comunica estado. Las dos de estado salen quietas (PNG): cada
 * <video autoplay> se descarga aunque esté oculto -- medido 10.2 KB con prefers-reduced-motion --,
 * así que darles bucle sería multiplicar un gasto que el navegador no puede evitar.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const FUENTE = join(appRoot, 'docs', 'Activos', 'Gina-en-movimiento.mp4');
const SALIDA = join(appRoot, 'public', 'gina');

const LADO = 112; // 2x del FAB de 56 px: alcanza para pantallas de densidad 2 sin regalar peso
const FPS = 12; // la animación original va a ~24 fps; a 12 el aleteo sigue fluido y pesa la mitad
const PRESUPUESTO = { video: 24 * 1024, poster: 32 * 1024, frames: 20 };

// `crope` es el encuadre medido por pose; `foto` el segundo del que se toma el retrato quieto;
// `bucle` solo lo tiene la pose que se anima. Los tamaños de `espera` son 2x del avatar de mensaje.
const POSES = [
  {
    nombre: 'gina-reposo',
    crope: '336:336:24:60',
    foto: '0.5',
    bucle: { inicio: '0', duracion: '1.3' }, // un ciclo de la pose de reposo
  },
  { nombre: 'gina-notas', crope: '336:336:24:64', foto: '8.08' },
  { nombre: 'gina-error', crope: '336:336:24:132', foto: '5.28' },
];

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
const resultados = [];
for (const pose of POSES) {
  const filtro = `crop=${pose.crope},scale=${LADO}:${LADO}:flags=lanczos`;
  const png = join(SALIDA, `${pose.nombre}.png`);

  if (pose.bucle) {
    const mp4 = join(SALIDA, `${pose.nombre}.mp4`);
    execFileSync(
      'ffmpeg',
      [
        '-hide_banner', '-loglevel', 'error', '-y',
        '-ss', pose.bucle.inicio, '-t', pose.bucle.duracion, '-i', FUENTE,
        '-vf', `${filtro},fps=${FPS}`,
        '-an', '-c:v', 'libx264', '-preset', 'veryslow', '-crf', '24',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
        mp4,
      ],
      { stdio: 'inherit' },
    );
    resultados.push({ archivo: mp4, esVideo: true });
  }

  // Retrato: el frame al medio de la pose, que es el que mejor cae el rostro. `-pred 5` +
  // compresión máxima bajan el PNG sin pérdida visible a este tamaño (se comprobó montando a 3x).
  execFileSync(
    'ffmpeg',
    [
      '-hide_banner', '-loglevel', 'error', '-y',
      '-ss', pose.foto, '-i', FUENTE,
      '-vf', filtro, '-frames:v', '1',
      '-pred', '5', '-compression_level', '100',
      png,
    ],
    { stdio: 'inherit' },
  );
  resultados.push({ archivo: png, esVideo: false });
}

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

const fallos = [];
for (const { archivo, esVideo } of resultados) {
  const m = sonda(archivo);
  if (Number(m.width) !== LADO || Number(m.height) !== LADO) {
    fallos.push(`${archivo} sale ${m.width}x${m.height} en vez de ${LADO}x${LADO}`);
  }
  if (esVideo) {
    if (Number(m.nb_read_frames) > PRESUPUESTO.frames) fallos.push(`${archivo} con ${m.nb_read_frames} frames (tope ${PRESUPUESTO.frames})`);
    if (m.bytes > PRESUPUESTO.video) fallos.push(`${archivo} de ${m.bytes} B excede ${PRESUPUESTO.video} B`);
  } else if (m.bytes > PRESUPUESTO.poster) {
    fallos.push(`${archivo} de ${m.bytes} B excede ${PRESUPUESTO.poster} B`);
  }
  console.log(`[gina-activos] ${archivo}  ${m.width}x${m.height}  ${esVideo ? `${m.nb_read_frames} frames  ${m.duration} s` : 'retrato'}  ${m.bytes} B`);
}

if (fallos.length) {
  console.error(`[gina-activos] Derivado fuera de presupuesto:\n- ${fallos.join('\n- ')}`);
  process.exit(1);
}
console.log('[gina-activos] Derivados dentro del presupuesto de peso y frames.');
