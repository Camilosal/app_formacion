import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  classifyResourceStructureFamily,
  createEmptyResourceStructure,
  evaluateResourceStructureMinimums,
  resolveResourceStructure,
  RESOURCE_SECTION_BLUEPRINTS,
  validateAndNormalizeResourceStructure,
} from '../src/lib/resource-structure-core.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const lee = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('classifyResourceStructureFamily y blueprints cubren descargables, eventos, microlecciones, acompañamientos y cursos', () => {
  assert.equal(classifyResourceStructureFamily('guia'), 'descargable');
  assert.equal(classifyResourceStructureFamily('kit_tecnico'), 'descargable');
  assert.equal(classifyResourceStructureFamily('taller'), 'evento');
  assert.equal(classifyResourceStructureFamily('actividad'), 'evento');
  assert.equal(classifyResourceStructureFamily('microleccion'), 'microleccion');
  assert.equal(classifyResourceStructureFamily('acompanamiento'), 'acompanamiento');
  assert.equal(classifyResourceStructureFamily('curso'), 'curso');

  for (const fam of ['descargable', 'evento', 'microleccion', 'acompanamiento']) {
    const bp = RESOURCE_SECTION_BLUEPRINTS[fam];
    assert.ok(Array.isArray(bp) && bp.length >= 4);
    assert.equal(bp[0].key, 'introduccion');
    assert.equal(bp[0].required, true);
  }
});

test('validateAndNormalizeResourceStructure valida descargables, eventos, microlecciones y acompañamientos y bloquea XSS', () => {
  const micro = createEmptyResourceStructure('microleccion');
  micro.secciones.introduccion.contenido = '<p>Por qué medir pH antes de fertilizar.</p>';
  micro.secciones.capsula.items = [
    { tipo: 'video', titulo: 'Demostración', proveedor: 'youtube', video_id: 'https://youtu.be/abc123XYZ99' },
    { tipo: 'animacion', titulo: 'Curva pH', url: 'https://view.genially.com/ph' },
  ];
  micro.secciones.verificacion = {
    pregunta_activa: true,
    pregunta: '¿Qué rango de pH favorece asimilación general?',
    opciones: ['5.8 a 6.5', '1.0 a 2.0'],
    correcta: 0,
    explicacion: 'En ese rango los macronutrientes quedan disponibles.',
    reto_titulo: 'Prueba rápida',
    reto_descripcion: 'Mide 2 muestras hoy.',
    reto_pasos: ['Tomar muestra', 'Anotar lectura'],
  };

  const okRes = validateAndNormalizeResourceStructure('microleccion', micro);
  assert.equal(okRes.ok, true);
  if (okRes.ok) {
    assert.equal(okRes.estructura.secciones.capsula.items[0].video_id, 'abc123XYZ99');
  }

  const badMicro = createEmptyResourceStructure('microleccion');
  badMicro.secciones.capsula.items = [{ tipo: 'animacion', titulo: 'Bad', url: 'javascript:alert(1)' }];
  assert.equal(validateAndNormalizeResourceStructure('microleccion', badMicro).ok, false);

  const badQuiz = createEmptyResourceStructure('microleccion');
  badQuiz.secciones.verificacion = { pregunta_activa: true, pregunta: '', opciones: ['Solo una'] };
  assert.equal(validateAndNormalizeResourceStructure('microleccion', badQuiz).ok, false);
});

test('evaluateResourceStructureMinimums detecta faltantes por tipo y resuelve estructuras legacy sin perder datos', () => {
  const guiaParcial = {
    tipo_recurso: 'guia',
    procedencia_json: {
      estructura_contenido: {
        version: 1,
        familia: 'descargable',
        secciones: {
          introduccion: { contenido: 'Introducción lista.' },
          guia_uso: { contenido: '', pasos: [] },
        },
      },
    },
  };
  const checkParcial = evaluateResourceStructureMinimums(guiaParcial);
  assert.equal(checkParcial.applicable, true);
  assert.equal(checkParcial.ok, false);
  assert.deepEqual(checkParcial.missing.map((m) => m.key), ['guia_uso']);

  const eventoLegacy = {
    tipo_recurso: 'taller',
    descripcion: 'Taller presencial de manejo de colmenas.',
    procedencia_json: {
      requisitos_limitaciones: ['Overol limpio', 'Botas cerradas'],
    },
  };
  const resolvedEvento = resolveResourceStructure(eventoLegacy, {
    ediciones: [{ agenda_sesiones_json: [{ titulo: 'Apertura de cámara', hora_inicio: '08:00', hora_fin: '09:30' }] }],
  });
  assert.equal(resolvedEvento.secciones.agenda.bloques.length, 1);
  const checkEvento = evaluateResourceStructureMinimums(eventoLegacy, {
    ediciones: [{ agenda_sesiones_json: [{ titulo: 'Apertura de cámara', hora_inicio: '08:00', hora_fin: '09:30' }] }],
  });
  assert.equal(checkEvento.ok, true);
  assert.equal(checkEvento.completedRequired, 3);

  const cursoSkip = evaluateResourceStructureMinimums({ tipo_recurso: 'curso' });
  assert.equal(cursoSkip.applicable, false);
  assert.equal(cursoSkip.ok, true);
});

test('contratos Fase 2 en APIs, editor Studio y ficha pública cumplen arquitectura y UX limpia', () => {
  const estructuraApi = lee('src/pages/api/operacion/recursos/estructura.ts');
  assert.match(estructuraApi, /validateAndNormalizeResourceStructure/);
  assert.match(estructuraApi, /scanForbiddenVakContent/);

  const recursosApi = lee('src/pages/api/operacion/recursos/index.ts');
  assert.match(recursosApi, /existingEstructura/);

  const gobApi = lee('src/pages/api/operacion/recursos/gobernanza.ts');
  assert.match(gobApi, /resource_structure_incomplete/);

  const editor = lee('src/components/operacion/ResourceStructureEditor.astro');
  assert.match(editor, /Mapa de secciones/);
  assert.doesNotMatch(editor, /\bmax-w-(4xl|5xl|6xl|7xl)\b/);
  assert.doesNotMatch(editor, /\b(KH-05|KH-07|KH-09|KH-11|LTEM)\b/);

  const ficha = lee('src/components/recurso/ResourceContents.astro');
  assert.match(ficha, /data-resource-section-tab/);
  assert.match(ficha, /Ver todo/);
});
