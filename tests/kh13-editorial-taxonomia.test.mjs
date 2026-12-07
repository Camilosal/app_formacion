import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDITORIAL_ROLES,
  EDITORIAL_ROLE_LABELS,
  normalizeEditorialRoles,
} from '../src/lib/kh-governance-core.mjs';

test('KH-13: EDITORIAL_ROLES incluye revisor', () => {
  assert.ok(EDITORIAL_ROLES.includes('revisor'));
  assert.equal(typeof EDITORIAL_ROLE_LABELS.revisor, 'string');
});

test('KH-13: normalizeEditorialRoles acepta el rol nuevo y sigue retrocompatible', () => {
  assert.deepEqual(normalizeEditorialRoles({ editorialRoles: ['revisor'] }), ['revisor']);
  // roles previos intactos
  assert.ok(EDITORIAL_ROLES.includes('autor_productor'));
  assert.ok(EDITORIAL_ROLES.includes('superadmin'));
});
