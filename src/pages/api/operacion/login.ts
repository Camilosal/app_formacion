import type { APIRoute } from 'astro';
import {
  adminSessionCookie,
  createAdminSession,
  verifyOperatorCredentials,
} from '../../../lib/auth';

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
    });

  try {
    const body = await request.json();
    const user = typeof body?.user === 'string' ? body.user.trim() : '';
    const pass = typeof body?.pass === 'string' ? body.pass : '';
    if (!user || !pass) {
      return json({ ok: false, error: 'Usuario y contraseña requeridos.' }, 400);
    }

    const operator = await verifyOperatorCredentials(user, pass);
    if (!operator) {
      return json({ ok: false, error: 'Credenciales inválidas.' }, 401);
    }

    const token = await createAdminSession(operator);
    return json({ ok: true, role: operator.role }, 200, { 'Set-Cookie': adminSessionCookie(token) });
  } catch {
    return json({ ok: false, error: 'Error validando sesión operativa.' }, 500);
  }
};
