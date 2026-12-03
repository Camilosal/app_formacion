import { dispatchFormacionWebhook } from './notificar-core.mjs';

export type FormacionEventType =
  | 'matricula.activada'
  | 'matricula.revocada'
  | 'asistencia.confirmada'
  | 'programa.completado'
  | 'certificado.emitido'
  | 'entrega.enviada'
  | 'entrega.revisada';

export async function notificarEventoFormacion(input: {
  eventType: FormacionEventType;
  eventId: string;
  data: Record<string, unknown>;
}): Promise<{ dispatched: boolean; skipped?: boolean; status?: number; reason?: string }> {
  const webhookUrl = (process.env.N8N_FORMACION_WEBHOOK_URL || '').trim();
  const secret = (process.env.FORMACION_CACHE_SECRET || process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();
  return dispatchFormacionWebhook({
    webhookUrl,
    secret,
    eventType: input.eventType,
    eventId: input.eventId,
    data: input.data,
  });
}
