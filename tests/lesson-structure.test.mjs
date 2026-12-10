import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { validateAndNormalizeBloques } from '../src/lib/bloques-builder-core.mjs';
import {
  createEmptyLessonStructure,
  deriveLessonStructureFromBlocks,
  evaluateCourseLessonsMinimums,
  evaluateLessonMinimums,
  LESSON_STATIONS,
  projectStructureToBloques,
  resolveLessonStructure,
  validateAndNormalizeLessonStructure,
} from '../src/lib/lesson-structure-core.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const lee = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('LESSON_STATIONS define exactamente las 7 estaciones pedagógicas en orden lógico', () => {
  assert.deepEqual(
    LESSON_STATIONS.map((s) => s.key),
    ['introduccion', 'capsula', 'descargables', 'herramienta', 'evaluacion', 'entregable', 'reto'],
  );
});

test('validateAndNormalizeLessonStructure acepta audio privado, animación segura, simulador, caso y reto', () => {
  const raw = createEmptyLessonStructure();
  raw.estaciones.introduccion.contenido = '<p>Presentación de la lección sobre bioseguridad.</p>';
  raw.estaciones.introduccion.objetivos = ['Identificar puntos críticos', 'Aplicar protocolo diario'];
  raw.estaciones.capsula.items = [
    { tipo: 'texto', titulo: 'Conceptos base', contenido: '<p>Texto conceptual.</p>' },
    { tipo: 'video', titulo: 'Video guía', proveedor: 'youtube', video_id: 'https://youtu.be/abc123XYZ99', duracion_seg: 120 },
    { tipo: 'audio', titulo: 'Podcast de campo', origen: 'privado', ruta_privada: 'demo/1.0.0/audio.mp3', nombre_archivo: 'audio.mp3' },
    { tipo: 'animacion', titulo: 'Diagrama animado', url: 'https://view.genially.com/demo', alto_px: 480 },
  ];
  raw.estaciones.descargables.items = [
    { titulo: 'Lista PDF', tipo_archivo: 'pdf', ruta_privada: 'demo/1.0.0/lista.pdf', requiere_matricula: true },
  ];
  raw.estaciones.herramienta = {
    activo: true,
    titulo: 'Simulador de ración',
    modo: 'iframe',
    url: 'https://biocorral.iwage.co/simulador',
    alto_px: 520,
    instrucciones: 'Ingresa el número de aves.',
  };
  raw.estaciones.evaluacion = {
    activo: true,
    titulo: 'Caso de granja',
    modalidad: 'casos',
    caso_contexto: '<p>Lote con caída de postura del 12%.</p>',
    puntaje_minimo: 80,
    preguntas: [
      { pregunta: '¿Qué revisas primero?', opciones: ['Agua y temperatura', 'Cambiar pintura'], correcta: 0, explicacion: 'El estrés hídrico impacta en horas.' },
    ],
  };
  raw.estaciones.entregable = {
    activo: true,
    titulo: 'Registro fotográfico',
    consigna: 'Sube evidencia de calibración de bebederos.',
    formatos_esperados: ['texto', 'archivo'],
    criterios: 'Foto nítida y conclusión breve.',
    requiere_revision_docente: true,
  };
  raw.estaciones.reto = {
    titulo: 'Reto semanal',
    desafio: 'Audita bebederos durante 3 días.',
    pasos: ['Medir altura', 'Medir presión'],
    enlace_practica: '/registros',
    advertencia_seguridad: 'Cierra llave de paso antes de desmontar.',
  };

  const res = validateAndNormalizeLessonStructure(raw);
  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.estructura.estaciones.capsula.items[1].video_id, 'abc123XYZ99');
    assert.equal(res.estructura.estaciones.capsula.items[2].origen, 'privado');
    assert.equal(res.estructura.estaciones.capsula.items[3].url, 'https://view.genially.com/demo');
    assert.equal(res.estructura.estaciones.herramienta.activo, true);
    assert.equal(res.estructura.estaciones.evaluacion.modalidad, 'casos');

    const proj = projectStructureToBloques(res.estructura, []);
    const blockRes = validateAndNormalizeBloques(proj);
    assert.equal(blockRes.ok, true);
    assert.equal(res.estructura.estaciones.descargables.items[0].bloqueIndex, 3);
  }
});

test('validateAndNormalizeLessonStructure bloquea URLs inseguras javascript: o rutas privadas con traversal', () => {
  const badAnim = createEmptyLessonStructure();
  badAnim.estaciones.capsula.items = [{ tipo: 'animacion', titulo: 'XSS', url: 'javascript:alert(1)' }];
  assert.equal(validateAndNormalizeLessonStructure(badAnim).ok, false);

  const badHer = createEmptyLessonStructure();
  badHer.estaciones.herramienta = { activo: true, titulo: 'X', url: 'javascript:void(0)', modo: 'iframe' };
  assert.equal(validateAndNormalizeLessonStructure(badHer).ok, false);

  const badAudio = createEmptyLessonStructure();
  badAudio.estaciones.capsula.items = [{ tipo: 'audio', titulo: 'X', origen: 'privado', ruta_privada: '../etc/passwd' }];
  assert.equal(validateAndNormalizeLessonStructure(badAudio).ok, false);
});

test('deriveLessonStructureFromBlocks convierte lecciones BioCorral legacy sin perder mínimos ni campo-10-pasos', () => {
  const legacyBloques = [
    {
      __component: 'leccion.campo-10-pasos',
      lesson_key: 'p1-bioseguridad',
      block1_field_question: '¿Cómo blindar el galpón?',
      block2_learning_benefit: 'Reduce mortalidad evitable.',
      block3_plain_explanation: 'Control de accesos y pediluvio.',
      block4_species_stage_example: 'Aplicar antes de ingreso de pollitas.',
      block5_checklist_json: ['Preparar solución', 'Instalar tapete'],
      block6_practice_task: 'Registra reposición de pediluvio 5 días.',
      block7_practice_module_href: '/registros',
      block8_follow_up_insight_family: 'bioseguridad',
      block9_network_category: 'formacion',
      block10_editorial_meta_json: { version: '1.0.0', sources: ['Manual BioCorral'] },
    },
    {
      __component: 'leccion.recurso-descargable',
      titulo: 'Ficha de campo PDF',
      tipo_archivo: 'pdf',
      activo_key: 'act-ficha-1',
    },
    {
      __component: 'leccion.quiz',
      titulo: 'Comprensión',
      puntaje_minimo: 75,
      preguntas_json: [
        { pregunta: '¿Para qué sirve el pediluvio?', opciones: ['Desinfección de calzado', 'Decoración'], correcta: 0 },
      ],
    },
  ];

  const derived = deriveLessonStructureFromBlocks(legacyBloques);
  const min = evaluateLessonMinimums(derived, { hasLegacyCampo10: true });
  assert.equal(min.ok, true);
  assert.equal(min.completedRequired, 4);
  assert.deepEqual(min.activeStations, ['introduccion', 'capsula', 'descargables', 'evaluacion', 'reto']);

  const projected = projectStructureToBloques(derived, legacyBloques);
  assert.equal(projected.some((b) => b.__component === 'leccion.campo-10-pasos'), true);
});

test('evaluateLessonMinimums y evaluateCourseLessonsMinimums detectan exactamente qué estación falta', () => {
  const est = createEmptyLessonStructure();
  est.estaciones.introduccion.contenido = 'Introducción clara.';
  est.estaciones.capsula.items = [{ tipo: 'texto', titulo: 'Teoría', contenido: 'Base conceptual.' }];
  // Falta evaluación/entregable y reto
  const partialMin = evaluateLessonMinimums(est);
  assert.equal(partialMin.ok, false);
  assert.equal(partialMin.completedRequired, 2);
  assert.deepEqual(
    partialMin.missing.map((m) => m.key),
    ['verificacion', 'reto'],
  );

  // Al agregar entregable + reto pasa a 4/4 sin necesidad de quiz obligatorio
  est.estaciones.entregable = { activo: true, titulo: 'Reporte', consigna: 'Envía foto del ensayo.' };
  est.estaciones.reto = { titulo: 'Reto', desafio: 'Ejecuta prueba piloto.', pasos: [] };
  const okWithEntregable = evaluateLessonMinimums(est);
  assert.equal(okWithEntregable.ok, true);
  assert.equal(okWithEntregable.completedRequired, 4);
  assert.equal(okWithEntregable.activeStations.includes('evaluacion'), false);
  assert.equal(okWithEntregable.activeStations.includes('entregable'), true);

  const emptyCourse = evaluateCourseLessonsMinimums([]);
  assert.equal(emptyCourse.ok, false);

  const mixedCourse = evaluateCourseLessonsMinimums([
    {
      titulo: 'Módulo 1',
      lecciones: [
        { documentId: 'l1', slug: 'l1', titulo: 'Lección completa', estructura_json: est },
        { documentId: 'l2', slug: 'l2', titulo: 'Lección vacía', bloques: [] },
      ],
    },
  ]);
  assert.equal(mixedCourse.ok, false);
  assert.equal(mixedCourse.incompleteLessons.length, 1);
  assert.equal(mixedCourse.incompleteLessons[0].titulo, 'Lección vacía');
});

test('Studio, Aula y APIs cumplen contratos de estaciones, repaso, audio privado y bloqueo al publicar', () => {
  const editor = lee('src/pages/operacion/cursos/[slug]/lecciones/[leccionId].astro');
  // El mapa de la lección es la navegación de estaciones (`#stations-nav`); se afirma por su
  // contrato real de DOM y su nombre accesible, no por un literal de encabezado.
  assert.match(editor, /id="stations-nav"/);
  assert.match(editor, /aria-label="Estaciones de la lección"/);
  assert.doesNotMatch(editor, /\b(KH-05|KH-07|KH-09|KH-11|LTEM)\b/);

  const aula = lee('src/pages/aula/[programa]/[leccion].astro');
  assert.match(aula, /data-aula-station-tab/);
  assert.match(aula, /Ver todo para repasar/);
  assert.match(aula, /\/api\/aula\/audio\//);
  assert.doesNotMatch(aula, /\b(KH-09|LTEM Capa 2|LTEM Tier 6)\b/);

  const programaApi = lee('src/pages/api/operacion/cursos/programa.ts');
  const gobApi = lee('src/pages/api/operacion/recursos/gobernanza.ts');
  assert.match(programaApi, /course_lessons_incomplete/);
  assert.match(gobApi, /course_lessons_incomplete/);
  assert.equal(resolveLessonStructure(null).version, 1);
});
