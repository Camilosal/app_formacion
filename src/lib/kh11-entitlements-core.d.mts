export declare const ENTITLEMENT_ORIGINS: readonly string[];
export declare const ENTITLEMENT_TYPES: readonly string[];
export declare const ENTITLEMENT_STATES: readonly string[];
export declare const ENTITLEMENT_MOVEMENT_TYPES: readonly string[];

export declare function computeEntitlementOriginKey(input: {
  origen: string;
  ordenId: string;
  lineaId: string;
  componenteId: string;
  beneficiarioSubjectKey: string;
  tipoDerecho: string;
}): string;

export declare function computeOperationIdempotencyKey(derechoId: string, operacionId: string): string;

export declare function computeOperationPayloadHash(input: {
  tipoMovimiento: string;
  cantidad?: number;
  reservaRef?: string;
  motivo?: string;
}): string;

export declare function resolveBaseOperacionId(
  operacionId?: string,
  metadataJson?: Record<string, any> | null,
): string;

export declare function validateMovementCorrelation(
  movimientos?: Array<Record<string, any>>,
  options?: {
    operacionId?: string;
    tipoMovimiento?: string;
    cantidad?: number;
    reservaRef?: string;
    metadataJson?: Record<string, any> | null;
  },
): {
  ok: boolean;
  code?: string;
  error?: string;
  baseOperacionId?: string;
  reservaRef?: string | null;
  restoreFrom?: string | null;
};

export declare function applyEntitlementTransition(
  derecho: Record<string, any> | null | undefined,
  options?: {
    tipoMovimiento?: string;
    cantidad?: number;
    now?: Date | string | number;
    movimientos?: Array<Record<string, any>> | null;
    operacionId?: string;
    reservaRef?: string;
    metadataJson?: Record<string, any> | null;
  },
): {
  ok: boolean;
  code?: string;
  error?: string;
  patch?: Record<string, any>;
};

export declare function reconcileEntitlementBalance(
  derecho: Record<string, any> | null | undefined,
  movimientos?: Array<Record<string, any>>,
): {
  ok: boolean;
  discrepancies: string[];
  actual: Record<string, number>;
  expected: Record<string, number> | null;
};
