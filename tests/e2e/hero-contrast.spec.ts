import { expect, test } from '@playwright/test';
import { createRequire } from 'node:module';

const { PNG } = createRequire(import.meta.url)('pngjs');

const channel = (value: number) => {
  const c = value / 255;
  return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const luminance = (r: number, g: number, b: number) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

type HeroMeasure = { px: number; contrast: number; family: string };

// Mide el contraste real del título del hero sobre la imagen + scrim, píxel a píxel.
// El fondo se captura con el texto oculto: así los glifos (y su sombra) no se confunden con la imagen.
async function measureHeroTitle(page: import('@playwright/test').Page): Promise<HeroMeasure | null> {
  const info = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('main h1');
    if (!el || !el.closest('.ui-hero__content')) return null;
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    const parse = (value: string) => {
      const parts = value.match(/[\d.]+/g);
      if (!parts) return null;
      const alpha = parts.length > 3 ? Number.parseFloat(parts[3]) : 1;
      return alpha < 0.6 ? null : { r: Number(parts[0]), g: Number(parts[1]), b: Number(parts[2]) };
    };
    const colors = [el, ...Array.from(el.querySelectorAll<HTMLElement>('*'))]
      .map((node) => parse(getComputedStyle(node).color))
      .filter((color): color is { r: number; g: number; b: number } => color !== null);
    return {
      box: { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) },
      colors: Array.from(new Map(colors.map((c) => [`${c.r},${c.g},${c.b}`, c])).values()),
      px: Number.parseFloat(cs.fontSize),
      family: cs.fontFamily.split(',')[0].replace(/"/g, ''),
    };
  });
  if (!info) return null;

  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('main h1');
    if (el) el.dataset.measureHidden = '1';
    document.querySelector<HTMLElement>('main h1')?.style.setProperty('visibility', 'hidden');
  });
  const buffer = await page.screenshot({ clip: info.box });
  await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('main h1');
    if (el) { el.style.removeProperty('visibility'); delete el.dataset.measureHidden; }
  });

  const png = PNG.sync.read(buffer);
  const lums: number[] = [];
  for (let i = 0; i < png.data.length; i += 4) {
    lums.push(luminance(png.data[i], png.data[i + 1], png.data[i + 2]));
  }
  expect(lums.length, 'el recorte del título no dejó píxeles para medir').toBeGreaterThan(200);
  lums.sort((a, b) => a - b);
  // Percentil 95 de luminancia: el fondo más claro donde puede caer un glifo.
  const worstBackground = lums[Math.min(lums.length - 1, Math.floor(lums.length * 0.95))];
  const contrast = Math.min(...info.colors.map((c) => ratio(luminance(c.r, c.g, c.b), worstBackground)));
  return { px: info.px, contrast: Math.round(contrast * 100) / 100, family: info.family };
}

test('every public hero keeps its title at 4.5:1 over the background image', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'desktop', 'contraste medido sobre imagen a 1440px');

  const catalog = await request.get('/api/public/recursos?limit=1');
  expect(catalog.ok(), 'el catálogo debe responder para medir una ficha de recurso').toBe(true);
  const first = (await catalog.json()).items?.[0];

  const routes = ['/', '/explorar', '/portafolio', '/comunidad', ...(first ? [`/r/${first.slug}`] : [])];
  for (const route of routes) {
    await page.goto(route);
    expect(await page.locator('main .ui-hero').count(), `${route} debe renderizar un hero`).toBe(1);
    expect(await page.locator('main .ui-hero .ui-hero__scrim').count(), `${route} debe cubrir el hero con su scrim`).toBe(1);
    expect(await page.locator('main h1').count(), `${route} debe exponer un único h1`).toBe(1);
    const hero = await measureHeroTitle(page);
    expect(hero, `${route} no expone un título dentro de .ui-hero__content`).not.toBeNull();
    expect(hero!.contrast, `${route}: el título del hero solo alcanza ${hero!.contrast}:1 sobre la imagen`).toBeGreaterThanOrEqual(4.5);
  }
});

test('the home hero is full-bleed and its image layer is decorative', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'capas del hero verificadas a 1440px');
  await page.goto('/');

  const layers = await page.evaluate(() => {
    const hero = document.querySelector<HTMLElement>('main .ui-hero');
    if (!hero) return null;
    const media = hero.querySelector<HTMLElement>('.ui-hero__media');
    const scrim = hero.querySelector<HTMLElement>('.ui-hero__scrim');
    const content = hero.querySelector<HTMLElement>('.ui-hero__content');
    const heroBox = hero.getBoundingClientRect();
    const contentBox = content?.getBoundingClientRect();
    return {
      width: Math.round(heroBox.width),
      viewport: window.innerWidth,
      hasScrim: Boolean(scrim),
      mediaAlt: media?.getAttribute('alt'),
      mediaHidden: media?.getAttribute('aria-hidden'),
      contentInside: contentBox ? contentBox.left >= heroBox.left - 1 && contentBox.width <= heroBox.width + 1 : false,
      contentColor: content ? getComputedStyle(content).color : '',
    };
  });

  expect(layers, 'el home debe renderizar .ui-hero').not.toBeNull();
  expect(layers!.width, 'el hero del home es a sangre completa').toBe(layers!.viewport);
  expect(layers!.hasScrim, 'sin scrim no hay contraste garantizado').toBe(true);
  expect(layers!.mediaAlt, 'la imagen de fondo es decorativa').toBe('');
  expect(layers!.mediaHidden).toBe('true');
  expect(layers!.contentInside).toBe(true);
  expect(layers!.contentColor, 'el texto del hero usa el token sobre imagen').not.toBe('rgb(23, 33, 27)');
});
