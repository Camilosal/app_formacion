import type { APIRoute } from 'astro';
import { loadPublicCatalog } from '../../lib/kh-catalog-loader';
import { searchCatalog } from '../../lib/search-engine.mjs';

export const prerender = false;

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=30, stale-while-revalidate=60',
    },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get('q') || '').trim();

  if (q.length < 2) {
    return json({ error: 'La búsqueda requiere al menos 2 caracteres' }, 400);
  }

  let allItems: Array<Record<string, any>> = [];
  try {
    const result = await loadPublicCatalog();
    allItems = result.items || [];
  } catch {
    return json({ error: 'Catálogo no disponible.', results: [], grouped: {}, total: 0 }, 503);
  }

  try {
    const response = searchCatalog(q, allItems);
    return json(response);
  } catch (err) {
    console.error('[buscar] Search failed:', err);
    return json({ error: 'Error en la búsqueda', query: q, results: [], grouped: {}, total: 0 }, 500);
  }
};
