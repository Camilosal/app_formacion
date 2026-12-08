import type { APIRoute } from 'astro';
import { requireOperator, opJson } from '../../../../lib/editorial-auth';
import { strapiFetch } from '../../../../lib/strapi';

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  try {
    const estado = url.searchParams.get('estado') || undefined;
    const tipo = url.searchParams.get('tipo') || undefined;
    const res = await strapiFetch('casos-pqr', {
      filters: {
        ...(estado ? { estado } : {}),
        ...(tipo ? { tipo } : {}),
      },
      pagination: { pageSize: Number(url.searchParams.get('pageSize') || 50) },
      sort: 'fecha_radicacion:desc',
    });
    return opJson({ ok: true, data: res.data, meta: res.meta });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error listando casos' }, 500);
  }
};
