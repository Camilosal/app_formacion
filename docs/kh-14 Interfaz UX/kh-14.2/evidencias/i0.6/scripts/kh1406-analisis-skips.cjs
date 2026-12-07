// Análisis de la lista de 22 SKIP de I0.5: ¿cuáles nunca llegaron a ejecutarse en NINGÚN
// proyecto y cuáles son saltos condicionados por viewport (el mismo test corre en el proyecto que
// le corresponde y se salta en los otros dos)? Solo lectura de evidencia archivada.
const fs = require('node:fs');
const path = require('node:path');

const EVD = process.argv[2] || '/home/ubuntu/negocio/data/app_formacion/docs/kh-14 Interfaz UX/kh-14.2/evidencias/i0-00';
const runFile = path.join(EVD, 'playwright-2026-12-07.txt');
const skipFile = path.join(EVD, 'skips-cuenta-estudiante-2026-12-07.txt');

const clave = (texto) => {
  const i = texto.indexOf('tests/e2e/');
  return i >= 0 ? texto.slice(i).replace(/\s*\(\d+(\.\d+)?m?s\)\s*$/, '').trim() : null;
};

const ejecutados = new Map(); // clave -> { proyecto: marca }
for (const linea of fs.readFileSync(runFile, 'utf8').split('\n')) {
  const m = linea.match(/^\s+(\S)\s+\d+\s+\[(desktop|tablet|mobile)\]\s+(.+)$/);
  if (!m) continue;
  const k = clave(m[3]);
  if (!k) continue;
  if (!ejecutados.has(k)) ejecutados.set(k, {});
  ejecutados.get(k)[m[2]] = m[1];
}

const skips = [];
for (const linea of fs.readFileSync(skipFile, 'utf8').split('\n')) {
  const m = linea.match(/^\s+-\s+\d+\s+\[(desktop|tablet|mobile)\]\s+(.+)$/);
  if (!m) continue;
  const k = clave(m[2]);
  if (k) skips.push({ proyecto: m[1], clave: k });
}

let porDiseno = 0;
const huesos = [];
for (const s of skips) {
  const marcas = ejecutados.get(s.clave) || {};
  const otros = Object.entries(marcas).filter(([p]) => p !== s.proyecto);
  if (otros.length) porDiseno += 1;
  else huesos.push(s);
}

console.log(`tests con resultado en el log: ${ejecutados.size}`);
console.log(`SKIP listadas: ${skips.length}`);
console.log(`  · condicionadas por diseno (el test si corro en otro proyecto): ${porDiseno}`);
console.log(`  · nunca ejecutadas en ningun proyecto: ${huesos.length}`);
for (const h of huesos) console.log(`     - [${h.proyecto}] ${h.clave}`);
