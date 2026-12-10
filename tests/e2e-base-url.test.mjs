import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { DEFAULT_E2E_BASE_URL, resolveE2EBaseUrl } from './e2e-base-url.mjs';

/**
 * Contrato del origen canónico del E2E.
 *
 * Existió una divergencia real: `playwright.config.ts` y `tests/e2e/helpers.ts` asumían 4399
 * (el puerto del preview) mientras `tests/e2e-operations-icon-rail.test.mjs` inicializaba con
 * 4322 y `scripts/verify-operations-pages.sh` usaba 4322 como default. 4322 no era un contrato:
 * es el puerto que Astro tomó por colisión porque 4321 está ocupado por el contenedor productivo.
 * Estas pruebas mantienen un solo punto de verdad.
 */
const repoRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(repoRoot, rel), 'utf8');

describe('resolveE2EBaseUrl', () => {
  it('usa el preview canónico cuando no hay variable', () => {
    assert.equal(resolveE2EBaseUrl({}), DEFAULT_E2E_BASE_URL);
    assert.equal(resolveE2EBaseUrl({ E2E_BASE_URL: '' }), DEFAULT_E2E_BASE_URL);
  });

  it('la variable manda sobre el default', () => {
    assert.equal(resolveE2EBaseUrl({ E2E_BASE_URL: 'http://127.0.0.1:4338' }), 'http://127.0.0.1:4338');
  });

  it('recorta la barra final para no doblar rutas en page.goto()', () => {
    assert.equal(resolveE2EBaseUrl({ E2E_BASE_URL: 'http://127.0.0.1:4322/' }), 'http://127.0.0.1:4322');
    assert.equal(resolveE2EBaseUrl({ E2E_BASE_URL: 'http://127.0.0.1:4322///' }), 'http://127.0.0.1:4322');
  });
});

describe('el default del E2E tiene un único punto de verdad', () => {
  const consumidores = ['playwright.config.ts', 'tests/e2e/helpers.ts'];

  for (const rel of consumidores) {
    it(`${rel} toma el origen del módulo compartido`, () => {
      assert.match(read(rel), /from '[^']*e2e-base-url\.mjs'/, `${rel} debe importar tests/e2e-base-url.mjs`);
      assert.doesNotMatch(read(rel), /E2E_BASE_URL\s*\|\|\s*['"`]http/, `${rel} no puede volver a fijar su propio default`);
    });
  }

  it('ningún archivo de test refija un default de origen', () => {
    const culpables = fs
      .readdirSync(join(repoRoot, 'tests'), { recursive: true })
      .filter((p) => typeof p === 'string' && /\.(mjs|ts)$/.test(p) && !p.startsWith('e2e-base-url'))
      .filter((p) => /E2E_BASE_URL\s*\|\|\s*['"`]http/.test(read(join('tests', p))));
    assert.deepEqual(culpables, [], 'el literal del origen solo vive en tests/e2e-base-url.mjs');
  });

  it('el verificador de páginas no hardcodea un puerto como default', () => {
    const sh = read('scripts/verify-operations-pages.sh');
    assert.match(sh, /e2e-base-url\.mjs/, 'debe leer el default del módulo compartido');
    // Un default embebido volvería a crear una segunda fuente de verdad (el defecto de 4322).
    assert.doesNotMatch(sh, /\$\{1:-\s*http/, 'el default no puede ser un literal en ${1:-...}');
    assert.match(sh, /\$\{1:-\$\{E2E_BASE_URL:-\$\{DEFAULT_BASE_URL\}\}\}/, 'argumento > E2E_BASE_URL > default canónico');
  });

  it('4322 queda fuera del código como contrato', () => {
    // Puede aparecer en comentarios o en un ejemplo de uso; nunca como valor asignado.
    const archivos = [
      ...consumidores,
      'tests/e2e-operations-icon-rail.test.mjs',
      'scripts/verify-operations-pages.sh',
    ];
    for (const rel of archivos) {
      const lineaMala = read(rel)
        .split('\n')
        .find(
          (l) =>
            /http:\/\/(?:localhost|127\.0\.0\.1):4322/.test(l) && !/^\s*(?:\/\/|#|\*)/.test(l),
        );
      assert.equal(lineaMala, undefined, `${rel} sigue asignando 4322: ${lineaMala}`);
    }
  });
});
