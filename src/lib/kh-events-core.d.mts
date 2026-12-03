export const EVENT_RESOURCE_TYPES: string[];
export const EVENT_EDITION_TYPES: string[];
export const EVENT_MODALITIES: string[];
export const AGENDA_SESSION_TYPES: string[];

export function isEventResourceType(tipoRecurso: unknown): boolean;

export function formatBogotaDateParts(dateInput: Date | string | number): {
  ymd: string;
  hhmm: string;
  isoDay: number;
} | null;

export function addDaysYmd(ymd: string, days: number): string;

export function resolveEditionAvailabilityRange(
  edicion?: Record<string, any> | null,
  defaultDays?: number,
): {
  desde: string;
  hasta: string;
  fromEdition: boolean;
};

export function classifyEventBookingMode(
  recurso: Record<string, any> | null | undefined,
  edicion?: Record<string, any> | null,
): {
  isEvent: boolean;
  isVirtualOnly: boolean;
  requiresReservasSlot: boolean;
};

export function validateAgendaSesiones(raw: unknown): {
  ok: boolean;
  value?: Array<Record<string, any>>;
  error?: string;
};

export function normalizeConfigDisponibilidad(
  raw: unknown,
  fallbackCupo?: number | null,
): {
  ok: boolean;
  value?: Record<string, any> | null;
  error?: string;
};

export function validateAndBuildRecursoEdicionPayload(
  raw?: Record<string, any>,
  isUpdate?: boolean,
): {
  ok: boolean;
  data?: Record<string, any>;
  error?: string;
};

export function buildReservasAvailabilityConfigFromEdition(
  recurso: Record<string, any> | null | undefined,
  edicion?: Record<string, any> | null,
): {
  tipo_disponibilidad: 'slot_horario' | 'inmediato';
  config_disponibilidad: Record<string, any> | null;
};

export function computeEditionCapacitySnapshot(input?: {
  edicion?: Record<string, any> | null;
  activeParticipantsCount?: number;
  reservasSlots?: Array<Record<string, any>>;
}): {
  estado: string;
  cupoMaximo: number | null;
  inscritos: number;
  localRestantes: number | null;
  reservasSlotsDisponibles: number;
  reservasCuposTotales: number;
  cuposDisponibles: number | null;
  cupoLleno: boolean;
};

export function buildIcsCalendarEvent(input: {
  uid?: string | null;
  title?: string | null;
  description?: string | null;
  location?: string | null;
  url?: string | null;
  startIso?: string | null;
  endIso?: string | null;
  organizerName?: string | null;
}): string;

export function buildPersonalAgendaEntries(input?: {
  libraryItems?: Array<Record<string, any>>;
  extraMatriculas?: Array<Record<string, any>>;
  reservas?: Array<Record<string, any>>;
  now?: Date | string;
}): Array<Record<string, any>>;
