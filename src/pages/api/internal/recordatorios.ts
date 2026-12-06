import { timingSafeEqual } from 'node:crypto';
import type { APIRoute } from 'astro';
import { notificarEventoFormacion } from '../../../lib/notificar';
import {
  findPendingFollowupReminders,
  findUpcomingEditionReminders,
} from '../../../lib/recordatorios-core.mjs';
import { strapiFetch } from '../../../lib/strapi';

function tokenMatches(provided: string, expected: string): boolean {
  if (!provided || !expected || provided.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(provided, 'utf8'), Buffer.from(expected, 'utf8'));
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const expected = (
    process.env.FORMACION_INTERNAL_CRON_SECRET ||
    process.env.FORMACION_CACHE_SECRET ||
    ''
  ).trim();
  const auth = request.headers.get('authorization') || '';
  const provided = auth.replace(/^Bearer\s+/i, '').trim();

  if (!expected || !tokenMatches(provided, expected)) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  const now = new Date();

  try {
    const [edRes, pryRes] = await Promise.all([
      strapiFetch<Record<string, any>>('ediciones-cohortes', {
        status: 'published',
        filters: { estado: { $in: ['abierta', 'en_curso'] } },
        populate: {
          programa: true,
          matriculas: { populate: ['estudiante'] },
        },
        pagination: { pageSize: 100 },
      }).catch(() => ({ data: [] })),
      strapiFetch<Record<string, any>>('proyectos-usuario', {
        filters: { estado: { $eq: 'activo' } },
        populate: ['estudiante'],
        pagination: { pageSize: 120 },
      }).catch(() => ({ data: [] })),
    ]);

    const editionReminders = findUpcomingEditionReminders({
      ediciones: edRes.data || [],
      now,
      windowHours: 26,
    });
    const followupReminders = findPendingFollowupReminders({
      proyectos: pryRes.data || [],
      now,
      graceDays: 10,
    });

    let reminders24hSent = 0;
    let followupsSent = 0;
    let skipped = 0;

    for (const item of editionReminders) {
      const r = await notificarEventoFormacion({
        eventType: 'encuentro.recordatorio_24h',
        eventId: item.eventId,
        data: item.data,
      });
      if (r.dispatched) reminders24hSent += 1;
      else skipped += 1;
    }

    for (const item of followupReminders) {
      const r = await notificarEventoFormacion({
        eventType: 'seguimiento.recordatorio',
        eventId: item.eventId,
        data: item.data,
      });
      if (r.dispatched) followupsSent += 1;
      else skipped += 1;
    }

    return json({
      ok: true,
      evaluatedAt: now.toISOString(),
      candidates24h: editionReminders.length,
      candidatesFollowup: followupReminders.length,
      reminders24hSent,
      followupsSent,
      skipped,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error ejecutando recordatorios internos' }, 500);
  }
};
