import { resolveProgramaCover } from './categorias-marketplace.mjs';
import { compareSemver } from './kh-domain-core.mjs';
import { isPartnerBrandPublic } from './kh-aliados-core.mjs';
import { buildCatalogFacets, projectPublicResource } from './kh-catalog-core.mjs';
import {
  buildResourceRecommendations,
  type ResourceRecommendationsResult,
} from './resource-recommendations-core.mjs';
import {
  groupResourceClinicThreads,
  projectResourceRealCases,
  type ResourceClinicSummary,
} from './resource-community-core.mjs';
import { strapiFetch } from './strapi';

function groupByKey<T>(rows: T[], keyFn: (row: T) => string | null | undefined): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const row of rows) {
    const key = keyFn(row);
    if (!key) continue;
    const list = map.get(key);
    if (list) list.push(row);
    else map.set(key, [row]);
  }
  return map;
}

export async function loadPublicCatalog(): Promise<{
  items: Array<Record<string, any>>;
  facets: Record<string, any>;
  marcas: Array<Record<string, any>>;
}> {
  const [recRes, verRes, ofRes, edRes, relRes, marcasRes] = await Promise.all([
    strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'published',
      populate: ['marca', 'portada', 'productores', 'programa_aprendizaje', 'programa_aprendizaje.portada'],
      sort: ['titulo:asc'],
      pagination: { pageSize: 250 },
    }),
    strapiFetch<Record<string, any>>('versiones-recurso', {
      populate: ['recurso', 'activos'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 250 },
    }),
    strapiFetch<Record<string, any>>('ofertas-comerciales', {
      populate: ['recurso', 'edicion'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 250 },
    }),
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      populate: ['recurso', 'programa'],
      sort: ['fecha_inicio:asc'],
      pagination: { pageSize: 250 },
    }),
    strapiFetch<Record<string, any>>('relaciones-recurso', {
      populate: ['origen', 'destino'],
      pagination: { pageSize: 250 },
    }),
    strapiFetch<Record<string, any>>('marcas-origen', {
      status: 'published',
      filters: { activa: { $eq: true } },
      sort: ['nombre:asc'],
      pagination: { pageSize: 50 },
    }),
  ]);

  const versionesByRec = groupByKey(verRes.data || [], (v) => v?.recurso?.documentId);
  const ofertasByRec = groupByKey(ofRes.data || [], (o) => o?.recurso?.documentId);
  const edByRec = groupByKey(edRes.data || [], (e) => e?.recurso?.documentId);
  const edByProg = groupByKey(edRes.data || [], (e) => e?.programa?.documentId);

  const relOutByRec = new Map<string, Array<Record<string, any>>>();
  for (const rel of relRes.data || []) {
    const origenId = rel?.origen?.documentId;
    const destino = rel?.destino;
    if (!origenId || !destino?.slug) continue;
    const list = relOutByRec.get(origenId) || [];
    list.push({
      tipo: rel.tipo_relacion,
      recursoSlug: destino.slug,
      titulo: destino.titulo,
      tipoRecurso: destino.tipo_recurso,
      direccion: 'saliente',
    });
    relOutByRec.set(origenId, list);
  }

  const activeMarcas = (marcasRes.data || []).filter(isPartnerBrandPublic);

  const items = (recRes.data || [])
    .filter((r) => {
      if (!r || !['publicado', 'en_actualizacion'].includes(r.estado_editorial || 'borrador')) return false;
      if (r.marca && !isPartnerBrandPublic(r.marca)) return false;
      const consolidatedSchoolRoute = String(r.slug || '').startsWith('iwg-ruta-') &&
        (relOutByRec.get(r.documentId) || []).some((relation) =>
          relation.tipo === 'part_of' && relation.recursoSlug === 'escuela-operacion-iwagranja',
        );
      if (consolidatedSchoolRoute) return false;
      return true;
    })
    .map((recurso) => {
      const versiones = versionesByRec.get(recurso.documentId) || [];
      const versionVigente =
        versiones.find((v) => v.es_vigente === true && v.estado === 'publicada') ||
        versiones.find((v) => v.es_vigente === true) ||
        versiones[0] ||
        null;
      const activos = Array.isArray(versionVigente?.activos) ? versionVigente.activos : [];
      const ofertas = ofertasByRec.get(recurso.documentId) || [];
      const progId = recurso.programa_aprendizaje?.documentId;
      const edsMap = new Map<string, any>();
      for (const ed of edByRec.get(recurso.documentId) || []) {
        if (ed?.documentId) edsMap.set(ed.documentId, ed);
      }
      if (progId) {
        for (const ed of edByProg.get(progId) || []) {
          if (ed?.documentId) edsMap.set(ed.documentId, ed);
        }
      }

      return projectPublicResource({
        recurso,
        versiones,
        versionVigente,
        activos,
        ofertas,
        ediciones: Array.from(edsMap.values()),
        programa: recurso.programa_aprendizaje || null,
        relaciones: relOutByRec.get(recurso.documentId) || [],
      });
    });

  return {
    items,
    facets: buildCatalogFacets(items),
    marcas: activeMarcas,
  };
}

export async function loadPublicResourceDetail(
  slug: string,
  options: { allowDraft?: boolean } = {},
): Promise<{
  recurso: Record<string, any>;
  rawRecurso: Record<string, any>;
  programa: Record<string, any> | null;
  modulos: Array<Record<string, any>>;
  activosDetalle: Array<Record<string, any>>;
  recomendaciones: ResourceRecommendationsResult;
  casosReales: Array<Record<string, any>>;
  clinica: ResourceClinicSummary;
  isDraftPreview: boolean;
} | null> {
  const cleanSlug = String(slug || '').trim();
  if (!cleanSlug) return null;

  const findRecurso = async (status: 'published' | 'draft') => {
    const res = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status,
      filters: { slug: { $eq: cleanSlug } },
      populate: ['marca', 'portada', 'productores', 'programa_aprendizaje', 'programa_aprendizaje.portada'],
      pagination: { pageSize: 1 },
    });
    return res.data?.[0] || null;
  };

  let rawRecurso = await findRecurso('published');
  let isDraftPreview = false;
  const isPublicBrand = !rawRecurso?.marca || isPartnerBrandPublic(rawRecurso.marca);
  const isPublicEditorial = rawRecurso
    ? ['publicado', 'en_actualizacion'].includes(rawRecurso.estado_editorial || 'borrador') && isPublicBrand
    : false;

  if (rawRecurso && !isPublicEditorial) {
    if (!options.allowDraft) return null;
    isDraftPreview = true;
  }

  if (!rawRecurso && options.allowDraft) {
    rawRecurso = await findRecurso('draft');
    if (rawRecurso) isDraftPreview = true;
  }

  if (!rawRecurso?.documentId) return null;

  const progDocId = rawRecurso.programa_aprendizaje?.documentId || null;
  const [verRes, ofRes, edRes, relOutRes, relInRes, progRes, catalogRes, contribRes, entregasRes] = await Promise.all([
    strapiFetch<Record<string, any>>('versiones-recurso', {
      filters: { recurso: { documentId: { $eq: rawRecurso.documentId } } },
      populate: ['activos'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 50 },
    }),
    strapiFetch<Record<string, any>>('ofertas-comerciales', {
      filters: { recurso: { documentId: { $eq: rawRecurso.documentId } } },
      populate: ['edicion'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 50 },
    }),
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      filters: progDocId
        ? {
            $or: [
              { recurso: { documentId: { $eq: rawRecurso.documentId } } },
              { programa: { documentId: { $eq: progDocId } } },
            ],
          }
        : { recurso: { documentId: { $eq: rawRecurso.documentId } } },
      sort: ['fecha_inicio:asc'],
      pagination: { pageSize: 30 },
    }),
    strapiFetch<Record<string, any>>('relaciones-recurso', {
      filters: { origen: { documentId: { $eq: rawRecurso.documentId } } },
      populate: ['destino'],
      pagination: { pageSize: 30 },
    }),
    strapiFetch<Record<string, any>>('relaciones-recurso', {
      filters: { destino: { documentId: { $eq: rawRecurso.documentId } } },
      populate: ['origen'],
      pagination: { pageSize: 30 },
    }),
    progDocId
      ? strapiFetch<Record<string, any>>('programas', {
          status: isDraftPreview ? 'draft' : 'published',
          filters: { documentId: { $eq: progDocId } },
          populate: {
            marca: true,
            portada: true,
            ediciones: true,
            modulos: {
              sort: ['orden:asc'],
              populate: {
                lecciones: {
                  sort: ['orden:asc'],
                  fields: ['titulo', 'slug', 'orden', 'duracion_minutos', 'es_preview_gratis'],
                },
              },
            },
          },
          pagination: { pageSize: 1 },
        })
      : Promise.resolve({ data: [] } as any),
    loadPublicCatalog().catch(() => ({ items: [] as Array<Record<string, any>> })),
    strapiFetch<Record<string, any>>('contribuciones-comunidad', {
      filters: {
        recurso: { documentId: { $eq: rawRecurso.documentId } },
        estado_moderacion: { $in: ['publicada', 'resuelta'] },
      },
      populate: {
        recurso: { populate: ['marca'] },
        parent_contribucion: true,
      },
      sort: ['createdAt:desc'],
      pagination: { pageSize: 60 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('entregas-practicas', {
      filters: {
        estado_revision: { $eq: 'aprobada' },
        privacidad: { $in: ['compartible_anonimizada', 'publicable_autorizada'] },
      },
      populate: {
        matricula: { populate: { programa: { populate: ['marca'] }, estudiante: true } },
        leccion: true,
        proyecto: true,
      },
      sort: ['consentimiento_publicacion_at:desc'],
      pagination: { pageSize: 60 },
    }).catch(() => ({ data: [] })),
  ]);

  const versiones = (verRes.data || []).sort((a, b) => (compareSemver(b.semver, a.semver) ?? 0));
  const versionVigente =
    versiones.find((v) => v.es_vigente === true && v.estado === 'publicada') ||
    versiones.find((v) => v.es_vigente === true) ||
    versiones[0] ||
    null;
  const activos = Array.isArray(versionVigente?.activos) ? versionVigente.activos : [];

  const relaciones: Array<Record<string, any>> = [];
  for (const r of relOutRes.data || []) {
    if (r?.destino?.slug) {
      relaciones.push({
        tipo: r.tipo_relacion,
        recursoSlug: r.destino.slug,
        titulo: r.destino.titulo,
        tipoRecurso: r.destino.tipo_recurso,
        direccion: 'saliente',
      });
    }
  }
  for (const r of relInRes.data || []) {
    if (r?.origen?.slug) {
      relaciones.push({
        tipo: r.tipo_relacion,
        recursoSlug: r.origen.slug,
        titulo: r.origen.titulo,
        tipoRecurso: r.origen.tipo_recurso,
        direccion: 'entrante',
      });
    }
  }

  const programa = progRes?.data?.[0] || rawRecurso.programa_aprendizaje || null;
  const projected = projectPublicResource({
    recurso: rawRecurso,
    versiones,
    versionVigente,
    activos,
    ofertas: ofRes.data || [],
    ediciones: edRes.data || [],
    programa,
    relaciones,
  });

  if (programa && !projected.portadaUrl) {
    projected.portadaUrl = resolveProgramaCover(programa);
  }

  const activosDetalle = activos
    .filter((a: any) => a && a.activo !== false)
    .map((a: any) => ({
      assetKey: a.asset_key,
      titulo: a.titulo || a.nombre_archivo || 'Archivo entregable',
      rolEntregable: a.rol_entregable || 'obligatorio',
      formato: a.formato || 'pdf',
      tamanoBytes: a.tamano_bytes ? Number(a.tamano_bytes) : null,
      esPrincipal: Boolean(a.es_principal),
      visibilidad: a.visibilidad || 'solo_grant',
      downloadUrl: a.storage_driver === 'private_fs' ? `/api/assets/${encodeURIComponent(a.asset_key)}/download` : null,
      urlExterna: a.visibilidad !== 'solo_grant' && a.storage_driver === 'external_url' ? a.url_externa || null : null,
    }));

  const recomendaciones = buildResourceRecommendations({
    recursoActual: projected,
    catalogoPublico: catalogRes?.items || [],
    relacionesManuales: relaciones,
  });

  const casosReales = projectResourceRealCases(entregasRes?.data || [], {
    programaDocId: progDocId,
    programaSlug: programa?.slug || null,
    recursoSlug: rawRecurso.slug,
  });
  const clinica = groupResourceClinicThreads(contribRes?.data || []);

  return {
    recurso: projected,
    rawRecurso,
    programa,
    modulos: Array.isArray(programa?.modulos) ? programa.modulos : [],
    activosDetalle,
    recomendaciones,
    casosReales,
    clinica,
    isDraftPreview,
  };
}
