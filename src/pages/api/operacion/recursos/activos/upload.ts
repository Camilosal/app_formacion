import type { APIRoute } from 'astro';
import { randomBytes } from 'node:crypto';
import { GOVERNANCE_CAPABILITIES } from '../../../../../lib/kh-governance-core.mjs';
import { recordGovernanceAudit } from '../../../../../lib/kh-governance-audit';
import { evaluateBundleReadiness, loadKnowledgeResourceBundle, selectOfferForRequest } from '../../../../../lib/kh-resource-loader';
import { assertOperatorCapability, opJson, requireOperator } from '../../../../../lib/operacion-recursos-auth';
import { DEFAULT_PRIVATE_DIR, sanitizeSegment, writePrivateResourceFile } from '../../../../../lib/private-storage.mjs';
import { strapiCreate, strapiFetch } from '../../../../../lib/strapi';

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
    const bundle =
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'published' })) ||
      (await loadKnowledgeResourceBundle({ recursoSlug, status: 'draft' }));
    if (!bundle) {
      return opJson({ ok: false, error: 'Recurso no encontrado.' }, 404);
    }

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
      metadata: { assetKey, semver: version.semver, sha256: saved.sha256, visibilidad },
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
      readiness,
    });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error subiendo activo privado.' }, 500);
  }
};
