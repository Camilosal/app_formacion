import { getAdminSession, getAdminSessionToken, type OperatorSession } from './auth';
import {
  hasOperatorCapability,
  normalizeEditorialRoles,
  operatorMatchesResourceBrand,
} from './kh-governance-core.mjs';

export function opJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export async function requireOperator(request: Request): Promise<
  | { ok: true; session: OperatorSession }
  | { ok: false; response: Response }
> {
  const token = getAdminSessionToken(request.headers.get('cookie'));
  const session = await getAdminSession(token);
  if (!session) {
    return { ok: false, response: opJson({ ok: false, error: 'Unauthorized' }, 401) };
  }
  return { ok: true, session };
}

export function assertOperatorBrandScope(
  session: OperatorSession,
  recursoOrBrand: Record<string, any> | null,
): Response | null {
  if (operatorMatchesResourceBrand(session, recursoOrBrand)) {
    return null;
  }
  return opJson(
    { ok: false, error: 'Tu rol de operador no tiene alcance sobre la marca de este recurso.', code: 'operator_brand_forbidden' },
    403,
  );
}

export function assertOperatorCapability(
  session: OperatorSession,
  recursoOrBrand: Record<string, any> | null,
  capability: string,
): Response | null {
  const brandErr = assertOperatorBrandScope(session, recursoOrBrand);
  if (brandErr) return brandErr;
  if (hasOperatorCapability(session, capability, recursoOrBrand)) {
    return null;
  }
  const edRoles = normalizeEditorialRoles(session).join(', ');
  return opJson(
    {
      ok: false,
      code: 'editorial_role_forbidden',
      error: `Tu rol editorial (${edRoles || session.role}) no tiene permiso (${capability}) sobre este recurso.`,
    },
    403,
  );
}
