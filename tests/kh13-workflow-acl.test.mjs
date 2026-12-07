import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTICLE_CAPABILITIES,
  ARTICLE_ROLE_CAPABILITIES,
  hasArticleCapability,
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
