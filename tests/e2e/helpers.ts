import { expect, type APIRequestContext, type Page } from '@playwright/test';

import { resolveE2EBaseUrl } from '../e2e-base-url.mjs';

// Mismo origen que `use.baseURL` de playwright.config.ts: si divergieran, el login
// (resuelto contra baseURL) sembraría la cookie en un origen distinto del que
// `context.addCookies({ url })` usa y la sesión de operador desaparecería en silencio.
export const BASE_ORIGIN = resolveE2EBaseUrl();

// Operator session helper: authenticates against the same API the UI uses and
// returns the session cookie header for context-level injection.
export async function operatorSessionCookie(request: APIRequestContext): Promise<string> {
  const user = process.env.E2E_OP_USER || 'admin';
  const pass = process.env.E2E_OP_PASS || 'admin';
  const res = await request.post('/api/operacion/login', { data: { user, pass } });
  if (!res.ok()) throw new Error(`E2E operator login failed (${res.status()}). Set E2E_OP_USER/E2E_OP_PASS.`);
  const setCookie = res.headers()['set-cookie'] || '';
  const token = setCookie.split(';')[0];
  if (!token.includes('=')) throw new Error('E2E operator login returned no session cookie.');
  return token;
}

export async function expectNoHorizontalOverflow(page: Page) {
  const vw = await page.evaluate(() => document.documentElement.clientWidth);
  const sw = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(sw, `no horizontal overflow (scrollWidth ${sw} > viewport ${vw})`).toBeLessThanOrEqual(vw + 2);
}
