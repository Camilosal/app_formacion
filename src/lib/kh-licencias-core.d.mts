export const INSTITUTIONAL_ENTITY_TYPES: string[];
export const INSTITUTIONAL_STATES: string[];
export const ENTITY_TYPE_LABELS: Record<string, string>;

export function normalizeRedemptionCode(raw: unknown): string;
export function generateInstitutionalRedemptionCode(prefix?: string): string;
export function hashRedemptionCode(code: string): string;
export function buildCodeTail(code: string): string;
export function normalizeInstitutionalSeats(rawSeats: unknown): Array<{
  email: string | null;
  subjectKey: string | null;
  nombre: string | null;
  estado: 'activo' | 'revocado';
  grantCodigo: string | null;
  via: 'codigo' | 'directo';
  assignedAt: string | null;
  revokedAt: string | null;
}>;
export function evaluateInstitutionalSeatAvailability(input?: {
  licencia?: Record<string, any> | null;
  targetEmail?: string | null;
  targetSubjectKey?: string | null;
  now?: Date | string | number;
}): Record<string, any>;
export function isInstitutionalCoordinator(input?: {
  licencia?: Record<string, any> | null;
  subjectKey?: string | null;
  email?: string | null;
  operatorSession?: Record<string, any> | null;
}): boolean;
export function buildInstitutionalGrantPayload(input: {
  licencia: Record<string, any>;
  recurso: Record<string, any>;
  edicion?: Record<string, any> | null;
  beneficiary: { email: string; nombre?: string | null; subjectKey?: string | null };
  via?: 'codigo' | 'directo';
}): Record<string, any>;
export function summarizeInstitutionalProgress(input?: {
  licencia?: Record<string, any> | null;
  matriculas?: Array<Record<string, any>>;
  certificados?: Array<Record<string, any>>;
}): Record<string, any>;
