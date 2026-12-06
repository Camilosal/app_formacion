export interface RoutePackageOfferConfig {
  habilitado: boolean;
  codigo: string;
  titulo: string;
  descuento_pct: number;
  incluir_opcionales: boolean;
  descripcion: string;
}

export function normalizeRoutePackageOffer(
  raw: Record<string, any> | null | undefined,
  ruta?: Record<string, any>,
): RoutePackageOfferConfig;

export function quoteRouteAcquisition(input?: {
  ruta: Record<string, any>;
  etapas?: any[] | null;
  bundlesBySlug?: Map<string, any> | Record<string, any>;
  concesionesPrevias?: any[];
  derechosPrevios?: any[];
  includeOptional?: boolean | null;
  allowUnpackagedCheckout?: boolean;
  beneficiarioSubjectKey?: string | null;
  hmacSecret?: string | null;
  snapshotId?: string | null;
  ttlSeconds?: number;
  now?: Date | string;
}): Record<string, any>;
