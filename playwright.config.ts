import { defineConfig, devices } from '@playwright/test';

// E2E suite for the Portal UX/UI Reset. Dev-only: never shipped (not imported by src/).
// Requires the built SSR server; by default it is started with the local preview wiring.
const BASE_URL = process.env.E2E_BASE_URL || 'http://127.0.0.1:4399';
// Reuse the machine's cached Chromium when Playwright's exact revision is unavailable (dev-only).
const EXECUTABLE_PATH = process.env.PLAYWRIGHT_CHROMIUM_PATH || undefined;
// KH-14.2 I0.6 (P4): sesión de estudiante de prueba generada contra el staging aislado
// (scripts/kh1406-lab-estudiante.mjs). Sin la variable los proyectos corren anónimos, igual que antes,
// y los flujos de estudiante de learning-flows.spec.ts siguen declarándose skip: sin cuenta, skip es
// la única respuesta honesta (la página de destino de la redirección anónima también dice "Continuar").
const STORAGE_STATE = process.env.E2E_STORAGE_STATE || undefined;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: BASE_URL,
    storageState: STORAGE_STATE,
    trace: 'off',
    video: 'off',
    launchOptions: EXECUTABLE_PATH ? { executablePath: EXECUTABLE_PATH } : {},
  },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
    { name: 'tablet', use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 360, height: 800 } } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'bash .tmp-ux/run-preview.sh',
        url: BASE_URL,
        reuseExistingServer: true,
        timeout: 30_000,
      },
});
