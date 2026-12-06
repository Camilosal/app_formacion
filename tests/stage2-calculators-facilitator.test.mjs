import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  applyFeaturedToRubricPayload,
  computeFacilitator3DAnalytics,
  countToolRunsInChecklist,
  isFeaturedEntrega,
} from '../src/lib/facilitator-analytics-core.mjs';
import {
  evaluateLessonMinimums,
  NATIVE_TOOLS_CATALOG,
  VALID_HERRAMIENTA_MODOS,
  validateAndNormalizeLessonStructure,
} from '../src/lib/lesson-structure-core.mjs';
import {
  computeBarnizadoFormula,
  computeBiocorralRacion,
  evaluateVapMatrix,
  VALID_NATIVE_TOOL_IDS,
} from '../src/lib/native-calculators-core.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');

test('Etapa 2: calculadoras nativas BioCorral, VAP y Barnizado producen cálculos exactos y seguros', () => {
  assert.deepEqual(VALID_NATIVE_TOOL_IDS, ['biocorral_racion', 'vap_matrix', 'barnizado_calc']);
  assert.equal(NATIVE_TOOLS_CATALOG.length, 3);

  const bc = computeBiocorralRacion({ birds: 90, gramPerBird: 120, gainKg: 5.8 });
  assert.equal(bc.dailyKg, 10.8);
  assert.equal(bc.weeklyKg, 75.6);
  assert.equal(bc.conversionEst, 1.86);
  const bcClamped = computeBiocorralRacion({ birds: -5, gramPerBird: 1, gainKg: 0 });
  assert.equal(bcClamped.birds, 1);
  assert.equal(bcClamped.gramPerBird, 20);
  assert.equal(bcClamped.gainKg, 0.2);

  const vapOk = evaluateVapMatrix({
    fisico: 'viable',
    juridico: 'viable',
    normativo: 'viable',
    ambiental: 'viable',
  });
  assert.equal(vapOk.status, 'viable');
  assert.equal(vapOk.tone, 'success');

  const vapCond = evaluateVapMatrix({
    fisico: 'viable',
    juridico: 'condicionado',
    normativo: 'viable',
    ambiental: 'viable',
  });
  assert.equal(vapCond.status, 'condicionado');
  assert.equal(vapCond.counts.condicionado, 1);

  const vapBad = evaluateVapMatrix({
    fisico: 'viable',
    juridico: 'no_viable',
    normativo: 'condicionado',
    ambiental: 'viable',
  });
  assert.equal(vapBad.status, 'no_viable');
  assert.equal(vapBad.counts.noViable, 1);

  const bn = computeBarnizadoFormula({ area: 2.5, coats: 2 });
  assert.equal(bn.totalGrams, 400);
  assert.equal(bn.carnaubaGrams, 30);
  assert.equal(bn.abejasGrams, 60);
  assert.equal(bn.linazaMl, 210);
  assert.equal(bn.naranjaMl, 100);
});

test('Etapa 2: lesson-structure-core valida modo nativa sin URL externa', () => {
  assert.ok(VALID_HERRAMIENTA_MODOS.includes('nativa'));

  const badNative = validateAndNormalizeLessonStructure({
    version: 1,
    estaciones: {
      introduccion: { contenido: '<p>Intro</p>' },
      capsula: { items: [{ tipo: 'texto', titulo: 'Lectura', contenido: '<p>Texto</p>' }] },
      herramienta: { activo: true, modo: 'nativa', herramienta_nativa: 'desconocida' },
      evaluacion: { activo: true, preguntas: [{ pregunta: '¿Ok?', opciones: ['Sí', 'No'], correcta: 0 }] },
      reto: { pasos: ['Paso 1'] },
    },
  });
  assert.equal(badNative.ok, false);

  const goodNative = validateAndNormalizeLessonStructure({
    version: 1,
    estaciones: {
      introduccion: { contenido: '<p>Intro</p>' },
      capsula: { items: [{ tipo: 'texto', titulo: 'Lectura', contenido: '<p>Texto</p>' }] },
      herramienta: {
        activo: true,
        modo: 'nativa',
        herramienta_nativa: 'biocorral_racion',
        instrucciones: 'Ingresa el tamaño de tu lote.',
      },
      evaluacion: { activo: true, preguntas: [{ pregunta: '¿Ok?', opciones: ['Sí', 'No'], correcta: 0 }] },
      reto: { pasos: ['Paso 1'] },
    },
  });
  assert.equal(goodNative.ok, true);
  assert.equal(goodNative.estructura.estaciones.herramienta.modo, 'nativa');
  assert.equal(goodNative.estructura.estaciones.herramienta.herramienta_nativa, 'biocorral_racion');
  assert.ok(goodNative.estructura.estaciones.herramienta.titulo.length > 0);

  const mins = evaluateLessonMinimums(goodNative.estructura);
  assert.equal(mins.ok, true);
  assert.equal(mins.stationsStatus.herramienta.complete, true);
  assert.ok(mins.activeStations.includes('herramienta'));
});

test('Etapa 2: facilitator-analytics-core mide Consumo, Uso y Aplicación y preserva rúbrica al destacar casos', () => {
  const existingRubric = {
    ok: true,
    scores: { A_diagnostico: 3, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 4 },
    promedio: 3.5,
    aprobada: true,
  };
  const updated = applyFeaturedToRubricPayload(existingRubric, true);
  assert.equal(updated.casoDestacado, true);
  assert.equal(updated.promedio, 3.5);
  assert.equal(updated.scores.B_ejecucion, 4);
  assert.equal(isFeaturedEntrega({ rubrica_evaluacion_json: updated }), true);
  assert.equal(isFeaturedEntrega({ rubrica_evaluacion_json: applyFeaturedToRubricPayload(updated, false) }), false);

  assert.equal(countToolRunsInChecklist(['reto:0', 'herramienta:biocorral_racion', 'herramienta:vap_matrix']), 2);

  const analytics = computeFacilitator3DAnalytics({
    matriculas: [
      {
        documentId: 'mat-1',
        progreso_pct: 50,
        programa: {
          documentId: 'prog-1',
          slug: 'curso-biocorral',
          titulo: 'Manejo BioCorral',
          modulos: [{ lecciones: [{ documentId: 'l1' }, { documentId: 'l2' }] }],
        },
      },
    ],
    progresos: [
      {
        estado: 'completada',
        puntaje_quiz: 90,
        checklist_marcado_json: ['reto:0', 'herramienta:biocorral_racion'],
        matricula: { programa: { documentId: 'prog-1', slug: 'curso-biocorral', titulo: 'Manejo BioCorral' } },
      },
    ],
    entregas: [
      {
        documentId: 'ent-1',
        estado_revision: 'aprobada',
        rubrica_evaluacion_json: updated,
        matricula: { programa: { documentId: 'prog-1', slug: 'curso-biocorral', titulo: 'Manejo BioCorral' } },
      },
      {
        documentId: 'ent-2',
        estado_revision: 'pendiente',
        rubrica_evaluacion_json: null,
        matricula: { programa: { documentId: 'prog-1', slug: 'curso-biocorral', titulo: 'Manejo BioCorral' } },
      },
    ],
    proyectos: [
      {
        matricula: { programa: { documentId: 'prog-1', slug: 'curso-biocorral', titulo: 'Manejo BioCorral' } },
        hitos: [{ estado: 'completado' }, { estado: 'pendiente' }],
      },
    ],
  });

  assert.equal(analytics.global.matriculasCount, 1);
  assert.equal(analytics.global.totalToolRuns, 1);
  assert.equal(analytics.global.totalDestacados, 1);
  assert.equal(analytics.global.totalAprobadas, 1);
  assert.equal(analytics.byProgram.length, 1);

  const p1 = analytics.byProgram[0];
  assert.equal(p1.consumoPct, 50); // 1 completada de 2 esperadas
  assert.equal(p1.usoPct, 92); // avg(tool=100, quiz=90, entregas avg(100,70)=85) -> 91.67 => 92
  assert.equal(p1.aplicacionPct, 50); // 75% * 50% aprobadas + 25% * 50% hitos = 50%
});

test('Etapa 2: integración UI en Studio, Aula, Progreso API y Consola de Entregas sin jerga', () => {
  const studioLesson = read('src/pages/operacion/cursos/[slug]/lecciones/[leccionId].astro');
  assert.match(studioLesson, /value="nativa"/);
  assert.match(studioLesson, /id="her-nativa"/);
  assert.doesNotMatch(studioLesson, /\b(KH-05|KH-07|KH-09|KH-11|LTEM|D-PED-04)\b/);

  const aula = read('src/pages/aula/[programa]/[leccion].astro');
  assert.match(aula, /<NativeLessonToolHost[\s\S]*client:load/);

  const progresoApi = read('src/pages/api/aula/progreso.ts');
  assert.match(progresoApi, /herramientaEjecutada/);

  const entregasPage = read('src/pages/operacion/entregas.astro');
  assert.match(entregasPage, /Panorama por programa \(Consumo · Uso · Aplicación\)/);
  assert.match(entregasPage, /toggle-featured-btn/);
  assert.match(entregasPage, /casoDestacado/);
  assert.doesNotMatch(entregasPage, /\b(EMT|D-PED-04|LTEM)\b/);

  const revisarApi = read('src/pages/api/operacion/entregas/revisar.ts');
  assert.match(revisarApi, /toggle_featured/);
  assert.doesNotMatch(revisarApi, /\(D-PED-04\)/);
});
