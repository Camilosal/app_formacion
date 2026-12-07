import { createHash } from 'node:crypto';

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

export function sanitizeCuerpo(raw) {
  let s = typeof raw === 'string' ? raw : '';
  // Elimina elementos <script>...</script> y <style>...</style> con contenido.
  s = s.replace(/<\s*(script|style)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  // Elimina cualquier etiqueta script/style huérfana.
  s = s.replace(/<\s*\/?\s*(script|style)\b[^>]*>/gi, '');
  // Elimina atributos de evento on*="...".
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutraliza URLs peligrosas en href/src.
  s = s.replace(/(href|src)\s*=\s*("|')?\s*(javascript|data)\s*:[^"'>\s]*("|')?/gi, '$1="#"');
  return s.trim();
}

export function canonicalBody(cuerpo) {
  const s = typeof cuerpo === 'string' ? cuerpo : '';
  return s.replace(/\s+/g, ' ').trim();
}

export function computeDigest(cuerpo) {
  return createHash('sha256').update(canonicalBody(cuerpo), 'utf8').digest('hex');
}
