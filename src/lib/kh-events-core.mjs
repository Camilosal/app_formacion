import {
  VALID_EDICION_ESTADOS,
  normalizeCodigoEdicion,
  normalizeDatetimeLocalToIso,
  slugifyCurso,
} from './cursos-studio-core.mjs';

export const EVENT_RESOURCE_TYPES = ['taller', 'evento', 'actividad'];
export const EVENT_EDITION_TYPES = ['taller', 'cohorte', 'evento', 'jornada', 'actividad'];
export const EVENT_MODALITIES = ['presencial', 'virtual', 'hibrido'];
export const AGENDA_SESSION_TYPES = ['apertura', 'charla', 'practica', 'recorrido', 'mesa_trabajo', 'cierre', 'sesion'];

function cleanStr(val) {
  if (val === undefined || val === null) return null;
  const s = String(val).trim();
  return s.length > 0 ? s : null;
}

function parseBool(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    if (['true', '1', 'on', 'si', 'sí'].includes(clean)) return true;
    if (['false', '0', 'off', 'no'].includes(clean)) return false;
  }
  return fallback;
}

function parseJsonInput(raw) {
  if (raw === undefined || raw === null || raw === '') return { ok: true, value: null };
  if (typeof raw === 'string') {
    try {
      return { ok: true, value: JSON.parse(raw) };
    } catch {
      return { ok: false, error: 'JSON inválido en configuración.' };
    }
  }
  if (typeof raw === 'object') return { ok: true, value: raw };
  return { ok: false, error: 'Formato JSON no reconocido.' };
}

function isHhmm(val) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(String(val || '').trim());
}

const BOGOTA_PARTS_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Bogota',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** Format a Date/ISO input into Colombia local calendar parts (`America/Bogota`). */
export function formatBogotaDateParts(dateInput) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) return null;
  const parts = BOGOTA_PARTS_FMT.formatToParts(date);
  const byType = Object.create(null);
  for (const p of parts) {
    if (p.type !== 'literal') byType[p.type] = p.value;
  }
  const ymd = `${byType.year}-${byType.month}-${byType.day}`;
  const hh = byType.hour === '24' ? '00' : byType.hour;
  const hhmm = `${hh}:${byType.minute}`;
  const mid = new Date(`${ymd}T12:00:00Z`);
  const utcDay = mid.getUTCDay();
  const isoDay = utcDay === 0 ? 7 : utcDay;
  return { ymd, hhmm, isoDay };
}

/** Add integer days to a YYYY-MM-DD calendar string safely without DST/UTC shift. */
export function addDaysYmd(ymd, days) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || ''))) return '';
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + Number(days || 0));
  return d.toISOString().slice(0, 10);
}

/** Compute strict `[desde, hasta]` YYYY-MM-DD availability window in `America/Bogota`. */
export function resolveEditionAvailabilityRange(edicion = null, defaultDays = 60) {
  const startParts = edicion?.fecha_inicio ? formatBogotaDateParts(edicion.fecha_inicio) : null;
  const endParts = edicion?.fecha_fin ? formatBogotaDateParts(edicion.fecha_fin) : null;
  if (startParts) {
    const desde = startParts.ymd;
    const hasta = endParts && endParts.ymd >= desde ? endParts.ymd : desde;
    return { desde, hasta, fromEdition: true };
  }
  const todayBogota = formatBogotaDateParts(new Date())?.ymd || new Date().toISOString().slice(0, 10);
  const manana = addDaysYmd(todayBogota, 1);
  const safeDays = Math.max(7, Math.min(120, Math.round(Number(defaultDays || 60))));
  return { desde: manana, hasta: addDaysYmd(manana, safeDays), fromEdition: false };
}

/** Determine whether a resource type represents a scheduled workshop, event, or site activity. */
export function isEventResourceType(tipoRecurso) {
  return EVENT_RESOURCE_TYPES.includes(String(tipoRecurso || '').trim());
}

/**
 * Determine whether a resource or edition is an event / site-bound experience
 * and whether slot booking in app_reservas is required for attendance checkout.
 */
export function classifyEventBookingMode(recurso, edicion = null) {
  const tipo = String(recurso?.tipo_recurso || '').trim();
  const modalidadRecurso = String(recurso?.modalidad_entrega || '').trim();
  const modalidadEdicion = String(edicion?.modalidad || '').trim();
  const tipoEventoEdicion = String(edicion?.tipo_evento || '').trim();

  if (tipo === 'acompanamiento') {
    const isEvent = Boolean(edicion && EVENT_EDITION_TYPES.includes(tipoEventoEdicion));
    const isVirtualOnly =
      modalidadEdicion === 'virtual' ||
      (!edicion && ['asincrono', 'descargable', 'sincronico', 'interactivo'].includes(modalidadRecurso));
    const modoAgendamiento = String(recurso?.acompanamiento_json?.modo_agendamiento || '').trim();
    const momentoReserva = String(recurso?.acompanamiento_json?.momento_reserva || '').trim();
    const requiresReservasSlot =
      momentoReserva !== 'despues_compra' &&
      (modoAgendamiento === 'disponibilidad' || modoAgendamiento === 'fecha_fija');
    return {
      isEvent,
      isVirtualOnly,
      requiresReservasSlot,
    };
  }

  const isEvent =
    EVENT_RESOURCE_TYPES.includes(tipo) ||
    Boolean(edicion && EVENT_EDITION_TYPES.includes(tipoEventoEdicion));

  const isVirtualOnly =
    modalidadEdicion === 'virtual' ||
    (!edicion && (modalidadRecurso === 'asincrono' || modalidadRecurso === 'descargable'));

  const requiresReservasSlot =
    !isVirtualOnly &&
    (tipo === 'taller' ||
      tipo === 'evento' ||
      tipo === 'actividad' ||
      modalidadRecurso === 'presencial' ||
      modalidadRecurso === 'hibrido' ||
      modalidadEdicion === 'presencial' ||
      modalidadEdicion === 'hibrido');

  return {
    isEvent,
    isVirtualOnly,
    requiresReservasSlot,
  };
}

/** Validate and normalize structured session blocks for an EventEdition without lessons. */
export function validateAgendaSesiones(raw) {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: [] };
  }
  const parsed = parseJsonInput(raw);
  if (!parsed.ok) {
    return { ok: false, error: 'agenda_sesiones_json debe ser un arreglo JSON válido.' };
  }
  if (!Array.isArray(parsed.value)) {
    return { ok: false, error: 'agenda_sesiones_json debe ser una lista de sesiones.' };
  }

  const normalized = [];
  for (let i = 0; i < parsed.value.length; i++) {
    const item = parsed.value[i];
    if (!item || typeof item !== 'object') {
      return { ok: false, error: `La sesión #${i + 1} debe ser un objeto válido.` };
    }
    const titulo = cleanStr(item.titulo);
    if (!titulo) {
      return { ok: false, error: `La sesión #${i + 1} requiere título.` };
    }
    const horaInicio = cleanStr(item.hora_inicio);
    const horaFin = cleanStr(item.hora_fin);
    if (horaInicio && !isHhmm(horaInicio)) {
      return { ok: false, error: `La sesión "${titulo}" tiene hora_inicio inválida (usa HH:MM).` };
    }
    if (horaFin && !isHhmm(horaFin)) {
      return { ok: false, error: `La sesión "${titulo}" tiene hora_fin inválida (usa HH:MM).` };
    }
    const tipoSesion = cleanStr(item.tipo_sesion) || 'sesion';
    const ordenRaw = Number(item.orden ?? i + 1);
    const duracionRaw = item.duracion_minutos !== undefined && item.duracion_minutos !== null
      ? Number(item.duracion_minutos)
      : null;

    normalized.push({
      orden: Number.isFinite(ordenRaw) && ordenRaw > 0 ? Math.round(ordenRaw) : i + 1,
      titulo,
      hora_inicio: horaInicio || null,
      hora_fin: horaFin || null,
      duracion_minutos: duracionRaw !== null && Number.isFinite(duracionRaw) && duracionRaw > 0 ? Math.round(duracionRaw) : null,
      facilitador: cleanStr(item.facilitador),
      ubicacion: cleanStr(item.ubicacion),
      tipo_sesion: AGENDA_SESSION_TYPES.includes(tipoSesion) ? tipoSesion : 'sesion',
      descripcion: cleanStr(item.descripcion),
    });
  }

  normalized.sort((a, b) => a.orden - b.orden);
  return { ok: true, value: normalized };
}

/** Validate and normalize edition slot availability configuration synced with app_reservas. */
export function normalizeConfigDisponibilidad(raw, fallbackCupo = null) {
  if (raw === undefined || raw === null || raw === '') {
    return { ok: true, value: null };
  }
  const parsed = parseJsonInput(raw);
  if (!parsed.ok || !parsed.value || typeof parsed.value !== 'object' || Array.isArray(parsed.value)) {
    return { ok: false, error: 'config_disponibilidad_json debe ser un objeto JSON válido.' };
  }

  const src = parsed.value;
  const diasRaw = Array.isArray(src.dias_semana) ? src.dias_semana.map(Number) : [1, 2, 3, 4, 5, 6, 7];
  const dias_semana = Array.from(new Set(diasRaw.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7)));
  if (dias_semana.length === 0) {
    return { ok: false, error: 'dias_semana debe incluir al menos un día ISO (1..7).' };
  }

  const hora_apertura = cleanStr(src.hora_apertura) || '08:00';
  const hora_cierre = cleanStr(src.hora_cierre) || '17:00';
  if (!isHhmm(hora_apertura) || !isHhmm(hora_cierre)) {
    return { ok: false, error: 'hora_apertura y hora_cierre deben tener formato HH:MM.' };
  }

  const duracion = Number(src.duracion_slot_minutos ?? 180);
  const intervalo = Number(src.intervalo_entre_slots_minutos ?? 30);
  const cupoSlot = Number(src.capacidad_por_slot ?? fallbackCupo ?? 15);
  const anticipacion = Number(src.anticipacion_minima_horas ?? 12);
  const maxPorCliente = Number(src.max_reservas_por_cliente ?? 4);

  if (!Number.isFinite(duracion) || duracion < 15 || duracion > 1440) {
    return { ok: false, error: 'duracion_slot_minutos debe estar entre 15 y 1440.' };
  }
  if (!Number.isFinite(cupoSlot) || cupoSlot < 1) {
    return { ok: false, error: 'capacidad_por_slot debe ser al menos 1.' };
  }

  const bloqueos = Array.isArray(src.bloqueos)
    ? src.bloqueos
        .filter((b) => b && typeof b === 'object' && /^\d{4}-\d{2}-\d{2}$/.test(String(b.fecha || '')))
        .map((b) => ({ fecha: String(b.fecha), motivo: cleanStr(b.motivo) || 'Bloqueado' }))
    : [];

  const fecha_desde = cleanStr(src.fecha_desde);
  const fecha_hasta = cleanStr(src.fecha_hasta);

  return {
    ok: true,
    value: {
      dias_semana,
      hora_apertura,
      hora_cierre,
      duracion_slot_minutos: Math.round(duracion),
      intervalo_entre_slots_minutos: Number.isFinite(intervalo) && intervalo >= 0 ? Math.round(intervalo) : 30,
      capacidad_por_slot: Math.round(cupoSlot),
      anticipacion_minima_horas: Number.isFinite(anticipacion) && anticipacion >= 0 ? Math.round(anticipacion) : 12,
      max_reservas_por_cliente: Number.isFinite(maxPorCliente) && maxPorCliente >= 1 ? Math.round(maxPorCliente) : 4,
      ...(fecha_desde && /^\d{4}-\d{2}-\d{2}$/.test(fecha_desde) ? { fecha_desde } : {}),
      ...(fecha_hasta && /^\d{4}-\d{2}-\d{2}$/.test(fecha_hasta) ? { fecha_hasta } : {}),
      bloqueos,
    },
  };
}

/**
 * Validate and build an EventEdition payload attached directly to a KnowledgeResource
 * and/or optionally to a LearningProgram.
 */
export function validateAndBuildRecursoEdicionPayload(raw = {}, isUpdate = false) {
  const codigo = normalizeCodigoEdicion(raw.codigo);
  if (codigo.length < 3) {
    return { ok: false, error: 'El código de la edición es obligatorio (mínimo 3 caracteres).' };
  }

  const estado = String(raw.estado || 'abierta').trim();
  if (!VALID_EDICION_ESTADOS.includes(estado)) {
    return { ok: false, error: 'Estado de edición inválido.' };
  }

  const tipoEvento = String(raw.tipo_evento || 'evento').trim();
  if (!EVENT_EDITION_TYPES.includes(tipoEvento)) {
    return { ok: false, error: 'Tipo de evento inválido.' };
  }

  const modalidad = String(raw.modalidad || 'presencial').trim();
  if (!EVENT_MODALITIES.includes(modalidad)) {
    return { ok: false, error: 'Modalidad de edición inválida (presencial, virtual o hibrido).' };
  }

  let cupo_maximo = null;
  if (raw.cupo_maximo !== undefined && raw.cupo_maximo !== null && String(raw.cupo_maximo).trim() !== '') {
    const cupo = Number(raw.cupo_maximo);
    if (!Number.isFinite(cupo) || cupo < 1) {
      return { ok: false, error: 'cupo_maximo debe ser mayor o igual a 1.' };
    }
    cupo_maximo = Math.round(cupo);
  }

  const inicioParsed = normalizeDatetimeLocalToIso(raw.fecha_inicio);
  if (!inicioParsed.ok) {
    return { ok: false, error: 'fecha_inicio inválida.' };
  }
  const finParsed = normalizeDatetimeLocalToIso(raw.fecha_fin);
  if (!finParsed.ok) {
    return { ok: false, error: 'fecha_fin inválida.' };
  }
  if (inicioParsed.value && finParsed.value && new Date(finParsed.value).getTime() < new Date(inicioParsed.value).getTime()) {
    return { ok: false, error: 'fecha_fin no puede ser anterior a fecha_inicio.' };
  }

  const agendaCheck = validateAgendaSesiones(raw.agenda_sesiones_json);
  if (!agendaCheck.ok) {
    return { ok: false, error: agendaCheck.error };
  }

  const configCheck = normalizeConfigDisponibilidad(raw.config_disponibilidad_json, cupo_maximo);
  if (!configCheck.ok) {
    return { ok: false, error: configCheck.error };
  }

  const rawSlug = cleanStr(raw.reservas_recurso_slug);
  const reservas_recurso_slug = rawSlug ? slugifyCurso(rawSlug) : null;
  const recursoDocumentId = cleanStr(raw.recursoDocumentId);
  const programaDocumentId = cleanStr(raw.programaDocumentId);

  if (!isUpdate && !recursoDocumentId && !programaDocumentId) {
    return { ok: false, error: 'Se requiere recursoDocumentId o programaDocumentId para crear una edición.' };
  }

  const data = {
    codigo,
    titulo: cleanStr(raw.titulo),
    tipo_evento: tipoEvento,
    modalidad,
    requiere_qr: parseBool(raw.requiere_qr, modalidad !== 'virtual'),
    fecha_inicio: inicioParsed.value,
    fecha_fin: finParsed.value,
    horario_texto: cleanStr(raw.horario_texto),
    ubicacion_o_url: cleanStr(raw.ubicacion_o_url),
    cupo_maximo,
    instructor_nombre: cleanStr(raw.instructor_nombre),
    reservas_aliado_id: cleanStr(raw.reservas_aliado_id),
    reservas_recurso_slug,
    agenda_sesiones_json: agendaCheck.value,
    config_disponibilidad_json: configCheck.value,
    notas_logistica: cleanStr(raw.notas_logistica),
    estado,
  };

  if (recursoDocumentId) data.recurso = recursoDocumentId;
  if (programaDocumentId) data.programa = programaDocumentId;

  return { ok: true, data };
}

/**
 * Derive app_reservas availability type and slot configuration directly from an EventEdition.
 * Preserves edition dates, hours, and cupo_maximo instead of falling back to generic 7-day schedules.
 */
export function buildReservasAvailabilityConfigFromEdition(recurso, edicion = null) {
  const mode = classifyEventBookingMode(recurso, edicion);
  if (!mode.requiresReservasSlot) {
    return {
      tipo_disponibilidad: 'inmediato',
      config_disponibilidad: null,
    };
  }

  const explicit = edicion?.config_disponibilidad_json && typeof edicion.config_disponibilidad_json === 'object'
    ? edicion.config_disponibilidad_json
    : null;

  if (explicit) {
    const check = normalizeConfigDisponibilidad(explicit, edicion?.cupo_maximo || 15);
    if (check.ok && check.value) {
      return {
        tipo_disponibilidad: 'slot_horario',
        config_disponibilidad: check.value,
      };
    }
  }

  const startParts = edicion?.fecha_inicio ? formatBogotaDateParts(edicion.fecha_inicio) : null;
  const endParts = edicion?.fecha_fin ? formatBogotaDateParts(edicion.fecha_fin) : null;

  let dias_semana = [1, 2, 3, 4, 5, 6, 7];
  let fecha_desde = null;
  let fecha_hasta = null;
  let hora_apertura = '08:00';
  let hora_cierre = '17:00';

  if (startParts) {
    fecha_desde = startParts.ymd;
    if (startParts.hhmm !== '00:00') {
      hora_apertura = startParts.hhmm;
    }
    if (endParts && endParts.ymd >= fecha_desde) {
      fecha_hasta = endParts.ymd;
      if (endParts.hhmm !== '00:00' && endParts.hhmm > hora_apertura) {
        hora_cierre = endParts.hhmm;
      }
      if (fecha_desde === fecha_hasta) {
        dias_semana = [startParts.isoDay];
      } else {
        const daySet = new Set();
        let cursor = fecha_desde;
        for (let guard = 0; guard < 14 && cursor <= fecha_hasta; guard++) {
          const mid = new Date(`${cursor}T12:00:00Z`).getUTCDay();
          daySet.add(mid === 0 ? 7 : mid);
          cursor = addDaysYmd(cursor, 1);
        }
        if (daySet.size > 0 && daySet.size < 7) {
          dias_semana = Array.from(daySet).sort((a, b) => a - b);
        }
      }
    } else {
      fecha_hasta = fecha_desde;
      dias_semana = [startParts.isoDay];
    }
  }

  return {
    tipo_disponibilidad: 'slot_horario',
    config_disponibilidad: {
      dias_semana,
      hora_apertura,
      hora_cierre,
      duracion_slot_minutos: 180,
      intervalo_entre_slots_minutos: 60,
      capacidad_por_slot: edicion?.cupo_maximo || 15,
      anticipacion_minima_horas: 12,
      max_reservas_por_cliente: 4,
      ...(fecha_desde ? { fecha_desde } : {}),
      ...(fecha_hasta ? { fecha_hasta } : {}),
      bloqueos: [],
    },
  };
}

/**
 * Compute shared capacity status across Formacion edition grants/matriculas and app_reservas slots.
 */
export function computeEditionCapacitySnapshot({
  edicion,
  activeParticipantsCount = 0,
  reservasSlots = [],
} = {}) {
  const cupoMaximo = edicion?.cupo_maximo !== undefined && edicion?.cupo_maximo !== null
    ? Number(edicion.cupo_maximo)
    : null;
  const inscritos = Math.max(0, Number(activeParticipantsCount || 0));
  const localRestantes = cupoMaximo !== null ? Math.max(0, cupoMaximo - inscritos) : null;

  const validSlots = Array.isArray(reservasSlots) ? reservasSlots : [];
  const activeSlots = validSlots.filter((s) => Number(s?.capacidad_disponible || 0) > 0);
  const reservasCuposTotales = activeSlots.reduce((acc, s) => acc + Number(s?.capacidad_disponible || 0), 0);

  let cuposDisponibles = localRestantes;
  if (validSlots.length > 0) {
    cuposDisponibles = localRestantes !== null
      ? Math.min(localRestantes, reservasCuposTotales)
      : reservasCuposTotales;
  }

  const estado = String(edicion?.estado || 'abierta');
  const blockedByEstado = ['llena', 'finalizada', 'cancelada'].includes(estado);
  const cupoLleno = blockedByEstado || (cuposDisponibles !== null && cuposDisponibles <= 0);

  return {
    estado,
    cupoMaximo,
    inscritos,
    localRestantes,
    reservasSlotsDisponibles: activeSlots.length,
    reservasCuposTotales,
    cuposDisponibles,
    cupoLleno,
  };
}

function escapeIcsText(val) {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsUtc(date) {
  return date.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');
}

/** Generate an RFC 5545 compliant .ics calendar invitation for an EventEdition or grant. */
export function buildIcsCalendarEvent({
  uid,
  title,
  description = '',
  location = '',
  url = '',
  startIso,
  endIso = null,
  organizerName = 'Iwagé Conocimiento',
}) {
  const startDate = startIso ? new Date(startIso) : new Date();
  const safeStart = Number.isNaN(startDate.getTime()) ? new Date() : startDate;
  let endDate = endIso ? new Date(endIso) : new Date(safeStart.getTime() + 2 * 60 * 60 * 1000);
  if (Number.isNaN(endDate.getTime()) || endDate.getTime() <= safeStart.getTime()) {
    endDate = new Date(safeStart.getTime() + 2 * 60 * 60 * 1000);
  }

  const fullDesc = [description, url ? `Acceso y detalle: ${url}` : '']
    .filter(Boolean)
    .join('\n\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Iwage Conocimiento//Agenda Hub KH-06//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(uid || `kh06-${Date.now()}@formacion.iwage.co`)}`,
    `DTSTAMP:${formatIcsUtc(new Date())}`,
    `DTSTART:${formatIcsUtc(safeStart)}`,
    `DTEND:${formatIcsUtc(endDate)}`,
    `SUMMARY:${escapeIcsText(title || 'Actividad Hub Iwagé')}`,
    ...(fullDesc ? [`DESCRIPTION:${escapeIcsText(fullDesc)}`] : []),
    ...(location ? [`LOCATION:${escapeIcsText(location)}`] : []),
    ...(url ? [`URL:${url}`] : []),
    `ORGANIZER;CN=${escapeIcsText(organizerName)}:MAILTO:no-reply@iwage.co`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return `${lines.join('\r\n')}\r\n`;
}

/**
 * Unify personal agenda items across AccessGrants (direct EventEditions), legacy matriculas,
 * and shared app_reservas bookings into a single chronological schedule.
 */
export function buildPersonalAgendaEntries({
  libraryItems = [],
  extraMatriculas = [],
  reservas = [],
  now = new Date(),
} = {}) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const entries = [];
  const seenKeys = new Set();

  const classifyTemporal = (startIso, endIso, baseEstado) => {
    if (baseEstado === 'revocado' || baseEstado === 'cancelada') return 'cancelado';
    if (baseEstado === 'pendiente_pago' || baseEstado === 'pendiente') return 'pendiente_pago';
    if (!startIso) return 'por_programar';
    const sMs = new Date(startIso).getTime();
    const eMs = endIso ? new Date(endIso).getTime() : sMs + 3 * 60 * 60 * 1000;
    if (Number.isNaN(sMs)) return 'por_programar';
    if (nowMs > eMs) return 'finalizado';
    if (nowMs >= sMs && nowMs <= eMs) return 'en_curso';
    return 'proximo';
  };

  for (const item of libraryItems) {
    const ed = item.edicion || item.matricula?.edicion || null;
    const isEventItem = Boolean(ed || EVENT_RESOURCE_TYPES.includes(item.tipoRecurso) || item.presentacion === 'evento');
    if (!isEventItem) continue;

    const grant = (item.origenes || []).find((o) => o.activoVigente) || item.origenes?.[0] || {};
    const dedupKey = `${item.recursoSlug}:${ed?.codigo || item.matricula?.codigo || grant.grantCodigo || 'evt'}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const startIso = ed?.fechaInicio || grant.slotFechaInicioIso || null;
    const endIso = ed?.fechaFin || null;
    const codigoRef = grant.grantCodigo || item.matricula?.codigo || null;

    entries.push({
      id: dedupKey,
      source: 'formacion_grant',
      recursoSlug: item.recursoSlug,
      titulo: item.titulo,
      tipoRecurso: item.tipoRecurso,
      marcaNombre: item.marcaNombre,
      programaSlug: item.programaSlug || null,
      accesoVigente: Boolean(item.accesoVigente),
      temporalEstado: classifyTemporal(startIso, endIso, item.accesoVigente ? (ed?.estado || 'activo') : grant.estado),
      edicion: ed
        ? {
            codigo: ed.codigo,
            titulo: ed.titulo || ed.codigo,
            tipoEvento: ed.tipoEvento || 'evento',
            modalidad: ed.modalidad || 'presencial',
            fechaInicio: ed.fechaInicio || null,
            fechaFin: ed.fechaFin || null,
            horarioTexto: ed.horarioTexto || null,
            ubicacion: ed.ubicacion || null,
            instructor: ed.instructor || null,
            requiereQr: ed.requiereQr !== false,
            agendaSesiones: Array.isArray(ed.agendaSesiones) ? ed.agendaSesiones : [],
          }
        : null,
      grantCodigo: grant.grantCodigo || null,
      matriculaCodigo: item.matricula?.codigo || null,
      qrToken: item.qrToken || null,
      asistenciaConfirmadaAt: item.asistenciaConfirmadaAt || null,
      referenciaReservas: grant.referenciaExterna || null,
      icsUrl: codigoRef ? `/api/agenda/${encodeURIComponent(codigoRef)}.ics` : null,
      sortTs: startIso ? new Date(startIso).getTime() : Number.MAX_SAFE_INTEGER,
    });
  }

  for (const m of extraMatriculas) {
    if (!m?.edicion) continue;
    const dedupKey = `${m.programa?.slug || 'prog'}:${m.edicion.codigo}`;
    if (seenKeys.has(dedupKey)) continue;
    seenKeys.add(dedupKey);

    const startIso = m.edicion.fecha_inicio || null;
    const endIso = m.edicion.fecha_fin || null;
    entries.push({
      id: dedupKey,
      source: 'matricula',
      recursoSlug: m.programa?.slug || null,
      titulo: m.programa?.titulo || m.edicion.titulo || m.edicion.codigo,
      tipoRecurso: 'taller',
      marcaNombre: m.programa?.marca?.nombre || 'Hub Iwagé',
      programaSlug: m.programa?.slug || null,
      accesoVigente: m.estado === 'activa' || m.estado === 'completada',
      temporalEstado: classifyTemporal(startIso, endIso, m.estado),
      edicion: {
        codigo: m.edicion.codigo,
        titulo: m.edicion.titulo || m.edicion.codigo,
        tipoEvento: m.edicion.tipo_evento || 'taller',
        modalidad: m.edicion.modalidad || 'presencial',
        fechaInicio: m.edicion.fecha_inicio || null,
        fechaFin: m.edicion.fecha_fin || null,
        horarioTexto: m.edicion.horario_texto || null,
        ubicacion: m.edicion.ubicacion_o_url || null,
        instructor: m.edicion.instructor_nombre || null,
        requiereQr: m.edicion.requiere_qr !== false,
        agendaSesiones: Array.isArray(m.edicion.agenda_sesiones_json) ? m.edicion.agenda_sesiones_json : [],
      },
      grantCodigo: null,
      matriculaCodigo: m.codigo || null,
      qrToken: m.qr_token || null,
      asistenciaConfirmadaAt: m.asistencia_confirmada_at || null,
      referenciaReservas: m.referencia_externa || null,
      icsUrl: m.codigo ? `/api/agenda/${encodeURIComponent(m.codigo)}.ics` : null,
      sortTs: startIso ? new Date(startIso).getTime() : Number.MAX_SAFE_INTEGER,
    });
  }

  for (const r of reservas) {
    if (!r || !r.codigo) continue;
    const matched = entries.find(
      (e) => e.referenciaReservas === r.codigo || (r.recursoSlug && e.recursoSlug === r.recursoSlug),
    );
    if (matched) {
      matched.reserva = {
        codigo: r.codigo,
        estado: r.estado,
        fechaReserva: r.fecha_reserva || null,
        horaInicio: r.hora_inicio || null,
        horaFin: r.hora_fin || null,
        cantidadPersonas: Number(r.cantidad_personas || 1),
      };
      continue;
    }
    const startIso = r.fecha_reserva
      ? `${r.fecha_reserva}T${String(r.hora_inicio || '08:00').slice(0, 5)}:00`
      : null;
    entries.push({
      id: `rsv:${r.codigo}`,
      source: 'reservas',
      recursoSlug: r.recursoSlug || null,
      titulo: r.nombre || r.codigo,
      tipoRecurso: 'evento',
      marcaNombre: 'Reservas Hub',
      programaSlug: null,
      accesoVigente: r.estado === 'confirmada',
      temporalEstado: classifyTemporal(startIso, null, r.estado),
      edicion: null,
      grantCodigo: null,
      matriculaCodigo: null,
      qrToken: null,
      asistenciaConfirmadaAt: null,
      referenciaReservas: r.codigo,
      reserva: {
        codigo: r.codigo,
        estado: r.estado,
        fechaReserva: r.fecha_reserva || null,
        horaInicio: r.hora_inicio || null,
        horaFin: r.hora_fin || null,
        cantidadPersonas: Number(r.cantidad_personas || 1),
      },
      icsUrl: null,
      sortTs: startIso ? new Date(startIso).getTime() : Number.MAX_SAFE_INTEGER,
    });
  }

  entries.sort((a, b) => a.sortTs - b.sortTs);
  return entries;
}
