import test, { after, before, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

import { buildNavigation } from '../src/lib/ui-navigation.mjs';
import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

/**
 * Kh-14 · "Proyectos" del menú público vs. workspace privado.
 *
 * El reordenamiento de navegación (95dbdd8) etiquetó "Proyectos" en el header público hacia
 * /mi-aprendizaje/proyectos, que es el cuaderno privado del estudiante: un visitante sin sesión
 * recibía un 302 a reservas.iwage.co sin parámetro de retorno, es decir, salía del producto y no
 * volvía. La vitrina que sí recopila los proyectos presentados por los usuarios es /portafolio.
 *
 * Dos planos de verificación:
 *  - Modelo de navegación y guardas (sin servidor): qué destino se ofrece y a dónde se manda al
 *    visitante sin sesión. Aplica a las cinco rutas privadas del portal, incluidas licencias y
 *    acompañamiento, unificadas después para no dejar dos guardas con criterio distinto.
 *  - SSR compilado (harness aislado con Strapi en memoria): el 302 real y su `location`, y que
 *    /portafolio publique de hecho una entrega elegible.
 */

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const hrefs = (nav) => nav.groups.flatMap((group) => group.items.map((item) => item.href));
const items = (nav) => nav.groups.flatMap((group) => group.items);

// Rutas privadas del portal: ninguna debe aparecer en el menú que ve un visitante anónimo.
const PRIVADAS = ['/mi-aprendizaje', '/mi-aprendizaje/proyectos', '/mi-aprendizaje/agenda',
  '/mi-aprendizaje/acompanamiento', '/mi-aprendizaje/licencias'];

test('el menú público etiqueta "Proyectos" a la vitrina abierta, no al cuaderno privado', () => {
  const nav = buildNavigation({ currentPath: '/' });
  const proyectos = items(nav).find((item) => item.label === 'Proyectos');
  assert.ok(proyectos, 'el menú público debe seguir ofreciendo Proyectos');
  assert.equal(proyectos.href, '/portafolio');
});

test('el menú público no expone rutas del portal y no repite destinos', () => {
  for (const context of [{ currentPath: '/' }, { currentPath: '/explorar' }]) {
    const nav = buildNavigation(context);
    const privadas = hrefs(nav).filter((href) => PRIVADAS.some((p) => String(href).split('?')[0] === p));
    assert.deepEqual(privadas, [], `destinos privados en el menú público: ${privadas.join(', ')}`);
    const repetidos = hrefs(nav).filter((href, i, all) => all.indexOf(href) !== i);
    assert.deepEqual(repetidos, [], `destinos repetidos: ${repetidos.join(', ')}`);
  }
});

test('la vitrina pública sigue enlazada desde el pie del shell público', () => {
  const shell = read('src/components/shells/ShellFrame.astro');
  assert.doesNotMatch(
    shell,
    /href="\/mi-aprendizaje\/proyectos"|'\/mi-aprendizaje\/proyectos'/,
    'el shell no puede ofrecer la ruta privada con la etiqueta Proyectos (header o pie)',
  );
  assert.match(shell, /href="\/portafolio"/, 'el shell debe enlazar la vitrina pública');
});

// Las cinco páginas privadas del portal comparten la misma guarda: sin sesión se queda dentro de
// formacion y el ?volver apunta a su propia ruta (copiar y pegar mal mandaría al login equivocado).
const GUARDAS = [
  ['src/pages/mi-aprendizaje/proyectos.astro', '/mi-aprendizaje/proyectos'],
  ['src/pages/mi-aprendizaje/index.astro', '/mi-aprendizaje'],
  ['src/pages/mi-aprendizaje/agenda.astro', '/mi-aprendizaje/agenda'],
  ['src/pages/mi-aprendizaje/licencias.astro', '/mi-aprendizaje/licencias'],
  ['src/pages/mi-aprendizaje/acompanamiento.astro', '/mi-aprendizaje/acompanamiento'],
];

test('las páginas privadas devuelven al visitante al login de formacion con su propia ruta de retorno', () => {
  for (const [rel, ruta] of GUARDAS) {
    const page = read(rel);
    assert.doesNotMatch(
      page,
      /Astro\.redirect\(portalAprendizajeUrl\)/,
      `${rel} no puede expulsar al visitante a reservas sin retorno`,
    );
    assert.ok(
      !page.includes('Astro.redirect(`${reservasPublicUrl}'),
      `${rel} no puede redirigir a un destino de reservas`,
    );
    assert.ok(
      page.includes(`Astro.redirect(\`/auth/login?volver=\${encodeURIComponent('${ruta}')}\`)`),
      `${rel} debe mandar al visitante al login propio con ?volver=${ruta}`,
    );
  }
});

test('unificar la guarda deja sin uso la constante de reservas en las dos páginas restantes', () => {
  for (const rel of ['src/pages/mi-aprendizaje/licencias.astro', 'src/pages/mi-aprendizaje/acompanamiento.astro']) {
    assert.doesNotMatch(
      read(rel),
      /RESERVAS_PUBLIC_URL|reservasPublicUrl/,
      `${rel} ya no depende de reservas: la constante quedaría muerta`,
    );
  }
});

test('/portafolio distingue "sin publicaciones" de "no pudimos leer el catálogo"', () => {
  const page = read('src/pages/portafolio/index.astro');
  assert.match(page, /No pudimos leer/, 'debe existir un mensaje propio para la caída del catálogo');
  assert.doesNotMatch(
    page,
    /catch \{\s*\/\/ graceful fallback\s*\}/,
    'el catch mudo no puede dejar de distinguir la fuente disponible de la caída',
  );
});

describe('SSR: redirecciones de acceso y vitrina pública', {
  skip: existsSync(entryPath) ? false : 'Requiere dist/server/entry.mjs compilado (npm run build)',
}, () => {
  let started;

  before(async () => {
    started = await startIsolatedFormacionServer();
  });

  after(async () => {
    await started?.stop();
  });

  test('el HTML del header publico ofrece la vitrina y no expone el cuaderno privado', async () => {
    const res = await fetch(`${started.baseUrl}/`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /<a href="\/portafolio" class="ui-nav-link"[^>]*>Proyectos<\/a>/);
    assert.doesNotMatch(html, /href="\/mi-aprendizaje\/proyectos"/, 'ningun enlace publico puede llevar al area privada');
  });

  const casos = [
    ['/mi-aprendizaje/proyectos', '%2Fmi-aprendizaje%2Fproyectos'],
    ['/mi-aprendizaje', '%2Fmi-aprendizaje'],
    ['/mi-aprendizaje/agenda', '%2Fmi-aprendizaje%2Fagenda'],
    ['/mi-aprendizaje/licencias', '%2Fmi-aprendizaje%2Flicencias'],
    ['/mi-aprendizaje/acompanamiento', '%2Fmi-aprendizaje%2Facompanamiento'],
  ];

  for (const [ruta, volver] of casos) {
    test(`${ruta} sin sesión redirige dentro de formacion y promete el retorno`, async () => {
      const res = await fetch(`${started.baseUrl}${ruta}`, { redirect: 'manual' });
      assert.equal(res.status, 302);
      const location = res.headers.get('location') || '';
      assert.ok(
        location.startsWith(`/auth/login?volver=${volver}`),
        `esperado /auth/login?volver=${volver}, recibido ${location}`,
      );
      assert.ok(!location.includes('reservas.iwage.co'), 'el visitante no puede salir del producto');
    });
  }

  // La guarda solo cumple su promesa si /auth/login hilvana el ?volver hasta el puente SSO: sin
  // eso el visitante inicia sesión en reservas y aterriza en Mi Cuenta, no en la ruta que buscaba.
  // /mi-aprendizaje es la excepción conocida: es el destino por defecto del login, así que su
  // retorno va directo a Mi Cuenta y no necesita el puente.
  for (const [ruta, volver] of casos.filter(([caso]) => caso !== '/mi-aprendizaje')) {
    test(`${ruta} conserva el retorno hasta el puente SSO del login de formacion`, async () => {
      const guard = await fetch(`${started.baseUrl}${ruta}`, { redirect: 'manual' });
      const res = await fetch(`${started.baseUrl}${guard.headers.get('location') || ''}`);
      const html = await res.text();
      assert.equal(res.status, 200);
      assert.ok(
        html.includes(`sso-formacion%3Fredirect%3D${encodeURIComponent(volver)}`),
        'el enlace de entrada debe devolver al visitante a su ruta tras el SSO',
      );
    });
  }

  test('/mi-aprendizaje no pasa por el puente porque ya es el destino por defecto del login', async () => {
    const res = await fetch(`${started.baseUrl}/auth/login?volver=%2Fmi-aprendizaje`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.ok(
      html.includes('volver=%2Fmi-cuenta%2Faprendizaje'),
      'sin una ruta distinta que restituir el login debe aterrizar en Mi Cuenta',
    );
    assert.doesNotMatch(html, /sso-formacion/, 'no puede prometer un retorno que no hace falta');
  });

  test('/portafolio publica una entrega elegible y calla la que no lo es', async () => {
    started.store['entregas-practicas'] = [
      {
        documentId: 'entrega-publica-1',
        estado_revision: 'aprobada',
        privacidad: 'publicable_autorizada',
        autor_alias_publico: 'Ana de la Finca',
        matricula: { programa: { titulo: 'Escuela de Operación BioCorral', slug: 'escuela-operacion-biocorral', marca: { nombre: 'BioCorral', slug: 'biocorral' } } },
        evidencia_texto: 'Cerramiento con posta de acacia',
        consentimiento_publicacion_at: '2026-12-01T10:00:00.000Z',
        revisado_at: '2026-12-02T10:00:00.000Z',
      },
      {
        documentId: 'entrega-privada-1',
        estado_revision: 'en_revision',
        privacidad: 'privada',
        matricula: { programa: { titulo: 'Programa No Publicado', slug: 'no-publicado' } },
        evidencia_texto: 'Detalle que no debe salir',
      },
    ];

    const res = await fetch(`${started.baseUrl}/portafolio`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /Ana de la Finca/, 'la vitrina debe mostrar la entrega aprobada y autorizada');
    assert.doesNotMatch(html, /Programa No Publicado|Detalle que no debe salir/, 'nada privado puede filtrarse');
    assert.doesNotMatch(html, /Aún no hay evidencias|No pudimos leer/, 'con contenido no hay estado vacío');
  });

  test('/portafolio sin entregas usa el mensaje de ausencia, no el de caída', async () => {
    started.store['entregas-practicas'] = [];
    const res = await fetch(`${started.baseUrl}/portafolio`);
    const html = await res.text();
    assert.equal(res.status, 200);
    assert.match(html, /Aún no hay evidencias compartidas/, 'debe conservar el estado vacío conocido');
    assert.doesNotMatch(html, /No pudimos leer/, 'el catálogo respondió, no hubo caída');
  });
});
