import type { APIRoute } from 'astro';
import { getAdminSession, getAdminSessionToken } from '../../../../../lib/auth';
import { resolveLessonStructure } from '../../../../../lib/lesson-structure-core.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../../../lib/portal-auth';
import { DEFAULT_PRIVATE_DIR, detectMimeType, readPrivateFileSafe } from '../../../../../lib/private-storage.mjs';
import { strapiFetch, strapiFetchOne } from '../../../../../lib/strapi';

export const GET: APIRoute = async ({ params, request }) => {
  const leccionId = (params.leccionId || '').trim();
  const itemIndex = Number(params.itemIndex);
  if (!leccionId || !Number.isInteger(itemIndex) || itemIndex < 0) {
    return new Response('Parámetros inválidos', { status: 400 });
  }

  try {
    const cookieHeader = request.headers.get('cookie');
    const operatorSession = await getAdminSession(getAdminSessionToken(cookieHeader));
    const isOperator = Boolean(operatorSession);

    let lecRes = await strapiFetchOne<Record<string, any>>('lecciones', leccionId, {
      status: 'published',
      populate: {
        modulo: { populate: { programa: { fields: ['documentId', 'slug'] } } },
        bloques: { populate: '*' },
      },
    }).catch(() => null);

    if ((!lecRes || !lecRes.data) && isOperator) {
      lecRes = await strapiFetchOne<Record<string, any>>('lecciones', leccionId, {
        status: 'draft',
        populate: {
          modulo: { populate: { programa: { fields: ['documentId', 'slug'] } } },
          bloques: { populate: '*' },
        },
      }).catch(() => null);
    }

    const leccion = lecRes?.data;
    if (!leccion) {
      return new Response('Lección no encontrada', { status: 404 });
    }

    const structure = resolveLessonStructure(leccion);
    const items = Array.isArray(structure?.estaciones?.capsula?.items) ? structure.estaciones.capsula.items : [];
    const item = items[itemIndex] || null;
    if (!item || item.tipo !== 'audio' || item.origen !== 'privado' || !item.ruta_privada) {
      return new Response('Audio privado no encontrado', { status: 404 });
    }

    const session = await getPortalSession(getPortalSessionToken(cookieHeader));
    const programaDocId = leccion.modulo?.programa?.documentId || null;

    let hasAccess = isOperator || Boolean(leccion.es_preview_gratis);
    if (!hasAccess && session?.estudianteDocumentId && programaDocId) {
      const mRes = await strapiFetch<Record<string, any>>('matriculas', {
        filters: {
          estudiante: { documentId: { $eq: session.estudianteDocumentId } },
          programa: { documentId: { $eq: programaDocId } },
        },
        pagination: { pageSize: 5 },
      });
      hasAccess = Boolean((mRes.data || []).find((m: any) => m.estado === 'activa' || m.estado === 'completada'));
    }

    if (!hasAccess) {
      return new Response('Acceso denegado a este audio', {
        status: session ? 403 : 401,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }

    const fileRes = await readPrivateFileSafe(DEFAULT_PRIVATE_DIR, item.ruta_privada);
    if (!fileRes.ok) {
      return new Response('Audio no disponible', {
        status: fileRes.status || 404,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }

    const buf = fileRes.buffer;
    const total = buf.length;
    const mime = detectMimeType(item.nombre_archivo || item.ruta_privada);
    const safeMime = mime.startsWith('audio/') ? mime : 'audio/mpeg';
    const rangeHeader = request.headers.get('range');

    if (rangeHeader && rangeHeader.startsWith('bytes=')) {
      const [startStr, endStr] = rangeHeader.replace(/^bytes=/, '').split('-');
      const start = Math.max(0, Number(startStr) || 0);
      const end = endStr ? Math.min(total - 1, Number(endStr) || total - 1) : total - 1;
      if (start <= end && start < total) {
        const chunk = buf.subarray(start, end + 1);
        return new Response(new Uint8Array(chunk), {
          status: 206,
          headers: {
            'Content-Type': safeMime,
            'Content-Length': String(chunk.length),
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    }

    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        'Content-Type': safeMime,
        'Content-Length': String(total),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (err: any) {
    return new Response(err?.message || 'Error sirviendo audio', { status: 500 });
  }
};
