/** Tarjeta de la agenda del home: salida de projectEncuentroCard + fecha ya escrita. */
export interface TarjetaAgendaHome extends Record<string, any> {
  codigo: string;
  titulo: string;
  modalidad: string;
  modalidadLabel: string;
  fechaInicio: string | null;
  /** «2 de marzo de 2026 · 8:00 a. m. – 12:00 m.» en hora de Colombia, sin repetir el día que el horario ya dice. */
  cuandoLabel: string;
  horarioTexto: string;
  ubicacion: string;
  instructorNombre: string;
  marcaNombre: string;
  recursoSlug: string | null;
  /** Aforo declarado de la edición; dato real del catálogo. */
  cupoMaximo: number | null;
  /** Siempre null en el home: el catálogo no popula matrículas, así que la disponibilidad no se mide. */
  cuposDisponibles: number | null;
  actionUrl: string;
  actionLabel: string;
  externalBooking: boolean;
}

/** Tope de tarjetas de agenda que caben en el home. */
export declare const AGENDA_HOME_LIMIT: number;

/**
 * Deriva los próximos encuentros del home desde `item.edicionesAbiertas` del catálogo público,
 * sin abrir consultas nuevas y sin duplicar las reglas del proyector de comunidad.
 */
export declare function derivarAgendaHome(
  items: Array<Record<string, any>> | null | undefined,
  options?: { now?: Date; limit?: number; reservasPublicUrl?: string },
): TarjetaAgendaHome[];
