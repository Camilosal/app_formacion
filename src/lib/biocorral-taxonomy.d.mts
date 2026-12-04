export interface BiocorralPurposeMeta {
  code: string;
  key: string;
  legacyAliases: readonly string[];
  label: string;
  shortLabel: string;
  description: string;
}

export interface BiocorralStageMeta {
  key: 'tramo_inicio' | 'tramo_operacion' | 'tramo_decisiones' | 'tramo_colectivo' | 'tramo_continuidad';
  order: number;
  title: string;
  description: string;
}

export interface BiocorralModuleMeta {
  moduleKey: string;
  stageKey: BiocorralStageMeta['key'];
  order: number;
  slug: string;
  legacyRouteSlug: string;
  title: string;
  objective: string;
  couplingMode: 'app_native' | 'hybrid' | 'formacion_hub';
  connectedRoutes: readonly string[];
  purposeKeys: readonly string[];
  defaultLevel: string;
  inauguralLessonKey: string;
}

export interface BiocorralMasterLessonMeta {
  canonicalKey: string;
  moduleKey: string;
  order: number;
  title: string;
  slug: string;
  durationMinutes: number;
  level: string;
  modality: string;
  isFreePreview: boolean;
}

export interface BiocorralSeedMicrolessonMeta {
  canonicalKey: string;
  legacyKey: string | null;
  moduleKey: string;
  stageKey: BiocorralStageMeta['key'];
  order: number;
  title: string;
  durationMinutes: number;
  accessLevel: string;
  purposeKeys: readonly string[];
  species: readonly string[];
  fieldQuestion: string;
  learningBenefit: string;
  plainExplanation: string;
  speciesStageExample: string;
  checklist: readonly string[];
  practiceTask: string;
  practiceModuleHref: string;
  insightFamily: string;
  networkCategory: string;
  appGuideSlug: string;
}

export const BIOCORRAL_PURPOSES: readonly BiocorralPurposeMeta[];
export const BIOCORRAL_STAGE_KEYS: readonly BiocorralStageMeta['key'][];
export const BIOCORRAL_STAGES: readonly BiocorralStageMeta[];
export const BIOCORRAL_MODULE_KEYS: readonly string[];
export const BIOCORRAL_MODULES: readonly BiocorralModuleMeta[];
export const BIOCORRAL_MASTER_LESSONS: readonly BiocorralMasterLessonMeta[];
export const BIOCORRAL_SEED_MICROLESSONS: readonly BiocorralSeedMicrolessonMeta[];

export function normalizePurposeKey(rawKey: unknown): string | null;
export function getPurposeByKey(keyOrCode: string): BiocorralPurposeMeta | null;
export function mapPurposeToMasterCode(key: string): string | null;
export function getStageByKey(stageKey: string): BiocorralStageMeta | null;
export function getModuleByKey(keyOrSlug: string): BiocorralModuleMeta | null;
export function findMasterLessonByKey(keyOrSlug: string): BiocorralMasterLessonMeta | null;
export function resolveBioCorralStationContext(input?: {
  rawSlug?: string | null;
  modulo?: string | null;
  leccion?: string | null;
  estacion?: string | null;
}): {
  module: BiocorralModuleMeta | null;
  lesson: BiocorralSeedMicrolessonMeta | null;
  fullLesson: BiocorralMasterLessonMeta | null;
};
export function resolveMissionBlueprint(input?: {
  purposes?: readonly string[];
  primaryPurpose?: string | null;
}): {
  primaryPurpose: string | null;
  purposes: string[];
  moduleKeys: string[];
  modules: BiocorralModuleMeta[];
};
