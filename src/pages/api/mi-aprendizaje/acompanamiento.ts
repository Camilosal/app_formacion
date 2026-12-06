import type { APIRoute } from 'astro';
import { randomUUID } from 'node:crypto';
import { isKh11FlagEnabled } from '../../../lib/kh-domain-core.mjs';
import {
  evaluateCancellationPolicy,
  executePrepaidBookingSaga,
  reconcileUncertainBooking,
} from '../../../lib/kh11-booking-saga.mjs';
import { resolveBaseOperacionId } from '../../../lib/kh11-entitlements-core.mjs';
import {
  extractEligibleSpecialistsForEntitlement,
  groupEntitlementsByAcquisition,
} from '../../../lib/kh11-mi-acompanamiento-core.mjs';
import { callReservasPrepaidBooking } from '../../../lib/kh11-reservas-client';
import { loadBeneficiaryPersistentSessions } from '../../../lib/kh11-sessions-projection';
import { evaluateHabilitacionEligibility } from '../../../lib/kh11-specialists-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiAction, strapiFetch, strapiFetchOne } from '../../../lib/strapi';

const ALLOWED_BOOKING_ACTIONS = new Set(['reservar', 'reprogramar', 'cancelar', 'reconciliar']);
const WEEKDAY_MAP: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function cleanSubjectKey(session: { subjectKey?: string | null } | null): string {
  return typeof session?.subjectKey === 'string' ? session.subjectKey.trim() : '';
}

function parseStrapiHttpError(err: any): { status: number; code: string; error: string } {
  const msg = String(err?.message || '');
  const match = msg.match(/HTTP\s+(4\d\d|5\d\d):\s*(.*)$/s);
  if (match) {
    const status = Number(match[1]);
    try {
      const parsed = JSON.parse(match[2]);
      return {
        status,
        code: String(parsed?.code || 'strapi_error'),
        error: String(parsed?.error || match[2] || msg),
      };
    } catch {
      return { status, code: 'strapi_error', error: match[2] || msg };
    }
  }
  return { status: 500, code: 'strapi_error', error: msg || 'Error operando ledger.' };
}

function validateDerechoValidity(
  derecho: Record<string, any>,
  nowMs: number,
): { ok: true } | { ok: false; status: number; code: string; error: string } {
  const estado = String(derecho.estado || 'activo').trim();
  if (estado !== 'activo') {
    return {
      ok: false,
      status: 409,
      code: `entitlement_${estado}`,
      error: `El derecho se encuentra en estado ${estado} y no admite nuevas operaciones.`,
    };
  }
  if (derecho.vigencia_desde) {
    const fromMs = Date.parse(String(derecho.vigencia_desde));
    if (!Number.isFinite(fromMs) || nowMs < fromMs) {
      return {
        ok: false,
        status: 409,
        code: 'entitlement_not_yet_valid',
        error: 'El derecho aún no entra en vigencia.',
      };
    }
  }
  if (derecho.vigencia_hasta) {
    const untilMs = Date.parse(String(derecho.vigencia_hasta));
    if (!Number.isFinite(untilMs) || nowMs >= untilMs) {
      return {
        ok: false,
        status: 409,
        code: 'entitlement_expired',
        error: 'El derecho ha expirado.',
      };
    }
  }
  return { ok: true };
}

function hasHoldInMovements(movimientos: Array<Record<string, any>>, operacionId: string): boolean {
  const baseTarget = resolveBaseOperacionId(operacionId);
  const holdTarget = baseTarget ? `${baseTarget}:hold` : '';
  return movimientos.some((m) => {
    if (String(m?.tipo_movimiento || '').trim() !== 'retener') return false;
    const mOp = String(m?.operacion_id || '').trim();
    const mBase = resolveBaseOperacionId(mOp, m?.metadata_json);
    return mOp === holdTarget || mOp === operacionId || (Boolean(baseTarget) && mBase === baseTarget);
  });
}

function inspectReservationCommitment(movimientos: Array<Record<string, any>>, codigo: string) {
  let committed = 0;
  let consumed = 0;
  let penalized = 0;
  let restored = 0;
  for (const m of movimientos) {
    if (String(m?.reserva_ref || '').trim() !== codigo) continue;
    const tipo = String(m?.tipo_movimiento || '').trim();
    const qty = Number(m?.cantidad ?? 0);
    if (tipo === 'comprometer') committed += qty;
    else if (tipo === 'consumir') consumed += qty;
    else if (tipo === 'penalizar') penalized += qty;
    else if (tipo === 'restituir') restored += qty;
  }
  return {
    committed,
    consumed,
    penalized,
    restored,
    openCommitted: committed - consumed - penalized - restored,
  };
}

function getLocalParts(ms: number, timeZone: string) {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const parts: Record<string, string> = {};
  for (const p of fmt.formatToParts(new Date(ms))) {
    parts[p.type] = p.value;
  }
  const hour = parts.hour === '24' ? '00' : parts.hour;
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    weekday: WEEKDAY_MAP[parts.weekday] || 0,
    hhmm: `${hour}:${parts.minute}`,
  };
}

function checkSpecialistAvailability(
  startMs: number,
  endMs: number,
  capacidadJson: Record<string, any> | null | undefined,
  zonaFallback: string,
): { ok: true } | { ok: false; code: string; error: string } {
  const tz = String(capacidadJson?.zona_horaria || zonaFallback || 'America/Bogota').trim();
  const s = getLocalParts(startMs, tz);
  const e = getLocalParts(endMs, tz);

  // 1. Bloqueos explícitos de agenda del especialista
  const bloqueos = Array.isArray(capacidadJson?.bloqueos) ? capacidadJson.bloqueos : [];
  for (const blq of bloqueos) {
    const bStart = Date.parse(String(blq?.inicio_iso || blq?.inicioIso || ''));
    const bEnd = Date.parse(String(blq?.fin_iso || blq?.finIso || ''));
    if (Number.isFinite(bStart) && Number.isFinite(bEnd) && startMs < bEnd && endMs > bStart) {
      return {
        ok: false,
        code: 'specialist_blocked_slot',
        error: 'El especialista bloqueó esa franja horaria y no admite reservas en ese intervalo.',
      };
    }
  }

  // 2. Excepciones puntuales por fecha (ej. día no disponible o horario extraordinario)
  const excepciones = Array.isArray(capacidadJson?.excepciones) ? capacidadJson.excepciones : [];
  const dayException = excepciones.find((ex: any) => String(ex?.fecha || '').trim() === s.dateKey);
  if (dayException) {
    if (dayException.disponible === false) {
      return {
        ok: false,
        code: 'outside_specialist_availability',
        error: 'El especialista registró una excepción de no disponibilidad en esa fecha.',
      };
    }
    const exHi = String(dayException.hora_inicio || '').trim();
    const exHf = String(dayException.hora_fin || '').trim();
    if (exHi && exHf && (s.dateKey !== e.dateKey || s.hhmm < exHi || e.hhmm > exHf)) {
      return {
        ok: false,
        code: 'outside_specialist_availability',
        error: 'La franja elegida excede el horario especial habilitado para esa fecha.',
      };
    }
    return { ok: true };
  }

  // 3. Bloques semanales regulares
  const blocks = Array.isArray(capacidadJson?.bloques_disponibilidad)
    ? capacidadJson.bloques_disponibilidad
    : [];
  if (blocks.length === 0) return { ok: true };
  if (s.dateKey !== e.dateKey) {
    return {
      ok: false,
      code: 'outside_specialist_availability',
      error: 'La sesión debe iniciar y finalizar dentro del mismo día habilitado.',
    };
  }
  const matchesBlock = blocks.some((b: any) => {
    const dia = Number(b?.dia_semana);
    const hi = String(b?.hora_inicio || '').trim();
    const hf = String(b?.hora_fin || '').trim();
    return dia === s.weekday && Boolean(hi) && Boolean(hf) && s.hhmm >= hi && e.hhmm <= hf;
  });
  if (!matchesBlock) {
    return {
      ok: false,
      code: 'outside_specialist_availability',
      error: 'La franja elegida está fuera de los bloques de disponibilidad del especialista.',
    };
  }
  return { ok: true };
}

function getAllowedModalitiesForResource(recurso: Record<string, any> | null | undefined): string[] {
  if (!recurso) return [];
  const modList = Array.isArray(recurso.acompanamiento_json?.modalidades)
    ? recurso.acompanamiento_json.modalidades.map((m: unknown) => String(m).trim().toLowerCase()).filter(Boolean)
    : [];
  if (modList.length > 0) return modList;
  const single = String(recurso.modalidad_entrega || '').trim().toLowerCase();
  if (!single || single === 'hibrido' || single === 'hibrida') return [];
  return [single];
}

async function resolveEligibleSpecialist(input: {
  prestadorOperativoId: string;
  recurso: Record<string, any> | null | undefined;
  modalidad: string;
  now: Date;
}): Promise<{ ok: true; habilitacion: Record<string, any> } | { ok: false; code: string; error: string }> {
  const habRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
    filters: {
      prestador_operativo_id: { $eq: input.prestadorOperativoId },
      estado: { $eq: 'activa' },
    },
    populate: ['recurso'],
    pagination: { pageSize: 20 },
  });
  const list = habRes.data || [];
  const recursoId = input.recurso?.documentId || null;
  const subtipo = input.recurso?.acompanamiento_json?.subtipo || input.recurso?.subtipo || null;

  for (const hab of list) {
    const check = evaluateHabilitacionEligibility(hab, {
      recursoId,
      subtipo,
      modalidad: input.modalidad,
      now: input.now,
    });
    if (check.eligible) {
      return { ok: true, habilitacion: hab };
    }
  }

  return {
    ok: false,
    code: 'specialist_not_eligible',
    error: 'El especialista seleccionado no está habilitado para este servicio, modalidad o vigencia.',
  };
}

async function operateDerechoMovement(input: {
  derechoDocumentId: string;
  operacionId: string;
  tipoMovimiento: string;
  cantidad?: number;
  reservaRef?: string | null;
  motivo?: string;
  metadataJson?: Record<string, any> | null;
}): Promise<{ ok: boolean; code?: string; error?: string; result?: Record<string, any> }> {
  try {
    const result = await strapiAction<Record<string, any>>('derechos-acompanamiento/operar', 'POST', {
      derechoDocumentId: input.derechoDocumentId,
      operacionId: input.operacionId,
      tipoMovimiento: input.tipoMovimiento,
      cantidad: input.cantidad ?? 1,
      ...(input.reservaRef ? { reservaRef: input.reservaRef } : {}),
      ...(input.motivo ? { motivo: input.motivo } : {}),
      ...(input.metadataJson ? { metadataJson: input.metadataJson } : {}),
    });
    return { ok: true, result };
  } catch (err: any) {
    const parsed = parseStrapiHttpError(err);
    return { ok: false, code: parsed.code, error: parsed.error };
  }
}

export const GET: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  const subjectKey = cleanSubjectKey(session);
  if (!session || !subjectKey) {
    return json({ ok: false, error: 'No autorizado' }, 401);
  }

  try {
    const [res, habRes] = await Promise.all([
      strapiFetch<Record<string, any>>('derechos-acompanamiento', {
        filters: {
          beneficiario_subject_key: { $eq: subjectKey },
        },
        populate: ['recurso', 'concesion_acceso', 'movimientos'],
        sort: ['createdAt:desc'],
        pagination: { pageSize: 100 },
      }),
      strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
        filters: { estado: { $eq: 'activa' } },
        populate: ['recurso', 'perfil_productor'],
        pagination: { pageSize: 100 },
      }).catch(() => ({ data: [] })),
    ]);

    const derechos = res.data || [];
    const habilitaciones = habRes.data || [];
    const now = new Date();
    const adquisiciones = groupEntitlementsByAcquisition(derechos, { subjectKey, now });
    const projected = await loadBeneficiaryPersistentSessions({
      subjectKey,
      derechos,
      habilitaciones,
      now,
    });
    const sesiones = projected.sesiones;

    const especialistasPorRecurso: Record<string, Array<Record<string, any>>> = {};
    for (const card of adquisiciones) {
      if (card.derechoDocumentId) {
        especialistasPorRecurso[card.derechoDocumentId] = extractEligibleSpecialistsForEntitlement(
          habilitaciones,
          {
            recursoId: card.recurso?.documentId || null,
            subtipo: card.recurso?.subtipo || null,
            now,
          },
        );
      }
    }

    return json({
      ok: true,
      bookingEnabled: isKh11FlagEnabled('KH11_BOOKING_ENABLED'),
      syncStatus: projected.syncStatus,
      ...(projected.syncError ? { syncError: projected.syncError } : {}),
      adquisiciones,
      sesiones,
      especialistasPorRecurso,
    });
  } catch (err: any) {
    return json(
      { ok: false, error: err?.message || 'Error consultando acompañamientos.' },
      500,
    );
  }
};

export const POST: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  const subjectKey = cleanSubjectKey(session);
  if (!session || !subjectKey) {
    return json({ ok: false, error: 'No autorizado' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || '').trim();
  const derechoDocumentId = String(body.derechoDocumentId || '').trim();

  if (!ALLOWED_BOOKING_ACTIONS.has(action)) {
    return json({ ok: false, error: 'Acción de acompañamiento no válida.' }, 400);
  }
  if (!derechoDocumentId) {
    return json({ ok: false, error: 'derechoDocumentId es obligatorio.' }, 400);
  }

  try {
    const derechoRes = await strapiFetchOne<Record<string, any>>(
      'derechos-acompanamiento',
      derechoDocumentId,
      { populate: ['recurso', 'movimientos'] },
    );
    const derecho = derechoRes?.data;
    if (!derecho) {
      return json({ ok: false, error: 'Derecho de acompañamiento no encontrado.' }, 404);
    }

    const ownerKey = String(derecho.beneficiario_subject_key || '').trim();
    if (!ownerKey || ownerKey !== subjectKey) {
      return json(
        { ok: false, error: 'No tienes permisos sobre este derecho de acompañamiento.' },
        403,
      );
    }

    if (!isKh11FlagEnabled('KH11_BOOKING_ENABLED')) {
      return json(
        {
          ok: false,
          error: 'kh11_booking_disabled',
          message: 'El agendamiento de acompañamientos está deshabilitado en este entorno.',
        },
        409,
      );
    }

    const now = new Date();
    const nowMs = now.getTime();
    const movimientos: Array<Record<string, any>> = Array.isArray(derecho.movimientos)
      ? derecho.movimientos
      : [];
    const recursoSlug = String(derecho.recurso?.slug || 'acompanamiento').trim();
    const modalidadReserva =
      String(body.modalidad || derecho.recurso?.modalidad_entrega || 'virtual')
        .trim()
        .toLowerCase() || 'virtual';
    const expectedDurMin = Number(
      derecho.condiciones_congeladas_json?.duracion_minutos ??
        derecho.recurso?.acompanamiento_json?.duracion_minutos ??
        0,
    );
    const minNoticeHours = Number(derecho.condiciones_congeladas_json?.min_notice_hours ?? 24);

    if (action === 'reservar') {
      const valCheck = validateDerechoValidity(derecho, nowMs);
      if (!valCheck.ok) {
        return json({ ok: false, code: valCheck.code, error: valCheck.error }, valCheck.status);
      }

      const prestadorOperativoId = String(body.prestadorOperativoId || '').trim();
      const inicioIso = String(body.inicioIso || '').trim();
      const finIso = String(body.finIso || '').trim();
      if (!prestadorOperativoId || !inicioIso || !finIso) {
        return json(
          { ok: false, error: 'prestadorOperativoId, inicioIso y finIso son obligatorios para reservar.' },
          400,
        );
      }

      const startMs = Date.parse(inicioIso);
      const endMs = Date.parse(finIso);
      if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
        return json({ ok: false, code: 'invalid_booking_interval', error: 'Intervalo horario inválido.' }, 400);
      }
      if (startMs <= nowMs) {
        return json({ ok: false, code: 'booking_in_past', error: 'La franja seleccionada debe estar en el futuro.' }, 422);
      }
      if (expectedDurMin > 0 && Math.round((endMs - startMs) / 60_000) !== Math.round(expectedDurMin)) {
        return json(
          {
            ok: false,
            code: 'invalid_booking_duration',
            error: `La duración solicitada debe coincidir con la duración contratada (${expectedDurMin} min).`,
          },
          422,
        );
      }

      const allowedModalities = getAllowedModalitiesForResource(derecho.recurso);
      if (allowedModalities.length > 0 && !allowedModalities.includes(modalidadReserva)) {
        return json(
          {
            ok: false,
            code: 'invalid_booking_modality',
            error: `La modalidad "${modalidadReserva}" no está autorizada para este servicio.`,
          },
          422,
        );
      }

      const habCheck = await resolveEligibleSpecialist({
        prestadorOperativoId,
        recurso: derecho.recurso,
        modalidad: modalidadReserva,
        now,
      });
      if (!habCheck.ok) {
        return json({ ok: false, code: habCheck.code, error: habCheck.error }, 403);
      }

      const avail = checkSpecialistAvailability(
        startMs,
        endMs,
        habCheck.habilitacion.capacidad_json,
        String(habCheck.habilitacion.zona_horaria || 'America/Bogota'),
      );
      if (!avail.ok) {
        return json({ ok: false, code: avail.code, error: avail.error }, 422);
      }

      const bufferAntesMin = Number(habCheck.habilitacion.capacidad_json?.buffer_antes_min ?? 0);
      const bufferDespuesMin = Number(habCheck.habilitacion.capacidad_json?.buffer_despues_min ?? 0);
      const operacionId = String(body.operacionId || `saga_${derechoDocumentId}_${randomUUID().slice(0, 8)}`).trim();
      const condJson =
        derecho.condiciones_congeladas_json && typeof derecho.condiciones_congeladas_json === 'object'
          ? derecho.condiciones_congeladas_json
          : null;

      const saga = await executePrepaidBookingSaga({
        derechoId: derechoDocumentId,
        operacionId,
        prestadorOperativoId,
        inicioIso,
        finIso,
        holdUnitFn: ({ operacionId: opId }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: `${opId}:hold`,
            tipoMovimiento: 'retener',
            cantidad: 1,
            motivo: 'Retención para reserva prepagada',
            metadataJson: { baseOperacionId: opId },
          }),
        reserveFn: async ({ derechoId, operacionId: opId, prestadorOperativoId: provId, inicioIso: sIso, finIso: eIso }) => {
          const { httpStatus, data } = await callReservasPrepaidBooking({
            action: 'reservar',
            derechoId,
            operacionId: opId,
            beneficiarioSubjectKey: subjectKey,
            prestadorOperativoId: provId,
            recursoSlug,
            modalidad: modalidadReserva,
            inicioIso: sIso,
            finIso: eIso,
            ...(expectedDurMin > 0 ? { expectedDurationMin: Math.round(expectedDurMin) } : {}),
            bufferAntesMin,
            bufferDespuesMin,
            ...(derecho.orden_id ? { ordenId: derecho.orden_id } : {}),
            ...(derecho.linea_id ? { lineaId: derecho.linea_id } : {}),
            ...(derecho.componente_id ? { componenteId: derecho.componente_id } : {}),
            ...(habCheck.habilitacion.aliado_reservas_id
              ? { aliadoReservasId: habCheck.habilitacion.aliado_reservas_id }
              : {}),
            ...(derecho.createdAt ? { fechaCompraIso: derecho.createdAt } : {}),
            valorEconomicoAtribuidoMinor: Number(condJson?.valor_unitario_minor ?? 0),
            ...(condJson ? { politicaEconomicaJson: condJson } : {}),
            ...(condJson?.atribucion_unitaria_json
              ? { atribucionEconomicaJson: condJson.atribucion_unitaria_json }
              : {}),
          });
          if (httpStatus >= 200 && httpStatus < 300 && data?.ok) {
            return { status: 'confirmed', reservation: data.reservation || null };
          }
          if (httpStatus === 400 || httpStatus === 403 || httpStatus === 409 || httpStatus === 422) {
            return {
              status: 'rejected_definitive',
              code: String(data?.code || 'rejected_definitive'),
              error: String(data?.error || 'La franja solicitada no está disponible.'),
            };
          }
          throw new Error(String(data?.error || `Error remoto ambiguo HTTP ${httpStatus}`));
        },
        commitUnitFn: ({ operacionId: opId, reservaRef }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: opId,
            tipoMovimiento: 'comprometer',
            cantidad: 1,
            reservaRef,
            motivo: 'Confirmación de reserva prepagada',
            metadataJson: { holdOperacionId: `${operacionId}:hold`, baseOperacionId: operacionId },
          }),
        releaseUnitFn: ({ operacionId: opId }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: opId,
            tipoMovimiento: 'liberar',
            cantidad: 1,
            motivo: 'Liberación tras rechazo definitivo en Reservas',
            metadataJson: { holdOperacionId: `${operacionId}:hold`, baseOperacionId: operacionId },
          }),
      });

      if (saga.ok) {
        return json({ ok: true, state: saga.state, reservation: saga.reservation, operacionId }, 200);
      }
      if (saga.requiresReconciliation) {
        return json(
          {
            ok: false,
            state: 'pending_reconciliation',
            estadoUi: 'en_revision',
            operacionId,
            code: saga.code || 'pending_reconciliation',
            message: saga.error || 'Reserva en verificación; tu unidad sigue protegida mientras conciliamos.',
          },
          202,
        );
      }
      return json(
        {
          ok: false,
          code: saga.code || saga.state,
          error: saga.error || 'No fue posible confirmar la reserva.',
        },
        409,
      );
    }

    if (action === 'reconciliar') {
      const operacionId = String(body.operacionId || '').trim();
      if (!operacionId) {
        return json({ ok: false, error: 'operacionId es obligatorio para reconciliar.' }, 400);
      }

      if (!hasHoldInMovements(movimientos, operacionId)) {
        return json(
          {
            ok: false,
            code: 'operation_not_owned_by_entitlement',
            error: 'La operación indicada no corresponde a una retención de este derecho.',
          },
          403,
        );
      }

      let remoteOwnershipError: { status: number; data: Record<string, any> } | null = null;
      const recon = await reconcileUncertainBooking({
        derechoId: derechoDocumentId,
        operacionId,
        queryReservationFn: async ({ operacionId: opId, cerrarSiAusente }) => {
          const { httpStatus, data } = await callReservasPrepaidBooking({
            action: 'consultar',
            operacionId: opId,
            derechoId: derechoDocumentId,
            beneficiarioSubjectKey: subjectKey,
            cerrarSiAusente: Boolean(cerrarSiAusente),
          });
          if (httpStatus === 403) {
            remoteOwnershipError = { status: 403, data };
            throw new Error(String(data?.error || 'Reserva no autorizada para este beneficiario o derecho.'));
          }
          if (httpStatus >= 200 && httpStatus < 300) {
            return data;
          }
          throw new Error(String(data?.error || `Error consultando operación HTTP ${httpStatus}`));
        },
        commitUnitFn: ({ operacionId: opId, reservaRef }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: opId,
            tipoMovimiento: 'comprometer',
            cantidad: 1,
            reservaRef,
            motivo: 'Confirmación tras reconciliación durable',
            metadataJson: { holdOperacionId: `${operacionId}:hold`, baseOperacionId: operacionId },
          }),
        releaseUnitFn: ({ operacionId: opId }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: opId,
            tipoMovimiento: 'liberar',
            cantidad: 1,
            motivo: 'Liberación tras tombstone closed_absent',
            metadataJson: { holdOperacionId: `${operacionId}:hold`, baseOperacionId: operacionId },
          }),
      });

      if (remoteOwnershipError) {
        return json((remoteOwnershipError as { data: Record<string, any> }).data, 403);
      }

      return json(
        {
          ok: recon.ok,
          resolvedState: recon.resolvedState,
          requiresReconciliation: recon.requiresReconciliation,
          reservation: recon.reservation || null,
          ...(recon.code ? { code: recon.code } : {}),
          ...(recon.error ? { error: recon.error } : {}),
        },
        recon.ok ? 200 : 202,
      );
    }

    if (action === 'reprogramar') {
      const valCheck = validateDerechoValidity(derecho, nowMs);
      if (!valCheck.ok) {
        return json({ ok: false, code: valCheck.code, error: valCheck.error }, valCheck.status);
      }

      const codigo = String(body.codigo || body.reservaId || '').trim();
      const nuevoInicioIso = String(body.inicioIso || '').trim();
      const nuevoFinIso = String(body.finIso || '').trim();
      if (!codigo || !nuevoInicioIso || !nuevoFinIso) {
        return json(
          { ok: false, error: 'codigo (o reservaId), inicioIso y finIso son obligatorios para reprogramar.' },
          400,
        );
      }

      const commitment = inspectReservationCommitment(movimientos, codigo);
      if (commitment.openCommitted <= 0) {
        return json(
          {
            ok: false,
            code: 'reservation_not_owned_by_entitlement',
            error: 'La reserva indicada no tiene un compromiso activo en este derecho.',
          },
          403,
        );
      }

      const consult = await callReservasPrepaidBooking({
        action: 'consultar',
        codigo,
        derechoId: derechoDocumentId,
        beneficiarioSubjectKey: subjectKey,
        cerrarSiAusente: false,
      });
      if (consult.httpStatus === 403) {
        return json(consult.data, 403);
      }
      if (consult.httpStatus < 200 || consult.httpStatus >= 300 || !consult.data?.reservation || consult.data?.status === 'not_found') {
        return json({ ok: false, code: 'reservation_not_found', error: 'Reserva no encontrada.' }, 404);
      }

      const persisted = consult.data.reservation;
      const persistedStartMs = Date.parse(String(persisted.inicio_iso || ''));
      if (Number.isFinite(persistedStartMs) && (persistedStartMs - nowMs) / 3_600_000 < minNoticeHours) {
        return json(
          {
            ok: false,
            code: 'reschedule_notice_window_closed',
            error: `La reprogramación requiere al menos ${minNoticeHours} horas de anticipación.`,
          },
          422,
        );
      }

      const newStartMs = Date.parse(nuevoInicioIso);
      const newEndMs = Date.parse(nuevoFinIso);
      if (!Number.isFinite(newStartMs) || !Number.isFinite(newEndMs) || newEndMs <= newStartMs) {
        return json({ ok: false, code: 'invalid_booking_interval', error: 'Nuevo intervalo inválido.' }, 400);
      }
      if (newStartMs <= nowMs) {
        return json({ ok: false, code: 'booking_in_past', error: 'La nueva franja debe estar en el futuro.' }, 422);
      }

      const origStartMs = Date.parse(String(persisted.inicio_iso || ''));
      const origEndMs = Date.parse(String(persisted.fin_iso || ''));
      const origDurMin =
        Number.isFinite(origStartMs) && Number.isFinite(origEndMs) && origEndMs > origStartMs
          ? Math.round((origEndMs - origStartMs) / 60_000)
          : 0;
      const targetDurMin = expectedDurMin > 0 ? Math.round(expectedDurMin) : origDurMin;
      if (targetDurMin > 0 && Math.round((newEndMs - newStartMs) / 60_000) !== targetDurMin) {
        return json(
          {
            ok: false,
            code: 'invalid_booking_duration',
            error: `La nueva duración debe coincidir con la duración contratada (${targetDurMin} min).`,
          },
          422,
        );
      }

      const habCheck = await resolveEligibleSpecialist({
        prestadorOperativoId: String(persisted.prestador_operativo_id || '').trim(),
        recurso: derecho.recurso,
        modalidad: String(persisted.modalidad || modalidadReserva).trim().toLowerCase(),
        now,
      });
      if (!habCheck.ok) {
        return json({ ok: false, code: habCheck.code, error: habCheck.error }, 403);
      }
      const reschAvail = checkSpecialistAvailability(
        newStartMs,
        newEndMs,
        habCheck.habilitacion.capacidad_json,
        String(habCheck.habilitacion.zona_horaria || 'America/Bogota'),
      );
      if (!reschAvail.ok) {
        return json({ ok: false, code: reschAvail.code, error: reschAvail.error }, 422);
      }

      const { httpStatus, data } = await callReservasPrepaidBooking({
        action: 'reprogramar',
        codigo,
        derechoId: derechoDocumentId,
        beneficiarioSubjectKey: subjectKey,
        nuevoInicioIso,
        nuevoFinIso,
        ...(targetDurMin > 0 ? { expectedDurationMin: targetDurMin } : {}),
      });
      return json(data, httpStatus);
    }

    if (action === 'cancelar') {
      const codigo = String(body.codigo || body.reservaId || '').trim();
      if (!codigo) {
        return json({ ok: false, error: 'codigo (o reservaId) es obligatorio para cancelar.' }, 400);
      }

      const commitment = inspectReservationCommitment(movimientos, codigo);
      if (commitment.committed === 0) {
        return json(
          {
            ok: false,
            code: 'reservation_not_owned_by_entitlement',
            error: 'La reserva indicada no corresponde a un compromiso de este derecho.',
          },
          403,
        );
      }
      if (commitment.consumed > 0) {
        return json(
          {
            ok: false,
            code: 'reservation_already_consumed',
            error: 'La sesión ya fue registrada como prestada y no puede cancelarse.',
          },
          409,
        );
      }

      const consult = await callReservasPrepaidBooking({
        action: 'consultar',
        codigo,
        derechoId: derechoDocumentId,
        beneficiarioSubjectKey: subjectKey,
        cerrarSiAusente: false,
      });
      if (consult.httpStatus === 403) {
        return json(consult.data, 403);
      }
      if (consult.httpStatus < 200 || consult.httpStatus >= 300 || !consult.data?.reservation || consult.data?.status === 'not_found') {
        return json({ ok: false, code: 'reservation_not_found', error: 'Reserva no encontrada.' }, 404);
      }

      const persisted = consult.data.reservation;
      const persistedStartMs = Date.parse(String(persisted.inicio_iso || ''));
      if (!Number.isFinite(persistedStartMs)) {
        return json(
          {
            ok: false,
            code: 'invalid_persisted_reservation_start',
            error: 'La reserva persistida no cuenta con fecha de inicio válida.',
          },
          422,
        );
      }

      // Tiempo efectivo del servidor contra fecha de inicio persistida (nunca confiar en el navegador)
      const hoursBeforeStart = (persistedStartMs - Date.now()) / 3_600_000;
      const policy = evaluateCancellationPolicy({
        cancelledBy: 'beneficiario',
        hoursBeforeStart,
        minNoticeHours,
      });

      const { httpStatus, data } = await callReservasPrepaidBooking({
        action: 'cancelar',
        codigo,
        derechoId: derechoDocumentId,
        beneficiarioSubjectKey: subjectKey,
        estadoDestino: 'cancelada_beneficiario',
        motivo: String(body.motivo || policy.reason),
      });
      if (httpStatus < 200 || httpStatus >= 300 || !data?.ok) {
        return json(data, httpStatus >= 400 ? httpStatus : 409);
      }

      const mov = await operateDerechoMovement({
        derechoDocumentId,
        operacionId: `cancel_${codigo}`,
        tipoMovimiento: policy.movement,
        cantidad: 1,
        reservaRef: codigo,
        motivo: policy.reason,
      });

      if (!mov.ok) {
        return json(
          {
            ok: false,
            state: 'pending_reconciliation',
            estadoUi: 'en_revision',
            requiresReconciliation: true,
            code: mov.code || 'cancellation_ledger_pending_reconciliation',
            reservation: data.reservation || persisted,
            policy,
            movementResult: mov,
            error:
              mov.error ||
              'La reserva fue cancelada, pero el movimiento en el ledger quedó pendiente de reconciliación.',
          },
          202,
        );
      }

      return json(
        {
          ok: true,
          state: 'cancelled',
          idempotentReplay: Boolean(data?.idempotentReplay || mov.result?.idempotentReplay),
          reservation: data.reservation || persisted,
          policy,
          movementResult: mov,
        },
        200,
      );
    }

    return json({ ok: false, error: 'Acción no manejada.' }, 400);
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.includes('HTTP 404')) {
      return json({ ok: false, error: 'Derecho de acompañamiento no encontrado.' }, 404);
    }
    return json(
      { ok: false, error: msg || 'Error procesando solicitud de acompañamiento.' },
      500,
    );
  }
};
