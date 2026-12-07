import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTICLE_CAPABILITIES,
  ARTICLE_ROLE_CAPABILITIES,
  hasArticleCapability,
  ARTICLE_TRANSITIONS,
  findTransition,
  checkConcurrency,
  assertNotSelfApproval,
  validateTransition,
} from '../src/lib/kh13-editorial-core.mjs';

const C = ARTICLE_CAPABILITIES;

test('ACL: denegación por defecto para rol sin capability', () => {
  assert.equal(hasArticleCapability(['autor_productor'], C.APPROVE), false);
  assert.equal(hasArticleCapability(['revisor'], C.CREATE_DRAFT), false);
  assert.equal(hasArticleCapability([], C.VIEW_PRIVATE), false);
  assert.equal(hasArticleCapability(['rol_inventado'], C.PUBLISH), false);
});

test('ACL: capabilities esperadas por rol', () => {
  assert.equal(hasArticleCapability(['autor_productor'], C.CREATE_DRAFT), true);
  assert.equal(hasArticleCapability(['autor_productor'], C.SUBMIT_REVISION), true);
  assert.equal(hasArticleCapability(['revisor'], C.APPROVE), true);
  assert.equal(hasArticleCapability(['revisor'], C.RETURN), true);
  assert.equal(hasArticleCapability(['revisor'], C.PUBLISH), true);
  assert.equal(hasArticleCapability(['revisor'], C.ARCHIVE), true);
});

test('ACL: superadmin conserva todas las capabilities', () => {
  for (const cap of Object.values(C)) {
    assert.equal(hasArticleCapability(['superadmin'], cap), true, `superadmin debe tener ${cap}`);
  }
});

test('ACL: todos los roles del mapa son roles editoriales válidos', async () => {
  const { EDITORIAL_ROLES } = await import('../src/lib/kh-governance-core.mjs');
  for (const rol of Object.keys(ARTICLE_ROLE_CAPABILITIES)) {
    assert.ok(EDITORIAL_ROLES.includes(rol), `${rol} debe existir en EDITORIAL_ROLES`);
  }
});

test('transiciones: mapa cubre el flujo simplificado', () => {
  assert.ok(findTransition('borrador', 'SUBMIT_REVISION'));
  assert.ok(findTransition('en_revision', 'APPROVE'));
  assert.ok(findTransition('en_revision', 'RETURN'));
  assert.ok(findTransition('aprobada', 'PUBLISH'));
  assert.equal(findTransition('borrador', 'PUBLISH'), null);
});

test('validateTransition: transición inexistente → 409', () => {
  const r = validateTransition({
    estado: 'borrador', accion: 'APPROVE',
    actorRoles: ['revisor'], actorUsername: 'revisor',
    autorUsername: 'autor_productor', motivo: 'ok',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
});

test('validateTransition: feliz camino autor→revisor', () => {
  const r = validateTransition({
    estado: 'borrador', accion: 'SUBMIT_REVISION',
    actorRoles: ['autor_productor'], actorUsername: 'autor_productor',
    autorUsername: 'autor_productor', motivo: 'listo',
    lockVersion: 3, persistedLockVersion: 3, publicEnabled: false,
  });
  assert.equal(r.ok, true);
  assert.equal(r.nextEstado, 'en_revision');
});

test('validateTransition: sin capability → 403', () => {
  const r = validateTransition({
    estado: 'en_revision', accion: 'APPROVE',
    actorRoles: ['autor_productor'], actorUsername: 'autor_productor',
    autorUsername: 'otro', motivo: 'x',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
});

test('anti-autoaprobación: mismo username autor y revisor → 403, sin excepción', () => {
  const r = assertNotSelfApproval('superadmin', 'superadmin');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'autoaprobacion_prohibida');
  // Aprobar siendo el autor (mismo username) se rechaza aunque tenga capability
  const rt = validateTransition({
    estado: 'en_revision', accion: 'APPROVE',
    actorRoles: ['superadmin'], actorUsername: 'superadmin',
    autorUsername: 'superadmin', motivo: 'auto',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(rt.ok, false);
  assert.equal(rt.status, 403);
});

test('concurrencia: lock_version distinto → 409', () => {
  assert.equal(checkConcurrency(2, 3).ok, false);
  assert.equal(checkConcurrency(2, 3).code, 'conflicto_concurrencia');
  assert.equal(checkConcurrency(3, 3).ok, true);
});

test('publicación exige flag activo', () => {
  const input = {
    estado: 'aprobada', accion: 'PUBLISH',
    actorRoles: ['revisor'], actorUsername: 'revisor',
    autorUsername: 'autor_productor', motivo: 'salida',
    lockVersion: 0, persistedLockVersion: 0,
  };
  const off = validateTransition({ ...input, publicEnabled: false });
  assert.equal(off.ok, false);
  assert.equal(off.code, 'publicacion_deshabilitada');
  const on = validateTransition({ ...input, publicEnabled: true });
  assert.equal(on.ok, true);
  assert.equal(on.nextEstado, 'publicada');
});

test('assertArticleCapability: deniega por defecto y permite con rol correcto', async () => {
  // Import dinámico porque el helper es .ts; se ejercita vía el build/registro del repo.
  // Aquí validamos la lógica subyacente que el helper delega:
  const { hasArticleCapability, ARTICLE_CAPABILITIES } = await import('../src/lib/kh13-editorial-core.mjs');
  const { normalizeEditorialRoles } = await import('../src/lib/kh-governance-core.mjs');

  const sessionAutor = { role: 'operador', editorialRoles: ['autor_productor'] };
  const sessionRevisor = { role: 'revisor', editorialRoles: ['revisor'] };

  const rolesAutor = normalizeEditorialRoles(sessionAutor);
  const rolesRevisor = normalizeEditorialRoles(sessionRevisor);

  assert.equal(hasArticleCapability(rolesAutor, ARTICLE_CAPABILITIES.CREATE_DRAFT), true);
  assert.equal(hasArticleCapability(rolesAutor, ARTICLE_CAPABILITIES.APPROVE), false);
  assert.equal(hasArticleCapability(rolesRevisor, ARTICLE_CAPABILITIES.APPROVE), true);
});
