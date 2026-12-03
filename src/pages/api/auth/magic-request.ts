import type { APIRoute } from 'astro';
import { createMagicLinkToken } from '../../../lib/portal-auth';
import { sendMagicLinkEmail } from '../../../lib/correo';
import { getRedis } from '../../../lib/redis';
import { sanitizeRedirectPath } from '../../../lib/hmac.mjs';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  try {
    const body = await request.json();
    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
    const redirectTo = sanitizeRedirectPath(body?.redirectTo, '/mi-aprendizaje');

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return json({ ok: false, error: 'Ingresa un correo electrónico válido.' }, 400);
    }

    const redis = getRedis();
    if (redis) {
      const rateKey = `frm:magic_rate:${email}`;
      const count = await redis.incr(rateKey);
      if (count === 1) await redis.expire(rateKey, 300);
      if (count > 5) {
        return json({
          ok: true,
          message: 'Si el correo es válido, recibirás tu enlace de acceso en los próximos minutos.',
        });
      }
    }

    const { magicUrl } = await createMagicLinkToken({ email, redirectTo });
    await sendMagicLinkEmail({ to: email, magicUrl }).catch((err) => {
      console.error('[magic-request] Error enviando email:', err?.message || err);
    });

    return json({
      ok: true,
      message: 'Te enviamos un enlace directo sin contraseña a tu correo. Revisa tu bandeja de entrada.',
    });
  } catch {
    return json({ ok: false, error: 'No se pudo procesar la solicitud.' }, 500);
  }
};
