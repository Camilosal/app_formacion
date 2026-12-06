import type { APIRoute } from 'astro';
import { GOVERNANCE_CAPABILITIES, scanForbiddenVakContent } from '../../../../lib/kh-governance-core.mjs';
import { loadEditableResourceBundle, recordGovernanceAudit } from '../../../../lib/kh-governance-audit';
import {
  assertOperatorBrandScope,
  assertOperatorCapability,
  opJson,
  requireOperator,
} from '../../../../lib/operacion-recursos-auth';
import { validateAndNormalizeShowcaseMedia } from '../../../../lib/resource-showcase-core.mjs';
import { strapiUpdate, strapiUploadFile } from '../../../../lib/strapi';

const MAX_IMAGEN_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

function getExt(name: string): string {
  const clean = String(name || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const contentType = String(request.headers.get('content-type') || '').toLowerCase();

  if (contentType.includes('multipart/form-data')) {
    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      return opJson({ ok: false, error: 'Se requiere multipart/form-data válido.' }, 400);
    }

    const recursoDocumentId = String(form.get('recursoDocumentId') || '').trim();
    const recursoSlug = String(form.get('recursoSlug') || '').trim();
    if (recursoDocumentId || recursoSlug) {
      const loaded = await loadEditableResourceBundle({
        ...(recursoDocumentId ? { recursoDocumentId } : {}),
        ...(recursoSlug ? { recursoSlug } : {}),
      });
      if (!loaded) {
        return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
      }
      const scopeErr = assertOperatorBrandScope(auth.session, loaded.bundle.recurso);
      if (scopeErr) return scopeErr;
      const capErr = assertOperatorCapability(
        auth.session,
        loaded.bundle.recurso,
        GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
      );
      if (capErr) return capErr;
    }

    const rawFile = form.get('imagen') || form.get('file');
    if (!(rawFile instanceof File) || rawFile.size <= 0) {
      return opJson({ ok: false, error: 'Selecciona una imagen válida para la galería.' }, 400);
    }
    if (rawFile.size > MAX_IMAGEN_BYTES) {
      return opJson({ ok: false, error: 'La imagen supera el límite permitido (8 MB).' }, 400);
    }

    const mime = String(rawFile.type || '').toLowerCase();
    const ext = getExt(rawFile.name);
    if ((mime && !ALLOWED_IMAGE_MIMES.has(mime)) || (!mime && !ALLOWED_EXTENSIONS.has(ext))) {
      return opJson({ ok: false, error: 'Formato no permitido. Usa JPG, PNG, WEBP, GIF o AVIF.' }, 400);
    }

    try {
      const uploaded = await strapiUploadFile(rawFile);
      return opJson({ ok: true, imagen: uploaded });
    } catch (err: any) {
      return opJson({ ok: false, error: err?.message || 'Error subiendo imagen a Strapi.' }, 500);
    }
  }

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

    const validated = validateAndNormalizeShowcaseMedia(body.items ?? []);
    if (!validated.ok) {
      return opJson({ ok: false, error: validated.error }, 400);
    }

    const vakHits = scanForbiddenVakContent({ procedencia_json: validated.items });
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
      showcase_media: validated.items,
    };

    await strapiUpdate<Record<string, any>>(
      'recursos-conocimiento',
      rec.documentId,
      { procedencia_json: nextProcedencia },
      { status: strapiStatus },
    );

    await recordGovernanceAudit({
      recurso: rec,
      operatorSession: auth.session,
      accion: 'edicion_ficha',
      estadoEditorialAnterior: rec.estado_editorial || null,
      estadoEditorialNuevo: rec.estado_editorial || null,
      observaciones: `Actualización de galería visual (${validated.items.length} elementos)`,
      metadata: { showcaseCount: validated.items.length },
    });

    return opJson({
      ok: true,
      recursoDocumentId: rec.documentId,
      items: validated.items,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error guardando galería visual.' }, 500);
  }
};
