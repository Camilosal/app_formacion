import type { APIRoute } from 'astro';
import { fetchReservasEcosystemCatalog } from '../../../../lib/kh12-routes-loader';
import { opJson, requireOperator } from '../../../../lib/operacion-recursos-auth';

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;

  const origen = (url.searchParams.get('origen') || '').trim() || undefined;
  const q = (url.searchParams.get('q') || '').trim() || undefined;
  const subgrupo = (url.searchParams.get('subgrupo') || '').trim();

  const res = await fetchReservasEcosystemCatalog({ origen, q });
  const items = subgrupo
    ? res.items.filter((it) => String(it.clasificacion_ecosistema || '') === subgrupo)
    : res.items;

  return opJson({
    ok: res.ok,
    degraded: res.degraded,
    items: items.map((it) => ({
      documentId: it.documentId || null,
      id: it.id || null,
      slug: it.slug,
      nombre: it.nombre,
      origen: it.origen,
      tipo: it.tipo,
      clasificacion_ecosistema: it.clasificacion_ecosistema,
      precio_base: it.precio_base ?? null,
      url_publica: it.url_publica || null,
    })),
  });
};
