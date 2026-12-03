import type { APIRoute } from 'astro';
import { validatePortfolioConsentUpdate } from '../../../../lib/kh-portfolio-core.mjs';
import { resolveStudentIdentity } from '../../../../lib/kh-projects-loader';
import { emitLearningEvent } from '../../../../lib/kh-xapi';
import { getPortalSession, getPortalSessionToken } from '../../../../lib/portal-auth';
import { strapiFetchOne, strapiUpdate } from '../../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
  });
}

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
  const privacidad = String(body.privacidad || '').trim();
  const autorAliasPublico = typeof body.autorAliasPublico === 'string' ? body.autorAliasPublico : null;

  if (!entregaDocumentId || !privacidad) {
    return json({ ok: false, error: 'entregaDocumentId y privacidad son requeridos.' }, 400);
  }

  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.subjectKey) {
      return json({ ok: false, error: 'No se pudo verificar la identidad del estudiante.' }, 403);
    }

    const entRes = await strapiFetchOne<Record<string, any>>('entregas-practicas', entregaDocumentId, {
      populate: ['matricula.estudiante', 'matricula.programa', 'proyecto'],
    }).catch(() => null);
    const entrega = entRes?.data || null;

    const decision = validatePortfolioConsentUpdate({
      entrega,
      subjectKey: identity.subjectKey,
      privacidad,
      autorAliasPublico,
    });

    if (!decision.ok) {
      return json({ ok: false, error: decision.error }, decision.status);
    }

    await strapiUpdate('entregas-practicas', entregaDocumentId, decision.patch);

    await emitLearningEvent({
      actorSubjectKey: identity.subjectKey,
      verb: 'accessed',
      objectType: 'entrega-practica',
      objectId: entregaDocumentId,
      channel: 'portal_web',
      result: {
        consentAction: decision.action,
        privacidad,
      },
      estudianteDocumentId: identity.estudianteDocumentId,
    });

    return json({
      ok: true,
      entregaDocumentId,
      action: decision.action,
      ...decision.patch,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error actualizando consentimiento de evidencia' }, 500);
  }
};
