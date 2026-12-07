import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

/**
 * KH-13.1 / fix round 1 (guarda F9) y round 2 — forma de la tabla de evidencias.
 *
 * `docs/kh-13/GATE-KH-13-EVIDENCIAS.md` es una tabla Markdown de 3 columnas, así que cada fila de
 * datos debe abrir y cerrar con `|`, llevar un separador entre celdas (exactamente 4 pipes) y traer
 * **texto en las tres celdas interiores**. La fila E-13E-18 (`119a9e1`) se escribió con 3 pipes: las
 * celdas segunda y tercera quedaron pegadas y la columna «Resultado» no existía en el render;
 * `63c83ee` lo corrigió insertando el separador antes de `**Límites:**`, sin mover texto. La guarda de
 * pipes sola ya cazaba esa forma; la de celdas no vacías añade el caso gemelo (4 pipes y una celda
 * con solo espacios, que da 3 columnas pero una en blanco) y es la que se pide en la round 2.
 *
 * Por qué se **enmascaran** los spans de backtick antes de contar pipes: el mecanismo está justificado
 * en general —las filas citan salidas de psql con separador de columna, ver `/tmp/paso3-fase2c.out:25`,
 * del estilo `ux_articulos_editoriales_clave|CREATE UNIQUE INDEX …`— y es defensivo en este fichero.
 * **Hoy es inerte, medido al corte de la round 2:** de los 534 spans entre backticks del GATE, **0**
 * contienen un `|`, y las 21 filas dan el mismo número de pipes crudos que enmascarados. O sea: quitar
 * el enmascarado no cambiaría un verde hoy. Lo que sostiene que el enmascarado funciona no es el
 * fichero, es el caso sintético de abajo (`un pipe dentro de ... no cuenta como celda`); si algún día
 * una fila cita una salida con pipe, la que evita el falso rojo es esta función, no una medición de hoy.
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

// El esquema del GATE son 3 columnas: ID | Evidencia y alcance | Resultado.
const CELDAS_ESPERADAS = 3;

// Celdas interiores = los tramos entre el primer y el último pipe, contados sobre la línea ya
// enmascarada (un pipe de una cita no abre celda). Se devuelve la versión enmascarada: un span de
// código cuenta como contenido porque ningún carácter de control es espacio en blanco para trim().
function celdasInteriores(linea) {
  return sinSpansDeCodigo(linea).split('|').slice(1, -1);
}

// Los defectos de una fila, en palabras: menos/más celdas de las del esquema, o alguna celda interior
// sin texto. Vacía si la fila está bien formada.
function defectosDeCeldas(linea) {
  const celdas = celdasInteriores(linea);
  const vacias = celdas
    .map((celda, i) => (celda.trim() === '' ? i + 1 : 0))
    .filter((n) => n !== 0);
  const defectos = [];
  if (celdas.length !== CELDAS_ESPERADAS) {
    defectos.push(`${celdas.length} celdas (se esperaban ${CELDAS_ESPERADAS})`);
  }
  if (vacias.length) {
    defectos.push(`celda(s) interior(es) sin texto en la posición ${vacias.join(', ')}`);
  }
  return defectos;
}

const lineas = fs.readFileSync(gatePath, 'utf8').split('\n');
const filas = lineas
  .map((texto, i) => ({ numero: i + 1, texto }))
  .filter(({ texto }) => /^\| E-/.test(texto));

// 21 filas hay hoy (E-13E-01…E-13E-21) y el fichero es append-only: si el regex dejara de casar
// (por cambiar el prefijo o el nombre del fichero) la prueba pasaría en vacío. El piso de 19 corta eso
// sin obligar a tocar esta guarda cada vez que se añada una fila (añadir nunca baja el conteo).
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

test('toda fila «| E-» tiene sus celdas interiores con texto (esquema de 3 columnas)', () => {
  // Es la aserción que habría cazado el defecto real de `119a9e1`: no solo «cuántos pipes», sino que
  // cada celda entre el primero y el último traiga texto. Una fila con 4 pipes y la tercera celda en
  // blanco renderiza 3 columnas con la de «Resultado» vacía, y el conteo de pipes solo no la ve.
  const malas = [];
  for (const { numero, texto } of filas) {
    const defectos = defectosDeCeldas(texto);
    if (defectos.length) {
      malas.push(`línea ${numero}: ${defectos.join('; ')} → ${texto.slice(0, 24)}…`);
    }
  }
  assert.deepEqual(malas, [], 'filas de evidencia con celdas que no son las 3 con texto del esquema');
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

test('la guarda de celdas no es vacua: reproduce la forma defectuosa de 119a9e1', () => {
  // Fila bien formada de referencia: 3 celdas, las 3 con texto.
  const bien = '| E-99X-96 | corre la batería `kh13-*` y deja 22/22 **Límites:** laboratorio, sin i18n | PASS de preparación |';
  assert.deepEqual(defectosDeCeldas(bien), [], 'el caso de referencia debe ser válido');

  // El defecto real de `119a9e1`: faltó el separador antes de `**Límites:**` y las celdas 2 y 3 se
  // pegaron. Son 3 pipes y dos celdas con texto, luego el conteo de pipes ya lo ve; aquí se comprueba
  // que la guarda de celdas lo ve también, que es el punto de la round 2.
  const pegada = '| E-99X-96 | corre la batería `kh13-*` y deja 22/22 **Límites:** laboratorio, sin i18n PASS de preparación |';
  assert.equal(pipesDeFila(pegada), 3, 'el caso pegado debe reproducir los 3 pipes de 119a9e1');
  assert.deepEqual(defectosDeCeldas(pegada), ['2 celdas (se esperaban 3)'], 'la fila pegada debe salir roja');

  // El caso que el conteo de pipes NO ve y la guarda de celdas sí: 4 pipes, celda de Resultado vacía.
  const resultadoVacio = '| E-99X-95 | evidencia con texto |   |';
  assert.equal(pipesDeFila(resultadoVacio), 4, 'el caso de celda en blanco tiene los 4 pipes correctos');
  assert.deepEqual(
    defectosDeCeldas(resultadoVacio),
    ['celda(s) interior(es) sin texto en la posición 3'],
    'una celda de Resultado sin texto debe salir roja aunque los pipes cuadren',
  );

  // Y el pipe citado no convierte una celda con texto en celda vacía: el enmascarado deja el span
  // como contenido, no como nada.
  assert.deepEqual(defectosDeCeldas('| E-99X-94 | a | `clave|valor` |'), []);
});
