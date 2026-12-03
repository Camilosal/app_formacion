import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { sendEnrollmentWelcomeEmail } from '../../../../lib/correo';
import { createMagicLinkToken } from '../../../../lib/portal-auth';
import { notificarEventoFormacion } from '../../../../lib/notificar';
import { strapiAction } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return json({ ok: false, error: 'Unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const nombre = typeof body?.nombre === 'string' && body.nombre.trim() ? body.nombre.trim() : 'Estudiante';
  const programaSlug = typeof body?.programaSlug === 'string' ? body.programaSlug.trim() : '';
  const edicionCodigo = typeof body?.edicionCodigo === 'string' ? body.edicionCodigo.trim() : '';
  const enviarCorreo = body?.enviarCorreo !== false;

  if (!email || !programaSlug) {
    return json({ ok: false, error: 'email y programaSlug son requeridos' }, 400);
  }

  try {
    const result = await strapiAction<Record<string, any>>('matriculas/activar-desde-evento', 'POST', {
      eventId: `manual_${Date.now()}_${email}_${programaSlug}`,
      eventType: 'enrollment.paid',
      origen: 'admin',
      origenActivacion: 'beca_admin',
      reference: `BEC-${Date.now()}`,
      programaSlug,
      ...(edicionCodigo ? { edicionCodigo } : {}),
      cliente: { email, nombre },
    });

    if (result.ok && !result.duplicate && result.enrollmentStatus === 'active' && result.matriculaCodigo) {
      notificarEventoFormacion({
        eventType: 'matricula.activada',
        eventId: `frm_manual_${result.matriculaCodigo}`,
        data: {
          matriculaCodigo: result.matriculaCodigo,
          programaSlug,
          programaTitulo: result.programaTitulo || programaSlug,
          edicionCodigo: edicionCodigo || null,
          origenActivacion: 'beca_admin',
          email,
          nombre,
        },
      }).catch(() => {});
    }

    if (enviarCorreo && result.ok && result.enrollmentStatus === 'active' && result.matriculaCodigo) {
      const { magicUrl } = await createMagicLinkToken({ email, nombre, redirectTo: '/mi-aprendizaje' });
      await sendEnrollmentWelcomeEmail({
        to: email,
        nombre,
        programaTitulo: result.programaTitulo || programaSlug,
        matriculaCodigo: result.matriculaCodigo,
        magicUrl,
        qrToken: result.qrToken || null,
      }).catch(() => {});
    }

    return json(result);
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error creando matrícula manual' }, 500);
  }
};
