import type { APIRoute } from 'astro';
import { filterPublicResources } from '../../../../lib/kh-catalog-core.mjs';
import { loadPublicCatalog } from '../../../../lib/kh-catalog-loader';

const ALLOWED_ORIGINS = [
  /^https:\/\/([a-z0-9-]+\.)?iwage\.co$/i,
  /^https:\/\/(www\.)?espaciosplus\.com$/i,
  /^https:\/\/(www\.)?camilosaldarriaga\.com$/i,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/i,
  /^http:\/\/localhost(:\d+)?$/i,
];

function corsHeaders(originHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
  };
  if (originHeader && ALLOWED_ORIGINS.some((re) => re.test(originHeader))) {
    headers['Access-Control-Allow-Origin'] = originHeader;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export const GET: APIRoute = async ({ request, url }) => {
  const originHeader = request.headers.get('origin');
  try {
    const { items, facets } = await loadPublicCatalog();
    const filtered = filterPublicResources(items, {
      q: url.searchParams.get('q') || '',
      marca: url.searchParams.get('marca') || '',
      categoria: url.searchParams.get('categoria') || '',
      tipo: url.searchParams.get('tipo') || '',
      modalidad: url.searchParams.get('modalidad') || '',
      acceso: url.searchParams.get('acceso') || '',
      disponibilidad: url.searchParams.get('disponibilidad') || '',
      momento: url.searchParams.get('momento') || '',
      contexto: url.searchParams.get('contexto') || '',
      objetivo: url.searchParams.get('objetivo') || '',
      ayuda: url.searchParams.get('ayuda') || '',
      actor: url.searchParams.get('actor') || '',
      ancla: url.searchParams.get('ancla') || '',
    });

    const limite = Math.max(0, Math.min(50, Number(url.searchParams.get('limit')) || 0));
    const pagina = limite > 0 ? filtered.slice(0, limite) : filtered;

    return new Response(
      JSON.stringify({
        ok: true,
        total: filtered.length,
        totalCatalogo: items.length,
        items: pagina,
        facets,
      }),
      { status: 200, headers: corsHeaders(originHeader) },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || 'Error cargando catálogo público' }),
      { status: 500, headers: corsHeaders(originHeader) },
    );
  }
};
