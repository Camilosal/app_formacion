export const VALID_BLOCK_COMPONENTS: readonly string[];
export const BLOCK_COMPONENT_LABELS: Record<string, string>;
export const VALID_VIDEO_PROVIDERS: readonly string[];
export const VALID_RECURSO_TIPOS: readonly string[];
export const VALID_REFERENCIA_FUENTES: readonly string[];
export const VALID_INSIGHT_FAMILIES: readonly string[];
export const VALID_NETWORK_CATEGORIES: readonly string[];

export function extractVideoId(
  input: string,
  proveedorHint?: string,
): { proveedor: string; video_id: string };

export function validateAndNormalizeBloques(
  rawBloques: unknown,
): { ok: true; bloques: Array<Record<string, unknown>> } | { ok: false; error: string };
