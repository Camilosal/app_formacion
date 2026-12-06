import { ACOMPANAMIENTO_SUBTYPES, DELIVERY_MODALITIES } from './kh-domain-core.mjs';

export const HABILITACION_STATES = ['borrador', 'activa', 'suspendida', 'vencida', 'revocada'];

export const SPECIALIST_FUNCTIONAL_ROLES = [
  'autor',
  'instructor',
  'mentor',
  'coach',
  'asesor',
  'tutor',
  'revisor',
  'facilitador',
  'maestro_campo',
];

const INACTIVE_INTERVAL_STATES = new Set(['cancelada', 'expirada', 'liberada', 'rechazada']);

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

function isHhmm(val) {
  return /^([01]\d|2[0-3]):([0-5]\d)$/.test(cleanStr(val));
}

export function isValidIanaTimeZone(tz) {
  const clean = cleanStr(tz);
  if (!clean) return false;
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: clean });
    return true;
  } catch {
    return false;
  }
}

/**
 * Reconcilia productor, aliado comercial y prestador operativo usando subject_key estable (nunca email).
 */
export function resolveSpecialistIdentity({
  subjectKey,
  prestadorOperativoId,
  perfilProductor = null,
  aliadoReservasId = null,
  marcas = [],
} = {}) {
  const cleanSubject = cleanStr(subjectKey);
  const cleanPrestador = cleanStr(prestadorOperativoId);

  if (!cleanSubject) {
    return { ok: false, code: 'missing_subject_key', error: 'subjectKey estable es requerido.' };
  }
  if (cleanSubject.includes('@')) {
    return { ok: false, code: 'email_not_allowed_as_subject', error: 'No se admite correo electrónico como identidad estable.' };
  }
  if (!cleanPrestador) {
    return { ok: false, code: 'missing_prestador_id', error: 'prestadorOperativoId es requerido.' };
  }

  const normalizedBrands = Array.from(
    new Set(
      (Array.isArray(marcas) ? marcas : [])
        .map((m) => cleanStr(typeof m === 'string' ? m : m?.slug))
        .filter(Boolean),
    ),
  );

  return {
    ok: true,
    identity: {
      subjectKey: cleanSubject,
      prestadorOperativoId: cleanPrestador,
      perfilProductorId: cleanStr(perfilProductor?.documentId || perfilProductor?.codigo) || null,
      aliadoReservasId: cleanStr(aliadoReservasId || perfilProductor?.reservas_aliado_id) || null,
      marcas: normalizedBrands,
    },
  };
}

/**
 * Valida contrato de capacidad y disponibilidad por prestador.
 */
export function validateProviderCapacityContract(contract) {
  if (contract === undefined || contract === null) {
    return { ok: true, errors: [], normalized: null };
  }
  if (typeof contract !== 'object' || Array.isArray(contract)) {
    return { ok: false, errors: ['capacidad_json debe ser un objeto JSON'], normalized: null };
  }

  const errors = [];
  const zonaHoraria = cleanStr(contract.zona_horaria || 'America/Bogota');
  if (!isValidIanaTimeZone(zonaHoraria)) {
    errors.push(`zona_horaria IANA inválida: ${zonaHoraria}`);
  }

  const bufferAntesMin = Number(contract.buffer_antes_min ?? 0);
  const bufferDespuesMin = Number(contract.buffer_despues_min ?? 0);
  const capacidadSimultanea = Number(contract.capacidad_simultanea ?? 1);

  if (!Number.isInteger(bufferAntesMin) || bufferAntesMin < 0 || bufferAntesMin > 240) {
    errors.push('buffer_antes_min debe ser entero entre 0 y 240');
  }
  if (!Number.isInteger(bufferDespuesMin) || bufferDespuesMin < 0 || bufferDespuesMin > 240) {
    errors.push('buffer_despues_min debe ser entero entre 0 y 240');
  }
  if (!Number.isInteger(capacidadSimultanea) || capacidadSimultanea < 1 || capacidadSimultanea > 50) {
    errors.push('capacidad_simultanea debe ser entero >= 1');
  }

  const bloques = [];
  if (contract.bloques_disponibilidad !== undefined && contract.bloques_disponibilidad !== null) {
    if (!Array.isArray(contract.bloques_disponibilidad)) {
      errors.push('bloques_disponibilidad debe ser un arreglo');
    } else {
      for (let i = 0; i < contract.bloques_disponibilidad.length; i++) {
        const b = contract.bloques_disponibilidad[i];
        const dia = Number(b?.dia_semana);
        const hi = cleanStr(b?.hora_inicio);
        const hf = cleanStr(b?.hora_fin);
        if (!Number.isInteger(dia) || dia < 1 || dia > 7) {
          errors.push(`bloques_disponibilidad[${i}].dia_semana debe estar entre 1 y 7`);
        }
        if (!isHhmm(hi) || !isHhmm(hf) || hi >= hf) {
          errors.push(`bloques_disponibilidad[${i}] requiere horas HH:MM con hora_fin > hora_inicio`);
        }
        bloques.push({ dia_semana: dia, hora_inicio: hi, hora_fin: hf });
      }
    }
  }

  const titularId = cleanStr(contract.titular_prestador_id);
  const sustitutos = [];
  if (contract.sustitutos_autorizados !== undefined && contract.sustitutos_autorizados !== null) {
    if (!Array.isArray(contract.sustitutos_autorizados)) {
      errors.push('sustitutos_autorizados debe ser un arreglo');
    } else {
      for (const s of contract.sustitutos_autorizados) {
        const cleanSub = cleanStr(s);
        if (!cleanSub) continue;
        if (titularId && cleanSub === titularId) {
          errors.push('Un prestador no puede figurar como su propio sustituto');
        }
        sustitutos.push(cleanSub);
      }
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      zona_horaria: zonaHoraria,
      buffer_antes_min: bufferAntesMin,
      buffer_despues_min: bufferDespuesMin,
      capacidad_simultanea: capacidadSimultanea,
      bloques_disponibilidad: bloques,
      sustitutos_autorizados: Array.from(new Set(sustitutos)),
    },
  };
}

/**
 * Detecta solapamiento transversal de intervalos activos por prestador_operativo_id entre servicios y marcas.
 */
export function checkProviderIntervalConflict({
  prestadorOperativoId,
  inicioIso,
  finIso,
  bufferAntesMin = 0,
  bufferDespuesMin = 0,
  existingIntervals = [],
  capacidadSimultanea = 1,
}) {
  const cleanPrestador = cleanStr(prestadorOperativoId);
  const startMs = Date.parse(cleanStr(inicioIso));
  const endMs = Date.parse(cleanStr(finIso));

  if (!cleanPrestador || !Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    return { valid: false, conflict: false, error: 'prestadorOperativoId e intervalo válido requeridos', conflicts: [] };
  }

  const winStart = startMs - Math.max(0, Number(bufferAntesMin || 0)) * 60_000;
  const winEnd = endMs + Math.max(0, Number(bufferDespuesMin || 0)) * 60_000;
  const conflicts = [];

  for (const item of Array.isArray(existingIntervals) ? existingIntervals : []) {
    if (!item || cleanStr(item.prestador_operativo_id) !== cleanPrestador) continue;
    const st = cleanStr(item.estado || 'confirmada').toLowerCase();
    if (INACTIVE_INTERVAL_STATES.has(st)) continue;

    const exStart = Date.parse(cleanStr(item.inicio_iso));
    const exEnd = Date.parse(cleanStr(item.fin_iso));
    if (!Number.isFinite(exStart) || !Number.isFinite(exEnd)) continue;

    const exWinStart = exStart - Math.max(0, Number(item.buffer_antes_min || 0)) * 60_000;
    const exWinEnd = exEnd + Math.max(0, Number(item.buffer_despues_min || 0)) * 60_000;

    if (winStart < exWinEnd && winEnd > exWinStart) {
      conflicts.push(item);
    }
  }

  const cap = Math.max(1, Number(capacidadSimultanea || 1));
  return {
    valid: true,
    conflict: conflicts.length >= cap,
    overlappingCount: conflicts.length,
    conflicts,
  };
}

/**
 * Valida y normaliza una habilitación de especialista antes de persistirla en Strapi.
 */
export function validateHabilitacionPayload(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, errors: ['Payload de habilitación inválido'], data: null };
  }

  const errors = [];
  const subjectKey = cleanStr(raw.especialista_subject_key);
  const prestadorId = cleanStr(raw.prestador_operativo_id);
  const estado = cleanStr(raw.estado || 'borrador');
  const zonaHoraria = cleanStr(raw.zona_horaria || 'America/Bogota');

  if (!subjectKey) errors.push('especialista_subject_key requerido');
  if (subjectKey.includes('@')) errors.push('especialista_subject_key no puede ser un correo');
  if (!prestadorId) errors.push('prestador_operativo_id requerido');
  if (!HABILITACION_STATES.includes(estado)) errors.push(`estado inválido: ${estado}`);
  if (!isValidIanaTimeZone(zonaHoraria)) errors.push(`zona_horaria inválida: ${zonaHoraria}`);

  const subtipos = Array.isArray(raw.subtipos_habilitados_json)
    ? raw.subtipos_habilitados_json.map((s) => cleanStr(s)).filter(Boolean)
    : [];
  for (const s of subtipos) {
    if (!ACOMPANAMIENTO_SUBTYPES.includes(s)) {
      errors.push(`Subtipo de acompañamiento no reconocido: ${s}`);
    }
  }

  const modalidades = Array.isArray(raw.modalidades_habilitadas_json)
    ? raw.modalidades_habilitadas_json.map((m) => cleanStr(m)).filter(Boolean)
    : [];
  for (const m of modalidades) {
    if (!DELIVERY_MODALITIES.includes(m)) {
      errors.push(`Modalidad no reconocida: ${m}`);
    }
  }

  const vDesde = raw.vigencia_desde ? cleanStr(raw.vigencia_desde) : null;
  const vHasta = raw.vigencia_hasta ? cleanStr(raw.vigencia_hasta) : null;
  if (vDesde && !Number.isFinite(Date.parse(vDesde))) errors.push('vigencia_desde inválida');
  if (vHasta && !Number.isFinite(Date.parse(vHasta))) errors.push('vigencia_hasta inválida');
  if (vDesde && vHasta && Date.parse(vHasta) <= Date.parse(vDesde)) {
    errors.push('vigencia_hasta debe ser posterior a vigencia_desde');
  }

  let capNorm = null;
  if (raw.capacidad_json !== undefined && raw.capacidad_json !== null) {
    const capCheck = validateProviderCapacityContract({
      ...raw.capacidad_json,
      zona_horaria: raw.capacidad_json?.zona_horaria || zonaHoraria,
      titular_prestador_id: prestadorId,
    });
    if (!capCheck.ok) {
      errors.push(...capCheck.errors);
    } else {
      capNorm = capCheck.normalized;
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    data: {
      ...(raw.codigo ? { codigo: cleanStr(raw.codigo) } : {}),
      especialista_subject_key: subjectKey,
      prestador_operativo_id: prestadorId,
      aliado_reservas_id: cleanStr(raw.aliado_reservas_id) || null,
      estado,
      subtipos_habilitados_json: Array.from(new Set(subtipos)),
      modalidades_habilitadas_json: Array.from(new Set(modalidades)),
      competencias_json: Array.isArray(raw.competencias_json) ? raw.competencias_json : [],
      credenciales_json: Array.isArray(raw.credenciales_json) ? raw.credenciales_json : [],
      vigencia_desde: vDesde,
      vigencia_hasta: vHasta,
      zona_horaria: zonaHoraria,
      capacidad_json: capNorm,
      criterios_curaduria_json:
        raw.criterios_curaduria_json && typeof raw.criterios_curaduria_json === 'object'
          ? raw.criterios_curaduria_json
          : null,
    },
  };
}

/**
 * Evalúa si una habilitación autoriza prestar un servicio/subtipo/modalidad en el instante dado.
 */
export function evaluateHabilitacionEligibility(habilitacion, { recursoId = null, subtipo = null, modalidad = null, now = new Date() } = {}) {
  const blockers = [];
  if (!habilitacion || typeof habilitacion !== 'object') {
    return { eligible: false, blockers: ['habilitacion_no_encontrada'] };
  }

  const estado = cleanStr(habilitacion.estado || 'borrador');
  if (estado !== 'activa') {
    blockers.push(`habilitacion_${estado}`);
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (habilitacion.vigencia_desde) {
    const fromMs = Date.parse(String(habilitacion.vigencia_desde));
    if (!Number.isFinite(fromMs) || nowMs < fromMs) {
      blockers.push('habilitacion_aun_no_vigente');
    }
  }
  if (habilitacion.vigencia_hasta) {
    const untilMs = Date.parse(String(habilitacion.vigencia_hasta));
    if (!Number.isFinite(untilMs) || nowMs >= untilMs) {
      blockers.push('habilitacion_vencida');
    }
  }

  const habRecursoId = cleanStr(habilitacion.recurso?.documentId || habilitacion.recurso_id);
  if (recursoId && habRecursoId && cleanStr(recursoId) !== habRecursoId) {
    blockers.push('habilitacion_recurso_no_corresponde');
  }

  const subtipos = Array.isArray(habilitacion.subtipos_habilitados_json) ? habilitacion.subtipos_habilitados_json : [];
  if (subtipo && subtipos.length > 0 && !subtipos.includes(cleanStr(subtipo))) {
    blockers.push('habilitacion_subtipo_no_autorizado');
  }

  const modalidades = Array.isArray(habilitacion.modalidades_habilitadas_json)
    ? habilitacion.modalidades_habilitadas_json
    : [];
  if (modalidad && modalidades.length > 0 && !modalidades.includes(cleanStr(modalidad))) {
    blockers.push('habilitacion_modalidad_no_autorizada');
  }

  return {
    eligible: blockers.length === 0,
    blockers: Array.from(new Set(blockers)),
  };
}

/**
 * Suspende una habilitación preservando su historial para compromisos previos.
 */
export function applyHabilitacionSuspension(habilitacion, { motivo, actor, now = new Date() } = {}) {
  const cleanMotivo = cleanStr(motivo);
  const cleanActor = cleanStr(actor);
  if (!cleanMotivo) {
    return { ok: false, error: 'Se requiere un motivo para suspender la habilitación.', data: null };
  }
  if (!cleanActor) {
    return { ok: false, error: 'Actor requerido para suspender la habilitación.', data: null };
  }

  const prevCriterios =
    habilitacion?.criterios_curaduria_json && typeof habilitacion.criterios_curaduria_json === 'object'
      ? habilitacion.criterios_curaduria_json
      : {};
  const nowIso = now instanceof Date ? now.toISOString() : new Date(now).toISOString();

  return {
    ok: true,
    data: {
      estado: 'suspendida',
      criterios_curaduria_json: {
        ...prevCriterios,
        suspension: {
          motivo: cleanMotivo,
          actor: cleanActor,
          fecha: nowIso,
          estado_anterior: cleanStr(habilitacion?.estado || 'activa'),
        },
      },
    },
  };
}

/**
 * Autorización granular de acceso a expediente: exclusivamente por asignación explícita o auditoría superadmin.
 * Nunca autoriza por mera pertenencia a marca o rol funcional genérico.
 */
export function canAccessAcompanamientoExpediente({ actor = {}, expediente = {}, habilitacion = null, action = 'read' } = {}) {
  const actorSubject = cleanStr(actor?.subjectKey);
  const isSuperadmin =
    cleanStr(actor?.role).toLowerCase() === 'superadmin' ||
    (Array.isArray(actor?.editorialRoles) && actor.editorialRoles.includes('superadmin'));

  if (isSuperadmin) {
    const auditReason = cleanStr(actor?.auditReason);
    if (!auditReason) {
      return {
        allowed: false,
        status: 403,
        code: 'audit_reason_required',
        error: 'El acceso administrativo a un expediente requiere motivo de auditoría explícito.',
      };
    }
    return { allowed: true, status: 200, scope: 'superadmin_audit', includePrivateNotes: true };
  }

  if (!actorSubject) {
    return { allowed: false, status: 401, code: 'unauthorized', error: 'Identidad estable requerida.' };
  }

  const beneficiario = cleanStr(expediente?.beneficiarioSubjectKey);
  if (beneficiario && actorSubject === beneficiario) {
    return { allowed: true, status: 200, scope: 'beneficiario', includePrivateNotes: false };
  }

  const asignado = cleanStr(expediente?.especialistaAsignadoSubjectKey);
  if (asignado && actorSubject === asignado && expediente?.asignacionActiva !== false) {
    if (action === 'new_assignment' && habilitacion && cleanStr(habilitacion.estado) !== 'activa') {
      return {
        allowed: false,
        status: 403,
        code: 'specialist_suspended',
        error: 'La habilitación del especialista no está activa para nuevas asignaciones.',
      };
    }
    return { allowed: true, status: 200, scope: 'especialista_asignado', includePrivateNotes: true };
  }

  return {
    allowed: false,
    status: 403,
    code: 'expediente_assignment_required',
    error: 'Acceso denegado: no tienes asignación explícita sobre este expediente.',
  };
}
