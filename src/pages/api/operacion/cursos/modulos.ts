import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { computeReorderSwap, validateAndBuildModuloPayload } from '../../../../lib/cursos-studio-core.mjs';
import { strapiCreate, strapiDelete, strapiFetch, strapiUpdate } from '../../../../lib/strapi';

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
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
  const moduloDocumentId = String(body.moduloDocumentId || body.documentId || '').trim();
  const programaDocumentId = String(body.programaDocumentId || '').trim();

  try {
    if (action === 'create') {
      let nextOrden = body.orden;
      if (!nextOrden && programaDocumentId) {
        const existing = await strapiFetch<Record<string, any>>('modulos', {
          status: 'draft',
          filters: { programa: { documentId: { $eq: programaDocumentId } } },
          fields: ['documentId', 'orden'],
          sort: ['orden:desc'],
          pagination: { pageSize: 1 },
        });
        nextOrden = Number(existing.data?.[0]?.orden || 0) + 1;
      }
      const built = validateAndBuildModuloPayload({ ...body, orden: nextOrden }, false);
      if (!built.ok) return jsonRes({ ok: false, error: built.error }, 400);

      const created = await strapiCreate<Record<string, any>>('modulos', built.data, { status: 'published' });
      return jsonRes({ ok: true, action: 'create', modulo: created.data });
    }

    if (action === 'update') {
      if (!moduloDocumentId) {
        return jsonRes({ ok: false, error: 'moduloDocumentId es obligatorio.' }, 400);
      }
      const built = validateAndBuildModuloPayload(body, true);
      if (!built.ok) return jsonRes({ ok: false, error: built.error }, 400);

      const updated = await strapiUpdate<Record<string, any>>('modulos', moduloDocumentId, built.data, {
        status: 'published',
      });
      return jsonRes({ ok: true, action: 'update', modulo: updated.data });
    }

    if (action === 'reorder') {
      const direction = body.direction === 'up' || body.direction === 'down' ? body.direction : '';
      if (!programaDocumentId || !moduloDocumentId || !direction) {
        return jsonRes({ ok: false, error: 'programaDocumentId, moduloDocumentId y direction son obligatorios.' }, 400);
      }

      const listRes = await strapiFetch<Record<string, any>>('modulos', {
        status: 'draft',
        filters: { programa: { documentId: { $eq: programaDocumentId } } },
        fields: ['documentId', 'orden'],
        sort: ['orden:asc'],
        pagination: { pageSize: 100 },
      });

      const updates = computeReorderSwap(listRes.data || [], moduloDocumentId, direction);
      await Promise.all(
        updates.map((u) => strapiUpdate('modulos', u.documentId, { orden: u.orden }, { status: 'published' })),
      );
      return jsonRes({ ok: true, action: 'reorder', updated: updates.length });
    }

    if (action === 'delete') {
      if (!moduloDocumentId) {
        return jsonRes({ ok: false, error: 'moduloDocumentId es obligatorio.' }, 400);
      }
      await strapiDelete('modulos', moduloDocumentId);
      return jsonRes({ ok: true, action: 'delete', deleted: moduloDocumentId });
    }

    return jsonRes({ ok: false, error: 'Acción no soportada en módulos.' }, 400);
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error gestionando módulo en Strapi.' }, 500);
  }
};
