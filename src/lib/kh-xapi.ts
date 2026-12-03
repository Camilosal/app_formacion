import { buildLearningEventRecord } from './kh-xapi-core.mjs';
import { strapiCreate } from './strapi';

export async function emitLearningEvent(input: {
  eventId?: string;
  occurredAt?: string;
  actorSubjectKey?: string | null;
  verb: string;
  objectType: string;
  objectId: string;
  objectSlug?: string | null;
  versionSemver?: string | null;
  marcaSlug?: string | null;
  channel?: string;
  result?: unknown;
  context?: unknown;
  estudianteDocumentId?: string | null;
  recursoDocumentId?: string | null;
  proyectoDocumentId?: string | null;
}): Promise<{ ok: boolean; eventId?: string; skipped?: boolean; error?: string }> {
  const actorSubjectKey = String(input.actorSubjectKey || '').trim();
  if (!actorSubjectKey) {
    return { ok: false, skipped: true, error: 'missing_subject_key' };
  }

  const built = buildLearningEventRecord({
    ...input,
    actorSubjectKey,
  });
  if (!built.ok) {
    return { ok: false, error: built.error };
  }

  try {
    await strapiCreate('eventos-aprendizaje', {
      ...built.value,
      ...(input.estudianteDocumentId ? { estudiante: input.estudianteDocumentId } : {}),
      ...(input.recursoDocumentId ? { recurso: input.recursoDocumentId } : {}),
      ...(input.proyectoDocumentId ? { proyecto: input.proyectoDocumentId } : {}),
    });
    return { ok: true, eventId: built.value.event_id };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Error persistiendo evento-aprendizaje' };
  }
}
