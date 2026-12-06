import { expect, test } from '@playwright/test';

// KH-UX: compartir la ficha en un único modal para mantener limpia la barra lateral.
const FICHA = '/p/cafe-cata-calibracion-taza';
const SLUG = 'cafe-cata-calibracion-taza';

test.describe('ficha · compartir', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('copiar el enlace dentro del modal deja la ficha canónica en el portapapeles y lo anuncia', async ({ page }) => {
    await page.goto(FICHA);
    await page.locator('#open-share-modal').click();
    const modal = page.locator('#share-modal');
    await expect(modal).toBeVisible();

    const gatillo = modal.locator('[data-share-copy]');
    await expect(gatillo).toBeVisible();
    const esperado = await gatillo.getAttribute('data-share-copy');
    expect(esperado, 'el destino es una dirección absoluta a la ficha').toMatch(new RegExp(`^https?://[^/]+/p/${SLUG}$`));

    await gatillo.click();
    await expect(modal.locator('#share-copy-estado')).toContainText('Enlace copiado');
    expect(await page.evaluate(() => navigator.clipboard.readText()), 'el portapapeles trae la ficha').toBe(esperado);
  });

  test('los destinos externos en el modal llevan la ficha canónica y abren sin acceso a la ventana del portal', async ({ page }) => {
    await page.goto(FICHA);
    await page.locator('#open-share-modal').click();
    const modal = page.locator('#share-modal');
    await expect(modal).toBeVisible();

    const destino = await modal.locator('[data-share-copy]').getAttribute('data-share-copy');
    const whatsapp = modal.locator('a[href*="wa.me"]');
    const x = modal.locator('a[href*="x.com/intent"]');
    const correo = modal.locator('a[href^="mailto:"]');
    for (const enlace of [whatsapp, x, correo]) await expect(enlace).toBeVisible();

    for (const enlace of [whatsapp, x]) {
      const href = await enlace.getAttribute('href');
      expect(href && decodeURIComponent(href)).toContain(destino!);
      await expect(enlace).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(enlace).toHaveAttribute('target', '_blank');
    }
    const asunto = await correo.getAttribute('href');
    expect(asunto && decodeURIComponent(asunto)).toContain(destino!);
  });

  test('el QR vive dentro del modal de compartir, se puede descargar y restaura el foco al cerrar', async ({ page }) => {
    await page.goto(FICHA);
    const modal = page.locator('#share-modal');
    await expect(modal).toBeHidden();
    await page.locator('#open-share-modal').click();
    await expect(modal).toBeVisible();

    await modal.locator('summary').click();
    const imagen = modal.locator('img');
    await expect(imagen).toBeVisible();
    expect((await imagen.getAttribute('src') || '').startsWith('data:image/png;base64,'), 'el QR se genera en el servidor').toBe(true);
    await expect(imagen).toHaveAccessibleName(/Código QR de acceso a Taller/);
    const descarga = modal.locator('a[download]');
    await expect(descarga).toHaveAttribute('download', `qr-${SLUG}.png`);

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(page.locator('#open-share-modal'), 'el foco vuelve al botón que abrió el modal').toBeFocused();
  });

  test('la barra lateral solo expone el botón simple para compartir sin QR ni textos sueltos', async ({ page }) => {
    await page.goto(FICHA);
    await expect(page.getByText('Acceso directo QR / campo')).toHaveCount(0);
    await expect(page.locator('#open-share-modal')).toHaveCount(1);
    await expect(page.locator('#share-modal')).toHaveCount(1);
  });
});
