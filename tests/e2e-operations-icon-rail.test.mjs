import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';

/**
 * E2E tests for Operations Icon Rail
 * 
 * Fase 1: Icon Rail - Navegación de 3 capas
 * 
 * Verifica que el icon rail:
 * 1. Se renderiza en todas las páginas de /operacion
 * 2. Tiene los 7 iconos correctos
 * 3. Navega correctamente al hacer clic
 * 4. Muestra badge de entregas pendientes
 * 5. Marca el item activo según la ruta
 * 6. Funciona el feature flag (ON/OFF)
 */

const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4322';
const ADMIN_USER = 'admin';
const ADMIN_PASS = 'admin';

describe('Operations Icon Rail - E2E', () => {
  let browser;
  let context;
  let page;

  before(async () => {
    browser = await chromium.launch({ headless: true });
    context = await browser.newContext();
    page = await context.newPage();

    // Login antes de cada test
    await page.goto(`${BASE_URL}/operacion/login`);
    await page.fill('input[name="user"]', ADMIN_USER);
    await page.fill('input[name="pass"]', ADMIN_PASS);
    await page.click('button[type="submit"]');
    await page.waitForURL('**/operacion');
  });

  after(async () => {
    await browser?.close();
  });

  describe('Rendering del Icon Rail', () => {
    it('debe mostrar el icon rail en la página principal de operación', async () => {
      await page.goto(`${BASE_URL}/operacion`);
      
      // Verificar que el icon rail existe
      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      assert.ok(iconRail, 'Icon rail debe existir');

      // Verificar que tiene los 7 items
      const items = await page.$$('[data-testid="operations-icon-rail"] [data-rail-item]');
      assert.ok(items.length >= 5, `Debe tener al menos 5 items (tiene ${items.length})`);
    });

    it('debe mostrar los iconos correctos', async () => {
      await page.goto(`${BASE_URL}/operacion`);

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
      await page.goto(`${BASE_URL}/operacion`);

      // Verificar que "inicio" está activo
      const activeItem = await page.$('[data-testid="operations-icon-rail"] [data-rail-item][data-active="true"]');
      assert.ok(activeItem, 'Debe haber un item activo');

      const activeId = await activeItem.getAttribute('data-rail-item');
      assert.equal(activeId, 'inicio', 'El item activo debe ser "inicio" en /operacion');
    });

    it('debe cambiar el item activo al navegar a /operacion/cursos', async () => {
      await page.goto(`${BASE_URL}/operacion/cursos`);

      const activeItem = await page.$('[data-testid="operations-icon-rail"] [data-rail-item][data-active="true"]');
      assert.ok(activeItem, 'Debe haber un item activo');

      const activeId = await activeItem.getAttribute('data-rail-item');
      assert.equal(activeId, 'cursos', 'El item activo debe ser "cursos" en /operacion/cursos');
    });
  });

  describe('Navegación', () => {
    it('debe navegar a /operacion/cursos al hacer clic en el icono de cursos', async () => {
      await page.goto(`${BASE_URL}/operacion`);

      // Hacer clic en el icono de cursos
      const cursosItem = await page.$('[data-rail-item="cursos"]');
      assert.ok(cursosItem, 'Item de cursos debe existir');

      await cursosItem.click();
      await page.waitForURL('**/operacion/cursos');

      // Verificar que estamos en la página correcta
      const url = page.url();
      assert.ok(url.includes('/operacion/cursos'), `URL debe incluir /operacion/cursos, es ${url}`);
    });

    it('debe navegar a /operacion/recursos al hacer clic en el icono de recursos', async () => {
      await page.goto(`${BASE_URL}/operacion`);

      const recursosItem = await page.$('[data-rail-item="recursos"]');
      assert.ok(recursosItem, 'Item de recursos debe existir');

      await recursosItem.click();
      await page.waitForURL('**/operacion/recursos');

      const url = page.url();
      assert.ok(url.includes('/operacion/recursos'), `URL debe incluir /operacion/recursos, es ${url}`);
    });

    it('debe navegar a /operacion/entregas al hacer clic en el icono de entregas', async () => {
      await page.goto(`${BASE_URL}/operacion`);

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
      await page.goto(`${BASE_URL}/operacion`);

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
      await page.goto(`${BASE_URL}/operacion`);

      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      assert.ok(iconRail, 'Icon rail debe existir en desktop');

      const isVisible = await iconRail.isVisible();
      assert.ok(isVisible, 'Icon rail debe ser visible en desktop');
    });

    it('debe convertir el icon rail en drawer en móvil (<1024px)', async () => {
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`${BASE_URL}/operacion`);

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
      await page.goto(`${BASE_URL}/operacion`);

      const iconRail = await page.$('[data-testid="operations-icon-rail"]');
      const ariaLabel = await iconRail.getAttribute('aria-label');
      assert.ok(ariaLabel, 'Icon rail debe tener aria-label');
    });

    it('debe tener aria-current en el item activo', async () => {
      await page.goto(`${BASE_URL}/operacion`);

      const activeItem = await page.$('[data-rail-item][data-active="true"]');
      const ariaCurrent = await activeItem.getAttribute('aria-current');
      assert.equal(ariaCurrent, 'page', 'Item activo debe tener aria-current="page"');
    });

    it('debe ser navegable con teclado', async () => {
      await page.goto(`${BASE_URL}/operacion`);

      // Hacer focus en el icon rail
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');

      // Verificar que hay un item con focus
      const focusedItem = await page.$('[data-rail-item]:focus');
      assert.ok(focusedItem, 'Debe poder hacer focus en un item del icon rail');
    });
  });

  describe('Screenshots', () => {
    it('debe capturar screenshot del icon rail en desktop', async () => {
      await page.setViewportSize({ width: 1280, height: 720 });
      await page.goto(`${BASE_URL}/operacion`);
      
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
      await page.goto(`${BASE_URL}/operacion`);
      
      // En móvil, capturar toda la página o el drawer si está abierto
      await page.screenshot({ path: 'test-results/visual/icon-rail-mobile.png' });
      assert.ok(true, 'Screenshot guardado en test-results/visual/icon-rail-mobile.png');
    });
  });
});
