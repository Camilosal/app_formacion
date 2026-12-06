import { hydrateRoutePersonalStatus } from './kh12-routes-core.mjs';
import { fetchReservasEcosystemCatalog, buildReservasSlugMap } from './kh12-routes-loader';
import { resolveStudentIdentity } from './kh-projects-loader';
import { strapiFetch } from './strapi';

export interface UserHydrationSources {
  subjectKey: string;
  estudianteDocumentId: string;
  concesiones: Array<Record<string, any>>;
  derechos: Array<Record<string, any>>;
  matriculas: Array<Record<string, any>>;
  progresosLeccion: Array<Record<string, any>>;
  proyectos: Array<Record<string, any>>;
  entregas: Array<Record<string, any>>;
}

export async function loadUserRouteHydrationSources(input: {
  subjectKey?: string | null;
  estudianteDocumentId?: string | null;
  email?: string | null;
}): Promise<UserHydrationSources | null> {
  const identity = await resolveStudentIdentity(input);
  if (!identity.subjectKey || !identity.estudianteDocumentId) {
    return null;
  }

  const subjectKey = identity.subjectKey;
  const estDocId = identity.estudianteDocumentId;

  const [conRes, derRes, matRes, projRes, entRes] = await Promise.all([
    strapiFetch<Record<string, any>>('concesiones-acceso', {
      filters: { subject_key: { $eq: subjectKey } },
      populate: ['recurso', 'edicion'],
      pagination: { pageSize: 150 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('derechos-acompanamiento', {
      filters: { subject_key: { $eq: subjectKey } },
      populate: ['recurso'],
      pagination: { pageSize: 100 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('matriculas', {
      filters: { estudiante: { documentId: { $eq: estDocId } } },
      populate: ['programa', 'programa.recurso_conocimiento', 'edicion', 'edicion.recurso', 'progresos'],
      pagination: { pageSize: 100 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('proyectos-usuario', {
      filters: { subject_key: { $eq: subjectKey } },
      populate: ['ruta_conocimiento', 'recurso', 'hitos'],
      sort: ['updatedAt:desc'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('entregas-practica', {
      filters: { matricula: { estudiante: { documentId: { $eq: estDocId } } } },
      populate: ['hito'],
      pagination: { pageSize: 100 },
    }).catch(() => ({ data: [] })),
  ]);

  const matriculas = matRes.data || [];
  const progresosLeccion = matriculas.flatMap((m: Record<string, any>) =>
    Array.isArray(m.progresos)
      ? m.progresos.map((p: Record<string, any>) => ({
          ...p,
          matricula: { programa: m.programa },
        }))
      : [],
  );

  return {
    subjectKey,
    estudianteDocumentId: estDocId,
    concesiones: conRes.data || [],
    derechos: derRes.data || [],
    matriculas,
    progresosLeccion,
    proyectos: projRes.data || [],
    entregas: entRes.data || [],
  };
}

export async function hydrateActiveRoutesForUser(
  sources: UserHydrationSources,
  publishedRoutes: Array<Record<string, any>>,
) {
  const reservasRes = await fetchReservasEcosystemCatalog();
  const reservasMap = buildReservasSlugMap(reservasRes.items);

  const routeProjects = sources.proyectos.filter((p) => Boolean(p?.ruta_conocimiento?.documentId));
  const routeByDocId = new Map(publishedRoutes.map((r) => [String(r.documentId), r]));

  const items = [];
  for (const proyecto of routeProjects) {
    const rutaDocId = String(proyecto.ruta_conocimiento?.documentId || '');
    const ruta = routeByDocId.get(rutaDocId);
    if (!ruta) continue;

    const hydrated = hydrateRoutePersonalStatus({
      ruta,
      etapas: ruta.etapas || [],
      reservasCatalogBySlug: reservasMap,
      concesiones: sources.concesiones,
      derechos: sources.derechos,
      matriculas: sources.matriculas,
      progresosLeccion: sources.progresosLeccion,
      proyectoUsuario: proyecto,
      hitosProyecto: Array.isArray(proyecto.hitos) ? proyecto.hitos : [],
      entregas: sources.entregas,
    });

    items.push({
      ruta: {
        documentId: ruta.documentId,
        slug: ruta.slug,
        titulo: ruta.titulo,
        subtitulo: ruta.subtitulo || null,
        objetivo_central: ruta.objetivo_central,
        duracion_estimada_texto: ruta.duracion_estimada_texto || null,
      },
      proyecto: {
        documentId: proyecto.documentId,
        codigo: proyecto.codigo,
        titulo: proyecto.titulo,
        estado: proyecto.estado,
        consentimiento_portafolio: Boolean(proyecto.consentimiento_portafolio),
      },
      ...hydrated,
    });
  }

  return {
    reservasDegraded: reservasRes.degraded,
    rutasActivas: items,
  };
}
