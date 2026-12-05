import { expect, test } from '@playwright/test';

// KH-UX: la ficha muestra el contenido de adelanto dentro de sí misma. Se navega solo cuando el lector
// lo pide desde el pie del diálogo.
const FICHA = '/p/cafe-cata-calibracion-taza';

const primerGatillo = (page: import('@playwright/test').Page) => page.locator('[data-preview-kind="leccion"]').first();

test.describe('ficha · vista previa sobre la página', () => {
  test('el adelanto abre un diálogo sin sacar al lector de la ficha', async ({ page }) => {
    await page.goto(FICHA);
    const gatillo = primerGatillo(page);
    await expect(gatillo).toBeVisible();
    const direccionAntes = page.url();

    await gatillo.click();
    const modal = page.locator('#preview-modal');
    await expect(modal).toBeVisible();
    expect(page.url(), 'la vista previa no navega: la ficha sigue en su dirección').toBe(direccionAntes);

    // El contenido real aparece dentro del modal, sin el andamiaje del portal.
    const marco = page.frameLocator('#preview-modal-frame');
    await expect(marco.locator('#main-content')).toBeVisible();
    await expect(marco.locator('header.ui-shell-chrome')).toBeHidden();

    // El pie ofrece el destino completo y la inscripción, no obliga a salir.
    await expect(page.locator('#preview-modal-open')).toHaveAttribute('href', /^\/aula\/.+\/cafe-protocolo-mesa-catacion$/);
    const caja = await modal.boundingBox();
    const viewport = page.viewportSize();
    expect(caja && viewport, 'modal y viewport medibles').toBeTruthy();
    expect(caja!.x, 'el modal no se sale por la izquierda').toBeGreaterThanOrEqual(0);
    expect(caja!.x + caja!.width, 'el modal no se sale por la derecha').toBeLessThanOrEqual(viewport!.width + 1);
  });

  test('esc cerrado devuelve el foco al botón y suelta el marco', async ({ page }) => {
    await page.goto(FICHA);
    const gatillo = primerGatillo(page);
    await gatillo.focus();
    await page.keyboard.press('Enter');
    const modal = page.locator('#preview-modal');
    await expect(modal).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(gatillo, 'el foco vuelve a donde estaba el lector').toBeFocused();
    expect(await page.evaluate(() => document.body.style.overflow), 'la ficha vuelve a desplazarse').toBe('');
    const src = await page.locator('#preview-modal-frame').getAttribute('src');
    expect(src, 'al cerrar se suelta el marco').toBe('about:blank');
  });

  test('el diálogo se anuncia con el título del contenido adelantado', async ({ page }) => {
    await page.goto(FICHA);
    await primerGatillo(page).click();
    const titulo = page.locator('#preview-modal-title');
    await expect(titulo).not.toHaveText('');
    await expect(page.locator('#preview-modal')).toHaveAttribute('aria-labelledby', 'preview-modal-title');
    await expect(page.locator('#close-preview-modal'), 'el cierre se nombra solo').toHaveAccessibleName('Cerrar vista previa');
    await expect(page.locator('#preview-modal-frame'), 'el marco se nombra solo').toHaveAttribute('title', /Vista previa de/);
    await expect(page.locator('#preview-modal-hint')).toContainText('Adelanto gratuito');
  });
});
