import type { APIRoute } from 'astro';
import {
  TIPOS_CASO, generarRadicado, validarInputCaso, clasificarCaso, calcularPlazo,
} from '../../../lib/kh13-pqr-core.mjs';
import { strapiCreate } from '../../../lib/strapi';

export const POST: APIRoute = async ({ request }) => {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'JSON inválido' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const validacion = validarInputCaso(body);
  if (!validacion.valido) {
    return new Response(JSON.stringify({ ok: false, error: 'validacion', detalles: validacion.errores }), {
      status: 400,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }

  const tipo = clasificarCaso(body.tipo);
  const ahora = new Date();
  const radicado = generarRadicado(ahora);
  const fechaLimite = calcularPlazo(ahora, tipo.plazo_dias_habiles);

  try {
    const res = await strapiCreate('casos-pqr', {
      data: {
        radicado,
        tipo: body.tipo,
        estado: 'radicado',
        canal: 'formulario_web',
        nombre: body.nombre.trim(),
        email: body.email.trim().toLowerCase(),
        telefono: body.telefono?.trim() || null,
        descripcion: body.descripcion.trim(),
        orden_id: body.orden_id || null,
        reserva_id: body.reserva_id || null,
        es_legal: tipo.es_legal,
        fecha_radicacion: ahora.toISOString(),
        fecha_limite: fechaLimite.toISOString(),
        eventos_json: [{ tipo: 'radicacion', fecha: ahora.toISOString(), canal: 'formulario_web' }],
      },
    });

    return new Response(JSON.stringify({
      ok: true,
      radicado,
      fecha_limite: fechaLimite.toISOString(),
      plazo_dias_habiles: tipo.plazo_dias_habiles,
      es_legal: tipo.es_legal,
    }), {
      status: 201,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Error radicando caso' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
