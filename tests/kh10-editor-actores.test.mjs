// tests/kh10-editor-actores.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const lee = (p) => readFileSync(fileURLToPath(new URL(`../${p}`, import.meta.url)), 'utf8');

test('el panel expone dos grupos de checkboxes nuevos', () => {
  const ui = lee('src/pages/operacion/recursos/[slug].astro');
  assert.match(ui, /name="actores_objetivo"/);
  assert.match(ui, /name="anclas_sitio"/);
  assert.match(ui, /ACTORES_OBJETIVO\.map/);
  assert.match(ui, /ANCLAS_SITIO\.map/);
});

test('el envio incluye ambos campos como listas', () => {
  const ui = lee('src/pages/operacion/recursos/[slug].astro');
  assert.match(ui, /actores_objetivo: fd\.getAll\('actores_objetivo'\)/);
  assert.match(ui, /anclas_sitio: fd\.getAll\('anclas_sitio'\)/);
});

test('la api valida y hace passthrough de los dos campos', () => {
  const api = lee('src/pages/api/operacion/recursos/index.ts');
  assert.match(api, /actores_objetivo: body\.actores_objetivo/);
  assert.match(api, /anclas_sitio: body\.anclas_sitio/);
});
