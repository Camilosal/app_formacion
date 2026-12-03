export const DEFAULT_IWAGRANJA_INCLUDED_SLUGS: string[];
export const IWAGRANJA_ROUTE_PREFIX: string;

export function resolveIdentityCandidate(input: {
  existingByReservasUserId?: Record<string, any> | null;
  existingByReservasClienteId?: Record<string, any> | null;
  existingByIwaGranjaUserId?: Record<string, any> | null;
  existingByEmail?: Record<string, any> | null;
  incoming?: {
    email?: string | null;
    reservasUserId?: string | null;
    reservasClienteId?: string | null;
    iwagranjaUserId?: string | null;
  };
}): {
  action: 'create' | 'use' | 'link_and_use' | 'conflict';
  student?: Record<string, any> | null;
  linkFields?: Record<string, string>;
  reason?: string;
  matchedKeys?: string[];
};

export function parseIwaGranjaIncludedSlugs(envValue?: string | null): string[];

export function isResourceAllowedForIwaGranjaSubscription(input: {
  recursoSlug?: string | null;
  oferta?: Record<string, any> | null;
  includedSlugs?: string[];
}): { allowed: boolean; reason: string };

export function validateIncomingPaymentConsistency(input: {
  oferta?: Record<string, any> | null;
  amountInCents?: number | null;
  montoCop?: number | null;
  currency?: string | null;
  origenActivacion?: string;
}): {
  ok: boolean;
  reason?: string;
  expectedCurrency?: string;
  actualCurrency?: string;
  expectedAmountInCents?: number;
  actualAmountInCents?: number;
};

export function evaluateGrantTransition(input: {
  eventType: string;
  existingGrant?: Record<string, any> | null;
  occurredAt?: string | null;
}): {
  action:
    | 'create_active'
    | 'activate_pending'
    | 'idempotent'
    | 'ignore_out_of_order'
    | 'create_revoked_tombstone'
    | 'revoke_existing'
    | 'expire_existing'
    | 'noop'
    | 'unsupported_event';
  reason: string;
};

export function isGrantCurrentlyActive(grant: Record<string, any> | null | undefined, now?: Date): boolean;

export function computeMatriculaStatusAfterGrantChange(input: {
  currentMatricula?: Record<string, any> | null;
  remainingGrants?: Array<Record<string, any>>;
  hasCertificado?: boolean;
  now?: Date;
}): 'activa' | 'completada' | 'en_revision' | 'revocada' | null;

export function evaluateAssetDownloadAccess(input: {
  activo?: Record<string, any> | null;
  version?: Record<string, any> | null;
  recurso?: Record<string, any> | null;
  session?: Record<string, any> | null;
  isOperator?: boolean;
  operatorCanAccessBrand?: boolean;
  grants?: Array<Record<string, any>>;
  legacyMatricula?: Record<string, any> | null;
  isMigratedResource?: boolean;
  now?: Date;
}): {
  allowed: boolean;
  status: number;
  code?: string;
  reason?: string;
  grantCodigo?: string | null;
};

export function canOperatorAccessRecurso(input: {
  operatorSession?: Record<string, any> | null;
  recurso?: Record<string, any> | null;
}): boolean;
