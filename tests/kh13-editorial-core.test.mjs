import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCuerpo, canonicalBody, computeDigest } from '../src/lib/kh13-editorial-core.mjs';

test('sanitize: elimina script, handlers y URLs peligrosas', () => {
  const dirty = '<p onclick="alert(1)">Hola</p><script>alert(2)</script><a href="javascript:x">x</a>';
  const clean = sanitizeCuerpo(dirty);
  assert.ok(!/<script/i.test(clean));
  assert.ok(!/onclick=/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));
  assert.ok(/Hola/.test(clean));
});

test('digest: canónico e idéntico para cuerpos semánticamente iguales', () => {
  const a = 'Sembrar   café\n\ncon sombra.';
  const b = 'Sembrar café con sombra.';
  assert.equal(computeDigest(a), computeDigest(b));
  assert.equal(computeDigest(a).length, 64);
  assert.notEqual(computeDigest(a), computeDigest('Otra cosa.'));
});

test('canonicalBody: colapsa whitespace y recorta', () => {
  assert.equal(canonicalBody('  a   b \n\n c '), 'a b c');
});
