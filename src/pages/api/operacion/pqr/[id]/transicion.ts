import type { APIRoute } from 'astro';
import { requireOperator, opJson, assertArticleCapability } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../../lib/kh13-editorial-core.mjs';
import { transicionarEstado, ESTADOS_CASO } from '../../../../../lib/kh13-pqr-core.mjs';
import { strapiUpdate, strapiFetch } from '../../../../../lib/strapi';

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.APPROVE);
  if (denied) return denied;

  const id = params.id;
  if (!id) return opJson({ ok: false, error: 'id requerido' }, 400);

  let body: any;
  try {
    body = await request.json();
  } catch {
    return opJson({ ok: false, error: 'JSON inválido' }, 400);
  }

  const { estado_destino, resolucion } = body;
  if (!estado_destino || !ESTADOS_CASO[estado_destino]) {
    return opJson({ ok: false, error: 'estado_destino no válido' }, 400);
  }

  try {
    const actual = await strapiFetch(`casos-pqr/${id}`, {});
    if (!actual.data) return opJson({ ok: false, error: 'caso no encontrado' }, 404);

    const estadoActual = actual.data.estado;
    transicionarEstado(estadoActual, estado_destino);

    const update: any = { estado: estado_destino };
    const eventos = [...(actual.data.eventos_json || [])];
    eventos.push({
      tipo: 'transicion',
      fecha: new Date().toISOString(),
      de: estadoActual,
      a: estado_destino,
      usuario: auth.session.username,
    });

    if (estado_destino === 'resuelto') {
      update.fecha_resolucion = new Date().toISOString();
      update.resolucion = resolucion || null;
      eventos.push({ tipo: 'resolucion', fecha: update.fecha_resolucion, resolucion: resolucion || null });
    }
    if (estado_destino === 'cerrado') {
      update.fecha_cierre = new Date().toISOString();
      eventos.push({ tipo: 'cierre', fecha: update.fecha_cierre });
    }

    update.eventos_json = eventos;
    await strapiUpdate(`casos-pqr/${id}`, { data: update });

    return opJson({ ok: true, estado: estado_destino, eventos });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error transicionando caso' }, 500);
  }
};
