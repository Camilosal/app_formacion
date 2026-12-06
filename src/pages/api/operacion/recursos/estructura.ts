import type { APIRoute } from 'astro';
import { GOVERNANCE_CAPABILITIES, scanForbiddenVakContent } from '../../../../lib/kh-governance-core.mjs';
import { loadEditableResourceBundle } from '../../../../lib/kh-governance-audit';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import {
  evaluateResourceStructureMinimums,
  validateAndNormalizeResourceStructure,
} from '../../../../lib/resource-structure-core.mjs';
import { strapiUpdate } from '../../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const recursoDocumentId = String(body.recursoDocumentId || body.documentId || '').trim();
  const recursoSlug = String(body.recursoSlug || body.slug || '').trim();
  if (!recursoDocumentId && !recursoSlug) {
    return opJson({ ok: false, error: 'recursoDocumentId o recursoSlug es obligatorio.' }, 400);
  }

  try {
    const loaded = await loadEditableResourceBundle({
      ...(recursoDocumentId ? { recursoDocumentId } : {}),
      ...(recursoSlug ? { recursoSlug } : {}),
    });
    if (!loaded) {
      return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
    }

    const { bundle, strapiStatus } = loaded;
    const rec = bundle.recurso;
    const scopeErr = assertOperatorBrandScope(auth.session, rec);
    if (scopeErr) return scopeErr;
    const capErr = assertOperatorCapability(auth.session, rec, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT);
    if (capErr) return capErr;

    const validated = validateAndNormalizeResourceStructure(rec.tipo_recurso, body.estructura);
    if (!validated.ok) {
      return opJson({ ok: false, error: validated.error }, 400);
    }

    const vakHits = scanForbiddenVakContent({ procedencia_json: validated.estructura });
    if (vakHits.length > 0) {
      return opJson(
        { ok: false, code: 'vak_forbidden', error: `Contenido VAK / neuromito prohibido: ${vakHits[0].reason}` },
        400,
      );
    }

    const existingProc =
      rec.procedencia_json && typeof rec.procedencia_json === 'object' ? rec.procedencia_json : {};
    const nextProcedencia = {
      ...existingProc,
      estructura_contenido: validated.estructura,
    };

    const updated = await strapiUpdate<Record<string, any>>(
      'recursos-conocimiento',
      rec.documentId,
      { procedencia_json: nextProcedencia },
      { status: strapiStatus },
    );

    const recAfter = updated.data || { ...rec, procedencia_json: nextProcedencia };
    const minimums = evaluateResourceStructureMinimums(recAfter, { ediciones: bundle.ediciones });

    return opJson({
      ok: true,
      recursoDocumentId: rec.documentId,
      estructura: validated.estructura,
      minimums,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error guardando las secciones del recurso.' }, 500);
  }
};
