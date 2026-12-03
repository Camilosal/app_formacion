import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { validateAndBuildProgramaPayload } from '../../../../lib/cursos-studio-core.mjs';
import { strapiCreate, strapiDelete, strapiFetch, strapiUpdate, strapiUploadFile } from '../../../../lib/strapi';

const MAX_PORTADA_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function findSlugOwner(slug: string): Promise<string | null> {
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('programas', {
      status: 'published',
      filters: { slug: { $eq: slug } },
      fields: ['documentId', 'slug'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('programas', {
      status: 'draft',
      filters: { slug: { $eq: slug } },
      fields: ['documentId', 'slug'],
      pagination: { pageSize: 1 },
    }),
  ]);
  const hit = pubRes.data?.[0] || draftRes.data?.[0] || null;
  return hit?.documentId || null;
}

export const POST: APIRoute = async ({ request }) => {
  const adminToken = getAdminSessionToken(request.headers.get('cookie'));
  if (!(await validateAdminSession(adminToken))) {
    return jsonRes({ ok: false, error: 'Unauthorized' }, 401);
  }

  const contentType = (request.headers.get('content-type') || '').toLowerCase();
  let raw: Record<string, any> = {};
  let portadaFile: File | null = null;

  try {
    if (contentType.includes('multipart/form-data')) {
      const form = await request.formData();
      for (const [key, val] of form.entries()) {
        if (val instanceof File) {
          if (key === 'portada' && val.size > 0) {
            portadaFile = val;
          }
        } else {
          raw[key] = val;
        }
      }
      // Checkboxes omitidos en FormData llegan undefined -> false explícito
      raw.requiere_pago = form.has('requiere_pago')
        ? form.get('requiere_pago') === 'true' || form.get('requiere_pago') === 'on'
        : false;
      raw.certificable = form.has('certificable')
        ? form.get('certificable') === 'true' || form.get('certificable') === 'on'
        : false;
      raw.requiereAsistencia = form.has('requiereAsistencia')
        ? form.get('requiereAsistencia') === 'true' || form.get('requiereAsistencia') === 'on'
        : false;
      raw.requierePracticaAprobada = form.has('requierePracticaAprobada')
        ? form.get('requierePracticaAprobada') === 'true' || form.get('requierePracticaAprobada') === 'on'
        : false;
      raw.requiereRubrica4N = form.has('requiereRubrica4N')
        ? form.get('requiereRubrica4N') === 'true' || form.get('requiereRubrica4N') === 'on'
        : false;
      raw.requiereReflexionMetacognitiva = form.has('requiereReflexionMetacognitiva')
        ? form.get('requiereReflexionMetacognitiva') === 'true' || form.get('requiereReflexionMetacognitiva') === 'on'
        : false;
    } else {
      raw = await request.json();
    }
  } catch {
    return jsonRes({ ok: false, error: 'Formato de petición inválido.' }, 400);
  }

  const action = String(raw.action || (raw.documentId ? 'update' : 'create')).trim();
  const documentId = String(raw.documentId || '').trim();

  if (action === 'delete') {
    if (!documentId) {
      return jsonRes({ ok: false, error: 'documentId es obligatorio para eliminar.' }, 400);
    }
    try {
      await strapiDelete('programas', documentId);
      return jsonRes({ ok: true, deleted: documentId });
    } catch (err: any) {
      return jsonRes({ ok: false, error: err?.message || 'No se pudo eliminar el curso.' }, 500);
    }
  }

  let portadaId: number | undefined;
  if (portadaFile) {
    if (portadaFile.size > MAX_PORTADA_BYTES) {
      return jsonRes({ ok: false, error: 'La imagen de portada supera el máximo permitido (5 MB).' }, 400);
    }
    const mime = String(portadaFile.type || '').toLowerCase();
    if (mime && !ALLOWED_IMAGE_MIMES.has(mime)) {
      return jsonRes({ ok: false, error: 'Formato de portada no permitido. Usa JPG, PNG, WEBP o AVIF.' }, 400);
    }
    try {
      const uploaded = await strapiUploadFile(portadaFile);
      portadaId = uploaded.id;
    } catch (err: any) {
      return jsonRes({ ok: false, error: err?.message || 'Error subiendo imagen de portada.' }, 500);
    }
  }

  const built = validateAndBuildProgramaPayload({
    ...raw,
    ...(portadaId ? { portadaId } : {}),
  });
  if (!built.ok) {
    return jsonRes({ ok: false, error: built.error }, 400);
  }

  try {
    const slugOwner = await findSlugOwner(String(built.data.slug));
    if (slugOwner && slugOwner !== documentId) {
      return jsonRes({ ok: false, error: `Ya existe otro curso con el slug "${built.data.slug}".` }, 409);
    }

    if (action === 'create') {
      const res = await strapiCreate<Record<string, any>>('programas', built.data, { status: built.publishStatus });
      return jsonRes({ ok: true, action: 'create', programa: res.data, publishStatus: built.publishStatus });
    }

    if (!documentId) {
      return jsonRes({ ok: false, error: 'documentId es obligatorio para actualizar el curso.' }, 400);
    }

    const res = await strapiUpdate<Record<string, any>>('programas', documentId, built.data, {
      status: built.publishStatus,
    });
    return jsonRes({ ok: true, action: 'update', programa: res.data, publishStatus: built.publishStatus });
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error guardando el curso en Strapi.' }, 500);
  }
};
