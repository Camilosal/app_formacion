export type NativeToolId = 'biocorral_racion' | 'vap_matrix' | 'barnizado_calc';
export type VapDimensionValue = 'viable' | 'condicionado' | 'no_viable';

export interface NativeToolDefinition {
  id: NativeToolId;
  label: string;
  shortLabel: string;
  description: string;
}

export const NATIVE_TOOLS_CATALOG: NativeToolDefinition[];
export const VALID_NATIVE_TOOL_IDS: NativeToolId[];
export function getNativeToolDefinition(toolId: string | null | undefined): NativeToolDefinition | null;

export function computeBiocorralRacion(input?: {
  birds?: number;
  gramPerBird?: number;
  gainKg?: number;
}): {
  birds: number;
  gramPerBird: number;
  gainKg: number;
  dailyKg: number;
  weeklyKg: number;
  conversionEst: number;
  summary: string;
};

export const VAP_DIMENSIONS: Array<{ key: 'fisico' | 'juridico' | 'normativo' | 'ambiental'; label: string }>;
export const VALID_VAP_VALUES: VapDimensionValue[];

export function evaluateVapMatrix(input?: Partial<Record<'fisico' | 'juridico' | 'normativo' | 'ambiental', VapDimensionValue | string>>): {
  matrix: Record<'fisico' | 'juridico' | 'normativo' | 'ambiental', VapDimensionValue>;
  status: VapDimensionValue;
  statusText: string;
  tone: 'success' | 'warning' | 'danger';
  counts: { viable: number; condicionado: number; noViable: number };
  summary: string;
};

export function computeBarnizadoFormula(input?: { area?: number; coats?: number }): {
  area: number;
  coats: number;
  totalGrams: number;
  carnaubaGrams: number;
  abejasGrams: number;
  linazaMl: number;
  naranjaMl: number;
  summary: string;
};
