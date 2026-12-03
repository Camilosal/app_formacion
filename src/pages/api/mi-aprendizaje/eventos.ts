import type { APIRoute } from 'astro';
import { resolveStudentIdentity } from '../../../lib/kh-projects-loader';
import { toXapiStatementPreview } from '../../../lib/kh-xapi-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiFetch } from '../../../lib/strapi';

export const GET: APIRoute = async ({ request, url }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' },
    });

  const session = await getPortalSession(getPortalSessionToken(request.headers.get('cookie')));
  if (!session) {
    return json({ ok: false, error: 'Autenticación requerida', code: 'auth_required' }, 401);
  }

  const verbFilter = (url.searchParams.get('verb') || '').trim();
  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.subjectKey) {
      return json({ ok: true, subjectKey: null, statements: [] });
    }

    const res = await strapiFetch<Record<string, any>>('eventos-aprendizaje', {
      filters: {
        actor_subject_key: { $eq: identity.subjectKey },
        ...(verbFilter ? { verb: { $eq: verbFilter } } : {}),
      },
      sort: ['occurred_at:desc'],
      pagination: { pageSize: 100 },
    });

    const baseUrl = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
    const statements = (res.data || []).map((ev) => toXapiStatementPreview(ev, baseUrl)).filter(Boolean);

    return json({
      ok: true,
      subjectKey: identity.subjectKey,
      total: statements.length,
      statements,
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando trazas xAPI' }, 500);
  }
};
