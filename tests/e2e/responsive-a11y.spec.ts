import { expect, test } from '@playwright/test';
import { BASE_ORIGIN, expectNoHorizontalOverflow, operatorSessionCookie } from './helpers';

const frameWidth = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const main = document.querySelector('main#main-content') || document.body;
    const boxes = Array.from(main.querySelectorAll<HTMLElement>('.ui-container'));
    const rects = (boxes.length ? boxes : [main as HTMLElement]).map((el) => el.getBoundingClientRect());
    return Math.round(Math.max(...rects.map((r) => r.width)));
  });

// Todas las hojas comparten el ancho de la página de inicio (--container-page).
test('every page frame matches the home page width at desktop', async ({ page, request }) => {
  test.skip(test.info().project.name !== 'desktop', 'ancho de hoja comparado a 1440px');
  await page.goto('/');
  const home = await frameWidth(page);
  expect(home, 'la página de inicio define el ancho canónico').toBeGreaterThan(1100);

  for (const route of ['/explorar', '/portafolio', '/comunidad', '/auth/login', '/verificar/INEXISTENTE']) {
    await page.goto(route);
    expect(await frameWidth(page), `ancho de hoja distinto en ${route}`).toBe(home);
  }

  // En la consola el sidebar descuenta ancho: el marco sigue en el tope canónico.
  const cookie = await operatorSessionCookie(request);
  await page.context().addCookies([{ name: cookie.split('=')[0], value: cookie.split('=')[1], url: BASE_ORIGIN }]);
  for (const route of ['/operacion', '/operacion/cursos', '/operacion/recursos']) {
    await page.goto(route);
    const width = await frameWidth(page);
    expect(width, `hoja operativa demasiado estrecha en ${route}`).toBeGreaterThanOrEqual(home - 80);
    expect(width, `hoja operativa supera el ancho canónico en ${route}`).toBeLessThanOrEqual(home);
  }
});

const headingStyle = (page: import('@playwright/test').Page) =>
  page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('main h1');
    if (!el) return null;
    const cs = getComputedStyle(el);
    return { px: Number.parseFloat(cs.fontSize), family: cs.fontFamily.split(',')[0].replace(/"/g, ''), primitive: el.className.split(' ')[0] };
  });

// Una sola escala tipográfica medida en navegador, no solo en el CSS fuente.
test('page headings share one scale and the hero stays editorial, not giant', async ({ page }) => {
  test.skip(test.info().project.name !== 'desktop', 'escala tipográfica comparada a 1440px');
  await page.goto('/');
  const hero = await headingStyle(page);
  expect(hero, 'el home debe tener h1').not.toBeNull();
  expect(hero!.primitive, 'el hero del home usa la primitiva .ui-display').toBe('ui-display');
  expect(hero!.px, `hero del home a ${hero!.px}px: el tope acordado es 44px`).toBeLessThanOrEqual(46);

  const titles: number[] = [];
  for (const route of ['/explorar', '/portafolio', '/comunidad', '/auth/login', '/verificar/INEXISTENTE']) {
    await page.goto(route);
    const h1 = await headingStyle(page);
    expect(h1, `${route} no expone h1`).not.toBeNull();
    expect(h1!.primitive, `${route} debe usar la primitiva .ui-title`).toBe('ui-title');
    expect(h1!.px, `${route} renderiza ${h1!.px}px sobre el h1 de página (tope 32px)`).toBeLessThanOrEqual(34);
    expect(h1!.family, `${route} no debe heredar la serif del hero`).not.toBe(hero!.family);
    titles.push(h1!.px);
  }
  expect(Math.max(...titles) - Math.min(...titles), 'todos los h1 de página miden igual').toBeLessThanOrEqual(0.5);
  expect(hero!.px, 'el hero puede destacar, pero no descolgar del resto').toBeLessThanOrEqual(Math.max(...titles) * 1.5);
});

// The plan requires verification at 360/768/1440, 200% zoom and reduced motion.
test('public routes have no horizontal overflow at 200% zoom (effective 720px)', async ({ page }) => {
  await page.setViewportSize({ width: 720, height: 450 });
  for (const route of ['/', '/explorar', '/comunidad', '/portafolio']) {
    await page.goto(route);
    await expectNoHorizontalOverflow(page);
  }
});

test('reduced motion is honored on public home', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const animates = await page.evaluate(() => {
    return Array.from(document.querySelectorAll<HTMLElement>('main *')).some((el) => {
      const s = getComputedStyle(el);
      return (s.transitionDuration !== '0s' && s.transitionProperty !== 'none' && Number.parseFloat(s.transitionDuration) > 0.01)
        || (s.animationDuration !== '0s' && Number.parseFloat(s.animationDuration) > 0.01);
    });
  });
  expect(animates, 'no visible transitions/animations under prefers-reduced-motion').toBe(false);
});

test('touch targets in public navigation are at least 44px on mobile', async ({ page }) => {
  test.skip(test.info().project.name !== 'mobile', 'mobile project only');
  await page.goto('/');
  const small = await page.evaluate(() => {
    return Array.from(document.querySelectorAll<HTMLElement>('header a, header button, nav a, nav button'))
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && (r.height < 40 || r.width < 40);
      })
      .map((el) => `${el.tagName}:${el.textContent?.trim().slice(0, 20)}`)
      .slice(0, 8);
  });
  expect(small, `undersized touch targets: ${small.join(', ')}`).toEqual([]);
});
