import { createHash, randomUUID } from 'node:crypto';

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
  // Elimina atributos de evento on*="...". El separador admite barra para cerrar el
  // vector <svg/onload=…> y variantes (<a href=x/onerror=…>), donde no hay espacio.
  s = s.replace(/[\s/]on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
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

export const ARTICLE_TRANSITIONS = [
  { from: 'borrador', to: 'en_revision', accion: 'SUBMIT_REVISION', capability: C.SUBMIT_REVISION, requiresMotivo: false },
  { from: 'en_revision', to: 'aprobada', accion: 'APPROVE', capability: C.APPROVE, requiresMotivo: true },
  { from: 'en_revision', to: 'borrador', accion: 'RETURN', capability: C.RETURN, requiresMotivo: true },
  { from: 'aprobada', to: 'publicada', accion: 'PUBLISH', capability: C.PUBLISH, requiresMotivo: true, requiresPublicFlag: true },
  { from: 'publicada', to: 'archivada', accion: 'ARCHIVE', capability: C.ARCHIVE, requiresMotivo: true },
  { from: 'aprobada', to: 'archivada', accion: 'ARCHIVE', capability: C.ARCHIVE, requiresMotivo: true },
];

export function findTransition(estado, accion) {
  const e = String(estado || '').trim().toLowerCase();
  const a = String(accion || '').trim().toUpperCase();
  return ARTICLE_TRANSITIONS.find((t) => t.from === e && t.accion === a) || null;
}

export function checkConcurrency(lockVersion, persistedLockVersion) {
  const lv = Number(lockVersion);
  const pv = Number(persistedLockVersion);
  if (!Number.isFinite(lv) || lv !== pv) {
    return { ok: false, status: 409, code: 'conflicto_concurrencia', error: 'El documento cambió desde tu última lectura. Recarga y reintenta.' };
  }
  return { ok: true };
}

export function assertNotSelfApproval(actorUsername, autorUsername) {
  const actor = String(actorUsername || '').trim().toLowerCase();
  const autor = String(autorUsername || '').trim().toLowerCase();
  if (actor && actor === autor) {
    return { ok: false, status: 403, code: 'autoaprobacion_prohibida', error: 'Un actor no puede aprobar una revisión que él mismo autoró (sin excepción).' };
  }
  return { ok: true };
}

const ACCIONES_DE_APROBACION = new Set([
  'APPROVE', 'PUBLISH',
]);

export function validateTransition({
  estado, accion, actorRoles, actorUsername, autorUsername,
  motivo, lockVersion, persistedLockVersion, publicEnabled = false,
}) {
  const transition = findTransition(estado, accion);
  if (!transition) {
    return { ok: false, status: 409, code: 'transicion_invalida', error: `Transición inválida: ${accion} desde ${estado}.` };
  }
  if (!hasArticleCapability(actorRoles, transition.capability)) {
    return { ok: false, status: 403, code: 'capability_denegada', error: `Tu rol no tiene permiso (${transition.capability}).` };
  }
  if (transition.requiresMotivo && !String(motivo || '').trim()) {
    return { ok: false, status: 422, code: 'motivo_requerido', error: 'Esta transición exige un motivo.' };
  }
  if (ACCIONES_DE_APROBACION.has(transition.accion)) {
    const self = assertNotSelfApproval(actorUsername, autorUsername);
    if (!self.ok) return self;
  }
  if (transition.requiresPublicFlag && publicEnabled !== true) {
    return { ok: false, status: 403, code: 'publicacion_deshabilitada', error: 'La publicación está deshabilitada (KH13_EDITORIAL_PUBLIC_ENABLED=false).' };
  }
  const conc = checkConcurrency(lockVersion, persistedLockVersion);
  if (!conc.ok) return conc;
  return { ok: true, transition, nextEstado: transition.to };
}

export const ESTADOS_REVISION = [
  'borrador', 'en_revision', 'aprobada', 'publicada', 'archivada',
];

export const ACCIONES_AUDIT_ARTICULO = [
  'transicion_articulo', 'creacion_articulo', 'creacion_revision',
  'aprobacion_articulo', 'publicacion_articulo',
  'retiro_articulo', 'archivo_articulo',
];

export function esRevisionInmutable(revision) {
  if (!revision) return false;
  const estado = String(revision.estado || '').toLowerCase();
  if (estado === 'publicada') return true;
  if (estado === 'aprobada' && String(revision.digest || '').trim()) return true;
  return false;
}

export function buildNuevaRevision({ articuloClave, numero, titulo, resumen, cuerpo, autorUsername }) {
  if (!String(articuloClave || '').trim()) return { ok: false, status: 400, error: 'articuloClave requerido' };
  if (!String(autorUsername || '').trim()) return { ok: false, status: 400, error: 'autorUsername requerido' };
  const n = Number(numero);
  if (!Number.isInteger(n) || n < 1) return { ok: false, status: 400, error: 'numero debe ser entero >= 1' };
  return {
    ok: true,
    data: {
      numero: n,
      titulo: String(titulo || '').trim(),
      resumen: (resumen === undefined || resumen === null) ? null : String(resumen),
      cuerpo: sanitizeCuerpo(cuerpo),
      estado: 'borrador',
      es_vigente: false,
      autor: String(autorUsername).trim().toLowerCase(),
      lock_version: 0,
    },
  };
}

export function buildEdicionBorrador({ actual, campos, lockVersion }) {
  if (!actual) return { ok: false, status: 404, error: 'Revisión no encontrada' };
  if (esRevisionInmutable(actual)) {
    return { ok: false, status: 409, code: 'revision_inmutable', error: 'Las revisiones publicadas/aprobadas con digest son inmutables. Crea una revisión nueva.' };
  }
  if (String(actual.estado || '').toLowerCase() !== 'borrador') {
    return { ok: false, status: 409, code: 'solo_borrador_editable', error: 'Solo se editan revisiones en estado borrador.' };
  }
  const conc = checkConcurrency(lockVersion, actual.lock_version);
  if (!conc.ok) return conc;
  const data = {};
  if (campos.titulo !== undefined) data.titulo = String(campos.titulo || '').trim();
  if (campos.resumen !== undefined) data.resumen = campos.resumen === null ? null : String(campos.resumen);
  if (campos.cuerpo !== undefined) data.cuerpo = sanitizeCuerpo(campos.cuerpo);
  if (campos.motivo !== undefined) data.motivo = String(campos.motivo || '');
  data.lock_version = Number(actual.lock_version) + 1;
  return { ok: true, data, nextLockVersion: data.lock_version };
}

export function buildAuditEntry({ accion, actorUsername, actorRole, clave, estadoAnterior, estadoNuevo, motivo, metadata }) {
  const ocurrido = new Date().toISOString();
  return {
    event_key: `kh13:${clave}:${accion}:${ocurrido}:${randomUUID()}`,
    recurso_slug: String(clave || ''),
    accion: String(accion || ''),
    actor_username: String(actorUsername || ''),
    actor_role: String(actorRole || actorUsername || ''),
    editorial_role: String(actorRole || ''),
    estado_editorial_anterior: estadoAnterior === undefined ? null : estadoAnterior,
    estado_editorial_nuevo: estadoNuevo === undefined ? null : estadoNuevo,
    observaciones: motivo ? String(motivo) : null,
    metadata_json: metadata && typeof metadata === 'object' ? metadata : {},
    ocurrido_at: ocurrido,
  };
}

// Gate de la proyección pública (spec §5.4): con el flag apagado o sin revisión
// publicada+vigente se responde 404 sin revelar que el artículo existe.
export function proyeccionPermitida({ publicEnabled, revision }) {
  if (publicEnabled !== true) return { ok: false, status: 404, code: 'no_encontrado' };
  if (!revision) return { ok: false, status: 404, code: 'no_encontrado' };
  if (String(revision.estado || '').toLowerCase() !== 'publicada') return { ok: false, status: 404, code: 'no_encontrado' };
  if (revision.es_vigente !== true) return { ok: false, status: 404, code: 'no_encontrado' };
  return { ok: true, revision };
}
