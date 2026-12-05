import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('resource detail is composed from focused public sections', () => {
  const page = read('src/pages/p/[slug].astro');
  for (const section of ['ResourceHero', 'ResourceAccessPanel', 'ResourceContents', 'ResourceProvenance', 'ResourceVersions', 'ResourceCollectionsPanel']) {
    assert.ok(existsSync(new URL(`../src/components/recurso/${section}.astro`, import.meta.url)), `${section} exists`);
    assert.match(page, new RegExp(`<${section}`), `${section} is composed by the route`);
  }
});

test('resource detail preserves canonical redirects, status handling, and checkout hooks', () => {
  const page = read('src/pages/p/[slug].astro');
  assert.match(page, /CANONICAL_SLUG_REDIRECTS/);
  assert.match(page, /Astro\.redirect\(`\/p\/\$\{CANONICAL_SLUG_REDIRECTS\[requestedSlug\]\}/);
  assert.match(page, /Astro\.response\.status = 503/);
  assert.match(page, /Astro\.response\.status = 404/);
  assert.match(page, /operatorMatchesResourceBrand/);
  const detail = read('src/components/recurso/ResourceEnrollmentDialog.astro');
  for (const hook of ['checkout-form', 'free-enroll-form', 'checkout-submit-btn', 'free-submit-btn', 'data-open-enroll-modal', 'toggle-favorite-btn', 'add-to-collection-btn']) {
    assert.ok(detail.includes(hook), `preserves ${hook}`);
  }
});

test('public catalog and authentication routes retain their query contracts', () => {
  const catalog = read('src/pages/explorar.astro');
  for (const param of ['q', 'marca', 'categoria', 'tipo', 'modalidad', 'acceso', 'disponibilidad', 'momento', 'contexto', 'objetivo']) {
    assert.ok(catalog.includes(`'${param}'`), `catalog retains ${param}`);
  }
  assert.match(read('src/pages/mi-aprendizaje/licencias.astro'), /volver=\$\{encodeURIComponent\('\/mi-aprendizaje\/licencias'\)\}/);
  assert.match(read('src/pages/auth/login.astro'), /portal-check-form/);
});

test('Studio and rich text DOM contracts remain available', () => {
  const studio = read('src/pages/operacion/cursos/[slug].astro');
  const ficha = read('src/components/operacion/studio/StudioFichaTab.astro');
  const curriculo = read('src/components/operacion/studio/StudioCurriculoTab.astro');
  for (const hook of ['studio-tab-btn', 'data-tab-target="ficha"', 'data-tab-target="curriculo"']) {
    assert.ok(studio.includes(hook), `Studio retains ${hook}`);
  }
  assert.ok(ficha.includes('tab-panel-ficha'));
  assert.ok(curriculo.includes('tab-panel-curriculo'));
  assert.match(read('src/styles/rich-content.css'), /\.rich-content/);
  assert.match(read('src/styles/rich-content.css'), /\.rich-editor-surface/);
});
