// tests/kh10-vocabulario-normativo.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const doc = readFileSync(fileURLToPath(new URL('../docs/kh-00/VOCABULARIO-Y-ESTADOS.md', import.meta.url)), 'utf8');

const ROLES_ALIADO = ['titular', 'operador', 'anfitrion_guia', 'proveedor'];
const ACTORES_OBJETIVO = ['cliente', 'titular', 'operador', 'anfitrion_guia', 'proveedor'];
const STAGES_JOURNEY = ['tramo_inicio', 'tramo_operacion', 'tramo_decisiones', 'tramo_colectivo', 'tramo_continuidad'];
const ANCLAS_SITIO = [
  'hospeda/propietarios', 'hospeda/propietarios/modelo-alianzas', 'hospeda/propietarios/valoracion', 'hospeda/alojamientos', 'hospeda/ayuda',
  'naturaleza/se-anfitrion', 'naturaleza/anfitriones', 'naturaleza/experiencias', 'naturaleza/programas', 'naturaleza/ayuda',
  'tierras/comprar', 'tierras/vender', 'tierras/vender/recursos', 'tierras/protocolo-vap', 'tierras/territorio', 'tierras/lab', 'tierras/propiedades',
  'cafe/proveedores', 'cafe/menu', 'cafe/visitantes', 'cafe/recetas',
  'meliponas/polinizacion', 'meliponas/tienda', 'meliponas/proyectos',
  'granja/visitas', 'granja/servicios', 'granja/subsistemas', 'granja/tienda',
];

// Lee SOLO el cuerpo de la seccion pedida. El resto del documento menciona claves en prosa
// (`marca/seccion` como formato, `hospeda/alojamientos/[slug]` como contraejemplo,
// `meliponas/trazabilidad` como exclusion documentada) y contaría como falso positivo.
function seccion(nombre) {
  const lineas = doc.split('\n');
  const i = lineas.findIndex((l) => l.trim() === `### ${nombre}`);
  assert.notEqual(i, -1, `falta la seccion ### ${nombre}`);
  const cuerpo = [];
  for (let j = i + 1; j < lineas.length; j++) {
    if (/^#{1,6}\s/.test(lineas[j]) || lineas[j].trim() === '---') break;
    cuerpo.push(lineas[j]);
  }
  return cuerpo;
}

const backticks = (l) => [...l.matchAll(/`([^`]+)`/g)].map((m) => m[1]);

// Valores de catalogo = los backticks de los bullets. Una clave declarada solo en prosa no cuenta,
// y un valor movido de seccion tampoco: cada catalogo se compara contra su propia lista.
function valoresDeBullets(nombre) {
  return seccion(nombre).filter((l) => l.startsWith('- ')).flatMap(backticks);
}

function clavesDeTabla(nombre) {
  return seccion(nombre).filter((l) => l.startsWith('| ') && !l.startsWith('|---')).flatMap(backticks);
}

for (const [nombre, valores] of Object.entries({ ROLES_ALIADO, ACTORES_OBJETIVO, STAGES_JOURNEY })) {
  test(`${nombre} declara exactamente sus valores, y solo los suyos`, () => {
    assert.deepEqual(valoresDeBullets(nombre), valores);
  });
}

test('ANCLAS_SITIO declara las veintiocho claves de la tabla y exclue la inexistente', () => {
  const claves = clavesDeTabla('ANCLAS_SITIO');
  assert.equal(claves.length, 28, `la tabla declara ${claves.length} claves, no 28`);
  assert.deepEqual([...claves].sort(), [...ANCLAS_SITIO].sort());
  assert.ok(!claves.includes('meliponas/trazabilidad'), 'meliponas/trazabilidad no existe como pagina');
});

test('las secciones 6 y 7 existen con su numeracion de nivel dos', () => {
  assert.match(doc, /^## 6\. Actores, Roles y Momentos del Recorrido/m);
  assert.match(doc, /^## 7\. Anclas de Sitio/m);
});
