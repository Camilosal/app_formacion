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
