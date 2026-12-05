import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, relative } from 'node:path';
import { buildNavigation } from '../src/lib/ui-navigation.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

// Rutas servidas por otras apps (no viven en src/pages).
const EXTERNAL_PREFIXES = ['/admin'];

const routeFiles = (() => {
  const out = [];
  const walk = (dir) => {
    for (const entry of readdirSync(join(ROOT, dir))) {
      const rel = join(dir, entry);
      const abs = join(ROOT, rel);
      if (statSync(abs).isDirectory()) walk(rel);
      else if (/\.(astro|ts|js|mjs)$/.test(entry) && !entry.startsWith('_')) out.push(rel);
    }
  };
  walk(join('src', 'pages'));
  return out;
})();

const routePatterns = new Set(
  routeFiles.map((rel) => {
    const withoutBase = relative(join(ROOT, 'src', 'pages'), rel).replace(/\.(astro|ts|js|mjs)$/, '');
    const segments = withoutBase.split(/[\\/]/).map((seg) => (seg === 'index' ? '' : seg.replace(/\[[^\]]+\]/g, '*')));
    return segments.filter(Boolean).join('/');
  }),
);

const resolves = (href) => {
  const path = String(href || '').split('?')[0].split('#')[0];
  if (!path.startsWith('/')) return true;
  if (EXTERNAL_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))) return true;
  const segments = path.split('/').filter(Boolean);
  const candidates = [...routePatterns].filter((pattern) => {
    const pseg = pattern.split('/');
    if (pseg.length !== segments.length) return false;
    return pseg.every((part, i) => part === '*' || part === segments[i]);
  });
  return candidates.length > 0;
};

const allNavHrefs = () => {
  const contexts = [
    { currentPath: '/' },
    { currentPath: '/explorar' },
    { currentPath: '/mi-aprendizaje', portalSession: { nombre: 'Ana', entitlements: [] } },
    { currentPath: '/operacion', operatorSession: { username: 'o', role: 'superadmin', editorialRoles: ['superadmin'], marcas: ['*'], programas: ['*'], canReviewEvidencias: true } },
    { currentPath: '/operacion/login' },
  ];
  const hrefs = [];
  for (const context of contexts) {
    const nav = buildNavigation(context);
    for (const group of nav.groups) for (const item of group.items) hrefs.push({ context: context.currentPath, href: item.href, label: item.label });
    if (nav.cta) hrefs.push({ context: context.currentPath, href: nav.cta.href, label: nav.cta.label });
    for (const switcher of nav.contextSwitcher || []) hrefs.push({ context: context.currentPath, href: switcher.href, label: switcher.label });
  }
  return hrefs;
};

test('todo destino del modelo de navegación resuelve a una ruta existente', () => {
  const dead = allNavHrefs().filter((entry) => !resolves(entry.href));
  assert.deepEqual(
    dead,
    [],
    `destinos muertos en la navegación: ${dead.map((d) => `${d.context} → ${d.label} (${d.href})`).join(', ')}`,
  );
});

test('la puerta de acceso del visitante es la página real del portal de usuario', () => {
  const nav = buildNavigation({ currentPath: '/' });
  assert.ok(nav.cta, 'el shell público debe exponer un CTA de acceso');
  assert.equal(nav.cta.label, 'Ingresar');
  assert.equal(nav.cta.href, '/auth/login?volver=%2Fmi-aprendizaje');
  assert.ok(resolves(nav.cta.href), 'el CTA de acceso apunta a una ruta existente');
});

test('un usuario con sesión ve el acceso a su página de usuario, no "Ingresar"', () => {
  const nav = buildNavigation({ currentPath: '/explorar', portalSession: { nombre: 'Ana', entitlements: [] } });
  assert.equal(nav.shell, 'public');
  assert.equal(nav.cta?.label, 'Mi aprendizaje');
  assert.equal(nav.cta?.href, '/mi-aprendizaje');
  const labels = nav.groups.flatMap((group) => group.items.map((item) => item.label));
  assert.ok(!labels.includes('Ingresar'), 'no debe quedar un enlace de ingreso para usuarios autenticados');
});

test('el header no duplica destinos: cada etiqueta aparece una sola vez', () => {
  for (const context of [{ currentPath: '/' }, { currentPath: '/explorar', portalSession: { nombre: 'Ana', entitlements: [] } }]) {
    const nav = buildNavigation(context);
    const labels = [...nav.groups.flatMap((group) => group.items.map((item) => item.label)), nav.cta?.label].filter(Boolean);
    const duplicates = labels.filter((label, index) => labels.indexOf(label) !== index);
    assert.deepEqual(duplicates, [], `etiquetas repetidas en ${context.currentPath}: ${duplicates.join(', ')}`);
  }
});

test('el header pinta el acceso desde el modelo, no un segundo botón escrito a mano', () => {
  const shell = read(join('src', 'components', 'shells', 'ShellFrame.astro'));
  assert.match(shell, /navigation\.cta/, 'ShellFrame debe leer navigation.cta');
  assert.doesNotMatch(shell, />Ingresar</, 'el botón de ingreso no puede estar hardcodeado en el shell');
  assert.doesNotMatch(shell, /link\.label === 'Ingresar'/, 'no se debe buscar el acceso por etiqueta');
});

test('el shell de aprendizaje no repite sus destinos en dos barras', () => {
  const shell = read(join('src', 'components', 'shells', 'ShellFrame.astro'));
  assert.match(
    shell,
    /\{shell !== 'auth' && shell !== 'learning' && <nav class="hidden items-center gap-1 lg:flex"/,
    'la barra de secciones de aprendizaje ya contiene los destinos; la navegación principal no debe duplicarlos',
  );
});

test('la acción de salida del portal comparte una única etiqueta', () => {
  const nav = buildNavigation({ currentPath: '/mi-aprendizaje', portalSession: { nombre: 'Ana', entitlements: [] } });
  assert.equal(nav.shell, 'learning');
  assert.equal(nav.cta?.action, 'logout');
  assert.equal(nav.cta?.label, 'Salir');

  const page = read(join('src', 'pages', 'mi-aprendizaje', 'index.astro'));
  assert.doesNotMatch(
    page,
    /Cerrar sesión/,
    'la página no puede acuñar un sinónimo de la acción de salida que ya muestra el header',
  );
  assert.match(
    page,
    /PORTAL_LOGOUT_LABEL/,
    'la etiqueta de salida debe tomarse del modelo de navegación, no reescribirse en la página',
  );
});

test('no quedan referencias a la ruta muerta /api/portal/login en el código fuente', () => {
  const offenders = [...routeFiles, 'src/components/shells/ShellFrame.astro', 'src/lib/ui-navigation.mjs']
    .filter((rel) => {
      try { return read(rel).includes('/api/portal/login'); } catch { return false; }
    })
    .map((rel) => relative(ROOT, join(ROOT, rel)));
  assert.deepEqual(offenders, [], `referencias a /api/portal/login: ${offenders.join(', ')}`);
});
