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

export function translateReadinessToChecklist(
  readiness: { eligible?: boolean; blockers?: string[] } | null | undefined,
  context?: {
    tipoRecurso?: string;
    modalidad?: string;
    courseStructureOk?: boolean;
    courseStructureSummary?: string;
    resourceStructureOk?: boolean;
    resourceStructureSummary?: string;
  },
): {
  readyToPublish: boolean;
  isPublishedAndReady: boolean;
  completedCount: number;
  totalCount: number;
  nextStep: number;
  nextAction: { id: string; done: boolean; title: string; detail: string; step: number };
  items: Array<{ id: string; done: boolean; title: string; detail: string; step: number }>;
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
