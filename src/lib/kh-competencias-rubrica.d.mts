export interface RubricDimensionDef {
  key: 'A_diagnostico' | 'B_ejecucion' | 'C_gestion_errores' | 'D_documentacion';
  shortLabel: string;
  minRequiredDefault: number;
  descriptors: Record<number, string>;
}

export interface RubricEvaluationResult {
  ok: true;
  aprobada: boolean;
  estadoRevisionSugerido: 'aprobada' | 'ajustes_solicitados';
  ltemTier: number;
  minNivel: number;
  promedio: number;
  faltaSeguridadCritica: boolean;
  umbral: { minEjecucion: number; minOtras: number };
  scores: Record<string, number>;
  dimensiones: Array<{ key: string; label: string; nivel: number; nivelLabel: string }>;
  razonesNoAprobacion: string[];
  evaluador: string | null;
  evaluadoAt: string;
}

export const RUBRIC_LEVELS: ReadonlyArray<{ level: number; code: string; label: string }>;
export const RUBRIC_LEVEL_MAP: Record<number, { level: number; code: string; label: string }>;
export const RUBRIC_DIMENSIONS: ReadonlyArray<RubricDimensionDef>;

export function evaluateFourLevelRubric(
  input?: Record<string, unknown>,
  options?: { minEjecucion?: number; minOtras?: number; evaluador?: string },
): RubricEvaluationResult | { ok: false; error: string };

export function buildValidatedCompetenciesSummary(
  competenciasInput?: unknown[],
  rubricResult?: Partial<RubricEvaluationResult> | null,
): Array<{
  codigo: string | null;
  nombre: string;
  nivelEsperado: string;
  nivelAlcanzado: number | null;
  nivelAlcanzadoLabel: string | null;
  ltemTier: number | null;
}>;

export function classifyLtemLayerProgress(input?: {
  progresoPct?: number;
  asistenciaConfirmada?: boolean;
  quizScores?: Array<number | null | undefined>;
  entregas?: Array<Record<string, any>>;
}): {
  capa1Participacion: { label: string; progresoPct: number; asistenciaConfirmada: boolean };
  capa2Comprension: { label: string; quizzesEvaluados: number; promedioPct: number | null };
  capa4DesempenoObservable: {
    label: string;
    entregasTotales: number;
    entregasEvaluadasConRubrica: number;
    entregasAprobadas: number;
    mejorNivelEjecucion: number | null;
    mejorNivelLabel: string | null;
  };
};

export function validateEntregaPedagogicaFields(input?: {
  reflexionMetacognitiva?: string;
  errorObservadoEmt?: string;
  requiereReflexion?: boolean;
}): {
  ok: true;
  reflexionMetacognitiva: string | null;
  errorObservadoEmt: string | null;
} | { ok: false; error: string };
