import { randomUUID } from 'node:crypto';

export const XAPI_VERBS = [
  'accessed',
  'attempted',
  'completed',
  'diagnosed',
  'logged_error',
  'submitted_artifact',
  'peer_reviewed',
  'verified_field_check',
  'transferred_followup',
  'awarded_credential',
];

export const XAPI_VERB_DISPLAY = {
  accessed: 'accedió a',
  attempted: 'intentó',
  completed: 'completó',
  diagnosed: 'diagnosticó',
  logged_error: 'registró error e iteración (EMT)',
  submitted_artifact: 'entregó evidencia',
  peer_reviewed: 'evaluó entre pares',
  verified_field_check: 'verificó práctica en app/campo',
  transferred_followup: 'registró transferencia 30/60/90d',
  awarded_credential: 'obtuvo credencial verificable',
};

export const XAPI_OBJECT_TYPES = [
  'recurso-conocimiento',
  'leccion',
  'programa',
  'proyecto-usuario',
  'hito-proyecto',
  'entrega-practica',
  'edicion-cohorte',
  'certificado',
];

export const XAPI_CHANNELS = [
  'portal_web',
  'aula_web',
  'qr_estacion',
  'iwagranja_app',
  'espacios_plus',
  'operacion_studio',
];

const FORBIDDEN_PII_KEYS = new Set([
  'email',
  'correo',
  'telefono',
  'phone',
  'documento',
  'documento_numero',
  'password',
  'token',
  'secret',
  'hash',
]);

export function sanitizeXapiTelemetryPayload(value, depth = 0) {
  if (depth > 5 || value === undefined || value === null) return null;
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 30).map((item) => sanitizeXapiTelemetryPayload(item, depth + 1));
  }
  if (typeof value === 'object') {
    const clean = {};
    for (const [key, val] of Object.entries(value)) {
      const low = String(key).toLowerCase();
      if (FORBIDDEN_PII_KEYS.has(low) || low.includes('password') || low.includes('secret')) {
        continue;
      }
      const next = sanitizeXapiTelemetryPayload(val, depth + 1);
      if (next !== undefined && next !== null) {
        clean[key] = next;
      }
    }
    return clean;
  }
  return null;
}

export function buildLearningEventRecord(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const actorSubjectKey = String(src.actorSubjectKey || src.actor_subject_key || '').trim();
  const verb = String(src.verb || '').trim();
  const objectType = String(src.objectType || src.object_type || '').trim();
  const objectId = String(src.objectId || src.object_id || '').trim();
  const channelRaw = String(src.channel || 'portal_web').trim();

  if (!actorSubjectKey) {
    return { ok: false, error: 'actorSubjectKey es obligatorio para eventos xAPI.' };
  }
  if (!XAPI_VERBS.includes(verb)) {
    return { ok: false, error: `Verbo xAPI no permitido: ${verb}` };
  }
  if (!XAPI_OBJECT_TYPES.includes(objectType)) {
    return { ok: false, error: `objectType xAPI no permitido: ${objectType}` };
  }
  if (!objectId) {
    return { ok: false, error: 'objectId es obligatorio.' };
  }

  const channel = XAPI_CHANNELS.includes(channelRaw) ? channelRaw : 'portal_web';
  const occurredDate = src.occurredAt ? new Date(String(src.occurredAt)) : new Date();
  const occurredAt = Number.isNaN(occurredDate.getTime()) ? new Date().toISOString() : occurredDate.toISOString();
  const eventId = String(src.eventId || src.event_id || '').trim() || randomUUID();

  return {
    ok: true,
    value: {
      event_id: eventId,
      occurred_at: occurredAt,
      actor_subject_key: actorSubjectKey,
      verb,
      object_type: objectType,
      object_id: objectId,
      object_slug: src.objectSlug ? String(src.objectSlug).trim().slice(0, 160) : null,
      version_semver: src.versionSemver ? String(src.versionSemver).trim().slice(0, 40) : null,
      marca_slug: src.marcaSlug ? String(src.marcaSlug).trim().slice(0, 100) : null,
      channel,
      result_json: sanitizeXapiTelemetryPayload(src.result ?? src.result_json ?? null),
      context_json: sanitizeXapiTelemetryPayload(src.context ?? src.context_json ?? null),
    },
  };
}

export function toXapiStatementPreview(record, baseUrl = 'https://formacion.iwage.co') {
  if (!record || typeof record !== 'object') return null;
  const cleanBase = String(baseUrl || 'https://formacion.iwage.co').replace(/\/+$/, '');
  const verb = String(record.verb || 'accessed');
  const objType = String(record.object_type || record.objectType || 'recurso-conocimiento');
  const objId = String(record.object_slug || record.objectSlug || record.object_id || record.objectId || 'unknown');
  return {
    id: record.event_id || record.eventId,
    timestamp: record.occurred_at || record.occurredAt,
    actor: {
      objectType: 'Agent',
      account: {
        homePage: cleanBase,
        name: record.actor_subject_key || record.actorSubjectKey,
      },
    },
    verb: {
      id: `${cleanBase}/xapi/verbs/${verb}`,
      display: {
        'es-CO': XAPI_VERB_DISPLAY[verb] || verb,
      },
    },
    object: {
      objectType: 'Activity',
      id: `${cleanBase}/xapi/activities/${objType}/${encodeURIComponent(objId)}`,
      definition: {
        type: `${cleanBase}/xapi/activity-types/${objType}`,
        name: {
          'es-CO': objId,
        },
      },
    },
    ...(record.result_json || record.result ? { result: record.result_json || record.result } : {}),
    context: {
      platform: 'Iwage Conocimiento',
      channel: record.channel || 'portal_web',
      ...(record.marca_slug ? { marca: record.marca_slug } : {}),
      ...(record.version_semver ? { versionSemver: record.version_semver } : {}),
      ...(record.context_json && typeof record.context_json === 'object' ? record.context_json : {}),
    },
  };
}
