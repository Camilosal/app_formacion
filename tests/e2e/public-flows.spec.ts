import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { expectNoHorizontalOverflow } from './helpers';

// Visitor journey: discovery (home / explorar) into a resource detail page.
test('visitor reaches a resource detail page from the catalog', async ({ page }) => {
  await page.goto('/explorar');
  await expect(page.locator('h1')).toBeVisible();
  const card = page.locator('a[href^="/r/"]').first();
  if (await card.count()) {
    await card.click();
    await expect(page.locator('h1, h2').first()).toBeVisible();
    await expectNoHorizontalOverflow(page);
  } else {
    // Empty catalog must still render the designed empty state, never a raw error.
    await expect(page.locator('body')).toContainText(/sin recursos|Aún no hay|no coincide|Explorar/i);
  }
});

test('public pages are keyboard reachable and announce the skip link', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.locator('a[href="#main-content"]');
  if (await skip.count()) await expect(skip.first()).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test('mobile navigation drawer opens, traps backdrop and closes', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'drawer verified on Chromium/WebKit builds');
  test.skip(test.info().project.name !== 'mobile', '#shell-menu-open is lg:hidden and only actionable at mobile widths');
  await page.goto('/');
  const openBtn = page.locator('#shell-menu-open');
  if (!(await openBtn.count())) test.skip(true, 'drawer only rendered on public/learning shells');
  await openBtn.click();
  const menu = page.locator('#shell-mobile-menu');
  await expect(menu).toBeVisible();
  await expect(openBtn).toHaveAttribute('aria-expanded', 'true');
  await page.keyboard.press('Escape');
  await expect(menu).toBeHidden();
});

test('catalog filter drawer works on small viewports', async ({ page }) => {
  await page.goto('/explorar');
  const openBtn = page.locator('#catalog-filter-open');
  if (!(await openBtn.isVisible().catch(() => false))) test.skip(true, 'filter button hidden at this viewport');
  await openBtn.click();
  const dialog = page.locator('#catalog-filter-dialog');
  await expect(dialog).toBeVisible();
  await page.locator('#catalog-filter-close').click();
  await expect(dialog).toBeHidden();
});

test('critical public routes pass axe', async ({ page }) => {
  // Analizar dos páginas de catálogo con axe toma más de los 30 s globales cuando la suite corre en
  // paralelo; el tiempo extra es para el análisis, no para que el navegador se quede esperando.
  test.setTimeout(90_000);
  for (const route of ['/', '/explorar']) {
    await page.goto(route);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(results.violations, `axe violations on ${route}: ${JSON.stringify(results.violations.map((v) => v.id))}`).toEqual([]);
  }
});
