import { nanoid } from 'nanoid';
import bcrypt from 'bcryptjs';
import { getRedis, REDIS_KEY_PREFIX } from './redis';
import { deriveBaseRoleFromEditorialRoles, normalizeEditorialRoles } from './kh-governance-core.mjs';
import { getPortalSession, getPortalSessionToken } from './portal-auth';
import { strapiFetch } from './strapi';

const SESSION_TTL = 86_400; // 24 hours
const COOKIE_NAME = process.env.ADMIN_COOKIE_NAME || 'formacion_op_session';

const ADMIN_USER = process.env.ADMIN_USER || 'admin';
const ADMIN_PASS_HASH = process.env.ADMIN_PASS_HASH || '';

export interface OperatorSession {
  username: string;
  role: 'superadmin' | 'revisor' | 'operador';
  editorialRoles: string[];
  marcas: string[];
  programas: string[];
  canReviewEvidencias: boolean;
  subjectKey?: string | null;
  prestadorOperativoId?: string | null;
  source?: 'operator_login' | 'portal_specialist';
}

interface ConfiguredOperator extends OperatorSession {
  passwordHash?: string;
  passwordPlain?: string;
}

function parseListEnv(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || '').trim().toLowerCase()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean);
  }
  return [];
}

function parseOperatorRole(raw: unknown): OperatorSession['role'] {
  const val = String(raw || '').trim().toLowerCase();
  if (val === 'revisor' || val === 'operador' || val === 'superadmin') return val;
  return 'superadmin';
}

function cleanOptionalString(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

function getConfiguredOperators(): ConfiguredOperator[] {
  const list: ConfiguredOperator[] = [];
  const rawEnv = (process.env.OPERADORES_JSON_B64 || process.env.OPERADORES_JSON || '').trim();
  if (rawEnv) {
    try {
      const rawJson = rawEnv.startsWith('[') ? rawEnv : Buffer.from(rawEnv, 'base64').toString('utf8');
      const parsed = JSON.parse(rawJson);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          const username = typeof item?.username === 'string' ? item.username.trim() : '';
          if (!username) continue;
          const baseRoleRaw = parseOperatorRole(item.role);
          const editorialRoles = normalizeEditorialRoles({
            role: item.role ? baseRoleRaw : '',
            editorialRole: item.editorialRole || item.editorial_role || '',
            editorialRoles: item.editorialRoles || item.editorial_roles || [],
          });
          const effectiveRole = item.role
            ? baseRoleRaw
            : deriveBaseRoleFromEditorialRoles(editorialRoles, baseRoleRaw);
          list.push({
            username,
            role: effectiveRole,
            editorialRoles,
            marcas: parseListEnv(item.marcas),
            programas: parseListEnv(item.programas),
            canReviewEvidencias: Boolean(item.canReviewEvidencias),
            subjectKey: cleanOptionalString(item.subjectKey || item.subject_key),
            prestadorOperativoId: cleanOptionalString(item.prestadorOperativoId || item.prestador_operativo_id),
            passwordHash: typeof item.passwordHash === 'string' ? item.passwordHash : '',
            passwordPlain: typeof item.password === 'string' ? item.password : '',
          });
        }
      }
    } catch {
      // fallback a operador principal
    }
  }

  if (!list.some((op) => op.username === ADMIN_USER)) {
    const fallbackRole = parseOperatorRole(process.env.ADMIN_ROLE || 'superadmin');
    const fallbackEditorialRoles = normalizeEditorialRoles({
      role: fallbackRole,
      editorialRole: process.env.ADMIN_EDITORIAL_ROLE || '',
    });
    const canReviewEnv = String(process.env.ADMIN_CAN_REVIEW_EVIDENCIAS || '').trim().toLowerCase();
    list.push({
      username: ADMIN_USER,
      role: fallbackRole,
      editorialRoles: fallbackEditorialRoles,
      marcas: parseListEnv(process.env.ADMIN_MARCAS || ''),
      programas: parseListEnv(process.env.ADMIN_PROGRAMAS || ''),
      canReviewEvidencias: canReviewEnv ? canReviewEnv === 'true' : fallbackRole === 'superadmin',
      passwordHash: ADMIN_PASS_HASH,
      passwordPlain: ADMIN_PASS_HASH ? '' : process.env.ADMIN_PASS || 'admin',
    });
  }

  return list;
}

export async function verifyOperatorCredentials(user: string, pass: string): Promise<OperatorSession | null> {
  const op = getConfiguredOperators().find((item) => item.username === user);
  if (!op) return null;

  let valid = false;
  if (op.passwordHash) {
    valid = await bcrypt.compare(pass, op.passwordHash);
  } else if (op.passwordPlain) {
    valid = pass === op.passwordPlain;
  }
  if (!valid) return null;

  return {
    username: op.username,
    role: op.role,
    editorialRoles: op.editorialRoles,
    marcas: op.marcas,
    programas: op.programas,
    canReviewEvidencias: op.canReviewEvidencias,
    ...(op.subjectKey ? { subjectKey: op.subjectKey } : {}),
    ...(op.prestadorOperativoId ? { prestadorOperativoId: op.prestadorOperativoId } : {}),
    source: 'operator_login',
  };
}

export async function verifyAdminCredentials(user: string, pass: string): Promise<boolean> {
  return (await verifyOperatorCredentials(user, pass)) !== null;
}

export async function createAdminSession(operator?: OperatorSession): Promise<string> {
  const token = nanoid(48);
  const redis = getRedis();
  const payload: OperatorSession = operator || {
    username: ADMIN_USER,
    role: 'superadmin',
    editorialRoles: ['superadmin'],
    marcas: [],
    programas: [],
    canReviewEvidencias: true,
    source: 'operator_login',
  };
  if (redis) {
    await redis.set(`${REDIS_KEY_PREFIX}admin_session:${token}`, JSON.stringify(payload), 'EX', SESSION_TTL);
  }
  return token;
}

export async function getAdminSession(token: string | undefined): Promise<OperatorSession | null> {
  if (!token) return null;
  const redis = getRedis();
  if (!redis) return null;
  const val = await redis.get(`${REDIS_KEY_PREFIX}admin_session:${token}`);
  if (val === null) return null;
  if (val === '1') {
    return {
      username: ADMIN_USER,
      role: 'operador',
      editorialRoles: normalizeEditorialRoles({ role: 'operador' }),
      marcas: [],
      programas: [],
      canReviewEvidencias: false,
      source: 'operator_login',
    };
  }
  try {
    const parsed = JSON.parse(val);
    const baseRole = parseOperatorRole(parsed?.role);
    const subjectKey = cleanOptionalString(parsed?.subjectKey);
    const prestadorOperativoId = cleanOptionalString(parsed?.prestadorOperativoId);
    return {
      username: String(parsed?.username || ADMIN_USER),
      role: baseRole,
      editorialRoles: normalizeEditorialRoles({
        role: baseRole,
        editorialRole: parsed?.editorialRole,
        editorialRoles: parsed?.editorialRoles,
      }),
      marcas: parseListEnv(parsed?.marcas),
      programas: parseListEnv(parsed?.programas),
      canReviewEvidencias: Boolean(parsed?.canReviewEvidencias),
      ...(subjectKey ? { subjectKey } : {}),
      ...(prestadorOperativoId ? { prestadorOperativoId } : {}),
      source: parsed?.source === 'portal_specialist' ? 'portal_specialist' : 'operator_login',
    };
  } catch {
    return null;
  }
}

function isHabilitacionCurrentlyActive(hab: Record<string, any>, nowMs: number): boolean {
  if (!hab || hab.estado !== 'activa') return false;
  if (hab.vigencia_desde) {
    const dMs = Date.parse(String(hab.vigencia_desde));
    if (Number.isFinite(dMs) && dMs > nowMs) return false;
  }
  if (hab.vigencia_hasta) {
    const hMs = Date.parse(String(hab.vigencia_hasta));
    if (Number.isFinite(hMs) && hMs <= nowMs) return false;
  }
  return true;
}

/**
 * Resuelve la sesión efectiva del Studio con doble vía:
 * 1) Sesión operativa explícita (login en /operacion/login).
 * 2) Automáticamente, si el usuario ya inició sesión en el portal y su subjectKey
 *    cuenta con al menos una habilitación de especialista activa y vigente.
 */
export async function resolveStudioSession(
  cookieHeader: string | null,
  options: { allowPortalSpecialist?: boolean } = {},
): Promise<OperatorSession | null> {
  const opSession = await getAdminSession(getAdminSessionToken(cookieHeader));
  if (opSession) {
    return { ...opSession, source: opSession.source || 'operator_login' };
  }

  if (options.allowPortalSpecialist === false) {
    return null;
  }

  const portalSession = await getPortalSession(getPortalSessionToken(cookieHeader));
  const subjectKey = cleanOptionalString(portalSession?.subjectKey);
  if (!subjectKey || subjectKey.includes('@')) {
    return null;
  }

  try {
    const habRes = await strapiFetch<Record<string, any>>('habilitaciones-especialistas', {
      filters: {
        especialista_subject_key: { $eq: subjectKey },
        estado: { $eq: 'activa' },
      },
      populate: ['marca', 'recurso', 'recurso.marca'],
      sort: ['updatedAt:desc'],
      pagination: { pageSize: 20 },
    });
    const nowMs = Date.now();
    const activeHabs = (habRes.data || []).filter((h) => isHabilitacionCurrentlyActive(h, nowMs));
    if (activeHabs.length === 0) {
      return null;
    }

    const marcas = Array.from(
      new Set(
        activeHabs
          .map((h) => String(h?.marca?.slug || h?.recurso?.marca?.slug || '').trim().toLowerCase())
          .filter(Boolean),
      ),
    );
    const primary = activeHabs[0];
    return {
      username: cleanOptionalString(portalSession?.nombre) || subjectKey,
      role: 'operador',
      editorialRoles: ['especialista_acompanamiento'],
      marcas,
      programas: [],
      canReviewEvidencias: false,
      subjectKey,
      prestadorOperativoId: cleanOptionalString(primary?.prestador_operativo_id),
      source: 'portal_specialist',
    };
  } catch {
    return null;
  }
}

export async function validateAdminSession(token: string | undefined): Promise<boolean> {
  return (await getAdminSession(token)) !== null;
}

export async function destroyAdminSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const redis = getRedis();
  if (redis) {
    await redis.del(`${REDIS_KEY_PREFIX}admin_session:${token}`);
  }
}

export function getAdminSessionToken(cookieHeader: string | null): string | undefined {
  if (!cookieHeader) return undefined;
  const match = cookieHeader.match(new RegExp(`${COOKIE_NAME}=([^;]+)`));
  return match?.[1];
}

export function adminSessionCookie(token: string): string {
  const secure = (process.env.APP_URL || '').startsWith('https://') ? '; Secure' : '';
  return `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL}${secure}`;
}

export function clearAdminCookie(): string {
  return `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}
