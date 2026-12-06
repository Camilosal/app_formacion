import type { APIRoute } from 'astro';
import { randomUUID } from 'node:crypto';
import { signCanonicalRequest } from '../../../lib/hmac.mjs';
import { isKh11FlagEnabled } from '../../../lib/kh-domain-core.mjs';
import {
  evaluateCancellationPolicy,
  executePrepaidBookingSaga,
  reconcileUncertainBooking,
} from '../../../lib/kh11-booking-saga.mjs';
import {
  extractBeneficiarySessions,
  extractEligibleSpecialistsForEntitlement,
  groupEntitlementsByAcquisition,
} from '../../../lib/kh11-mi-acompanamiento-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiAction, strapiFetch, strapiFetchOne } from '../../../lib/strapi';

const ALLOWED_BOOKING_ACTIONS = new Set(['reservar', 'reprogramar', 'cancelar', 'reconciliar']);
const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
const PREPAID_BOOKING_PATH = '/api/integrations/formacion/reservas-prepagadas';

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

async function callReservasPrepaidBooking(payload: Record<string, any>): Promise<{
  httpStatus: number;
  data: Record<string, any>;
}> {
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();
  if (!secret) {
    throw new Error('FORMACION_RESERVAS_HMAC_SECRET no configurado para comunicación bilateral.');
  }
  const rawBody = JSON.stringify(payload);
  const sig = signCanonicalRequest({
    secret,
    method: 'POST',
    pathAndQuery: PREPAID_BOOKING_PATH,
    rawBody,
  });
  const res = await fetch(`${RESERVAS_API}${PREPAID_BOOKING_PATH}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-formacion-timestamp': sig.timestamp,
      'x-formacion-signature': sig.signature,
    },
    body: rawBody,
    signal: AbortSignal.timeout(12_000),
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  return { httpStatus: res.status, data };
}

async function operateDerechoMovement(input: {
  derechoDocumentId: string;
  operacionId: string;
  tipoMovimiento: string;
  cantidad?: number;
  reservaRef?: string | null;
  motivo?: string;
}): Promise<{ ok: boolean; code?: string; error?: string; result?: Record<string, any> }> {
  try {
    const result = await strapiAction<Record<string, any>>('derechos-acompanamiento/operar', 'POST', {
      derechoDocumentId: input.derechoDocumentId,
      operacionId: input.operacionId,
      tipoMovimiento: input.tipoMovimiento,
      cantidad: input.cantidad ?? 1,
      ...(input.reservaRef ? { reservaRef: input.reservaRef } : {}),
      ...(input.motivo ? { motivo: input.motivo } : {}),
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
    const sesiones = extractBeneficiarySessions(derechos, { subjectKey, now });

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
      { populate: ['recurso'] },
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

    const recursoSlug = String(derecho.recurso?.slug || body.recursoSlug || 'acompanamiento').trim();
    const modalidadReserva = String(
      body.modalidad || derecho.recurso?.modalidad_entrega || 'virtual',
    ).trim().toLowerCase() || 'virtual';

    if (action === 'reservar') {
      const prestadorOperativoId = String(body.prestadorOperativoId || '').trim();
      const inicioIso = String(body.inicioIso || '').trim();
      const finIso = String(body.finIso || '').trim();
      if (!prestadorOperativoId || !inicioIso || !finIso) {
        return json(
          { ok: false, error: 'prestadorOperativoId, inicioIso y finIso son obligatorios para reservar.' },
          400,
        );
      }

      const operacionId = String(body.operacionId || `saga_${derechoDocumentId}_${randomUUID().slice(0, 8)}`).trim();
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
          });
          if (httpStatus >= 200 && httpStatus < 300 && data?.ok) {
            return { status: 'confirmed', reservation: data.reservation || null };
          }
          if (httpStatus === 400 || httpStatus === 409 || httpStatus === 422) {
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
          }),
        releaseUnitFn: ({ operacionId: opId }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: opId,
            tipoMovimiento: 'liberar',
            cantidad: 1,
            motivo: 'Liberación tras rechazo definitivo en Reservas',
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
      const recon = await reconcileUncertainBooking({
        derechoId: derechoDocumentId,
        operacionId,
        queryReservationFn: async ({ operacionId: opId, cerrarSiAusente }) => {
          const { httpStatus, data } = await callReservasPrepaidBooking({
            action: 'consultar',
            operacionId: opId,
            cerrarSiAusente: Boolean(cerrarSiAusente),
          });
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
          }),
        releaseUnitFn: ({ operacionId: opId }) =>
          operateDerechoMovement({
            derechoDocumentId,
            operacionId: opId,
            tipoMovimiento: 'liberar',
            cantidad: 1,
            motivo: 'Liberación tras tombstone closed_absent',
          }),
      });

      return json(
        {
          ok: recon.ok,
          resolvedState: recon.resolvedState,
          requiresReconciliation: recon.requiresReconciliation,
          reservation: recon.reservation || null,
          ...(recon.error ? { error: recon.error } : {}),
        },
        recon.ok ? 200 : 202,
      );
    }

    if (action === 'reprogramar') {
      const codigo = String(body.codigo || body.reservaId || '').trim();
      const nuevoInicioIso = String(body.inicioIso || '').trim();
      const nuevoFinIso = String(body.finIso || '').trim();
      if (!codigo || !nuevoInicioIso || !nuevoFinIso) {
        return json(
          { ok: false, error: 'codigo (o reservaId), inicioIso y finIso son obligatorios para reprogramar.' },
          400,
        );
      }
      const { httpStatus, data } = await callReservasPrepaidBooking({
        action: 'reprogramar',
        codigo,
        nuevoInicioIso,
        nuevoFinIso,
      });
      return json(data, httpStatus);
    }

    if (action === 'cancelar') {
      const codigo = String(body.codigo || body.reservaId || '').trim();
      if (!codigo) {
        return json({ ok: false, error: 'codigo (o reservaId) es obligatorio para cancelar.' }, 400);
      }

      const startMs = Date.parse(String(body.inicioIso || ''));
      const hoursBeforeStart = Number.isFinite(startMs)
        ? (startMs - Date.now()) / 3_600_000
        : Number(body.hoursBeforeStart ?? 0);
      const minNoticeHours = Number(derecho.condiciones_congeladas_json?.min_notice_hours ?? 24);
      const policy = evaluateCancellationPolicy({
        cancelledBy: 'beneficiario',
        hoursBeforeStart,
        minNoticeHours,
      });

      const { httpStatus, data } = await callReservasPrepaidBooking({
        action: 'cancelar',
        codigo,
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

      return json({
        ok: true,
        reservation: data.reservation || null,
        policy,
        movementResult: mov,
      });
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
