import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  GOVERNANCE_CAPABILITIES,
  hasOperatorCapability,
} from '../src/lib/kh-governance-core.mjs';
import {
  applyHabilitacionSuspension,
  canAccessAcompanamientoExpediente,
  checkProviderIntervalConflict,
  evaluateHabilitacionEligibility,
  isValidIanaTimeZone,
  resolveSpecialistIdentity,
  validateHabilitacionPayload,
  validateProviderCapacityContract,
} from '../src/lib/kh11-specialists-core.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));
const readJson = (rel) => JSON.parse(readFileSync(join(appRoot, rel), 'utf8'));

test('KH-11.3 esquemas Strapi de perfil-productor y habilitacion-especialista', () => {
  const perfil = readJson('strapi/src/api/perfil-productor/content-types/perfil-productor/schema.json');
  assert.equal(perfil.attributes.prestador_operativo_id?.type, 'string');
  assert.equal(perfil.attributes.subject_key?.type, 'string');
  assert.equal(perfil.attributes.reservas_aliado_id?.type, 'string');

  const hab = readJson('strapi/src/api/habilitacion-especialista/content-types/habilitacion-especialista/schema.json');
  assert.equal(hab.collectionName, 'habilitaciones_especialistas');
  assert.equal(hab.options.draftAndPublish, false);
  assert.equal(hab.attributes.codigo.unique, true);
  assert.equal(hab.attributes.especialista_subject_key.required, true);
  assert.equal(hab.attributes.prestador_operativo_id.required, true);
  assert.deepEqual(hab.attributes.estado.enum, ['borrador', 'activa', 'suspendida', 'vencida', 'revocada']);
  assert.equal(hab.attributes.recurso.target, 'api::recurso-conocimiento.recurso-conocimiento');
});

test('KH-11.3.01 reconcilia productor, aliado organización con varios especialistas y prestador operativo sin email', () => {
  const emailRejected = resolveSpecialistIdentity({
    subjectKey: 'especialista@example.test',
    prestadorOperativoId: 'prest_1',
  });
  assert.equal(emailRejected.ok, false);
  assert.equal(emailRejected.code, 'email_not_allowed_as_subject');

  // Mismo aliado organización (aliado_org_1) operando con dos especialistas distintos en múltiples marcas
  const espA = resolveSpecialistIdentity({
    subjectKey: 'sub_esp_ana',
    prestadorOperativoId: 'prest_ana_01',
    aliadoReservasId: 'aliado_org_1',
    perfilProductor: { documentId: 'prod_ana' },
    marcas: ['iwage_granja', 'iwage_meliponas'],
  });
  const espB = resolveSpecialistIdentity({
    subjectKey: 'sub_esp_luis',
    prestadorOperativoId: 'prest_luis_02',
    aliadoReservasId: 'aliado_org_1',
    perfilProductor: { documentId: 'prod_luis' },
    marcas: ['iwage_cafe'],
  });

  assert.equal(espA.ok, true);
  assert.equal(espB.ok, true);
  assert.equal(espA.identity.aliadoReservasId, 'aliado_org_1');
  assert.equal(espB.identity.aliadoReservasId, 'aliado_org_1');
  assert.notEqual(espA.identity.prestadorOperativoId, espB.identity.prestadorOperativoId);
  assert.deepEqual(espA.identity.marcas, ['iwage_granja', 'iwage_meliponas']);
});

test('KH-11.3.02 habilitación por servicio, vigencia y suspensión bloquea nuevas asignaciones preservando historia', () => {
  const payload = validateHabilitacionPayload({
    codigo: 'HAB-2026-01',
    especialista_subject_key: 'sub_esp_ana',
    prestador_operativo_id: 'prest_ana_01',
    estado: 'activa',
    subtipos_habilitados_json: ['asesoria_tecnica', 'mentoria'],
    modalidades_habilitadas_json: ['sincronico', 'presencial'],
    vigencia_desde: '2026-01-01T00:00:00Z',
    vigencia_hasta: '2027-01-01T00:00:00Z',
    zona_horaria: 'America/Bogota',
    capacidad_json: {
      buffer_antes_min: 15,
      buffer_despues_min: 15,
      capacidad_simultanea: 1,
      bloques_disponibilidad: [{ dia_semana: 2, hora_inicio: '08:00', hora_fin: '12:00' }],
      sustitutos_autorizados: ['prest_luis_02'],
    },
  });
  assert.equal(payload.ok, true);

  const habActiva = { ...payload.data, recurso_id: 'rec_acomp_1' };
  const okElig = evaluateHabilitacionEligibility(habActiva, {
    recursoId: 'rec_acomp_1',
    subtipo: 'asesoria_tecnica',
    modalidad: 'sincronico',
    now: '2026-06-01T12:00:00Z',
  });
  assert.equal(okElig.eligible, true);

  // Subtipo no autorizado y vencimiento
  const badSubtipo = evaluateHabilitacionEligibility(habActiva, {
    recursoId: 'rec_acomp_1',
    subtipo: 'clinica_casos',
    modalidad: 'sincronico',
    now: '2026-06-01T12:00:00Z',
  });
  assert.equal(badSubtipo.eligible, false);
  assert.ok(badSubtipo.blockers.includes('habilitacion_subtipo_no_autorizado'));

  const expired = evaluateHabilitacionEligibility(habActiva, {
    recursoId: 'rec_acomp_1',
    subtipo: 'asesoria_tecnica',
    modalidad: 'sincronico',
    now: '2027-02-01T00:00:00Z',
  });
  assert.equal(expired.eligible, false);
  assert.ok(expired.blockers.includes('habilitacion_vencida'));

  // Suspensión exige motivo y bloquea nuevas asignaciones sin borrar historia
  const noReason = applyHabilitacionSuspension(habActiva, { motivo: '', actor: 'curador_1' });
  assert.equal(noReason.ok, false);

  const susp = applyHabilitacionSuspension(habActiva, {
    motivo: 'Recertificación técnica pendiente',
    actor: 'curador_1',
    now: '2026-07-01T10:00:00Z',
  });
  assert.equal(susp.ok, true);
  assert.equal(susp.data.estado, 'suspendida');
  assert.equal(susp.data.criterios_curaduria_json.suspension.estado_anterior, 'activa');

  const habSuspendida = { ...habActiva, ...susp.data };
  const suspElig = evaluateHabilitacionEligibility(habSuspendida, {
    recursoId: 'rec_acomp_1',
    subtipo: 'asesoria_tecnica',
    modalidad: 'sincronico',
    now: '2026-07-02T10:00:00Z',
  });
  assert.equal(suspElig.eligible, false);
  assert.ok(suspElig.blockers.includes('habilitacion_suspendida'));
});

test('KH-11.3.03 autorización granular de expedientes por asignación (niega acceso por mera marca)', () => {
  const expediente = {
    expedienteId: 'exp_1',
    marcaSlug: 'iwage_granja',
    beneficiarioSubjectKey: 'sub_ben_1',
    especialistaAsignadoSubjectKey: 'sub_esp_ana',
    asignacionActiva: true,
  };

  // Beneficiario titular accede sin notas privadas
  const ben = canAccessAcompanamientoExpediente({
    actor: { subjectKey: 'sub_ben_1' },
    expediente,
  });
  assert.equal(ben.allowed, true);
  assert.equal(ben.scope, 'beneficiario');
  assert.equal(ben.includePrivateNotes, false);

  // Especialista asignado accede con notas privadas
  const esp = canAccessAcompanamientoExpediente({
    actor: { subjectKey: 'sub_esp_ana' },
    expediente,
  });
  assert.equal(esp.allowed, true);
  assert.equal(esp.scope, 'especialista_asignado');
  assert.equal(esp.includePrivateNotes, true);

  // Otro especialista o director de la misma marca SIN asignación -> 403
  const sameBrandOther = canAccessAcompanamientoExpediente({
    actor: { subjectKey: 'sub_director_granja', role: 'revisor', editorialRoles: ['director_marca'], marcas: ['iwage_granja'] },
    expediente,
  });
  assert.equal(sameBrandOther.allowed, false);
  assert.equal(sameBrandOther.status, 403);
  assert.equal(sameBrandOther.code, 'expediente_assignment_required');

  // Superadmin sin motivo de auditoría -> 403; con motivo -> 200
  const saNoReason = canAccessAcompanamientoExpediente({
    actor: { subjectKey: 'sub_admin', role: 'superadmin', editorialRoles: ['superadmin'] },
    expediente,
  });
  assert.equal(saNoReason.allowed, false);
  assert.equal(saNoReason.code, 'audit_reason_required');

  const saWithReason = canAccessAcompanamientoExpediente({
    actor: { subjectKey: 'sub_admin', role: 'superadmin', editorialRoles: ['superadmin'], auditReason: 'Ticket soporte #401' },
    expediente,
  });
  assert.equal(saWithReason.allowed, true);
  assert.equal(saWithReason.scope, 'superadmin_audit');

  // Capacidad de gobernanza para gestionar habilitaciones
  assert.equal(
    hasOperatorCapability(
      { username: 'rev1', role: 'revisor', editorialRoles: ['revisor_tecnico'], marcas: ['iwage_granja'] },
      GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
      { marca: { slug: 'iwage_granja' } },
    ),
    true,
  );
  assert.equal(
    hasOperatorCapability(
      { username: 'aud1', role: 'operador', editorialRoles: ['auditor_lectura'], marcas: ['iwage_granja'] },
      GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
      { marca: { slug: 'iwage_granja' } },
    ),
    false,
  );
});

test('KH-11.3.04 contrato de capacidad, zona horaria IANA, buffers y conflicto transversal', () => {
  assert.equal(isValidIanaTimeZone('America/Bogota'), true);
  assert.equal(isValidIanaTimeZone('Mars/Olympus'), false);

  const badCap = validateProviderCapacityContract({
    zona_horaria: 'No/Existe',
    titular_prestador_id: 'prest_1',
    sustitutos_autorizados: ['prest_1'],
  });
  assert.equal(badCap.ok, false);

  const conflict = checkProviderIntervalConflict({
    prestadorOperativoId: 'prest_ana_01',
    inicioIso: '2026-12-10T15:00:00Z',
    finIso: '2026-12-10T16:00:00Z',
    bufferAntesMin: 15,
    existingIntervals: [
      {
        prestador_operativo_id: 'prest_ana_01',
        marca: 'iwage_cafe',
        sku_id: 'sku_cafe_asesoria',
        inicio_iso: '2026-12-10T14:00:00Z',
        fin_iso: '2026-12-10T14:50:00Z',
        buffer_despues_min: 10, // termina efectivamente a las 15:00, y nuevo empieza con buffer a 14:45 -> solapa
        estado: 'confirmada',
      },
    ],
  });
  assert.equal(conflict.conflict, true);
  assert.equal(conflict.overlappingCount, 1);
});
