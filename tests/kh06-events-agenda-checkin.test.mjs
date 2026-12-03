import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateReleaseReadiness } from '../src/lib/kh-domain-core.mjs';
import {
  buildIcsCalendarEvent,
  buildPersonalAgendaEntries,
  buildReservasAvailabilityConfigFromEdition,
  classifyEventBookingMode,
  computeEditionCapacitySnapshot,
  formatBogotaDateParts,
  isEventResourceType,
  normalizeConfigDisponibilidad,
  resolveEditionAvailabilityRange,
  validateAgendaSesiones,
  validateAndBuildRecursoEdicionPayload,
} from '../src/lib/kh-events-core.mjs';

test('KH-06 classifyEventBookingMode distingue eventos presenciales, virtuales sin slot y actividades', () => {
  assert.equal(isEventResourceType('evento'), true);
  assert.equal(isEventResourceType('actividad'), true);
  assert.equal(isEventResourceType('guia'), false);

  const presencial = classifyEventBookingMode(
    { tipo_recurso: 'evento', modalidad_entrega: 'presencial' },
    { tipo_evento: 'jornada', modalidad: 'presencial' },
  );
  assert.equal(presencial.isEvent, true);
  assert.equal(presencial.requiresReservasSlot, true);

  const virtualOnly = classifyEventBookingMode(
    { tipo_recurso: 'evento', modalidad_entrega: 'sincronico' },
    { tipo_evento: 'evento', modalidad: 'virtual' },
  );
  assert.equal(virtualOnly.isEvent, true);
  assert.equal(virtualOnly.isVirtualOnly, true);
  assert.equal(virtualOnly.requiresReservasSlot, false);
});

test('KH-06 validateAgendaSesiones y validateAndBuildRecursoEdicionPayload permiten EventEdition sin programa', () => {
  const sesionesBad = validateAgendaSesiones([{ titulo: 'Bloque', hora_inicio: '99:99' }]);
  assert.equal(sesionesBad.ok, false);

  const missingParent = validateAndBuildRecursoEdicionPayload({ codigo: 'EVT-01' }, false);
  assert.equal(missingParent.ok, false);

  const valid = validateAndBuildRecursoEdicionPayload(
    {
      codigo: 'jornada-bio-01',
      titulo: 'Jornada de Bioconstrucción',
      recursoDocumentId: 'rec_evt_1',
      tipo_evento: 'jornada',
      modalidad: 'hibrido',
      cupo_maximo: 12,
      fecha_inicio: '2026-12-18T08:30:00Z',
      fecha_fin: '2026-12-18T12:30:00Z',
      ubicacion_o_url: 'Finca Iwagé',
      agenda_sesiones_json: [
        { orden: 2, titulo: 'Práctica en campo', hora_inicio: '10:00', hora_fin: '12:00' },
        { orden: 1, titulo: 'Diagnóstico', hora_inicio: '08:30', hora_fin: '10:00' },
      ],
    },
    false,
  );
  assert.equal(valid.ok, true);
  assert.equal(valid.data.codigo, 'JORNADA-BIO-01');
  assert.equal(valid.data.recurso, 'rec_evt_1');
  assert.equal(valid.data.programa, undefined);
  assert.equal(valid.data.requiere_qr, true);
  assert.equal(valid.data.agenda_sesiones_json[0].orden, 1);
});

test('KH-06 buildReservasAvailabilityConfigFromEdition y computeEditionCapacitySnapshot gestionan cupos compartidos', () => {
  const cfg = buildReservasAvailabilityConfigFromEdition(
    { tipo_recurso: 'actividad', modalidad_entrega: 'presencial' },
    {
      tipo_evento: 'actividad',
      modalidad: 'presencial',
      fecha_inicio: '2026-12-20T09:00:00-05:00',
      fecha_fin: '2026-12-20T13:00:00-05:00',
      cupo_maximo: 8,
    },
  );
  assert.equal(cfg.tipo_disponibilidad, 'slot_horario');
  assert.equal(cfg.config_disponibilidad.fecha_desde, '2026-12-20');
  assert.equal(cfg.config_disponibilidad.fecha_hasta, '2026-12-20');
  assert.equal(cfg.config_disponibilidad.capacidad_por_slot, 8);
  assert.equal(cfg.config_disponibilidad.hora_apertura, '09:00');
  assert.equal(cfg.config_disponibilidad.hora_cierre, '13:00');
  assert.deepEqual(cfg.config_disponibilidad.dias_semana, [7]);

  // Verifica zona America/Bogota cuando llega en UTC cruzando medianoche (23:30 COT = 04:30 UTC del día siguiente)
  const partsUtc = formatBogotaDateParts('2027-01-17T04:30:00Z');
  assert.deepEqual(partsUtc, { ymd: '2027-01-16', hhmm: '23:30', isoDay: 6 });
  const rangeJan = resolveEditionAvailabilityRange({
    fecha_inicio: '2027-01-16T08:00:00-05:00',
    fecha_fin: '2027-01-16T15:00:00-05:00',
  });
  assert.deepEqual(rangeJan, { desde: '2027-01-16', hasta: '2027-01-16', fromEdition: true });

  const norm = normalizeConfigDisponibilidad({ dias_semana: [6, 6], hora_apertura: '08:00', hora_cierre: '12:00', cupo_maximo: 5 }, 5);
  assert.equal(norm.ok, true);
  assert.deepEqual(norm.value.dias_semana, [6]);

  const snapOpen = computeEditionCapacitySnapshot({
    edicion: { estado: 'abierta', cupo_maximo: 10 },
    activeParticipantsCount: 4,
    reservasSlots: [{ capacidad_disponible: 3 }, { capacidad_disponible: 2 }],
  });
  assert.equal(snapOpen.cupoLleno, false);
  assert.equal(snapOpen.cuposDisponibles, 5);

  const snapFull = computeEditionCapacitySnapshot({
    edicion: { estado: 'abierta', cupo_maximo: 5 },
    activeParticipantsCount: 5,
    reservasSlots: [{ capacidad_disponible: 2 }],
  });
  assert.equal(snapFull.cupoLleno, true);
  assert.equal(snapFull.cuposDisponibles, 0);
});

test('KH-06 buildIcsCalendarEvent, buildPersonalAgendaEntries y readiness de actividad', () => {
  const ics = buildIcsCalendarEvent({
    uid: 'CON-2026-AAA@formacion.iwage.co',
    title: 'Jornada de Suelos, Módulo 1',
    description: 'QR: QR-TEST-123\nTraer botas',
    location: 'Vereda La Palma',
    url: 'https://formacion.iwage.co/p/jornada-suelos',
    startIso: '2026-12-22T14:00:00Z',
    endIso: '2026-12-22T17:00:00Z',
  });
  assert.match(ics, /^BEGIN:VCALENDAR\r\n/);
  assert.match(ics, /SUMMARY:Jornada de Suelos\\, Módulo 1\r\n/);
  assert.match(ics, /DTSTART:20261222T140000Z\r\n/);
  assert.match(ics, /END:VCALENDAR\r\n$/);

  const agenda = buildPersonalAgendaEntries({
    now: new Date('2026-12-10T10:00:00Z'),
    libraryItems: [
      {
        recursoSlug: 'jornada-suelos',
        titulo: 'Jornada de Suelos',
        tipoRecurso: 'evento',
        presentacion: 'evento',
        marcaNombre: 'Iwagé Tierras',
        accesoVigente: true,
        qrToken: 'QR-ABC',
        edicion: {
          codigo: 'EVT-SUELOS-01',
          titulo: 'Edición Diciembre',
          fechaInicio: '2026-12-22T14:00:00Z',
          fechaFin: '2026-12-22T17:00:00Z',
          ubicacion: 'Granja Iwagé',
        },
        origenes: [{ grantCodigo: 'CON-2026-AAA', activoVigente: true, referenciaExterna: 'RSV-100' }],
      },
    ],
    reservas: [{ codigo: 'RSV-100', estado: 'confirmada', fecha_reserva: '2026-12-22', hora_inicio: '09:00', cantidad_personas: 1 }],
  });
  assert.equal(agenda.length, 1);
  assert.equal(agenda[0].temporalEstado, 'proximo');
  assert.equal(agenda[0].qrToken, 'QR-ABC');
  assert.equal(agenda[0].reserva.codigo, 'RSV-100');
  assert.equal(agenda[0].icsUrl, '/api/agenda/CON-2026-AAA.ics');

  const notReadyAct = evaluateReleaseReadiness({
    recurso: { tipo_recurso: 'actividad', estado_editorial: 'publicado', licencia_tipo: 'abierta_cc_by' },
    versionVigente: { estado: 'publicada', es_vigente: true },
    oferta: { disponibilidad_comercial: 'disponible', version_scope: 'minor_updates' },
    ediciones: [{ estado: 'llena' }],
  });
  assert.equal(notReadyAct.eligible, false);
  assert.ok(notReadyAct.blockers.includes('sin_ediciones_abiertas'));
});
