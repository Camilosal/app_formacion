import type { APIRoute } from 'astro';
import { isEntregaFilePubliclyAuthorized } from '../../../../../lib/kh-portfolio-core.mjs';
import { DEFAULT_PRIVATE_DIR, detectMimeType, readPrivateFileSafe, sanitizeFilename } from '../../../../../lib/private-storage.mjs';
import { strapiFetchOne } from '../../../../../lib/strapi';

const STRAPI_URL = (process.env.STRAPI_URL || 'http://formacion_strapi:1337').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || '').trim();

export const GET: APIRoute = async ({ params }) => {
  const entregaId = (params.entregaId || '').trim();
  if (!entregaId) {
    return new Response('ID de entrega requerido', {
      status: 400,
      headers: { 'Cache-Control': 'no-store' },
    });
  }

  try {
    const entRes = await strapiFetchOne<Record<string, any>>('entregas-practicas', entregaId, {
      populate: ['archivo'],
    }).catch(() => null);
    const entrega = entRes?.data || null;
    if (!entrega) {
      return new Response('Evidencia no encontrada', {
        status: 404,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    if (!isEntregaFilePubliclyAuthorized(entrega)) {
      return new Response('Esta evidencia es privada o su consentimiento público fue revocado.', {
        status: 403,
        headers: { 'Cache-Control': 'no-store' },
      });
    }

    if (typeof entrega.archivo_privado_ruta === 'string' && entrega.archivo_privado_ruta.trim()) {
      const readRes = await readPrivateFileSafe(DEFAULT_PRIVATE_DIR, entrega.archivo_privado_ruta);
      if (!readRes.ok) {
        return new Response(readRes.error, {
          status: readRes.status,
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      const fileName = sanitizeFilename(entrega.archivo_privado_nombre || readRes.filename, readRes.filename);
      const mime = entrega.archivo_privado_mime || readRes.mimeType || detectMimeType(fileName);
      return new Response(new Uint8Array(readRes.buffer), {
        status: 200,
        headers: {
          'Content-Type': mime,
          'Content-Disposition': `inline; filename="${fileName}"`,
          'Cache-Control': 'no-store',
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
        return new Response('Archivo no disponible', {
          status: 404,
          headers: { 'Cache-Control': 'no-store' },
        });
      }
      const fileName = sanitizeFilename(entrega.archivo.name || 'evidencia.bin');
      return new Response(upstream.body, {
        status: 200,
        headers: {
          'Content-Type': upstream.headers.get('content-type') || detectMimeType(fileName),
          'Content-Disposition': `inline; filename="${fileName}"`,
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff',
        },
      });
    }

    return new Response('Sin archivo adjunto', {
      status: 404,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch (err: any) {
    return new Response(err?.message || 'Error sirviendo evidencia pública', {
      status: 500,
      headers: { 'Cache-Control': 'no-store' },
    });
  }
};
