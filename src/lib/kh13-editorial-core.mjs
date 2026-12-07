export const ARTICLE_CAPABILITIES = {
  CREATE_DRAFT: 'create_draft',
  EDIT_DRAFT: 'edit_draft',
  SUBMIT_REVISION: 'submit_revision',
  APPROVE: 'approve',
  RETURN: 'return',
  PUBLISH: 'publish',
  ARCHIVE: 'archive',
  VIEW_PRIVATE: 'view_private',
};

const C = ARTICLE_CAPABILITIES;

export const ARTICLE_ROLE_CAPABILITIES = {
  autor_productor: [C.CREATE_DRAFT, C.EDIT_DRAFT, C.SUBMIT_REVISION, C.VIEW_PRIVATE],
  revisor: [C.APPROVE, C.RETURN, C.PUBLISH, C.ARCHIVE, C.VIEW_PRIVATE],
  superadmin: Object.values(C),
};

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) return [];
  return roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean);
}

export function hasArticleCapability(roles, capability) {
  if (!capability) return false;
  const list = normalizeRoles(roles);
  if (list.length === 0) return false;
  // Denegación por defecto: solo si algún rol tiene la capability explícita.
  return list.some((r) => (ARTICLE_ROLE_CAPABILITIES[r] || []).includes(capability));
}
