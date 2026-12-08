import type { APIRoute } from 'astro';
import { strapiFetch } from '../../../lib/strapi';

export const GET: APIRoute = async ({ params }) => {
  const radicado = params.radicado;
  if (!radicado || !/^PQR-\d{4}-\d{5}$/.test(radicado)) {
    return new Response(JSON.stringify({ ok: false, error: 'radicado_invalido' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  try {
    const res = await strapiFetch('casos-pqr', {
      filters: { radicado },
      pagination: { pageSize: 1 },
    });

    if (!res.data || res.data.length === 0) {
      return new Response(JSON.stringify({ ok: false, error: 'no_encontrado' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const caso = res.data[0];
    return new Response(JSON.stringify({
      ok: true,
      radicado: caso.radicado,
      tipo: caso.tipo,
      estado: caso.estado,
      fecha_radicacion: caso.fecha_radicacion,
      fecha_limite: caso.fecha_limite,
      fecha_resolucion: caso.fecha_resolucion,
      fecha_cierre: caso.fecha_cierre,
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Error consultando caso' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
