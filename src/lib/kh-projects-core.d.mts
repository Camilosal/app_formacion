export const PROJECT_STATES: string[];
export const PROJECT_DOMAINS: string[];
export const PROJECT_DOMAIN_LABELS: Record<string, string>;
export const MILESTONE_STATES: string[];
export const MILESTONE_APP_ORIGINS: string[];
export const TRANSFER_CLASSIFICATIONS: string[];
export const FOLLOWUP_PRESETS: Record<string, number[]>;
export const MAX_NEXT_STEP_RECOMMENDATIONS: number;

export function generateProjectCode(now?: Date): string;
export function generateMilestoneCode(now?: Date): string;
export function normalizeFollowupSchedule(raw: unknown): number[];
export function validateProjectOwnership(proyecto: any, subjectKey: string): boolean;

export function validateProjectInput(input?: Record<string, unknown>):
  | {
      ok: true;
      value: {
        titulo: string;
        descripcion: string | null;
        dominio: string;
        estado: string;
        fecha_inicio: string;
        seguimiento_dias_json: number[];
        impacto_json: Record<string, unknown> | null;
        consentimiento_portafolio: boolean;
      };
    }
  | { ok: false; error: string };

export function validateMilestoneInput(input?: Record<string, unknown>):
  | {
      ok: true;
      value: {
        titulo: string;
        descripcion: string | null;
        orden: number;
        estado: string;
        dia_objetivo: number | null;
        app_origen: string;
        external_ref: string | null;
        notas_avance: string | null;
        completado_at: string | null;
      };
    }
  | { ok: false; error: string };

export function validateFollowupCheckInput(
  input?: Record<string, unknown>,
  allowedDays?: number[] | null,
):
  | {
      ok: true;
      value: {
        dia: number;
        clasificacionTransferencia: string;
        evidenciaTexto: string;
        obstaculoObservado: string | null;
        usoAyudasQr: boolean;
        soportePares: boolean;
        externalPracticeRef: string | null;
        registradoAt: string;
      };
    }
  | { ok: false; error: string };

export function evaluateFollowupWindows(input: {
  fechaInicio?: string | null;
  seguimientoDias?: unknown;
  checks?: any[];
  now?: Date;
}): Array<{
  dia: number;
  fechaObjetivo: string;
  status: string;
  check: any;
}>;

export function computeProjectProgress(hitos?: any[]): {
  total: number;
  pendientes: number;
  enProgreso: number;
  completados: number;
  pct: number;
};

export function serializeUserProject(proyecto: any, now?: Date): Record<string, any> | null;

export function buildLtemDashboardSummary(input?: {
  matriculas?: any[];
  progresos?: any[];
  entregas?: any[];
  proyectos?: any[];
  xapiEvents?: any[];
}): Record<string, any>;

export function buildNextStepRecommendations(input?: {
  resources?: any[];
  relations?: any[];
  ownedResourceSlugs?: string[];
  activeProjects?: any[];
  maxItems?: number;
}): Array<{
  slug: string;
  titulo: string;
  tipoRecurso: string;
  modalidadEntrega: string | null;
  marcaNombre: string;
  razon: string;
  prioridad: number;
  tipoRelacion: string;
  href: string;
}>;
