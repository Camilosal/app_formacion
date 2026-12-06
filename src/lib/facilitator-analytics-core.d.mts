export function isFeaturedEntrega(entrega: Record<string, any> | null | undefined): boolean;
export function applyFeaturedToRubricPayload(
  existingRubric: Record<string, any> | null | undefined,
  featured: boolean,
): Record<string, any>;
export function countToolRunsInChecklist(checklist: unknown): number;
export function computeFacilitator3DAnalytics(input?: {
  entregas?: Array<Record<string, any>>;
  progresos?: Array<Record<string, any>>;
  matriculas?: Array<Record<string, any>>;
  proyectos?: Array<Record<string, any>>;
}): {
  global: {
    matriculasCount: number;
    consumoPct: number;
    usoPct: number;
    aplicacionPct: number;
    totalEntregas: number;
    totalPendientes: number;
    totalAjustes: number;
    totalAprobadas: number;
    totalDestacados: number;
    totalToolRuns: number;
    totalQuizCount: number;
    totalHitosDone: number;
    totalHitos: number;
  };
  byProgram: Array<{
    key: string;
    titulo: string;
    slug: string | null;
    matriculasCount: number;
    consumoPct: number;
    usoPct: number;
    aplicacionPct: number;
    completedLessons: number;
    nonToolChecks: number;
    toolRunsCount: number;
    quizCount: number;
    avgQuizPct: number | null;
    entregasTotal: number;
    entregasPendientes: number;
    entregasAjustes: number;
    entregasAprobadas: number;
    casosDestacadosCount: number;
    hitosCompletados: number;
    hitosTotales: number;
  }>;
};
