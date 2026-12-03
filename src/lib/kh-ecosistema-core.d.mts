export const ECOSISTEMA_PRACTICE_ORIGINS: string[];
export const BRAND_APP_BASE_URLS: Record<string, string>;

export function resolveExternalPracticeAppUrl(input?: {
  href?: string | null;
  marcaContexto?: string | null;
  brandBaseUrls?: Record<string, string>;
}): string;

export function normalizeExternalPracticeEvent(input?: Record<string, unknown>):
  | {
      ok: true;
      value: {
        eventId: string;
        origen: string;
        externalPracticeRef: string;
        originPracticeDedup: string;
        evidenciaTexto: string;
        errorObservadoEmt: string | null;
        reflexionMetacognitiva: string | null;
        occurredAt: string;
        proyectoCodigo: string | null;
        hitoCodigo: string | null;
        programaSlug: string | null;
        leccionSlug: string | null;
        recursoSlug: string | null;
        cliente: {
          email: string | null;
          nombre: string;
          subjectKey: string | null;
          iwagranjaUserId: string | null;
          reservasClienteId: string | null;
        };
        metadata: Record<string, unknown> | null;
      };
    }
  | { ok: false; error: string };

export function buildContextualGuidesResponse(
  resources?: any[],
  query?: { marca?: string; contexto?: string; slugs?: string; limit?: number; publicUrl?: string },
): Array<Record<string, any>>;

export function evaluateStationQrAccess(input?: {
  recurso: any;
  estacion?: string | null;
  versiones?: any[];
  activos?: any[];
  portalSession?: any;
  grants?: any[];
  now?: Date;
}): {
  ok: boolean;
  status: number;
  mode: string;
  editorial?: string;
  authorized: boolean;
  requiresAuthForProtected?: boolean;
  estacion?: string | null;
  assets: Array<Record<string, any>>;
  quickSteps?: string[];
};
