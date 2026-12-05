import type { APIRoute } from 'astro';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { getAdminSession, getAdminSessionToken } from '../../../../lib/auth';
import { canOperatorAccessRecurso, evaluateAssetDownloadAccess } from '../../../../lib/kh-grant-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../../lib/portal-auth';
import { DEFAULT_PRIVATE_DIR, contentDispositionHeader, detectMimeType, readPrivateFileSafe, sanitizeFilename } from '../../../../lib/private-storage.mjs';
import { strapiFetch } from '../../../../lib/strapi';

export const GET: APIRoute = async ({ params, request }) => {
  const jsonErr = (status: number, error: string, code: string) =>
    new Response(JSON.stringify({ ok: false, error, code }), {
      status,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });

  const assetKey = (params.assetKey || '').trim();
  // La vista previa de la ficha pide el mismo archivo inline. Solo cambia la cabecera de la respuesta:
  // la autenticación, la concesión vigente y la verificación de integridad se evalúan igual.
  const disposicion = new URL(request.url).searchParams.get('disposicion') || '';
  if (!assetKey || !/^[a-z0-9._-]+$/i.test(assetKey)) {
    return jsonErr(400, 'assetKey inválido', 'invalid_asset_key');
  }

  try {
    const cookieHeader = request.headers.get('cookie');
    const [portalSession, operatorSession, activoRes] = await Promise.all([
      getPortalSession(getPortalSessionToken(cookieHeader)),
      getAdminSession(getAdminSessionToken(cookieHeader)),
      strapiFetch<Record<string, any>>('activos-conocimiento', {
        filters: { asset_key: { $eq: assetKey } },
        populate: {
          version: {
            populate: {
              recurso: {
                populate: ['marca', 'programa_aprendizaje'],
              },
            },
          },
        },
        pagination: { pageSize: 1 },
      }),
    ]);

    const activo = activoRes.data?.[0] || null;
    const version = activo?.version || null;
    const recurso = version?.recurso || null;

    if (!activo) {
      return jsonErr(404, 'Activo no encontrado', 'asset_not_found');
    }

    const operatorCanAccessBrand = operatorSession
      ? canOperatorAccessRecurso({ operatorSession, recurso })
      : false;

    let grants: Array<Record<string, any>> = [];
    if (portalSession && recurso?.documentId) {
      const filters: Record<string, any> = {
        recurso: { documentId: { $eq: recurso.documentId } },
      };
      if (portalSession.subjectKey) {
        filters.subject_key = { $eq: portalSession.subjectKey };
      } else if (portalSession.estudianteDocumentId) {
        filters.estudiante = { documentId: { $eq: portalSession.estudianteDocumentId } };
      }
      const grantRes = await strapiFetch<Record<string, any>>('concesiones-acceso', {
        filters,
        pagination: { pageSize: 50 },
      });
      grants = grantRes.data || [];
    }

    const access = evaluateAssetDownloadAccess({
      activo,
      version,
      recurso,
      session: portalSession,
      isOperator: Boolean(operatorSession),
      operatorCanAccessBrand,
      grants,
      isMigratedResource: true,
    });

    if (!access.allowed) {
      return jsonErr(
        access.status,
        access.status === 401
          ? 'Autenticación requerida para descargar este activo.'
          : access.status === 404
            ? 'Activo no disponible para descarga.'
            : 'No cuentas con una concesión vigente para esta versión del activo.',
        access.code || 'access_denied',
      );
    }

    const fileRes = await readPrivateFileSafe(DEFAULT_PRIVATE_DIR, activo.ruta_privada);
    if (!fileRes.ok) {
      return jsonErr(
        fileRes.status === 404 ? 404 : 500,
        'No se pudo recuperar el archivo solicitado.',
        'private_file_unavailable',
      );
    }

    const actualSha256 = createHash('sha256').update(fileRes.buffer).digest('hex');
    if (activo.sha256 && String(activo.sha256).trim().toLowerCase() !== actualSha256) {
      console.error('[asset-download] SHA-256 mismatch para assetKey:', assetKey);
      return jsonErr(500, 'Fallo de verificación de integridad del archivo.', 'integrity_mismatch');
    }

    const downloadName = activo.nombre_archivo
      ? sanitizeFilename(activo.nombre_archivo, fileRes.filename)
      : activo.titulo
        ? sanitizeFilename(`${activo.titulo}${path.extname(fileRes.filename)}`, fileRes.filename)
        : fileRes.filename;

    const mimeType = activo.mime_type || fileRes.mimeType || detectMimeType(downloadName);
    return new Response(new Uint8Array(fileRes.buffer), {
      status: 200,
      headers: {
        'Content-Type': mimeType,
        'Content-Disposition': contentDispositionHeader({ filename: downloadName, mimeType, disposicion }),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        ETag: `"${actualSha256}"`,
      },
    });
  } catch (err: any) {
    console.error('[asset-download] Error inesperado:', err?.message || err);
    return jsonErr(500, 'Error interno preparando la descarga.', 'internal_error');
  }
};
