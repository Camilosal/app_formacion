import { expect, test } from '@playwright/test';
import { BASE_ORIGIN, expectNoHorizontalOverflow } from './helpers';

// KH-UX: el hero del home/comunidad ya no es un panel de estadísticas y sus dos botones apuntan a
// destinos distintos. Las tarjetas de necesidades se ajustan al contenido: icono + título + descripción.
const HERO_CTAS = 'section.ui-hero a[class*="ui-button"]';
const NECESIDAD_CARD = 'a[href^="/explorar?momento="]';

test('el hero no pinta la cinta de cantidades', async ({ page }) => {
  for (const ruta of ['/', '/comunidad']) {
    await page.goto(`${BASE_ORIGIN}${ruta}`);
    const hero = page.locator('section.ui-hero');
    await expect(hero, `${ruta} conserva su hero`).toHaveCount(1);
    await expect(hero.locator('dl'), `${ruta} sin <dl> de métricas`).toHaveCount(0);
    await expect(hero.locator('.ui-hero__panel'), `${ruta} sin panel de métricas`).toHaveCount(0);
  }
});

test('los dos botones del hero abren páginas distintas', async ({ page }) => {
  await page.goto(`${BASE_ORIGIN}/`);
  const botones = page.locator(HERO_CTAS);
  await expect(botones).toHaveCount(2);
  const rutas = await botones.evaluateAll((els) => els.map((el) => new URL((el as HTMLAnchorElement).href).pathname));
  expect(rutas.sort(), 'un botón al catálogo y otro al portafolio').toEqual(['/explorar', '/portafolio']);
});

test('las tarjetas de necesidad traen icono y descripción sin espacio sobrante', async ({ page }) => {
  await page.goto(`${BASE_ORIGIN}/`);
  const tarjetas = page.locator(NECESIDAD_CARD);
  await expect(tarjetas.first(), 'el home ofrece accesos por necesidad').toBeVisible();

  const medidas = await tarjetas.evaluateAll((nodes) =>
    nodes.map((node) => {
      const card = node as HTMLElement;
      const [fila, descripcion] = Array.from(card.children) as HTMLElement[];
      const svg = fila?.querySelector('svg');
      const texto = svg?.nextSibling ?? null;
      const rango = texto ? document.createRange() : null;
      if (rango) rango.selectNodeContents(texto);
      const caja = card.getBoundingClientRect();
      const hijos = Array.from(card.children) as HTMLElement[];
      const bordes = hijos.map((hijo) => hijo.getBoundingClientRect());
      return {
        destino: card.getAttribute('href') ?? '',
        iconos: card.querySelectorAll('svg').length,
        minAltura: getComputedStyle(card).minHeight,
        altoTarjeta: caja.height,
        mayorHueco: bordes.length > 1 ? Math.max(...bordes.slice(1).map((borde, i) => borde.top - bordes[i].bottom)) : 0,
        iconoDerecha: svg ? svg.getBoundingClientRect().right : null,
        tituloIzquierda: rango ? rango.getBoundingClientRect().left : null,
        descripcionBaja: descripcion ? descripcion.getBoundingClientRect().top >= caja.top + 20 : false,
        texto: (card.textContent || '').trim().length,
      };
    }),
  );

  expect(medidas.length, 'hay tarjetas de necesidad').toBeGreaterThan(0);
  for (const medida of medidas) {
    expect(medida.destino, 'cada tarjeta filtra por momento').toMatch(/^\/explorar\?momento=/);
    expect(medida.iconos, 'la tarjeta trae su icono SVG').toBe(1);
    expect(medida.minAltura, 'sin altura mínima que estire la tarjeta').toBe('auto');
    expect(medida.iconoDerecha, 'el icono abre la fila').not.toBeNull();
    expect(medida.tituloIzquierda, 'el título va después del icono').not.toBeNull();
    expect(medida.iconoDerecha!, 'el icono queda a la izquierda del título').toBeLessThanOrEqual(medida.tituloIzquierda!);
    expect(medida.descripcionBaja, 'la descripción baja del título').toBe(true);
    expect(medida.mayorHueco, 'las filas van pegadas: no hay hueco de relleno').toBeLessThan(12);
    expect(medida.altoTarjeta, 'tarjeta ajustada al contenido').toBeLessThan(160);
    expect(medida.texto, 'título y descripción legibles').toBeGreaterThan(30);
  }
});

test('el home compacto no desborda horizontalmente', async ({ page }) => {
  await page.goto(`${BASE_ORIGIN}/`);
  await expectNoHorizontalOverflow(page);
});
