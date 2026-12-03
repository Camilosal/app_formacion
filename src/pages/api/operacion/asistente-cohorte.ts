import type { APIRoute } from 'astro';
import { operatorMatchesResourceBrand } from '../../../lib/kh-governance-core.mjs';
import {
  buildPedagogicalAssistantResponse,
  clusterCohortEmtDiagnostics,
} from '../../../lib/kh-rag-core.mjs';
import { searchAuthorizedQdrantChunks } from '../../../lib/kh-rag-qdrant';
import { opJson, requireOperator } from '../../../lib/operacion-recursos-auth';
import { strapiFetch } from '../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any> = {};
  try {
    body = (await request.json().catch(() => ({}))) as Record<string, any>;
  } catch {
    return opJson({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const programaSlug = String(body.programaSlug || '').trim();
  const recursoSlug = String(body.recursoSlug || '').trim();
  const query = String(body.query || '').trim();

  try {
    const [entRes, recRes] = await Promise.all([
      strapiFetch<Record<string, any>>('entregas-practicas', {
        populate: {
          leccion: true,
          matricula: {
            populate: {
              programa: { populate: ['marca', 'recurso_conocimiento'] },
            },
          },
        },
        sort: ['createdAt:desc'],
        pagination: { pageSize: 200 },
      }),
      strapiFetch<Record<string, any>>('recursos-conocimiento', {
        populate: ['marca'],
        pagination: { pageSize: 100 },
      }),
    ]);

    const scopedRecursos = (recRes.data || []).filter((r) => operatorMatchesResourceBrand(auth.session, r));
    const authorizedResourceSlugs = scopedRecursos.map((r) => String(r.slug || '')).filter(Boolean);

    const scopedEntregas = (entRes.data || []).filter((e: any) => {
      const prog = e?.matricula?.programa;
      const resourceLike = prog?.recurso_conocimiento
        ? { ...prog.recurso_conocimiento, marca: prog.marca || prog.recurso_conocimiento.marca }
        : { marca: prog?.marca || null };
      if (!operatorMatchesResourceBrand(auth.session, resourceLike)) return false;
      if (programaSlug && prog?.slug !== programaSlug) return false;
      if (recursoSlug && prog?.recurso_conocimiento?.slug !== recursoSlug) return false;
      return true;
    });

    const diagnostics = clusterCohortEmtDiagnostics(scopedEntregas);

    let assistant: Record<string, any> | null = null;
    let qdrantAvailable = false;
    if (query && authorizedResourceSlugs.length > 0) {
      const searchRes = await searchAuthorizedQdrantChunks({
        query,
        authorizedResourceSlugs,
        requestedResourceSlug: recursoSlug || null,
        limit: 4,
      });
      if (!searchRes.blocked) {
        qdrantAvailable = searchRes.available;
        assistant = buildPedagogicalAssistantResponse({
          query,
          mode: 'copiloto_aumentacion',
          retrievedChunks: searchRes.hits,
        });
      }
    }

    return opJson({
      ok: true,
      mode: 'copiloto_aumentacion',
      nonResolutive: true,
      autoGradingDisabled: true,
      qdrantAvailable,
      diagnostics,
      assistant,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error generando diagnóstico de cohorte.' }, 500);
  }
};
