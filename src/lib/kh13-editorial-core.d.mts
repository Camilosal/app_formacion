export const ARTICLE_CAPABILITIES: {
  CREATE_DRAFT: string; EDIT_DRAFT: string; SUBMIT_REVISION: string;
  APPROVE: string; RETURN: string; PUBLISH: string; ARCHIVE: string; VIEW_PRIVATE: string;
};
export const ARTICLE_ROLE_CAPABILITIES: Record<string, string[]>;
export function hasArticleCapability(roles: string[], capability: string): boolean;
export function sanitizeCuerpo(raw: string): string;

/**
 * Sello íntegro de la revisión — contrato `kh13.digest.v1` (VE-03).
 * El contrato completo (campos sellados, regla de whitespace, regla null/ausente,
 * formato del valor y compatibilidad con v0) está documentado en kh13-editorial-core.mjs.
 */
export const DIGEST_SCHEME: 'kh13.digest.v1';
export const DIGEST_SCHEME_LEGACY: 'kh13.digest.v0';
export const VERSION_CANONICALIZACION: 2;
export type EsquemaDigest = 'ausente' | 'v1' | 'v0' | 'invalido';
export type SelloErrorCode =
  | 'identidad_no_canonica' | 'numero_invalido' | 'fuentes_inestables'
  | 'digest_ausente' | 'digest_legacy_v0' | 'digest_invalido'
  | 'digest_inconsistente' | 'sello_no_calculable' | 'sin_sello' | 'v1_verificado';
export interface SelloRevisionFields {
  clave?: string | null; numero?: number | string | null; titulo?: string | null;
  resumen?: string | null; cuerpo?: string | null; fuentes?: unknown; fuentes_json?: unknown;
  digest?: string | null; estado?: string | null;
  articulo?: { clave?: string | null; attributes?: { clave?: string | null } } | string | null;
}
export class SelloRevisionError extends Error { code: SelloErrorCode }
export function esquemaDigest(valor: unknown): EsquemaDigest;
export function esDigestLegacyV0(valor: unknown): boolean;
export function normalizarTextoEditorial(valor: unknown): string;
/** Regla v1 del texto de `cuerpo` (line-oriented; NO colapsa el flujo completo). */
export function canonicalBody(cuerpo: string): string;
/** Regla antigua (v0): colapso total de whitespace. Solo para reconocer legado. */
export function canonicalBodyV0(cuerpo: unknown): string;
/** Digest v0 (hex puro, cuerpo-only). Trazabilidad; nunca verifica un v1. */
export function computeDigestV0(cuerpo: unknown): string;
export function canonizarJsonSeguro(valor: unknown, camino?: string, vistos?: Set<object>): string;
export function construirObjetoCanonicoSello(
  fila: SelloRevisionFields | null | undefined, claveArticulo?: string | null,
): Record<string, unknown>;
/** `kh13.digest.v1:<64 hex>`. Lanza SelloRevisionError si el sello no sería íntegro. */
export function sellarRevision(fila: SelloRevisionFields | null | undefined, claveArticulo?: string | null): string;
export function revisionAfirmaSellada(fila: SelloRevisionFields | null | undefined): boolean;
export function verificarSelloRevision(
  fila: SelloRevisionFields | null | undefined, claveArticulo?: string | null,
): { ok: boolean; esquema: EsquemaDigest; code: SelloErrorCode; error: string | null };
export function auditarSelloRevision(
  fila: SelloRevisionFields | null | undefined, claveArticulo?: string | null,
): { esquema: EsquemaDigest; verificado: boolean | null; code: SelloErrorCode };

export interface ArticleTransition {
  from: string; to: string; accion: string; capability: string;
  requiresMotivo: boolean; requiresPublicFlag?: boolean;
}
export const ARTICLE_TRANSITIONS: ArticleTransition[];
export function findTransition(estado: string, accion: string): ArticleTransition | null;
export function checkConcurrency(lockVersion: number, persistedLockVersion: number):
  | { ok: true }
  | { ok: false; status: 409; code: 'conflicto_concurrencia'; error: string };
export function assertNotSelfApproval(actorUsername: string, autorUsername: string):
  | { ok: true }
  | { ok: false; status: 403; code: 'autoaprobacion_prohibida'; error: string };
export function validateTransition(input: {
  estado: string; accion: string; actorRoles: string[]; actorUsername: string;
  autorUsername: string; motivo?: string; lockVersion: number;
  persistedLockVersion: number; publicEnabled?: boolean;
}):
  | { ok: true; transition: ArticleTransition; nextEstado: string }
  | { ok: false; status: number; code?: string; error: string };

export const ESTADOS_REVISION: string[];
export const ACCIONES_AUDIT_ARTICULO: string[];
export function esRevisionInmutable(revision: Record<string, any> | null | undefined): boolean;
export function buildNuevaRevision(input: {
  articuloClave: string; numero: number; titulo?: string; resumen?: string | null;
  cuerpo?: string; autorUsername: string;
}): { ok: true; data: Record<string, any> } | { ok: false; status: number; error: string };
export function buildEdicionBorrador(input: {
  actual: Record<string, any> | null; campos: Record<string, any>; lockVersion: number;
}):
  | { ok: true; data: Record<string, any>; nextLockVersion: number }
  | { ok: false; status: number; code?: string; error: string };
export function buildAuditEntry(input: {
  accion: string; actorUsername: string; actorRole?: string; clave: string;
  estadoAnterior?: string | null; estadoNuevo?: string | null;
  motivo?: string | null; metadata?: Record<string, any>;
}): Record<string, any>;

export function proyeccionPermitida(input: {
  publicEnabled: boolean; revision: Record<string, any> | null;
}): { ok: true; revision: Record<string, any> } | { ok: false; status: 404; code: string };

/**
 * KH-13.1-R1 · R1/Minor-6 + R1/Important-5: un solo sitio traduce el 23505 de PostgreSQL a
 * «chocó contra ESTE índice UNIQUE». El nombre va ANCLADO en el patrón (no la firma genérica),
 * así que un duplicado de otro índice del mismo INSERT no puede colar como conflicto de identidad.
 */
export function esViolacionDeIndiceUnico(err: unknown, indices: string | string[]): boolean;
