import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../lib/kh13-editorial-core.mjs';
import { strapiFetch } from '../../../../lib/strapi';

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;

  try {
    const estado = url.searchParams.get('estado') || undefined;
    const filters: Record<string, any> = {};
    if (estado) {
      filters.estado = { $eq: estado };
    } else {
      filters.estado = { $in: ['en_revision', 'aprobada'] };
    }

    const res = await strapiFetch('revisiones-articulo', {
      filters,
      populate: ['articulo'],
      sort: ['updatedAt:asc'],
      pagination: { pageSize: Number(url.searchParams.get('pageSize') || 100) },
    });

    const revisiones = (res.data || []).map((rev: any) => ({
      documentId: rev.documentId,
      numero: rev.numero,
      estado: rev.estado,
      titulo: rev.titulo || rev.articulo?.titulo || 'Sin título',
      clave: rev.articulo?.clave || null,
      familia: rev.articulo?.familia || null,
      autor: rev.autor,
      aprobador: rev.aprobador || null,
      digest: rev.digest || null,
      es_vigente: rev.es_vigente,
      lock_version: rev.lock_version,
      updatedAt: rev.updatedAt,
      createdAt: rev.createdAt,
    }));

    return opJson({ ok: true, data: revisiones, meta: res.meta });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error listando revisiones' }, 500);
  }
};
