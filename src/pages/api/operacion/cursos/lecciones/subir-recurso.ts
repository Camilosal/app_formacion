import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../../lib/auth';
import { DEFAULT_PRIVATE_DIR, writePrivateResourceFile } from '../../../../../lib/private-storage.mjs';

const MAX_RECURSO_BYTES = 15 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([
  '.pdf',
  '.dxf',
  '.zip',
  '.xlsx',
  '.csv',
  '.docx',
  '.txt',
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.mp3',
  '.m4a',
]);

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

  const file = form.get('archivo');
  if (!(file instanceof File) || file.size <= 0) {
    return jsonRes({ ok: false, error: 'Selecciona un archivo válido para subir.' }, 400);
  }

  if (file.size > MAX_RECURSO_BYTES) {
    return jsonRes({ ok: false, error: 'El archivo supera el límite permitido (15 MB).' }, 400);
  }

  const ext = getExt(file.name);
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return jsonRes(
      { ok: false, error: `Extensión "${ext || 'desconocida'}" no permitida. Usa PDF, DXF, ZIP, XLSX, CSV, DOCX, TXT, imagen o audio.` },
      400,
    );
  }

  const recursoSlug = String(form.get('recursoSlug') || 'general').trim() || 'general';
  const semver = String(form.get('semver') || '1.0.0').trim() || '1.0.0';

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const saved = await writePrivateResourceFile({
      baseDir: DEFAULT_PRIVATE_DIR,
      recursoSlug,
      semver,
      originalName: file.name || `recurso${ext}`,
      buffer,
    });
    return jsonRes({
      ok: true,
      ruta_privada: saved.rutaPrivada,
      archivo: {
        id: null,
        name: saved.filename,
        ruta_privada: saved.rutaPrivada,
        sizeBytes: saved.sizeBytes,
        sha256: saved.sha256,
        mimeType: saved.mimeType,
        storage: 'private',
      },
    });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error guardando recurso en almacenamiento privado.' }, 500);
  }
};
