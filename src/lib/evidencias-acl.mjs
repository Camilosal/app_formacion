import { sanitizeSegment } from './private-storage.mjs';

export function resolveSubjectKey(estudiante) {
  if (!estudiante || typeof estudiante !== 'object') {
    return 'est_anon';
  }
  const explicit = typeof estudiante.subject_key === 'string' ? estudiante.subject_key.trim() : '';
  if (explicit) {
    return sanitizeSegment(explicit, 'est_anon');
  }
  const docId = typeof estudiante.documentId === 'string' ? estudiante.documentId.trim() : '';
  if (docId) {
    return `est_${sanitizeSegment(docId, 'anon')}`;
  }
  if (estudiante.id !== undefined && estudiante.id !== null) {
    return `est_id_${sanitizeSegment(String(estudiante.id), 'anon')}`;
  }
  return 'est_anon';
}

function normalizeScopeList(items) {
  if (!Array.isArray(items)) return [];
  return items.map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);
}

export function canAccessEvidencia({ entrega, portalSession = null, operatorSession = null }) {
  if (!entrega || typeof entrega !== 'object') {
    return { allowed: false, status: 404, reason: 'not_found' };
  }

  if (!portalSession && !operatorSession) {
    return { allowed: false, status: 401, reason: 'unauthenticated' };
  }

  const owner = entrega.matricula?.estudiante || null;
  if (portalSession && owner) {
    const ownerDocId = typeof owner.documentId === 'string' ? owner.documentId.trim() : '';
    const sessionDocId = typeof portalSession.estudianteDocumentId === 'string'
      ? portalSession.estudianteDocumentId.trim()
      : '';
    const ownerSubject = typeof owner.subject_key === 'string' ? owner.subject_key.trim() : '';
    const sessionSubject = typeof portalSession.subjectKey === 'string' ? portalSession.subjectKey.trim() : '';

    const docMatches = Boolean(ownerDocId && sessionDocId && ownerDocId === sessionDocId);
    const subjectMatches = Boolean(ownerSubject && sessionSubject && ownerSubject === sessionSubject);
    if (docMatches || subjectMatches) {
      return { allowed: true, status: 200, actor: 'owner' };
    }
  }

  if (operatorSession) {
    if (operatorSession.canReviewEvidencias !== true) {
      return { allowed: false, status: 403, reason: 'operator_without_review_permission' };
    }

    const role = String(operatorSession.role || '').trim().toLowerCase();
    if (role === 'superadmin') {
      return { allowed: true, status: 200, actor: 'superadmin_reviewer' };
    }

    const allowedMarcas = normalizeScopeList(operatorSession.marcas);
    const allowedProgramas = normalizeScopeList(operatorSession.programas);
    const programaSlug = String(entrega.matricula?.programa?.slug || '').trim().toLowerCase();
    const marcaSlug = String(entrega.matricula?.programa?.marca?.slug || '').trim().toLowerCase();

    const marcaMatch = Boolean(marcaSlug && allowedMarcas.includes(marcaSlug));
    const programaMatch = Boolean(programaSlug && allowedProgramas.includes(programaSlug));
    if (marcaMatch || programaMatch) {
      return { allowed: true, status: 200, actor: 'scoped_reviewer' };
    }

    return { allowed: false, status: 403, reason: 'operator_out_of_scope' };
  }

  return { allowed: false, status: 403, reason: 'not_owner' };
}
