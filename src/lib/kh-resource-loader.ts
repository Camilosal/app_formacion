import { evaluateReleaseReadiness } from './kh-domain-core.mjs';
import { strapiFetch, strapiFetchOne } from './strapi';

export interface LoadedResourceBundle {
  recurso: Record<string, any>;
  versiones: Array<Record<string, any>>;
  versionVigente: Record<string, any> | null;
  activos: Array<Record<string, any>>;
  ofertas: Array<Record<string, any>>;
  ediciones: Array<Record<string, any>>;
  programa: Record<string, any> | null;
}

export async function loadKnowledgeResourceBundle(input: {
  recursoSlug?: string | null;
  recursoDocumentId?: string | null;
  programaSlug?: string | null;
  status?: 'published' | 'draft';
}): Promise<LoadedResourceBundle | null> {
  const status = input.status || 'published';
  let recurso: Record<string, any> | null = null;

  if (input.recursoDocumentId) {
    const r = await strapiFetchOne<Record<string, any>>('recursos-conocimiento', input.recursoDocumentId, {
      status,
      populate: ['marca', 'programa_aprendizaje', 'portada'],
    }).catch(() => null);
    recurso = r?.data || null;
  }

  if (!recurso && input.recursoSlug) {
    const r = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status,
      filters: { slug: { $eq: input.recursoSlug.trim() } },
      populate: ['marca', 'programa_aprendizaje', 'portada'],
      pagination: { pageSize: 1 },
    });
    recurso = r.data?.[0] || null;
  }

  if (!recurso && input.programaSlug) {
    const pRes = await strapiFetch<Record<string, any>>('programas', {
      status,
      filters: { slug: { $eq: input.programaSlug.trim() } },
      populate: {
        recurso_conocimiento: { populate: ['marca', 'programa_aprendizaje', 'portada'] },
      },
      pagination: { pageSize: 1 },
    });
    const prog = pRes.data?.[0] || null;
    if (prog?.recurso_conocimiento?.documentId) {
      recurso = prog.recurso_conocimiento;
    } else {
      const rBySlug = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
        status,
        filters: { slug: { $eq: input.programaSlug.trim() } },
        populate: ['marca', 'programa_aprendizaje', 'portada'],
        pagination: { pageSize: 1 },
      });
      recurso = rBySlug.data?.[0] || null;
    }
  }

  if (!recurso?.documentId) return null;

  const [verRes, ofRes, edRes] = await Promise.all([
    strapiFetch<Record<string, any>>('versiones-recurso', {
      filters: { recurso: { documentId: { $eq: recurso.documentId } } },
      populate: ['activos'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 50 },
    }),
    strapiFetch<Record<string, any>>('ofertas-comerciales', {
      filters: { recurso: { documentId: { $eq: recurso.documentId } } },
      populate: ['edicion'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 50 },
    }),
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      filters: recurso.programa_aprendizaje?.documentId
        ? {
            $or: [
              { recurso: { documentId: { $eq: recurso.documentId } } },
              { programa: { documentId: { $eq: recurso.programa_aprendizaje.documentId } } },
            ],
          }
        : { recurso: { documentId: { $eq: recurso.documentId } } },
      sort: ['fecha_inicio:asc'],
      pagination: { pageSize: 20 },
    }),
  ]);

  const versiones = verRes.data || [];
  const versionVigente =
    versiones.find((v) => v.es_vigente === true && v.estado === 'publicada') ||
    versiones.find((v) => v.es_vigente === true) ||
    versiones[0] ||
    null;

  const activos = Array.isArray(versionVigente?.activos) ? versionVigente.activos : [];

  let programa: Record<string, any> | null = recurso.programa_aprendizaje || null;
  if (programa?.documentId) {
    const pDetail = await strapiFetchOne<Record<string, any>>('programas', programa.documentId, {
      status,
      populate: ['marca', 'ediciones'],
    }).catch(() => null);
    if (pDetail?.data) programa = pDetail.data;
  }

  return {
    recurso,
    versiones,
    versionVigente,
    activos,
    ofertas: ofRes.data || [],
    ediciones: edRes.data || [],
    programa,
  };
}

export function selectOfferForRequest(
  bundle: LoadedResourceBundle,
  options: { offerCode?: string | null; edicionCodigo?: string | null; preferFree?: boolean } = {},
): Record<string, any> | null {
  const ofertas = bundle.ofertas || [];
  if (options.offerCode) {
    return (
      ofertas.find((o) => String(o.codigo || '').toLowerCase() === options.offerCode!.trim().toLowerCase()) || null
    );
  }
  if (options.edicionCodigo) {
    const edMatch = ofertas.find(
      (o) => String(o.edicion?.codigo || '').toLowerCase() === options.edicionCodigo!.trim().toLowerCase(),
    );
    if (edMatch) return edMatch;
  }
  if (options.preferFree) {
    const freeAvail = ofertas.find((o) => o.es_gratuita === true && o.disponibilidad_comercial === 'disponible');
    if (freeAvail) return freeAvail;
    const anyFree = ofertas.find((o) => o.es_gratuita === true);
    if (anyFree) return anyFree;
  }
  return (
    ofertas.find((o) => o.disponibilidad_comercial === 'disponible') ||
    ofertas[0] ||
    null
  );
}

export function evaluateBundleReadiness(
  bundle: LoadedResourceBundle,
  oferta: Record<string, any> | null,
) {
  return evaluateReleaseReadiness({
    recurso: bundle.recurso,
    versionVigente: bundle.versionVigente,
    activos: bundle.activos,
    oferta,
    ediciones: bundle.ediciones,
  });
}
