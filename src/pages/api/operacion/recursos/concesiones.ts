import type { APIRoute } from 'astro';
import { loadKnowledgeResourceBundle } from '../../../../lib/kh-resource-loader';
import { assertOperatorBrandScope, opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';
import { strapiAction } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const action = String(body.action || 'grant').trim();
  const recursoSlug = String(body.recursoSlug || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const nombre = String(body.nombre || '').trim() || 'Estudiante Hub';
  const reference = String(body.reference || `ADM-${Date.now()}`).trim();
  const offerCode = String(body.offerCode || '').trim();

  if (!recursoSlug || !email) {
    return opJson({ ok: false, error: 'recursoSlug y email son requeridos.' }, 400);
  }

  try {
    const bundle = await loadKnowledgeResourceBundle({ recursoSlug, status: 'published' });
    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso publicado no encontrado.' }, 404);
    }

    const scopeErr = assertOperatorBrandScope(auth.session, bundle.recurso);
    if (scopeErr) return scopeErr;

    const eventType =
      action === 'revoke' ? 'grant.revoked' : action === 'expire' ? 'grant.expired' : 'grant.activated';
    const origenActivacion = String(body.origenActivacion || 'beca_admin').trim();

    const result = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
      eventId: String(body.eventId || `adm_${action}_${reference}_${email}_${recursoSlug}`).trim(),
      eventType,
      origen: 'admin',
      origenActivacion,
      reference,
      ...(offerCode ? { offerCode } : {}),
      motivo: body.motivo ? String(body.motivo) : `Operador ${auth.session.username}: ${action}`,
      recursos: [{ recursoDocumentId: bundle.recurso.documentId, ...(offerCode ? { offerCode } : {}) }],
      cliente: { email, nombre },
    });

    return opJson(result);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error operando concesión administrativa.' }, 500);
  }
};
