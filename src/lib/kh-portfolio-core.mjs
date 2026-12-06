import { resolveSubjectKey } from './evidencias-acl.mjs';
import { isFeaturedEntrega } from './facilitator-analytics-core.mjs';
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
    destacado: isFeaturedEntrega(entrega),
    programaTitulo: entrega.matricula?.programa?.titulo || entrega.proyecto?.titulo || 'Experiencia Hub',
    programaSlug: entrega.matricula?.programa?.slug || null,
    marcaNombre: entrega.matricula?.programa?.marca?.nombre || 'Iwagé Conocimiento',
    marcaSlug: entrega.matricula?.programa?.marca?.slug || null,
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

export const PORTFOLIO_SORT_OPTIONS = [
  { value: 'destacados', label: 'Destacados primero' },
  { value: 'recientes', label: 'Más recientes' },
  { value: 'rubrica', label: 'Mayor evaluación práctica' },
];

function normalizeSearchText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function resolveCardTimestamp(card) {
  const raw = card?.consentimientoPublicacionAt || card?.revisadoAt || '';
  if (!raw) return 0;
  const ms = new Date(raw).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

export function extractPortfolioFacets(cards = []) {
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  const marcasMap = new Map();
  const programasMap = new Map();
  let destacadosCount = 0;
  let conAdjuntoCount = 0;

  for (const card of list) {
    if (card.destacado) destacadosCount += 1;
    if (card.tieneArchivoPublico) conAdjuntoCount += 1;

    const marcaLabel = String(card.marcaNombre || '').trim();
    const marcaValue = String(card.marcaSlug || marcaLabel).trim();
    if (marcaValue && marcaLabel) {
      const existing = marcasMap.get(marcaValue);
      if (existing) {
        existing.count += 1;
      } else {
        marcasMap.set(marcaValue, { value: marcaValue, label: marcaLabel, count: 1 });
      }
    }

    const programaLabel = String(card.programaTitulo || '').trim();
    const programaValue = String(card.programaSlug || programaLabel).trim();
    if (programaValue && programaLabel) {
      const existing = programasMap.get(programaValue);
      if (existing) {
        existing.count += 1;
      } else {
        programasMap.set(programaValue, { value: programaValue, label: programaLabel, count: 1 });
      }
    }
  }

  const byLabel = (a, b) => a.label.localeCompare(b.label, 'es');
  return {
    total: list.length,
    destacadosCount,
    conAdjuntoCount,
    marcas: Array.from(marcasMap.values()).sort(byLabel),
    programas: Array.from(programasMap.values()).sort(byLabel),
  };
}

export function filterAndSortPortfolioCards(
  cards = [],
  {
    q = '',
    marca = '',
    programa = '',
    soloDestacados = false,
    conAdjunto = false,
    orden = 'destacados',
  } = {},
) {
  const list = Array.isArray(cards) ? cards.filter(Boolean) : [];
  const queryNorm = normalizeSearchText(q);
  const marcaClean = String(marca || '').trim();
  const programaClean = String(programa || '').trim();
  const sortMode = PORTFOLIO_SORT_OPTIONS.some((opt) => opt.value === orden) ? orden : 'destacados';

  const filtered = list.filter((card) => {
    if (soloDestacados && !card.destacado) return false;
    if (conAdjunto && !card.tieneArchivoPublico) return false;

    if (marcaClean && card.marcaSlug !== marcaClean && card.marcaNombre !== marcaClean) {
      return false;
    }

    if (programaClean && card.programaSlug !== programaClean && card.programaTitulo !== programaClean) {
      return false;
    }

    if (queryNorm) {
      const haystack = normalizeSearchText(
        [
          card.programaTitulo,
          card.leccionTitulo,
          card.marcaNombre,
          card.autorVisible,
          card.evidenciaTexto,
          card.reflexionMetacognitiva,
          card.errorObservadoEmt,
        ]
          .filter(Boolean)
          .join(' '),
      );
      if (!haystack.includes(queryNorm)) return false;
    }

    return true;
  });

  return [...filtered].sort((a, b) => {
    const timeDiff = resolveCardTimestamp(b) - resolveCardTimestamp(a);
    const featuredDiff = Number(Boolean(b.destacado)) - Number(Boolean(a.destacado));
    const rubricDiff = Number(b.rubricaNivelPromedio || 0) - Number(a.rubricaNivelPromedio || 0);

    if (sortMode === 'recientes') {
      if (timeDiff !== 0) return timeDiff;
      return featuredDiff;
    }

    if (sortMode === 'rubrica') {
      if (rubricDiff !== 0) return rubricDiff;
      if (featuredDiff !== 0) return featuredDiff;
      return timeDiff;
    }

    if (featuredDiff !== 0) return featuredDiff;
    return timeDiff;
  });
}
