export const ARTICLE_CAPABILITIES: {
  CREATE_DRAFT: string; EDIT_DRAFT: string; SUBMIT_REVISION: string;
  APPROVE: string; RETURN: string; PUBLISH: string; ARCHIVE: string; VIEW_PRIVATE: string;
};
export const ARTICLE_ROLE_CAPABILITIES: Record<string, string[]>;
export function hasArticleCapability(roles: string[], capability: string): boolean;
export function sanitizeCuerpo(raw: string): string;
export function canonicalBody(cuerpo: string): string;
export function computeDigest(cuerpo: string): string;
