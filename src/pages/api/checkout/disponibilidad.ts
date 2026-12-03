import type { APIRoute } from 'astro';
import { resolveEditionAvailabilityRange } from '../../../lib/kh-events-core.mjs';
import { strapiFetch } from '../../../lib/strapi';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
const SLUG_RE = /^[a-z0-9-]+$/;

export const GET: APIRoute = async ({ url }) => {
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  const recurso = (url.searchParams.get('recurso') || '').trim().toLowerCase();
  if (!recurso || !SLUG_RE.test(recurso)) {
    return json({ ok: false, error: 'Parámetro recurso inválido o ausente.' }, 400);
  }

  const edicionCodigo = (url.searchParams.get('edicion') || '').trim();
  const diasRaw = Number(url.searchParams.get('dias') || 60);
  const dias = Number.isFinite(diasRaw) ? Math.max(7, Math.min(120, Math.round(diasRaw))) : 60;

  let edicion: Record<string, any> | null = null;
  try {
    const filters = edicionCodigo
      ? { codigo: { $eq: edicionCodigo } }
      : { reservas_recurso_slug: { $eq: recurso } };
    const edRes = await strapiFetch<Record<string, any>>('ediciones-cohortes', {
      status: 'published',
      filters,
      fields: ['codigo', 'fecha_inicio', 'fecha_fin', 'reservas_recurso_slug', 'estado'],
      pagination: { pageSize: 1 },
    }).catch(() => ({ data: [] }));
    edicion = edRes.data?.[0] || null;
  } catch {
    edicion = null;
  }

  const range = resolveEditionAvailabilityRange(edicion, dias);
  const desde = range.desde;
  const hasta = range.hasta;

  try {
    const res = await fetch(
      `${RESERVAS_API}/api/disponibilidad?recurso=${encodeURIComponent(recurso)}&desde=${desde}&hasta=${hasta}`,
      { signal: AbortSignal.timeout(8000) },
    );
    const payload = await res.json().catch(() => ({}));
    if (!res.ok) {
      return json({ ok: false, error: payload?.error || 'No se pudo consultar la disponibilidad.' }, res.status);
    }

    const slots = Array.isArray(payload?.data)
      ? payload.data.filter((s: any) => {
          if (Number(s?.capacidad_disponible || 0) <= 0) return false;
          if (range.fromEdition && s?.fecha) {
            return String(s.fecha) >= desde && String(s.fecha) <= hasta;
          }
          return true;
        })
      : [];

    return json({ ok: true, desde, hasta, fromEdition: range.fromEdition, slots });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando disponibilidad.' }, 502);
  }
};
