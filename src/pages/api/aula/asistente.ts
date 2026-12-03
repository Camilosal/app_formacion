import type { APIRoute } from 'astro';
import { fetchReadOnlyHaTelemetry } from '../../../lib/kh-ha';
import {
  buildPedagogicalAssistantResponse,
  resolveAuthorizedResourceSlugs,
  STUDENT_RAG_MODES,
} from '../../../lib/kh-rag-core.mjs';
import { searchAuthorizedQdrantChunks } from '../../../lib/kh-rag-qdrant';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { loadPersonalLibraryByIdentity } from '../../../lib/mi-biblioteca-loader';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

export const POST: APIRoute = async ({ request }) => {
  const token = getPortalSessionToken(request.headers.get('cookie'));
  const session = await getPortalSession(token);
  if (!session) {
    return json({ ok: false, error: 'Debes iniciar sesión para usar el tutor pedagógico.' }, 401);
  }

  let body: Record<string, any> = {};
  try {
    body = (await request.json()) as Record<string, any>;
  } catch {
    return json({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const query = String(body.query || '').trim();
  if (query.length < 4) {
    return json({ ok: false, error: 'Formula una consulta o hipótesis práctica de al menos 4 caracteres.' }, 400);
  }

  const mode = String(body.mode || 'tutor_socratico').trim();
  if (!STUDENT_RAG_MODES.includes(mode)) {
    return json(
      {
        ok: false,
        code: 'mode_not_allowed_for_student',
        error: 'Modo no permitido en el aula. Usa tutor_socratico o resistencia_calibrada.',
      },
      403,
    );
  }

  const requestedResourceSlug = String(body.recursoSlug || '').trim() || null;
  const leccionSlug = String(body.leccionSlug || '').trim();
  const leccionTitulo = String(body.leccionTitulo || '').trim();

  try {
    const library = await loadPersonalLibraryByIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });

    const authorizedResourceSlugs = resolveAuthorizedResourceSlugs(library.items);
    const searchRes = await searchAuthorizedQdrantChunks({
      query,
      authorizedResourceSlugs,
      requestedResourceSlug,
      limit: 4,
    });

    if (searchRes.blocked) {
      return json(
        {
          ok: false,
          blocked: true,
          code: searchRes.reason,
          error:
            searchRes.reason === 'no_active_access_grants'
              ? 'No tienes concesiones de acceso vigentes (AccessGrant) para consultar fragmentos en RAG.'
              : 'No cuentas con concesión de acceso vigente (AccessGrant) para consultar este recurso.',
        },
        403,
      );
    }

    const telemetry = await fetchReadOnlyHaTelemetry().catch(() => ({
      available: false,
      readOnly: true,
      reason: 'ha_unavailable',
      summaries: [],
    }));

    const assistant = buildPedagogicalAssistantResponse({
      query,
      mode,
      retrievedChunks: searchRes.hits,
      telemetrySummary: telemetry,
      leccionTitulo,
    });

    if (library.subjectKey) {
      emitLearningEvent({
        actorSubjectKey: library.subjectKey,
        verb: 'diagnosed',
        objectType: 'leccion',
        objectId: leccionSlug || requestedResourceSlug || 'aula',
        objectSlug: leccionSlug || requestedResourceSlug || 'aula',
        channel: 'aula_web',
        result: {
          assistantMode: mode,
          citationsCount: assistant.citations.length,
          nonResolutive: true,
        },
        context: {
          qdrantAvailable: searchRes.available,
          haAvailable: telemetry.available,
        },
      }).catch(() => {});
    }

    return json({
      ok: true,
      qdrantAvailable: searchRes.available,
      filterApplied: searchRes.filterApplied,
      assistant,
      telemetry,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error ejecutando consulta socrática.' }, 500);
  }
};
