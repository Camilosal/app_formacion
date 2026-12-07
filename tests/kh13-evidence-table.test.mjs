import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

/**
 * KH-13.1 / fix round 1 (guarda F9) — forma de la tabla de evidencias.
 *
 * `docs/kh-13/GATE-KH-13-EVIDENCIAS.md` es una tabla Markdown de 3 columnas, así que cada fila de
 * datos debe abrir y cerrar con `|` y llevar un separador entre celdas: exactamente 4 pipes.
 * La fila E-13E-18 (`119a9e1`) se escribió con 3, lo que dejó la columna «Resultado» vacía en el
 * render; `63c83ee` lo corrigió y esta guarda evita que vuelva a pasar con la siguiente fila.
 *
 * Por qué se **enmascaran** los spans de backtick antes de contar: las celdas citan salidas de psql
 * que contienen `|` legítimos (ver `/tmp/paso3-fase2c.out:25` y `/tmp/paso3-fase3b.out:16-17`, del
 * estilo `ux_articulos_editoriales_clave|CREATE UNIQUE INDEX …`). Contar pipes crudos convertiría
 * esa cita en un falso rojo —y peor: empujaría a escribir filas con 5 pipes «para compensar»—.
 */

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const gateRel = 'docs/kh-13/GATE-KH-13-EVIDENCIAS.md';
const gatePath = join(appRoot, gateRel);

// Un span es `…` sin backticks dentro: es la forma que usa este fichero (0 spans con `` deliberados).
// Se reemplaza por la misma cantidad de caracteres de control para NO mover desplazamientos y para
// que un pipe dentro del span desaparezca del conteo sin crear pipes falsos.
function sinSpansDeCodigo(linea) {
  return linea.replace(/`[^`]*`/g, (span) => '\u0000'.repeat(span.length));
}

function pipesDeFila(linea) {
  return sinSpansDeCodigo(linea).split('').filter((c) => c === '|').length;
}

// El enmascarado solo es seguro si los backticks van emparejados: con un backtick suelto en la fila,
// el regex tomaría como «código» un tramo de prosa (o viceversa) y el conteo quedaría ambiguo.
function backticksPareados(linea) {
  return linea.split('`').length % 2 === 1;
}

const lineas = fs.readFileSync(gatePath, 'utf8').split('\n');
const filas = lineas
  .map((texto, i) => ({ numero: i + 1, texto }))
  .filter(({ texto }) => /^\| E-/.test(texto));

// 19 filas hay hoy (E-13E-01…E-13E-19) y el fichero es append-only: si el regex dejara de casar
// (por cambiar el prefijo o el nombre del fichero) la prueba pasaría en vacío. Este piso lo corta.
const PISO_DE_FILAS = 19;

test(`la tabla de evidencias tiene las filas esperadas (${gateRel})`, () => {
  assert.ok(
    filas.length >= PISO_DE_FILAS,
    `solo se encontraron ${filas.length} filas «| E-»; se esperaban al menos ${PISO_DE_FILAS} (append-only)`,
  );
  const ids = filas.map(({ texto }) => texto.slice(2, texto.indexOf(' ', 2)));
  assert.equal(new Set(ids).size, ids.length, 'hay IDs de evidencia repetidos');
});

test('toda fila «| E-» tiene exactamente 4 pipes tras enmascarar los spans de backtick', () => {
  const malFormadas = filas.filter(({ texto }) => pipesDeFila(texto) !== 4);
  assert.deepEqual(
    malFormadas.map(({ numero, texto }) => `línea ${numero}: ${pipesDeFila(texto)} pipes → ${texto.slice(0, 24)}…`),
    [],
    'filas de evidencia con número de celdas incorrecto',
  );
});

test('el enmascarado es seguro: ninguna fila tiene backticks desparejados', () => {
  const desparejadas = filas.filter(({ texto }) => !backticksPareados(texto));
  assert.deepEqual(
    desparejadas.map(({ numero }) => `línea ${numero}`),
    [],
    'un backtick suelto haría ambiguo el enmascarado; la guarda contaría pipes de prosa',
  );
});

test('el enmascarado funciona (caso sintético): un pipe dentro de `…` no cuenta como celda', () => {
  // Fila correcta con una cita de psql dentro de un span: 4 pipes reales + 1 de tabla citada.
  const conCita = '| E-99X-99 | salida `ux_articulos_editoriales_clave|CREATE UNIQUE INDEX …` | OK |';
  assert.equal(conCita.split('|').length - 1, 5, 'el caso sintético debe traer un pipe espurio');
  assert.equal(pipesDeFila(conCita), 4, 'el pipe de la cita debe quedar enmascarado');

  // Y la mutación contraria: quitar un separador sí se detecta (la guarda no es vacua).
  const celdaDeMenos = '| E-99X-98 | sin separador antes del veredicto **Resultado:** sigue el texto |';
  assert.equal(pipesDeFila(celdaDeMenos), 3, 'una fila de 2 celdas debe verse como 3 pipes');

  // Un pipe de más tampoco pasa: es el error simétrico (tabla anidada mal cerrada).
  assert.equal(pipesDeFila('| E-99X-97 | a | b | c |'), 5);
});
