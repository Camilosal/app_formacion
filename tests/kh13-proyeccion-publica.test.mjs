import test from 'node:test';
import assert from 'node:assert/strict';
import { proyeccionPermitida } from '../src/lib/kh13-editorial-core.mjs';

test('flag off → 404 aunque exista revisión publicada', () => {
  const r = proyeccionPermitida({
    publicEnabled: false,
    revision: { estado: 'publicada', es_vigente: true },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 404);
  assert.equal(r.code, 'no_encontrado');
});

test('flag on → solo publicada y vigente', () => {
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'publicada', es_vigente: true } }).ok, true);
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'borrador', es_vigente: false } }).ok, false);
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'publicada', es_vigente: false } }).ok, false);
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: null }).ok, false);
});
