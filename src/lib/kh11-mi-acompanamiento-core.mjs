import { randomBytes } from 'node:crypto';
import { reconcileEntitlementBalance } from './kh11-entitlements-core.mjs';
import { evaluateHabilitacionEligibility } from './kh11-specialists-core.mjs';

export const DEFAULT_MEETING_WINDOW_BEFORE_MIN = 15;
export const DEFAULT_MEETING_WINDOW_AFTER_MIN = 30;
export const ACTIVE_MEETING_STATES = ['confirmada', 'reprogramada'];
export const DEFAULT_JITSI_BASE_URL = 'https://meet.jit.si';
const VIRTUAL_MEETING_MODALITIES = new Set(['virtual', 'hibrido', 'hibrida']);
const JITSI_SAFE_HASH =
  'config.startWithAudioMuted=true&config.startWithVideoMuted=true&config.disableDeepLinking=true&config.fileRecordingsEnabled=false&config.liveStreamingEnabled=false';

function cleanStr(val) {
  return typeof val === 'string' ? val.trim() : val == null ? '' : String(val).trim();
}

function normalizeIso(val) {
  const raw = cleanStr(val);
  if (!raw) return null;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function normalizeSharedAgreements(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object') {
          const text = cleanStr(item.texto || item.acuerdo || item.descripcion || item.titulo);
          const fecha = cleanStr(item.fecha || item.createdAt);
          return text ? (fecha ? `${fecha}: ${text}` : text) : '';
        }
        return '';
      })
      .filter(Boolean);
  }
  const single = cleanStr(raw);
  return single ? [single] : [];
}

function buildAcquisitionKey(derecho, index) {
  const ordenId = cleanStr(derecho?.orden_id || derecho?.ordenId);
  const lineaId = cleanStr(derecho?.linea_id || derecho?.lineaId);
  const componenteId = cleanStr(derecho?.componente_id || derecho?.componenteId);
  if (ordenId && lineaId && componenteId) {
    return `${ordenId}|${lineaId}|${componenteId}`;
  }
  const fallback = cleanStr(derecho?.origin_key || derecho?.documentId || derecho?.codigo);
  return fallback || `adq-${index}`;
}

function extractSubtipo(recurso) {
  if (!recurso || typeof recurso !== 'object') return null;
  const acomp = recurso.acompanamiento_json;
  if (acomp && typeof acomp === 'object') {
    return cleanStr(acomp.subtipo) || null;
  }
  return cleanStr(recurso.subtipo) || null;
}

/**
 * Agrupa derechos de acompañamiento estrictamente por adquisición para el beneficiario autenticado,
 * reconciliando saldos y preservando la visibilidad independiente de la concesión de contenido.
 */
export function groupEntitlementsByAcquisition(derechos, { subjectKey, now = new Date() } = {}) {
  const actorKey = cleanStr(subjectKey);
  if (!actorKey || !Array.isArray(derechos)) {
    return [];
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const safeNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const tarjetas = [];

  for (let i = 0; i < derechos.length; i += 1) {
    const derecho = derechos[i];
    if (!derecho || typeof derecho !== 'object') continue;

    const ownerKey = cleanStr(derecho.beneficiario_subject_key || derecho.beneficiarioSubjectKey);
    if (!ownerKey || ownerKey !== actorKey) continue;

    const movimientos = Array.isArray(derecho.movimientos)
      ? [...derecho.movimientos].sort((a, b) => {
          const ta = a?.createdAt ? Date.parse(String(a.createdAt)) : 0;
          const tb = b?.createdAt ? Date.parse(String(b.createdAt)) : 0;
          return (Number.isFinite(ta) ? ta : 0) - (Number.isFinite(tb) ? tb : 0);
        })
      : [];
    const reconciliation = reconcileEntitlementBalance(derecho, movimientos);
    const actual = reconciliation.actual;

    const vigenciaDesde = normalizeIso(derecho.vigencia_desde || derecho.vigenciaDesde);
    const vigenciaHasta = normalizeIso(derecho.vigencia_hasta || derecho.vigenciaHasta);
    const expiradoPorFecha = vigenciaHasta ? Date.parse(vigenciaHasta) <= safeNowMs : false;
    const estadoRaw = cleanStr(derecho.estado || 'activo');
    const expirado = estadoRaw === 'expirado' || expiradoPorFecha;

    const hasPendingReview =
      estadoRaw === 'en_revision' ||
      derecho.reconciliacion_pendiente === true ||
      derecho.reconciliacionPendiente === true ||
      !reconciliation.ok;

    const recursoRaw = derecho.recurso && typeof derecho.recurso === 'object' ? derecho.recurso : null;
    const recursoSlug = cleanStr(recursoRaw?.slug) || null;
    const recurso = recursoRaw
      ? {
          documentId: cleanStr(recursoRaw.documentId) || null,
          slug: recursoSlug,
          titulo: cleanStr(recursoRaw.titulo) || 'Acompañamiento',
          subtipo: extractSubtipo(recursoRaw),
        }
      : null;

    const concesionRaw =
      derecho.concesion_acceso && typeof derecho.concesion_acceso === 'object'
        ? derecho.concesion_acceso
        : null;

    const concesionIndependiente = concesionRaw
      ? (() => {
          const concEstado = cleanStr(concesionRaw.estado || 'activo');
          const concExpira = normalizeIso(
            concesionRaw.expira_at ?? concesionRaw.vigencia_hasta ?? concesionRaw.expira_en,
          );
          const concActiveState = concEstado === 'activo' || concEstado === 'activa';
          const concNotExpired = !concExpira || Date.parse(concExpira) > safeNowMs;
          return {
            documentId: cleanStr(concesionRaw.documentId) || null,
            estado: concEstado,
            preservada: concActiveState && concNotExpired,
            rutaContenido: recursoSlug ? `/p/${recursoSlug}` : '/mi-aprendizaje',
          };
        })()
      : null;

    const ordenId = cleanStr(derecho.orden_id || derecho.ordenId);
    const lineaId = cleanStr(derecho.linea_id || derecho.lineaId);
    const componenteId = cleanStr(derecho.componente_id || derecho.componenteId);

    tarjetas.push({
      adquisicionKey: buildAcquisitionKey(derecho, i),
      derechoDocumentId: cleanStr(derecho.documentId) || null,
      codigo: cleanStr(derecho.codigo) || null,
      origen: cleanStr(derecho.origen) || null,
      tipoDerecho: cleanStr(derecho.tipo_derecho || derecho.tipoDerecho) || 'sesion_individual',
      ordenId,
      lineaId,
      componenteId,
      estado: estadoRaw,
      recurso,
      saldos: {
        disponibles: actual.disponibles,
        retenidas: actual.retenidas,
        comprometidas: actual.comprometidas,
        consumidas: actual.consumidas,
        penalizadas: actual.penalizadas,
        revocadas: actual.revocadas,
        expiradas: actual.expiradas,
        total: actual.otorgadas,
      },
      vigenciaDesde,
      vigenciaHasta,
      expirado,
      estadoReconciliacion: hasPendingReview ? 'en_revision' : 'ok',
      discrepancias: reconciliation.discrepancies,
      concesionIndependiente,
    });
  }

  return tarjetas;
}

/**
 * Sanitiza una sesión de acompañamiento para exposición al beneficiario.
 * Elimina notas privadas del especialista y metadatos internos; marca en_revision si aplica.
 */
export function sanitizeSessionForBeneficiary(session) {
  if (!session || typeof session !== 'object') {
    return null;
  }

  const estado = cleanStr(session.estado || 'pendiente');
  const reconciliacionPendiente =
    session.reconciliacion_pendiente === true ||
    session.reconciliacionPendiente === true ||
    estado === 'pendiente_conciliacion' ||
    estado === 'en_revision';

  const acuerdosCompartidos = normalizeSharedAgreements(
    session.acuerdos_compartidos ?? session.acuerdosCompartidos,
  );

  return {
    reservaId: cleanStr(session.reservaId || session.reserva_id || session.documentId) || null,
    operacionId: cleanStr(session.operacionId || session.operacion_id) || null,
    derechoDocumentId: cleanStr(session.derechoDocumentId || session.derecho_document_id) || null,
    estado,
    estadoUi: reconciliacionPendiente ? 'en_revision' : estado,
    inicioIso: normalizeIso(session.inicioIso || session.inicio_iso),
    finIso: normalizeIso(session.finIso || session.fin_iso),
    modalidad: cleanStr(session.modalidad) || null,
    especialistaNombre: cleanStr(session.especialistaNombre || session.especialista_nombre) || null,
    acuerdosCompartidos,
    recursoSlug: cleanStr(session.recursoSlug || session.recurso_slug) || null,
    recursoTitulo: cleanStr(session.recursoTitulo || session.recurso_titulo) || null,
  };
}

/**
 * Evalúa si un actor autenticado puede ver/acceder al enlace de reunión síncrona.
 * Exige: participante autorizado + reserva activa (no cancelada/revocada/no_show) + ventana horaria.
 */
export function evaluateMeetingLinkAccess({
  actorSubjectKey,
  session,
  now = new Date(),
  windowBeforeMin = DEFAULT_MEETING_WINDOW_BEFORE_MIN,
  windowAfterMin = DEFAULT_MEETING_WINDOW_AFTER_MIN,
} = {}) {
  const actor = cleanStr(actorSubjectKey);
  if (!actor || !session || typeof session !== 'object') {
    return { allowed: false, reason: 'unauthorized', url: null };
  }

  const beneficiaryKey = cleanStr(session.beneficiarioSubjectKey || session.beneficiario_subject_key);
  const specialistKey = cleanStr(
    session.especialistaAsignadoSubjectKey || session.especialista_asignado_subject_key,
  );

  const isParticipant =
    (beneficiaryKey && actor === beneficiaryKey) ||
    (specialistKey && actor === specialistKey);

  if (!isParticipant) {
    return { allowed: false, reason: 'unauthorized', url: null };
  }

  const estado = cleanStr(session.estado);
  const reconciliacionPendiente =
    session.reconciliacion_pendiente === true || session.reconciliacionPendiente === true;

  if (!ACTIVE_MEETING_STATES.includes(estado) || reconciliacionPendiente) {
    return { allowed: false, reason: 'reservation_inactive', url: null };
  }

  const rawUrl = cleanStr(session.meetingUrl || session.meeting_url);
  if (!rawUrl) {
    return { allowed: false, reason: 'missing_link', url: null };
  }

  let validatedUrl = null;
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:') {
      validatedUrl = parsed.toString();
    }
  } catch {
    validatedUrl = null;
  }

  if (!validatedUrl) {
    return { allowed: false, reason: 'missing_link', url: null };
  }

  const startMs = Date.parse(cleanStr(session.inicioIso || session.inicio_iso));
  const endMs = Date.parse(cleanStr(session.finIso || session.fin_iso));
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();

  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || !Number.isFinite(nowMs)) {
    return { allowed: false, reason: 'outside_time_window', url: null };
  }

  const beforeMs = Math.max(0, Number(windowBeforeMin)) * 60_000;
  const afterMs = Math.max(0, Number(windowAfterMin)) * 60_000;
  const opensAtMs = startMs - beforeMs;
  const closesAtMs = endMs + afterMs;

  if (nowMs < opensAtMs) {
    return {
      allowed: false,
      reason: 'before_window',
      url: null,
      opensAtIso: new Date(opensAtMs).toISOString(),
    };
  }

  if (nowMs > closesAtMs) {
    return { allowed: false, reason: 'after_window', url: null };
  }

  return {
    allowed: true,
    reason: 'ok',
    url: validatedUrl,
  };
}

/**
 * Extrae, sanitiza y evalúa el acceso de reunión para las sesiones asociadas a los derechos
 * de un beneficiario autenticado, sin duplicar lógica entre API y página SSR.
 */
export function extractBeneficiarySessions(
  derechos,
  {
    subjectKey,
    now = new Date(),
    windowBeforeMin = DEFAULT_MEETING_WINDOW_BEFORE_MIN,
    windowAfterMin = DEFAULT_MEETING_WINDOW_AFTER_MIN,
  } = {},
) {
  const actorKey = cleanStr(subjectKey);
  if (!actorKey || !Array.isArray(derechos)) return [];

  const sessionsByKey = new Map();

  for (const derecho of derechos) {
    if (!derecho || typeof derecho !== 'object') continue;
    const ownerKey = cleanStr(derecho.beneficiario_subject_key || derecho.beneficiarioSubjectKey);
    if (!ownerKey || ownerKey !== actorKey) continue;

    const recurso = derecho.recurso && typeof derecho.recurso === 'object' ? derecho.recurso : {};
    const frozenSesiones = Array.isArray(derecho.condiciones_congeladas_json?.sesiones)
      ? derecho.condiciones_congeladas_json.sesiones
      : Array.isArray(derecho.metadata_json?.sesiones)
        ? derecho.metadata_json.sesiones
        : [];

    const movementSesiones = Array.isArray(derecho.movimientos)
      ? derecho.movimientos
          .map((m) => m?.metadata_json?.sesion || (m?.metadata_json?.reservaId || m?.metadata_json?.reserva_id ? m.metadata_json : null))
          .filter(Boolean)
      : [];

    for (const raw of [...frozenSesiones, ...movementSesiones]) {
      if (!raw || typeof raw !== 'object') continue;
      const merged = {
        ...raw,
        beneficiarioSubjectKey: cleanStr(raw.beneficiarioSubjectKey || raw.beneficiario_subject_key || ownerKey),
        derechoDocumentId: cleanStr(raw.derechoDocumentId || raw.derecho_document_id || derecho.documentId) || null,
        recursoSlug: cleanStr(raw.recursoSlug || raw.recurso_slug || recurso.slug) || null,
        recursoTitulo: cleanStr(raw.recursoTitulo || raw.recurso_titulo || recurso.titulo) || null,
      };
      const sanitized = sanitizeSessionForBeneficiary(merged);
      if (!sanitized) continue;
      const meetingAccess = evaluateMeetingLinkAccess({
        actorSubjectKey: actorKey,
        session: merged,
        now,
        windowBeforeMin,
        windowAfterMin,
      });
      const dedupKey = sanitized.operacionId || sanitized.reservaId || `${sanitized.derechoDocumentId || 'd'}-${sessionsByKey.size}`;
      sessionsByKey.set(dedupKey, {
        ...sanitized,
        meetingAccess,
      });
    }
  }

  return Array.from(sessionsByKey.values());
}

/**
 * Filtra y proyecta especialistas activos elegibles para agendar un derecho de acompañamiento.
 */
export function extractEligibleSpecialistsForEntitlement(
  habilitaciones = [],
  { recursoId = null, subtipo = null, modalidad = null, now = new Date() } = {},
) {
  if (!Array.isArray(habilitaciones)) return [];
  const byProvider = new Map();

  for (const hab of habilitaciones) {
    const check = evaluateHabilitacionEligibility(hab, { recursoId, subtipo, modalidad, now });
    if (!check.eligible) continue;

    const prestadorId = cleanStr(hab.prestador_operativo_id);
    const subjectKey = cleanStr(hab.especialista_subject_key);
    if (!prestadorId || !subjectKey) continue;

    if (!byProvider.has(prestadorId)) {
      byProvider.set(prestadorId, {
        documentId: cleanStr(hab.documentId) || null,
        codigo: cleanStr(hab.codigo) || null,
        prestadorOperativoId: prestadorId,
        especialistaSubjectKey: subjectKey,
        nombre:
          cleanStr(hab.perfil_productor?.nombre_publico || hab.perfil_productor?.nombre || hab.codigo) ||
          prestadorId,
        zonaHoraria: cleanStr(hab.zona_horaria || 'America/Bogota'),
        modalidades: Array.isArray(hab.modalidades_habilitadas_json) ? hab.modalidades_habilitadas_json : [],
        subtipos: Array.isArray(hab.subtipos_habilitados_json) ? hab.subtipos_habilitados_json : [],
      });
    }
  }

  return Array.from(byProvider.values());
}

/**
 * Construye una sala Jitsi opaca con alta entropía sin PII y grabación deshabilitada por defecto.
 * Rechaza bases no HTTPS; solo genera URL en modalidades síncronas virtuales/híbridas.
 */
export function buildOpaqueJitsiMeetingUrl({
  modalidad = 'virtual',
  baseUrl = process.env.KH11_MEETING_BASE_URL || DEFAULT_JITSI_BASE_URL,
  roomToken = null,
} = {}) {
  const mod = cleanStr(modalidad || 'virtual').toLowerCase();
  if (!VIRTUAL_MEETING_MODALITIES.has(mod)) {
    return { provider: null, url: null, reason: 'non_virtual_modality' };
  }

  let safeBase = '';
  try {
    const parsed = new URL(cleanStr(baseUrl));
    if (parsed.protocol !== 'https:') {
      return { provider: null, url: null, reason: 'insecure_meeting_base_url' };
    }
    safeBase = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
  } catch {
    return { provider: null, url: null, reason: 'invalid_meeting_base_url' };
  }

  const rawToken = cleanStr(roomToken) || `iwage-acomp-${randomBytes(16).toString('hex')}`;
  const safeToken = rawToken.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safeToken || safeToken.length < 16) {
    return { provider: null, url: null, reason: 'low_entropy_room_token' };
  }

  return {
    provider: 'jitsi',
    url: `${safeBase}/${safeToken}#${JITSI_SAFE_HASH}`,
    reason: 'ok',
  };
}

/**
 * Construye payload de notificación sin datos sensibles ni enlaces directos a Jitsi (KH-11.7.04).
 * El participante accede únicamente mediante su sesión en /mi-aprendizaje/acompanamiento.
 */
export function buildSafeSessionNotificationPayload({
  portalBaseUrl = process.env.APP_URL || 'https://formacion.iwage.co',
  recursoTitulo = 'Acompañamiento especializado',
  inicioIso = null,
  finIso = null,
  estado = 'confirmada',
  zonaHoraria = 'America/Bogota',
} = {}) {
  const cleanPortal = cleanStr(portalBaseUrl).replace(/\/+$/, '') || 'https://formacion.iwage.co';
  const actionUrl = `${cleanPortal}/mi-aprendizaje/acompanamiento`;
  const cleanEstado = cleanStr(estado || 'confirmada');
  const titulo = cleanStr(recursoTitulo) || 'Acompañamiento especializado';

  return {
    subject: `Actualización de encuentro (${cleanEstado}) · ${titulo}`,
    actionUrl,
    containsDirectMeetingUrl: false,
    estado: cleanEstado,
    inicioIso: normalizeIso(inicioIso),
    finIso: normalizeIso(finIso),
    zonaHoraria: cleanStr(zonaHoraria || 'America/Bogota'),
    bodyText:
      `Tu sesión de "${titulo}" está en estado "${cleanEstado}". ` +
      `Para consultar horarios, acuerdos compartidos o ingresar en la ventana habilitada, entra a tu portal: ${actionUrl}`,
  };
}
