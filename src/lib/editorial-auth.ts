import type { OperatorSession } from './auth';
import { normalizeEditorialRoles } from './kh-governance-core.mjs';
import { hasArticleCapability } from './kh13-editorial-core.mjs';
import { opJson } from './operacion-recursos-auth';

export { opJson, requireOperator } from './operacion-recursos-auth';

export function assertArticleCapability(
  session: OperatorSession,
  capability: string,
): Response | null {
  const roles = normalizeEditorialRoles(session);
  if (hasArticleCapability(roles, capability)) {
    return null;
  }
  return opJson(
    {
      ok: false,
      code: 'editorial_role_forbidden',
      error: `Tu rol editorial (${roles.join(', ') || session.role}) no tiene permiso (${capability}).`,
    },
    403,
  );
}
