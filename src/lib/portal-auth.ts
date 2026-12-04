import { resolveBioCorralSchoolSlug } from './biocorral-brand';
import { nanoid } from 'nanoid';
import { createAdminSession } from './auth';
import { resolveAllyGovernanceAccess } from './kh-aliados-core.mjs';
import { getRedis, REDIS_KEY_PREFIX } from './redis';
import { strapiAction, strapiFetch, strapiCreate, strapiUpdate } from './strapi';
import { sanitizeRedirectPath, verifySsoPayload } from './hmac.mjs';
import { notificarEventoFormacion } from './notificar';
import { parseIwaGranjaIncludedSlugs, resolveIdentityCandidate } from './kh-grant-core.mjs';

const SESSION_TTL = 86_400 * 7; // 7 días
const MAGIC_TTL = 900; // 15 minutos
const SSO_NONCE_TTL = 120; // 2 minutos anti-replay
const COOKIE_NAME = process.env.PORTAL_COOKIE_NAME || 'formacion_session';

export interface PortalSession {
  estudianteDocumentId: string;
  subjectKey?: string | null;
  reservasUserId?: string | null;
  reservasClienteId?: string | null;
  iwagranjaUserId?: string | null;
  email: string;
  nombre: string;
  entitlements: string[];
  source: string;
}

export class IdentityConflictError extends Error {
  code = 'identity_conflict';
  constructor(message: string) {
    super(message);
    this.name = 'IdentityConflictError';
  }
}

export function getPortalSessionToken(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return match?.[1];
}

export function portalSessionCookie(token: string): string {
  const secure = (process.env.APP_URL || '').startsWith('https://') ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL}${secure}`;
}

export function clearPortalSessionCookie(): string {
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export async function upsertEstudiante(input: {
  email: string;
  nombre?: string | null;
  reservasUserId?: string | null;
  reservasClienteId?: string | null;
  iwagranjaUserId?: string | null;
  entitlements?: string[];
}): Promise<Record<string, any>> {
  const email = input.email.trim().toLowerCase();
  const reservasUserId = input.reservasUserId ? String(input.reservasUserId).trim() : null;
  const reservasClienteId = input.reservasClienteId ? String(input.reservasClienteId).trim() : null;
  const iwagranjaUserId = input.iwagranjaUserId ? String(input.iwagranjaUserId).trim() : null;

  const [byResUser, byResCli, byIwgUser, byEmail] = await Promise.all([
    reservasUserId
      ? strapiFetch<Record<string, any>>('estudiantes', { filters: { reservas_user_id: { $eq: reservasUserId } }, pagination: { pageSize: 1 } })
      : Promise.resolve({ data: [] }),
    reservasClienteId
      ? strapiFetch<Record<string, any>>('estudiantes', { filters: { reservas_cliente_id: { $eq: reservasClienteId } }, pagination: { pageSize: 1 } })
      : Promise.resolve({ data: [] }),
    iwagranjaUserId
      ? strapiFetch<Record<string, any>>('estudiantes', { filters: { iwagranja_user_id: { $eq: iwagranjaUserId } }, pagination: { pageSize: 1 } })
      : Promise.resolve({ data: [] }),
    strapiFetch<Record<string, any>>('estudiantes', { filters: { email: { $eqi: email } }, pagination: { pageSize: 1 } }),
  ]);

  const resolved = resolveIdentityCandidate({
    existingByReservasUserId: byResUser.data?.[0] || null,
    existingByReservasClienteId: byResCli.data?.[0] || null,
    existingByIwaGranjaUserId: byIwgUser.data?.[0] || null,
    existingByEmail: byEmail.data?.[0] || null,
    incoming: { email, reservasUserId, reservasClienteId, iwagranjaUserId },
  });

  if (resolved.action === 'conflict') {
    throw new IdentityConflictError(`Conflicto de identidad detectado (${resolved.reason || 'conflict'})`);
  }

  if (resolved.action === 'create' || !resolved.student) {
    const created = await strapiCreate<Record<string, any>>('estudiantes', {
      email,
      nombre: (input.nombre || '').trim() || email.split('@')[0],
      reservas_user_id: reservasUserId || null,
      reservas_cliente_id: reservasClienteId || null,
      iwagranja_user_id: iwagranjaUserId || null,
      entitlements_json: input.entitlements || [],
    });
    return created.data;
  }

  const found = resolved.student;
  const patch: Record<string, unknown> = { ...(resolved.linkFields || {}) };
  if (Array.isArray(input.entitlements) && input.entitlements.length > 0) {
    const merged = Array.from(
      new Set([...(Array.isArray(found.entitlements_json) ? found.entitlements_json : []), ...input.entitlements]),
    );
    patch.entitlements_json = merged;
  }

  if (Object.keys(patch).length > 0) {
    const updated = await strapiUpdate<Record<string, any>>('estudiantes', found.documentId, patch);
    return updated.data;
  }

  return found;
}

export async function createPortalSession(session: PortalSession): Promise<string> {
  const token = nanoid(48);
  const redis = getRedis();
  if (!redis) {
    throw new Error('Redis no disponible para crear sesión de estudiante');
  }
  await redis.set(`${REDIS_KEY_PREFIX}session:${token}`, JSON.stringify(session), 'EX', SESSION_TTL);
  return token;
}

export async function getPortalSession(token: string | undefined): Promise<PortalSession | null> {
  if (!token) return null;
  const redis = getRedis();
  if (!redis) return null;
  try {
    const raw = await redis.get(`${REDIS_KEY_PREFIX}session:${token}`);
    return raw ? (JSON.parse(raw) as PortalSession) : null;
  } catch {
    return null;
  }
}

export async function destroyPortalSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const redis = getRedis();
  if (redis) {
    await redis.del(`${REDIS_KEY_PREFIX}session:${token}`);
  }
}

export async function createMagicLinkToken(input: {
  email: string;
  nombre?: string | null;
  redirectTo?: string;
}): Promise<{ token: string; magicUrl: string }> {
  const redis = getRedis();
  if (!redis) {
    throw new Error('Redis no disponible para generar Magic Link');
  }
  const token = nanoid(48);
  const email = input.email.trim().toLowerCase();
  const redirectTo = sanitizeRedirectPath(input.redirectTo, '/mi-aprendizaje');
  await redis.set(
    `${REDIS_KEY_PREFIX}magic:${token}`,
    JSON.stringify({ email, nombre: input.nombre || null, redirectTo }),
    'EX',
    MAGIC_TTL,
  );
  const appUrl = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');
  const magicUrl = `${appUrl}/auth/magic?token=${encodeURIComponent(token)}`;
  return { token, magicUrl };
}

function sessionFromEstudiante(estudiante: Record<string, any>, source: string): PortalSession {
  return {
    estudianteDocumentId: estudiante.documentId,
    subjectKey: estudiante.subject_key || null,
    reservasUserId: estudiante.reservas_user_id || null,
    reservasClienteId: estudiante.reservas_cliente_id || null,
    iwagranjaUserId: estudiante.iwagranja_user_id || null,
    email: estudiante.email,
    nombre: estudiante.nombre,
    entitlements: Array.isArray(estudiante.entitlements_json) ? estudiante.entitlements_json : [],
    source,
  };
}

export async function consumeMagicLinkToken(token: string): Promise<{
  ok: boolean;
  reason?: string;
  sessionToken?: string;
  redirectTo?: string;
}> {
  const cleanToken = (token || '').trim();
  if (!cleanToken || cleanToken.length < 24) {
    return { ok: false, reason: 'invalid_token' };
  }
  const redis = getRedis();
  if (!redis) {
    return { ok: false, reason: 'redis_unavailable' };
  }

  const key = `${REDIS_KEY_PREFIX}magic:${cleanToken}`;
  let raw: string | null = null;
  if (typeof (redis as any).getdel === 'function') {
    raw = await (redis as any).getdel(key);
  } else {
    raw = await redis.get(key);
    if (raw) await redis.del(key);
  }

  if (!raw) {
    return { ok: false, reason: 'expired_or_used' };
  }

  const data = JSON.parse(raw) as { email: string; nombre?: string | null; redirectTo?: string };
  const estudiante = await upsertEstudiante({ email: data.email, nombre: data.nombre });
  const sessionToken = await createPortalSession(sessionFromEstudiante(estudiante, 'magic_link'));

  return {
    ok: true,
    sessionToken,
    redirectTo: sanitizeRedirectPath(data.redirectTo, '/mi-aprendizaje'),
  };
}

function resolveSsoSecret(source: string): string {
  if (source === 'reservas') return (process.env.FORMACION_RESERVAS_SSO_SECRET || '').trim();
  if (source === 'iwagranja') return (process.env.FORMACION_BIOCORRAL_SSO_SECRET?.trim() || process.env.FORMACION_IWAGRANJA_SSO_SECRET?.trim() || '');
  return '';
}

export async function consumeSsoLogin(input: {
  source: string;
  encodedPayload: string | null;
  signature: string | null;
}): Promise<{
  ok: boolean;
  reason?: string;
  sessionToken?: string;
  opSessionToken?: string;
  redirectTo?: string;
}> {
  // Both source names share the existing nonce and grant keys during the transition.
  const source = input.source === 'biocorral' ? 'iwagranja' : input.source;
  const secret = resolveSsoSecret(source);
  const verified = verifySsoPayload({
    secret,
    encodedPayload: input.encodedPayload,
    signature: input.signature,
  });
  if (!verified.ok || !verified.claims) {
    return { ok: false, reason: verified.reason || 'sso_invalid' };
  }

  const redis = getRedis();
  if (!redis) {
    return { ok: false, reason: 'redis_unavailable' };
  }

  const nonceKey = `${REDIS_KEY_PREFIX}sso:nonce:${source}:${verified.claims.nonce}`;
  const acquired = await redis.set(nonceKey, '1', 'EX', SSO_NONCE_TTL, 'NX');
  if (acquired !== 'OK') {
    return { ok: false, reason: 'sso_replay_detected' };
  }

  const estudiante = await upsertEstudiante({
    email: verified.claims.email,
    nombre: verified.claims.nombre,
    reservasUserId: (verified.claims as any).reservasUserId || null,
    reservasClienteId: verified.claims.reservasClienteId,
    iwagranjaUserId: verified.claims.iwagranjaUserId,
    entitlements: verified.claims.entitlements,
  });

  const resolvedRedirect = sanitizeRedirectPath(verified.claims.redirectTo, '/mi-aprendizaje');

  // Auto-concesión controlada D-03 vía SSO firmado desde la app BioCorral
  if (source === 'iwagranja') {
    const configuredSlugs = process.env.BIOCORRAL_INCLUDED_SLUGS?.trim() || process.env.IWAGRANJA_INCLUDED_SLUGS;
    const autoSlugs = new Set(parseIwaGranjaIncludedSlugs(configuredSlugs).map(resolveBioCorralSchoolSlug));
    const matchTarget = resolvedRedirect.match(/^\/(?:aula|p|recursos)\/([a-z0-9-]+)(?:\/|$)/i);
    const target = resolveBioCorralSchoolSlug(matchTarget?.[1]?.toLowerCase() || '');
    if (target.startsWith('iwg-ruta-') || autoSlugs.has(target)) {
      autoSlugs.add(target);
    }
    for (const targetSlug of autoSlugs) {
      const actRes = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
        eventId: `iwg_sso_${estudiante.documentId}_${targetSlug}`,
        eventType: 'grant.activated',
        origen: 'iwagranja',
        origenActivacion: 'suscripcion_iwagranja',
        reference: `IWG-SSO-${estudiante.subject_key || estudiante.documentId}`,
        recursos: [{ recursoSlug: targetSlug }],
        cliente: {
          email: estudiante.email,
          nombre: estudiante.nombre,
          iwagranjaUserId: estudiante.iwagranja_user_id || verified.claims.iwagranjaUserId || null,
        },
      }).catch(() => null);
      if (actRes?.ok && !actRes.duplicate && actRes.enrollmentStatus === 'active' && actRes.matriculaCodigo) {
        notificarEventoFormacion({
          eventType: 'matricula.activada',
          eventId: `frm_mat_${actRes.matriculaCodigo}`,
          data: {
            matriculaCodigo: actRes.matriculaCodigo,
            grantCodigo: actRes.grantCodigo || null,
            programaSlug: actRes.programaSlug || targetSlug,
            programaTitulo: actRes.programaTitulo || targetSlug,
            origenActivacion: 'suscripcion_iwagranja',
            email: estudiante.email,
            nombre: estudiante.nombre,
          },
        }).catch(() => {});
      }
    }
  }

  const sessionToken = await createPortalSession(sessionFromEstudiante(estudiante, `sso:${input.source}`));

  let opSessionToken: string | undefined;
  const wantsStudioAccess =
    input.source === 'reservas' &&
    verified.claims.rol === 'aliado' &&
    Boolean(verified.claims.aliadoId) &&
    resolvedRedirect.startsWith('/operacion');

  if (wantsStudioAccess) {
    const aliadoId = String(verified.claims.aliadoId || '').trim();
    const marcasRes = await strapiFetch<Record<string, any>>('marcas-origen', {
      status: 'published',
      filters: { reservas_aliado_id: { $eq: aliadoId } },
      pagination: { pageSize: 25 },
    }).catch(() => ({ data: [] }));
    const access = resolveAllyGovernanceAccess({ marcas: marcasRes.data || [], aliadoId });
    if (!access.allowed) {
      return { ok: false, reason: access.code || 'ally_brand_forbidden' };
    }
    opSessionToken = await createAdminSession({
      username: access.username,
      role: access.role,
      editorialRoles: access.editorialRoles,
      marcas: access.marcas,
      programas: access.programas,
      canReviewEvidencias: false,
    });
  }

  return {
    ok: true,
    sessionToken,
    opSessionToken,
    redirectTo: resolvedRedirect,
  };
}
