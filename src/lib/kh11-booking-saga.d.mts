export declare function executePrepaidBookingSaga(input: {
  derechoId: string;
  operacionId: string;
  prestadorOperativoId: string;
  inicioIso: string;
  finIso: string;
  holdUnitFn: (args: { derechoId: string; operacionId: string }) => Promise<Record<string, any>>;
  reserveFn: (args: {
    derechoId: string;
    operacionId: string;
    prestadorOperativoId: string;
    inicioIso: string;
    finIso: string;
  }) => Promise<Record<string, any>>;
  commitUnitFn: (args: { derechoId: string; operacionId: string; reservaRef?: string | null }) => Promise<Record<string, any>>;
  releaseUnitFn: (args: { derechoId: string; operacionId: string }) => Promise<Record<string, any>>;
}): Promise<Record<string, any>>;

export declare function reconcileUncertainBooking(input: {
  derechoId: string;
  operacionId: string;
  queryReservationFn: (args: { operacionId: string; cerrarSiAusente: boolean }) => Promise<Record<string, any>>;
  commitUnitFn: (args: { derechoId: string; operacionId: string; reservaRef?: string | null }) => Promise<Record<string, any>>;
  releaseUnitFn: (args: { derechoId: string; operacionId: string }) => Promise<Record<string, any>>;
}): Promise<Record<string, any>>;

export declare function evaluateCancellationPolicy(input?: {
  cancelledBy?: string;
  hoursBeforeStart?: number;
  minNoticeHours?: number;
}): { movement: 'restituir' | 'penalizar'; reason: string };

export declare function validateMonotonicBookingEvent(input?: {
  currentVersion?: number;
  incomingEvent?: Record<string, any>;
}): {
  ok: boolean;
  outOfOrder: boolean;
  reviewRequired: boolean;
  nextVersion: number;
  consumesUnit: boolean;
};
