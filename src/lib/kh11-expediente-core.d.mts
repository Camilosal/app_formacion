export declare const EXPEDIENTE_PRESTACION_STATES: string[];
export declare const EXPEDIENTE_NOTE_CHANNELS: string[];
export declare const DEFAULT_RETENTION_DAYS: number;

export declare function validateExpedientePayload(
  raw: Record<string, any>,
  options?: { recordingEnabled?: boolean },
): {
  ok: boolean;
  code: string | null;
  errors: string[];
  data: Record<string, any> | null;
};

export declare function projectExpedienteForActor(options: {
  expediente: Record<string, any> | null | undefined;
  actor?: Record<string, any>;
  habilitacion?: Record<string, any> | null;
}): {
  allowed: boolean;
  status: number;
  code?: string;
  error?: string;
  scope?: string;
  includePrivateNotes?: boolean;
  data: Record<string, any> | null;
};

export declare function evaluateSessionClosure(options: {
  expediente?: Record<string, any>;
  closureInput?: Record<string, any>;
  now?: Date | string | number;
}): {
  ok: boolean;
  code: string | null;
  error: string | null;
  patch: Record<string, any> | null;
};

export declare function assertExpedienteNotIndexableInRag(record?: Record<string, any> | null): {
  indexable: false;
  reason: 'private_expediente_rag_forbidden';
};

export declare function buildExpedienteAuditEntry(options?: {
  actor?: Record<string, any>;
  action?: string;
  scope?: string;
  reason?: string | null;
  now?: Date | string | number;
}): {
  fecha: string;
  actor: string;
  scope: string;
  accion: string;
  motivo: string | null;
};
