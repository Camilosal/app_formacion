import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

// KH-14.2 · HU-15-01 — Guardia de integridad de la matriz de validación integral.
//
// NO ejecuta la app ni el navegador: es determinista y corre siempre. Su trabajo es impedir que la
// "evidencia atribuible" de I5 se degrade por derivas o por fabricar conformidad. El epic lo exige
// con claridad (PM-09: "NOT_RUN y NA no son PASS"; PM-06: "no etiquetar todos los escenarios PASS
// por la mera existencia de código" y "no declarar AA solo por axe"). La matriz canónica vive en
//   docs/kh-14 Interfaz UX/kh-14.2/evidencias/i5/matriz-validacion.csv
// y este test audita sus afirmaciones contra el filesystem real: si alguien pinta de PASS un
// escenario que tiene componente manual, o cita un archivo de prueba que no existe, la suite se
// pone en rojo. Así la matriz deja de ser prosa y pasa a ser un contrato verificado.

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const MATRIX = join(appRoot, 'docs/kh-14 Interfaz UX/kh-14.2/evidencias/i5/matriz-validacion.csv');
const TESTS_DIR = join(appRoot, 'tests');

const ESTADOS_NORMATIVOS = new Set(['PASS', 'PARCIAL', 'NOT_RUN', 'NA']);
const VOCAB = ['V01','V02','V03','V04','V05','V06','V07','V08','V09','V10','V11','V12','V13','V14','V15','V16','V17','V18'];

function leerMatriz() {
  const raw = fs.readFileSync(MATRIX, 'utf8');
  const lineas = raw.split(/\r?\n/).filter((l) => l.trim() !== '');
  const [cabecera, ...filas] = lineas;
  const cols = cabecera.split(',');
  assert.deepEqual(cols, ['escenario','hu_relacionados','capa_automatizada_tests','parte_manual','estado','exclusion_na'],
    'la matriz debe tener exactamente las seis columnas del contrato de evidencia de PM-06');
  return filas.map((fila) => {
    const partes = fila.split(',');
    assert.equal(partes.length, cols.length, `fila de ancho inesperado (${partes.length} cols): ${fila}`);
    return Object.fromEntries(cols.map((c, i) => [c, partes[i].trim()]));
  });
}

// Los tokens de capa que nombran archivos de prueba (los demás, como "npm test (suite completa)" o
// el marcador "—", no son rutas y se ignoran para la comprobación de existencia).
function archivosCitados(campo) {
  return campo
    .split(';')
    .map((t) => t.trim())
    .filter((t) => /\.(mjs|spec\.ts)$/.test(t));
}

function citadoExiste(token) {
  return fs.existsSync(join(TESTS_DIR, token));
}

const matriz = leerMatriz();

test('HU-15-01: la matriz cubre los 18 escenarios V01-V18 sin duplicados ni huecos', () => {
  const ids = matriz.map((r) => r.escenario);
  assert.deepEqual([...ids].sort(), [...VOCAB].sort(), 'la matriz debe contener exactamente V01..V18');
  assert.equal(new Set(ids).size, ids.length, 'no puede haber escenarios duplicados');
});

test('HU-15-01: los estados pertenecen al vocabulario normativo (PASS/PARCIAL/NOT_RUN/NA)', () => {
  for (const r of matriz) {
    assert.ok(ESTADOS_NORMATIVOS.has(r.estado), `${r.escenario}: estado no normativo "${r.estado}"`);
  }
});

test('HU-15-01: ningún escenario con parte manual puede declararse PASS (no aprobar por existencia de código)', () => {
  const ofensores = matriz
    .filter((r) => r.parte_manual && r.parte_manual !== '—' && r.estado === 'PASS')
    .map((r) => r.escenario);
  assert.deepEqual(ofensores, [],
    `escenarios con parte manual no automatizable no pueden ser PASS: ${ofensores.join(', ')}`);
});

test('HU-15-01: toda capa automatizada citada existe realmente en tests/ (anti-deriva de la evidencia)', () => {
  const rotos = [];
  for (const r of matriz) {
    for (const token of archivosCitados(r.capa_automatizada_tests)) {
      if (!citadoExiste(token)) rotos.push(`${r.escenario}→${token}`);
    }
  }
  assert.deepEqual(rotos, [], `la matriz cita archivos de prueba inexistentes: ${rotos.join(', ')}`);
});

test('HU-15-01: cada escenario PASS se apoya en al menos una prueba que existe (PASS sin evidencia está prohibido)', () => {
  const sinEvidencia = matriz
    .filter((r) => r.estado === 'PASS')
    .filter((r) => archivosCitados(r.capa_automatizada_tests).filter(citadoExiste).length === 0)
    .map((r) => r.escenario);
  assert.deepEqual(sinEvidencia, [],
    `escenarios marcados PASS sin ningún archivo de prueba real que los respalde: ${sinEvidencia.join(', ')}`);
});

test('HU-15-01: V06 (bloqueante por PM-06) está cubierto por pruebas que existen y no es NOT_RUN ni NA', () => {
  const v06 = matriz.find((r) => r.escenario === 'V06');
  assert.ok(v06, 'V06 debe estar en la matriz');
  assert.ok(v06.estado === 'PASS' || v06.estado === 'PARCIAL',
    `V06 es bloqueante y no puede quedar en ${v06.estado}`);
  const respaldo = archivosCitados(v06.capa_automatizada_tests).filter(citadoExiste);
  assert.ok(respaldo.length > 0, 'V06 debe citar pruebas que existen (runtime + contrato de readiness)');
});

test('HU-15-01: V17 y V18 quedan PARCIAL con la exclusión del motor persistido (K11) registrada y no son PASS', () => {
  for (const id of ['V17', 'V18']) {
    const r = matriz.find((x) => x.escenario === id);
    assert.ok(r, `${id} debe estar en la matriz`);
    assert.equal(r.estado, 'PARCIAL', `${id} debe ser PARCIAL: la parte automatizable existe, la persistencia experimental no`);
    assert.match(r.exclusion_na, /K11|DEC-EXP|excluida|excluido/,
      `${id} debe declarar explícitamente la exclusión del motor persistido (DEC-EXP/K11)`);
  }
});

test('HU-15-01: la accesibilidad (V10) y la recuperación (V11) no se inflan a PASS y declaran su límite', () => {
  const v10 = matriz.find((r) => r.escenario === 'V10');
  assert.notEqual(v10.estado, 'PASS', 'V10 no puede ser PASS: exige revisión manual (PM-06)');
  assert.match(v10.exclusion_na, /axe/, 'V10 debe dejar constancia de que axe no basta para AA');
  const v11 = matriz.find((r) => r.escenario === 'V11');
  assert.notEqual(v11.estado, 'PASS', 'V11 no puede ser PASS: el RUM en campo sigue siendo laboratorio');
  assert.match(v11.exclusion_na, /p75|campo|RUM|laboratorio/i, 'V11 debe distinguir laboratorio de campo');
});
