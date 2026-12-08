#!/usr/bin/env node
// KH-13.8.02 — genera public/images/og-default.webp, la imagen que declaran og:image y twitter:image.
// Se compone desde los tokens de marca (src/lib/tema-marca.ts) y el favicon, no desde una captura:
// así el arte se regenera con el mismo comando cuando cambien los colores o el texto.
//   node scripts/kh13-og-imagen.mjs
import sharp from 'sharp';
import fs from 'node:fs';

const ANCHO = 1200;
const ALTO = 630;
const PRIMARIO = '#294C38';
const SUPERFICIE = '#F5F3EB';
const ACENTO = '#BA7858';
const favicon = fs.readFileSync(new URL('../public/favicon.svg', import.meta.url), 'utf8');
const escudo = favicon
  .replace('<svg ', '<svg width="96" height="96" ')
  .replace(/\n\s*/g, '');

const svg = `<svg width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
  <rect width="${ANCHO}" height="${ALTO}" fill="${PRIMARIO}"/>
  <rect y="${ALTO - 14}" width="${ANCHO}" height="14" fill="${ACENTO}"/>
  <g transform="translate(84,72)">${escudo}</g>
  <g transform="translate(84,250)">
    <text x="0" y="0" fill="${SUPERFICIE}" font-family="Liberation Serif, DejaVu Serif, serif" font-size="86" font-weight="700">Iwag\u00e9 Conocimiento</text>
    <text x="4" y="86" fill="${ACENTO}" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="40">Aprender haciendo, del territorio para el territorio</text>
    <text x="4" y="176" fill="${SUPERFICIE}" fill-opacity="0.72" font-family="DejaVu Sans, Liberation Sans, sans-serif" font-size="34">Rutas, gu\u00edas, talleres y confianza editorial verificable</text>
  </g>
</svg>`;

const destino = new URL('../public/images/og-default.webp', import.meta.url);
const info = await sharp(Buffer.from(svg)).webp({ quality: 82 }).toFile(destino.pathname);
console.log(`og-default.webp ${info.width}x${info.height} · ${info.size} bytes`);
