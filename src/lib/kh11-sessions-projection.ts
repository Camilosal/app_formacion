import {
  DEFAULT_MEETING_WINDOW_AFTER_MIN,
  DEFAULT_MEETING_WINDOW_BEFORE_MIN,
  evaluateMeetingLinkAccess,
  extractBeneficiarySessions,
  sanitizeSessionForBeneficiary,
} from './kh11-mi-acompanamiento-core.mjs';
import { callReservasPrepaidBooking } from './kh11-reservas-client';
import { resolveBaseOperacionId } from './kh11-entitlements-core.mjs';
import { strapiFetch } from './strapi';

function buildProviderDirectory(habilitaciones: Array<Record<string, any>>): Map<string, Record<string, any>> {
  const byProv = new Map<string, Record<string, any>>();
  for (const h of Array.isArray(habilitaciones) ? habilitaciones : []) {
    const pid = String(h?.prestador_operativo_id || '').trim();
    if (!pid) continue;
    if (!byProv.has(pid)) {
      byProv.set(pid, {
        specialistSubjectKey: String(h?.especialista_subject_key || '').trim() || null,
        nombre:
          String(h?.perfil_productor?.nombre_publico || h?.perfil_productor?.nombre || h?.codigo || pid).trim(),
      });
    }
  }
  return byProv;
}

/**
 * R1-13: carga proyecciones persistentes del beneficiario desde Reservas + Strapi (derechos y expedientes),
 * exponiendo explícitamente syncStatus='degraded' cuando falla la consulta remota sin ocultar sesiones ni reconciliaciones.
 */
export async function loadBeneficiaryPersistentSessions(input: {
  subjectKey: string;
  derechos: Array<Record<string, any>>;
  habilitaciones: Array<Record<string, any>>;
  now?: Date;
}): Promise<{
  sesiones: Array<Record<string, any>>;
  syncStatus: 'ok' | 'degraded';
  syncError: string | null;
}> {
  const subjectKey = String(input.subjectKey || '').trim();
  const now = input.now || new Date();
  if (!subjectKey) {
    return { sesiones: [], syncStatus: 'ok', syncError: null };
  }

  const byProv = buildProviderDirectory(input.habilitaciones);
  const baseSessions = extractBeneficiarySessions(input.derechos, { subjectKey, now });
  const mergedMap = new Map<string, Record<string, any>>();
  for (const s of baseSessions) {
    const k = String(s.operacionId || s.reservaId || '').trim();
    if (k) mergedMap.set(k, s);
  }

  let syncStatus: 'ok' | 'degraded' = 'ok';
  let syncError: string | null = null;

  let remoteReservations: Array<Record<string, any>> = [];
  try {
    const { httpStatus, data } = await callReservasPrepaidBooking({
      action: 'listar',
      beneficiarioSubjectKey: subjectKey,
    });
    if (httpStatus >= 200 && httpStatus < 300 && data?.ok && Array.isArray(data.reservations)) {
      remoteReservations = data.reservations;
    } else {
      syncStatus = 'degraded';
      syncError = String(data?.error || `Reservas respondió HTTP ${httpStatus}`);
    }
  } catch (err: any) {
    syncStatus = 'degraded';
    syncError = String(err?.message || 'No fue posible consultar tu agenda actualizada.');
  }

  const expedientesRes = await strapiFetch<Record<string, any>>('expedientes-acompanamiento', {
    filters: { beneficiario_subject_key: { $eq: subjectKey } },
    pagination: { pageSize: 100 },
  }).catch(() => ({ data: [] }));

  const expByReservaRef = new Map<string, Record<string, any>>();
  for (const exp of expedientesRes.data || []) {
    const ref = String(exp?.reserva_ref || '').trim();
    if (ref) expByReservaRef.set(ref, exp);
  }

  const derechoById = new Map<string, Record<string, any>>();
  for (const d of input.derechos || []) {
    if (d?.documentId) derechoById.set(String(d.documentId), d);
  }

  // Fusionar reservas persistentes desde Reservas usando el enlace Jitsi y horario de la versión activa
  for (const r of remoteReservations) {
    if (!r || String(r.beneficiario_subject_key || '').trim() !== subjectKey) continue;
    const codigo = String(r.codigo || '').trim();
    const opId = String(r.operacion_id || '').trim();
    const derecho = derechoById.get(String(r.derecho_id || '').trim());
    const provInfo = byProv.get(String(r.prestador_operativo_id || '').trim());
    const exp = expByReservaRef.get(codigo);

    const hasPendingCancelLedger = (() => {
      if (!derecho || !String(r.estado || '').startsWith('cancelada_')) return false;
      const movs = Array.isArray(derecho.movimientos) ? derecho.movimientos : [];
      const hasCancelMov = movs.some(
        (m: any) =>
          String(m?.reserva_ref || '').trim() === codigo &&
          ['restituir', 'penalizar'].includes(String(m?.tipo_movimiento || '').trim()),
      );
      return !hasCancelMov;
    })();

    const acuerdosList = Array.isArray(exp?.acuerdos_compartidos_json) ? [...exp.acuerdos_compartidos_json] : [];
    const notasCompartidas = typeof exp?.notas_compartidas === 'string' ? exp.notas_compartidas.trim() : '';

    const rawSession = {
      reservaId: codigo || String(r.documentId || ''),
      operacionId: opId,
      derechoDocumentId: String(r.derecho_id || '').trim() || null,
      beneficiarioSubjectKey: subjectKey,
      especialistaAsignadoSubjectKey: provInfo?.specialistSubjectKey || null,
      especialistaNombre: provInfo?.nombre || String(r.prestador_operativo_id || 'Especialista asignado'),
      estado: String(r.estado || 'confirmada'),
      reconciliacion_pendiente: hasPendingCancelLedger,
      inicioIso: r.inicio_iso,
      finIso: r.fin_iso,
      modalidad: r.modalidad || 'virtual',
      meetingUrl: r.meeting_url || null,
      versionMonotonica: Number(r.version_monotonica || 1),
      recursoSlug: r.recurso_slug || derecho?.recurso?.slug || null,
      recursoTitulo: derecho?.recurso?.titulo || r.recurso_slug || 'Sesión de acompañamiento',
      acuerdos_compartidos: acuerdosList,
    };

    const sanitized = sanitizeSessionForBeneficiary(rawSession);
    if (!sanitized) continue;
    const meetingAccess = evaluateMeetingLinkAccess({
      actorSubjectKey: subjectKey,
      session: rawSession,
      now,
      windowBeforeMin: DEFAULT_MEETING_WINDOW_BEFORE_MIN,
      windowAfterMin: DEFAULT_MEETING_WINDOW_AFTER_MIN,
    });

    const dedupKey = opId || codigo;
    mergedMap.set(dedupKey, {
      ...sanitized,
      versionMonotonica: rawSession.versionMonotonica,
      notasCompartidas: notasCompartidas || null,
      meetingAccess,
    });
  }

  // Retenciones abiertas en ledger sin confirmación/liberación aún (recuperables tras reinicio)
  for (const d of input.derechos || []) {
    const movs = Array.isArray(d?.movimientos) ? d.movimientos : [];
    const openHolds = new Map<string, Record<string, any>>();
    for (const m of movs) {
      const baseOp = resolveBaseOperacionId(String(m?.operacion_id || ''), m?.metadata_json);
      if (!baseOp) continue;
      if (m?.tipo_movimiento === 'retener') {
        openHolds.set(baseOp, m);
      } else if (m?.tipo_movimiento === 'comprometer' || m?.tipo_movimiento === 'liberar') {
        openHolds.delete(baseOp);
      }
    }
    for (const [baseOp] of openHolds.entries()) {
      if (mergedMap.has(baseOp)) continue;
      mergedMap.set(baseOp, {
        reservaId: null,
        operacionId: baseOp,
        derechoDocumentId: d.documentId || null,
        estado: 'en_revision',
        estadoUi: 'en_revision',
        inicioIso: null,
        finIso: null,
        modalidad: d.recurso?.modalidad_entrega || 'virtual',
        especialistaNombre: null,
        acuerdosCompartidos: [],
        notasCompartidas: null,
        recursoSlug: d.recurso?.slug || null,
        recursoTitulo: d.recurso?.titulo || 'Reserva en verificación',
        meetingAccess: { allowed: false, reason: 'reservation_inactive', url: null },
      });
    }
  }

  const sesiones = Array.from(mergedMap.values()).sort((a, b) => {
    const ta = a?.inicioIso ? Date.parse(String(a.inicioIso)) : 0;
    const tb = b?.inicioIso ? Date.parse(String(b.inicioIso)) : 0;
    return tb - ta;
  });

  return { sesiones, syncStatus, syncError };
}

/**
 * R1-13: carga las reservas asignadas al especialista (incluso antes de crear expediente) desde Reservas.
 */
export async function loadSpecialistAssignedReservations(input: {
  specialistSubjectKey: string;
  prestadorOperativoIdFallback?: string | null;
  expedientes: Array<Record<string, any>>;
  now?: Date;
}): Promise<{
  reservasAsignadas: Array<Record<string, any>>;
  pendientesExpediente: Array<Record<string, any>>;
  syncStatus: 'ok' | 'degraded';
  syncError: string | null;
}> {
  const subjectKey = String(input.specialistSubjectKey || '').trim();
  const now = input.now || new Date();
  if (!subjectKey) {
    return { reservasAsignadas: [], pendientesExpediente: [], syncStatus: 'ok', syncError: null };
  }

  const habRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
    filters: {
      especialista_subject_key: { $eq: subjectKey },
      estado: { $eq: 'activa' },
    },
    populate: ['recurso'],
    pagination: { pageSize: 50 },
  }).catch(() => ({ data: [] }));

  const providerIds = new Set<string>();
  for (const h of habRes.data || []) {
    const pid = String(h?.prestador_operativo_id || '').trim();
    if (pid) providerIds.add(pid);
  }
  if (input.prestadorOperativoIdFallback) {
    const fallbackPid = String(input.prestadorOperativoIdFallback).trim();
    if (fallbackPid) providerIds.add(fallbackPid);
  }

  if (providerIds.size === 0) {
    return { reservasAsignadas: [], pendientesExpediente: [], syncStatus: 'ok', syncError: null };
  }

  let syncStatus: 'ok' | 'degraded' = 'ok';
  let syncError: string | null = null;
  const allRemote: Array<Record<string, any>> = [];

  for (const pid of providerIds) {
    try {
      const { httpStatus, data } = await callReservasPrepaidBooking({
        action: 'listar',
        prestadorOperativoId: pid,
      });
      if (httpStatus >= 200 && httpStatus < 300 && data?.ok && Array.isArray(data.reservations)) {
        allRemote.push(...data.reservations);
      } else {
        syncStatus = 'degraded';
        syncError = String(data?.error || `Reservas respondió HTTP ${httpStatus}`);
      }
    } catch (err: any) {
      syncStatus = 'degraded';
      syncError = String(err?.message || 'Error consultando reservas asignadas del especialista.');
    }
  }

  const existingRefs = new Set(
    (input.expedientes || []).map((e) => String(e?.reserva_ref || '').trim()).filter(Boolean),
  );

  const dedup = new Map<string, Record<string, any>>();
  for (const r of allRemote) {
    const codigo = String(r?.codigo || '').trim();
    if (!codigo) continue;
    const meetingAccess = evaluateMeetingLinkAccess({
      actorSubjectKey: subjectKey,
      session: {
        beneficiarioSubjectKey: r.beneficiario_subject_key,
        especialistaAsignadoSubjectKey: subjectKey,
        estado: r.estado,
        inicioIso: r.inicio_iso,
        finIso: r.fin_iso,
        meetingUrl: r.meeting_url || null,
      },
      now,
      windowBeforeMin: DEFAULT_MEETING_WINDOW_BEFORE_MIN,
      windowAfterMin: DEFAULT_MEETING_WINDOW_AFTER_MIN,
    });

    dedup.set(codigo, {
      codigo,
      operacionId: r.operacion_id || null,
      derechoId: r.derecho_id || null,
      beneficiarioSubjectKey: r.beneficiario_subject_key || null,
      prestadorOperativoId: r.prestador_operativo_id || null,
      recursoSlug: r.recurso_slug || null,
      inicioIso: r.inicio_iso || null,
      finIso: r.fin_iso || null,
      modalidad: r.modalidad || 'virtual',
      estado: r.estado || 'confirmada',
      versionMonotonica: Number(r.version_monotonica || 1),
      tieneExpediente: existingRefs.has(codigo),
      meetingAccess,
    });
  }

  const reservasAsignadas = Array.from(dedup.values()).sort((a, b) => {
    const ta = a.inicioIso ? Date.parse(String(a.inicioIso)) : 0;
    const tb = b.inicioIso ? Date.parse(String(b.inicioIso)) : 0;
    return tb - ta;
  });
  const pendientesExpediente = reservasAsignadas.filter((r) => !r.tieneExpediente);

  return { reservasAsignadas, pendientesExpediente, syncStatus, syncError };
}
