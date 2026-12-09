import type { APIRoute } from 'astro';
import { searchPublicQdrantChunks } from '../../lib/kh-rag-qdrant.ts';
import { loadPublicCatalog } from '../../lib/kh-catalog-loader';
import { filterPublicResources, agruparPorCategoria } from '../../lib/kh-catalog-core.mjs';

export const prerender = false;

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const q = (url.searchParams.get('q') || '').trim();
  const categoria = (url.searchParams.get('categoria') || '').trim();
  const tipo = (url.searchParams.get('tipo') || '').trim();
  const momento = (url.searchParams.get('momento') || '').trim();
  const limit = Math.min(20, Math.max(1, Number(url.searchParams.get('limit') || 12)));

  if (!q) {
    return json({ ok: false, error: 'El parámetro q es requerido.' }, 400);
  }

  // Búsqueda semántica con Qdrant
  const ragResult = await searchPublicQdrantChunks({
    query: q,
    limit: limit * 2, // Pedir más para filtrar y agrupar
  }).catch(() => ({ ok: false, available: false, reason: 'error', neural: false, hits: [] }));

  const ragHits = ragResult.ok && ragResult.available ? ragResult.hits : [];

  // Cargar catálogo para enriquecer resultados
  let allItems: Array<Record<string, any>> = [];
  try {
    const result = await loadPublicCatalog();
    allItems = result.items || [];
  } catch {
    return json({ ok: false, error: 'Catálogo no disponible.' }, 503);
  }

  // Si hay resultados semánticos, usarlos
  if (ragHits.length > 0) {
    // Mapear hits a recursos del catálogo
    const slugToItem = new Map(allItems.map((item) => [item.slug, item]));
    const recursosEncontrados: Array<Record<string, any>> = [];
    const vistos = new Set<string>();

    for (const hit of ragHits) {
      const slug = String(hit.payload?.recurso_slug || '').trim();
      if (!slug || vistos.has(slug)) continue;
      const item = slugToItem.get(slug);
      if (!item) continue;

      // Aplicar filtros
      if (categoria && item.categoria?.slug !== categoria) continue;
      if (tipo && item.tipoRecurso !== tipo) continue;
      if (momento && !item.momentosNecesidad?.includes(momento)) continue;

      vistos.add(slug);
      recursosEncontrados.push({
        ...item,
        score: hit.score,
        rag: true,
      });

      if (recursosEncontrados.length >= limit) break;
    }

    // Agrupar por categoría
    const grupos = agruparPorCategoria(recursosEncontrados);

    return json({
      ok: true,
      tipo: 'semantica',
      query: q,
      total: recursosEncontrados.length,
      neural: ragResult.neural || false,
      grupos,
      recursos: recursosEncontrados,
    });
  }

  // Fallback: búsqueda léxica
  const values = {
    q,
    marca: '',
    categoria,
    tipo,
    subtipo: '',
    modalidad: '',
    acceso: '',
    disponibilidad: '',
    momento,
    contexto: '',
    objetivo: '',
  };

  const filtered = filterPublicResources(allItems, values);
  const grupos = agruparPorCategoria(filtered.slice(0, limit));

  return json({
    ok: true,
    tipo: 'lexica',
    query: q,
    total: filtered.length,
    neural: false,
    grupos,
    recursos: filtered.slice(0, limit),
  });
};
