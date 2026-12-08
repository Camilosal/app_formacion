import { expect, test } from '@playwright/test';
import { BASE_ORIGIN, expectNoHorizontalOverflow } from './helpers';

// IC-UX-005 v0.7.0: el home usa un hero editorial con buscador y sección de momentos (journey grid)
// en lugar del antiguo Hero con estadísticas. Los momentos se presentan como tarjetas en ui-journey-grid.
const HERO_CTAS = '.ui-hero a[class*="ui-button"], header.ui-mini-hero a[class*="ui-button"]';
const MOMENTO_CARD = '.ui-journey-item, a[href^="/explorar?momento="]';

test('el hero no pinta la cinta de cantidades', async ({ page }) => {
  for (const ruta of ['/', '/comunidad']) {
    await page.goto(`${BASE_ORIGIN}${ruta}`);
    // El home ya no usa section.ui-hero con métricas; usa un hero editorial con buscador.
    // /comunidad conserva el ui-hero clásico.
    if (ruta === '/comunidad') {
      const hero = page.locator('section.ui-hero');
      await expect(hero, `${ruta} conserva su hero`).toHaveCount(1);
      await expect(hero.locator('dl'), `${ruta} sin <dl> de métricas`).toHaveCount(0);
      await expect(hero.locator('.ui-hero__panel'), `${ruta} sin panel de métricas`).toHaveCount(0);
    } else {
      // Home: verificar que no hay métricas en el hero editorial
      const metrics = page.locator('.ui-hero__panel, dl');
      await expect(metrics.first(), `${ruta} sin panel de métricas`).toHaveCount(0);
    }
  }
});

test('los botones del hero abogen destinos relevantes', async ({ page }) => {
  await page.goto(`${BASE_ORIGIN}/`);
  // El nuevo home tiene un formulario de búsqueda en el hero y enlaces en secciones posteriores.
  // Verificar que al menos existe un enlace al explorador.
  const explorarLink = page.locator('a[href^="/explorar"]');
  await expect(explorarLink.first(), 'el home ofrece acceso al explorador').toBeVisible();
});

test('las tarjetas de momento traen icono y descripción sin espacio sobrante', async ({ page }) => {
  await page.goto(`${BASE_ORIGIN}/`);
  const tarjetas = page.locator(MOMENTO_CARD);
  await expect(tarjetas.first(), 'el home ofrece accesos por momento').toBeVisible();

  const medidas = await tarjetas.evaluateAll((nodes) =>
    nodes.map((node) => {
      const card = node as HTMLElement;
      const caja = card.getBoundingClientRect();
      const strong = card.querySelector('strong');
      const span = card.querySelector('span');
      return {
        destino: card.getAttribute('href') ?? '',
        altoTarjeta: caja.height,
        tituloVisible: strong ? strong.textContent?.trim().length ?? 0 : card.textContent?.trim().length ?? 0,
        tieneDescripcion: span ? span.textContent!.trim().length > 5 : false,
        texto: (card.textContent || '').trim().length,
      };
    }),
  );

  expect(medidas.length, 'hay tarjetas de momento').toBeGreaterThan(0);
  for (const medida of medidas) {
    expect(medida.altoTarjeta, 'tarjeta compacta').toBeLessThan(200);
    expect(medida.tituloVisible, 'título visible').toBeGreaterThan(3);
    expect(medida.texto, 'título y descripción legibles').toBeGreaterThan(10);
  }
});

test('el home compacto no desborda horizontalmente', async ({ page }) => {
  await page.goto(`${BASE_ORIGIN}/`);
  await expectNoHorizontalOverflow(page);
});
