import test from 'node:test';
import assert from 'node:assert/strict';
import { getLearningHighlights } from '../src/lib/learning-dashboard.mjs';

test('continue learning prioritizes an unfinished enrolled course', () => {
  const result = getLearningHighlights({ items: [
    { titulo: 'Guía', accesoVigente: true, presentacion: 'descargable' },
    { titulo: 'Curso', accesoVigente: true, programaSlug: 'curso', matricula: { progresoPct: 35 } },
    { titulo: 'Terminado', accesoVigente: true, programaSlug: 'otro', matricula: { progresoPct: 100 } },
  ], firstLessonByProgSlug: new Map([['curso', 'inicio']]) });
  assert.equal(result.continueLearning.title, 'Curso');
  assert.equal(result.continueLearning.href, '/aula/curso/inicio');
  assert.equal(result.continueLearning.progress, 35);
  assert.equal(result.completedCount, 1);
});

test('pending evidence becomes a direct next action', () => {
  const result = getLearningHighlights({ items: [], firstLessonByProgSlug: new Map(), pendingTasks: [
    { title: 'Entrega de campo', status: 'ajustes_solicitados', href: '/aula/curso/leccion' },
  ] });
  assert.equal(result.pendingTasks[0].title, 'Entrega de campo');
  assert.equal(result.pendingTasks[0].href, '/aula/curso/leccion');
});

test('an empty library has no continue action instead of a broken link', () => {
  const result = getLearningHighlights({ items: [], firstLessonByProgSlug: new Map() });
  assert.equal(result.continueLearning, null);
  assert.equal(result.activeCount, 0);
});
