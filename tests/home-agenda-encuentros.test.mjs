// KH-UX: el home ofrece acceso a la agenda de encuentros sin consultar Strapi otra vez.
//
// La sección se deriva de `item.edicionesAbiertas`, que el catálogo público ya carga, así que el
// ayudante es una capa pura de adaptación entre esa forma (camelCase, sin matrículas) y el proyector
// canónico `projectEncuentroCard`. Dos promesas que este archivo protege:
//   1. No se duplican reglas de negocio (estado, ventana de 24 h y acciones siguen en el proyector).
//   2. No se inventa disponibilidad: el catálogo no popula matrículas, así que el home nunca puede
//      afirmar cuántos cupos quedan.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { projectEncuentroCard } from '../src/lib/comunidad-tabs-core.mjs';

// Importación tolerante: mientras el módulo no exista, cada prueba falla por comportamiento ausente
// y no por un error de módulo que cancelaría el archivo entero.
const agenda = await import('../src/lib/agenda-encuentros.mjs').catch(() => ({}));
const derivarAgendaHome = agenda.derivarAgendaHome ?? (() => {
  throw new Error('derivarAgendaHome no está expuesto por src/lib/agenda-encuentros.mjs');
});

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const home = fs.readFileSync(join(appRoot, 'src/pages/index.astro'), 'utf8');

const NOW = new Date('2026-02-20T12:00:00.000Z');

// Fila `edicionesAbiertas` tal como la entrega projectPublicResource (kh-catalog-core.mjs).
const edicion = (overrides = {}) => ({
  codigo: 'ED-001',
  titulo: 'Taller de campo',
  tipoEvento: 'taller',
  modalidad: 'presencial',
  estado: 'abierta',
  fechaInicio: '2026-03-02T13:00:00.000Z',
  fechaFin: null,
  horarioTexto: '8:00 a. m. – 12:00 m.',
  ubicacion: 'Vereda La Palma, Fusagasugá',
  instructor: 'Ana Ruiz',
  requiereQr: true,
  agendaSesiones: [],
  notasLogistica: null,
  cupoMaximo: 20,
  reservasRecursoSlug: null,
  ...overrides,
});

const item = (slug, titulo, ediciones) => ({
  slug,
  titulo,
  marca: { nombre: 'Iwagé Granja' },
  edicionesAbiertas: ediciones,
});

test('derivarAgendaHome recorre las ediciones de todos los ítems y las ordena por fecha', () => {
  const items = [
    item('curso-a', 'Curso A', [edicion({ codigo: 'ED-V', titulo: 'Encuentro virtual', modalidad: 'virtual', fechaInicio: '2026-03-10T14:00:00.000Z' })]),
    item('taller-b', 'Taller B', [edicion({ codigo: 'ED-P', titulo: 'Jornada a campo', fechaInicio: '2026-03-02T13:00:00.000Z' })]),
    item('ruta-c', 'Ruta C', [edicion({ codigo: 'ED-H', titulo: 'Clínica híbrida', modalidad: 'hibrido', fechaInicio: '2026-03-05T15:00:00.000Z' })]),
  ];
  const cards = derivarAgendaHome(items, { now: NOW });
  assert.deepEqual(cards.map((c) => c.codigo), ['ED-P', 'ED-H', 'ED-V'], 'la agenda se lee de la fecha más cercana');
  assert.deepEqual(
    cards.map((c) => c.modalidadLabel),
    ['Presencial', 'Híbrido', 'Virtual en vivo'],
    'todas las modalidades entran: la agenda no filtra el formato',
  );
});

test('derivarAgendaHome entrega los seis próximos encuentros', () => {
  const items = [
    item('taller-x', 'Taller X', Array.from({ length: 9 }, (_, i) =>
      edicion({ codigo: `ED-${i}`, fechaInicio: `2026-03-${String(i + 1).padStart(2, '0')}T13:00:00.000Z` })),
    ),
  ];
  const cards = derivarAgendaHome(items, { now: NOW });
  assert.equal(cards.length, 6, 'la densidad pactada es seis tarjetas');
  assert.deepEqual(cards.map((c) => c.codigo), ['ED-0', 'ED-1', 'ED-2', 'ED-3', 'ED-4', 'ED-5'], 'corta por fecha, no por orden de catálogo');
  assert.equal(derivarAgendaHome(items, { now: NOW, limit: 3 }).length, 3, 'el límite es ajustable');
});

test('derivarAgendaHome aplica la ventana del proyector: sin fecha no hay agenda', () => {
  const items = [
    item('taller-a', 'Taller A', [
      edicion({ codigo: 'ED-EN-CURSO', estado: 'en_curso', fechaInicio: new Date(NOW.getTime() - 2 * 3600 * 1000).toISOString() }),
      edicion({ codigo: 'ED-ANTIGUO', fechaInicio: new Date(NOW.getTime() - 3 * 24 * 3600 * 1000).toISOString() }),
      edicion({ codigo: 'ED-SIN-FECHA', fechaInicio: null }),
    ]),
  ];
  const cards = derivarAgendaHome(items, { now: NOW });
  assert.deepEqual(cards.map((c) => c.codigo), ['ED-EN-CURSO'], 'conserva lo vigente y descarta lo caducado');
  assert.ok(!cards.some((c) => c.codigo === 'ED-SIN-FECHA'), 'una edición sin fecha no ocupa una tarjeta de agenda');
});

test('derivarAgendaHome no inventa disponibilidad: los cupos quedan sin confirmar', () => {
  const cards = derivarAgendaHome([item('taller-a', 'Taller A', [edicion({ cupoMaximo: 20 })])], { now: NOW });
  assert.equal(cards.length, 1);
  assert.equal(cards[0].cuposDisponibles, null, 'el catálogo no popula matrículas, así que no se puede afirmar cuántos cupos quedan');
  assert.equal(cards[0].cupoMaximo, 20, 'el aforo sí es un dato real y se conserva');
});

test('derivarAgendaHome conserva las acciones canónicas del proyector', () => {
  const items = [
    item('taller-a', 'Taller A', [edicion({ codigo: 'ED-EXT', reservasRecursoSlug: 'jornada-la-palma' })]),
    item('curso-b', 'Curso B', [edicion({ codigo: 'ED-INT', modalidad: 'virtual', fechaInicio: '2026-03-08T13:00:00.000Z' })]),
  ];
  const [ext, interno] = derivarAgendaHome(items, { now: NOW, reservasPublicUrl: 'http://127.0.0.1:4326' });
  assert.equal(ext.actionUrl, 'http://127.0.0.1:4326/reservar/jornada-la-palma', 'presencial con slug de reservas reserva fuera');
  assert.equal(ext.externalBooking, true);
  assert.equal(interno.actionUrl, '/p/curso-b', 'sin slug de reservas la acción es la ficha del recurso de origen');
  assert.equal(interno.externalBooking, false);
});

test('derivarAgendaHome enlaza cada encuentro con el recurso que lo origina', () => {
  const cards = derivarAgendaHome([item('taller-meliponas', 'Taller de meliponas', [edicion()])], { now: NOW });
  const card = cards[0];
  assert.equal(card.recursoSlug, 'taller-meliponas', 'hereda el slug del ítem: la edición no lo trae');
  assert.equal(card.titulo, 'Taller de campo');
  assert.equal(card.marcaNombre, 'Iwagé Granja', 'la marca visible viene del recurso de origen');
  assert.equal(card.horarioTexto, '8:00 a. m. – 12:00 m.');
  assert.equal(card.ubicacion, 'Vereda La Palma, Fusagasugá');
  assert.equal(card.instructorNombre, 'Ana Ruiz');
  assert.equal(
    card.cuandoLabel,
    '2 de marzo de 2026 · 8:00 a. m. – 12:00 m.',
    'la tarjeta lleva la fecha ya escrita, sin armar cadenas en la vista',
  );
});

test('la agenda no repite la fecha que el horario ya anuncia', () => {
  const horarioConFecha = 'Sábado 16 de enero 2027 · 8:00 a. m. – 3:00 p. m.';
  const cards = derivarAgendaHome(
    [item('jornada-a', 'Jornada A', [edicion({ fechaInicio: '2027-01-16T13:00:00.000Z', horarioTexto: horarioConFecha })])],
    { now: NOW },
  );
  assert.equal(cards[0].cuandoLabel, horarioConFecha, 'el horario ya dice el día: la tarjeta no lo duplica');
});

test('la fecha de la tarjeta se lee en hora de Colombia', () => {
  // 2026-03-02T01:00Z son las 8:00 p. m. del 1 de marzo en Bogotá: ese es el día que se anuncia.
  const cards = derivarAgendaHome(
    [item('jornada-b', 'Jornada B', [edicion({ fechaInicio: '2026-03-02T01:00:00.000Z', horarioTexto: '' })])],
    { now: NOW },
  );
  assert.equal(cards[0].cuandoLabel, '1 de marzo de 2026', 'la agenda no corre un día por usar la hora UTC');
});

test('derivarAgendaHome no repite una edición enlazada a varios ítems', () => {
  const compartida = edicion({ codigo: 'ED-COM', titulo: 'Día de campo' });
  const items = [
    item('guia-a', 'Guía A', [compartida]),
    item('curso-b', 'Curso B', [compartida]),
  ];
  const cards = derivarAgendaHome(items, { now: NOW });
  assert.equal(cards.length, 1, 'el mismo encuentro se muestra una sola vez');
});

test('derivarAgendaHome es tolerante con un catálogo incompleto', () => {
  assert.deepEqual(derivarAgendaHome([], { now: NOW }), [], 'catálogo vacío no inventa encuentros');
  assert.deepEqual(derivarAgendaHome(null, { now: NOW }), [], 'un catálogo ausente no rompe el home');
  assert.deepEqual(derivarAgendaHome([{ slug: 'sin-ediciones', titulo: 'Sin ediciones' }], { now: NOW }), [], 'ítem sin ediciones se ignora');
});

test('projectEncuentroCard solo afirma cupos cuando las matrículas están pobladas', () => {
  const sinMatriculas = projectEncuentroCard(
    { documentId: 'e1', estado: 'abierta', fecha_inicio: '2026-03-02T13:00:00.000Z', cupo_maximo: 20 },
    { now: NOW },
  );
  assert.equal(sinMatriculas.cuposDisponibles, null, 'sin matrículas pobladas no hay base para decir cuántos cupos quedan');

  const conMatriculas = projectEncuentroCard(
    {
      documentId: 'e2',
      estado: 'abierta',
      fecha_inicio: '2026-03-02T13:00:00.000Z',
      cupo_maximo: 15,
      matriculas: [{ estado: 'activa' }, { estado: 'cancelada' }],
    },
    { now: NOW },
  );
  assert.equal(conMatriculas.cuposDisponibles, 14, 'con matrículas la disponibilidad sí se calcula (canceladas no cuentan)');
});

test('el home monta la sección de agenda desde el catálogo ya cargado', () => {
  assert.match(home, /from '\.\.\/lib\/agenda-encuentros\.mjs'/, 'la vista consume el ayudante puro en vez de reimplementar reglas');
  assert.match(home, /derivarAgendaHome\(items/, 'la agenda se deriva del catálogo que la página ya trajo');
  assert.doesNotMatch(home, /strapiFetch[\s\S]*ediciones-cohortes/, 'el home no abre una consulta nueva a ediciones');
  assert.match(home, /Agenda de encuentros/, 'la sección tiene título legible');
  assert.match(home, /agendaEncuentros\.length > 0 &&/, 'sin encuentros la sección no se pinta');
  assert.match(home, /href="\/comunidad"/, 'la sección deja una salida a la agenda completa');
});

test('las tarjetas de la agenda enlazan seguro y no prometen cupos no verificados', () => {
  const seccion = home.slice(home.indexOf('agendaEncuentros.map'), home.indexOf('agendaEncuentros.map') + 3200);
  assert.ok(seccion.length > 200, 'existe el bloque que recorre los encuentros');
  assert.match(seccion, /href=\{enc\.actionUrl\}/, 'la acción sale del proyector, no de una ruta armada a mano');
  assert.match(seccion, /\{enc\.cuandoLabel\}/, 'la fecha la escribe el ayudante; la vista no concatena horarios');
  assert.match(seccion, /target=\{enc\.externalBooking \? '_blank' : undefined\}/, 'solo la reserva externa abre pestaña nueva');
  assert.match(seccion, /rel=\{enc\.externalBooking \? 'noopener noreferrer' : undefined\}/, 'el enlace externo conserva rel de seguridad');
  assert.doesNotMatch(seccion, /Cupos disponibles/, 'la agenda del home no publica disponibilidad que el catálogo no puede confirmar');
  assert.doesNotMatch(home, /<dl\b/, 'la sección nueva respeta la regla del home: filas etiqueta/valor sin <dl>');
});
