import type { APIRoute } from 'astro';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../lib/kh-resource-loader';
import { assertOperatorBrandScope, opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const recursoSlug = (url.searchParams.get('recursoSlug') || '').trim();
  const offerCode = (url.searchParams.get('offerCode') || '').trim();
  if (!recursoSlug) {
    return opJson({ ok: false, error: 'recursoSlug es obligatorio.' }, 400);
  }

  try {
    const bundle =
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'published' })) ||
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'draft' }));
    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
    }

    const scopeErr = assertOperatorBrandScope(auth.session, bundle.recurso);
    if (scopeErr) return scopeErr;

    const oferta = selectOfferForRequest(bundle, { offerCode: offerCode || undefined });
    const readiness = evaluateBundleReadiness(bundle, oferta);
    return opJson({
      ok: true,
      recursoSlug: bundle.recurso.slug,
      offerCode: oferta?.codigo || null,
      versionVigente: bundle.versionVigente?.semver || null,
      activosCount: bundle.activos.length,
      readiness,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error evaluando release_readiness.' }, 500);
  }
};
