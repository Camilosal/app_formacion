import type { APIRoute } from 'astro';
import { VERSION_SCOPES } from '../../../../lib/kh-domain-core.mjs';
import { GOVERNANCE_CAPABILITIES } from '../../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle } from '../../../../lib/kh-resource-loader';
import { assertOperatorCapability, opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';
import { syncRecursoToReservas, persistSyncOutcome } from '../../../../lib/reservas-sync';
import { strapiCreate, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const recursoSlug = String(body.recursoSlug || '').trim();
  const offerCode = String(body.codigo || '').trim();
  const disponibilidad = String(body.disponibilidad_comercial || 'pausada').trim();
  const versionScope = String(body.version_scope || 'minor_updates').trim();

  if (!recursoSlug || !offerCode) {
    return opJson({ ok: false, error: 'recursoSlug y codigo de oferta son requeridos.' }, 400);
  }
  if (disponibilidad === 'preventa') {
    return opJson(
      { ok: false, code: 'presale_disabled_v1', error: 'preventa está prohibida en V1.' },
      409,
    );
  }
  if (!['disponible', 'agotada', 'pausada', 'retirada'].includes(disponibilidad)) {
    return opJson({ ok: false, error: `disponibilidad_comercial inválida: ${disponibilidad}` }, 400);
  }
  if (!VERSION_SCOPES.includes(versionScope)) {
    return opJson({ ok: false, error: `version_scope inválido: ${versionScope}` }, 400);
  }

  try {
    const bundle =
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'published' })) ||
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'draft' }));
    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
    }

    const scopeErr = assertOperatorCapability(auth.session, bundle.recurso, GOVERNANCE_CAPABILITIES.MANAGE_OFFERS);
    if (scopeErr) return scopeErr;

    const esGratuita = Boolean(body.es_gratuita);
    const precioCop = esGratuita ? 0 : Math.max(0, Number(body.precio_cop || 0));
    const hasOverride = body.comision_override_pct !== undefined && body.comision_override_pct !== null && String(body.comision_override_pct).trim() !== '';
    let comisionOverridePct: number | null = null;
    if (hasOverride) {
      const parsedPct = Number(body.comision_override_pct);
      if (!Number.isFinite(parsedPct) || parsedPct < 0 || parsedPct > 100) {
        return opJson({ ok: false, error: 'comision_override_pct debe estar entre 0 y 100.' }, 400);
      }
      comisionOverridePct = parsedPct;
    }

    const candidateOferta: Record<string, any> = {
      codigo: offerCode,
      titulo: String(body.titulo || `Oferta ${bundle.recurso.titulo}`).trim(),
      es_gratuita: esGratuita,
      precio_cop: precioCop,
      moneda: String(body.moneda || 'COP').trim().toUpperCase(),
      disponibilidad_comercial: disponibilidad,
      version_scope: versionScope,
      version_scope_base:
        versionScope === 'time_boxed' ? String(body.version_scope_base || 'minor_updates') : versionScope,
      vigencia_dias: versionScope === 'time_boxed' ? Math.max(1, Number(body.vigencia_dias || 365)) : null,
      entitlement_requerido: body.entitlement_requerido ? String(body.entitlement_requerido).trim() : null,
      reservas_recurso_slug: body.reservas_recurso_slug ? String(body.reservas_recurso_slug).trim() : null,
      reservas_aliado_id: body.reservas_aliado_id
        ? String(body.reservas_aliado_id).trim()
        : bundle.recurso?.marca?.reservas_aliado_id || null,
      comision_override_pct: comisionOverridePct,
      recurso: bundle.recurso.documentId,
    };

    if (disponibilidad === 'disponible') {
      const readiness = evaluateBundleReadiness(bundle, candidateOferta);
      if (!readiness.eligible) {
        return opJson(
          {
            ok: false,
            code: 'resource_not_ready',
            error: 'No se puede habilitar oferta disponible hasta cumplir release_readiness.',
            blockers: readiness.blockers,
            estadoDisponibilidadVisible: readiness.estadoDisponibilidadVisible,
          },
          409,
        );
      }
    }

    const existing = await strapiFetch<Record<string, any>>('ofertas-comerciales', {
      filters: { codigo: { $eq: offerCode } },
      pagination: { pageSize: 1 },
    });

    const saved = existing.data[0]?.documentId
      ? await strapiUpdate<Record<string, any>>('ofertas-comerciales', existing.data[0].documentId, candidateOferta)
      : await strapiCreate<Record<string, any>>('ofertas-comerciales', candidateOferta);

    const readiness = evaluateBundleReadiness(bundle, saved.data);
    let reservasSync: Record<string, any> = { ok: true, skipped: true, reason: 'oferta_gratuita' };
    let partialFailure = false;
    if (!saved.data.es_gratuita || saved.data.reservas_recurso_slug) {
      try {
        reservasSync = await syncRecursoToReservas(bundle.recurso, saved.data, readiness);
      } catch (syncErr: any) {
        partialFailure = true;
        reservasSync = { ok: false, error: syncErr?.message || 'Error sincronizando con Reservas' };
      }
    } else {
      await persistSyncOutcome({
        ofertaDocumentId: saved.data.documentId,
        estado: 'omitida',
        error: null,
      });
    }

    await recordGovernanceAudit({
      recurso: bundle.recurso,
      operatorSession: auth.session,
      accion: 'cambio_oferta',
      estadoEditorialAnterior: bundle.recurso.estado_editorial || null,
      estadoEditorialNuevo: bundle.recurso.estado_editorial || null,
      observaciones: `Oferta "${offerCode}" (${disponibilidad}, scope=${versionScope}, cop=${precioCop}, sync=${partialFailure ? 'error' : 'ok'})`,
      metadata: { offerCode, disponibilidad, versionScope, precioCop, esGratuita, partialFailure },
    });

    return opJson(
      {
        ok: true,
        partialFailure,
        oferta: saved.data,
        readiness,
        reservasSync,
      },
      partialFailure ? 207 : 200,
    );
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error guardando oferta comercial.' }, 500);
  }
};
