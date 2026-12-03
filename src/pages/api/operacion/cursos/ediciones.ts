import type { APIRoute } from 'astro';
import { getAdminSessionToken, validateAdminSession } from '../../../../lib/auth';
import { validateAndBuildEdicionPayload } from '../../../../lib/cursos-studio-core.mjs';
import { resolveReservasRecursoSlug, syncProgramaToReservas } from '../../../../lib/reservas-sync';
import { strapiCreate, strapiDelete, strapiFetch, strapiFetchOne, strapiUpdate } from '../../../../lib/strapi';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');

function jsonRes(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

async function findCodigoOwner(codigo: string): Promise<string | null> {
  const [pubRes, draftRes] = await Promise.all([
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      filters: { codigo: { $eq: codigo } },
      fields: ['documentId', 'codigo'],
      pagination: { pageSize: 1 },
    }),
    strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'draft',
      filters: { codigo: { $eq: codigo } },
      fields: ['documentId', 'codigo'],
      pagination: { pageSize: 1 },
    }),
  ]);
  const hit = pubRes.data?.[0] || draftRes.data?.[0] || null;
  return hit?.documentId || null;
}

async function loadPrograma(programaDocumentId: string): Promise<Record<string, any> | null> {
  const pub = await strapiFetchOne<Record<string, any>>('programas', programaDocumentId, {
    status: 'published',
    populate: ['marca'],
  }).catch(() => null);
  if (pub?.data) return pub.data;

  const draft = await strapiFetchOne<Record<string, any>>('programas', programaDocumentId, {
    status: 'draft',
    populate: ['marca'],
  }).catch(() => null);
  return draft?.data || null;
}

async function fetchLiveAvailability(recursoSlug: string): Promise<{ slotsDisponibles: number; cuposTotales: number }> {
  try {
    const manana = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const hasta = new Date(manana.getTime() + 45 * 24 * 60 * 60 * 1000);
    const desdeStr = manana.toISOString().slice(0, 10);
    const hastaStr = hasta.toISOString().slice(0, 10);
    const res = await fetch(
      `${RESERVAS_API}/api/disponibilidad?recurso=${encodeURIComponent(recursoSlug)}&desde=${desdeStr}&hasta=${hastaStr}`,
      { signal: AbortSignal.timeout(5000) },
    );
    if (!res.ok) return { slotsDisponibles: 0, cuposTotales: 0 };
    const payload = await res.json().catch(() => ({}));
    const rawSlots = Array.isArray(payload?.data) ? payload.data : [];
    const active = rawSlots.filter((s: any) => Number(s?.capacidad_disponible || 0) > 0);
    const cuposTotales = active.reduce((acc: number, s: any) => acc + Number(s?.capacidad_disponible || 0), 0);
    return { slotsDisponibles: active.length, cuposTotales };
  } catch {
    return { slotsDisponibles: 0, cuposTotales: 0 };
  }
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
  const programaDocumentId = String(body.programaDocumentId || '').trim();
  const edicionDocumentId = String(body.edicionDocumentId || body.documentId || '').trim();
  const syncReservas = body.syncReservas === true || body.syncReservas === 'true';

  try {
    if (action === 'create') {
      const built = validateAndBuildEdicionPayload(body, false);
      if (!built.ok) return jsonRes({ ok: false, error: built.error }, 400);

      const owner = await findCodigoOwner(String(built.data.codigo));
      if (owner) {
        return jsonRes({ ok: false, error: `Ya existe otra edición con el código "${built.data.codigo}".` }, 409);
      }

      const created = await strapiCreate<Record<string, any>>('ediciones-cohortes', built.data, { status: 'published' });
      let syncResult: Record<string, any> | null = null;
      if (syncReservas && programaDocumentId) {
        const programa = await loadPrograma(programaDocumentId);
        if (programa) {
          syncResult = await syncProgramaToReservas(programa, created.data);
        }
      }

      return jsonRes({ ok: true, action: 'create', edicion: created.data, syncResult });
    }

    if (action === 'update') {
      if (!edicionDocumentId) {
        return jsonRes({ ok: false, error: 'edicionDocumentId es obligatorio.' }, 400);
      }
      const built = validateAndBuildEdicionPayload(body, true);
      if (!built.ok) return jsonRes({ ok: false, error: built.error }, 400);

      const owner = await findCodigoOwner(String(built.data.codigo));
      if (owner && owner !== edicionDocumentId) {
        return jsonRes({ ok: false, error: `Ya existe otra edición con el código "${built.data.codigo}".` }, 409);
      }

      const updated = await strapiUpdate<Record<string, any>>('ediciones-cohortes', edicionDocumentId, built.data, {
        status: 'published',
      });

      let syncResult: Record<string, any> | null = null;
      if (syncReservas && programaDocumentId) {
        const programa = await loadPrograma(programaDocumentId);
        if (programa) {
          syncResult = await syncProgramaToReservas(programa, updated.data);
        }
      }

      return jsonRes({ ok: true, action: 'update', edicion: updated.data, syncResult });
    }

    if (action === 'sync') {
      if (!programaDocumentId) {
        return jsonRes({ ok: false, error: 'programaDocumentId es obligatorio para sincronizar.' }, 400);
      }
      const programa = await loadPrograma(programaDocumentId);
      if (!programa) {
        return jsonRes({ ok: false, error: 'Programa no encontrado en Strapi.' }, 404);
      }

      let edicion: Record<string, any> | null = null;
      if (edicionDocumentId) {
        const edRes = await strapiFetchOne<Record<string, any>>('ediciones-cohortes', edicionDocumentId, {
          status: 'published',
        }).catch(() => null);
        edicion = edRes?.data || null;
        if (!edicion) {
          return jsonRes({ ok: false, error: 'Edición no encontrada para sincronizar.' }, 404);
        }
      }

      const syncResult = await syncProgramaToReservas(programa, edicion);
      const recursoSlug = resolveReservasRecursoSlug(programa, edicion);
      const availability = await fetchLiveAvailability(recursoSlug);

      return jsonRes({
        ok: true,
        action: 'sync',
        syncResult,
        recursoSlug,
        slotsDisponibles: availability.slotsDisponibles,
        cuposTotales: availability.cuposTotales,
      });
    }

    if (action === 'delete') {
      if (!edicionDocumentId) {
        return jsonRes({ ok: false, error: 'edicionDocumentId es obligatorio para eliminar.' }, 400);
      }
      await strapiDelete('ediciones-cohortes', edicionDocumentId);
      return jsonRes({ ok: true, action: 'delete', deleted: edicionDocumentId });
    }

    return jsonRes({ ok: false, error: 'Acción no soportada en ediciones.' }, 400);
  } catch (err: any) {
    return jsonRes({ ok: false, error: err?.message || 'Error gestionando edición / sincronización.' }, 500);
  }
};
