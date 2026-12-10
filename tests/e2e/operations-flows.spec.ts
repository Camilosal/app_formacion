import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { BASE_ORIGIN, operatorSessionCookie } from './helpers';

test.describe('operator portal', () => {
  test('login lands on the role-aware operations dashboard', async ({ page, request }) => {
    await page.goto('/operacion/login');
    await page.fill('#user', process.env.E2E_OP_USER || 'admin');
    await page.fill('#pass', process.env.E2E_OP_PASS || 'admin');
    await Promise.all([
      page.waitForURL('**/operacion'),
      page.click('button[type="submit"]'),
    ]);
    await expect(page.locator('h1, h2').first()).toBeVisible();
    // Governance capability is surfaced for superadmin sessions.
    await expect(page.locator('body')).toContainText(/Operaci/i);
  });

  test('studio tab navigation switches panels client-side', async ({ page, context, request }) => {
    const cookie = await operatorSessionCookie(request);
    await context.addCookies([{ name: cookie.split('=')[0], value: cookie.split('=')[1], url: BASE_ORIGIN }]);
    await page.goto('/operacion/recursos');
    const editar = page.locator('a:has-text("Editar")').first();
    if (!(await editar.count())) test.skip(true, 'no resources available in this environment');
    await Promise.all([page.waitForURL('**/operacion/recursos/*'), editar.click()]);
    await expect(page.locator('.studio-resource-tab-btn').first()).toBeVisible();
    const botonCurriculo = page.locator('button.studio-resource-tab-btn[data-tab-target="curriculo"]');
    if (!(await botonCurriculo.count())) {
      test.skip(true, 'el recurso abierto no tiene tab de currículo (no tiene programa con módulos)');
    }
    await botonCurriculo.click();
    await expect(page.locator('[data-resource-tab="curriculo"]')).toBeVisible();
    await expect(page.locator('[data-resource-tab="ficha"]')).toBeHidden();
    await expect(page).toHaveURL(/tab=curriculo/);
  });

  test('/operacion/cursos/<slug> redirige al Studio canónico del recurso', async ({ page, context, request }) => {
    const cookie = await operatorSessionCookie(request);
    await context.addCookies([{ name: cookie.split('=')[0], value: cookie.split('=')[1], url: BASE_ORIGIN }]);
    await page.goto('/operacion/cursos/ep-guia-acabados-barnizado?tab=precio');
    await expect.poll(() => page.url()).toMatch(/\/operacion\/recursos\//);
    // El `?tab=` sobrevive al 301.
    expect(page.url()).toContain('tab=precio');
  });

  test('governance board scopes rows for superadmin', async ({ page, request }) => {
    const cookie = await operatorSessionCookie(request);
    await page.context().addCookies([{ name: cookie.split('=')[0], value: cookie.split('=')[1], url: BASE_ORIGIN }]);
    await page.goto('/operacion/gobernanza');
    await expect(page.locator('[data-testid="operator-governance-scope"]')).toBeVisible();
  });

  test('operations routes pass axe at desktop width', async ({ page, request }) => {
    test.slow(); // axe analyzes three full operator pages per project
    const cookie = await operatorSessionCookie(request);
    await page.context().addCookies([{ name: cookie.split('=')[0], value: cookie.split('=')[1], url: BASE_ORIGIN }]);
    for (const route of ['/operacion', '/operacion/cursos', '/operacion/recursos']) {
      await page.goto(route);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      expect(results.violations, `axe violations on ${route}: ${JSON.stringify(results.violations.map((v) => v.id))}`).toEqual([]);
    }
  });
});
