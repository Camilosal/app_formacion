import test from 'node:test';
import assert from 'node:assert/strict';

import {
  computeOriginDedupKey,
  evaluateReleaseReadiness,
  evaluateVersionAccess,
} from '../src/lib/kh-domain-core.mjs';
import {
  canOperatorAccessRecurso,
  computeMatriculaStatusAfterGrantChange,
  evaluateAssetDownloadAccess,
  evaluateGrantTransition,
  isResourceAllowedForIwaGranjaSubscription,
  parseIwaGranjaIncludedSlugs,
  resolveIdentityCandidate,
  validateIncomingPaymentConsistency,
} from '../src/lib/kh-grant-core.mjs';
import {
  buildFormacionAccessGrantPayload,
  classifyOutboxDeliveryResponse,
  computeFormacionOutboxEventId,
  computeNextRetryIso,
  mapFormacionEventType,
  OUTBOX_MAX_AUTOMATIC_ATTEMPTS,
} from '../src/lib/kh-outbox-core.mjs';

test('1. Identidad: resuelve prioridad reservas_user_id -> reservas_cliente_id -> iwagranja_user_id -> email y bloquea conflictos sin fusionar', () => {
  const newUser = resolveIdentityCandidate({
    incoming: { email: 'nuevo@ejemplo.com', reservasUserId: '42', reservasClienteId: 'cli_42' },
  });
  assert.equal(newUser.action, 'create');
  assert.equal(newUser.linkFields.reservas_user_id, '42');

  const existingEmailStudent = {
    documentId: 'est_1',
    subject_key: 'SUB-AAA111',
    email: 'ana@ejemplo.com',
    reservas_user_id: null,
    reservas_cliente_id: null,
    iwagranja_user_id: null,
  };
  const linked = resolveIdentityCandidate({
    existingByEmail: existingEmailStudent,
    incoming: { email: 'ana@ejemplo.com', reservasUserId: '77', reservasClienteId: 'cli_77' },
  });
  assert.equal(linked.action, 'link_and_use');
  assert.deepEqual(linked.linkFields, { reservas_user_id: '77', reservas_cliente_id: 'cli_77' });

  // Conflicto: dos estudiantes distintos coinciden con identificadores de la misma petición -> jamás fusionar
  const conflictDiffStudents = resolveIdentityCandidate({
    existingByReservasUserId: { documentId: 'est_1', email: 'uno@ejemplo.com', reservas_user_id: '42' },
    existingByEmail: { documentId: 'est_2', email: 'otro@ejemplo.com', reservas_user_id: null },
    incoming: { email: 'otro@ejemplo.com', reservasUserId: '42' },
  });
  assert.equal(conflictDiffStudents.action, 'conflict');
  assert.equal(conflictDiffStudents.reason, 'multiple_students_match_identifiers');

  // Conflicto: mismo estudiante hallado por ID externo pero correo distinto
  const conflictEmailMismatch = resolveIdentityCandidate({
    existingByReservasUserId: { documentId: 'est_1', email: 'original@ejemplo.com', reservas_user_id: '42' },
    incoming: { email: 'suplantador@ejemplo.com', reservasUserId: '42' },
  });
  assert.equal(conflictEmailMismatch.action, 'conflict');
  assert.equal(conflictEmailMismatch.reason, 'email_mismatch_for_external_id');
});

test('2. Comercio y D-03: consistencia de monto/moneda y alcance configurable de suscripción IwaGranja', () => {
  const paidOffer = {
    codigo: 'OF-1',
    es_gratuita: false,
    precio_cop: 25000,
    moneda: 'COP',
    disponibilidad_comercial: 'disponible',
    version_scope: 'minor_updates',
  };
  assert.equal(validateIncomingPaymentConsistency({ oferta: paidOffer, amountInCents: 2500000, currency: 'COP' }).ok, true);
  const badAmount = validateIncomingPaymentConsistency({ oferta: paidOffer, amountInCents: 10000, currency: 'COP' });
  assert.equal(badAmount.ok, false);
  assert.equal(badAmount.reason, 'payment_amount_mismatch');
  assert.equal(
    validateIncomingPaymentConsistency({ oferta: paidOffer, amountInCents: 2500000, currency: 'USD' }).reason,
    'payment_currency_mismatch',
  );

  // preventa bloqueada
  const presaleReadiness = evaluateReleaseReadiness({
    recurso: { estado_editorial: 'publicado', licencia_tipo: 'abierta_cc_by', tipo_recurso: 'guia', modalidad_entrega: 'descargable' },
    versionVigente: { estado: 'publicada', es_vigente: true },
    activos: [{ activo: true, rol_entregable: 'obligatorio', storage_driver: 'private_fs', ruta_privada: 'recursos/g/1.0.0/f.pdf' }],
    oferta: { ...paidOffer, disponibilidad_comercial: 'preventa' },
  });
  assert.equal(presaleReadiness.eligible, false);
  assert.ok(presaleReadiness.blockers.includes('preventa_deshabilitada_v1'));

  // D-03: IwaGranja solo accede a Escuela de Operación y rutas explícitas configuradas
  const included = parseIwaGranjaIncludedSlugs('escuela-operacion-iwagranja, iwg-ruta-suelos');
  assert.equal(isResourceAllowedForIwaGranjaSubscription({ recursoSlug: 'escuela-operacion-iwagranja', includedSlugs: included }).allowed, true);
  assert.equal(isResourceAllowedForIwaGranjaSubscription({ recursoSlug: 'iwg-ruta-suelos', includedSlugs: included }).allowed, true);
  assert.equal(
    isResourceAllowedForIwaGranjaSubscription({
      recursoSlug: 'iwg-ruta-nueva',
      oferta: { entitlement_requerido: 'iwagranja:paid' },
      includedSlugs: included,
    }).allowed,
    true,
  );
  assert.equal(
    isResourceAllowedForIwaGranjaSubscription({
      recursoSlug: 'ep-guia-acabados-barnizado',
      oferta: { entitlement_requerido: null },
      includedSlugs: included,
    }).allowed,
    false,
  );
});

test('3. Concesiones, D-04, expiración IwaGranja, eventos fuera de orden AJ-13 e idempotencia dual', () => {
  const keyA = computeOriginDedupKey({
    origenActivacion: 'pago_reservas',
    referenciaExterna: 'ORD-100',
    ofertaCodigo: 'OF-B',
    subjectKey: 'SUB-1',
    recursoId: 'rec_b',
  });
  const keySub = computeOriginDedupKey({
    origenActivacion: 'suscripcion_iwagranja',
    referenciaExterna: 'IWG-1',
    ofertaCodigo: 'OF-IWG',
    subjectKey: 'SUB-1',
    recursoId: 'rec_a',
  });
  assert.notEqual(keyA, keySub);

  // Evento fuera de orden: reembolso llega ANTES de pago -> crea tombstone revocado -> pago tardío es ignorado
  assert.equal(evaluateGrantTransition({ eventType: 'grant.revoked', existingGrant: null }).action, 'create_revoked_tombstone');
  assert.equal(
    evaluateGrantTransition({ eventType: 'grant.activated', existingGrant: { estado: 'revocado' } }).action,
    'ignore_out_of_order',
  );
  assert.equal(
    evaluateGrantTransition({ eventType: 'enrollment.paid', existingGrant: { estado: 'revocado' } }).reason,
    'already_revoked',
  );

  // Expiración de suscripción no revoca compra independiente; reembolso parcial conserva matrícula si hay otro grant activo
  const matConOtraConcesion = computeMatriculaStatusAfterGrantChange({
    currentMatricula: { estado: 'activa', progreso_pct: 60 },
    remainingGrants: [
      { estado: 'expirado', origen_activacion: 'suscripcion_iwagranja' },
      { estado: 'activo', origen_activacion: 'pago_reservas', expira_at: null },
    ],
    hasCertificado: false,
  });
  assert.equal(matConOtraConcesion, 'activa');

  // Reembolso sin otras concesiones pero con certificado preservado -> en_revision (jamás borra progreso/certificado)
  const matSinOtroGrantConCert = computeMatriculaStatusAfterGrantChange({
    currentMatricula: { estado: 'completada', progreso_pct: 100, certificado: { codigo_verificacion: 'CERT-1' } },
    remainingGrants: [{ estado: 'revocado', origen_activacion: 'pago_reservas' }],
    hasCertificado: true,
  });
  assert.equal(matSinOtroGrantConCert, 'en_revision');
});

test('4. Versionamiento y descarga segura: scopes, archivada, borrador y prohibición de eludir grant revocado vía matrícula', () => {
  const grantMinor = {
    codigo: 'CON-1',
    estado: 'activo',
    version_inicial: '1.0.0',
    version_scope: 'minor_updates',
    expira_at: null,
  };
  assert.equal(evaluateVersionAccess({ targetSemver: '1.1.0', versionEstado: 'publicada', grant: grantMinor }).allowed, true);
  assert.equal(evaluateVersionAccess({ targetSemver: '2.0.0', versionEstado: 'publicada', grant: grantMinor }).allowed, false);
  // Versión archivada sigue accesible para comprador histórico autorizado
  assert.equal(evaluateVersionAccess({ targetSemver: '1.0.0', versionEstado: 'archivada', grant: grantMinor }).allowed, true);

  const activoPrivado = {
    asset_key: 'rec-b-1-1-0',
    visibilidad: 'solo_grant',
    storage_driver: 'private_fs',
    ruta_privada: 'recursos/rec-b/1.1.0/manual.pdf',
    activo: true,
  };

  // Sin sesión -> 401
  assert.equal(
    evaluateAssetDownloadAccess({
      activo: activoPrivado,
      version: { semver: '1.1.0', estado: 'publicada' },
      recurso: { documentId: 'rec_b' },
      session: null,
    }).status,
    401,
  );

  // Versión borrador bloqueada para estudiante -> 403
  assert.equal(
    evaluateAssetDownloadAccess({
      activo: activoPrivado,
      version: { semver: '1.2.0', estado: 'borrador' },
      recurso: { documentId: 'rec_b' },
      session: { subjectKey: 'SUB-1' },
      grants: [grantMinor],
    }).status,
    403,
  );

  // Versión archivada con motivo de seguridad bloqueada -> 403
  assert.equal(
    evaluateAssetDownloadAccess({
      activo: activoPrivado,
      version: { semver: '1.0.0', estado: 'archivada', motivo_retiro_seguridad: 'Vulnerabilidad legal/seguridad' },
      recurso: { documentId: 'rec_b' },
      session: { subjectKey: 'SUB-1' },
      grants: [grantMinor],
    }).status,
    403,
  );

  // Grant revocado con matrícula legacy activa NO permite bypass -> 403
  const deniedRevokedWithMat = evaluateAssetDownloadAccess({
    activo: activoPrivado,
    version: { semver: '1.0.0', estado: 'publicada' },
    recurso: { documentId: 'rec_b' },
    session: { subjectKey: 'SUB-1' },
    grants: [{ ...grantMinor, estado: 'revocado' }],
    legacyMatricula: { estado: 'activa' },
    isMigratedResource: true,
  });
  assert.equal(deniedRevokedWithMat.allowed, false);
  assert.equal(deniedRevokedWithMat.status, 403);
});

test('5. Seguridad de operador por marca (AJ-10) en descarga y publicación de recursos', () => {
  const recGranja = { slug: 'rec-granja', marca: { slug: 'iwage_granja' } };
  const recEspacios = { slug: 'rec-espacios', marca: { slug: 'espacios_plus' } };
  const opGranja = { username: 'rev_granja', role: 'operador', marcas: ['iwage_granja'], programas: [] };
  const superadmin = { username: 'admin', role: 'superadmin', marcas: [], programas: [] };

  assert.equal(canOperatorAccessRecurso({ operatorSession: opGranja, recurso: recGranja }), true);
  assert.equal(canOperatorAccessRecurso({ operatorSession: opGranja, recurso: recEspacios }), false);
  assert.equal(canOperatorAccessRecurso({ operatorSession: superadmin, recurso: recEspacios }), true);
});

test('6. Resiliencia Outbox KH-03.5: backoff, idempotencia y los 9 escenarios de fallo/recuperación', () => {
  const now = new Date('2026-11-28T20:00:00.000Z');
  assert.equal(OUTBOX_MAX_AUTOMATIC_ATTEMPTS, 7);
  assert.equal(computeNextRetryIso(1, now), '2026-11-28T20:00:30.000Z');
  assert.equal(computeNextRetryIso(2, now), '2026-11-28T20:02:00.000Z');
  assert.equal(computeNextRetryIso(7, now), null); // exhausto tras máximo

  // Escenario 1 y 2: Formación caída (503 / ECONNREFUSED) -> retryable sin perder payload
  assert.equal(classifyOutboxDeliveryResponse({ ok: false, status: 503 }).classification, 'retryable');
  assert.equal(classifyOutboxDeliveryResponse({ networkError: 'ECONNREFUSED' }).classification, 'retryable');

  // Escenario 3 y 4: Timeout o webhooks duplicados generan exactamente el mismo eventId idempotente
  const evt1 = computeFormacionOutboxEventId({
    reference: 'ORD-99',
    transactionId: 'wtx_99',
    eventType: 'grant.activated',
    targetSlug: 'stg-kh03-manual-pago-sandbox',
  });
  const evt2 = computeFormacionOutboxEventId({
    reference: 'ORD-99',
    transactionId: 'wtx_99',
    eventType: 'grant.activated',
    targetSlug: 'stg-kh03-manual-pago-sandbox',
  });
  assert.equal(evt1, evt2);

  // Escenario 5: pago sin concesión -> payload completo construible para reintento y recuperación manual
  const payload = buildFormacionAccessGrantPayload({
    eventId: evt1,
    eventType: 'enrollment.paid',
    reference: 'ORD-99',
    offerCode: 'OF-stg-kh03-manual-pago-sandbox-1',
    amountInCents: 2500000,
    currency: 'COP',
    recursos: [{ recursoSlug: 'stg-kh03-manual-pago-sandbox' }],
    cliente: { email: 'buyer@ejemplo.com', nombre: 'Buyer', reservasUserId: '99' },
  });
  assert.equal(payload.eventType, 'grant.activated');
  assert.equal(payload.amountInCents, 2500000);

  // Escenario 6 y 7: reembolso antes que pago / orden cancelada -> mapeo a grant.revoked bloquea paid posterior
  assert.equal(mapFormacionEventType('enrollment.refunded'), 'grant.revoked');
  assert.equal(mapFormacionEventType('enrollment.cancelled'), 'grant.revoked');

  // Escenario 8 y 9: error de validación 409/400 clasifica a review_required para trazabilidad manual sin bucle infinito
  assert.equal(
    classifyOutboxDeliveryResponse({ ok: false, status: 409, body: { code: 'payment_amount_mismatch' } }).classification,
    'review_required',
  );
});
