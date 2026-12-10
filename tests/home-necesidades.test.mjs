// KH-UX: el hero del home deja de ser un panel de estadísticas y los dos llamados a la acción
// apuntan a destinos distintos. Las tarjetas de "¿Qué quieres resolver hoy?" pasan a ser compactas:
// icono SVG antes del título y descripción corta después, con los textos definidos en el core.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { MOMENTOS_NECESIDAD } from '../src/lib/kh-domain-core.mjs';

// Importación tolerante: mientras el core no exponga los nuevos campos, las aserciones deben fallar
// por falta de comportamiento y no por un error de módulo que ocultaría las demás pruebas.
const core = await import('../src/lib/kh-catalog-core.mjs');
const { MOMENTO_LABELS } = core;
const MOMENTO_ICONO = core.MOMENTO_ICONO ?? {};
const MOMENTO_DESCRIPCION = core.MOMENTO_DESCRIPCION ?? {};
const necesidadesDestacadas = core.necesidadesDestacadas;
const etiquetaRecursos = core.etiquetaRecursos;

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (relative) => fs.readFileSync(join(appRoot, relative), 'utf8');

const home = read('src/pages/index.astro');
const comunidad = read('src/pages/comunidad/index.astro');
const componentsCss = read('src/styles/components.css');
const icono = fs.existsSync(join(appRoot, 'src/components/ui/Icon.astro')) ? read('src/components/ui/Icon.astro') : '';

test('ningún hero muestra la cinta de cantidades', () => {
  for (const [nombre, pagina] of [['home', home], ['comunidad', comunidad]]) {
    assert.doesNotMatch(pagina, /ui-hero__panel/, `${nombre} ya no pinta el panel de métricas sobre el hero`);
    assert.doesNotMatch(pagina, /<dl\b/, `${nombre} no conserva el <dl> de conteos dentro del hero`);
  }
  assert.doesNotMatch(componentsCss, /\.ui-hero__panel/, 'la regla del panel desaparece con sus dos únicos usuarios');
});

test('los dos llamados a la acción del hero tienen destinos distintos y estables', () => {
  // El hero del home es una sección a sangre; sus dos botones son anclas estáticas.
  const hero = home.slice(home.indexOf('<section'), home.indexOf('<!-- 02'));
  const ctas = [...hero.matchAll(/<a\s+href="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(ctas.length, 2, 'el hero conserva exactamente dos llamados a la acción');
  assert.deepEqual([...new Set(ctas)].sort(), ['/explorar', '/portafolio'], 'cada botón lleva a una página distinta');
  assert.doesNotMatch(hero, /href=\{[^}]*\?/, 'ningún destino del hero depende de un contador');
});

test('el core describe e ilustra los cinco momentos de necesidad', () => {
  for (const momento of MOMENTOS_NECESIDAD) {
    assert.ok(MOMENTO_LABELS[momento], `${momento} conserva etiqueta`);
    assert.match(MOMENTO_ICONO[momento], /^M/, `${momento} define una trayectoria SVG`);
    const descripcion = MOMENTO_DESCRIPCION[momento];
    assert.ok(descripcion && descripcion.length >= 24, `${momento} tiene descripción legible`);
    assert.ok(descripcion.length <= 110, `${momento} describe en una línea corta (${descripcion.length})`);
  }
  assert.deepEqual(Object.keys(MOMENTO_ICONO).sort(), [...MOMENTOS_NECESIDAD].sort(), 'no hay iconos huérfanos ni momentos sin icono');
});

test('necesidadesDestacadas enriquece en el orden recibido y respeta el límite', () => {
  const facets = [
    { value: 'aplicar', label: 'Aplicar paso a paso', count: 4 },
    { value: 'nuevo', label: 'Empezar algo nuevo', count: 3 },
    { value: 'resolver', label: 'Resolver un problema urgente', count: 2 },
    { value: 'mas', label: 'Profundizar / escalar', count: 1 },
  ];
  const top = necesidadesDestacadas(facets, 3);
  assert.equal(top.length, 3, 'el límite se aplica después de enriquecer');
  assert.deepEqual(top.map((n) => n.value), ['aplicar', 'nuevo', 'resolver'], 'conserva el orden de las facetas');
  assert.equal(top[0].icono, MOMENTO_ICONO.aplicar);
  assert.equal(top[0].descripcion, MOMENTO_DESCRIPCION.aplicar);
  assert.equal(top[0].count, 4, 'conserva el conteo de la faceta');
  assert.deepEqual(necesidadesDestacadas([], 4), [], 'sin facetas no inventa necesidades');
  const [desconocida] = necesidadesDestacadas([{ value: 'futuro', label: 'Por definir', count: 9 }], 4);
  assert.equal(desconocida.icono, undefined, 'un valor fuera de catálogo no rompe la página');
});

test('la tarjeta de momento es compacta: icono antes del título y descripción después', () => {
  assert.match(home, /seisMomentos\.map\(/, 'la página recorre sus momentos desde datos, sin adivinar textos');
  assert.doesNotMatch(home, /min-h-\d+[^"]*flex-col justify-between/, 'se eliminó la altura mínima que estiraba la tarjeta');
  const posicionIcono = home.indexOf('viewBox="0 0 24 24"');
  const posicionTitulo = home.indexOf('{m.nombre}');
  const posicionDescripcion = home.indexOf('{m.desc}');
  assert.ok(posicionIcono > -1, 'la tarjeta renderiza el icono SVG');
  assert.ok(posicionIcono < posicionTitulo, 'el icono va antes del título');
  assert.ok(posicionTitulo < posicionDescripcion, 'la descripción va después del título');
  assert.match(icono, /viewBox="0 0 24 24"/, 'el icono usa una retícula 24 con trazos actuales');
  assert.match(icono, /aria-hidden="true"/, 'el icono decorativo no se anuncia a lectores de pantalla');
  assert.match(icono, /stroke-width/, 'los iconos van delineados, no rellenos');
});

test('el conteo de recursos se lee en singular cuando hay uno solo', () => {
  assert.equal(etiquetaRecursos(1), '1 recurso');
  assert.equal(etiquetaRecursos(0), '0 recursos');
  assert.equal(etiquetaRecursos(12), '12 recursos');
  const [unica] = necesidadesDestacadas([{ value: 'nuevo', label: 'Empezar algo nuevo', count: 1 }], 4);
  assert.equal(unica.conteo, '1 recurso', 'la tarjeta recibe la etiqueta ya escrita por el core');
  assert.doesNotMatch(home, /\{necesidad\.count\} recursos/, 'la tarjeta no concatena el plural a mano');
  assert.doesNotMatch(home, /\|\| 0\} recursos/, 'las áreas del catálogo tampoco');
});
