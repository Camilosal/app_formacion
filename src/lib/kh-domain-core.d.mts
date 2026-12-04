export declare const RESOURCE_TYPES: readonly string[];
export declare const DELIVERY_MODALITIES: readonly string[];
export declare const MATURITY_LEVELS: readonly string[];
export declare const EDITORIAL_STATES: readonly string[];
export declare const COMMERCIAL_AVAILABILITIES: readonly string[];
export declare const VERSION_SCOPES: readonly string[];
export declare const BASE_VERSION_SCOPES: readonly string[];
export declare const RELATION_TYPES: readonly string[];
export declare const DAG_RELATION_TYPES: readonly string[];
export declare const MOMENTOS_NECESIDAD: readonly string[];
export declare const CONTEXTOS_USO: readonly string[];
export declare const ROLES_ALIADO: readonly string[];
export declare const ACTORES_OBJETIVO: readonly string[];
export declare const STAGES_JOURNEY: readonly string[];
export declare const ANCLAS_SITIO: readonly string[];
export declare const MODALIDADES_AYUDA_INMEDIATA: readonly string[];

export declare function parseSemver(
  value: unknown,
): { major: number; minor: number; patch: number; raw: string } | null;

export declare function compareSemver(a: unknown, b: unknown): number | null;
export declare function defaultVersionScopeForResourceType(tipoRecurso: string): 'fixed_version' | 'minor_updates';

export declare function computeOriginDedupKey(input: {
  origenActivacion: string;
  referenciaExterna?: string;
  ofertaCodigo?: string;
  subjectKey: string;
  recursoId: string;
}): string;

export declare function evaluateVersionAccess(input: {
  targetSemver: string;
  versionEstado?: string;
  grant: Record<string, any> | null | undefined;
  now?: Date | string | number;
}): { allowed: boolean; reason: string };

export declare function validateRelationGraph(input: {
  existingEdges?: Array<{ origen: string; destino: string; tipo_relacion: string }>;
  newEdge: { origen: string; destino: string; tipo_relacion: string };
}): { ok: boolean; reason?: string };

export declare function evaluateReleaseReadiness(input: {
  recurso: Record<string, any> | null | undefined;
  versionVigente?: Record<string, any> | null;
  activos?: Array<Record<string, any>>;
  oferta?: Record<string, any> | null;
  ediciones?: Array<Record<string, any>>;
}): {
  eligible: boolean;
  blockers: string[];
  estadoDisponibilidadVisible: 'disponible' | 'proximamente' | 'en_preparacion' | 'temporalmente_no_disponible';
};

export declare function validatePedagogicalMetadata(
  meta: Record<string, any> | null | undefined,
): { ok: boolean; error?: string };
