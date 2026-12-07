import { expect, request, test } from '@playwright/test';

// Student journey guards: anonymous visitors are never shown a broken dashboard.
test('anonymous /mi-aprendizaje redirects to portal authentication', async () => {
  // KH-14.2 I0.6 (P4): con E2E_STORAGE_STATE definido, el fixture `request` hereda la cookie de
  // portal y este proyecto dejaría de probar lo que dice probar —de hecho devolvía 200 con la
  // sesión del estudiante, correctamente. Se pide un contexto explícitamente anónimo.
  const anon = await request.newContext({ storageState: { cookies: [], origins: [] } });
  const res = await anon.get('/mi-aprendizaje', { maxRedirects: 0 });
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
  // KH-14.2 I0.6 (P4): sin sesión el SSR redirige al portal de Reservas, y esa interfaz también dice
  // «Continuar». Afirmar solo el texto habría dado verde con una cookie inválida; se comprueba primero
  // que la sesión fue aceptada y que la tarjeta es la de retomar, no el estado vacío.
  expect(new URL(page.url()).pathname, `sesión de estudiante no aceptada: ${page.url()}`).toBe('/mi-aprendizaje');
  const card = page.locator('section[aria-labelledby="continue-learning-title"]');
  await expect(
    card,
    'la cuenta de prueba necesita un curso vigente con lecciones (fixture kh1406-lab-estudiante)',
  ).toBeVisible();
  await expect(card.locator('#continue-learning-title')).not.toBeEmpty();
  const href = await card.locator('a.ui-button').getAttribute('href');
  expect(href, 'retomar debe llevar a una lección del aula').toMatch(/^\/aula\/[^/]+\/[^/]+$/);
});
