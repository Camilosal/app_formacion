import { resolveBioCorralSchoolSlug } from '../../../../lib/biocorral-brand';
import type { APIRoute } from 'astro';
import { loadPublicResourceDetail } from '../../../../lib/kh-catalog-loader';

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

export const GET: APIRoute = async ({ params, request }) => {
  const originHeader = request.headers.get('origin');
  const slug = resolveBioCorralSchoolSlug(String(params.slug || '').trim());
  if (!slug) {
    return new Response(JSON.stringify({ ok: false, error: 'slug requerido' }), {
      status: 400,
      headers: corsHeaders(originHeader),
    });
  }

  try {
    const detail = await loadPublicResourceDetail(slug, { allowDraft: false });
    if (!detail) {
      return new Response(JSON.stringify({ ok: false, error: 'Recurso no encontrado', code: 'not_found' }), {
        status: 404,
        headers: corsHeaders(originHeader),
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        recurso: detail.recurso,
        activos: detail.activosDetalle.map(({ downloadUrl: _dl, ...safe }) => safe),
      }),
      { status: 200, headers: corsHeaders(originHeader) },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || 'Error consultando recurso' }),
      { status: 500, headers: corsHeaders(originHeader) },
    );
  }
};
