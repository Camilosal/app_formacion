import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { computeReorderSwap, validateAndBuildLeccionPayload } from '../../../../lib/cursos-studio-core.mjs';
import { strapiCreate, strapiDelete, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function findLeccionSlugOwner(slug: string): Promise<string | null> {
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('lecciones', {
      status: 'published',
      filters: { slug: { $eq: slug } },
      fields: ['documentId', 'slug'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('lecciones', {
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

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return jsonRes({ ok: false, error: 'JSON inválido.' }, 400);
  }

  const action = String(body.action || '').trim();
  const leccionDocumentId = String(body.leccionDocumentId || body.documentId || '').trim();
  const moduloDocumentId = String(body.moduloDocumentId || '').trim();

  try {
    if (action === 'create') {
      let nextOrden = body.orden;
      if (!nextOrden && moduloDocumentId) {
        const existing = await strapiFetch<Record<string, any>>('lecciones', {
          status: 'draft',
          filters: { modulo: { documentId: { $eq: moduloDocumentId } } },
          fields: ['documentId', 'orden'],
          sort: ['orden:desc'],
          pagination: { pageSize: 1 },
        });
        nextOrden = Number(existing.data?.[0]?.orden || 0) + 1;
      }

      const built = validateAndBuildLeccionPayload({ ...body, orden: nextOrden }, false);
      if (!built.ok) return jsonRes({ ok: false, error: built.error }, 400);

      let slugCandidate = String(built.data.slug);
      const owner = await findLeccionSlugOwner(slugCandidate);
      if (owner) {
        if (body.slug) {
          return jsonRes({ ok: false, error: `Ya existe otra lección con el slug "${slugCandidate}".` }, 409);
        }
        slugCandidate = `${slugCandidate}-${Date.now().toString().slice(-4)}`.slice(0, 110);
        built.data.slug = slugCandidate;
      }

      const created = await strapiCreate<Record<string, any>>('lecciones', built.data, { status: 'published' });
      return jsonRes({ ok: true, action: 'create', leccion: created.data });
    }

    if (action === 'update') {
      if (!leccionDocumentId) {
        return jsonRes({ ok: false, error: 'leccionDocumentId es obligatorio.' }, 400);
      }
      const built = validateAndBuildLeccionPayload(body, true);
      if (!built.ok) return jsonRes({ ok: false, error: built.error }, 400);

      const owner = await findLeccionSlugOwner(String(built.data.slug));
      if (owner && owner !== leccionDocumentId) {
        return jsonRes({ ok: false, error: `Ya existe otra lección con el slug "${built.data.slug}".` }, 409);
      }

      const updated = await strapiUpdate<Record<string, any>>('lecciones', leccionDocumentId, built.data, {
        status: 'published',
      });
      return jsonRes({ ok: true, action: 'update', leccion: updated.data });
    }

    if (action === 'reorder') {
      const direction = body.direction === 'up' || body.direction === 'down' ? body.direction : '';
      if (!moduloDocumentId || !leccionDocumentId || !direction) {
        return jsonRes({ ok: false, error: 'moduloDocumentId, leccionDocumentId y direction son obligatorios.' }, 400);
      }

      const listRes = await strapiFetch<Record<string, any>>('lecciones', {
        status: 'draft',
        filters: { modulo: { documentId: { $eq: moduloDocumentId } } },
        fields: ['documentId', 'orden'],
        sort: ['orden:asc'],
        pagination: { pageSize: 200 },
      });

      const updates = computeReorderSwap(listRes.data || [], leccionDocumentId, direction);
      await Promise.all(
        updates.map((u) => strapiUpdate('lecciones', u.documentId, { orden: u.orden }, { status: 'published' })),
      );
      return jsonRes({ ok: true, action: 'reorder', updated: updates.length });
    }

    if (action === 'delete') {
      if (!leccionDocumentId) {
        return jsonRes({ ok: false, error: 'leccionDocumentId es obligatorio.' }, 400);
      }
      await strapiDelete('lecciones', leccionDocumentId);
      return jsonRes({ ok: true, action: 'delete', deleted: leccionDocumentId });
    }

    return jsonRes({ ok: false, error: 'Acción no soportada en lecciones.' }, 400);
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error gestionando lección en Strapi.' }, 500);
  }
};
