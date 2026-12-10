import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildNavigation,
  resolveShell,
} from '../src/lib/ui-navigation.mjs';

const operator = (editorialRoles, extra = {}) => ({
  username: 'operador',
  role: editorialRoles.includes('superadmin') ? 'superadmin' : 'operador',
  editorialRoles,
  marcas: ['*'],
  programas: ['*'],
  canReviewEvidencias: false,
  ...extra,
});
const hrefs = (nav) => nav.groups.flatMap((group) => group.items.map((item) => item.href));

test('anonymous visitors see public destinations and one single account entry point', () => {
  const nav = buildNavigation({ currentPath: '/' });
  assert.deepEqual(hrefs(nav), ['/explorar', '/comunidad', '/mi-aprendizaje/proyectos', '/portafolio', '/ayuda', '/confianza', '/nosotros', '/ayuda/glosario', '/contacto']);
  assert.equal(nav.shell, 'public');
  assert.deepEqual(nav.cta, { label: 'Mi espacio', href: '/auth/login?volver=%2Fmi-aprendizaje', variant: 'primary' });
});

test('signed-in visitors swap the entry point for their own user page', () => {
  const nav = buildNavigation({ currentPath: '/', portalSession: { nombre: 'Ana', entitlements: [] } });
  assert.deepEqual(hrefs(nav), ['/explorar', '/comunidad', '/mi-aprendizaje/proyectos', '/portafolio', '/ayuda', '/confianza', '/nosotros', '/ayuda/glosario', '/contacto']);
  assert.deepEqual(nav.cta, { label: 'Mi espacio', href: '/mi-aprendizaje', variant: 'primary' });
});

test('students get learning destinations instead of public conversion prompts', () => {
  const nav = buildNavigation({
    currentPath: '/mi-aprendizaje',
    portalSession: { nombre: 'Ana', entitlements: [] },
  });
  assert.deepEqual(hrefs(nav), [
    '/mi-aprendizaje', '/mi-aprendizaje/agenda', '/mi-aprendizaje/acompanamiento',
    '/mi-aprendizaje/proyectos', '/mi-aprendizaje/licencias',
  ]);
  assert.equal(nav.shell, 'learning');
});

test('operators get intention-based groups filtered by their editorial capabilities', () => {
  const cases = [
    [['autor_productor'], ['/operacion', '/operacion/nuevo', '/operacion/recursos', '/operacion/gobernanza'], ['/operacion/asistencia', '/operacion/matriculas', '/operacion/aliados', '/admin']],
    [['revisor_tecnico'], ['/operacion', '/operacion/recursos', '/operacion/gobernanza', '/operacion/aliados'], ['/operacion/nuevo', '/operacion/asistencia', '/admin']],
    [['revisor_editorial'], ['/operacion', '/operacion/recursos', '/operacion/gobernanza'], ['/operacion/nuevo', '/operacion/entregas', '/admin']],
    [['facilitador_mediador'], ['/operacion', '/operacion/acompanamientos', '/operacion/asistencia', '/operacion/matriculas'], ['/operacion/entregas', '/operacion/recursos', '/operacion/gobernanza', '/admin']],
    [['curador_catalogo'], ['/operacion', '/operacion/recursos', '/operacion/gobernanza', '/operacion/aliados'], ['/operacion/asistencia', '/operacion/matriculas', '/admin']],
    [['auditor_lectura'], ['/operacion', '/operacion/gobernanza'], ['/operacion/recursos', '/operacion/asistencia', '/admin']],
  ];
  for (const [roles, included, excluded] of cases) {
    const links = hrefs(buildNavigation({ currentPath: '/operacion', operatorSession: operator(roles) }));
    for (const link of included) assert.ok(links.includes(link), `${roles} missing ${link}`);
    for (const link of excluded) assert.ok(!links.includes(link), `${roles} unexpectedly includes ${link}`);
  }
});

test('evidence review is hidden unless the authoritative session allows it', () => {
  const denied = hrefs(buildNavigation({ currentPath: '/operacion', operatorSession: operator(['superadmin']) }));
  const allowed = hrefs(buildNavigation({
    currentPath: '/operacion',
    operatorSession: operator(['superadmin'], { canReviewEvidencias: true }),
  }));
  assert.ok(!denied.includes('/operacion/entregas'));
  assert.ok(allowed.includes('/operacion/entregas'));
});

test('superadmin gets administration but scoped allies do not', () => {
  assert.ok(hrefs(buildNavigation({ currentPath: '/operacion', operatorSession: operator(['superadmin']) })).includes('/admin'));
  const ally = operator(['director_marca'], { marcas: ['bio-corral'], role: 'operador' });
  assert.ok(!hrefs(buildNavigation({ currentPath: '/operacion', operatorSession: ally })).includes('/admin'));
});

test('course context destinations follow the canonical resource studio', () => {
  const nav = buildNavigation({
    currentPath: '/operacion/recursos/mi-recurso?tab=curriculo',
    operatorSession: operator(['autor_productor']),
  });
  assert.ok(hrefs(nav).includes('/operacion/recursos/mi-recurso?tab=ficha'));
  assert.ok(hrefs(nav).includes('/operacion/recursos/mi-recurso?tab=curriculo'));
  assert.ok(hrefs(nav).includes('/operacion/recursos/mi-recurso?tab=ediciones'));
  assert.ok(hrefs(nav).includes('/operacion/recursos/mi-recurso?tab=estudiantes'));
  assert.ok(hrefs(nav).includes('/p/mi-recurso'));

  // `/operacion/cursos/<slug>` sigue vivo en historiales y enlaces guardados: debe
  // normalizar los destinos a la ruta canónica del Studio único.
  const legado = hrefs(buildNavigation({
    currentPath: '/operacion/cursos/mi-curso',
    operatorSession: operator(['autor_productor']),
  }));
  assert.ok(legado.includes('/operacion/recursos/mi-curso?tab=curriculo'));
  assert.ok(!legado.includes('/operacion/cursos/mi-curso?tab=curriculo'));
});

test('the login route always resolves to the minimal authentication shell', () => {
  assert.equal(resolveShell({ currentPath: '/operacion/login', activeNav: 'operacion' }).shell, 'auth');
  assert.equal(resolveShell({ currentPath: '/operacion/login', operatorSession: operator(['superadmin']) }).shell, 'auth');
});

test('dual identities get an explicit operations-to-learning context switch', () => {
  const nav = buildNavigation({
    currentPath: '/operacion',
    operatorSession: operator(['superadmin']),
    portalSession: { nombre: 'Ana' },
  });
  assert.deepEqual(nav.contextSwitcher, [
    { label: 'Operación', href: '/operacion', current: true },
    { label: 'Mi aprendizaje', href: '/mi-aprendizaje', current: false },
  ]);
});

test('especialista_acompanamiento-only session sees exclusively /operacion/acompanamientos', () => {
  const nav = buildNavigation({
    currentPath: '/operacion/acompanamientos',
    operatorSession: operator(['especialista_acompanamiento'], {
      role: 'operador',
      source: 'portal_especialista',
      subjectKey: 'esp-juan',
    }),
  });
  assert.equal(nav.specialistOnly, true);
  assert.deepEqual(hrefs(nav), ['/operacion/acompanamientos']);
});
