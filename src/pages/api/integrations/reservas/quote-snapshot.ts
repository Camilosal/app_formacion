import type { APIRoute } from 'astro';
import { randomUUID } from 'node:crypto';
import { verifyCanonicalRequest } from '../../../../lib/hmac.mjs';
import {
  buildAcquisitionQuoteSnapshot,
  buildImmutableOfferSku,
  isKh11FlagEnabled,
  signAcquisitionSnapshot,
} from '../../../../lib/kh11-commerce-core.mjs';
import {
  evaluateBundleReadiness,
  loadKnowledgeResourceBundle,
  selectOfferForRequest,
} from '../../../../lib/kh-resource-loader';

export const POST: APIRoute = async ({ request }) => {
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

  if (!isKh11FlagEnabled('KH11_CHECKOUT_ENABLED')) {
    return json(
      {
        ok: false,
        code: 'kh11_checkout_disabled',
        error: 'El checkout de snapshots KH-11 permanece deshabilitado.',
      },
      409,
    );
  }

  let body: Record<string, any>;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'invalid_json' }, 400);
  }

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length === 0) {
    return json({ ok: false, error: 'items requerido (al menos una línea)' }, 400);
  }

  const defaultBeneficiary = String(body.beneficiarioSubjectKey || '').trim();
  const ttlSecondsRaw = Number(body.ttlSeconds ?? 900);
  const ttlSeconds = Number.isFinite(ttlSecondsRaw) ? Math.max(60, Math.min(3600, Math.round(ttlSecondsRaw))) : 900;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + ttlSeconds * 1000).toISOString();

  const lineas: Array<Record<string, any>> = [];
  for (let i = 0; i < rawItems.length; i++) {
    const item = rawItems[i];
    const recursoSlug = typeof item?.recursoSlug === 'string' ? item.recursoSlug.trim() : '';
    if (!recursoSlug) {
      return json({ ok: false, error: `items[${i}].recursoSlug requerido` }, 400);
    }

    const bundle = await loadKnowledgeResourceBundle({ recursoSlug });
    if (!bundle) {
      return json({ ok: false, error: `Recurso no encontrado: ${recursoSlug}` }, 404);
    }

    const oferta = selectOfferForRequest(bundle, {
      offerCode: typeof item.offerCode === 'string' ? item.offerCode.trim() : undefined,
      edicionCodigo: typeof item.edicionCodigo === 'string' ? item.edicionCodigo.trim() : undefined,
    });
    const readiness = evaluateBundleReadiness(bundle, oferta);
    if (!readiness.eligible || !oferta) {
      return json(
        {
          ok: false,
          code: 'resource_not_ready',
          error: `Recurso no elegible para cotización: ${recursoSlug}`,
          blockers: readiness.blockers,
        },
        409,
      );
    }

    const beneficiary = String(item.beneficiarioSubjectKey || defaultBeneficiary).trim();
    if (!beneficiary) {
      return json({ ok: false, error: `items[${i}].beneficiarioSubjectKey requerido` }, 400);
    }

    const sku = buildImmutableOfferSku({
      recursoSlug: bundle.recurso.slug,
      ofertaCodigo: oferta.codigo,
      revision: Number(oferta.condiciones_comerciales_json?.sku_revision || 1),
    });

    const precioUnitarioMinor = oferta.es_gratuita ? 0 : Math.round(Number(oferta.precio_cop || 0) * 100);
    const tipoComponente =
      typeof item.tipoComponente === 'string' && item.tipoComponente.trim()
        ? item.tipoComponente.trim()
        : bundle.recurso.tipo_recurso === 'acompanamiento'
          ? 'acompanamiento'
          : 'contenido';

    lineas.push({
      linea_id: String(item.lineaId || `L-${i + 1}`).trim(),
      oferta_codigo: oferta.codigo,
      titulo: bundle.recurso.titulo,
      componentes: [
        {
          componente_id: String(item.componenteId || `C-${i + 1}-1`).trim(),
          tipo_componente: tipoComponente,
          recurso_id: bundle.recurso.documentId,
          recurso_slug: bundle.recurso.slug,
          version_id: bundle.versionVigente?.documentId || bundle.versionVigente?.semver || '1.0.0',
          sku_id: sku.sku_id,
          sku_revision: sku.sku_revision,
          beneficiario_subject_key: beneficiary,
          cantidad_comercial: Number(item.cantidadComercial ?? 1),
          participantes: Number(item.participantes ?? 1),
          unidades_prestacion: Number(item.unidadesPrestacion ?? 0),
          precio_unitario_minor: precioUnitarioMinor,
          descuento_minor: Number(item.descuentoMinor ?? 0),
          impuesto_minor: Number(item.impuestoMinor ?? 0),
          autorizado_monto_cero: Boolean(oferta.es_gratuita || item.autorizadoMontoCero),
        },
      ],
    });
  }

  const built = buildAcquisitionQuoteSnapshot({
    snapshotId: String(body.snapshotId || `snp_${randomUUID()}`).trim(),
    issuedAt: now.toISOString(),
    expiresAt,
    moneda: 'COP',
    lineas,
    politicasRef: body.politicasRef || null,
    atribucionRef: body.atribucionRef || null,
  });

  if (!built.ok || !built.snapshot) {
    return json({ ok: false, error: built.errors.join('; ') }, 400);
  }

  const signed = signAcquisitionSnapshot(built.snapshot, secret);
  return json({ ok: true, snapshot: signed }, 200);
};
