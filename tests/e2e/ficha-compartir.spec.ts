import { expect, test } from '@playwright/test';

// KH-UX: compartir la ficha. El enlace canónico es lo que se difunde; el QR de estación vive en su modal.
const FICHA = '/p/cafe-cata-calibracion-taza';
const SLUG = 'cafe-cata-calibracion-taza';

test.describe('ficha · compartir', () => {
  test.use({ permissions: ['clipboard-read', 'clipboard-write'] });

  test('copiar el enlace deja la ficha canónica en el portapapeles y lo anuncia', async ({ page }) => {
    await page.goto(FICHA);
    const gatillo = page.locator('[data-share-copy]');
    await expect(gatillo).toBeVisible();
    // El destino es la ficha pública (APP_URL), no el origen de la petición ni el enlace corto.
    const esperado = await gatillo.getAttribute('data-share-copy');
    expect(esperado, 'el destino es una dirección absoluta a la ficha').toMatch(new RegExp(`^https?://[^/]+/p/${SLUG}$`));

    await gatillo.click();
    await expect(page.locator('#share-copy-estado')).toContainText('Enlace copiado');
    expect(await page.evaluate(() => navigator.clipboard.readText()), 'el portapapeles trae la ficha').toBe(esperado);
  });

  test('los destinos externos llevan la ficha canónica y abren sin acceso a la ventana del portal', async ({ page }) => {
    await page.goto(FICHA);
    const destino = await page.locator('[data-share-copy]').getAttribute('data-share-copy');
    const whatsapp = page.locator('a[href*="wa.me"]');
    const x = page.locator('a[href*="x.com/intent"]');
    const correo = page.locator('a[href^="mailto:"]');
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

  test('el QR se abre en su diálogo, se puede descargar y no sustituye al enlace', async ({ page }) => {
    await page.goto(FICHA);
    await expect(page.locator('#share-qr-modal')).toBeHidden();
    await page.getByRole('button', { name: 'Ver código QR' }).click();
    const modal = page.locator('#share-qr-modal');
    await expect(modal).toBeVisible();
    const imagen = page.locator('#share-qr-modal img');
    expect((await imagen.getAttribute('src') || '').startsWith('data:image/png;base64,'), 'el QR se genera en el servidor').toBe(true);
    await expect(imagen).toHaveAccessibleName(/Código QR de acceso a Taller/);
    const descarga = page.locator('#share-qr-modal a[download]');
    await expect(descarga).toHaveAttribute('download', `qr-${SLUG}.png`);

    await page.keyboard.press('Escape');
    await expect(modal).toBeHidden();
    await expect(page.getByRole('button', { name: 'Ver código QR' }), 'el foco vuelve al botón que abrió el QR').toBeFocused();
  });

  test('la barra lateral ya no publica un QR suelto que lleva a la misma página', async ({ page }) => {
    await page.goto(FICHA);
    await expect(page.getByText('Acceso directo QR / campo')).toHaveCount(0);
    await expect(page.locator('#share-qr-modal')).toHaveCount(1);
  });
});
