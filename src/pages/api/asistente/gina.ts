import type { APIRoute } from 'astro';
import { cargarCorpusGina } from '../../../lib/gina-corpus.mjs';
import { responderGina } from '../../../lib/gina-responder.mjs';
import { searchPublicQdrantChunks } from '../../../lib/kh-rag-qdrant.ts';

export const prerender = false;

const LONGITUD_MAXIMA = 300;

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=30, stale-while-revalidate=120',
    },
  });
}

function extraerQuery({ request, url }: { request: Request; url: URL }): string {
  const porQuery = url.searchParams.get('q') || url.searchParams.get('query') || '';
  if (porQuery.trim()) return porQuery.trim().slice(0, LONGITUD_MAXIMA);
  return '';
}

function extraerPagina({ request, url }: { request: Request; url: URL }): string {
  return url.searchParams.get('pagina') || request.headers.get('x-page-path') || '';
}

function extraerContexto(request: Request): { momento?: string; historial?: string[] } {
  const ctx: { momento?: string; historial?: string[] } = {};
  const momento = request.headers.get('x-gina-momento');
  if (momento) ctx.momento = momento;
  const historial = request.headers.get('x-gina-historial');
  if (historial) {
    try {
      ctx.historial = JSON.parse(historial);
    } catch {
      // ignorar
    }
  }
  return ctx;
}

async function responder(query: string, pagina: string, contexto: { momento?: string; historial?: string[] }): Promise<Response> {
  // Ejecutar búsqueda léxica (corpus) y vectorial (Qdrant) en paralelo
  const [corpus, ragResult] = await Promise.all([
    cargarCorpusGina().catch(() => []),
    searchPublicQdrantChunks({ query, limit: 5 }).catch(() => ({ ok: false, available: false, reason: 'error', neural: false, hits: [] })),
  ]);

  const ragHits = ragResult.ok && ragResult.available ? ragResult.hits : [];

  const resultado = responderGina({
    pregunta: query,
    corpus,
    contexto: { pagina, ...contexto },
    ragHits,
    ragNeural: ragResult.neural || false,
  });

  return json({
    ok: true,
    tipo: resultado.tipo,
    ...(resultado.tipo === 'abstencion' ? { motivo: resultado.motivo } : {}),
    texto: resultado.texto,
    citas: resultado.citas,
    followUps: resultado.followUps,
    navegacion: resultado.navegacion,
    escalamiento: resultado.escalamiento,
    total_corpus: corpus.length,
    rag_disponible: ragResult.available,
    rag_hits: ragHits.length,
    rag_neural: ragResult.neural || false,
  });
}

export const GET: APIRoute = async (context) => {
  const query = extraerQuery(context);
  const pagina = extraerPagina(context);
  const contexto = extraerContexto(context.request);
  return responder(query, pagina, contexto);
};

export const POST: APIRoute = async ({ request }) => {
  let query = '';
  let pagina = '';
  let momento: string | undefined;
  let historial: string[] | undefined;

  try {
    const body = await request.json();
    if (typeof body?.query === 'string') query = body.query.trim().slice(0, LONGITUD_MAXIMA);
    if (typeof body?.pagina === 'string') pagina = body.pagina.trim();
    if (typeof body?.momento === 'string') momento = body.momento.trim();
    if (Array.isArray(body?.historial)) historial = body.historial;
  } catch {
    return json({ ok: false, error: 'Se esperaba JSON con el campo query.' }, 400);
  }

  if (!query) return json({ ok: false, error: 'La consulta no puede estar vacía.' }, 400);

  return responder(query, pagina, { momento, historial });
};
