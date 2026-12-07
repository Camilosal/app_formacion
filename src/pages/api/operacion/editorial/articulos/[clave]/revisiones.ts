import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, buildNuevaRevision, buildAuditEntry } from '../../../../../../lib/kh13-editorial-core.mjs';
import { strapiCreate, strapiFetch } from '../../../../../../lib/strapi';

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  const clave = String(params.clave || '').trim().toUpperCase();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  try {
    const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
    const art: any = arts.data?.[0];
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    // Secuencia por MÁXIMO, no por conteo: la lista trae página de 50 y el conteo
    // reproduciría un numero ya usado (unique (articulo, numero), spec §2.2).
    const ultimas = await strapiFetch('revisiones-articulo', {
      filters: { articulo_document_id: art.documentId },
      sort: 'numero:desc',
      pagination: { page: 1, pageSize: 1 },
    });
    const numero = (Number(ultimas.data?.[0]?.numero) || 0) + 1;
    const built = buildNuevaRevision({
      articuloClave: clave, numero, titulo: body.titulo || art.titulo,
      resumen: body.resumen, cuerpo: body.cuerpo, autorUsername: auth.session.username,
    });
    if (!built.ok) return opJson({ ok: false, error: built.error }, built.status);
    const created = await strapiCreate('revisiones-articulo', {
      ...built.data, articulo: art.documentId, articulo_document_id: art.documentId,
      fuentes_json: body.fuentes_json || null,
    });
    await strapiCreate('registros-editoriales', buildAuditEntry({
      accion: 'creacion_revision', actorUsername: auth.session.username,
      actorRole: auth.session.role, clave, estadoAnterior: null, estadoNuevo: 'borrador',
      motivo: body.motivo || null, metadata: { numero, lock_version: 0 },
    }));
    return opJson({ ok: true, data: created.data }, 201);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error creando revisión' }, 500);
  }
};
