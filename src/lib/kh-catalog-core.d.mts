export const RESOURCE_TYPE_LABELS: Record<string, string>;
export const DELIVERY_MODALITY_LABELS: Record<string, string>;
export const LICENSE_LABELS: Record<string, string>;
export const MATURITY_LABELS: Record<string, string>;
export const VERSION_SCOPE_LABELS: Record<string, string>;
export const GRANT_ORIGIN_LABELS: Record<string, string>;
export const AVAILABILITY_LABELS: Record<string, string>;
export const ACCESS_CONDITION_LABELS: Record<string, string>;
export const MOMENTO_LABELS: Record<string, string>;
export const CONTEXTO_LABELS: Record<string, string>;
export const AYUDA_LABELS: Record<string, string>;

export function classifyResourcePresentation(tipoRecurso: string): 'descargable' | 'academico' | 'evento';

export function projectPublicResource(input: {
  recurso: Record<string, any>;
  versiones?: Array<Record<string, any>>;
  versionVigente?: Record<string, any> | null;
  activos?: Array<Record<string, any>>;
  ofertas?: Array<Record<string, any>>;
  ediciones?: Array<Record<string, any>>;
  programa?: Record<string, any> | null;
  relaciones?: Array<Record<string, any>>;
}): Record<string, any>;

export function buildCatalogFacets(items?: Array<Record<string, any>>): Record<string, Array<{ value: string; label: string; count: number }>>;

export function filterPublicResources(
  items?: Array<Record<string, any>>,
  query?: Record<string, string | undefined>,
): Array<Record<string, any>>;
