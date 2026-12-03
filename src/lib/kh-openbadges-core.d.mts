export const OPEN_BADGE_VERSION: string;
export const OPEN_BADGE_CONTEXTS: string[];

export function isOpenBadge3Eligible(certificado: Record<string, any> | null | undefined): {
  eligible: boolean;
  reason: string;
  execScore?: number;
  promedio?: number;
};

export function buildOpenBadge3Assertion(input?: {
  certificado?: Record<string, any> | null;
  matricula?: Record<string, any> | null;
  recurso?: Record<string, any> | null;
  entregas?: Array<Record<string, any>>;
  appUrl?: string;
}):
  | { ok: true; badge: Record<string, any>; evidenceCount: number }
  | { ok: false; reason: string };
