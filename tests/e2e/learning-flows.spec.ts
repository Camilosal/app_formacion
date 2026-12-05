import { expect, test } from '@playwright/test';

// Student journey guards: anonymous visitors are never shown a broken dashboard.
test('anonymous /mi-aprendizaje redirects to portal authentication', async ({ request }) => {
  const res = await request.get('/mi-aprendizaje', { maxRedirects: 0 });
  expect([301, 302, 307]).toContain(res.status());
  const location = res.headers()['location'] || '';
  expect(location).toMatch(/login|aprendizaje|auth/);
});

test('portal login page renders the SSO landing without external auto-redirect', async ({ page }) => {
  await page.goto('/auth/login');
  await expect(page.locator('h1')).toBeVisible();
  await expect(page.locator('body')).toContainText(/Mi Cuenta|acceso/i);
});

// Full continue-learning flow needs a real student session (reservas SSO).
// Provide one with E2E_STORAGE_STATE when running against staging.
test('student continue-learning card targets the last curso', async ({ page }) => {
  test.skip(!process.env.E2E_STORAGE_STATE, 'set E2E_STORAGE_STATE with a student session (staging role matrix)');
  await page.goto('/mi-aprendizaje');
  await expect(page.locator('body')).toContainText(/Continuar|Aula/i);
});
