import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

test('PortalLayout oculta enlace público a /admin, condiciona /operacion y soporta noindex en staging (D-07)', () => {
  const layout = readFileSync(join(appRoot, 'src/components/PortalLayout.astro'), 'utf8');

  assert.doesNotMatch(layout, /href=["']\/admin["']/);
  assert.match(layout, /showOperacionNav\s*&&/);
  assert.match(layout, /validateAdminSession\(/);
  assert.match(layout, /isStagingNoindex/);
  assert.match(layout, /name="robots"\s+content="noindex, nofollow"/);
});
