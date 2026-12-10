export const RELATION_TYPE_LABELS = {
  complement: 'Complementario',
  next_step: 'Siguiente paso',
  prerequisite: 'Base recomendada',
  derived_from: 'Edición vinculada',
  alternative: 'Alternativa',
};

function normalizeArray(value) {
  return Array.isArray(value) ? value.map((v) => String(v || '').trim()).filter(Boolean) : [];
}

function resolveCategorySlug(item) {
  return String(item?.categoria?.slug || item?.categoriaSlug || '').trim();
}

function resolveBrandSlug(item) {
  return String(item?.marca?.slug || item?.marcaSlug || '').trim();
}

function intersectionCount(a, b) {
  if (!a.length || !b.length) return 0;
  const setB = new Set(b);
  let count = 0;
  for (const val of a) {
    if (setB.has(val)) count += 1;
  }
  return count;
}

function computeAffinity(current, candidate) {
  let score = 0;
  const curCat = resolveCategorySlug(current);
  const candCat = resolveCategorySlug(candidate);
  if (curCat && candCat && curCat === candCat) score += 4;

  const curBrand = resolveBrandSlug(current);
  const candBrand = resolveBrandSlug(candidate);
  if (curBrand && candBrand && curBrand === candBrand) score += 2;

  const momHits = intersectionCount(
    normalizeArray(current?.momentosNecesidad),
    normalizeArray(candidate?.momentosNecesidad),
  );
  score += momHits * 2;

  const ctxHits = intersectionCount(
    normalizeArray(current?.contextosUso),
    normalizeArray(candidate?.contextosUso),
  );
  score += ctxHits;

  return score;
}

function resolveNumericPrice(item) {
  if (item?.condicionAcceso === 'gratuito') return 0;
  if (item?.precioCop == null || item?.precioCop === '') return null;
  const n = Number(item.precioCop);
  return Number.isFinite(n) ? n : null;
}

function projectRecommendationItem(
  candidate,
  {
    currentPrice = null,
    relationType = null,
    etiquetaRelacion = null,
    affinity = 0,
  } = {},
) {
  const price = resolveNumericPrice(candidate);
  const esGratis = candidate?.condicionAcceso === 'gratuito' || price === 0;
  const hasCurrentPaidPrice = currentPrice != null && currentPrice > 0;
  const esMasEconomico = Boolean(
    hasCurrentPaidPrice && price != null && price >= 0 && price < currentPrice,
  );
  const ahorroCop =
    hasCurrentPaidPrice && price != null && price < currentPrice
      ? Math.max(0, currentPrice - price)
      : null;

  return {
    slug: String(candidate.slug || ''),
    titulo: String(candidate.titulo || candidate.slug || 'Recurso'),
    resumen: candidate.resumen || candidate.subtitulo || null,
    portadaUrl: candidate.portadaUrl || null,
    tipoRecurso: candidate.tipoRecurso || 'guia',
    tipoRecursoLabel: candidate.tipoRecursoLabel || candidate.tipoRecurso || 'Recurso',
    marcaNombre: candidate.marca?.nombre || 'Hub Iwagé',
    categoriaNombre: candidate.categoria?.nombreCorto || candidate.categoria?.nombre || null,
    condicionAcceso: candidate.condicionAcceso || 'en_preparacion',
    precioCop: candidate.precioCop ?? null,
    precioTexto: esGratis
      ? 'Gratis'
      : price != null && price > 0
        ? `$${price.toLocaleString('es-CO')} ${candidate.moneda || 'COP'}`
        : 'Disponible',
    moneda: candidate.moneda || 'COP',
    adquirible: Boolean(candidate.adquirible),
    disponibilidadLabel: candidate.disponibilidadLabel || '',
    estadoDisponibilidadVisible: candidate.estadoDisponibilidadVisible || 'disponible_inmediato',
    relationType: relationType || null,
    etiquetaRelacion:
      etiquetaRelacion ||
      (relationType ? RELATION_TYPE_LABELS[relationType] || 'Relacionado' : null),
    esGratis,
    esMasEconomico,
    ahorroCop,
    affinity,
  };
}

/**
 * Construye hasta 3 carriles comerciales y de experiencia sin duplicados:
 * 1. bajaBarrera: alternativas gratuitas o más económicas (cuando el recurso actual es pago o no adquirible)
 * 2. complementarios: relaciones manuales + cross-selling de distinto tipo de recurso
 * 3. alternativas: opciones similares por afinidad de categoría, marca o momentos
 */
export function buildResourceRecommendations({
  recursoActual,
  catalogoPublico = [],
  relacionesManuales = [],
  maxPerLane = 3,
} = {}) {
  if (!recursoActual || !recursoActual.slug) {
    return { bajaBarrera: [], complementarios: [], alternativas: [], total: 0 };
  }

  const limit = Math.max(1, Math.min(6, Number(maxPerLane || 3) || 3));
  const currentSlug = String(recursoActual.slug).trim();
  const currentPrice = resolveNumericPrice(recursoActual);
  const currentIsPaidOrUnavailable =
    !recursoActual.adquirible || (currentPrice != null && currentPrice > 0);

  const catalog = (Array.isArray(catalogoPublico) ? catalogoPublico : []).filter(
    (item) => item && item.slug && String(item.slug).trim() !== currentSlug,
  );
  const catalogBySlug = new Map(catalog.map((item) => [String(item.slug).trim(), item]));
  const usedSlugs = new Set([currentSlug]);

  // 1. Carril de baja barrera (solo cuando aplica: recurso de pago o no adquirible)
  const bajaBarrera = [];
  if (currentIsPaidOrUnavailable) {
    const lowBarrierPool = catalog
      .filter((cand) => Boolean(cand.adquirible))
      .map((cand) => ({ cand, affinity: computeAffinity(recursoActual, cand), price: resolveNumericPrice(cand) }))
      .filter(({ cand, affinity, price }) => {
        if (affinity <= 0) return false;
        if (cand.condicionAcceso === 'gratuito' || price === 0) return true;
        return currentPrice != null && currentPrice > 0 && price != null && price > 0 && price < currentPrice;
      })
      .sort((a, b) => {
        const aFree = a.cand.condicionAcceso === 'gratuito' || a.price === 0 ? 1 : 0;
        const bFree = b.cand.condicionAcceso === 'gratuito' || b.price === 0 ? 1 : 0;
        if (bFree !== aFree) return bFree - aFree;
        if (b.affinity !== a.affinity) return b.affinity - a.affinity;
        return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
      });

    for (const entry of lowBarrierPool) {
      if (bajaBarrera.length >= limit) break;
      const slug = String(entry.cand.slug).trim();
      if (usedSlugs.has(slug)) continue;
      usedSlugs.add(slug);
      const isFree = entry.cand.condicionAcceso === 'gratuito' || entry.price === 0;
      bajaBarrera.push(
        projectRecommendationItem(entry.cand, {
          currentPrice,
          relationType: 'alternative',
          etiquetaRelacion: isFree ? 'Opción gratuita de entrada' : 'Alternativa más económica',
          affinity: entry.affinity,
        }),
      );
    }
  }

  // 2. Carril de complementarios (relaciones manuales + cross-selling automático de distinto tipo)
  const complementarios = [];
  const manualList = Array.isArray(relacionesManuales) ? relacionesManuales : [];
  for (const rel of manualList) {
    if (complementarios.length >= limit) break;
    const relSlug = String(rel?.recursoSlug || '').trim();
    if (!relSlug || usedSlugs.has(relSlug)) continue;
    usedSlugs.add(relSlug);
    const full = catalogBySlug.get(relSlug);
    const relType = String(rel?.tipo || 'complement').trim();
    const relLabel = RELATION_TYPE_LABELS[relType] || 'Complementario';

    if (full) {
      complementarios.push(
        projectRecommendationItem(full, {
          currentPrice,
          relationType: relType,
          etiquetaRelacion: relLabel,
          affinity: computeAffinity(recursoActual, full) + 10,
        }),
      );
    } else {
      complementarios.push({
        slug: relSlug,
        titulo: String(rel?.titulo || relSlug),
        resumen: null,
        portadaUrl: null,
        tipoRecurso: rel?.tipoRecurso || 'guia',
        tipoRecursoLabel: rel?.tipoRecurso || 'Complementario',
        marcaNombre: recursoActual.marca?.nombre || 'Hub Iwagé',
        categoriaNombre: recursoActual.categoria?.nombreCorto || null,
        condicionAcceso: 'en_preparacion',
        precioCop: null,
        precioTexto: 'En preparación',
        moneda: 'COP',
        adquirible: false,
        disponibilidadLabel: '',
        estadoDisponibilidadVisible: 'en_preparacion',
        relationType: relType,
        etiquetaRelacion: relLabel,
        esGratis: false,
        esMasEconomico: false,
        ahorroCop: null,
        affinity: 10,
      });
    }
  }

  if (complementarios.length < limit) {
    const crossPool = catalog
      .filter((cand) => Boolean(cand.adquirible) && !usedSlugs.has(String(cand.slug).trim()))
      .filter((cand) => cand.tipoRecurso !== recursoActual.tipoRecurso)
      .map((cand) => ({ cand, affinity: computeAffinity(recursoActual, cand) }))
      .filter(({ affinity }) => affinity >= 2)
      .sort((a, b) => b.affinity - a.affinity);

    for (const entry of crossPool) {
      if (complementarios.length >= limit) break;
      const slug = String(entry.cand.slug).trim();
      usedSlugs.add(slug);
      complementarios.push(
        projectRecommendationItem(entry.cand, {
          currentPrice,
          relationType: 'complement',
          etiquetaRelacion: 'Complementario',
          affinity: entry.affinity,
        }),
      );
    }
  }

  // 3. Carril de alternativas similares (misma categoría, marca o momento)
  const alternativas = [];
  const altPool = catalog
    .filter((cand) => Boolean(cand.adquirible) && !usedSlugs.has(String(cand.slug).trim()))
    .map((cand) => ({ cand, affinity: computeAffinity(recursoActual, cand) }))
    .filter(({ affinity }) => affinity > 0)
    .sort((a, b) => b.affinity - a.affinity);

  for (const entry of altPool) {
    if (alternativas.length >= limit) break;
    const slug = String(entry.cand.slug).trim();
    usedSlugs.add(slug);
    alternativas.push(
      projectRecommendationItem(entry.cand, {
        currentPrice,
        relationType: 'alternative',
        etiquetaRelacion: 'Alternativa relacionada',
        affinity: entry.affinity,
      }),
    );
  }

  return {
    bajaBarrera,
    complementarios,
    alternativas,
    total: bajaBarrera.length + complementarios.length + alternativas.length,
  };
}

// El azulejo y la ficha modal de /explorar esperan la forma de `FichaRecurso`. Los tres carriles de
// recomendación se proyectan reducidos (sin categoría ni ediciones), por eso la ficha se arma acá en
// vez de pasar el item crudo a derivarFichaRecurso: si no, el azulejo anunciaría "Conocimiento" y se
// perdería el motivo de la relación, que es justo lo que hace útil una recomendación.
const CTA_CARRIL = {
  bajaBarrera: 'Ver alternativa',
  complementarios: 'Ver complemento',
  alternativas: 'Explorar opción',
};

// Glifo del registro compartido para los recursos sin portada editorial. No se pide una foto de
// relleno: un curso se reconoce por su temario, un encuentro por su agenda.
const ICONO_TIPO = {
  curso: 'temario',
  programa_ruta: 'brujula',
  acompanamiento: 'personas',
  taller: 'agenda',
  evento: 'agenda',
  actividad: 'agenda',
};

const limpia = (valor) => (typeof valor === 'string' && valor.trim() ? valor.trim() : '');

/**
 * @param {Record<string, any>} item proyección de recomendación (projectRecommendationItem)
 * @param {{ lane?: string, laneTitle?: string }} [contexto] carril de origen y rótulo de la superficie
 * @returns {import('./recurso-ficha.d.mts').FichaRecurso}
 */
export function derivarFichaRecomendacion(item, { lane = 'alternativas', laneTitle = '' } = {}) {
  const slug = limpia(item?.slug);
  const imagen = limpia(item?.portadaUrl);
  const tipo = limpia(item?.tipoRecurso);
  const esEncuentro = ['taller', 'evento', 'actividad'].includes(tipo);
  const esAcompanamiento = tipo === 'acompanamiento';

  const campos = [
    ['Tipo', limpia(item?.tipoRecursoLabel)],
    ['Acceso', limpia(item?.precioTexto)],
    ['Marca', limpia(item?.marcaNombre)],
  ].filter(([, valor]) => valor);

  return {
    slug,
    url: slug ? `/p/${slug}` : '/explorar',
    titulo: limpia(item?.titulo) || 'Recurso',
    descripcion: limpia(item?.resumen),
    imagen,
    icono: imagen ? '' : ICONO_TIPO[tipo] || 'documento',
    tipo,
    tipoLabel: limpia(item?.tipoRecursoLabel),
    categoriaLabel: limpia(item?.categoriaNombre) || 'Conocimiento',
    modalidad: '',
    marca: limpia(item?.marcaNombre),
    esEncuentro,
    esAcompanamiento,
    metaEtiqueta: null,
    metaValor: null,
    metaPrincipal: null,
    adquirible: Boolean(item?.adquirible),
    disponibilidad: limpia(item?.estadoDisponibilidadVisible),
    disponibilidadLabel: limpia(item?.disponibilidadLabel),
    condicionAcceso: limpia(item?.condicionAcceso),
    precioCop: item?.precioCop ?? null,
    moneda: limpia(item?.moneda) || 'COP',
    // `paso` es el chip de contexto de la superficie: acá lleva el motivo de la relación.
    paso: limpia(item?.etiquetaRelacion),
    etapa: limpia(laneTitle),
    // Sin badge propio: la disponibilidad del catálogo sigue pintando su etiqueta.
    badge: null,
    campos,
    ctaLabel: CTA_CARRIL[lane] || 'Ver recurso',
    externo: false,
  };
}
