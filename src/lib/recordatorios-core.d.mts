export function findUpcomingEditionReminders(input?: {
  ediciones?: Array<Record<string, any>>;
  now?: Date;
  windowHours?: number;
}): Array<{
  eventId: string;
  eventType: 'encuentro.recordatorio_24h';
  data: Record<string, any>;
}>;

export function findPendingFollowupReminders(input?: {
  proyectos?: Array<Record<string, any>>;
  now?: Date;
  graceDays?: number;
}): Array<{
  eventId: string;
  eventType: 'seguimiento.recordatorio';
  data: Record<string, any>;
}>;
