import { computeSustainableWeeklyPulse, evaluateLearningUnlocks } from './badges-pulse-core.mjs';
import { syncStudentBadges } from './badges-sync';
import { resolveSubjectKey } from './evidencias-acl.mjs';
import {
  buildLtemDashboardSummary,
  buildNextStepRecommendations,
  serializeUserProject,
} from './kh-projects-core.mjs';
import { loadPersonalLibraryByIdentity } from './mi-biblioteca-loader';
import { strapiFetch } from './strapi';

export async function resolveStudentIdentity(input: {
  subjectKey?: string | null;
  estudianteDocumentId?: string | null;
  email?: string | null;
}): Promise<{
  estudiante: Record<string, any> | null;
  estudianteDocumentId: string | null;
  subjectKey: string | null;
}> {
  let estudiante: Record<string, any> | null = null;
  if (input.estudianteDocumentId) {
    const res = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { documentId: { $eq: input.estudianteDocumentId } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    estudiante = res.data?.[0] || null;
  }
  if (!estudiante && input.subjectKey) {
    const res = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { subject_key: { $eq: input.subjectKey } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    estudiante = res.data?.[0] || null;
  }
  if (!estudiante && input.email) {
    const res = await strapiFetch<Record<string, any>>('estudiantes', {
      filters: { email: { $eqi: input.email.trim().toLowerCase() } },
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    estudiante = res.data?.[0] || null;
  }

  if (!estudiante) {
    return {
      estudiante: null,
      estudianteDocumentId: input.estudianteDocumentId || null,
      subjectKey: input.subjectKey || null,
    };
  }

  return {
    estudiante,
    estudianteDocumentId: estudiante.documentId || input.estudianteDocumentId || null,
    subjectKey: resolveSubjectKey(estudiante),
  };
}

export async function loadUserProjectsWorkspace(input: {
  subjectKey?: string | null;
  estudianteDocumentId?: string | null;
  email?: string | null;
}) {
  const identity = await resolveStudentIdentity(input);
  const subjectKey = identity.subjectKey;
  if (!subjectKey || !identity.estudianteDocumentId) {
    return {
      subjectKey: null,
      estudianteDocumentId: null,
      proyectos: [],
      entregasPropias: [],
      matriculas: [],
      ltemDashboard: buildLtemDashboardSummary({}),
      recomendaciones: [],
      libraryItems: [],
      xapiEvents: [],
      insignias: [],
      pulsoSemanal: computeSustainableWeeklyPulse({}),
      unlocks: evaluateLearningUnlocks({}),
    };
  }

  const [projRes, matRes, library, catalogRes, relRes, xapiRes] = await Promise.all([
    strapiFetch<Record<string, any>>('proyectos-usuario', {
      filters: { subject_key: { $eq: subjectKey } },
      populate: ['recurso', 'matricula', 'hitos', 'estudiante'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('matriculas', {
      filters: { estudiante: { documentId: { $eq: identity.estudianteDocumentId } } },
      populate: {
        programa: { populate: ['marca'] },
        edicion: true,
        certificado: true,
        entregas: { populate: ['leccion', 'proyecto', 'matricula.programa.marca', 'matricula.estudiante'] },
        progresos: true,
      },
      sort: ['createdAt:desc'],
      pagination: { pageSize: 50 },
    }).catch(() => ({ data: [] })),
    loadPersonalLibraryByIdentity({
      subjectKey,
      estudianteDocumentId: identity.estudianteDocumentId,
      email: input.email,
    }).catch(() => ({ subjectKey, items: [], grantsCount: 0 })),
    strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'published',
      populate: ['marca'],
      pagination: { pageSize: 100 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('relaciones-recurso', {
      populate: ['origen', 'destino'],
      sort: ['orden:asc'],
      pagination: { pageSize: 200 },
    }).catch(() => ({ data: [] })),
    strapiFetch<Record<string, any>>('eventos-aprendizaje', {
      filters: { actor_subject_key: { $eq: subjectKey } },
      sort: ['occurred_at:desc'],
      pagination: { pageSize: 100 },
    }).catch(() => ({ data: [] })),
  ]);

  const rawProyectos = projRes.data || [];
  const proyectos = rawProyectos.map((p) => serializeUserProject(p)).filter(Boolean) as Array<Record<string, any>>;

  const matriculas = matRes.data || [];
  const entregasPropias = matriculas.flatMap((m: any) =>
    Array.isArray(m.entregas)
      ? m.entregas.map((ent: any) => ({
          ...ent,
          programaTitulo: m.programa?.titulo || null,
          programaSlug: m.programa?.slug || null,
          matriculaCodigo: m.codigo || null,
        }))
      : [],
  );
  const progresos = matriculas.flatMap((m: any) => (Array.isArray(m.progresos) ? m.progresos : []));

  const ltemDashboard = buildLtemDashboardSummary({
    matriculas,
    progresos,
    entregas: entregasPropias,
    proyectos: rawProyectos,
    xapiEvents: xapiRes.data || [],
  });

  const ownedResourceSlugs = Array.from(
    new Set([
      ...((library.items || []).filter((i: any) => i.accesoVigente).map((i: any) => i.recursoSlug)),
      ...matriculas.map((m: any) => m.programa?.slug).filter(Boolean),
    ]),
  );

  const recomendaciones = buildNextStepRecommendations({
    resources: catalogRes.data || [],
    relations: relRes.data || [],
    ownedResourceSlugs,
    activeProjects: proyectos.filter((p) => p.estado !== 'archivado'),
    maxItems: 3,
  });

  const pulsoSemanal = computeSustainableWeeklyPulse({
    progresos,
    entregas: entregasPropias,
    proyectos: rawProyectos,
  });

  const badgeSync = await syncStudentBadges({
    subjectKey,
    estudianteDocumentId: identity.estudianteDocumentId,
    titularNombre: identity.estudiante?.nombre || 'Participante Hub',
    progresos,
    entregas: entregasPropias,
    proyectos: rawProyectos,
  }).catch(() => ({ insignias: [], newlyIssued: [] }));

  const unlocks = evaluateLearningUnlocks({
    pulse: pulsoSemanal,
    insignias: badgeSync.insignias,
    entregas: entregasPropias,
    catalogResources: catalogRes.data || [],
    relations: relRes.data || [],
    ownedResourceSlugs,
  });

  return {
    subjectKey,
    estudianteDocumentId: identity.estudianteDocumentId,
    proyectos,
    entregasPropias,
    matriculas,
    ltemDashboard,
    recomendaciones,
    libraryItems: library.items || [],
    xapiEvents: xapiRes.data || [],
    insignias: badgeSync.insignias,
    pulsoSemanal,
    unlocks,
  };
}
