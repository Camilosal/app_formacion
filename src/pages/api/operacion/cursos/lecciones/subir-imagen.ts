import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../../lib/auth';
import { strapiUploadFile } from '../../../../../lib/strapi';

const MAX_IMAGEN_BYTES = 8 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif', '.avif']);

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function getExt(name: string): string {
  const clean = String(name || '').trim().toLowerCase();
  const idx = clean.lastIndexOf('.');
  return idx >= 0 ? clean.slice(idx) : '';
}

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return jsonRes({ ok: false, error: 'Unauthorized' }, 401);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonRes({ ok: false, error: 'Se requiere multipart/form-data.' }, 400);
  }

  const rawFile = form.get('imagen') || form.get('file');
  if (!(rawFile instanceof File) || rawFile.size <= 0) {
    return jsonRes({ ok: false, error: 'Selecciona una imagen válida.' }, 400);
  }

  if (rawFile.size > MAX_IMAGEN_BYTES) {
    return jsonRes({ ok: false, error: 'La imagen supera el límite permitido (8 MB).' }, 400);
  }

  const mime = String(rawFile.type || '').toLowerCase();
  const ext = getExt(rawFile.name);
  if ((mime && !ALLOWED_IMAGE_MIMES.has(mime)) || (!mime && !ALLOWED_EXTENSIONS.has(ext))) {
    return jsonRes({ ok: false, error: 'Formato no permitido. Usa JPG, PNG, WEBP, GIF o AVIF.' }, 400);
  }

  try {
    const uploaded = await strapiUploadFile(rawFile);
    return jsonRes({ ok: true, imagen: uploaded });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error subiendo imagen a Strapi.' }, 500);
  }
};
