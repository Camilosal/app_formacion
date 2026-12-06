export const AULA_OFFLINE_DEBOUNCE_MS: number;
export function buildAulaDraftKey(input: { matriculaId?: string | null; leccionId?: string | null }): string;
export function sanitizeAulaDraftPayload(input: unknown): {
  version: number;
  checklist: string[];
  checklistDirty: boolean;
  quizScore: number | null;
  entrega: {
    evidenciaTexto: string;
    errorObservadoEmt: string;
    reflexionMetacognitiva: string;
    externalPracticeRef: string;
  };
  updatedAt: string;
};
export function hasPendingEntregaDraft(entrega: Record<string, any> | null | undefined): boolean;
export function mergeAulaDraftWithServer(input: {
  serverChecklist?: string[];
  serverEntrega?: Record<string, any> | null;
  draft?: Record<string, any> | null;
}): {
  checklist: string[];
  entrega: {
    evidenciaTexto: string;
    errorObservadoEmt: string;
    reflexionMetacognitiva: string;
    externalPracticeRef: string;
  };
  restoredChecklist: boolean;
  restoredEntrega: boolean;
};
