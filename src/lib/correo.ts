import nodemailer from 'nodemailer';

const SMTP_HOST = (process.env.SMTP_HOST || '').trim();
const SMTP_PORT = Number(process.env.SMTP_PORT || '587');
const SMTP_USER = (process.env.SMTP_USER || '').trim();
const SMTP_PASS = (process.env.SMTP_PASS || '').trim();
const SMTP_FROM = (process.env.SMTP_FROM || 'Formación Hub Iwagé <info@espaciosplus.com>').trim();

function createTransport() {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null;
  const ignoreTls = String(process.env.SMTP_IGNORE_TLS || '').toLowerCase() === 'true';
  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: SMTP_PORT,
    secure: SMTP_PORT === 465,
    ignoreTLS: ignoreTls,
    connectionTimeout: 4000,
    greetingTimeout: 4000,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
}

export async function verifySmtpConnection(): Promise<{
  status: 'ok' | 'degraded' | 'disabled_by_config';
  host?: string;
  port?: number;
  error?: string;
}> {
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return { status: 'disabled_by_config', error: 'smtp_env_missing' };
  }
  const transport = createTransport();
  if (!transport) {
    return { status: 'disabled_by_config', error: 'smtp_transport_unavailable' };
  }
  try {
    await transport.verify();
    return { status: 'ok', host: SMTP_HOST, port: SMTP_PORT };
  } catch (err: any) {
    return {
      status: 'degraded',
      host: SMTP_HOST,
      port: SMTP_PORT,
      error: err?.message || 'smtp_verify_failed',
    };
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function sendMagicLinkEmail(opts: {
  to: string;
  nombre?: string;
  magicUrl: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const transport = createTransport();
  if (!transport) {
    console.info(`[correo] SMTP no configurado; magic link omitido para ${opts.to}`);
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  const saludo = opts.nombre ? `Hola ${escapeHtml(opts.nombre)},` : 'Hola,';
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
      <h2 style="margin:0 0 12px;color:#14532d;">Tu acceso al Portal de Formación del Hub</h2>
      <p style="line-height:1.6;">${saludo}</p>
      <p style="line-height:1.6;">Usa el siguiente botón para entrar sin contraseña a <strong>Mi Aprendizaje</strong>. El enlace caduca en 15 minutos y es de un solo uso.</p>
      <p style="margin:24px 0;">
        <a href="${escapeHtml(opts.magicUrl)}" style="display:inline-block;background:#14532d;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">Entrar a Mi Aprendizaje</a>
      </p>
      <p style="font-size:12px;color:#475569;">Si no solicitaste este acceso, puedes ignorar este correo.</p>
    </div>
  `;

  await transport.sendMail({
    from: SMTP_FROM,
    to: opts.to,
    subject: 'Tu acceso a Formación Hub Iwagé (sin contraseña)',
    html,
  });

  return { sent: true };
}

export async function sendEnrollmentWelcomeEmail(opts: {
  to: string;
  nombre: string;
  programaTitulo: string;
  matriculaCodigo: string;
  magicUrl: string;
  qrToken?: string | null;
}): Promise<{ sent: boolean; reason?: string }> {
  const transport = createTransport();
  if (!transport) {
    console.info(`[correo] SMTP no configurado; bienvenida omitida para ${opts.to} (${opts.matriculaCodigo})`);
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  const qrBlock = opts.qrToken
    ? `<p style="margin:12px 0;padding:12px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;font-size:13px;">
         <strong>Código de asistencia presencial:</strong> <code>${escapeHtml(opts.qrToken)}</code>
       </p>`
    : '';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
      <h2 style="margin:0 0 12px;color:#14532d;">¡Matrícula activada!</h2>
      <p style="line-height:1.6;">Hola ${escapeHtml(opts.nombre)}, tu inscripción a <strong>${escapeHtml(opts.programaTitulo)}</strong> quedó confirmada.</p>
      <p style="font-size:14px;color:#334155;">Código de matrícula: <strong>${escapeHtml(opts.matriculaCodigo)}</strong></p>
      ${qrBlock}
      <p style="margin:24px 0;">
        <a href="${escapeHtml(opts.magicUrl)}" style="display:inline-block;background:#14532d;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">Ir a Mi Aprendizaje</a>
      </p>
      <p style="font-size:12px;color:#475569;">Este enlace directo inicia tu sesión automáticamente (válido por 15 minutos; luego puedes pedir otro en formacion.iwage.co/auth/login).</p>
    </div>
  `;

  await transport.sendMail({
    from: SMTP_FROM,
    to: opts.to,
    subject: `Matrícula confirmada: ${opts.programaTitulo}`,
    html,
  });

  return { sent: true };
}

export async function sendFormacionTransactionalEmail(opts: {
  to: string;
  subject: string;
  heading: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
}): Promise<{ sent: boolean; reason?: string }> {
  const transport = createTransport();
  if (!transport) {
    return { sent: false, reason: 'smtp_unconfigured' };
  }

  const bodyHtml = (opts.paragraphs || [])
    .map((p) => `<p style="line-height:1.6;margin:0 0 12px;">${escapeHtml(p)}</p>`)
    .join('');

  const ctaBlock =
    opts.ctaLabel && opts.ctaUrl
      ? `<p style="margin:24px 0;">
           <a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#14532d;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:8px;font-weight:600;">${escapeHtml(opts.ctaLabel)}</a>
         </p>`
      : '';

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#0f172a;">
      <h2 style="margin:0 0 12px;color:#14532d;">${escapeHtml(opts.heading)}</h2>
      ${bodyHtml}
      ${ctaBlock}
      <p style="font-size:12px;color:#475569;margin-top:20px;">Notificación automática de Formación Hub Iwagé.</p>
    </div>
  `;

  await transport.sendMail({
    from: SMTP_FROM,
    to: opts.to,
    subject: opts.subject,
    html,
  });

  return { sent: true };
}
