export const DEFAULT_HA_ENTITY_PREFIXES: string[];
export function assertReadOnlyHaMethod(method?: string): boolean;
export function parseHaAllowlist(rawAllowlist?: string): string[];
export function isHaEntityAllowed(entityId: string, customAllowlist?: string[]): boolean;
export function sanitizeHaStateRecord(
  raw: Record<string, any>,
  customAllowlist?: string[],
): {
  entityId: string;
  label: string;
  value: number | string;
  unit: string;
  updatedAt: string;
  aggregated: boolean;
} | null;
export function filterAndAggregateHaStates(
  states?: Array<Record<string, any>>,
  customAllowlist?: string[],
  limit?: number,
): {
  available: boolean;
  readOnly: boolean;
  summaries: Array<{
    entityId: string;
    label: string;
    value: number | string;
    unit: string;
    updatedAt: string;
    aggregated: boolean;
  }>;
  count: number;
};
