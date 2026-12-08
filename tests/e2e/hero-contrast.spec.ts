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

  // IC-UX-005: el home ya no usa section.ui-hero (usa un hero editorial con mini-hero).
  // Se verifican las páginas que aún usan el componente ui-hero con scrim.
  const routes = ['/explorar', '/portafolio', '/comunidad', ...(first ? [`/r/${first.slug}`] : [])];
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

test('the home hero uses the editorial mini-hero pattern', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'capas del hero verificadas a 1440px');
  await page.goto('/');

  // IC-UX-005: el home usa un mini-hero editorial con imagen contextual, no el full-bleed ui-hero.
  const layers = await page.evaluate(() => {
    const miniHero = document.querySelector<HTMLElement>('header.ui-mini-hero');
    if (!miniHero) return null;
    const img = miniHero.querySelector('img');
    const h1 = miniHero.querySelector('h1');
    return {
      hasMiniHero: Boolean(miniHero),
      hasImage: Boolean(img),
      imageAlt: img?.getAttribute('alt') ?? '',
      hasTitle: Boolean(h1),
      titleText: h1?.textContent?.trim() ?? '',
    };
  });

  expect(layers, 'el home debe renderizar un mini-hero editorial').not.toBeNull();
  expect(layers!.hasMiniHero, 'el mini-hero está presente').toBe(true);
  expect(layers!.hasImage, 'el mini-hero tiene imagen contextual').toBe(true);
  expect(layers!.hasTitle, 'el mini-hero tiene un título').toBe(true);
});
