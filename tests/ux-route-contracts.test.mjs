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

test('Studio único: la ruta canónica es el recurso y cursos redirige 301', () => {
  const studio = read('src/pages/operacion/recursos/[slug].astro');
  const shell = read('src/pages/operacion/cursos/[slug].astro');
  for (const hook of [
    'studio-resource-tab-btn',
    'data-tab-target={tabKey}',
    'data-resource-tab="ficha"',
    'data-resource-tab="curriculo"',
    'data-jump-tab',
  ]) {
    assert.ok(studio.includes(hook), `Studio retains ${hook}`);
  }
  // El conmutador de tabs es único y vive en la página: los componentes del Studio
  // ya no pueden traer `tab-panel-<name>` ni `data-resource-tab` propios.
  assert.ok(!studio.includes('tab-panel-'), 'la página no duplica el conmutador');
  for (const tab of ['StudioFichaTab', 'StudioCurriculoTab', 'StudioEdicionesTab', 'StudioEstudiantesTab']) {
    const comp = read(`src/components/operacion/studio/${tab}.astro`);
    assert.ok(!comp.includes('tab-panel-'), `${tab} no declara paneles de tab`);
    assert.ok(!comp.includes('data-resource-tab'), `${tab} no declara paneles de tab`);
  }
  // `/operacion/cursos/[slug]` solo redirige (resolviendo por relación) o muestra huérfano.
  assert.match(shell, /Astro\.redirect\(`\/operacion\/recursos\//);
  assert.match(shell, /301/);
  assert.match(shell, /ensure_expediente/);
  // Borrados los programas puente (Fase 2) ya no hay relación que resolver: el enlace guardado
  // debe probar con el recurso homónimo antes de caer al catálogo.
  assert.match(shell, /recursos-conocimiento/, 'sin programa debe intentar el recurso homónimo');
  assert.match(read('src/styles/rich-content.css'), /\.rich-content/);
  assert.match(read('src/styles/rich-content.css'), /\.rich-editor-surface/);
});
