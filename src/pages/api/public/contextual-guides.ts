import type { APIRoute } from 'astro';
import { buildContextualGuidesResponse } from '../../../lib/kh-ecosistema-core.mjs';
import { strapiFetch } from '../../../lib/strapi';

export const GET: APIRoute = async ({ url }) => {
  const marca = (url.searchParams.get('marca') || '').trim();
  const contexto = (url.searchParams.get('contexto') || '').trim();
  const slugs = (url.searchParams.get('slugs') || '').trim();
  const limit = Number(url.searchParams.get('limit') || 6);
  const publicUrl = (process.env.APP_URL || 'https://formacion.iwage.co').replace(/\/+$/, '');

  try {
    const res = await strapiFetch<Record<string, any>>('recursos-conocimiento', {
      status: 'published',
      populate: ['marca'],
      sort: ['titulo:asc'],
      pagination: { pageSize: 100 },
    });

    const guias = buildContextualGuidesResponse(res.data || [], {
      marca,
      contexto,
      slugs,
      limit,
      publicUrl,
    });

    return new Response(
      JSON.stringify({
        ok: true,
        total: guias.length,
        guias,
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'public, max-age=120',
        },
      },
    );
  } catch (err: any) {
    return new Response(
      JSON.stringify({ ok: false, error: err?.message || 'Error consultando guías contextuales' }),
      { status: 500, headers: { 'Content-Type': 'application/json; charset=utf-8' } },
    );
  }
};
