import { resolveSubjectKey } from './evidencias-acl.mjs';
import { evaluateFourLevelRubric } from './kh-competencias-rubrica.mjs';

export const ENTREGA_PRIVACY_LEVELS = [
  'privada_titular',
  'compartible_anonimizada',
  'publicable_autorizada',
];

export const ENTREGA_PRIVACY_LABELS = {
  privada_titular: 'Privada (solo tú y revisores autorizados)',
  compartible_anonimizada: 'Portafolio abierto anónimo (sin nombre ni archivos privados)',
  publicable_autorizada: 'Portafolio abierto con atribución (consentimiento revocable)',
};

export function validatePortfolioConsentUpdate({
  entrega,
  subjectKey,
  privacidad,
  autorAliasPublico = null,
  now = new Date(),
} = {}) {
  if (!entrega || typeof entrega !== 'object') {
    return { ok: false, status: 404, error: 'Entrega práctica no encontrada.' };
  }
  const cleanSubject = String(subjectKey || '').trim();
  if (!cleanSubject) {
    return { ok: false, status: 401, error: 'Autenticación requerida.' };
  }

  const ownerByMatricula = entrega.matricula?.estudiante ? resolveSubjectKey(entrega.matricula.estudiante) : '';
  const ownerByProyecto = String(entrega.proyecto?.subject_key || '').trim();
  if (cleanSubject !== ownerByMatricula && cleanSubject !== ownerByProyecto) {
    return { ok: false, status: 403, error: 'Solo la persona titular puede cambiar el consentimiento de esta evidencia.' };
  }

  const targetPrivacidad = String(privacidad || '').trim();
  if (!ENTREGA_PRIVACY_LEVELS.includes(targetPrivacidad)) {
    return { ok: false, status: 400, error: `Nivel de privacidad inválido: ${targetPrivacidad}` };
  }

  const nowIso = now instanceof Date ? now.toISOString() : new Date().toISOString();
  const aliasClean =
    typeof autorAliasPublico === 'string' && autorAliasPublico.trim()
      ? autorAliasPublico.trim().slice(0, 80)
      : null;

  if (targetPrivacidad === 'privada_titular') {
    return {
      ok: true,
      status: 200,
      action: 'revoked',
      patch: {
        privacidad: 'privada_titular',
        consentimiento_revocado_at: nowIso,
        autor_alias_publico: null,
      },
    };
  }

  return {
    ok: true,
    status: 200,
    action: 'granted',
    patch: {
      privacidad: targetPrivacidad,
      consentimiento_publicacion_at: nowIso,
      consentimiento_revocado_at: null,
      autor_alias_publico: targetPrivacidad === 'publicable_autorizada' ? aliasClean : null,
    },
  };
}

export function isEntregaPublicPortfolioEligible(entrega) {
  if (!entrega || typeof entrega !== 'object') return false;
  if (entrega.estado_revision !== 'aprobada') return false;
  const priv = String(entrega.privacidad || 'privada_titular').trim();
  if (priv !== 'publicable_autorizada' && priv !== 'compartible_anonimizada') return false;

  const grantedAt = entrega.consentimiento_publicacion_at ? new Date(entrega.consentimiento_publicacion_at).getTime() : 0;
  const revokedAt = entrega.consentimiento_revocado_at ? new Date(entrega.consentimiento_revocado_at).getTime() : 0;
  if (revokedAt && (!grantedAt || revokedAt >= grantedAt)) {
    return false;
  }
  return true;
}

export function isEntregaFilePubliclyAuthorized(entrega) {
  return isEntregaPublicPortfolioEligible(entrega) && entrega?.privacidad === 'publicable_autorizada';
}

export function projectPublicPortfolioCard(entrega) {
  if (!isEntregaPublicPortfolioEligible(entrega)) return null;
  const priv = entrega.privacidad;
  const studentNameRaw = String(entrega.matricula?.estudiante?.nombre || '').trim();
  const firstName = studentNameRaw ? studentNameRaw.split(/\s+/)[0] : 'Participante del Hub';
  const autorVisible =
    priv === 'compartible_anonimizada'
      ? 'Aprendiz del Hub (anónimo)'
      : String(entrega.autor_alias_publico || '').trim() || firstName;

  const scores = entrega.rubrica_evaluacion_json?.scores || null;
  const peerReviews = Array.isArray(entrega.revisiones_pares_json) ? entrega.revisiones_pares_json : [];

  return {
    documentId: entrega.documentId,
    privacidad: priv,
    autorVisible,
    programaTitulo: entrega.matricula?.programa?.titulo || entrega.proyecto?.titulo || 'Experiencia Hub',
    programaSlug: entrega.matricula?.programa?.slug || null,
    marcaNombre: entrega.matricula?.programa?.marca?.nombre || 'Iwagé Conocimiento',
    leccionTitulo: entrega.leccion?.titulo || null,
    origen: entrega.origen || 'aula',
    evidenciaTexto: entrega.evidencia_texto || null,
    errorObservadoEmt: entrega.error_observado_emt || null,
    reflexionMetacognitiva: entrega.reflexion_metacognitiva || null,
    rubricaNivelPromedio: entrega.rubrica_evaluacion_json?.promedio ?? null,
    rubricaNivelEjecucion: scores?.B_ejecucion ?? null,
    paresCount: peerReviews.length,
    consentimientoPublicacionAt: entrega.consentimiento_publicacion_at || null,
    revisadoAt: entrega.revisado_at || null,
    tieneArchivoPublico:
      priv === 'publicable_autorizada' && Boolean(entrega.archivo_privado_ruta || entrega.archivo?.url),
    archivoPublicoUrl:
      priv === 'publicable_autorizada' && (entrega.archivo_privado_ruta || entrega.archivo?.url)
        ? `/api/portafolio/evidencias/${encodeURIComponent(entrega.documentId)}/archivo`
        : null,
  };
}

export function validatePeerReviewSubmission({
  entrega,
  reviewerSubjectKey,
  reviewerNombre = 'Par revisor',
  reviewerMatriculas = [],
  rubricScores = {},
  comentario = '',
  now = new Date(),
} = {}) {
  if (!entrega || typeof entrega !== 'object') {
    return { ok: false, status: 404, error: 'Entrega no encontrada.' };
  }
  const cleanReviewer = String(reviewerSubjectKey || '').trim();
  if (!cleanReviewer) {
    return { ok: false, status: 401, error: 'Autenticación requerida.' };
  }

  const ownerKey = entrega.matricula?.estudiante ? resolveSubjectKey(entrega.matricula.estudiante) : '';
  if (ownerKey && ownerKey === cleanReviewer) {
    return {
      ok: false,
      status: 403,
      code: 'self_review_forbidden',
      error: 'No puedes evaluar tu propia entrega práctica.',
    };
  }

  if (!isEntregaPublicPortfolioEligible(entrega) && entrega.estado_revision === 'pendiente') {
    // Permitir evaluación entre pares dentro de la misma cohorte/programa aunque siga en proceso
  }

  const targetProgramaDocId = entrega.matricula?.programa?.documentId || null;
  const eligiblePeer = Array.isArray(reviewerMatriculas)
    ? reviewerMatriculas.some(
        (m) =>
          (m?.estado === 'activa' || m?.estado === 'completada') &&
          (!targetProgramaDocId || m?.programa?.documentId === targetProgramaDocId),
      )
    : false;
  if (!eligiblePeer) {
    return {
      ok: false,
      status: 403,
      code: 'peer_not_enrolled',
      error: 'Solo participantes con matrícula activa/completada en este programa pueden emitir revisión entre pares.',
    };
  }

  const cleanComment = String(comentario || '').trim();
  if (cleanComment.length < 15) {
    return { ok: false, status: 400, error: 'El feedback entre pares debe tener al menos 15 caracteres constructivos.' };
  }

  const evaluated = evaluateFourLevelRubric(rubricScores, { evaluador: cleanReviewer });
  if (!evaluated.ok) {
    return { ok: false, status: 400, error: evaluated.error };
  }

  const prevList = Array.isArray(entrega.revisiones_pares_json) ? [...entrega.revisiones_pares_json] : [];
  const nextEntry = {
    reviewerSubjectKey: cleanReviewer,
    reviewerLabel: String(reviewerNombre || 'Par').trim().split(/\s+/)[0] || 'Par',
    scores: evaluated.scores,
    promedio: evaluated.promedio,
    aprobadaSugerida: evaluated.aprobada,
    comentario: cleanComment.slice(0, 1200),
    revisadoAt: now instanceof Date ? now.toISOString() : new Date().toISOString(),
  };

  const idx = prevList.findIndex((r) => r?.reviewerSubjectKey === cleanReviewer);
  if (idx >= 0) {
    prevList[idx] = nextEntry;
  } else {
    prevList.push(nextEntry);
  }

  return {
    ok: true,
    status: 200,
    review: nextEntry,
    revisionesPares: prevList,
  };
}
