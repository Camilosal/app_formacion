export declare const HABILITACION_STATES: readonly string[];
export declare const SPECIALIST_FUNCTIONAL_ROLES: readonly string[];

export declare function isValidIanaTimeZone(tz: unknown): boolean;

export declare function resolveSpecialistIdentity(input?: {
  subjectKey?: string;
  prestadorOperativoId?: string;
  perfilProductor?: Record<string, any> | null;
  aliadoReservasId?: string | null;
  marcas?: Array<string | Record<string, any>>;
}): {
  ok: boolean;
  code?: string;
  error?: string;
  identity?: {
    subjectKey: string;
    prestadorOperativoId: string;
    perfilProductorId: string | null;
    aliadoReservasId: string | null;
    marcas: string[];
  };
};

export declare function validateProviderCapacityContract(contract: unknown): {
  ok: boolean;
  errors: string[];
  normalized: Record<string, any> | null;
};

export declare function checkProviderIntervalConflict(input: {
  prestadorOperativoId: string;
  inicioIso: string;
  finIso: string;
  bufferAntesMin?: number;
  bufferDespuesMin?: number;
  existingIntervals?: Array<Record<string, any>>;
  capacidadSimultanea?: number;
}): {
  valid: boolean;
  conflict: boolean;
  overlappingCount?: number;
  error?: string;
  conflicts: Array<Record<string, any>>;
};

export declare function validateHabilitacionPayload(raw?: Record<string, any>): {
  ok: boolean;
  errors: string[];
  data: Record<string, any> | null;
};

export declare function evaluateHabilitacionEligibility(
  habilitacion: Record<string, any> | null | undefined,
  options?: {
    recursoId?: string | null;
    subtipo?: string | null;
    modalidad?: string | null;
    now?: Date | string | number;
  },
): {
  eligible: boolean;
  blockers: string[];
};

export declare function applyHabilitacionSuspension(
  habilitacion: Record<string, any> | null | undefined,
  options?: { motivo?: string; actor?: string; now?: Date | string | number },
): {
  ok: boolean;
  error?: string;
  data: Record<string, any> | null;
};

export declare function canAccessAcompanamientoExpediente(input?: {
  actor?: Record<string, any>;
  expediente?: Record<string, any>;
  habilitacion?: Record<string, any> | null;
  action?: 'read' | 'write' | 'new_assignment';
}): {
  allowed: boolean;
  status: number;
  scope?: string;
  includePrivateNotes?: boolean;
  code?: string;
  error?: string;
};
