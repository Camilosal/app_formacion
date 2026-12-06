import { verifyCanonicalRequest } from './hmac.mjs';
import { planV2EntitlementOperationFromWebhook } from './kh11-v2-grant-core.mjs';
import { createMagicLinkToken } from './portal-auth';
import { sendEnrollmentWelcomeEmail } from './correo';
import { notificarEventoFormacion } from './notificar';
import { strapiAction, strapiFetch } from './strapi';

export async function handleReservasGrantWebhook(request: Request): Promise<Response> {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const rawBody = await request.text();
  const url = new URL(request.url);
  const pathAndQuery = `${url.pathname}${url.search}`;
  const secret = (process.env.FORMACION_RESERVAS_HMAC_SECRET || '').trim();

  const authCheck = verifyCanonicalRequest({
    secret,
    timestampHeader: request.headers.get('x-formacion-timestamp') || request.headers.get('x-timestamp'),
    signatureHeader: request.headers.get('x-formacion-signature') || request.headers.get('x-signature'),
    method: request.method,
    pathAndQuery,
    rawBody,
  });

  if (!authCheck.ok) {
    return json({ ok: false, error: authCheck.reason || 'unauthorized' }, 401);
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  try {
    const result = await strapiAction<Record<string, any>>('concesiones-acceso/procesar-evento', 'POST', {
      ...body,
      origen: body.origen === 'iwagranja' || body.origen === 'admin' ? body.origen : 'reservas',
    });

    let entitlementResult: Record<string, any> | null = null;
    if (result.ok && !result.ignoredOutOfOrder && !result.reviewRequired) {
      const entitlementPlan = planV2EntitlementOperationFromWebhook(body);
      if (entitlementPlan?.action === 'otorgar') {
        let recursoDocumentId = entitlementPlan.payload.recursoDocumentId || null;
        if (!recursoDocumentId && entitlementPlan.payload.recursoSlug) {
          const recRes = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
            filters: { slug: { $eq: entitlementPlan.payload.recursoSlug } },
            pagination: { pageSize: 1 },
          }).catch(() => ({ data: [] }));
          recursoDocumentId = recRes.data?.[0]?.documentId || null;
        }
        entitlementResult = await strapiAction<Record<string, any>>('derechos-acompanamiento/otorgar', 'POST', {
          ...entitlementPlan.payload,
          ...(recursoDocumentId ? { recursoDocumentId } : {}),
          ...(result.grantDocumentId ? { concesionAccesoDocumentId: result.grantDocumentId } : {}),
        });
      } else if (entitlementPlan?.action === 'revocar') {
        const dRes = await strapiFetch<Record<string, any>>('derechos-acompanamiento', {
          filters: { origin_key: { $eq: entitlementPlan.originKey } },
          pagination: { pageSize: 1 },
        });
        const existingRight = dRes.data?.[0];
        if (existingRight?.documentId && Number(existingRight.unidades_disponibles ?? 0) > 0) {
          const revocableQty = Math.min(
            Number(existingRight.unidades_disponibles),
            Number(entitlementPlan.payload.cantidad || 1),
          );
          entitlementResult = await strapiAction<Record<string, any>>('derechos-acompanamiento/operar', 'POST', {
            derechoDocumentId: existingRight.documentId,
            operacionId: entitlementPlan.payload.operacionId,
            tipoMovimiento: 'revocar',
            cantidad: revocableQty,
            motivo: entitlementPlan.payload.motivo,
          });
        } else {
          entitlementResult = { ok: true, skipped: true, reason: 'no_available_balance_to_revoke' };
        }
      }
    }

    const email = typeof body?.cliente?.email === 'string' ? body.cliente.email.trim().toLowerCase() : '';
    const nombre =
      typeof body?.cliente?.nombre === 'string' && body.cliente.nombre.trim()
        ? body.cliente.nombre.trim()
        : 'Estudiante';

    const targetSlug =
      result.programaSlug ||
      body.programaSlug ||
      body.recursoSlug ||
      (Array.isArray(body.recursos) ? body.recursos[0]?.recursoSlug : null) ||
      null;

    if (
      result.ok &&
      !result.duplicate &&
      !result.ignoredOutOfOrder &&
      !result.reviewRequired &&
      result.enrollmentStatus === 'active' &&
      (result.grantCodigo || result.matriculaCodigo) &&
      email
    ) {
      try {
        const { magicUrl } = await createMagicLinkToken({
          email,
          nombre,
          redirectTo: '/mi-aprendizaje',
        });
        await sendEnrollmentWelcomeEmail({
          to: email,
          nombre,
          programaTitulo: result.programaTitulo || targetSlug || 'Recurso del Hub Iwagé',
          matriculaCodigo: result.matriculaCodigo || result.grantCodigo,
          magicUrl,
          qrToken: result.qrToken || null,
        });
      } catch (mailErr: any) {
        console.warn('[access-grant] Concesión activada pero falló correo de bienvenida:', mailErr?.message || mailErr);
      }
    }

    if (
      result.ok &&
      !result.duplicate &&
      !result.ignoredOutOfOrder &&
      (result.enrollmentStatus === 'active' || result.enrollmentStatus === 'revoked')
    ) {
      notificarEventoFormacion({
        eventType: result.enrollmentStatus === 'revoked' ? 'matricula.revocada' : 'matricula.activada',
        eventId: `frm_res_${body.eventId || Date.now()}`,
        data: {
          grantCodigo: result.grantCodigo || null,
          grants: Array.isArray(result.grants) ? result.grants : [],
          matriculaCodigo: result.matriculaCodigo || null,
          programaSlug: targetSlug,
          programaTitulo: result.programaTitulo || targetSlug,
          edicionCodigo: result.grants?.[0]?.edicionCodigo || body.edicionCodigo || null,
          origenActivacion: body.origenActivacion || 'pago_reservas',
          reference: body.reference || null,
          email,
          nombre,
        },
      }).catch(() => {});
    }

    return json({
      ok: true,
      enrollmentStatus: result.enrollmentStatus || 'active',
      duplicate: Boolean(result.duplicate),
      ignoredOutOfOrder: Boolean(result.ignoredOutOfOrder),
      reviewRequired: Boolean(result.reviewRequired),
      reason: result.reason || null,
      subjectKey: result.subjectKey || null,
      grantCodigo: result.grantCodigo || null,
      grants: Array.isArray(result.grants) ? result.grants : [],
      matriculaCodigo: result.matriculaCodigo || null,
      ...(entitlementResult ? { entitlementResult } : {}),
    });
  } catch (err: any) {
    console.error('[integrations/reservas/access-grant] Error:', err?.message || err);
    return json({ ok: false, error: 'upstream_strapi_error' }, 503);
  }
}
