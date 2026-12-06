import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  assertExpedienteNotIndexableInRag,
  buildExpedienteAuditEntry,
  evaluateSessionClosure,
  projectExpedienteForActor,
  validateExpedientePayload,
} from '../src/lib/kh11-expediente-core.mjs';
import { buildKnowledgeChunksForResource } from '../src/lib/kh-rag-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const SAMPLE_EXPEDIENTE = {
  documentId: 'exp-1',
  codigo: 'EXP-2026-0001',
  reserva_ref: 'RES-ACP-001',
  operacion_id: 'op-booking-1',
  beneficiario_subject_key: 'user:ana',
  especialista_asignado_subject_key: 'esp:camila',
  asignacion_activa: true,
  estado_prestacion: 'en_curso',
  asistencia_confirmada: true,
  consumo_unidad_confirmado: true,
  competencia_emitida: false,
  objetivo_intervencion: 'Diagnóstico de diseño de apiario',
  contexto_beneficiario: 'Productora inicial en Ibagué',
  alcance_intervencion: '1 sesión síncrona de diagnóstico + plan de hitos',
  recursos_previos_json: [{ slug: 'guia-apiarios', titulo: 'Guía base' }],
  evidencias_autorizadas_json: [{ evidenciaId: 'ev-1', autorizada: true }],
  acuerdos_compartidos_json: ['Completar croquis de sombra'],
  proximos_pasos_json: ['Subir evidencia al hito 2'],
  resultados_seguimiento_json: [],
  notas_administrativas: 'Contacto logístico con coordinador',
  notas_compartidas: 'Buen avance en ubicación de colmenas',
  notas_restringidas: 'Nota clínica privada: ansiedad por riesgo de enjambrazón',
  indexable_rag: false,
  grabacion_habilitada: false,
  politica_retencion_dias: 365,
  archivos_protegidos_json: [{ nombre: 'croquis.pdf', storageKey: 'private/exp-1/croquis.pdf' }],
  auditoria_accesos_json: [{ fecha: '2026-12-06T00:00:00.000Z', actor: 'esp:camila', accion: 'read' }],
};

test('projectExpedienteForActor aplica ACL estricto por asignación, beneficiario y auditoría superadmin', () => {
  // Especialista asignado accede a los 3 canales de notas
  const espView = projectExpedienteForActor({
    expediente: SAMPLE_EXPEDIENTE,
    actor: { role: 'operador', editorialRoles: ['facilitador_mediador'], subjectKey: 'esp:camila' },
  });
  assert.equal(espView.allowed, true);
  assert.equal(espView.scope, 'especialista_asignado');
  assert.equal(espView.data?.notas_administrativas, SAMPLE_EXPEDIENTE.notas_administrativas);
  assert.equal(espView.data?.notas_compartidas, SAMPLE_EXPEDIENTE.notas_compartidas);
  assert.equal(espView.data?.notas_restringidas, SAMPLE_EXPEDIENTE.notas_restringidas);
  assert.equal('auditoria_accesos_json' in (espView.data || {}), false);

  // Especialista no asignado o colega de la misma marca rechazado (403)
  const otherEsp = projectExpedienteForActor({
    expediente: SAMPLE_EXPEDIENTE,
    actor: { role: 'operador', editorialRoles: ['director_marca'], marcas: ['iwage_hub'], subjectKey: 'esp:diego' },
  });
  assert.equal(otherEsp.allowed, false);
  assert.equal(otherEsp.status, 403);
  assert.equal(otherEsp.code, 'expediente_assignment_required');

  // Beneficiario solo ve notas compartidas y acuerdos; administrativas, restringidas y auditoría se omiten
  const benView = projectExpedienteForActor({
    expediente: SAMPLE_EXPEDIENTE,
    actor: { role: 'portal', subjectKey: 'user:ana' },
  });
  assert.equal(benView.allowed, true);
  assert.equal(benView.scope, 'beneficiario');
  assert.equal(benView.includePrivateNotes, false);
  assert.equal(benView.data?.notas_compartidas, SAMPLE_EXPEDIENTE.notas_compartidas);
  assert.equal('notas_administrativas' in (benView.data || {}), false);
  assert.equal('notas_restringidas' in (benView.data || {}), false);
  assert.equal('auditoria_accesos_json' in (benView.data || {}), false);

  // Superadmin sin auditReason rechazado
  const superNoReason = projectExpedienteForActor({
    expediente: SAMPLE_EXPEDIENTE,
    actor: { role: 'superadmin', editorialRoles: ['superadmin'] },
  });
  assert.equal(superNoReason.allowed, false);
  assert.equal(superNoReason.status, 403);
  assert.equal(superNoReason.code, 'audit_reason_required');

  // Superadmin con auditReason accede con scope superadmin_audit
  const superWithReason = projectExpedienteForActor({
    expediente: SAMPLE_EXPEDIENTE,
    actor: { role: 'superadmin', editorialRoles: ['superadmin'], auditReason: 'Auditoría ticket #88' },
  });
  assert.equal(superWithReason.allowed, true);
  assert.equal(superWithReason.scope, 'superadmin_audit');
  assert.ok(Array.isArray(superWithReason.data?.auditoria_accesos_json));
});

test('validateExpedientePayload exige reserva_ref, bloquea RAG, grabación sin consentimiento, evidencias no autorizadas y rutas /uploads/', () => {
  const valid = validateExpedientePayload({
    reserva_ref: 'RES-ACP-009',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Revisión de plano',
    alcance_intervencion: 'Sesión 60 min',
    evidencias_autorizadas_json: [{ evidenciaId: 'ev-10', autorizada: true }],
    archivos_protegidos_json: [{ nombre: 'guia.pdf', storageKey: 'priv/exp-9/guia.pdf' }],
  });
  assert.equal(valid.ok, true);
  assert.equal(valid.data?.indexable_rag, false);
  assert.equal(valid.data?.grabacion_habilitada, false);

  // Falta reserva_ref
  const missingRes = validateExpedientePayload({
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Obj',
    alcance_intervencion: 'Alc',
  });
  assert.equal(missingRes.ok, false);
  assert.equal(missingRes.code, 'missing_reserva_ref');

  // Prohibido indexable_rag: true
  const ragAttempt = validateExpedientePayload({
    reserva_ref: 'RES-1',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Obj',
    alcance_intervencion: 'Alc',
    indexable_rag: true,
  });
  assert.equal(ragAttempt.ok, false);
  assert.equal(ragAttempt.code, 'private_expediente_rag_forbidden');

  // Grabación sin consentimiento explícito rechazada
  const recNoConsent = validateExpedientePayload({
    reserva_ref: 'RES-1',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Obj',
    alcance_intervencion: 'Alc',
    grabacion_habilitada: true,
  });
  assert.equal(recNoConsent.ok, false);
  assert.equal(recNoConsent.code, 'recording_consent_required');

  // Evidencia sin autorizada: true rechazada
  const badEvidence = validateExpedientePayload({
    reserva_ref: 'RES-1',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Obj',
    alcance_intervencion: 'Alc',
    evidencias_autorizadas_json: [{ evidenciaId: 'ev-priv', autorizada: false }],
  });
  assert.equal(badEvidence.ok, false);
  assert.equal(badEvidence.code, 'unauthorized_evidence_reference');

  // Archivo con ruta pública /uploads/ rechazado
  const badPath = validateExpedientePayload({
    reserva_ref: 'RES-1',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Obj',
    alcance_intervencion: 'Alc',
    archivos_protegidos_json: [{ url: '/uploads/privado.pdf' }],
  });
  assert.equal(badPath.ok, false);
  assert.equal(badPath.code, 'public_file_path_forbidden');
});

test('evaluateSessionClosure distingue asistencia/consumo de competencia y soporta proyecto/hito opcional', () => {
  // Cierre normal confirma asistencia y consumo manteniendo competencia_emitida = false
  const normal = evaluateSessionClosure({
    expediente: SAMPLE_EXPEDIENTE,
    closureInput: {
      asistenciaConfirmada: true,
      consumoUnidadConfirmado: true,
      acuerdosCompartidos: ['Validar flujo de mielación'],
      proximosPasos: ['Registro en bitácora semanal'],
      notasAdministrativas: 'Sesión completada en horario',
      notasCompartidas: 'Acordado plan de 14 días',
      notasRestringidas: 'Observación confidencial interna',
      proyectoUsuarioDocumentId: 'proy-1',
      hitoProyectoDocumentId: 'hito-2',
    },
  });
  assert.equal(normal.ok, true);
  assert.equal(normal.patch?.estado_prestacion, 'cerrada');
  assert.equal(normal.patch?.asistencia_confirmada, true);
  assert.equal(normal.patch?.consumo_unidad_confirmado, true);
  assert.equal(normal.patch?.competencia_emitida, false);
  assert.equal(normal.patch?.proyecto_usuario, 'proy-1');
  assert.equal(normal.patch?.hito_proyecto, 'hito-2');

  // Intento de emitir competencia por pura asistencia rechazado
  const byAttendance = evaluateSessionClosure({
    expediente: SAMPLE_EXPEDIENTE,
    closureInput: {
      asistenciaConfirmada: true,
      consumoUnidadConfirmado: true,
      emitirCompetencia: true,
      acuerdosCompartidos: ['Asistió puntual'],
    },
  });
  assert.equal(byAttendance.ok, false);
  assert.equal(byAttendance.code, 'competency_cannot_be_emitted_by_attendance');

  // Con evidencia verificada con rúbrica aprobada sí habilita competencia_emitida: true
  const verified = evaluateSessionClosure({
    expediente: SAMPLE_EXPEDIENTE,
    closureInput: {
      asistenciaConfirmada: true,
      consumoUnidadConfirmado: true,
      emitirCompetencia: true,
      evidenciaCompetenciaVerificada: { evidenciaId: 'ev-99', aprobada: true },
      acuerdosCompartidos: ['Rúbrica LTEM aprobada'],
    },
  });
  assert.equal(verified.ok, true);
  assert.equal(verified.patch?.competencia_emitida, true);
});

test('barrera anti-indexación RAG bloquea cualquier expediente privado', () => {
  assert.deepEqual(assertExpedienteNotIndexableInRag(SAMPLE_EXPEDIENTE), {
    indexable: false,
    reason: 'private_expediente_rag_forbidden',
  });

  assert.deepEqual(
    buildKnowledgeChunksForResource({
      slug: 'exp-privado-1',
      titulo: 'Expediente confidencial',
      resumen: 'Contenido que nunca debe ir a Qdrant',
      reserva_ref: 'RES-1',
    }),
    [],
  );

  assert.deepEqual(
    buildKnowledgeChunksForResource({
      slug: 'exp-privado-2',
      titulo: 'Expediente 2',
      indexable_rag: false,
      resumen: 'Tampoco indexable',
    }),
    [],
  );

  const entry = buildExpedienteAuditEntry({
    actor: { username: 'kh11-operador' },
    action: 'read',
    scope: 'superadmin_audit',
    reason: 'Auditoría #1',
  });
  assert.equal(entry.actor, 'kh11-operador');
  assert.equal(entry.motivo, 'Auditoría #1');
});

test('esquema Strapi, API /api/operacion/recursos/expedientes y página Studio cumplen contratos KH-11.8', () => {
  const schema = JSON.parse(
    read('strapi/src/api/expediente-acompanamiento/content-types/expediente-acompanamiento/schema.json'),
  );
  assert.equal(schema.attributes.reserva_ref.unique, true);
  assert.equal(schema.attributes.indexable_rag.default, false);
  assert.equal(schema.attributes.grabacion_habilitada.default, false);
  assert.equal(schema.attributes.competencia_emitida.default, false);
  assert.ok(schema.attributes.notas_administrativas);
  assert.ok(schema.attributes.notas_compartidas);
  assert.ok(schema.attributes.notas_restringidas);

  const apiCode = read('src/pages/api/operacion/recursos/expedientes.ts');
  assert.match(apiCode, /audit_reason_required/);
  assert.match(apiCode, /projectExpedienteForActor/);
  assert.match(apiCode, /evaluateSessionClosure/);

  const pageCode = read('src/pages/operacion/acompanamientos.astro');
  assert.match(pageCode, /getAdminSession/);
  assert.match(pageCode, /audit_reason_required|auditReason/);
  assert.match(pageCode, /\/api\/operacion\/recursos\/expedientes/);
});
