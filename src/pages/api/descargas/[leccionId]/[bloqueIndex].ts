import type { APIRoute } from 'astro';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { getAdminSession, getAdminSessionToken } from '../../../../lib/auth';
import { canAccessResource } from '../../../../lib/downloads-acl.mjs';
import { canOperatorAccessRecurso, evaluateAssetDownloadAccess } from '../../../../lib/kh-grant-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../../lib/portal-auth';
import { DEFAULT_PRIVATE_DIR, detectMimeType, readPrivateFileSafe, sanitizeFilename } from '../../../../lib/private-storage.mjs';
import { strapiFetch, strapiFetchOne } from '../../../../lib/strapi';

const STRAPI_URL = (process.env.STRAPI_URL || 'http://formacion_strapi:1337').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || '').trim();

export const GET: APIRoute = async ({ params, request }) => {
  const leccionId = (params.leccionId || '').trim();
  const bloqueIndex = Number(params.bloqueIndex);
  if (!leccionId || !Number.isInteger(bloqueIndex) || bloqueIndex < 0) {
    return new Response('Parámetros inválidos', { status: 400 });
  }

  try {
    const cookieHeader = request.headers.get('cookie');
    const operatorSession = await getAdminSession(getAdminSessionToken(cookieHeader));
    const isOperator = Boolean(operatorSession);

    let lecRes = await strapiFetchOne<Record<string, any>>('lecciones', leccionId, {
      status: 'published',
      populate: {
        modulo: { populate: { programa: { populate: ['marca', 'recurso_conocimiento'] } } },
        bloques: { populate: '*' },
      },
    }).catch(() => null);

    if ((!lecRes || !lecRes.data) && isOperator) {
      lecRes = await strapiFetchOne<Record<string, any>>('lecciones', leccionId, {
        status: 'draft',
        populate: {
          modulo: { populate: { programa: { populate: ['marca', 'recurso_conocimiento'] } } },
          bloques: { populate: '*' },
        },
      }).catch(() => null);
    }

    const leccion = lecRes?.data;
    const bloque = Array.isArray(leccion?.bloques) ? leccion.bloques[bloqueIndex] : null;
    if (!bloque || bloque.__component !== 'leccion.recurso-descargable') {
      return new Response('Recurso descargable no encontrado', { status: 404 });
    }

    const session = await getPortalSession(getPortalSessionToken(cookieHeader));
    const programa = leccion.modulo?.programa || null;
    const migratedRecursoDocId = programa?.recurso_conocimiento?.documentId || null;

    // Si el bloque apunta a un activo_key del modelo KH-02+, delegar validación estricta a AccessGrant
    if (typeof bloque.activo_key === 'string' && bloque.activo_key.trim()) {
      const actRes = await strapiFetch<Record<string, any>>('activos-conocimiento', {
        filters: { asset_key: { $eq: bloque.activo_key.trim() } },
        populate: { version: { populate: { recurso: { populate: ['marca', 'programa_aprendizaje'] } } } },
        pagination: { pageSize: 1 },
      });
      const activo = actRes.data?.[0];
      if (!activo) {
        return new Response('Activo asociado no encontrado', { status: 404 });
      }
      const version = activo.version || null;
      const recurso = version?.recurso || null;
      let grants: Array<Record<string, any>> = [];
      if (session && recurso?.documentId) {
        const gRes = await strapiFetch<Record<string, any>>('concesiones-acceso', {
          filters: {
            recurso: { documentId: { $eq: recurso.documentId } },
            ...(session.subjectKey
              ? { subject_key: { $eq: session.subjectKey } }
              : { estudiante: { documentId: { $eq: session.estudianteDocumentId } } }),
          },
          pagination: { pageSize: 50 },
        });
        grants = gRes.data || [];
      }
      const evalAccess = evaluateAssetDownloadAccess({
        activo,
        version,
        recurso,
        session,
        isOperator,
        operatorCanAccessBrand: operatorSession ? canOperatorAccessRecurso({ operatorSession, recurso }) : false,
        grants,
        isMigratedResource: true,
      });
      if (!evalAccess.allowed) {
        return new Response('Acceso denegado a este recurso descargable', {
          status: evalAccess.status,
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }
      const fileRes = await readPrivateFileSafe(DEFAULT_PRIVATE_DIR, activo.ruta_privada);
      if (!fileRes.ok) {
        return new Response('Archivo no disponible', { status: fileRes.status, headers: { 'Cache-Control': 'private, no-store' } });
      }
      const sha = createHash('sha256').update(fileRes.buffer).digest('hex');
      if (activo.sha256 && String(activo.sha256).toLowerCase() !== sha) {
        return new Response('Error de integridad del archivo', { status: 500, headers: { 'Cache-Control': 'private, no-store' } });
      }
      const downloadName = activo.nombre_archivo ? sanitizeFilename(activo.nombre_archivo, fileRes.filename) : fileRes.filename;
      return new Response(new Uint8Array(fileRes.buffer), {
        status: 200,
        headers: {
          'Content-Type': activo.mime_type || fileRes.mimeType || detectMimeType(downloadName),
          'Content-Disposition': `attachment; filename="${downloadName}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
          ETag: `"${sha}"`,
        },
      });
    }

    const requiereMatricula = bloque.requiere_matricula !== false;
    let matriculaEstado: string | null = null;

    if (requiereMatricula && isOperator) {
      matriculaEstado = 'activa';
    } else if (requiereMatricula) {
      if (!session) {
        return new Response('Autenticación requerida para descargar este recurso', { status: 401 });
      }
      const programaDocId = programa?.documentId;
      if (!programaDocId) {
        return new Response('Programa asociado no encontrado', { status: 404 });
      }

      // 5.4: Un fallback por matrícula legacy jamás puede eludir un AccessGrant revocado/expirado/suspendido
      if (migratedRecursoDocId) {
        const gRes = await strapiFetch<Record<string, any>>('concesiones-acceso', {
          filters: {
            recurso: { documentId: { $eq: migratedRecursoDocId } },
            ...(session.subjectKey
              ? { subject_key: { $eq: session.subjectKey } }
              : { estudiante: { documentId: { $eq: session.estudianteDocumentId } } }),
          },
          pagination: { pageSize: 50 },
        });
        const grants = gRes.data || [];
        if (grants.length > 0) {
          const nowMs = Date.now();
          const hasActiveGrant = grants.some(
            (g: any) => g.estado === 'activo' && (!g.expira_at || new Date(g.expira_at).getTime() > nowMs),
          );
          if (!hasActiveGrant) {
            return new Response('Tu concesión de acceso fue revocada o expiró', {
              status: 403,
              headers: { 'Cache-Control': 'private, no-store' },
            });
          }
          matriculaEstado = 'activa';
        }
      }

      if (!matriculaEstado) {
        const matRes = await strapiFetch<Record<string, any>>('matriculas', {
          filters: {
            estudiante: { documentId: { $eq: session.estudianteDocumentId } },
            programa: { documentId: { $eq: programaDocId } },
          },
          pagination: { pageSize: 5 },
        });
        const activeMat = (matRes.data || []).find((m: any) => m.estado === 'activa' || m.estado === 'completada') || matRes.data[0];
        matriculaEstado = activeMat?.estado || null;
      }
    }

    if (!canAccessResource({ requiereMatricula, matriculaEstado })) {
      return new Response('No tienes matrícula activa para este recurso', { status: 403 });
    }

    if (typeof bloque.ruta_privada === 'string' && bloque.ruta_privada.trim()) {
      const result = await readPrivateFileSafe(DEFAULT_PRIVATE_DIR, bloque.ruta_privada);
      if (!result.ok) {
        return new Response(result.error, {
          status: result.status,
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }
      const downloadName = bloque.titulo
        ? sanitizeFilename(`${bloque.titulo}${path.extname(result.filename)}`, result.filename)
        : result.filename;
      return new Response(new Uint8Array(result.buffer), {
        status: 200,
        headers: {
          'Content-Type': result.mimeType || detectMimeType(downloadName),
          'Content-Disposition': `attachment; filename="${downloadName}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    if (bloque.archivo?.url) {
      const fileUrl = String(bloque.archivo.url).startsWith('http')
        ? String(bloque.archivo.url)
        : `${STRAPI_URL}${bloque.archivo.url}`;
      const upstream = await fetch(fileUrl, {
        headers: STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {},
      });
      if (!upstream.ok || !upstream.body) {
        return new Response('Archivo no disponible en origen', { status: 404 });
      }
      const fileName = sanitizeFilename(
        bloque.archivo.name || `${bloque.titulo || 'recurso'}.${bloque.tipo_archivo || 'pdf'}`,
      );
      return new Response(upstream.body, {
        status: 200,
        headers: {
          'Content-Type': upstream.headers.get('content-type') || detectMimeType(fileName),
          'Content-Disposition': `attachment; filename="${fileName}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    return new Response('Este bloque no tiene archivo adjunto todavía', { status: 404 });
  } catch (err: any) {
    return new Response(err?.message || 'Error sirviendo descarga', { status: 500 });
  }
};
