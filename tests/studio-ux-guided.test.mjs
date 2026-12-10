import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  buildOperatorWorkQueue,
  classifyCatalogBucket,
  CREATION_TEMPLATES,
  isSpecialistOnlySession,
  resolveStudioTabs,
  slugifyTitle,
  STUDIO_TABS,
  translateReadinessToChecklist,
} from '../src/lib/studio-ux-core.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');

function walkAstroFiles(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const abs = join(dir, entry);
    if (statSync(abs).isDirectory()) walkAstroFiles(abs, out);
    else if (entry.endsWith('.astro')) out.push(abs);
  }
  return out;
}

test('studio-ux-core: slugifyTitle, classifyCatalogBucket, templates e isSpecialistOnlySession', () => {
  assert.equal(slugifyTitle('Diagnóstico y Diseño de Colmenar Ñandú!'), 'diagnostico-y-diseno-de-colmenar-nandu');
  assert.equal(classifyCatalogBucket('acompanamiento', false), 'acompanamientos');
  assert.equal(classifyCatalogBucket('taller', false), 'talleres');
  assert.equal(classifyCatalogBucket('guia', false), 'descargables');
  assert.equal(classifyCatalogBucket('curso', true), 'cursos');
  assert.equal(CREATION_TEMPLATES.length, 4);
  assert.deepEqual(
    CREATION_TEMPLATES.map((t) => t.id),
    ['curso', 'descargable', 'evento', 'acompanamiento'],
  );

  assert.equal(isSpecialistOnlySession({ editorialRoles: ['especialista_acompanamiento'] }), true);
  assert.equal(
    isSpecialistOnlySession({ editorialRoles: ['especialista_acompanamiento', 'facilitador_mediador'] }),
    false,
  );
  assert.equal(isSpecialistOnlySession({ editorialRoles: ['autor_productor'] }), false);
  assert.equal(isSpecialistOnlySession(null), false);
});

test('translateReadinessToChecklist traduce bloqueadores técnicos a checklist humano sin snake_case', () => {
  const cases = [
    {
      tipoRecurso: 'guia',
      modalidad: 'descargable',
      blockers: [
        'licencia_no_definida',
        'sin_version_vigente_publicada',
        'sin_activos_privados_reales',
        'sin_oferta_comercial',
        'recurso_no_publicado',
      ],
    },
    {
      tipoRecurso: 'taller',
      modalidad: 'presencial',
      blockers: [
        'sin_ediciones_abiertas',
        'oferta_pausada',
        'recurso_no_publicado',
      ],
    },
    {
      tipoRecurso: 'acompanamiento',
      modalidad: 'sincronico',
      blockers: [
        'acompanamiento_definicion_incompleta',
        'acompanamiento_sin_especialista_habilitado',
        'acompanamiento_sin_capacidad_operativa',
        'acompanamiento_sin_politica_servicio',
        'sin_version_vigente_publicada',
        'sin_oferta_comercial',
        'recurso_no_publicado',
      ],
    },
  ];

  for (const c of cases) {
    const checklist = translateReadinessToChecklist(
      { eligible: false, blockers: c.blockers },
      { tipoRecurso: c.tipoRecurso, modalidad: c.modalidad },
    );
    assert.ok(checklist.items.length >= 4);
    assert.equal(checklist.isPublishedAndReady, false);
    for (const item of checklist.items) {
      assert.ok(STUDIO_TABS.includes(item.tab), `tab inválido en ${item.id}: ${item.tab}`);
      assert.doesNotMatch(item.title, /_/, `snake_case en title: ${item.title}`);
      assert.doesNotMatch(item.detail, /_/, `snake_case en detail: ${item.detail}`);
      assert.ok(item.title.length > 5 && item.detail.length > 4);
    }
    // Cada bloqueador debe apuntar al tab donde se resuelve (contrato de `data-jump-tab`).
    const tabById = Object.fromEntries(checklist.items.map((i) => [i.id, i.tab]));
    if (c.blockers.includes('sin_ediciones_abiertas')) assert.equal(tabById.edicion, 'ediciones');
    if (c.blockers.includes('sin_activos_privados_reales')) assert.equal(tabById.archivo, 'contenido');
    if (c.blockers.includes('recurso_no_publicado')) assert.equal(tabById.publicacion, 'publicar');
    assert.ok(STUDIO_TABS.includes(checklist.nextTab), `nextTab inválido: ${checklist.nextTab}`);
  }
});

test('el checklist emite los tabs nuevos del Studio único (curriculo, ediciones, estudiantes)', () => {
  const tabsDe = (checklist) => new Set(checklist.items.map((i) => i.tab));

  const curso = translateReadinessToChecklist(
    { eligible: false, blockers: ['lecciones_sin_estructura_minima'] },
    { tipoRecurso: 'curso', modalidad: 'asincrono', courseStructureOk: false },
  );
  assert.ok(tabsDe(curso).has('curriculo'), 'un curso con lecciones incompletas debe mandar al tab curriculo');

  const taller = translateReadinessToChecklist(
    { eligible: false, blockers: ['sin_ediciones_abiertas'] },
    { tipoRecurso: 'taller', modalidad: 'presencial' },
  );
  assert.ok(tabsDe(taller).has('ediciones'), 'un taller sin ediciones debe mandar al tab ediciones');

  const conMatriculas = translateReadinessToChecklist(
    { eligible: false, blockers: [] },
    { tipoRecurso: 'curso', modalidad: 'asincrono', totalMatriculas: 3, entregasPendientesCount: 2, elegiblesSinCertificado: 1 },
  );
  const itemComunidad = conMatriculas.items.find((i) => i.id === 'comunidad_estudiantes');
  assert.equal(itemComunidad?.tab, 'estudiantes');
  assert.equal(itemComunidad?.done, false);
});

test('resolveStudioTabs decide los tabs por tipo de recurso y por datos reales', () => {
  const basicos = ['ficha', 'contenido', 'precio', 'publicar'];

  // Un descargable sin programa no tiene currículo, ediciones ni estudiantes.
  assert.deepEqual(resolveStudioTabs({ tipoRecurso: 'guia' }), basicos);

  // Un curso con programa y módulos suma currículo; con ediciones y matrículas, las otras dos.
  assert.deepEqual(
    resolveStudioTabs({
      tipoRecurso: 'curso',
      tienePrograma: true,
      modulos: 2,
      ediciones: 1,
      matriculas: 4,
    }),
    ['ficha', 'contenido', 'curriculo', 'ediciones', 'estudiantes', 'precio', 'publicar'],
  );

  // Taller: ediciones siempre, sin currículo aunque tenga programa.
  assert.deepEqual(
    resolveStudioTabs({ tipoRecurso: 'taller', tienePrograma: true, modulos: 0 }),
    ['ficha', 'contenido', 'ediciones', 'precio', 'publicar'],
  );

  // Programa presencial con ediciones pero aún sin matrículas: estudiantes exige matrículas.
  assert.deepEqual(
    resolveStudioTabs({ tipoRecurso: 'curso', tienePrograma: true, modulos: 1, esPresencial: true }),
    ['ficha', 'contenido', 'curriculo', 'ediciones', 'precio', 'publicar'],
  );

  // La tabla del plan es literal: una edición abierta sin inscritos no llena el tab de estudiantes.
  assert.deepEqual(
    resolveStudioTabs({ tipoRecurso: 'curso', tienePrograma: true, modulos: 1, ediciones: 2, matriculas: 0 }),
    ['ficha', 'contenido', 'curriculo', 'ediciones', 'precio', 'publicar'],
    'ediciones abiertas no sustituyen las matrículas',
  );

  // Evento y actividad son tipos con ediciones por naturaleza, aunque no tengan programa.
  for (const tipo of ['evento', 'actividad']) {
    assert.ok(
      resolveStudioTabs({ tipoRecurso: tipo }).includes('ediciones'),
      `un ${tipo} ofrece el tab de ediciones sin necesidad de programa`,
    );
  }

  // Acompañamiento: solo los tabs básicos.
  assert.deepEqual(resolveStudioTabs({ tipoRecurso: 'acompanamiento' }), basicos);
});

test('buildOperatorWorkQueue prioriza acciones reales por rol editorial', () => {
  const recursos = [
    { slug: 'r1', estado_editorial: 'revision_tecnica' },
    { slug: 'r2', estado_editorial: 'revision_editorial' },
    { slug: 'r3', estado_editorial: 'borrador' },
  ];

  const techQueue = buildOperatorWorkQueue({
    operatorSession: { role: 'revisor', editorialRoles: ['revisor_tecnico'], marcas: ['*'] },
    recursos,
  });
  assert.deepEqual(techQueue.map((q) => q.id), ['rev_tecnica']);

  const edQueue = buildOperatorWorkQueue({
    operatorSession: { role: 'revisor', editorialRoles: ['revisor_editorial'], marcas: ['*'] },
    recursos,
  });
  assert.deepEqual(edQueue.map((q) => q.id), ['rev_editorial', 'borradores']);

  const autorQueue = buildOperatorWorkQueue({
    operatorSession: { role: 'operador', editorialRoles: ['autor_productor'], marcas: ['*'] },
    recursos,
  });
  assert.deepEqual(autorQueue.map((q) => q.id), ['borradores']);

  const facQueue = buildOperatorWorkQueue({
    operatorSession: { role: 'operador', editorialRoles: ['facilitador_mediador'], marcas: ['*'] },
    recursos,
    expedientesActivos: 3,
  });
  assert.ok(facQueue.some((q) => q.id === 'acompanamientos' && q.count === 3));
  assert.ok(facQueue.some((q) => q.id === 'asistencia'));
});

test('las vistas del Studio no exponen jerga técnica ni códigos internos prohibidos', () => {
  const files = [
    ...walkAstroFiles(join(ROOT, 'src', 'pages', 'operacion')),
    ...walkAstroFiles(join(ROOT, 'src', 'components', 'operacion')),
  ];
  assert.ok(files.length > 5);

  const forbidden = /\b(KH-05|KH-06|KH-07|KH-09|KH-11|KH-PED-016|D-PED-04|Relaciones DAG|LTEM Tier|Eventos Inbox|Marcas Hub)\b/;
  const offenders = [];
  for (const abs of files) {
    const content = readFileSync(abs, 'utf8');
    const match = content.match(forbidden);
    if (match) {
      offenders.push(`${abs}: ${match[0]}`);
    }
  }
  assert.deepEqual(offenders, [], `jerga técnica encontrada en Studio: ${offenders.join(', ')}`);
});
