export const CONTRIBUTION_TYPES = ['pregunta', 'aporte', 'reporte_campo', 'respuesta'];
export const MODERATION_STATES = ['pendiente', 'publicada', 'oculta', 'resuelta'];
export const PARTICIPANT_ROLES = ['aprendiz', 'peer_mentor', 'mediador', 'aliado'];

export const CONTRIBUTION_TYPE_LABELS = {
  pregunta: 'Pregunta técnica',
  aporte: 'Aporte / Solución aplicada',
  reporte_campo: 'Reporte de fallo / EMT en campo',
  respuesta: 'Respuesta / Mentoría',
};

export const PARTICIPANT_ROLE_LABELS = {
  aprendiz: 'Aprendiz',
  peer_mentor: 'Peer Mentor',
  mediador: 'Mediador cultural',
  aliado: 'Aliado / Maestro',
};

function cleanStr(value) {
  return String(value ?? '').trim();
}

export function sanitizePublicAlias(rawAlias, fallback = 'Participante Hub') {
  const clean = cleanStr(rawAlias).replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '').trim();
  return clean.length >= 2 ? clean.slice(0, 60) : fallback;
}

export function isContributionPublic(raw) {
  if (!raw || typeof raw !== 'object') return false;
  const estado = cleanStr(raw.estado_moderacion);
  if (estado !== 'publicada' && estado !== 'resuelta') return false;
  const pubAt = raw.consentimiento_publicacion_at ? Date.parse(String(raw.consentimiento_publicacion_at)) : NaN;
  if (!Number.isFinite(pubAt)) return false;
  if (raw.consentimiento_revocado_at) {
    const revAt = Date.parse(String(raw.consentimiento_revocado_at));
    if (!Number.isFinite(revAt) || revAt >= pubAt) {
      return false;
    }
  }
  return true;
}

export function projectPublicContribution(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const recurso = raw.recurso && typeof raw.recurso === 'object' ? raw.recurso : null;
  const parent = raw.parent_contribucion && typeof raw.parent_contribucion === 'object' ? raw.parent_contribucion : null;
  const meta = raw.metadata_json && typeof raw.metadata_json === 'object' ? raw.metadata_json : {};

  return {
    documentId: cleanStr(raw.documentId) || null,
    codigo: cleanStr(raw.codigo),
    tipo: CONTRIBUTION_TYPES.includes(cleanStr(raw.tipo)) ? cleanStr(raw.tipo) : 'aporte',
    tipoLabel: CONTRIBUTION_TYPE_LABELS[cleanStr(raw.tipo)] || CONTRIBUTION_TYPE_LABELS.aporte,
    rol_participante: PARTICIPANT_ROLES.includes(cleanStr(raw.rol_participante))
      ? cleanStr(raw.rol_participante)
      : 'aprendiz',
    rolLabel: PARTICIPANT_ROLE_LABELS[cleanStr(raw.rol_participante)] || PARTICIPANT_ROLE_LABELS.aprendiz,
    autor_alias_publico: sanitizePublicAlias(raw.autor_alias_publico),
    contenido_md: cleanStr(raw.contenido_md),
    estado_moderacion: cleanStr(raw.estado_moderacion || 'pendiente'),
    reconocimientos_white_hat: Math.max(0, Number(raw.reconocimientos_white_hat || 0)),
    recursoSlug: cleanStr(recurso?.slug || raw.recursoSlug) || null,
    recursoTitulo: cleanStr(recurso?.titulo || raw.recursoTitulo) || null,
    marcaSlug: cleanStr(recurso?.marca?.slug || raw.marcaSlug) || null,
    parentCodigo: cleanStr(parent?.codigo || raw.parentCodigo) || null,
    convocatoriaColaboradores: Boolean(meta.convocatoriaColaboradores),
    createdAt: raw.createdAt || null,
  };
}

export function validateContributionInput(raw = {}) {
  const recursoSlug = cleanStr(raw.recursoSlug);
  const tipo = cleanStr(raw.tipo || 'aporte');
  const contenidoMd = cleanStr(raw.contenido_md || raw.contenido);
  const consentimiento = raw.consentimiento_publico === true;

  if (!recursoSlug) {
    return { ok: false, error: 'recursoSlug es requerido para contextualizar la contribución.' };
  }
  if (!CONTRIBUTION_TYPES.includes(tipo)) {
    return { ok: false, error: `tipo de contribución inválido: ${tipo}` };
  }
  if (contenidoMd.length < 10 || contenidoMd.length > 3000) {
    return { ok: false, error: 'El aporte debe tener entre 10 y 3000 caracteres.' };
  }
  if (!consentimiento) {
    return {
      ok: false,
      code: 'consent_required',
      error: 'Debes confirmar consentimiento explícito para enviar aportes a moderación comunitaria (Ley 1581).',
    };
  }

  return {
    ok: true,
    data: {
      recursoSlug,
      tipo,
      contenido_md: contenidoMd,
      autor_alias_publico: sanitizePublicAlias(raw.autor_alias_publico),
      parentCodigo: cleanStr(raw.parentCodigo) || null,
      proyectoCodigo: cleanStr(raw.proyectoCodigo) || null,
      convocatoriaColaboradores: Boolean(raw.convocatoriaColaboradores),
    },
  };
}

/**
 * Aplica reconocimiento White Hat constructivo (sin puntos inflacionarios ni auto-voto).
 */
export function applyWhiteHatAppreciation({ contribucion, actorSubjectKey }) {
  const cleanActor = cleanStr(actorSubjectKey);
  if (!cleanActor) {
    return { ok: false, status: 401, error: 'Se requiere identidad autenticada.' };
  }
  if (cleanStr(contribucion?.actor_subject_key) === cleanActor) {
    return { ok: false, status: 409, code: 'self_recognition_forbidden', error: 'No puedes reconocer tu propio aporte.' };
  }
  if (!isContributionPublic(contribucion)) {
    return { ok: false, status: 404, error: 'Aporte no disponible públicamente.' };
  }
  const currentList = Array.isArray(contribucion?.reconocedores_subject_keys_json)
    ? contribucion.reconocedores_subject_keys_json.map(cleanStr).filter(Boolean)
    : [];

  if (currentList.includes(cleanActor)) {
    return {
      ok: true,
      idempotent: true,
      reconocimientos_white_hat: Math.max(currentList.length, Number(contribucion.reconocimientos_white_hat || 0)),
      reconocedores_subject_keys_json: currentList,
    };
  }

  const nextList = [...currentList, cleanActor];
  return {
    ok: true,
    idempotent: false,
    reconocimientos_white_hat: nextList.length,
    reconocedores_subject_keys_json: nextList,
  };
}

/**
 * Resume la escalera 90-9-1 (Lave & Wenger) con enfoque anti-vanidad.
 */
export function summarizeParticipationLadder(items = []) {
  const publicItems = (Array.isArray(items) ? items : []).filter(isContributionPublic);
  const byActor = new Map();
  let resolvedCount = 0;
  let convocatoriasAbiertas = 0;

  for (const item of publicItems) {
    const actor = cleanStr(item.actor_subject_key || item.autor_alias_publico);
    if (!actor) continue;
    const prev = byActor.get(actor) || { count: 0, mentorOrModerator: false };
    prev.count += 1;
    if (['peer_mentor', 'mediador', 'aliado'].includes(cleanStr(item.rol_participante))) {
      prev.mentorOrModerator = true;
    }
    byActor.set(actor, prev);
    if (item.estado_moderacion === 'resuelta') resolvedCount += 1;
    if (item?.metadata_json?.convocatoriaColaboradores) convocatoriasAbiertas += 1;
  }

  let contribuyentesRegulares = 0;
  let mentoresOMediadores = 0;
  for (const info of byActor.values()) {
    if (info.mentorOrModerator) mentoresOMediadores += 1;
    else contribuyentesRegulares += 1;
  }

  return {
    totalPublicadas: publicItems.length,
    resueltas: resolvedCount,
    convocatoriasAbiertas,
    participantesActivos: byActor.size,
    contribuyentesRegulares,
    mentoresOMediadores,
  };
}
