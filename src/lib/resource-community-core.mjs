import { isContributionPublic, projectPublicContribution } from './kh-comunidad-core.mjs';
import { projectPublicPortfolioCard } from './kh-portfolio-core.mjs';

export const RESOURCE_DETAIL_TABS = ['resumen', 'casos', 'clinica'];

const TEAM_ROLES = new Set(['mediador', 'peer_mentor', 'aliado']);

export function resolveActiveResourceDetailTab(rawParam = '') {
  const clean = String(rawParam || '').trim().toLowerCase();
  if (clean === 'casos' || clean === 'clinica') return clean;
  return 'resumen';
}

function toTimestampMs(value) {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isFinite(ms) ? ms : 0;
}

/**
 * Agrupa contribuciones públicas aprobadas en hilos raíz + respuestas ordenadas cronológicamente.
 */
export function groupResourceClinicThreads(rawContributions = []) {
  const rawList = Array.isArray(rawContributions) ? rawContributions : [];
  const publicItems = rawList
    .filter(isContributionPublic)
    .map(projectPublicContribution)
    .filter((item) => Boolean(item && item.codigo))
    .map((item) => ({
      ...item,
      esRespuestaEquipo: TEAM_ROLES.has(String(item.rol_participante || '').trim()),
    }));

  if (publicItems.length === 0) {
    return { threads: [], totalContributions: 0, resolvedCount: 0 };
  }

  const byCodigo = new Map(publicItems.map((item) => [item.codigo, item]));
  const repliesByParent = new Map();
  const rootItems = [];

  for (const item of publicItems) {
    if (item.parentCodigo && byCodigo.has(item.parentCodigo) && item.parentCodigo !== item.codigo) {
      const list = repliesByParent.get(item.parentCodigo) || [];
      list.push(item);
      repliesByParent.set(item.parentCodigo, list);
    } else {
      rootItems.push(item);
    }
  }

  const threads = rootItems
    .map((root) => {
      const replies = (repliesByParent.get(root.codigo) || []).sort(
        (a, b) => toTimestampMs(a.createdAt) - toTimestampMs(b.createdAt),
      );
      return {
        ...root,
        respuestas: replies,
      };
    })
    .sort((a, b) => {
      const aResolved = a.estado_moderacion === 'resuelta' ? 1 : 0;
      const bResolved = b.estado_moderacion === 'resuelta' ? 1 : 0;
      if (bResolved !== aResolved) return bResolved - aResolved;
      const aReplies = a.respuestas.length > 0 ? 1 : 0;
      const bReplies = b.respuestas.length > 0 ? 1 : 0;
      if (bReplies !== aReplies) return bReplies - aReplies;
      return toTimestampMs(b.createdAt) - toTimestampMs(a.createdAt);
    });

  const resolvedCount = threads.filter((t) => t.estado_moderacion === 'resuelta').length;

  return {
    threads,
    totalContributions: publicItems.length,
    resolvedCount,
  };
}

/**
 * Filtra y proyecta entregas prácticas aprobadas con consentimiento público para un recurso/programa dado.
 */
export function projectResourceRealCases(
  rawEntregas = [],
  { programaDocId = null, programaSlug = null, recursoSlug = null } = {},
) {
  const list = Array.isArray(rawEntregas) ? rawEntregas : [];
  const cleanProgDocId = programaDocId ? String(programaDocId).trim() : '';
  const cleanProgSlug = programaSlug ? String(programaSlug).trim() : '';
  const cleanRecSlug = recursoSlug ? String(recursoSlug).trim() : '';

  if (!cleanProgDocId && !cleanProgSlug && !cleanRecSlug) {
    return [];
  }

  const matched = list.filter((ent) => {
    if (!ent || typeof ent !== 'object') return false;
    const matProg = ent.matricula?.programa;
    const pry = ent.proyecto;
    const pryProg = pry?.programa;
    const pryRec = pry?.recurso;

    if (cleanProgDocId && (matProg?.documentId === cleanProgDocId || pryProg?.documentId === cleanProgDocId)) {
      return true;
    }
    if (cleanProgSlug && (matProg?.slug === cleanProgSlug || pryProg?.slug === cleanProgSlug)) {
      return true;
    }
    if (
      cleanRecSlug &&
      (pryRec?.slug === cleanRecSlug ||
        pry?.recurso_slug === cleanRecSlug ||
        ent.matricula?.recurso?.slug === cleanRecSlug)
    ) {
      return true;
    }
    return false;
  });

  return matched
    .map(projectPublicPortfolioCard)
    .filter((card) => Boolean(card))
    .sort((a, b) => {
      const featDiff = Number(Boolean(b.destacado)) - Number(Boolean(a.destacado));
      if (featDiff !== 0) return featDiff;
      const bTime = toTimestampMs(b.consentimientoPublicacionAt || b.revisadoAt);
      const aTime = toTimestampMs(a.consentimientoPublicacionAt || a.revisadoAt);
      return bTime - aTime;
    });
}
