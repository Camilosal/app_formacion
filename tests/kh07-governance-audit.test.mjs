import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  EDITORIAL_ROLES,
  GOVERNANCE_CAPABILITIES,
  PEDAGOGICAL_GATE_CRITERIA,
  buildGovernanceAuditPayload,
  deriveBaseRoleFromEditorialRoles,
  evaluateEditorialTransition,
  evaluateFicha22Completeness,
  evaluateMaturityTransition,
  evaluatePedagogicalGate,
  hasOperatorCapability,
  listAllowedTransitionsForSession,
  normalizeEditorialRoles,
} from '../src/lib/kh-governance-core.mjs';

function makeAllCriteria(overrides = {}) {
  const res = {};
  for (const c of PEDAGOGICAL_GATE_CRITERIA) {
    res[c.key] = true;
  }
  return { ...res, ...overrides };
}

test('1. KH-07 define los 11 roles editoriales (incluyendo especialista_acompanamiento y revisor) con retrocompatibilidad y alcance estricto por marca', () => {
  assert.equal(EDITORIAL_ROLES.length, 11);
  assert.ok(EDITORIAL_ROLES.includes('especialista_acompanamiento'));
  assert.ok(EDITORIAL_ROLES.includes('revisor'));
  assert.deepEqual(normalizeEditorialRoles({ role: 'superadmin' }), ['superadmin']);
  assert.deepEqual(normalizeEditorialRoles({ role: 'revisor' }), ['revisor_tecnico', 'revisor_editorial']);
  assert.deepEqual(normalizeEditorialRoles({ role: 'operador' }), ['autor_productor', 'facilitador_mediador']);
  assert.equal(deriveBaseRoleFromEditorialRoles(['director_marca']), 'revisor');
  assert.equal(deriveBaseRoleFromEditorialRoles(['auditor_lectura']), 'operador');

  const recursoGranja = {
    slug: 'guia-compost-granja',
    marca: { slug: 'iwage_granja' },
    estado_editorial: 'borrador',
    madurez_tecnica: 'experimental',
  };

  const autorGranja = {
    username: 'autor_granja',
    role: 'operador',
    editorialRoles: ['autor_productor'],
    marcas: ['iwage_granja'],
    programas: [],
  };
  const autorEspacios = { ...autorGranja, username: 'autor_esp', marcas: ['espacios_plus'] };
  const auditorGranja = {
    username: 'auditor_granja',
    role: 'operador',
    editorialRoles: ['auditor_lectura'],
    marcas: ['iwage_granja'],
    programas: [],
  };
  const facilitadorGranja = {
    username: 'fac_granja',
    role: 'operador',
    editorialRoles: ['facilitador_mediador'],
    marcas: ['iwage_granja'],
    programas: [],
  };

  assert.equal(hasOperatorCapability(autorGranja, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT, recursoGranja), true);
  assert.equal(hasOperatorCapability(autorGranja, GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH, recursoGranja), false);
  assert.equal(hasOperatorCapability(autorEspacios, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT, recursoGranja), false);
  assert.equal(hasOperatorCapability(auditorGranja, GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE, recursoGranja), true);
  assert.equal(hasOperatorCapability(auditorGranja, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT, recursoGranja), false);
  assert.equal(hasOperatorCapability(facilitadorGranja, GOVERNANCE_CAPABILITIES.OPERATE_EDITIONS, recursoGranja), true);
  assert.equal(hasOperatorCapability(facilitadorGranja, GOVERNANCE_CAPABILITIES.MANAGE_OFFERS, recursoGranja), false);
});

test('2. Máquina de estados borrador -> revision_tecnica -> revision_editorial -> publicado bloquea atajos y roles indebidos', () => {
  const recDraft = {
    documentId: 'rec_1',
    slug: 'protocolo-abono',
    titulo: 'Protocolo de abono fermentado',
    marca: { slug: 'iwage_granja' },
    estado_editorial: 'borrador',
    madurez_tecnica: 'experimental',
  };

  const autor = { username: 'autor1', role: 'operador', editorialRoles: ['autor_productor'], marcas: ['iwage_granja'], programas: [] };
  const revTec = { username: 'rev_tec1', role: 'revisor', editorialRoles: ['revisor_tecnico'], marcas: ['iwage_granja'], programas: [] };
  const revEd = { username: 'rev_ed1', role: 'revisor', editorialRoles: ['revisor_editorial'], marcas: ['iwage_granja'], programas: [] };

  // Atajo borrador -> publicado prohibido incluso para revisor editorial
  const skipPublish = evaluateEditorialTransition({
    recurso: recDraft,
    toState: 'publicado',
    operatorSession: revEd,
    criteriosPedagogicos: makeAllCriteria(),
  });
  assert.equal(skipPublish.ok, false);
  assert.equal(skipPublish.status, 409);
  assert.equal(skipPublish.code, 'invalid_editorial_transition');

  // Autor envía a revisión técnica
  const toTech = evaluateEditorialTransition({
    recurso: recDraft,
    toState: 'revision_tecnica',
    operatorSession: autor,
    observaciones: 'Versión inicial lista para revisión técnica',
  });
  assert.equal(toTech.ok, true);
  assert.equal(toTech.strapiStatus, 'draft');

  // Revisor técnico intenta devolver sin observaciones -> 400
  const recTech = { ...recDraft, estado_editorial: 'revision_tecnica', gobernanza_json: { ultimaRevisionSolicitadaPor: 'autor1' } };
  const returnWithoutReason = evaluateEditorialTransition({
    recurso: recTech,
    toState: 'borrador',
    operatorSession: revTec,
    observaciones: '',
  });
  assert.equal(returnWithoutReason.ok, false);
  assert.equal(returnWithoutReason.status, 400);

  // Autor no puede auto-aprobar revision_tecnica -> revision_editorial
  const selfApprove = evaluateEditorialTransition({
    recurso: recTech,
    toState: 'revision_editorial',
    operatorSession: autor,
    criteriosTecnicos: 'Ok',
  });
  assert.equal(selfApprove.ok, false);
  assert.equal(selfApprove.status, 403);

  // Revisor técnico sí aprueba revision_tecnica -> revision_editorial con criterios
  const toEd = evaluateEditorialTransition({
    recurso: recTech,
    toState: 'revision_editorial',
    operatorSession: revTec,
    criteriosTecnicos: 'Verificado protocolo y dosis',
  });
  assert.equal(toEd.ok, true);
  assert.equal(toEd.transition.action, 'aprobacion_tecnica');

  // Revisor técnico NO puede publicar desde revision_editorial -> 403
  const recEd = { ...recDraft, estado_editorial: 'revision_editorial' };
  const techTriesPublish = evaluateEditorialTransition({
    recurso: recEd,
    toState: 'publicado',
    operatorSession: revTec,
    criteriosPedagogicos: makeAllCriteria(),
  });
  assert.equal(techTriesPublish.ok, false);
  assert.equal(techTriesPublish.status, 403);
});

test('3. Compuerta Pedagógica KH-PED-016 bloquea publicación sin 8 criterios o con neuromitos VAK', () => {
  const recursoLim = {
    documentId: 'rec_2',
    slug: 'guia-biofiltro',
    titulo: 'Guía de biofiltro de aguas grises',
    resumen: 'Construye e instala biofiltro en finca en 4 pasos claros.',
    marca: { slug: 'iwage_granja' },
    estado_editorial: 'revision_editorial',
    madurez_tecnica: 'preliminar',
  };
  const revEd = { username: 'rev_ed', role: 'revisor', editorialRoles: ['revisor_editorial'], marcas: ['iwage_granja'], programas: [] };

  // Incompleta (7/8) -> 409
  const incomplete = evaluateEditorialTransition({
    recurso: recursoLim,
    toState: 'publicado',
    operatorSession: revEd,
    criteriosPedagogicos: makeAllCriteria({ seguridad_tecnica: false }),
  });
  assert.equal(incomplete.ok, false);
  assert.equal(incomplete.status, 409);
  assert.equal(incomplete.code, 'pedagogical_gate_failed');
  assert.deepEqual(incomplete.gate.missingCriteria, ['seguridad_tecnica']);

  // Texto con neuromito VAK aunque los checkboxes estén marcados -> 409
  const withVak = evaluatePedagogicalGate({
    recurso: { ...recursoLim, descripcion: 'Adaptado al estilo de aprendizaje visual/kinestésico VARK.' },
    overrideCriteria: makeAllCriteria(),
  });
  assert.equal(withVak.ok, false);
  assert.ok(withVak.missingCriteria.includes('cero_neuromitos'));
  assert.ok(withVak.vakHits.length >= 1);

  // Completa (8/8 y limpia) -> OK y publica en Strapi
  const publishedOk = evaluateEditorialTransition({
    recurso: recursoLim,
    toState: 'publicado',
    operatorSession: revEd,
    criteriosPedagogicos: makeAllCriteria(),
    observaciones: 'Aprobada compuerta pedagógica KH-PED-016 (8/8).',
  });
  assert.equal(publishedOk.ok, true);
  assert.equal(publishedOk.strapiStatus, 'published');
  assert.equal(publishedOk.gate.passedCount, 8);
});

test('4. Madurez técnica independiente, Ficha 22 campos y construcción de evento de auditoría', () => {
  const recPublicadoExperimental = {
    documentId: 'rec_exp',
    slug: 'sistema-captacion-neblina',
    titulo: 'Prototipo atrapanieblas de ladera',
    marca: { slug: 'iwage_naturaleza' },
    estado_editorial: 'publicado',
    madurez_tecnica: 'experimental',
    estado_produccion: 'publicado',
    licencia_tipo: 'abierta_cc_by_nc_sa',
    gobernanza_json: {
      autorResponsable: 'Equipo Naturaleza',
      fichaProduccion22: {
        fuente_original: 'Bitácora Bosque de Niebla #14',
        criterios_revision_tecnica: 'Medición pluviométrica 30 días',
      },
    },
  };

  const autor = { username: 'autor_nat', role: 'operador', editorialRoles: ['autor_productor'], marcas: ['iwage_naturaleza'], programas: [] };
  const revTec = { username: 'rev_nat', role: 'revisor', editorialRoles: ['revisor_tecnico'], marcas: ['iwage_naturaleza'], programas: [] };

  // Autor no puede certificar cambio de madurez
  const forbiddenMat = evaluateMaturityTransition({
    recurso: recPublicadoExperimental,
    toMaturity: 'validado',
    operatorSession: autor,
    observaciones: 'Pruebas realizadas',
  });
  assert.equal(forbiddenMat.ok, false);
  assert.equal(forbiddenMat.status, 403);

  // Revisor técnico cambia madurez sin alterar estado_editorial ni disponibilidad
  const okMat = evaluateMaturityTransition({
    recurso: recPublicadoExperimental,
    toMaturity: 'validado',
    operatorSession: revTec,
    observaciones: 'Validado tras 90 días de ensayo en campo.',
  });
  assert.equal(okMat.ok, true);
  assert.equal(okMat.fromMaturity, 'experimental');
  assert.equal(okMat.toMaturity, 'validado');
  assert.equal(okMat.editorialStateUnchanged, 'publicado');

  const f22 = evaluateFicha22Completeness({ recurso: recPublicadoExperimental, gobernanza: recPublicadoExperimental.gobernanza_json });
  assert.equal(f22.total, 22);
  assert.ok(f22.filled >= 7);

  const allowedForAutor = listAllowedTransitionsForSession({
    estadoActual: 'publicado',
    operatorSession: autor,
    recurso: recPublicadoExperimental,
  });
  assert.deepEqual(allowedForAutor.map((t) => t.to), ['en_actualizacion']);

  const audit = buildGovernanceAuditPayload({
    recurso: recPublicadoExperimental,
    operatorSession: revTec,
    accion: 'cambio_madurez',
    estadoEditorialAnterior: 'publicado',
    estadoEditorialNuevo: 'publicado',
    madurezAnterior: 'experimental',
    madurezNueva: 'validado',
    observaciones: 'Validación técnica en campo',
  });
  assert.equal(audit.event_key.startsWith('gov:sistema-captacion-neblina:cambio_madurez:'), true);
  assert.equal(audit.marca_slug, 'iwage_naturaleza');
  assert.equal(audit.editorial_role, 'revisor_tecnico');
});

test('6. Rol especialista_acompanamiento queda aislado exclusivamente a operar sus propios acompañamientos', () => {
  const especialista = {
    username: 'esp_biocorral',
    role: 'operador',
    editorialRoles: ['especialista_acompanamiento'],
    marcas: ['bio-corral'],
    programas: [],
    source: 'portal_especialista',
  };
  const rec = {
    slug: 'acompanamiento-aves',
    marca: { slug: 'bio-corral' },
    estado_editorial: 'publicado',
  };

  assert.equal(EDITORIAL_ROLES.includes('especialista_acompanamiento'), true);
  assert.equal(deriveBaseRoleFromEditorialRoles(['especialista_acompanamiento']), 'operador');
  assert.equal(hasOperatorCapability(especialista, GOVERNANCE_CAPABILITIES.OPERATE_OWN_ACOMPANAMIENTOS, rec), true);
  assert.equal(hasOperatorCapability(especialista, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT, rec), false);
  assert.equal(hasOperatorCapability(especialista, GOVERNANCE_CAPABILITIES.APPROVE_TECHNICAL_REVIEW, rec), false);
  assert.equal(hasOperatorCapability(especialista, GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH, rec), false);
  assert.equal(hasOperatorCapability(especialista, GOVERNANCE_CAPABILITIES.MANAGE_COMMERCIAL_PRICING, rec), false);
  assert.equal(hasOperatorCapability(especialista, GOVERNANCE_CAPABILITIES.VIEW_STUDIO_OVERVIEW, rec), false);
});
