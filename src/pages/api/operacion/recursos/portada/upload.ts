import type { APIRoute } from 'astro';
import { GOVERNANCE_CAPABILITIES } from '../../../../../../lib/kh-governance-core.mjs';
import { loadEditableResourceBundle, recordGovernanceAudit } from '../../../../../../lib/kh-governance-audit';
import { loadKnowledgeResourceBundle } from '../../../../../../lib/kh-resource-loader';
import { assertOperatorCapability, opJson, requireOperator } from '../../../../../../lib/operacion-recursos-auth';
import { strapiUpdate, strapiUploadFile } from '../../../../../../lib/strapi';

const MAX_PORTADA_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return opJson({ ok: false, error: 'Se requiere multipart/form-data.' }, 400);
  }

  const file = form.get('archivo') || form.get('file');
  if (!(file instanceof File) || file.size <= 0) {
    return opJson({ ok: false, error: 'Selecciona una imagen válida para la portada.' }, 400);
  }
  if (file.size > MAX_PORTADA_BYTES) {
    return opJson({ ok: false, error: 'La imagen de portada supera el máximo permitido (5 MB).' }, 400);
  }
  const mime = String(file.type || '').toLowerCase();
  if (mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
    return opJson({ ok: false, error: 'Formato de portada no permitido. Usa JPG, PNG, WEBP o AVIF.' }, 400);
  }

  const recursoSlug = String(form.get('recursoSlug') || '').trim();
  if (!recursoSlug) {
    return opJson({ ok: false, error: 'recursoSlug es obligatorio.' }, 400);
  }

  try {
    const editableLoaded = await loadEditableResourceBundle({ recursoSlug });
    const bundle =
      editableLoaded?.bundle ||
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'published' })) ||
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'draft' }));
    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
    }
    const strapiStatus = editableLoaded?.strapiStatus || (bundle.recurso.publishedAt ? 'published' : 'draft');

    const scopeErr = assertOperatorCapability(
      auth.session,
      bundle.recurso,
      GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
    );
    if (scopeErr) return scopeErr;

    const uploaded = await strapiUploadFile(file);

    await strapiUpdate<Record<string, any>>(
      'recursos-conocimiento',
      bundle.recurso.documentId,
      { portada: uploaded.id },
      { status: strapiStatus },
    );

    await recordGovernanceAudit({
      recurso: bundle.recurso,
      operatorSession: auth.session,
      accion: 'actualizacion_ficha',
      estadoEditorialAnterior: bundle.recurso.estado_editorial || null,
      estadoEditorialNuevo: bundle.recurso.estado_editorial || null,
      observaciones: `Portada actualizada desde el asistente de creación (${uploaded.name})`,
    });

    return opJson({
      ok: true,
      portada: {
        id: uploaded.id,
        url: uploaded.url,
        name: uploaded.name,
      },
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error subiendo portada del recurso.' }, 500);
  }
};
