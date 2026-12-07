export const ARTICLE_CAPABILITIES: {
  CREATE_DRAFT: string; EDIT_DRAFT: string; SUBMIT_REVISION: string;
  APPROVE: string; RETURN: string; PUBLISH: string; ARCHIVE: string; VIEW_PRIVATE: string;
};
export const ARTICLE_ROLE_CAPABILITIES: Record<string, string[]>;
export function hasArticleCapability(roles: string[], capability: string): boolean;
export function sanitizeCuerpo(raw: string): string;
export function canonicalBody(cuerpo: string): string;
export function computeDigest(cuerpo: string): string;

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
