export function toWinAnsiSafe(value: unknown): string;

export function generateCertificateCode(): string;

export function computeIntegrityHash(input: {
  codigo: string;
  email: string;
  programaTitulo: string;
  emitidoAt: string;
  secret?: string;
}): string;

export interface ConciliatedHoursSummary {
  digitalMinutes: number;
  practiceMinutes: number;
  totalMinutes: number;
  horasExactas: number;
  horasRecomendadas: number;
  horasDeclaradas: number;
  gapMinutes: number;
  conciliadoD06: boolean;
  reason: string;
}

export function computeConciliatedProgramHours(input?: {
  modulos?: Array<Record<string, any>>;
  minutosPracticaCampo?: number | null;
  horasCertificadasDeclaradas?: number | null;
  modalidad?: string | null;
  certificable?: boolean;
}): ConciliatedHoursSummary;

export function evaluateCertificateEligibility(input: {
  reglas?: Record<string, unknown> | null;
  progresoPct?: number;
  asistenciaConfirmada?: boolean;
  practicaAprobada?: boolean;
  entregas?: Array<Record<string, any>> | null;
  horasConciliacion?: ConciliatedHoursSummary | null;
  enforceD06?: boolean;
}): { eligible: boolean; missingReasons: string[]; bestRubric?: Record<string, any> | null };

export function buildCertificatePdfBytes(input: {
  codigo: string;
  nombreTitular: string;
  tituloPrograma: string;
  marcaNombre: string;
  horasCertificadas?: number | null;
  horasDigitalesMinutos?: number | null;
  horasPracticaMinutos?: number | null;
  competenciasValidadas?: unknown[] | null;
  nivelRubrica?: Record<string, any> | null;
  emitidoAt: string;
  verifyUrl: string;
}): Promise<Uint8Array>;
