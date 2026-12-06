import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import { GOVERNANCE_CAPABILITIES } from '../../../../../lib/kh-governance-core.mjs';
import { loadEditableResourceBundle, recordGovernanceAudit } from '../../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../../lib/kh-resource-loader';
import { assertOperatorCapability, opJson, requireOperator } from '../../../../../lib/operacion-recursos-auth';
import { renderPdfPreviewPages } from '../../../../../lib/pdf-preview-generator.mjs';
import { DEFAULT_PRIVATE_DIR, sanitizeSegment, writePrivateResourceFile } from '../../../../../lib/private-storage.mjs';
import {
  MAX_SHOWCASE_ITEMS,
  resolveResourceShowcaseMedia,
  validateAndNormalizeShowcaseMedia,
} from '../../../../../lib/resource-showcase-core.mjs';
import { strapiCreate, strapiFetch, strapiUpdate, strapiUploadFile } from '../../../../../lib/strapi';

const MAX_RECURSO_BYTES = 15 * 1024 * 1024;
const EXT_TO_FORMATO: Record<string, string> = {
  '.pdf': 'pdf',
  '.dxf': 'dxf',
  '.zip': 'zip',
  '.xlsx': 'xlsx',
  '.csv': 'csv',
  '.docx': 'docx',
  '.txt': 'txt',
  '.png': 'imagen',
  '.jpg': 'imagen',
  '.jpeg': 'imagen',
  '.webp': 'imagen',
  '.mp3': 'audio',
  '.m4a': 'audio',
};

function getExt(name: string): string {
  const clean = String(name || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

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
    return opJson({ ok: false, error: 'Selecciona un archivo válido para subir.' }, 400);
  }
  if (file.size > MAX_RECURSO_BYTES) {
    return opJson({ ok: false, error: 'El archivo supera el límite permitido (15 MB).' }, 400);
  }

  const ext = getExt(file.name);
  if (!EXT_TO_FORMATO[ext]) {
    return opJson({ ok: false, error: `Extensión "${ext || 'desconocida'}" no permitida.` }, 400);
  }

  const recursoSlug = String(form.get('recursoSlug') || '').trim();
  const versionSemver = String(form.get('semver') || '1.0.0').trim();
  const assetTitle = String(form.get('titulo') || file.name || 'Entregable').trim();
  const rolEntregable = String(form.get('rol_entregable') || 'obligatorio').trim();
  const visibilidad = String(form.get('visibilidad') || 'solo_grant').trim();
  const customAssetKey = String(form.get('asset_key') || '').trim();
  const generarVistasPrevias = String(form.get('generar_vistas_previas') ?? '1').trim() !== '0';

  if (!recursoSlug) {
    return opJson({ ok: false, error: 'recursoSlug es obligatorio.' }, 400);
  }
  if (!['obligatorio', 'complementario', 'muestra_preview'].includes(rolEntregable)) {
    return opJson({ ok: false, error: 'rol_entregable inválido.' }, 400);
  }
  if (!['publico', 'preview', 'solo_grant'].includes(visibilidad)) {
    return opJson({ ok: false, error: 'visibilidad inválida.' }, 400);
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
      GOVERNANCE_CAPABILITIES.MANAGE_VERSIONS_ASSETS,
    );
    if (scopeErr) return scopeErr;

    const version =
      bundle.versiones.find((v) => String(v.semver) === versionSemver) || bundle.versionVigente;
    if (!version?.documentId) {
      return opJson({ ok: false, error: `Versión ${versionSemver} no encontrada para ${recursoSlug}.` }, 404);
    }

    const assetKey =
      customAssetKey ||
      `${sanitizeSegment(recursoSlug, 'rec')}-${sanitizeSegment(version.semver, '1-0-0')}-${randomBytes(3).toString('hex')}`;

    const existingAssets = await strapiFetch<Record<string, any>>('activos-conocimiento', {
      filters: { asset_key: { $eq: assetKey } },
      pagination: { pageSize: 1 },
    });
    if (existingAssets.data.length > 0) {
      return opJson(
        { ok: false, error: `El asset_key "${assetKey}" ya existe; usa uno nuevo sin sobrescribir activos previos.`, code: 'asset_key_exists' },
        409,
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await writePrivateResourceFile({
      baseDir: DEFAULT_PRIVATE_DIR,
      recursoSlug: bundle.recurso.slug,
      semver: version.semver,
      originalName: file.name || `recurso${ext}`,
      buffer,
    });

    const createdAsset = await strapiCreate<Record<string, any>>('activos-conocimiento', {
      asset_key: assetKey,
      version: version.documentId,
      titulo: assetTitle,
      formato: EXT_TO_FORMATO[ext],
      rol_entregable: rolEntregable,
      visibilidad,
      storage_driver: 'private_fs',
      ruta_privada: saved.rutaPrivada,
      nombre_archivo: saved.filename,
      mime_type: saved.mimeType,
      tamano_bytes: String(saved.sizeBytes),
      sha256: saved.sha256,
      orden: Number(form.get('orden') || 1) || 1,
      activo: true,
    });

    const generatedPreviewItems: Array<Record<string, any>> = [];
    let pdfPreviewWarning: string | null = null;
    if (ext === '.pdf' && generarVistasPrevias) {
      const rendered = await renderPdfPreviewPages(buffer, {
        maxPages: 3,
        dpi: 140,
        slug: bundle.recurso.slug,
      });
      if (!rendered.ok && rendered.warning) {
        pdfPreviewWarning = rendered.warning;
      }
      if (rendered.pages.length > 0) {
        for (const page of rendered.pages) {
          try {
            const pageFile = new File([new Uint8Array(page.buffer)], page.filename, {
              type: page.mimeType,
            });
            const uploaded = await strapiUploadFile(pageFile);
            if (uploaded?.url) {
              generatedPreviewItems.push({
                id: `${assetKey}-p${page.pageNumber}`,
                tipo: 'muestra_documento',
                titulo: `${assetTitle} · Página ${page.pageNumber}`,
                pie: 'Vista previa generada automáticamente desde la guía PDF.',
                alt: `${assetTitle} - página ${page.pageNumber}`,
                url: uploaded.url,
                origenAssetKey: assetKey,
              });
            }
          } catch (err: any) {
            pdfPreviewWarning = err?.message || 'No se pudo subir una vista previa PDF.';
          }
        }
      }
      if (generatedPreviewItems.length > 0) {
        try {
          const existingProc =
            bundle.recurso.procedencia_json && typeof bundle.recurso.procedencia_json === 'object'
              ? bundle.recurso.procedencia_json
              : {};
          const existingShowcase = resolveResourceShowcaseMedia(bundle.recurso).filter(
            (item) => item.origenAssetKey !== assetKey,
          );
          const merged = [...existingShowcase, ...generatedPreviewItems].slice(0, MAX_SHOWCASE_ITEMS);
          const validatedShowcase = validateAndNormalizeShowcaseMedia(merged);
          if (validatedShowcase.ok) {
            await strapiUpdate<Record<string, any>>(
              'recursos-conocimiento',
              bundle.recurso.documentId,
              {
                procedencia_json: {
                  ...existingProc,
                  showcase_media: validatedShowcase.items,
                },
              },
              { status: strapiStatus },
            );
          }
        } catch (err: any) {
          pdfPreviewWarning = err?.message || 'No se pudo guardar la galería de vistas previas PDF.';
        }
      }
    }

    const refreshed =
      (await loadKnowledgeResourceBundle({ recursoDocumentId: bundle.recurso.documentId, status: 'published' })) ||
      (await loadKnowledgeResourceBundle({ recursoDocumentId: bundle.recurso.documentId, status: 'draft' }));
    const oferta = refreshed ? selectOfferForRequest(refreshed) : null;
    const readiness = refreshed ? evaluateBundleReadiness(refreshed, oferta) : null;

    await recordGovernanceAudit({
      recurso: bundle.recurso,
      operatorSession: auth.session,
      accion: 'cambio_version',
      estadoEditorialAnterior: bundle.recurso.estado_editorial || null,
      estadoEditorialNuevo: bundle.recurso.estado_editorial || null,
      observaciones: `Carga de activo privado "${assetKey}" (${saved.filename}) en v${version.semver}`,
      metadata: {
        assetKey,
        semver: version.semver,
        sha256: saved.sha256,
        visibilidad,
        pdfPreviewsCount: generatedPreviewItems.length,
      },
    });

    return opJson({
      ok: true,
      activo: {
        documentId: createdAsset.data.documentId,
        assetKey,
        titulo: assetTitle,
        rolEntregable,
        visibilidad,
        nombreArchivo: saved.filename,
        mimeType: saved.mimeType,
        tamanoBytes: saved.sizeBytes,
        sha256: saved.sha256,
        downloadUrl: `/api/assets/${encodeURIComponent(assetKey)}/download`,
      },
      pdfPreviews: generatedPreviewItems,
      pdfPreviewWarning,
      readiness,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error subiendo activo privado.' }, 500);
  }
};
