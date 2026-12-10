export const HUMAN_RESOURCE_TYPE_LABELS: Record<string, string>;
export const HUMAN_MODALITY_LABELS: Record<string, string>;
export const HUMAN_EDITORIAL_STATE_LABELS: Record<string, string>;
export const HUMAN_LICENSE_LABELS: Record<string, string>;
export const HUMAN_MATURITY_LABELS: Record<string, string>;

export const CREATION_TEMPLATES: Array<{
  id: string;
  title: string;
  subtitle: string;
  audienceHint: string;
  defaultTipo: string;
  defaultModalidad: string;
  endpointKind: 'programa' | 'recurso';
  subTipos?: Array<{ value: string; label: string }>;
  ctaLabel: string;
}>;

export function slugifyTitle(input: unknown): string;
export function classifyCatalogBucket(tipoRecurso: unknown, hasPrograma?: boolean): 'cursos' | 'descargables' | 'talleres' | 'acompanamientos';
export function isSpecialistOnlySession(operatorSession: any): boolean;

export type StudioTabName =
  | 'ficha'
  | 'contenido'
  | 'curriculo'
  | 'ediciones'
  | 'estudiantes'
  | 'precio'
  | 'publicar';

/** Orden canónico de los tabs del Studio único. */
export const STUDIO_TABS: StudioTabName[];

/** Tabs aplicables a un recurso según su tipo y su programa vinculado. */
export function resolveStudioTabs(context?: {
  tipoRecurso?: string;
  tienePrograma?: boolean;
  modulos?: number;
  ediciones?: number;
  matriculas?: number;
  esPresencial?: boolean;
}): StudioTabName[];

export function translateReadinessToChecklist(
  readiness: { eligible?: boolean; blockers?: string[] } | null | undefined,
  context?: {
    tipoRecurso?: string;
    modalidad?: string;
    courseStructureOk?: boolean;
    courseStructureSummary?: string;
    resourceStructureOk?: boolean;
    resourceStructureSummary?: string;
    totalMatriculas?: number;
    entregasPendientesCount?: number;
    elegiblesSinCertificado?: number;
  },
): {
  readyToPublish: boolean;
  isPublishedAndReady: boolean;
  completedCount: number;
  totalCount: number;
  nextTab: StudioTabName;
  nextAction: { id: string; done: boolean; title: string; detail: string; tab: StudioTabName };
  items: Array<{ id: string; done: boolean; title: string; detail: string; tab: StudioTabName }>;
};

export function buildOperatorWorkQueue(input?: {
  operatorSession?: any;
  recursos?: Array<Record<string, any>>;
  entregasPendientes?: number;
  expedientesActivos?: number;
}): Array<{
  id: string;
  tone: 'success' | 'warning' | 'info' | 'neutral';
  count: number | null;
  title: string;
  detail: string;
  ctaLabel: string;
  href: string;
}>;
