export declare const DEFAULT_MEETING_WINDOW_BEFORE_MIN: number;
export declare const DEFAULT_MEETING_WINDOW_AFTER_MIN: number;
export declare const ACTIVE_MEETING_STATES: string[];
export declare const DEFAULT_JITSI_BASE_URL: string;

export interface AcompanamientoCard {
  adquisicionKey: string;
  derechoDocumentId: string | null;
  codigo: string | null;
  origen: string | null;
  tipoDerecho: string;
  ordenId: string;
  lineaId: string;
  componenteId: string;
  estado: string;
  recurso: {
    documentId: string | null;
    slug: string | null;
    titulo: string;
    subtipo: string | null;
  } | null;
  saldos: {
    disponibles: number;
    retenidas: number;
    comprometidas: number;
    consumidas: number;
    penalizadas: number;
    revocadas: number;
    expiradas: number;
    total: number;
  };
  vigenciaDesde: string | null;
  vigenciaHasta: string | null;
  expirado: boolean;
  estadoReconciliacion: 'ok' | 'en_revision';
  discrepancias: string[];
  concesionIndependiente: {
    documentId: string | null;
    estado: string;
    preservada: boolean;
    rutaContenido: string;
  } | null;
}

export interface SanitizedBeneficiarySession {
  reservaId: string | null;
  operacionId: string | null;
  derechoDocumentId: string | null;
  estado: string;
  estadoUi: string;
  inicioIso: string | null;
  finIso: string | null;
  modalidad: string | null;
  especialistaNombre: string | null;
  acuerdosCompartidos: string[];
  recursoSlug: string | null;
  recursoTitulo: string | null;
}

export interface MeetingLinkAccessResult {
  allowed: boolean;
  reason:
    | 'ok'
    | 'unauthorized'
    | 'reservation_inactive'
    | 'missing_link'
    | 'before_window'
    | 'after_window'
    | 'outside_time_window';
  url: string | null;
  opensAtIso?: string;
}

export declare function groupEntitlementsByAcquisition(
  derechos: Array<Record<string, any>>,
  options?: { subjectKey?: string | null; now?: Date | string | number },
): AcompanamientoCard[];

export declare function sanitizeSessionForBeneficiary(
  session: Record<string, any> | null | undefined,
): SanitizedBeneficiarySession | null;

export declare function evaluateMeetingLinkAccess(options: {
  actorSubjectKey?: string | null;
  session?: Record<string, any> | null;
  now?: Date | string | number;
  windowBeforeMin?: number;
  windowAfterMin?: number;
}): MeetingLinkAccessResult;

export interface BeneficiarySessionView extends SanitizedBeneficiarySession {
  meetingAccess: MeetingLinkAccessResult;
}

export declare function extractBeneficiarySessions(
  derechos: Array<Record<string, any>>,
  options?: {
    subjectKey?: string | null;
    now?: Date | string | number;
    windowBeforeMin?: number;
    windowAfterMin?: number;
  },
): BeneficiarySessionView[];

export interface EligibleSpecialistView {
  documentId: string | null;
  codigo: string | null;
  prestadorOperativoId: string;
  especialistaSubjectKey: string;
  nombre: string;
  zonaHoraria: string;
  modalidades: string[];
  subtipos: string[];
}

export declare function extractEligibleSpecialistsForEntitlement(
  habilitaciones?: Array<Record<string, any>>,
  options?: {
    recursoId?: string | null;
    subtipo?: string | null;
    modalidad?: string | null;
    now?: Date | string | number;
  },
): EligibleSpecialistView[];

export declare function buildOpaqueJitsiMeetingUrl(options?: {
  modalidad?: string;
  baseUrl?: string;
  roomToken?: string | null;
}): {
  provider: string | null;
  url: string | null;
  reason: string;
};

export declare function buildSafeSessionNotificationPayload(options?: {
  portalBaseUrl?: string;
  recursoTitulo?: string;
  inicioIso?: string | null;
  finIso?: string | null;
  estado?: string;
  zonaHoraria?: string;
}): {
  subject: string;
  actionUrl: string;
  containsDirectMeetingUrl: boolean;
  estado: string;
  inicioIso: string | null;
  finIso: string | null;
  zonaHoraria: string;
  bodyText: string;
};
