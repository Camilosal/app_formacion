export const XAPI_VERBS: string[];
export const XAPI_VERB_DISPLAY: Record<string, string>;
export const XAPI_OBJECT_TYPES: string[];
export const XAPI_CHANNELS: string[];

export function sanitizeXapiTelemetryPayload(value: unknown, depth?: number): unknown;

export function buildLearningEventRecord(input?: {
  eventId?: string;
  occurredAt?: string;
  actorSubjectKey: string;
  verb: string;
  objectType: string;
  objectId: string;
  objectSlug?: string | null;
  versionSemver?: string | null;
  marcaSlug?: string | null;
  channel?: string;
  result?: unknown;
  context?: unknown;
}):
  | {
      ok: true;
      value: {
        event_id: string;
        occurred_at: string;
        actor_subject_key: string;
        verb: string;
        object_type: string;
        object_id: string;
        object_slug: string | null;
        version_semver: string | null;
        marca_slug: string | null;
        channel: string;
        result_json: unknown;
        context_json: unknown;
      };
    }
  | { ok: false; error: string };

export function toXapiStatementPreview(record: Record<string, any>, baseUrl?: string): Record<string, any> | null;
