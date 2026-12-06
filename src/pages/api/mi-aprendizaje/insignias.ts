import type { APIRoute } from 'astro';
import { syncStudentBadges } from '../../../lib/badges-sync';
import { resolveStudentIdentity } from '../../../lib/kh-projects-loader';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiFetchOne, strapiUpdate } from '../../../lib/strapi';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
    },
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

  const action = String(body?.action || 'toggle_visibility').trim();

  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.subjectKey || !identity.estudianteDocumentId) {
      return json({ ok: false, error: 'No se encontró identidad verificada.' }, 404);
    }

    if (action === 'sync') {
      const synced = await syncStudentBadges({
        subjectKey: identity.subjectKey,
        estudianteDocumentId: identity.estudianteDocumentId,
        titularNombre: identity.estudiante?.nombre || session.nombre,
      });
      return json({
        ok: true,
        insignias: synced.insignias,
        newlyIssuedCount: synced.newlyIssued.length,
      });
    }

    if (action === 'toggle_visibility') {
      const insigniaDocumentId = String(body?.insigniaDocumentId || '').trim();
      if (!insigniaDocumentId || typeof body?.esPublica !== 'boolean') {
        return json({ ok: false, error: 'insigniaDocumentId y esPublica booleano son requeridos.' }, 400);
      }

      const existingRes = await strapiFetchOne<Record<string, any>>(
        'insignias-emitidas',
        insigniaDocumentId,
      ).catch(() => null);
      const insignia = existingRes?.data || null;
      if (!insignia) {
        return json({ ok: false, error: 'Insignia no encontrada.' }, 404);
      }
      if (String(insignia.subject_key || '') !== identity.subjectKey) {
        return json({ ok: false, error: 'No tienes permisos para modificar esta insignia.' }, 403);
      }

      const esPublica = Boolean(body.esPublica);
      await strapiUpdate('insignias-emitidas', insigniaDocumentId, {
        es_publica: esPublica,
      });

      return json({
        ok: true,
        insigniaDocumentId,
        codigoVerificacion: insignia.codigo_verificacion,
        esPublica,
      });
    }

    return json({ ok: false, error: `Acción no soportada: ${action}` }, 400);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error operando insignias verificables' }, 500);
  }
};
