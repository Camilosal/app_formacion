import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canAccessResource } from '../src/lib/downloads-acl.mjs';

test('ACL de descargas solo autoriza matrículas activas/completadas o recursos públicos', () => {
  assert.equal(canAccessResource({ requiereMatricula: true, matriculaEstado: null }), false);
  assert.equal(canAccessResource({ requiereMatricula: true, matriculaEstado: 'pendiente_pago' }), false);
  assert.equal(canAccessResource({ requiereMatricula: true, matriculaEstado: 'revocada' }), false);
  assert.equal(canAccessResource({ requiereMatricula: true, matriculaEstado: 'expirada' }), false);
  assert.equal(canAccessResource({ requiereMatricula: true, matriculaEstado: 'activa' }), true);
  assert.equal(canAccessResource({ requiereMatricula: true, matriculaEstado: 'completada' }), true);
  assert.equal(canAccessResource({ requiereMatricula: false, matriculaEstado: null }), true);
});
