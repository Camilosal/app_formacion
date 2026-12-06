export const LESSON_STATIONS: Array<{
  key: 'introduccion' | 'capsula' | 'descargables' | 'herramienta' | 'evaluacion' | 'entregable' | 'reto';
  title: string;
  shortLabel: string;
  description: string;
  required: boolean;
  requiredGroup: string | null;
}>;

import type { NativeToolDefinition, NativeToolId } from './native-calculators-core.mjs';

export const VALID_CAPSULA_ITEM_TYPES: string[];
export const VALID_EVALUACION_MODALIDADES: string[];
export const VALID_ENTREGABLE_FORMATOS: string[];
export const VALID_HERRAMIENTA_MODOS: string[];
export const NATIVE_TOOLS_CATALOG: NativeToolDefinition[];
export const VALID_NATIVE_TOOL_IDS: NativeToolId[];

export function isSafeHttpOrRelativeUrl(rawUrl: unknown, options?: { allowHttp?: boolean }): boolean;
export function createEmptyLessonStructure(): Record<string, any>;
export function deriveLessonStructureFromBlocks(rawBloques: any[]): Record<string, any>;
export function validateAndNormalizeLessonStructure(raw: any):
  | { ok: true; estructura: Record<string, any> }
  | { ok: false; error: string };
export function resolveLessonStructure(leccion: Record<string, any> | null | undefined): Record<string, any>;
export function projectStructureToBloques(estructura: Record<string, any>, existingBloques?: any[]): any[];
export function evaluateLessonMinimums(
  leccionOrStructure: Record<string, any> | null | undefined,
  options?: { forceShowEntregable?: boolean; hasLegacyCampo10?: boolean },
): {
  ok: boolean;
  completedRequired: number;
  totalRequired: number;
  missing: Array<{ key: string; label: string; detail: string }>;
  activeStations: string[];
  stationsStatus: Record<string, { complete: boolean; required: boolean; requiredGroup?: string; count: number }>;
};
export function evaluateCourseLessonsMinimums(modulos: any[]): {
  ok: boolean;
  totalLecciones: number;
  completeCount: number;
  incompleteLessons: Array<{
    documentId: string | null;
    slug: string;
    titulo: string;
    moduloTitulo: string;
    completedRequired: number;
    totalRequired: number;
    missingLabels: string[];
  }>;
  summary: string;
};
