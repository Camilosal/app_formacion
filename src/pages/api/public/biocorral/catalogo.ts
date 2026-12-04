import { BIOCORRAL_SCHOOL_SLUG } from '../../../../lib/biocorral-brand';
import { createHash } from 'node:crypto';
import type { APIRoute } from 'astro';
import {
  BIOCORRAL_MASTER_LESSONS,
  BIOCORRAL_MODULES,
  BIOCORRAL_PURPOSES,
  BIOCORRAL_SEED_MICROLESSONS,
  BIOCORRAL_STAGES,
} from '../../../../lib/biocorral-taxonomy.mjs';
import { strapiFetch } from '../../../../lib/strapi';

const FLAGSHIP_PROGRAM_SLUG = 'escuela-operacion-iwagranja';

function normalizeChecklist(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item || '').trim()).filter(Boolean);
}

function normalizeStringList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item) => String(item || '').trim()).filter(Boolean);
}

export const GET: APIRoute = async () => {
  const masterByKey = new Map(BIOCORRAL_MASTER_LESSONS.map((l) => [l.canonicalKey, l]));

  let microlessons: Array<Record<string, any>> = [];
  let source: 'strapi' | 'seed_fallback' = 'strapi';

  try {
    const res = await strapiFetch<Record<string, any>>('microlecciones-contextuales', {
      status: 'published',
      filters: { estado_editorial: { $eq: 'publicada' } },
      populate: ['leccion_completa', 'recurso_relacionado'],
      sort: ['orden:asc'],
      pagination: { pageSize: 200 },
    });

    const rows = Array.isArray(res?.data) ? res.data : [];
    if (rows.length > 0) {
      microlessons = rows.map((row) => {
        const canonicalKey = String(row.canonical_key || '').trim();
        const master = masterByKey.get(canonicalKey);
        const lessonSlug =
          String(row.leccion_completa?.slug || '').trim() ||
          master?.slug ||
          canonicalKey;
        const recursoSlug =
          String(row.recurso_relacionado?.slug || '').trim() || FLAGSHIP_PROGRAM_SLUG;

        return {
          canonicalKey,
          legacyKey: row.legacy_key ? String(row.legacy_key).trim() : null,
          moduleKey: String(row.module_key || master?.moduleKey || '').trim(),
          stageKey: String(row.stage_key || '').trim(),
          order: Number(row.orden || 1),
          title: String(row.titulo || '').trim(),
          durationMinutes: Number(row.duracion_minutos || 4),
          accessLevel: String(row.nivel_acceso || 'L2_intro_gratis'),
          purposeKeys: normalizeStringList(row.propositos_json),
          species: normalizeStringList(row.especies_json),
          fieldQuestion: String(row.pregunta_campo || '').trim(),
          learningBenefit: String(row.beneficio_operativo || '').trim(),
          plainExplanation: String(row.explicacion_breve || '').trim(),
          speciesStageExample: String(row.ejemplo_especie_etapa || '').trim(),
          checklist: normalizeChecklist(row.checklist_json),
          practiceTask: String(row.tarea_practica || '').trim(),
          practiceModuleHref: String(row.pantalla_biocorral_href || '/inicio').trim(),
          insightFamily: String(row.familia_insight || 'huevos').trim(),
          networkCategory: String(row.categoria_red || 'tecnicos').trim(),
          appGuideSlug: String(row.guia_app_slug || '').trim(),
          formacionLessonSlug: lessonSlug,
          formacionProgramSlug: recursoSlug,
          editorialVersion: String(row.version_editorial || '1.0.0').trim(),
          editorialMeta: row.editorial_meta_json && typeof row.editorial_meta_json === 'object'
            ? row.editorial_meta_json
            : {},
          status: 'published',
        };
      });
    } else {
      source = 'seed_fallback';
    }
  } catch {
    source = 'seed_fallback';
  }

  if (source === 'seed_fallback') {
    microlessons = BIOCORRAL_SEED_MICROLESSONS.map((item) => {
      const master = masterByKey.get(item.canonicalKey);
      return {
        canonicalKey: item.canonicalKey,
        legacyKey: item.legacyKey,
        moduleKey: item.moduleKey,
        stageKey: item.stageKey,
        order: item.order,
        title: item.title,
        durationMinutes: item.durationMinutes,
        accessLevel: item.accessLevel,
        purposeKeys: [...item.purposeKeys],
        species: [...item.species],
        fieldQuestion: item.fieldQuestion,
        learningBenefit: item.learningBenefit,
        plainExplanation: item.plainExplanation,
        speciesStageExample: item.speciesStageExample,
        checklist: [...item.checklist],
        practiceTask: item.practiceTask,
        practiceModuleHref: item.practiceModuleHref,
        insightFamily: item.insightFamily,
        networkCategory: item.networkCategory,
        appGuideSlug: item.appGuideSlug,
        formacionLessonSlug: master?.slug || item.canonicalKey,
        formacionProgramSlug: FLAGSHIP_PROGRAM_SLUG,
    formacionProgramHref: `/p/${BIOCORRAL_SCHOOL_SLUG}`,
        editorialVersion: '1.0.0',
        editorialMeta: {
          version: '1.0.0',
          sources: ['Ruta Maestra BioCorral v0.2'],
        },
        status: 'published',
      };
    });
  }

  const purposes = BIOCORRAL_PURPOSES.map((p) => ({
    key: p.key,
    legacyAliases: [...p.legacyAliases],
    label: p.label,
    shortLabel: p.shortLabel,
    description: p.description,
  }));

  const stages = BIOCORRAL_STAGES.map((s) => ({
    key: s.key,
    order: s.order,
    title: s.title,
    description: s.description,
  }));

  const modules = BIOCORRAL_MODULES.map((m) => ({
    moduleKey: m.moduleKey,
    stageKey: m.stageKey,
    order: m.order,
    slug: m.slug,
    legacyRouteSlug: m.legacyRouteSlug,
    title: m.title,
    objective: m.objective,
    couplingMode: m.couplingMode,
    connectedRoutes: [...m.connectedRoutes],
    purposeKeys: [...m.purposeKeys],
    defaultLevel: m.defaultLevel,
    inauguralLessonKey: m.inauguralLessonKey,
    formacionProgramSlug: FLAGSHIP_PROGRAM_SLUG,
    formacionProgramHref: `/p/${BIOCORRAL_SCHOOL_SLUG}`,
  }));

  const payload = {
    ok: true,
    source,
    purposes,
    stages,
    modules,
    microlessons,
  };

  const catalogVersion = createHash('sha256')
    .update(JSON.stringify({ purposes, stages, modules, microlessons }))
    .digest('hex')
    .slice(0, 16);

  return new Response(
    JSON.stringify({
      ...payload,
      catalogVersion,
      generatedAt: new Date().toISOString(),
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=120',
      },
    },
  );
};
