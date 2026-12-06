import { signCanonicalRequest } from './hmac.mjs';

const PREPAID_BOOKING_PATH = '/api/integrations/formacion/reservas-prepagadas';

/**
 * Envía una solicitud HMAC firmada al endpoint bilateral de reservas prepagadas en Reservas.
 */
export async function callReservasPrepaidBooking(
  payload: Record<string, any>,
): Promise<{
  httpStatus: number;
  data: Record<string, any>;
}> {
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();
  if (!secret) {
    throw new Error('FORMACION_RESERVAS_HMAC_SECRET no configurado para comunicación bilateral.');
  }
  const reservasApi = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
  const rawBody = JSON.stringify(payload);
  const sig = signCanonicalRequest({
    secret,
    method: 'POST',
    pathAndQuery: PREPAID_BOOKING_PATH,
    rawBody,
  });
  const res = await fetch(`${reservasApi}${PREPAID_BOOKING_PATH}`, {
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
