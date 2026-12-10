import { defineConfig, devices } from '@playwright/test';

import { E2E_PREVIEW_LAUNCHER, resolveE2EBaseUrl } from './tests/e2e-base-url.mjs';

// E2E suite for the Portal UX/UI Reset. Dev-only: never shipped (not imported by src/).
// Requires the built SSR server; por defecto corre contra el preview local, y el origen
// canónico vive en tests/e2e-base-url.mjs para que la config, los specs y los scripts
// verificadores no vuelvan a divergir entre 4322 y 4399.
const BASE_URL = resolveE2EBaseUrl();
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
        // El lanzador está excluido del repo a propósito (véase tests/e2e-base-url.mjs), así que
        // se comprueba en la propia shell: si falta, la falla dice qué crear en lugar de dejar un
        // «bash: No such file or directory» suelto. Si existe, se deja su error original.
        // Playwright ejecuta el comando desde el directorio de esta config (webServer.cwd).
        command:
          `test -f ${E2E_PREVIEW_LAUNCHER} || { printf '%s\n' ` +
          `'Falta ${E2E_PREVIEW_LAUNCHER}: el lanzador local del preview no está versionado porque inyecta credenciales vivas del contenedor productivo. Levanta un servidor (npx astro build && node ./dist/server/entry.mjs con PORT=4399) o apunta la suite con E2E_BASE_URL=http://127.0.0.1:<puerto> npx playwright test.' >&2; exit 1; }; ` +
          `bash ${E2E_PREVIEW_LAUNCHER}`,
        url: BASE_URL,
        reuseExistingServer: true,
        timeout: 30_000,
      },
});
