import type { APIRoute } from 'astro';
import { normalizeDirectoryOptInInput } from '../../../lib/comunidad-tabs-core.mjs';
import { resolveStudentIdentity } from '../../../lib/kh-projects-loader';
import { getPortalSession, getPortalSessionToken } from '../../../lib/portal-auth';
import { strapiUpdate } from '../../../lib/strapi';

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
    return json({ ok: false, error: 'Inicia sesión para actualizar tu perfil territorial.' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  try {
    const identity = await resolveStudentIdentity({
      subjectKey: session.subjectKey,
      estudianteDocumentId: session.estudianteDocumentId,
      email: session.email,
    });
    if (!identity.estudiante || !identity.estudianteDocumentId) {
      return json({ ok: false, error: 'No se encontró identidad verificada del estudiante.' }, 404);
    }

    const normalized = normalizeDirectoryOptInInput(body, identity.estudiante.nombre || session.nombre);
    if (!normalized.ok) {
      return json({ ok: false, error: normalized.error }, 400);
    }

    const prevMeta =
      identity.estudiante.metadata && typeof identity.estudiante.metadata === 'object'
        ? identity.estudiante.metadata
        : {};

    await strapiUpdate('estudiantes', identity.estudianteDocumentId, {
      metadata: {
        ...prevMeta,
        directorio_territorial: normalized.profile,
      },
    });

    return json({
      ok: true,
      optIn: normalized.profile.optIn,
      mensaje: normalized.profile.optIn
        ? 'Tu ficha territorial quedó visible en la comunidad.'
        : 'Se revocó tu visibilidad en el directorio territorial.',
    });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error guardando perfil en directorio territorial' }, 500);
  }
};
