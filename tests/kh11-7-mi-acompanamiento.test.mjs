import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  ACTIVE_MEETING_STATES,
  DEFAULT_MEETING_WINDOW_AFTER_MIN,
  DEFAULT_MEETING_WINDOW_BEFORE_MIN,
  evaluateMeetingLinkAccess,
  extractBeneficiarySessions,
  groupEntitlementsByAcquisition,
  sanitizeSessionForBeneficiary,
} from '../src/lib/kh11-mi-acompanamiento-core.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

test('groupEntitlementsByAcquisition aísla estrictamente por beneficiario_subject_key (ACL)', () => {
  const derechos = [
    {
      documentId: 'der-1',
      codigo: 'DER-001',
      origen: 'pago_reservas',
      orden_id: 'ORD-100',
      linea_id: 'LIN-1',
      componente_id: 'COMP-1',
      beneficiario_subject_key: 'user:ana',
      tipo_derecho: 'paquete_sesiones',
      estado: 'activo',
      unidades_otorgadas: 4,
      unidades_disponibles: 3,
      unidades_retenidas: 0,
      unidades_comprometidas: 1,
      unidades_consumidas: 0,
      unidades_penalizadas: 0,
      unidades_revocadas: 0,
      unidades_expiradas: 0,
      recurso: { documentId: 'rec-1', slug: 'mentoria-suelos', titulo: 'Mentoría en Suelos' },
    },
    {
      documentId: 'der-2',
      codigo: 'DER-002',
      origen: 'pago_reservas',
      orden_id: 'ORD-200',
      linea_id: 'LIN-1',
      componente_id: 'COMP-1',
      beneficiario_subject_key: 'user:beto',
      tipo_derecho: 'sesion_individual',
      estado: 'activo',
      unidades_otorgadas: 1,
      unidades_disponibles: 1,
      unidades_retenidas: 0,
      unidades_comprometidas: 0,
      unidades_consumidas: 0,
      unidades_penalizadas: 0,
      unidades_revocadas: 0,
      unidades_expiradas: 0,
      recurso: { documentId: 'rec-1', slug: 'mentoria-suelos', titulo: 'Mentoría en Suelos' },
    },
  ];

  assert.deepEqual(groupEntitlementsByAcquisition(derechos, { subjectKey: '' }), []);
  const res = groupEntitlementsByAcquisition(derechos, { subjectKey: 'user:ana' });
  assert.equal(res.length, 1);
  assert.equal(res[0].derechoDocumentId, 'der-1');
  assert.equal(res[0].ordenId, 'ORD-100');
  assert.equal(res[0].saldos.disponibles, 3);
  assert.equal(res[0].saldos.comprometidas, 1);
});

test('groupEntitlementsByAcquisition separa compras distintas del mismo recurso sin mezclarlas y preserva concesión independiente', () => {
  const recurso = {
    documentId: 'rec-1',
    slug: 'taller-cafe',
    titulo: 'Acompañamiento Café de Origen',
    acompanamiento_json: { subtipo: 'revision_tecnica' },
  };
  const derechos = [
    {
      documentId: 'der-a',
      codigo: 'DER-A',
      origen: 'pago_reservas',
      orden_id: 'ORD-1',
      linea_id: 'LIN-1',
      componente_id: 'COMP-A',
      beneficiario_subject_key: 'user:ana',
      tipo_derecho: 'paquete_sesiones',
      estado: 'activo',
      unidades_otorgadas: 2,
      unidades_disponibles: 1,
      unidades_comprometidas: 1,
      recurso,
      concesion_acceso: { documentId: 'conc-1', estado: 'activa' },
    },
    {
      documentId: 'der-b',
      codigo: 'DER-B',
      origen: 'pago_reservas',
      orden_id: 'ORD-2',
      linea_id: 'LIN-1',
      componente_id: 'COMP-A',
      beneficiario_subject_key: 'user:ana',
      tipo_derecho: 'sesion_individual',
      estado: 'activo',
      unidades_otorgadas: 1,
      unidades_disponibles: 1,
      recurso,
    },
  ];

  const cards = groupEntitlementsByAcquisition(derechos, { subjectKey: 'user:ana' });
  assert.equal(cards.length, 2);
  assert.notEqual(cards[0].adquisicionKey, cards[1].adquisicionKey);
  assert.equal(cards[0].recurso?.subtipo, 'revision_tecnica');
  assert.deepEqual(cards[0].concesionIndependiente, {
    documentId: 'conc-1',
    estado: 'activa',
    preservada: true,
    rutaContenido: '/p/taller-cafe',
  });
  assert.equal(cards[1].concesionIndependiente, null);
});

test('groupEntitlementsByAcquisition marca estadoReconciliacion como en_revision ante descuadre o bandera explícita', () => {
  const derechos = [
    {
      documentId: 'der-err',
      orden_id: 'ORD-9',
      linea_id: 'LIN-1',
      componente_id: 'COMP-1',
      beneficiario_subject_key: 'user:ana',
      estado: 'activo',
      unidades_otorgadas: 3,
      unidades_disponibles: 1,
      unidades_consumidas: 1, // suma 2 != 3
    },
    {
      documentId: 'der-rev',
      orden_id: 'ORD-10',
      linea_id: 'LIN-1',
      componente_id: 'COMP-1',
      beneficiario_subject_key: 'user:ana',
      estado: 'en_revision',
      unidades_otorgadas: 1,
      unidades_disponibles: 1,
    },
  ];

  const cards = groupEntitlementsByAcquisition(derechos, { subjectKey: 'user:ana' });
  assert.equal(cards.length, 2);
  assert.equal(cards[0].estadoReconciliacion, 'en_revision');
  assert.ok(cards[0].discrepancias.length > 0);
  assert.equal(cards[1].estadoReconciliacion, 'en_revision');
});

test('sanitizeSessionForBeneficiary expone acuerdos compartidos y oculta notas privadas o internas', () => {
  const raw = {
    reservaId: 'res-1',
    operacionId: 'op-1',
    derechoDocumentId: 'der-1',
    estado: 'pendiente_conciliacion',
    reconciliacion_pendiente: true,
    inicioIso: '2026-12-10T15:00:00.000Z',
    finIso: '2026-12-10T16:00:00.000Z',
    modalidad: 'virtual',
    especialistaNombre: 'Dra. Camila',
    acuerdos_compartidos: [
      { fecha: '2026-12-10', texto: 'Enviar plano actualizado antes del viernes.' },
    ],
    notas_privadas: 'Nota clínica confidencial del especialista',
    notasPrivadas: 'Solo equipo técnico',
    observaciones_internas: 'Alerta operativa interna',
    expediente_privado: { secreto: true },
  };

  const clean = sanitizeSessionForBeneficiary(raw);
  assert.ok(clean);
  assert.equal(clean.estadoUi, 'en_revision');
  assert.deepEqual(clean.acuerdosCompartidos, [
    '2026-12-10: Enviar plano actualizado antes del viernes.',
  ]);
  assert.equal('notas_privadas' in clean, false);
  assert.equal('notasPrivadas' in clean, false);
  assert.equal('observaciones_internas' in clean, false);
  assert.equal('expediente_privado' in clean, false);
});

test('evaluateMeetingLinkAccess aplica ACL de participante, estado activo y ventana temporal', () => {
  assert.equal(DEFAULT_MEETING_WINDOW_BEFORE_MIN, 15);
  assert.equal(DEFAULT_MEETING_WINDOW_AFTER_MIN, 30);
  assert.deepEqual(ACTIVE_MEETING_STATES, ['confirmada', 'reprogramada']);

  const baseSession = {
    beneficiarioSubjectKey: 'user:ana',
    especialistaAsignadoSubjectKey: 'esp:camila',
    estado: 'confirmada',
    inicioIso: '2026-12-10T15:00:00.000Z',
    finIso: '2026-12-10T16:00:00.000Z',
    meetingUrl: 'https://meet.iwage.co/sala-123',
  };

  // Dentro de la ventana (10 min antes) para beneficiario y especialista asignado
  const duringBefore = new Date('2026-12-10T14:50:00.000Z');
  assert.deepEqual(
    evaluateMeetingLinkAccess({ actorSubjectKey: 'user:ana', session: baseSession, now: duringBefore }),
    { allowed: true, reason: 'ok', url: 'https://meet.iwage.co/sala-123' },
  );
  assert.deepEqual(
    evaluateMeetingLinkAccess({ actorSubjectKey: 'esp:camila', session: baseSession, now: duringBefore }),
    { allowed: true, reason: 'ok', url: 'https://meet.iwage.co/sala-123' },
  );

  // Tercero no autorizado
  assert.deepEqual(
    evaluateMeetingLinkAccess({ actorSubjectKey: 'user:intruso', session: baseSession, now: duringBefore }),
    { allowed: false, reason: 'unauthorized', url: null },
  );

  // Muy temprano (30 min antes)
  const tooEarly = new Date('2026-12-10T14:30:00.000Z');
  const earlyRes = evaluateMeetingLinkAccess({ actorSubjectKey: 'user:ana', session: baseSession, now: tooEarly });
  assert.equal(earlyRes.allowed, false);
  assert.equal(earlyRes.reason, 'before_window');
  assert.equal(earlyRes.url, null);

  // Vencida (31 min después)
  const tooLate = new Date('2026-12-10T16:31:00.000Z');
  assert.deepEqual(
    evaluateMeetingLinkAccess({ actorSubjectKey: 'user:ana', session: baseSession, now: tooLate }),
    { allowed: false, reason: 'after_window', url: null },
  );

  // Cancelada, revocada o no_show bloquean aunque esté en horario
  for (const estado of ['cancelada', 'cancelada_beneficiario', 'revocada', 'no_show']) {
    assert.deepEqual(
      evaluateMeetingLinkAccess({
        actorSubjectKey: 'user:ana',
        session: { ...baseSession, estado },
        now: duringBefore,
      }),
      { allowed: false, reason: 'reservation_inactive', url: null },
    );
  }

  // Enlace no HTTPS rechazado
  assert.deepEqual(
    evaluateMeetingLinkAccess({
      actorSubjectKey: 'user:ana',
      session: { ...baseSession, meetingUrl: 'http://inseguro.test/sala' },
      now: duringBefore,
    }),
    { allowed: false, reason: 'missing_link', url: null },
  );
});

test('extractBeneficiarySessions sanitiza y evalúa enlaces reutilizando el flujo único', () => {
  const derechos = [
    {
      documentId: 'der-s1',
      beneficiario_subject_key: 'user:ana',
      recurso: { slug: 'mentoria-1', titulo: 'Mentoría 1' },
      condiciones_congeladas_json: {
        sesiones: [
          {
            reservaId: 'res-ok',
            operacionId: 'op-ok',
            estado: 'reprogramada',
            inicioIso: '2026-12-10T15:00:00.000Z',
            finIso: '2026-12-10T16:00:00.000Z',
            meetingUrl: 'https://meet.iwage.co/s1',
            acuerdosCompartidos: ['Revisar bitácora'],
            notas_privadas: 'Oculta esto',
          },
        ],
      },
    },
  ];

  const sessions = extractBeneficiarySessions(derechos, {
    subjectKey: 'user:ana',
    now: new Date('2026-12-10T15:10:00.000Z'),
  });
  assert.equal(sessions.length, 1);
  assert.equal(sessions[0].estadoUi, 'reprogramada');
  assert.equal(sessions[0].meetingAccess.allowed, true);
  assert.equal(sessions[0].meetingAccess.url, 'https://meet.iwage.co/s1');
  assert.equal('notas_privadas' in sessions[0], false);
});

test('API y página /mi-aprendizaje/acompanamiento aplican sesión, ACL y bandera KH11_BOOKING_ENABLED', () => {
  const apiCode = read('src/pages/api/mi-aprendizaje/acompanamiento.ts');
  assert.match(apiCode, /getPortalSession/);
  assert.match(apiCode, /beneficiario_subject_key:\s*\{\s*\$eq:\s*subjectKey\s*\}/);
  assert.match(apiCode, /ownerKey !== subjectKey/);
  assert.match(apiCode, /isKh11FlagEnabled\('KH11_BOOKING_ENABLED'\)/);
  assert.match(apiCode, /kh11_booking_disabled/);
  assert.match(apiCode, /409/);

  const pageCode = read('src/pages/mi-aprendizaje/acompanamiento.astro');
  assert.match(pageCode, /LearningSecondaryNav currentPath="\/mi-aprendizaje\/acompanamiento"/);
  assert.match(pageCode, /groupEntitlementsByAcquisition/);
  assert.match(pageCode, /loadBeneficiaryPersistentSessions/);
  const projectionCode = read('src/lib/kh11-sessions-projection.ts');
  assert.match(projectionCode, /extractBeneficiarySessions/);

  const navCode = read('src/components/ui/LearningSecondaryNav.astro');
  assert.match(navCode, /href:\s*'\/mi-aprendizaje\/acompanamiento'/);
});
