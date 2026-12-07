import { expect, test } from '@playwright/test';
import { expectNoHorizontalOverflow } from './helpers';

const SIDEBAR = 'aside[aria-label="Filtros del catálogo"]';

// KH-UX: /explorar con barra lateral de tres decisiones, tooltip accesible, búsqueda centrada
// y resultados agrupados por categoría. Los parámetros retirados siguen funcionando por URL.
test.describe('explorar · filtros simplificados', () => {
  test('the sidebar exposes only tipo, necesidad and contexto', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'the filter sidebar is lg:block only');
    await page.goto('/explorar');
    const sidebar = page.locator(SIDEBAR);
    await expect(sidebar).toBeVisible();
    await expect(sidebar.locator('select')).toHaveCount(3);
    await expect(sidebar.locator('select[name="tipo"], select[name="momento"], select[name="contexto"]')).toHaveCount(3);
    await expect(sidebar.locator('input[type="search"]')).toHaveCount(0);
    await expectNoHorizontalOverflow(page);
  });

  test('the contexto tooltip opens on pointer hover and on keyboard focus', async ({ page }) => {
    test.skip(test.info().project.name !== 'desktop', 'the filter sidebar is lg:block only');
    await page.goto('/explorar');
    const trigger = page.locator(`${SIDEBAR} [data-ui-tooltip][aria-describedby="desktop-contexto-tooltip"]`);
    const tooltip = page.locator('#desktop-contexto-tooltip');
    await expect(trigger).toHaveCount(1);
    await expect(tooltip).toBeHidden();
    const disparadorAntes = await trigger.boundingBox();
    await trigger.hover();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveCSS('display', 'block');
    await page.mouse.move(4, 4);
    await expect(tooltip).toBeHidden();
    await trigger.focus();
    await expect(tooltip).toBeVisible();
    await expect(trigger).toHaveAttribute('aria-describedby', 'desktop-contexto-tooltip');

    // El panel se abre debajo de su propio select: no desplaza el disparador (el hover no se pierde).
    const burbuja = await tooltip.boundingBox();
    const campo = await page.locator('#desktop-contexto').boundingBox();
    expect(burbuja && campo && burbuja.y >= campo.y + campo.height, 'el tooltip se abre debajo de su campo').toBe(true);
    const disparadorDespues = await trigger.boundingBox();
    expect(Math.abs((disparadorDespues?.y ?? 0) - (disparadorAntes?.y ?? 0)), 'abrir la ayuda no mueve el icono').toBeLessThan(1);

    // El tooltip es una capa temporal: no debe tapar los controles que el usuario está eligiendo.
    for (const control of await page.locator(`${SIDEBAR} select`).all()) {
      const box = await control.boundingBox();
      const seSolapan = box && burbuja && box.x < burbuja.x + burbuja.width && burbuja.x < box.x + box.width
        && box.y < burbuja.y + burbuja.height && burbuja.y < box.y + box.height;
      expect(seSolapan, 'el tooltip no cubre los selects de la barra lateral').toBe(false);
    }
  });

  test('the centered search bar filters without dropping the active filters', async ({ page }) => {
    await page.goto('/explorar?contexto=campo');
    const search = page.locator('form[method="get"] input[name="q"]').first();
    await expect(search).toBeVisible();
    const box = await search.locator('xpath=ancestor::form').boundingBox();
    const viewport = page.viewportSize();
    expect(box && viewport, 'search bar and viewport measurable').toBeTruthy();
    const center = box!.x + box!.width / 2;
    expect(Math.abs(center - viewport!.width / 2), 'la barra de búsqueda va centrada').toBeLessThanOrEqual(viewport!.width * 0.03);

    await search.fill('zzzz-no-existe');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/q=zzzz/);
    await expect(page.getByText('No encontramos coincidencias')).toBeVisible();
    // el filtro previo sigue vivo en la URL y como chip retirable
    await expect(page).toHaveURL(/contexto=campo/);
    await expect(page.getByRole('link', { name: /Quitar filtro Contexto/ })).toBeVisible();
  });

  test('results are grouped by category with a heading per group', async ({ page }) => {
    await page.goto('/explorar');
    const groups = page.locator('main section[aria-labelledby^="grupo-"]');
    expect(await groups.count(), 'al menos un grupo de categoría').toBeGreaterThan(0);
    let enGrupos = 0;
    for (const group of await groups.all()) {
      await expect(group.locator('h2[id^="grupo-"]')).toHaveCount(1);
      enGrupos += await group.locator('a.ui-card').count();
    }
    expect(enGrupos, 'cada grupo muestra sus tarjetas').toBeGreaterThan(0);
    // Las rutas destacadas viven en su propia sección editorial, no en un grupo por categoría.
    const destacadas = await page.locator('main section[aria-labelledby="explorar-rutas-title"] a.ui-card').count();
    expect(
      await page.locator('main a.ui-card').count(),
      'ninguna tarjeta queda fuera de un grupo o de rutas destacadas',
    ).toBe(enGrupos + destacadas);
  });

  test('a retired filter still narrows the catalog through a deep link and stays removable', async ({ page }) => {
    await page.goto('/explorar?acceso=pago');
    await expect(page.getByRole('link', { name: /Quitar filtro Acceso/ })).toBeVisible();
    const hidden = page.locator(`${SIDEBAR} input[type="hidden"][name="acceso"]`);
    await expect(hidden).toHaveValue('pago');
    await expect(page.locator(SIDEBAR).locator('select[name="acceso"]')).toHaveCount(0);
  });
});
