export type ResourceStructureFamily = 'curso' | 'descargable' | 'evento' | 'microleccion' | 'acompanamiento';

export const RESOURCE_SECTION_BLUEPRINTS: Record<
  Exclude<ResourceStructureFamily, 'curso'>,
  Array<{
    key: string;
    title: string;
    shortLabel: string;
    description: string;
    required: boolean;
  }>
>;

export function classifyResourceStructureFamily(tipoRecurso: unknown): ResourceStructureFamily;
export function createEmptyResourceStructure(tipoRecurso: unknown): Record<string, any>;
export function validateAndNormalizeResourceStructure(
  tipoRecurso: unknown,
  raw: any,
): { ok: true; estructura: Record<string, any> } | { ok: false; error: string };
export function resolveResourceStructure(
  recurso: Record<string, any> | null | undefined,
  extraContext?: { ediciones?: any[] },
): Record<string, any>;
export function evaluateResourceStructureMinimums(
  recurso: Record<string, any> | null | undefined,
  extraContext?: { ediciones?: any[] },
): {
  applicable: boolean;
  familia: ResourceStructureFamily;
  ok: boolean;
  completedRequired: number;
  totalRequired: number;
  missing: Array<{ key: string; label: string; detail: string }>;
  activeSections: string[];
  sectionsStatus: Record<string, { complete: boolean; required: boolean; count: number }>;
  summary: string;
};
