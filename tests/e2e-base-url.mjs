/**
 * tests/e2e-base-url.mjs
 *
 * Punto único de verdad del origen con el que corre la suite de navegador.
 * Lo consumen `playwright.config.ts`, `tests/e2e/helpers.ts` y
 * `scripts/verify-operations-pages.sh`; nadie más debe escribir el puerto.
 *
 * Por qué 4399 y no 4322: 4322 nunca fue un contrato. Es el puerto que Astro
 * asignó por colisión porque `4321` está tomado en esta estación por el
 * contenedor productivo `iwage_web` (queda documentado en
 * docs/kh-00/GATE-KH-10-EVIDENCIAS.md). Un puerto elegido por colisión cambia
 * solo, así que quien trabaje contra el dev server pasa una URL explícita.
 * 4399 es el puerto que el preview construido escucha de forma deliberada.
 *
 * El lanzador local del preview (`bash .tmp-ux/run-preview.sh`) NO se versiona a
 * propósito: extrae credenciales vivas del contenedor productivo. Vive fuera del repo,
 * en `/home/ubuntu/negocio/data/_archivo-evidencia/tmp-ux/run-preview.sh`; si falta el
 * archivo en `.tmp-ux/`, `playwright.config.ts` lo detecta y la suite de navegador no
 * arranca (solo se omite el arranque cuando ya hay algo escuchando en 4399, porque el
 * webServer usa `reuseExistingServer`). Ver «Qué se excluyó a propósito» en
 * docs/kh-14 Interfaz UX/kh-14.2/evidencias/i0.5/scripts/README.md.
 */

export const DEFAULT_E2E_BASE_URL = 'http://127.0.0.1:4399';

/** Ruta del lanzador local, relativo a la raíz del repo (Playwright ejecuta el webServer desde ahí). */
export const E2E_PREVIEW_LAUNCHER = '.tmp-ux/run-preview.sh';

/**
 * `E2E_BASE_URL` manda siempre (staging aislado, preview de un worktree, dev server).
 * Sin la variable se cae al preview canónico local. Se recorta la barra final para
 * que las rutas absolutas de `page.goto()` no produzcan doble barra.
 */
export function resolveE2EBaseUrl(env = process.env) {
  return String(env.E2E_BASE_URL || DEFAULT_E2E_BASE_URL).replace(/\/+$/, '');
}
