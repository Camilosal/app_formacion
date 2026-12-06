import { normalizeFollowupSchedule } from './kh-projects-core.mjs';

export function findUpcomingEditionReminders({
  ediciones = [],
  now = new Date(),
  windowHours = 26,
} = {}) {
  const nowMs = new Date(now).getTime();
  const limitMs = nowMs + windowHours * 3600 * 1000;
  const reminders = [];

  for (const ed of Array.isArray(ediciones) ? ediciones : []) {
    if (!ed || !['abierta', 'en_curso'].includes(String(ed.estado || ''))) continue;
    const startDate = ed.fecha_inicio ? new Date(ed.fecha_inicio) : null;
    if (!startDate || Number.isNaN(startDate.getTime())) continue;
    const startMs = startDate.getTime();
    if (startMs < nowMs || startMs > limitMs) continue;

    const matriculas = Array.isArray(ed.matriculas) ? ed.matriculas : [];
    for (const mat of matriculas) {
      if (!mat || !['activa', 'completada'].includes(String(mat.estado || 'activa'))) continue;
      const email = String(mat.estudiante?.email || '').trim().toLowerCase();
      if (!email || !email.includes('@')) continue;

      reminders.push({
        eventId: `rem24h_${ed.documentId}_${mat.documentId}`,
        eventType: 'encuentro.recordatorio_24h',
        data: {
          email,
          nombre: mat.estudiante?.nombre || 'Estudiante',
          edicionTitulo: ed.titulo || ed.programa?.titulo || ed.codigo || 'Encuentro práctico',
          horarioTexto: ed.horario_texto || startDate.toISOString().slice(0, 16).replace('T', ' '),
          ubicacion: ed.ubicacion_o_url || '',
          modalidad: ed.modalidad || 'presencial',
          fechaInicio: ed.fecha_inicio,
        },
      });
    }
  }

  return reminders;
}

export function findPendingFollowupReminders({
  proyectos = [],
  now = new Date(),
  graceDays = 10,
} = {}) {
  const nowMs = new Date(now).getTime();
  const reminders = [];

  for (const pry of Array.isArray(proyectos) ? proyectos : []) {
    if (!pry || pry.estado !== 'activo') continue;
    const email = String(pry.estudiante?.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) continue;

    const baseDate = new Date(pry.fecha_inicio || pry.createdAt || now);
    if (Number.isNaN(baseDate.getTime())) continue;

    const schedule = normalizeFollowupSchedule(pry.seguimiento_dias_json);
    const doneDays = new Set(
      (Array.isArray(pry.seguimiento_checks_json) ? pry.seguimiento_checks_json : [])
        .map((c) => Number(c?.dia))
        .filter((d) => Number.isFinite(d)),
    );

    for (const dia of schedule) {
      if (doneDays.has(dia)) continue;
      const targetMs = baseDate.getTime() + dia * 86400 * 1000;
      const maxWindowMs = targetMs + graceDays * 86400 * 1000;
      if (nowMs >= targetMs && nowMs <= maxWindowMs) {
        reminders.push({
          eventId: `followup_${pry.documentId}_d${dia}`,
          eventType: 'seguimiento.recordatorio',
          data: {
            email,
            nombre: pry.estudiante?.nombre || 'Estudiante',
            proyectoTitulo: pry.titulo || pry.codigo || 'Proyecto aplicado',
            dia,
          },
        });
      }
    }
  }

  return reminders;
}
