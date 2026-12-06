import { canAccessAcompanamientoExpediente } from './kh11-specialists-core.mjs';

export const EXPEDIENTE_PRESTACION_STATES = [
  'preparacion',
  'en_curso',
  'prestada',
  'cerrada',
  'cancelada',
  'no_show',
];

export const EXPEDIENTE_NOTE_CHANNELS = ['administrativa', 'compartida', 'restringida'];
export const DEFAULT_RETENTION_DAYS = 365;

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

function normalizeArray(val) {
  if (Array.isArray(val)) return val;
  if (val === undefined || val === null || val === '') return [];
  return [val];
}

function normalizeText(val) {
  const s = cleanStr(val);
  return s || null;
}

/**
 * Valida creación o actualización de preparación de expediente confidencial KH-11.8.
 * Garantiza referencia a reserva sin duplicar agenda, exclusión de RAG, grabación deshabilitada sin consentimiento,
 * evidencias autorizadas y ausencia de rutas públicas /uploads/.
 */
export function validateExpedientePayload(raw, options = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ok: false,
      code: 'invalid_payload',
      errors: ['El payload del expediente debe ser un objeto válido.'],
      data: null,
    };
  }

  const errors = [];
  let firstCode = null;
  const setErr = (code, msg) => {
    if (!firstCode) firstCode = code;
    errors.push(msg);
  };

  const reservaRef = cleanStr(raw.reserva_ref ?? raw.reservaRef);
  if (!reservaRef) setErr('missing_reserva_ref', 'reserva_ref es obligatorio para vincular el expediente sin duplicar agenda.');

  const beneficiarioKey = cleanStr(raw.beneficiario_subject_key ?? raw.beneficiarioSubjectKey);
  if (!beneficiarioKey) {
    setErr('missing_beneficiario_subject_key', 'beneficiario_subject_key es obligatorio.');
  } else if (beneficiarioKey.includes('@')) {
    setErr('email_not_allowed_as_subject', 'beneficiario_subject_key no puede ser un correo electrónico.');
  }

  const especialistaKey = cleanStr(
    raw.especialista_asignado_subject_key ?? raw.especialistaAsignadoSubjectKey,
  );
  if (!especialistaKey) {
    setErr('missing_especialista_subject_key', 'especialista_asignado_subject_key es obligatorio.');
  } else if (especialistaKey.includes('@')) {
    setErr('email_not_allowed_as_subject', 'especialista_asignado_subject_key no puede ser un correo electrónico.');
  }

  const objetivo = cleanStr(raw.objetivo_intervencion ?? raw.objetivoIntervencion);
  const alcance = cleanStr(raw.alcance_intervencion ?? raw.alcanceIntervencion);
  if (!objetivo) setErr('missing_objetivo', 'objetivo_intervencion es obligatorio.');
  if (!alcance) setErr('missing_alcance', 'alcance_intervencion es obligatorio.');

  if (raw.indexable_rag === true || raw.indexableRag === true) {
    setErr(
      'private_expediente_rag_forbidden',
      'Los expedientes privados de acompañamiento no pueden marcarse como indexables en RAG.',
    );
  }

  const recordingEnabled =
    options?.recordingEnabled ?? process.env.KH11_RECORDING_PILOT_ENABLED === 'true';
  const grabacionHabilitada = Boolean(raw.grabacion_habilitada ?? raw.grabacionHabilitada ?? false);
  let consentimientoNorm = null;
  const rawConsent = raw.consentimiento_grabacion_json ?? raw.consentimientoGrabacionJson;
  if (grabacionHabilitada) {
    const cBenef = cleanStr(rawConsent?.beneficiarioSubjectKey || rawConsent?.beneficiario_subject_key);
    const cFecha = cleanStr(rawConsent?.fechaIso || rawConsent?.fecha_iso);
    const cFin = cleanStr(rawConsent?.finalidad);
    const validConsent =
      rawConsent &&
      typeof rawConsent === 'object' &&
      rawConsent.otorgado === true &&
      Boolean(cBenef) &&
      cBenef === beneficiarioKey &&
      Number.isFinite(Date.parse(cFecha)) &&
      Boolean(cFin);
    if (!validConsent) {
      setErr(
        'recording_consent_required',
        'Habilitar grabación requiere consentimiento explícito del beneficiario (otorgado, fechaIso, finalidad).',
      );
    } else if (!recordingEnabled) {
      setErr(
        'recording_disabled_in_pilot',
        'Las grabaciones de acompañamiento están deshabilitadas durante el piloto.',
      );
    } else if (
      !cleanStr(rawConsent?.consentimientoVerificadoId || rawConsent?.consentimiento_verificado_id) &&
      rawConsent?.verificadoPorBeneficiario !== true
    ) {
      setErr(
        'recording_consent_verification_required',
        'La grabación requiere consentimiento verificable confirmado por el beneficiario.',
      );
    } else {
      consentimientoNorm = {
        otorgado: true,
        beneficiarioSubjectKey: cBenef,
        fechaIso: new Date(cFecha).toISOString(),
        finalidad: cFin,
        ...(cleanStr(rawConsent?.consentimientoVerificadoId || rawConsent?.consentimiento_verificado_id)
          ? {
              consentimientoVerificadoId: cleanStr(
                rawConsent.consentimientoVerificadoId || rawConsent.consentimiento_verificado_id,
              ),
            }
          : {}),
        ...(rawConsent?.verificadoPorBeneficiario === true ? { verificadoPorBeneficiario: true } : {}),
      };
    }
  } else if (rawConsent && typeof rawConsent === 'object') {
    consentimientoNorm = rawConsent;
  }

  const rawEvidencias = raw.evidencias_autorizadas_json ?? raw.evidenciasAutorizadasJson;
  let evidenciasNorm = [];
  if (rawEvidencias !== undefined && rawEvidencias !== null) {
    if (!Array.isArray(rawEvidencias)) {
      setErr('invalid_evidencias', 'evidencias_autorizadas_json debe ser un arreglo.');
    } else {
      for (let i = 0; i < rawEvidencias.length; i += 1) {
        const ev = rawEvidencias[i];
        const evBenef = cleanStr(ev?.beneficiarioSubjectKey || ev?.beneficiario_subject_key);
        if (!ev || typeof ev !== 'object' || ev.autorizada !== true) {
          setErr(
            'unauthorized_evidence_reference',
            `Evidencia en índice ${i} requiere autorización explícita (autorizada: true).`,
          );
        } else if (evBenef && beneficiarioKey && evBenef !== beneficiarioKey) {
          setErr(
            'unauthorized_evidence_reference',
            `Evidencia en índice ${i} pertenece a otro beneficiario y no está autorizada para este expediente.`,
          );
        }
      }
      evidenciasNorm = rawEvidencias;
    }
  }

  const rawArchivos = raw.archivos_protegidos_json ?? raw.archivosProtegidosJson;
  let archivosNorm = [];
  if (rawArchivos !== undefined && rawArchivos !== null) {
    if (!Array.isArray(rawArchivos)) {
      setErr('invalid_archivos', 'archivos_protegidos_json debe ser un arreglo.');
    } else {
      for (let i = 0; i < rawArchivos.length; i += 1) {
        const arch = rawArchivos[i];
        const pathCandidate = cleanStr(arch?.url || arch?.ruta || arch?.path);
        const storageKey = cleanStr(arch?.storageKey || arch?.storage_key);
        const isPublicUpload = /\/uploads\//i.test(pathCandidate);
        const isUnprotectedHttp = /^https?:\/\//i.test(pathCandidate) && !/\/api\//i.test(pathCandidate);
        if (!arch || typeof arch !== 'object' || isPublicUpload || isUnprotectedHttp || (!storageKey && !/^\/api\//i.test(pathCandidate))) {
          setErr(
            'public_file_path_forbidden',
            `Archivo protegido en índice ${i} debe usar storageKey o ruta privada /api/ (nunca /uploads/ ni URL pública).`,
          );
        }
      }
      archivosNorm = rawArchivos;
    }
  }

  const retencionRaw = raw.politica_retencion_dias ?? raw.politicaRetencionDias ?? DEFAULT_RETENTION_DAYS;
  const retencionNum = Number(retencionRaw);
  if (!Number.isInteger(retencionNum) || retencionNum < 30 || retencionNum > 3650) {
    setErr('invalid_retention_days', 'politica_retencion_dias debe ser un entero entre 30 y 3650.');
  }

  const estadoPrestacion = cleanStr(raw.estado_prestacion ?? raw.estadoPrestacion ?? 'preparacion') || 'preparacion';
  if (!EXPEDIENTE_PRESTACION_STATES.includes(estadoPrestacion)) {
    setErr('invalid_estado_prestacion', `estado_prestacion inválido: ${estadoPrestacion}`);
  }

  if (errors.length > 0) {
    return { ok: false, code: firstCode || 'validation_error', errors, data: null };
  }

  return {
    ok: true,
    code: null,
    errors: [],
    data: {
      ...(raw.codigo ? { codigo: cleanStr(raw.codigo) } : {}),
      reserva_ref: reservaRef,
      operacion_id: cleanStr(raw.operacion_id ?? raw.operacionId) || null,
      beneficiario_subject_key: beneficiarioKey,
      especialista_asignado_subject_key: especialistaKey,
      asignacion_activa: raw.asignacion_activa !== false && raw.asignacionActiva !== false,
      estado_prestacion: estadoPrestacion,
      asistencia_confirmada: Boolean(raw.asistencia_confirmada ?? raw.asistenciaConfirmada ?? false),
      consumo_unidad_confirmado: Boolean(
        raw.consumo_unidad_confirmado ?? raw.consumoUnidadConfirmado ?? false,
      ),
      competencia_emitida: Boolean(raw.competencia_emitida ?? raw.competenciaEmitida ?? false),
      objetivo_intervencion: objetivo,
      contexto_beneficiario: normalizeText(raw.contexto_beneficiario ?? raw.contextoBeneficiario),
      alcance_intervencion: alcance,
      recursos_previos_json: normalizeArray(raw.recursos_previos_json ?? raw.recursosPreviosJson),
      evidencias_autorizadas_json: evidenciasNorm,
      acuerdos_compartidos_json: normalizeArray(raw.acuerdos_compartidos_json ?? raw.acuerdosCompartidosJson),
      proximos_pasos_json: normalizeArray(raw.proximos_pasos_json ?? raw.proximosPasosJson),
      resultados_seguimiento_json: normalizeArray(
        raw.resultados_seguimiento_json ?? raw.resultadosSeguimientoJson,
      ),
      notas_administrativas: normalizeText(raw.notas_administrativas ?? raw.notasAdministrativas),
      notas_compartidas: normalizeText(raw.notas_compartidas ?? raw.notasCompartidas),
      notas_restringidas: normalizeText(raw.notas_restringidas ?? raw.notasRestringidas),
      indexable_rag: false,
      grabacion_habilitada: grabacionHabilitada,
      consentimiento_grabacion_json: consentimientoNorm,
      politica_retencion_dias: retencionNum,
      archivos_protegidos_json: archivosNorm,
    },
  };
}

/**
 * Proyecta un expediente según la autorización real del actor y separa los 3 canales de notas.
 */
export function projectExpedienteForActor({ expediente, actor = {}, habilitacion = null } = {}) {
  if (!expediente || typeof expediente !== 'object') {
    return {
      allowed: false,
      status: 404,
      code: 'expediente_not_found',
      error: 'Expediente no encontrado.',
      data: null,
    };
  }

  const normalizedAccessTarget = {
    beneficiarioSubjectKey: cleanStr(
      expediente.beneficiario_subject_key ?? expediente.beneficiarioSubjectKey,
    ),
    especialistaAsignadoSubjectKey: cleanStr(
      expediente.especialista_asignado_subject_key ?? expediente.especialistaAsignadoSubjectKey,
    ),
    asignacionActiva: expediente.asignacion_activa ?? expediente.asignacionActiva ?? true,
  };

  const access = canAccessAcompanamientoExpediente({
    actor,
    expediente: normalizedAccessTarget,
    habilitacion,
    action: 'read',
  });

  if (!access.allowed) {
    return {
      allowed: false,
      status: access.status,
      code: access.code,
      error: access.error,
      data: null,
    };
  }

  const archivosProtegidos = Array.isArray(expediente.archivos_protegidos_json)
    ? expediente.archivos_protegidos_json
    : [];

  const basePublicProjection = {
    documentId: cleanStr(expediente.documentId) || null,
    codigo: cleanStr(expediente.codigo) || null,
    reserva_ref: cleanStr(expediente.reserva_ref ?? expediente.reservaRef) || null,
    operacion_id: cleanStr(expediente.operacion_id ?? expediente.operacionId) || null,
    beneficiario_subject_key: normalizedAccessTarget.beneficiarioSubjectKey,
    especialista_asignado_subject_key: normalizedAccessTarget.especialistaAsignadoSubjectKey,
    asignacion_activa: Boolean(normalizedAccessTarget.asignacionActiva),
    estado_prestacion: cleanStr(expediente.estado_prestacion ?? 'preparacion'),
    asistencia_confirmada: Boolean(expediente.asistencia_confirmada),
    consumo_unidad_confirmado: Boolean(expediente.consumo_unidad_confirmado),
    competencia_emitida: Boolean(expediente.competencia_emitida),
    objetivo_intervencion: normalizeText(expediente.objetivo_intervencion),
    contexto_beneficiario: normalizeText(expediente.contexto_beneficiario),
    alcance_intervencion: normalizeText(expediente.alcance_intervencion),
    acuerdos_compartidos_json: normalizeArray(expediente.acuerdos_compartidos_json),
    proximos_pasos_json: normalizeArray(expediente.proximos_pasos_json),
    resultados_seguimiento_json: normalizeArray(expediente.resultados_seguimiento_json),
    notas_compartidas: normalizeText(expediente.notas_compartidas),
    archivos_protegidos_json: archivosProtegidos,
    indexable_rag: false,
    grabacion_habilitada: Boolean(expediente.grabacion_habilitada),
    politica_retencion_dias: Number(expediente.politica_retencion_dias ?? DEFAULT_RETENTION_DAYS),
    recurso: expediente.recurso || null,
    proyecto_usuario: expediente.proyecto_usuario || null,
    hito_proyecto: expediente.hito_proyecto || null,
  };

  if (access.scope === 'beneficiario') {
    return {
      allowed: true,
      status: 200,
      scope: access.scope,
      includePrivateNotes: false,
      data: basePublicProjection,
    };
  }

  const specialistProjection = {
    ...basePublicProjection,
    recursos_previos_json: normalizeArray(expediente.recursos_previos_json),
    evidencias_autorizadas_json: normalizeArray(expediente.evidencias_autorizadas_json),
    notas_administrativas: normalizeText(expediente.notas_administrativas),
    notas_restringidas: normalizeText(expediente.notas_restringidas),
  };

  if (access.scope === 'superadmin_audit') {
    specialistProjection.auditoria_accesos_json = normalizeArray(expediente.auditoria_accesos_json);
  }

  return {
    allowed: true,
    status: 200,
    scope: access.scope,
    includePrivateNotes: true,
    data: specialistProjection,
  };
}

/**
 * Evalúa el cierre pedagógico de una sesión, separando asistencia, consumo de unidad y competencia.
 * Nunca permite emitir competencia por mera asistencia sin evidencia verificada con rúbrica aprobada.
 */
export function evaluateSessionClosure({ expediente = {}, closureInput = {}, now = new Date() } = {}) {
  const input = closureInput && typeof closureInput === 'object' ? closureInput : {};

  const acuerdos = normalizeArray(input.acuerdosCompartidos ?? input.acuerdos_compartidos_json).filter(Boolean);
  const proximosPasos = normalizeArray(input.proximosPasos ?? input.proximos_pasos_json).filter(Boolean);
  const resultados = normalizeArray(input.resultadosSeguimiento ?? input.resultados_seguimiento_json).filter(Boolean);

  if (acuerdos.length === 0 && resultados.length === 0) {
    return {
      ok: false,
      code: 'closure_evidence_missing',
      error: 'El cierre pedagógico requiere registrar acuerdos compartidos o resultados de seguimiento.',
      patch: null,
    };
  }

  const asistenciaConfirmada = Boolean(
    input.asistenciaConfirmada ?? input.asistencia_confirmada ?? expediente.asistencia_confirmada ?? false,
  );
  const consumoUnidadConfirmado = Boolean(
    input.consumoUnidadConfirmado ??
      input.consumo_unidad_confirmado ??
      expediente.consumo_unidad_confirmado ??
      false,
  );

  const emitirCompetencia = Boolean(input.emitirCompetencia ?? input.competencia_emitida ?? false);
  const evidenciaVerificada = input.evidenciaCompetenciaVerificada ?? null;

  if (emitirCompetencia) {
    const hasApprovedEvidence =
      evidenciaVerificada &&
      typeof evidenciaVerificada === 'object' &&
      evidenciaVerificada.aprobada === true &&
      Boolean(cleanStr(evidenciaVerificada.evidenciaId || evidenciaVerificada.documentId));

    if (!hasApprovedEvidence) {
      return {
        ok: false,
        code: 'competency_cannot_be_emitted_by_attendance',
        error:
          'No se puede emitir competencia por asistencia o consumo; se requiere evidencia de aplicación verificada con rúbrica aprobada.',
        patch: null,
      };
    }
  }

  const prevAcuerdos = normalizeArray(expediente.acuerdos_compartidos_json);
  const prevPasos = normalizeArray(expediente.proximos_pasos_json);
  const prevResultados = normalizeArray(expediente.resultados_seguimiento_json);

  const notasAdmin = normalizeText(input.notasAdministrativas ?? input.notas_administrativas);
  const notasCompartidas = normalizeText(input.notasCompartidas ?? input.notas_compartidas);
  const notasRestringidas = normalizeText(input.notasRestringidas ?? input.notas_restringidas);

  const proyectoDocId = cleanStr(input.proyectoUsuarioDocumentId ?? input.proyecto_usuario) || null;
  const hitoDocId = cleanStr(input.hitoProyectoDocumentId ?? input.hito_proyecto) || null;

  const nowIso = now instanceof Date ? now.toISOString() : new Date(now).toISOString();

  return {
    ok: true,
    code: null,
    error: null,
    patch: {
      estado_prestacion: 'cerrada',
      asistencia_confirmada: asistenciaConfirmada,
      consumo_unidad_confirmado: consumoUnidadConfirmado,
      competencia_emitida: emitirCompetencia,
      acuerdos_compartidos_json: [...prevAcuerdos, ...acuerdos],
      proximos_pasos_json: [...prevPasos, ...proximosPasos],
      resultados_seguimiento_json: [
        ...prevResultados,
        ...resultados,
        { tipo: 'cierre_sesion', fecha: nowIso },
      ],
      ...(notasAdmin !== null ? { notas_administrativas: notasAdmin } : {}),
      ...(notasCompartidas !== null ? { notas_compartidas: notasCompartidas } : {}),
      ...(notasRestringidas !== null ? { notas_restringidas: notasRestringidas } : {}),
      ...(proyectoDocId ? { proyecto_usuario: proyectoDocId } : {}),
      ...(hitoDocId ? { hito_proyecto: hitoDocId } : {}),
      indexable_rag: false,
    },
  };
}

/**
 * Garantiza que un expediente de acompañamiento nunca sea indexable en RAG.
 */
export function assertExpedienteNotIndexableInRag(_record) {
  return {
    indexable: false,
    reason: 'private_expediente_rag_forbidden',
  };
}

/**
 * Construye una entrada de auditoría append-only sin secretos ni notas restringidas.
 */
export function buildExpedienteAuditEntry({
  actor = {},
  action = 'read',
  scope = 'unknown',
  reason = null,
  now = new Date(),
} = {}) {
  return {
    fecha: now instanceof Date ? now.toISOString() : new Date(now).toISOString(),
    actor: cleanStr(actor.subjectKey || actor.username) || 'anonimo',
    scope: cleanStr(scope) || 'unknown',
    accion: cleanStr(action) || 'read',
    motivo: cleanStr(reason) || null,
  };
}
