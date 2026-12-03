import type { APIRoute } from 'astro';
import { upsertEstudiante } from '../../../lib/portal-auth';
import { buildReservasPortalUrls, ensureClienteEnReservas } from '../../../lib/reservas-sync';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const POST: APIRoute = async ({ request }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return json({ ok: false, error: 'JSON inválido' }, 400);
  }

  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  const nombre = typeof body?.nombre === 'string' ? body.nombre.trim() : '';
  const rawVolver = typeof body?.volver === 'string' ? body.volver.trim() : '';
  const safeFormacionVolver = rawVolver.startsWith('/') && !rawVolver.startsWith('//') ? rawVolver : '';
  const reservasVolver = safeFormacionVolver
    ? `/api/portal/sso-formacion?redirect=${encodeURIComponent(safeFormacionVolver)}`
    : '/mi-cuenta/aprendizaje';

  if (!EMAIL_RE.test(email)) {
    return json({ ok: false, error: 'Ingresa un correo electrónico válido.' }, 400);
  }

  const resolvedNombre = nombre.length >= 2 ? nombre : email.split('@')[0];

  const clienteRes = await ensureClienteEnReservas({
    email,
    nombre: resolvedNombre,
    origen: 'directo',
  });

  await upsertEstudiante({
    email,
    nombre: resolvedNombre,
    reservasClienteId: clienteRes.clienteId,
  }).catch(() => {});

  const urls = buildReservasPortalUrls({
    email,
    nombre: resolvedNombre,
    volver: reservasVolver,
  });

  return json({
    ok: true,
    hasPortalAccount: clienteRes.hasPortalAccount,
    clienteCreated: clienteRes.createdCliente,
    targetUrl: clienteRes.hasPortalAccount ? urls.loginUrl : urls.registroUrl,
    loginUrl: urls.loginUrl,
    registroUrl: urls.registroUrl,
  });
};
