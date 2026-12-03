import type { APIRoute } from 'astro';

const RESERVAS_API = (process.env.RESERVAS_API_URL || 'http://reservas_app:4326').replace(/\/+$/, '');
const SLUG_RE = /^[a-z0-9-]+$/;

function formatYmd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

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

  const diasRaw = Number(url.searchParams.get('dias') || 45);
  const dias = Number.isFinite(diasRaw) ? Math.max(7, Math.min(90, Math.round(diasRaw))) : 45;

  const manana = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const hastaDate = new Date(manana.getTime() + dias * 24 * 60 * 60 * 1000);
  const desde = formatYmd(manana);
  const hasta = formatYmd(hastaDate);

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
      ? payload.data.filter((s: any) => Number(s?.capacidad_disponible || 0) > 0)
      : [];

    return json({ ok: true, slots });
  } catch (err: any) {
    return json({ ok: false, error: err?.message || 'Error consultando disponibilidad.' }, 502);
  }
};
