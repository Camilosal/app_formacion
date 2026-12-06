import type { APIRoute } from 'astro';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import { evaluateCancellationPolicy, validateMonotonicBookingEvent } from '../../../../lib/kh11-booking-saga.mjs';
import { resolveBaseOperacionId } from '../../../../lib/kh11-entitlements-core.mjs';
import { buildExpedienteAuditEntry } from '../../../../lib/kh11-expediente-core.mjs';
import { strapiAction, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../../lib/strapi';

const ALLOWED_EVENTS = new Set([
  'reserva.confirmada',
  'reserva.reprogramada',
  'reserva.cancelada_beneficiario',
  'reserva.cancelada_especialista',
  'reserva.no_show',
  'reserva.prestada',
  'reserva.sustituida',
]);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function parseStrapiErr(err: any): { status: number; code: string; error: string } {
  const msg = String(err?.message || '');
  const m = msg.match(/HTTP\s+(4\d\d|5\d\d):\s*(.*)$/s);
  if (m) {
    try {
      const parsed = JSON.parse(m[2]);
      return { status: Number(m[1]), code: String(parsed?.code || 'strapi_error'), error: String(parsed?.error || m[2]) };
    } catch {
      return { status: Number(m[1]), code: 'strapi_error', error: m[2] || msg };
    }
  }
  return { status: 500, code: 'strapi_error', error: msg || 'Error operando ledger.' };
}

export const POST: APIRoute = async ({ request }) => {
  const rawBody = await request.text();
  const url = new URL(request.url);
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();

  const authCheck = verifyCanonicalRequest({
    secret,
    method: request.method,
    pathAndQuery: `${url.pathname}${url.search}`,
    rawBody,
    timestampHeader: request.headers.get('x-formacion-timestamp') || request.headers.get('x-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature') || request.headers.get('x-signature'),
  });
  if (!authCheck.ok) {
    return json({ ok: false, error: authCheck.reason || 'unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const eventId = String(body.eventId || '').trim();
  const eventType = String(body.eventType || '').trim();
  const reservationCodigo = String(body.reservationCodigo || '').trim();
  const derechoId = String(body.derechoId || '').trim();
  const beneficiarioSubjectKey = String(body.beneficiarioSubjectKey || '').trim();
  const versionMonotonica = Number(body.versionMonotonica ?? 0);

  if (!eventId || !ALLOWED_EVENTS.has(eventType) || !reservationCodigo || !derechoId || !beneficiarioSubjectKey || !Number.isInteger(versionMonotonica) || versionMonotonica < 1) {
    return json(
      { ok: false, code: 'invalid_booking_event_payload', error: 'eventId, eventType, reservationCodigo, derechoId, beneficiarioSubjectKey y versionMonotonica (>=1) son obligatorios.' },
      400,
    );
  }

  try {
    const derechoRes = await strapiFetchOne<Record<string, any>>('derechos-acompanamiento', derechoId, {
      populate: ['recurso', 'movimientos'],
    });
    const derecho = derechoRes?.data;
    if (!derecho) {
      return json({ ok: false, code: 'entitlement_not_found', error: 'Derecho no encontrado.' }, 404);
    }

    if (String(derecho.beneficiario_subject_key || '').trim() !== beneficiarioSubjectKey) {
      return json(
        { ok: false, code: 'beneficiary_entitlement_mismatch', error: 'El evento no corresponde al titular del derecho.' },
        403,
      );
    }

    const movimientos: Array<Record<string, any>> = Array.isArray(derecho.movimientos) ? derecho.movimientos : [];
    const cond = derecho.condiciones_congeladas_json && typeof derecho.condiciones_congeladas_json === 'object'
      ? { ...derecho.condiciones_congeladas_json }
      : {};
    const processedEvents = cond.processed_booking_events && typeof cond.processed_booking_events === 'object'
      ? { ...cond.processed_booking_events }
      : {};
    const bookingVersions = cond.booking_versions && typeof cond.booking_versions === 'object'
      ? { ...cond.booking_versions }
      : {};

    const opId = `evt_${eventId}`;
    if (
      Boolean(processedEvents[eventId]) ||
      movimientos.some((m) => String(m?.operacion_id || '').trim() === opId)
    ) {
      return json({ ok: true, duplicate: true, eventId, eventType });
    }

    const currentVer = Number(bookingVersions[reservationCodigo] || 0);
    const mono = validateMonotonicBookingEvent({
      currentVersion: currentVer,
      incomingEvent: { versionMonotonica, estado: body.estado || eventType.replace('reserva.', '') },
    });
    if (!mono.ok || mono.outOfOrder) {
      return json({
        ok: true,
        duplicate: false,
        ignoredOutOfOrder: true,
        reviewRequired: true,
        currentVersion: currentVer,
        incomingVersion: versionMonotonica,
      });
    }

    let ledgerOutcome: Record<string, any> = { skipped: true, reason: 'no_balance_change_required' };
    const hasOpenCommitment = () => {
      let c = 0;
      let s = 0;
      for (const m of movimientos) {
        if (String(m?.reserva_ref || '').trim() !== reservationCodigo) continue;
        if (m?.tipo_movimiento === 'comprometer') c += Number(m?.cantidad || 0);
        else if (['consumir', 'penalizar', 'restituir'].includes(String(m?.tipo_movimiento || ''))) {
          s += Number(m?.cantidad || 0);
        }
      }
      return c - s > 0;
    };

    const runLedger = async (tipoMovimiento: string, motivo: string, extraMeta: Record<string, any> = {}) => {
      try {
        const res = await strapiAction<Record<string, any>>('derechos-acompanamiento/operar', 'POST', {
          derechoDocumentId: derecho.documentId,
          operacionId: opId,
          tipoMovimiento,
          cantidad: 1,
          reservaRef: reservationCodigo,
          motivo,
          actor: 'reservas_outbox',
          metadataJson: { eventId, eventType, versionMonotonica, ...extraMeta },
        });
        return { ok: true, res };
      } catch (err: any) {
        const parsed = parseStrapiErr(err);
        return { ok: false, ...parsed };
      }
    };

    if (eventType === 'reserva.prestada') {
      const r = await runLedger('consumir', 'Consumo por prestación confirmada en Reservas');
      if (!r.ok) return json({ ok: false, code: r.code, error: r.error }, r.status >= 400 ? r.status : 409);
      ledgerOutcome = { movement: 'consumir', executed: true };
    } else if (eventType === 'reserva.cancelada_especialista') {
      if (hasOpenCommitment()) {
        const r = await runLedger('restituir', 'Restitución automática por cancelación del especialista');
        if (!r.ok) return json({ ok: false, code: r.code, error: r.error }, r.status >= 400 ? r.status : 409);
        ledgerOutcome = { movement: 'restituir', executed: true };
      } else {
        ledgerOutcome = { skipped: true, reason: 'already_settled' };
      }
    } else if (eventType === 'reserva.no_show') {
      if (hasOpenCommitment()) {
        const r = await runLedger('penalizar', 'Penalización por inasistencia registrada en Reservas');
        if (!r.ok) return json({ ok: false, code: r.code, error: r.error }, r.status >= 400 ? r.status : 409);
        ledgerOutcome = { movement: 'penalizar', executed: true };
      } else {
        ledgerOutcome = { skipped: true, reason: 'already_settled' };
      }
    } else if (eventType === 'reserva.cancelada_beneficiario') {
      if (hasOpenCommitment()) {
        const startMs = Date.parse(String(body.inicioIso || ''));
        const occurredMs = Date.parse(String(body.occurredAt || '')) || Date.now();
        const hoursBeforeStart = Number.isFinite(startMs) ? (startMs - occurredMs) / 3_600_000 : 0;
        const minNoticeHours = Number(cond.min_notice_hours ?? 24);
        const pol = evaluateCancellationPolicy({ cancelledBy: 'beneficiario', hoursBeforeStart, minNoticeHours });
        const r = await runLedger(pol.movement, `Evento durable: ${pol.reason}`);
        if (!r.ok) return json({ ok: false, code: r.code, error: r.error }, r.status >= 400 ? r.status : 409);
        ledgerOutcome = { movement: pol.movement, executed: true };
      } else {
        ledgerOutcome = { skipped: true, reason: 'already_settled_by_sync_cancel' };
      }
    } else if (eventType === 'reserva.confirmada') {
      const reqBaseOp = resolveBaseOperacionId(String(body.operacionId || ''));
      const openHold = movimientos.some((m) => {
        const mBase = resolveBaseOperacionId(String(m?.operacion_id || ''), m?.metadata_json);
        return m?.tipo_movimiento === 'retener' && Boolean(reqBaseOp) && mBase === reqBaseOp;
      }) && !movimientos.some((m) => {
        const mBase = resolveBaseOperacionId(String(m?.operacion_id || ''), m?.metadata_json);
        return m?.tipo_movimiento === 'comprometer' && Boolean(reqBaseOp) && mBase === reqBaseOp;
      });
      if (openHold && reqBaseOp) {
        const r = await runLedger('comprometer', 'Compromiso tras evento reserva.confirmada', {
          holdOperacionId: `${reqBaseOp}:hold`,
          baseOperacionId: reqBaseOp,
        });
        if (!r.ok) return json({ ok: false, code: r.code, error: r.error }, r.status >= 400 ? r.status : 409);
        ledgerOutcome = { movement: 'comprometer', executed: true };
      }
    }

    processedEvents[eventId] = {
      eventType,
      reservationCodigo,
      versionMonotonica,
      processedAt: new Date().toISOString(),
    };
    bookingVersions[reservationCodigo] = mono.nextVersion;
    cond.processed_booking_events = processedEvents;
    cond.booking_versions = bookingVersions;

    await strapiUpdate('derechos-acompanamiento', derecho.documentId, {
      condiciones_congeladas_json: cond,
    });

    // Proyección pedagógica opcional en expediente si ya existe
    let expedienteUpdated = false;
    const expRes = await strapiFetch<Record<string, any>>('expedientes-acompanamiento', {
      filters: { reserva_ref: { $eq: reservationCodigo } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    const existingExp = expRes.data?.[0];
    if (existingExp?.documentId) {
      const expPatch: Record<string, any> = {};
      if (eventType === 'reserva.prestada') {
        expPatch.estado_prestacion = 'prestada';
        expPatch.consumo_unidad_confirmado = true;
      } else if (eventType === 'reserva.cancelada_beneficiario' || eventType === 'reserva.cancelada_especialista') {
        expPatch.estado_prestacion = 'cancelada';
      } else if (eventType === 'reserva.no_show') {
        expPatch.estado_prestacion = 'no_show';
      } else if (eventType === 'reserva.sustituida' && body.prestadorSustitutoId) {
        const subHabRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
          filters: {
            prestador_operativo_id: { $eq: String(body.prestadorSustitutoId).trim() },
            estado: { $eq: 'activa' },
          },
          pagination: { pageSize: 1 },
        }).catch(() => ({ data: [] }));
        const subSubject = String(subHabRes.data?.[0]?.especialista_subject_key || '').trim();
        if (subSubject) {
          expPatch.especialista_asignado_subject_key = subSubject;
        }
      }

      if (Object.keys(expPatch).length > 0) {
        const prevAudit = Array.isArray(existingExp.auditoria_accesos_json) ? existingExp.auditoria_accesos_json : [];
        expPatch.auditoria_accesos_json = [
          ...prevAudit,
          buildExpedienteAuditEntry({
            actor: { subjectKey: 'reservas_outbox' },
            action: eventType,
            scope: 'booking_event_projection',
            reason: `Evento durable ${eventId} v${versionMonotonica}`,
          }),
        ];
        await strapiUpdate('expedientes-acompanamiento', existingExp.documentId, expPatch).catch(() => {});
        expedienteUpdated = true;
      }
    }

    return json({
      ok: true,
      duplicate: false,
      ignoredOutOfOrder: false,
      eventId,
      eventType,
      versionMonotonica: mono.nextVersion,
      ledgerOutcome,
      expedienteUpdated,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error procesando booking-event.' }, 500);
  }
};
