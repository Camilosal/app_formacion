import type { APIRoute } from 'astro';
import { getAdminSession, getAdminSessionToken } from '../../../../lib/auth';
import { canAccessEvidencia } from '../../../../lib/evidencias-acl.mjs';
import { getPortalSession, getPortalSessionToken } from '../../../../lib/portal-auth';
import { DEFAULT_PRIVATE_DIR, detectMimeType, readPrivateFileSafe, sanitizeFilename } from '../../../../lib/private-storage.mjs';
import { strapiFetchOne } from '../../../../lib/strapi';

const STRAPI_URL = (process.env.STRAPI_URL || 'http://formacion_strapi:1337').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || '').trim();

export const GET: APIRoute = async ({ params, request }) => {
  const entregaId = (params.entregaId || '').trim();
  if (!entregaId) {
    return new Response('ID de entrega requerido', {
      status: 400,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  const cookieHeader = request.headers.get('cookie');
  const [portalSession, operatorSession] = await Promise.all([
    getPortalSession(getPortalSessionToken(cookieHeader)),
    getAdminSession(getAdminSessionToken(cookieHeader)),
  ]);

  if (!portalSession && !operatorSession) {
    return new Response('Autenticación requerida para acceder a la evidencia.', {
      status: 401,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }

  try {
    const entRes = await strapiFetchOne<Record<string, any>>('entregas-practicas', entregaId, {
      populate: {
        matricula: {
          populate: {
            estudiante: true,
            programa: { populate: ['marca'] },
          },
        },
        archivo: true,
      },
    }).catch(() => null);

    const entrega = entRes?.data || null;
    if (!entrega) {
      return new Response('Entrega práctica no encontrada', {
        status: 404,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }

    const acl = canAccessEvidencia({ entrega, portalSession, operatorSession });
    if (!acl.allowed) {
      return new Response('No tienes permisos para acceder a esta evidencia.', {
        status: acl.status,
        headers: { 'Cache-Control': 'private, no-store' },
      });
    }

    if (typeof entrega.archivo_privado_ruta === 'string' && entrega.archivo_privado_ruta.trim()) {
      const readRes = await readPrivateFileSafe(DEFAULT_PRIVATE_DIR, entrega.archivo_privado_ruta);
      if (!readRes.ok) {
        return new Response(readRes.error, {
          status: readRes.status,
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }
      const downloadName = sanitizeFilename(entrega.archivo_privado_nombre || readRes.filename, readRes.filename);
      const contentType = entrega.archivo_privado_mime || readRes.mimeType || detectMimeType(downloadName);
      return new Response(new Uint8Array(readRes.buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${downloadName}"`,
          'Cache-Control': 'private, no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    if (entrega.archivo?.url) {
      const fileUrl = String(entrega.archivo.url).startsWith('http')
        ? String(entrega.archivo.url)
        : `${STRAPI_URL}${entrega.archivo.url}`;
      const upstream = await fetch(fileUrl, {
        headers: STRAPI_TOKEN ? { Authorization: `Bearer ${STRAPI_TOKEN}` } : {},
      });
      if (!upstream.ok || !upstream.body) {
        return new Response('Archivo no disponible en origen', {
          status: 404,
          headers: { 'Cache-Control': 'private, no-store' },
        });
      }
      const fileName = sanitizeFilename(entrega.archivo.name || 'evidencia.bin');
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

    return new Response('Esta entrega no tiene archivo adjunto.', {
      status: 404,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (err: any) {
    return new Response(err?.message || 'Error sirviendo evidencia privada', {
      status: 500,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  }
};
