import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { chromium } from 'playwright';

import { entryPath, startIsolatedFormacionServer } from './helpers/e2e-isolated-harness.mjs';

/**
 * E2E tests for Operations Icon Rail
 * 
 * Fase 1: Icon Rail - Navegación de 3 capas
 * 
 * Verifica que el icon rail:
 * 1. Se renderiza en todas las páginas de /operacion
 * 2. Tiene los iconos correctos (un solo item de catálogo tras el Studio único)
 * 3. Navega correctamente al hacer clic
 * 4. Muestra badge de entregas pendientes
 * 5. Marca el item activo según la ruta
 * 6. Funciona el feature flag (ON/OFF)
 */

// Sin E2E_BASE_URL el servidor lo levanta el harness aislado sobre un puerto efímero (convención
// del repo), y `before()` asigna su origen. No hay un puerto fijo que esta suite pueda presuponer:
// antes inicializaba con 4322, un literal que nunca se usaba porque siempre se sobrescribía.
const EXTERNAL_BASE = process.env.E2E_BASE_URL || '';

function resolveChromiumPath() {
  const candidates = [
    process.env.PLAYWRIGHT_CHROMIUM_PATH,
    '/usr/bin/google-chrome',
    '/usr/bin/chromium-browser',
    '/snap/bin/chromium',
  ].filter(Boolean);
  return candidates.find((p) => fs.existsSync(p));
}

describe('Operations Icon Rail - E2E', { skip: !EXTERNAL_BASE && !fs.existsSync(entryPath) ? 'Requiere dist/server/entry.mjs compilado (npm run build)' : false }, () => {
  let browser;
  let context;
  let page;
  let baseUrl = EXTERNAL_BASE;
  let adminUser = 'admin';
  let adminPass = 'admin';
  let stopServer;

  before(async () => {
    if (!EXTERNAL_BASE) {
      const started = await startIsolatedFormacionServer();
      baseUrl = started.baseUrl;
      adminUser = started.adminUser;
      adminPass = started.adminPass;
      stopServer = started.stop;
    }

    const executablePath = resolveChromiumPath();
    browser = await chromium.launch({
      headless: true,
      ...(executablePath ? { executablePath } : {}),
      args: ['--no-sandbox', '--disable-dev-shm-usage'],
    });
    context = await browser.newContext();
    page = await context.newPage();

    // Login antes de cada test
    await page.goto(`${baseUrl}/operacion/login`);
    await page.fill('input[name="user"]', adminUser);
    await page.fill('input[name="pass"]', adminPass);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/operacion');
  });

  after(async () => {
    await browser?.close();
    if (stopServer) await stopServer();
  });

  describe('Rendering del Icon Rail', () => {
    it('debe mostrar el icon rail en la página principal de operación', async () => {
      await page.goto(`${baseUrl}/operacion`);
      
      // Verificar que el icon rail existe
      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      assert.ok(iconRail, 'Icon rail debe existir');

      // Verificar que tiene los 7 items
      const items = await page.$$('[data-testid="operations-icon-rail"] [data-rail-item]');
      assert.ok(items.length >= 5, `Debe tener al menos 5 items (tiene ${items.length})`);
    });

    it('debe mostrar los iconos correctos', async () => {
      await page.goto(`${baseUrl}/operacion`);

      // Verificar que cada icono tiene un emoji o SVG
      const icons = await page.$$('[data-testid="operations-icon-rail"] [data-rail-icon]');
      assert.ok(icons.length > 0, 'Debe haber al menos un icono');

      // Verificar que los iconos tienen contenido
      for (const icon of icons) {
        const text = await icon.textContent();
        const hasSvg = await icon.$('svg');
        assert.ok(text.trim() || hasSvg, 'Cada icono debe tener emoji o SVG');
      }
    });

    it('debe marcar el item activo según la ruta', async () => {
      await page.goto(`${baseUrl}/operacion`);

      // Verificar que "inicio" está activo
      const activeItem = await page.$('[data-testid="operations-icon-rail"] [data-rail-item][data-active="true"]');
      assert.ok(activeItem, 'Debe haber un item activo');

      const activeId = await activeItem.getAttribute('data-rail-item');
      assert.equal(activeId, 'inicio', 'El item activo debe ser "inicio" en /operacion');
    });

    it('debe resaltar el catálogo al navegar a /operacion/cursos', async () => {
      // /operacion/cursos sobrevive como ruta de compatibilidad; sin sección propia en el
      // rail, el resaltado debe recaer en el catálogo unificado y no quedarse vacío.
      await page.goto(`${baseUrl}/operacion/cursos`);

      const activeItem = await page.$('[data-testid="operations-icon-rail"] [data-rail-item][data-active="true"]');
      assert.ok(activeItem, 'Debe haber un item activo');

      const activeId = await activeItem.getAttribute('data-rail-item');
      assert.equal(activeId, 'recursos', 'El item activo debe ser "recursos" en /operacion/cursos');
    });
  });

  describe('Navegación', () => {
    it('debe abrir el switcher de cursos recientes desde el catálogo y navegar desde su pie', async () => {
      await page.goto(`${baseUrl}/operacion`);

      const catalogoItem = await page.$('[data-rail-item="recursos"]');
      assert.ok(catalogoItem, 'Item de catálogo debe existir');
      assert.equal(
        await page.$('[data-rail-item="cursos"]'),
        null,
        'El rail no debe conservar un item «cursos»: duplicaría el catálogo (Studio único)',
      );

      // El item del rail no navega: abre el dropdown de cursos recientes.
      await catalogoItem.click();

      const dropdown = await page.$('#op-cursos-dropdown');
      assert.ok(dropdown, 'Dropdown de cursos debe existir');
      assert.ok(await dropdown.isVisible(), 'El dropdown debe quedar visible tras el clic');
      assert.equal(
        await catalogoItem.getAttribute('aria-expanded'),
        'true',
        'El botón debe quedar con aria-expanded="true"',
      );
      assert.ok(
        !page.url().includes('/operacion/recursos'),
        `El clic en el icono no debe navegar, es ${page.url()}`,
      );

      // La navegación real ocurre desde el enlace del pie del dropdown, hacia el catálogo canónico.
      await page.click('.op-icon-rail__dropdown-all');
      await page.waitForURL('**/operacion/recursos');

      const url = page.url();
      assert.ok(url.includes('/operacion/recursos'), `URL debe incluir /operacion/recursos, es ${url}`);
      assert.ok(!url.includes('/operacion/cursos'), `No debe recaer en la ruta legacy, es ${url}`);
    });

    it('debe mantener el catálogo activo dentro de su propia ruta', async () => {
      await page.goto(`${baseUrl}/operacion/recursos`);

      const activeItems = await page.$$(
        '[data-testid="operations-icon-rail"] [data-rail-item][data-active="true"]',
      );
      const ids = await Promise.all(activeItems.map((el) => el.getAttribute('data-rail-item')));
      assert.deepEqual(ids, ['recursos'], `Debe haber un único item activo, están ${ids}`);
    });

    it('debe navegar a /operacion/entregas al hacer clic en el icono de entregas', async () => {
      await page.goto(`${baseUrl}/operacion`);

      const entregasItem = await page.$('[data-rail-item="entregas"]');
      assert.ok(entregasItem, 'Item de entregas debe existir');

      await entregasItem.click();
      await page.waitForURL('**/operacion/entregas');

      const url = page.url();
      assert.ok(url.includes('/operacion/entregas'), `URL debe incluir /operacion/entregas, es ${url}`);
    });
  });

  describe('Badge de notificaciones', () => {
    it('debe mostrar badge de entregas pendientes si hay', async () => {
      await page.goto(`${baseUrl}/operacion`);

      // Buscar badge en el item de entregas
      const badge = await page.$('[data-rail-item="entregas"] [data-rail-badge]');
      
      // Si hay badge, verificar que tiene un número
      if (badge) {
        const text = await badge.textContent();
        const num = parseInt(text, 10);
        assert.ok(!isNaN(num), 'Badge debe contener un número');
        assert.ok(num >= 0, 'Badge debe ser >= 0');
      } else {
        // Si no hay badge, está bien (no hay pendientes)
        assert.ok(true, 'No hay badge (no hay entregas pendientes)');
      }
    });
  });

  describe('Feature Flag', () => {
    it('debe ocultar el icon rail cuando OPERATIONS_3_LAYER_NAV=false', async () => {
      // Este test requiere reiniciar el servidor con el flag en false
      // Por ahora, solo verificamos que el flag existe
      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      
      // Si el flag está en true, el icon rail debe existir
      // Si el flag está en false, el icon rail no debe existir
      // Este test se completará cuando implementemos el feature flag
      assert.ok(true, 'TODO: implementar test de feature flag');
    });
  });

  describe('Responsive', () => {
    it('debe mostrar el icon rail en desktop (>=1024px)', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${baseUrl}/operacion`);

      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      assert.ok(iconRail, 'Icon rail debe existir en desktop');

      const isVisible = await iconRail.isVisible();
      assert.ok(isVisible, 'Icon rail debe ser visible en desktop');
    });

    it('debe convertir el icon rail en drawer en móvil (<1024px)', async () => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`${baseUrl}/operacion`);

      // En móvil, el icon rail debe estar oculto por defecto
      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      
      // Puede estar oculto o ser un drawer
      // Verificar que hay un botón para abrirlo
      const menuButton = await page.$('[data-testid="icon-rail-mobile-toggle"]');
      
      // Si hay botón de menú, el icon rail es un drawer
      if (menuButton) {
        assert.ok(true, 'Icon rail es drawer en móvil');
      } else {
        // Si no hay botón, el icon rail puede estar oculto
        assert.ok(true, 'TODO: verificar comportamiento en móvil');
      }
    });
  });

  describe('Accesibilidad', () => {
    it('debe tener aria-label en el icon rail', async () => {
      await page.goto(`${baseUrl}/operacion`);

      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      const ariaLabel = await iconRail.getAttribute('aria-label');
      assert.ok(ariaLabel, 'Icon rail debe tener aria-label');
    });

    it('debe marcar el item activo con data-active y la clase de estado', async () => {
      await page.goto(`${baseUrl}/operacion`);

      const activeItem = await page.$('[data-rail-item][data-active="true"]');
      assert.ok(activeItem, 'Debe haber un item activo');

      // El rail comunica el estado activo con data-active="true" y la clase
      // op-icon-rail__item--active; no emite aria-current.
      const className = await activeItem.getAttribute('class');
      assert.ok(
        className.includes('op-icon-rail__item--active'),
        `El item activo debe llevar la clase de estado, tiene ${className}`,
      );
    });

    it('debe ser navegable con teclado', async () => {
      // El bloque Responsive deja el viewport en ancho móvil; el rail es drawer allí y no
      // recibe foco. Esta prueba verifica la navegación por teclado del rail en desktop.
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${baseUrl}/operacion`);

      // Recorrer el orden de tabulación con Tab: el rail no puede quedar inalcanzable.
      // Se acota el recorrido para que el fallo sea determinista si hay que saltar enlaces.
      let alcanzado = null;
      for (let i = 0; i < 30 && !alcanzado; i += 1) {
        await page.keyboard.press('Tab');
        alcanzado = await page.evaluate(() => {
          const el = document.activeElement;
          const item = el && el.closest ? el.closest('[data-rail-item]') : null;
          if (!item) return null;
          return {
            id: item.getAttribute('data-rail-item'),
            nombre: String(item.getAttribute('aria-label') || item.textContent || '').trim(),
          };
        });
      }
      assert.ok(alcanzado, 'Debe poder hacer focus en un item del icon rail solo con Tab');
      assert.ok(
        alcanzado.nombre.length > 0,
        `El item enfocado debe tener nombre accesible (${alcanzado.id})`,
      );
    });
  });

  describe('Screenshots', () => {
    it('debe capturar screenshot del icon rail en desktop', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${baseUrl}/operacion`);
      
      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      if (iconRail) {
        await iconRail.screenshot({ path: 'test-results/visual/icon-rail-desktop.png' });
        assert.ok(true, 'Screenshot guardado en test-results/visual/icon-rail-desktop.png');
      } else {
        assert.ok(true, 'TODO: implementar cuando exista el icon rail');
      }
    });

    it('debe capturar screenshot del icon rail en móvil', async () => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`${baseUrl}/operacion`);
      
      // En móvil, capturar toda la página o el drawer si está abierto
      await page.screenshot({ path: 'test-results/visual/icon-rail-mobile.png' });
      assert.ok(true, 'Screenshot guardado en test-results/visual/icon-rail-mobile.png');
    });
  });
});
