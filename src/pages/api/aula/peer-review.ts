import type { APIRoute } from 'astro';
import { resolveSubjectKey } from '../../../lib/evidencias-acl.mjs';
import { validatePeerReviewSubmission } from '../../../lib/kh-portfolio-core.mjs';
import { resolveStudentIdentity } from '../../../lib/kh-projects-loader';
import { emitLearningEvent } from '../../../lib/kh-xapi';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiFetch, strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}

export const GET: APIRoute = async ({ request, url }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  const programaSlug = (url.searchParams.get('programaSlug') || '').trim();
  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.estudianteDocumentId || !identity.subjectKey) {
      return json({ ok: true, entregasPares: [] });
    }

    const matRes = await strapiFetch<Record<string, any>>('matriculas', {
      filters: { estudiante: { documentId: { $eq: identity.estudianteDocumentId } } },
      populate: ['programa'],
      pagination: { pageSize: 50 },
    });
    const activeMats = (matRes.data || []).filter((m) => m.estado === 'activa' || m.estado === 'completada');
    const progIds = new Set(
      activeMats
        .filter((m) => !programaSlug || m.programa?.slug === programaSlug)
        .map((m) => m.programa?.documentId)
        .filter(Boolean),
    );
    if (progIds.size === 0) {
      return json({ ok: true, entregasPares: [] });
    }

    const entRes = await strapiFetch<Record<string, any>>('entregas-practicas', {
      populate: ['matricula.estudiante', 'matricula.programa', 'leccion'],
      sort: ['createdAt:desc'],
      pagination: { pageSize: 100 },
    });

    const peers = (entRes.data || [])
      .filter((ent) => {
        const pId = ent.matricula?.programa?.documentId;
        if (!pId || !progIds.has(pId)) return false;
        const ownerKey = ent.matricula?.estudiante ? resolveSubjectKey(ent.matricula.estudiante) : '';
        if (ownerKey === identity.subjectKey) return false;
        return ent.privacidad === 'compartible_anonimizada' || ent.privacidad === 'publicable_autorizada';
      })
      .map((ent) => ({
        documentId: ent.documentId,
        programaTitulo: ent.matricula?.programa?.titulo || null,
        programaSlug: ent.matricula?.programa?.slug || null,
        leccionTitulo: ent.leccion?.titulo || null,
        privacidad: ent.privacidad,
        autorVisible:
          ent.privacidad === 'compartible_anonimizada'
            ? 'Compañero anónimo de cohorte'
            : String(ent.autor_alias_publico || ent.matricula?.estudiante?.nombre || 'Participante').split(/\s+/)[0],
        evidenciaTexto: ent.evidencia_texto || null,
        errorObservadoEmt: ent.error_observado_emt || null,
        reflexionMetacognitiva: ent.reflexion_metacognitiva || null,
        revisionesParesCount: Array.isArray(ent.revisiones_pares_json) ? ent.revisiones_pares_json.length : 0,
      }));

    return json({ ok: true, entregasPares: peers });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error cargando entregas de pares' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const entregaDocumentId = String(body.entregaDocumentId || '').trim();
  const rubricScores = body.rubricaScores && typeof body.rubricaScores === 'object' ? body.rubricaScores : {};
  const comentario = String(body.comentario || '').trim();

  if (!entregaDocumentId) {
    return json({ ok: false, error: 'entregaDocumentId es requerido.' }, 400);
  }

  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.estudianteDocumentId || !identity.subjectKey) {
      return json({ ok: false, error: 'No se pudo resolver la identidad del revisor.' }, 403);
    }

    const [entRes, matRes] = await Promise.all([
      strapiFetchOne<Record<string, any>>('entregas-practicas', entregaDocumentId, {
        populate: ['matricula.estudiante', 'matricula.programa.marca', 'leccion'],
      }).catch(() => null),
      strapiFetch<Record<string, any>>('matriculas', {
        filters: { estudiante: { documentId: { $eq: identity.estudianteDocumentId } } },
        populate: ['programa'],
        pagination: { pageSize: 50 },
      }),
    ]);

    const result = validatePeerReviewSubmission({
      entrega: entRes?.data || null,
      reviewerSubjectKey: identity.subjectKey,
      reviewerNombre: session.nombre,
      reviewerMatriculas: matRes.data || [],
      rubricScores,
      comentario,
    });

    if (!result.ok) {
      return json({ ok: false, code: result.code, error: result.error }, result.status);
    }

    await strapiUpdate('entregas-practicas', entregaDocumentId, {
      revisiones_pares_json: result.revisionesPares,
    });

    await emitLearningEvent({
      actorSubjectKey: identity.subjectKey,
      verb: 'peer_reviewed',
      objectType: 'entrega-practica',
      objectId: entregaDocumentId,
      objectSlug: entRes?.data?.matricula?.programa?.slug || null,
      marcaSlug: entRes?.data?.matricula?.programa?.marca?.slug || null,
      channel: 'aula_web',
      result: {
        promedio: result.review.promedio,
        aprobadaSugerida: result.review.aprobadaSugerida,
        scores: result.review.scores,
      },
      estudianteDocumentId: identity.estudianteDocumentId,
    });

    return json({
      ok: true,
      entregaDocumentId,
      review: result.review,
      totalPeerReviews: result.revisionesPares.length,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error registrando evaluación entre pares' }, 500);
  }
};
