export const ROUTE_NODE_TYPES: readonly string[];
export const ROUTE_NODE_TYPE_LABELS: Record<string, string>;
export const ROUTE_NODE_CRITICITIES: readonly string[];
export const EXTERNAL_STORE_NODE_STATES: readonly string[];
export const EXTERNAL_SERVICE_NODE_STATES: readonly string[];

export function normalizeEtapas(rawEtapas?: any[]): any[];
export function validateRouteStructureAndReadiness(input?: {
  ruta?: Record<string, any>;
  etapas?: any[];
  reservasCatalogBySlug?: Map<string, any>;
}): {
  ok: boolean;
  eligible: boolean;
  blockers: string[];
  warnings: string[];
  stats: {
    totalEtapas: number;
    totalNodos: number;
    countsByType: Record<string, number>;
  };
  auxRelations: Array<Record<string, any>>;
};
export function buildRouteExtensionSpecForPriorRights(input?: {
  ruta?: Record<string, any>;
  etapas?: any[];
}): Record<string, any>;
export function generateInitialMilestonesFromRoute(input?: {
  ruta?: Record<string, any>;
  etapas?: any[];
}): Array<Record<string, any>>;
export function hydrateRoutePersonalStatus(input?: Record<string, any>): {
  etapas: any[];
  progreso: {
    porcentaje: number;
    obligatoriosCompletados: number;
    obligatoriosTotal: number;
    hitosObligatoriosVerificados: number;
    hitosObligatoriosTotal: number;
    hitoCompletadoPorConsumo: false;
    canCloseLogro: boolean;
  };
  resumenCuenta: {
    yaDisponibles: any[];
    pendientesAdquirir: any[];
  };
  siguientesAcciones: any[];
};
