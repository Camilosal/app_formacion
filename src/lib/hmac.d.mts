export declare const DEFAULT_MAX_SKEW_SECONDS: number;
export declare const DEFAULT_SSO_TTL_SECONDS: number;

export function sha256Hex(rawBody: string): string;
export function buildCanonicalMessage(input: {
  timestamp: string;
  method: string;
  pathAndQuery: string;
  rawBody: string;
}): string;
export function signCanonicalRequest(input: {
  secret: string;
  timestamp?: string | number;
  method: string;
  pathAndQuery: string;
  rawBody: string;
}): { timestamp: string; signature: string; message: string };
export function verifyCanonicalRequest(input: {
  secret: string;
  timestampHeader: string | null | undefined;
  signatureHeader: string | null | undefined;
  method: string;
  pathAndQuery: string;
  rawBody: string;
  nowMs?: number;
  maxSkewSeconds?: number;
}): { ok: boolean; reason?: string };

export interface SsoClaims {
  email: string;
  nombre: string;
  nonce: string;
  source: string;
  reservasUserId: string | null;
  reservasClienteId: string | null;
  iwagranjaUserId: string | null;
  rol: string | null;
  aliadoId: string | null;
  entitlements: string[];
  redirectTo: string;
}

export function signSsoPayload(input: {
  secret: string;
  payload: Record<string, unknown>;
}): { payload: string; sig: string };
export function verifySsoPayload(input: {
  secret: string;
  encodedPayload: string | null | undefined;
  signature: string | null | undefined;
  nowMs?: number;
}): { ok: boolean; reason?: string; claims?: SsoClaims };
export function sanitizeRedirectPath(rawPath: unknown, fallback?: string): string;
