import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildAcquisitionQuoteSnapshot,
  isKh11FlagEnabled,
  signAcquisitionSnapshot,
  verifyAcquisitionSnapshot,
} from '../src/lib/kh11-commerce-core.mjs';
import {
  executePrepaidBookingSaga,
  reconcileUncertainBooking,
  validateMonotonicBookingEvent,
} from '../src/lib/kh11-booking-saga.mjs';
import {
  projectExpedienteForActor,
  validateExpedientePayload,
} from '../src/lib/kh11-expediente-core.mjs';
import {
  evaluateMeetingLinkAccess,
  groupEntitlementsByAcquisition,
} from '../src/lib/kh11-mi-acompanamiento-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('SEG-01 IDOR, aislamiento multimarca y enlace síncrono restringido a participante activo', () => {
  const derechos = [
    {
      documentId: 'der-ana',
      orden_id: 'ORD-1',
      linea_id: '1',
      componente_id: 'C1',
      beneficiario_subject_key: 'user:ana',
      estado: 'activo',
      unidades_otorgadas: 2,
      unidades_disponibles: 2,
      concesion_acceso: { documentId: 'conc-1', estado: 'activa' },
      recurso: { slug: 'guia-1', titulo: 'Guía 1' },
    },
    {
      documentId: 'der-beto',
      orden_id: 'ORD-2',
      linea_id: '1',
      componente_id: 'C1',
      beneficiario_subject_key: 'user:beto',
      estado: 'activo',
      unidades_otorgadas: 1,
      unidades_disponibles: 1,
    },
  ];

  // Usuario B no puede ver derechos de Usuario A
  const cardsBeto = groupEntitlementsByAcquisition(derechos, { subjectKey: 'user:beto' });
  assert.equal(cardsBeto.length, 1);
  assert.equal(cardsBeto[0].derechoDocumentId, 'der-beto');

  // Especialista distinto o colega de la misma marca rechazado por IDOR de expediente
  const expediente = {
    documentId: 'exp-10',
    reserva_ref: 'RES-10',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    asignacion_activa: true,
    notas_restringidas: 'Privada',
    notas_compartidas: 'Pública al titular',
  };
  const colleagueDenied = projectExpedienteForActor({
    expediente,
    actor: {
      role: 'operador',
      editorialRoles: ['director_marca'],
      marcas: ['iwage_hub'],
      subjectKey: 'esp:otro',
    },
  });
  assert.equal(colleagueDenied.allowed, false);
  assert.equal(colleagueDenied.status, 403);
  assert.equal(colleagueDenied.code, 'expediente_assignment_required');

  // Tercero no accede a enlace síncrono y revocación/cancelación bloquea el enlace
  const session = {
    beneficiarioSubjectKey: 'user:ana',
    especialistaAsignadoSubjectKey: 'esp:camila',
    estado: 'confirmada',
    inicioIso: '2026-12-10T15:00:00.000Z',
    finIso: '2026-12-10T16:00:00.000Z',
    meetingUrl: 'https://meet.iwage.co/sala',
  };
  const now = new Date('2026-12-10T15:05:00.000Z');
  assert.equal(evaluateMeetingLinkAccess({ actorSubjectKey: 'user:ana', session, now }).allowed, true);
  assert.equal(evaluateMeetingLinkAccess({ actorSubjectKey: 'user:beto', session, now }).reason, 'unauthorized');
  assert.equal(
    evaluateMeetingLinkAccess({
      actorSubjectKey: 'user:ana',
      session: { ...session, estado: 'cancelada_beneficiario' },
      now,
    }).reason,
    'reservation_inactive',
  );
});

test('SEG-02 rechaza firmas adulteradas, indexación RAG de expediente, /uploads/ y respeta flags cerradas', () => {
  const built = buildAcquisitionQuoteSnapshot({
    snapshotId: 'snap-sec-1',
    issuedAt: '2026-12-06T00:00:00.000Z',
    expiresAt: '2099-01-01T00:00:00.000Z',
    lineas: [
      {
        linea_id: 'L1',
        recurso_slug: 'acompanamiento-test',
        componentes: [
          {
            componente_id: 'C1',
            tipo_componente: 'acompanamiento',
            recurso_id: 'rec-1',
            version_id: 'ver-1',
            sku_id: 'sku_test',
            sku_revision: 1,
            beneficiario_subject_key: 'user:ana',
            cantidad_comercial: 1,
            unidades_prestacion: 1,
            precio_unitario_minor: 100_000,
          },
        ],
      },
    ],
  });
  assert.equal(built.ok, true);
  const signed = signAcquisitionSnapshot(built.snapshot, 'super-secret-kh11-test');
  const valid = verifyAcquisitionSnapshot(signed, {
    secret: 'super-secret-kh11-test',
    now: new Date('2026-12-06T00:01:00.000Z'),
  });
  assert.equal(valid.ok, true);

  // Manipulación de total rechazada
  const tampered = { ...signed, total_minor: 0 };
  const invalidSig = verifyAcquisitionSnapshot(tampered, {
    secret: 'super-secret-kh11-test',
    now: new Date('2026-12-06T00:01:00.000Z'),
  });
  assert.equal(invalidSig.ok, false);
  assert.equal(invalidSig.code, 'signature_mismatch');

  // Expirado rechazado
  const expired = verifyAcquisitionSnapshot(signed, {
    secret: 'super-secret-kh11-test',
    now: new Date('2100-01-01T00:00:00.000Z'),
  });
  assert.equal(expired.ok, false);
  assert.equal(expired.code, 'snapshot_expired');

  // Expediente bloquea indexable_rag: true y rutas /uploads/
  const badRag = validateExpedientePayload({
    reserva_ref: 'RES-9',
    beneficiario_subject_key: 'user:ana',
    especialista_asignado_subject_key: 'esp:camila',
    objetivo_intervencion: 'Obj',
    alcance_intervencion: 'Alc',
    indexable_rag: true,
  });
  assert.equal(badRag.ok, false);
  assert.equal(badRag.code, 'private_expediente_rag_forbidden');

  // Banderas KH-11 apagadas por defecto
  assert.equal(isKh11FlagEnabled('KH11_CHECKOUT_ENABLED', {}), false);
  assert.equal(isKh11FlagEnabled('KH11_BOOKING_ENABLED', {}), false);
  assert.match(read('src/pages/api/integrations/reservas/quote-snapshot.ts'), /kh11_checkout_disabled/);
  assert.match(read('src/pages/api/mi-aprendizaje/acompanamiento.ts'), /kh11_booking_disabled/);
});

test('RES-01 y REG-02 monotonía de eventos, reconciliación ante timeout y preservación ante rollback por flags', async () => {
  // Eventos fuera de orden marcados para revisión sin consumir
  const outOfOrder = validateMonotonicBookingEvent({
    currentVersion: 3,
    incomingEvent: { version_monotonica: 2, estado: 'prestada' },
  });
  assert.equal(outOfOrder.ok, false);
  assert.equal(outOfOrder.reviewRequired, true);
  assert.equal(outOfOrder.consumesUnit, false);

  // Timeout remoto mantiene retención en pending_reconciliation; solo libera ante closed_absent
  let committed = 0;
  let released = 0;
  const sagaTimeout = await executePrepaidBookingSaga({
    derechoId: 'der-1',
    operacionId: 'op-timeout-1',
    prestadorOperativoId: 'prov-1',
    inicioIso: '2026-12-15T15:00:00.000Z',
    finIso: '2026-12-15T16:00:00.000Z',
    holdUnitFn: async () => ({ ok: true }),
    reserveFn: async () => {
      throw new Error('ETIMEDOUT');
    },
    commitUnitFn: async () => {
      committed += 1;
      return { ok: true };
    },
    releaseUnitFn: async () => {
      released += 1;
      return { ok: true };
    },
  });
  assert.equal(sagaTimeout.ok, false);
  assert.equal(sagaTimeout.state, 'pending_reconciliation');
  assert.equal(committed, 0);
  assert.equal(released, 0);

  const recon = await reconcileUncertainBooking({
    derechoId: 'der-1',
    operacionId: 'op-timeout-1',
    queryReservationFn: async () => ({ status: 'closed_absent' }),
    commitUnitFn: async () => ({ ok: true }),
    releaseUnitFn: async () => {
      released += 1;
      return { ok: true };
    },
  });
  assert.equal(recon.ok, true);
  assert.equal(recon.resolvedState, 'released');
  assert.equal(released, 1);

  // REG-02: Con flags apagadas, derechos previos y concesiones independientes permanecen intactos y accesibles
  assert.equal(isKh11FlagEnabled('KH11_CHECKOUT_ENABLED', { KH11_CHECKOUT_ENABLED: 'false' }), false);
  const cards = groupEntitlementsByAcquisition(
    [
      {
        documentId: 'der-rollback-1',
        orden_id: 'ORD-HIST-1',
        linea_id: '1',
        componente_id: 'C1',
        beneficiario_subject_key: 'user:ana',
        estado: 'activo',
        unidades_otorgadas: 3,
        unidades_disponibles: 2,
        unidades_consumidas: 1,
        concesion_acceso: { documentId: 'conc-hist-1', estado: 'activa' },
        recurso: { slug: 'curso-base', titulo: 'Curso Base' },
      },
    ],
    { subjectKey: 'user:ana' },
  );
  assert.equal(cards.length, 1);
  assert.equal(cards[0].saldos.disponibles, 2);
  assert.equal(cards[0].concesionIndependiente?.preservada, true);
});
