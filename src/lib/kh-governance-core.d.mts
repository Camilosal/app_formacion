export const PRODUCTION_STATES: string[];
export const EDITORIAL_ROLES: string[];
export const EDITORIAL_ROLE_LABELS: Record<string, string>;
export const GOVERNANCE_CAPABILITIES: Record<string, string>;
export const ROLE_CAPABILITIES_MATRIX: Record<string, string[]>;
export const PEDAGOGICAL_GATE_CRITERIA: Array<{ key: string; label: string; description: string }>;
export const FICHA_22_FIELDS: string[];
export const EDITORIAL_TRANSITIONS: Array<{
  from: string;
  to: string;
  capability: string;
  requiresTechnicalApproval: boolean;
  requiresPedagogicalGate: boolean;
  requiresObservations: boolean;
  action: string;
  label: string;
}>;

export function normalizeEditorialRoles(input?: { role?: string; editorialRole?: string; editorialRoles?: string[] }): string[];
export function deriveBaseRoleFromEditorialRoles(editorialRoles?: string[], currentBaseRole?: string): 'superadmin' | 'revisor' | 'operador';
export function operatorMatchesResourceBrand(operatorSession: any, recurso?: Record<string, any> | null): boolean;
export function hasOperatorCapability(operatorSession: any, capability: string, recurso?: Record<string, any> | null): boolean;
export function findEditorialTransition(fromState: string, toState: string): any;
export function listAllowedTransitionsForSession(input?: {
  estadoActual?: string;
  operatorSession?: any;
  recurso?: Record<string, any> | null;
}): Array<Record<string, any>>;
export function scanForbiddenVakContent(payload?: Record<string, any>): Array<{ path: string; reason: string }>;
export function normalizePedagogicalGate(rawGate?: any): {
  estado: string;
  actor: string | null;
  rol: string | null;
  fecha: string | null;
  observaciones: string | null;
  criterios: Record<string, boolean>;
};
export function evaluatePedagogicalGate(input?: {
  recurso?: Record<string, any>;
  gobernanza?: Record<string, any>;
  overrideCriteria?: Record<string, unknown> | null;
  observaciones?: string;
}): {
  ok: boolean;
  passedCount: number;
  totalCriteria: number;
  missingCriteria: string[];
  vakHits: Array<{ path: string; reason: string }>;
  criterios: Record<string, boolean>;
};
export function evaluateFicha22Completeness(input?: {
  recurso?: Record<string, any>;
  bundle?: Record<string, any> | null;
  gobernanza?: Record<string, any>;
}): {
  total: number;
  filled: number;
  missing: string[];
  fields: Record<string, string>;
};
export function evaluateEditorialTransition(input?: Record<string, any>): Record<string, any>;
export function evaluateMaturityTransition(input?: Record<string, any>): Record<string, any>;
export function buildGovernanceAuditPayload(input: Record<string, any>): Record<string, any>;
