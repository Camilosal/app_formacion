import assert from 'node:assert/strict';
import { test } from 'node:test';
import { canAccessEvidencia, resolveSubjectKey } from '../src/lib/evidencias-acl.mjs';

const entregaGranja = {
  documentId: 'ent_1',
  matricula: {
    documentId: 'mat_1',
    estudiante: { documentId: 'est_titular', subject_key: 'sub_titular_1', email: 'titular@iwage.co' },
    programa: {
      slug: 'manejo-sanitario-postura',
      marca: { slug: 'granja-iwage' },
    },
  },
};

test('resolveSubjectKey prioriza subject_key y nunca usa email', () => {
  assert.equal(resolveSubjectKey({ subject_key: 'sub_123', documentId: 'est_1', email: 'a@b.com' }), 'sub_123');
  assert.equal(resolveSubjectKey({ documentId: 'doc_xyz', email: 'a@b.com' }), 'est_doc_xyz');
  assert.equal(resolveSubjectKey({ id: 42, email: 'a@b.com' }), 'est_id_42');
  assert.equal(resolveSubjectKey(null), 'est_anon');
});

test('canAccessEvidencia aplica 401 sin sesión, 200 titular, 403 otro estudiante y ACL granular de operador (AJ-10)', () => {
  const noSession = canAccessEvidencia({ entrega: entregaGranja });
  assert.equal(noSession.allowed, false);
  assert.equal(noSession.status, 401);

  const ownerOk = canAccessEvidencia({
    entrega: entregaGranja,
    portalSession: { estudianteDocumentId: 'est_titular' },
  });
  assert.equal(ownerOk.allowed, true);
  assert.equal(ownerOk.status, 200);
  assert.equal(ownerOk.actor, 'owner');

  const otherStudent = canAccessEvidencia({
    entrega: entregaGranja,
    portalSession: { estudianteDocumentId: 'est_intruso', subjectKey: 'sub_intruso' },
  });
  assert.equal(otherStudent.allowed, false);
  assert.equal(otherStudent.status, 403);

  const opWithoutPermission = canAccessEvidencia({
    entrega: entregaGranja,
    operatorSession: { username: 'op1', role: 'operador', marcas: ['granja-iwage'], canReviewEvidencias: false },
  });
  assert.equal(opWithoutPermission.allowed, false);
  assert.equal(opWithoutPermission.status, 403);

  const opWrongBrand = canAccessEvidencia({
    entrega: entregaGranja,
    operatorSession: { username: 'rev_ep', role: 'revisor', marcas: ['espacios-plus'], programas: [], canReviewEvidencias: true },
  });
  assert.equal(opWrongBrand.allowed, false);
  assert.equal(opWrongBrand.status, 403);

  const opRightBrand = canAccessEvidencia({
    entrega: entregaGranja,
    operatorSession: { username: 'rev_gr', role: 'revisor', marcas: ['granja-iwage'], programas: [], canReviewEvidencias: true },
  });
  assert.equal(opRightBrand.allowed, true);
  assert.equal(opRightBrand.status, 200);

  const opRightProgram = canAccessEvidencia({
    entrega: entregaGranja,
    operatorSession: {
      username: 'rev_prog',
      role: 'revisor',
      marcas: [],
      programas: ['manejo-sanitario-postura'],
      canReviewEvidencias: true,
    },
  });
  assert.equal(opRightProgram.allowed, true);
  assert.equal(opRightProgram.status, 200);

  const superAdmin = canAccessEvidencia({
    entrega: entregaGranja,
    operatorSession: { username: 'stg_admin', role: 'superadmin', marcas: [], programas: [], canReviewEvidencias: true },
  });
  assert.equal(superAdmin.allowed, true);
  assert.equal(superAdmin.status, 200);
});
