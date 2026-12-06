import { sendFormacionTransactionalEmail } from './correo';
import { buildFormacionNotificationTemplate } from './correo-templates-core.mjs';
import { getRedis } from './redis';

export type FormacionEventType =
  | 'matricula.activada'
  | 'matricula.revocada'
  | 'asistencia.confirmada'
  | 'programa.completado'
  | 'certificado.emitido'
  | 'entrega.enviada'
  | 'entrega.revisada'
  | 'insignia.emitida'
  | 'encuentro.recordatorio_24h'
  | 'seguimiento.recordatorio';

async function acquireNotificationLock(eventId: string): Promise<boolean> {
  const cleanId = String(eventId || '').trim();
  if (!cleanId) return true;
  const redis = getRedis();
  if (!redis) return true;
  try {
    const res = await redis.set(`frm:notif:${cleanId}`, '1', 'EX', 60 * 60 * 24 * 30, 'NX');
    return res === 'OK';
  } catch {
    return true;
  }
}

export async function notificarEventoFormacion(input: {
  eventType: FormacionEventType;
  eventId: string;
  data: Record<string, unknown>;
}): Promise<{ dispatched: boolean; skipped?: boolean; status?: number; reason?: string }> {
  const appUrl = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
  const tpl = buildFormacionNotificationTemplate({
    eventType: input.eventType,
    data: input.data,
    appUrl,
  });

  if (tpl.skip) {
    return { dispatched: false, skipped: true, reason: tpl.reason };
  }

  const allowed = await acquireNotificationLock(input.eventId);
  if (!allowed) {
    return { dispatched: false, skipped: true, reason: 'duplicate_event_id' };
  }

  try {
    const res = await sendFormacionTransactionalEmail({
      to: tpl.to,
      subject: tpl.subject,
      heading: tpl.heading,
      paragraphs: tpl.paragraphs,
      ctaLabel: tpl.ctaLabel,
      ctaUrl: tpl.ctaUrl,
    });
    if (!res.sent) {
      return { dispatched: false, skipped: true, reason: res.reason || 'smtp_unconfigured' };
    }
    return { dispatched: true, status: 200 };
  } catch (err: any) {
    return { dispatched: false, reason: err?.message || 'smtp_send_error' };
  }
}
