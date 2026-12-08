import type { APIRoute } from 'astro';
import { responderPregunta } from '../../../lib/kh13-asistente-core.mjs';
import { cargarCorpusAsistente } from '../../../lib/kh13-asistente-corpus.mjs';

export const prerender = false;

const LONGITUD_MAXIMA = 300;

const ESCALAMIENTO = [
  { etiqueta: 'Contactar al equipo', url: '/contacto' },
  { etiqueta: 'Radicar una petición (PQR)', url: '/pqr' },
  { etiqueta: 'Derechos y condiciones', url: '/confianza' },
];

function json(payload: unknown, status = 200): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
    },
  });
}

function extraerPregunta({ request, url }: { request: Request; url: URL }): string {
  const porQuery = url.searchParams.get('q') || url.searchParams.get('pregunta') || '';
  if (porQuery.trim()) return porQuery.trim().slice(0, LONGITUD_MAXIMA);
  return '';
}

// Respuesta siempre desde el corpus publicado: el endpoint no formula criterio propio, devuelve
// citas literales con su canónica o se abstiene.
async function responder(pregunta: string): Promise<Response> {
  if (process.env.KH13_EDITORIAL_PUBLIC_ENABLED !== 'true') {
    return json(
      {
        ok: true,
        tipo: 'no_disponible',
        texto: 'La ayuda editorial no está publicada en este entorno.',
        fuentes: [],
      },
      200,
    );
  }

  let piezas;
  try {
    piezas = await cargarCorpusAsistente();
  } catch {
    return json({ ok: false, error: 'No se pudo leer el corpus editorial.' }, 503);
  }

  const resultado = responderPregunta({ pregunta, piezas });
  return json({
    ok: true,
    tipo: resultado.tipo,
    ...(resultado.tipo === 'abstencion' ? { motivo: resultado.motivo } : {}),
    texto: resultado.texto,
    fuentes: resultado.fuentes.map((f) => ({
      clave: f.clave,
      titulo: f.titulo,
      canonical: f.canonical,
      cita: f.cita,
    })),
    escalamiento: ESCALAMIENTO,
    total_corpus: piezas.length,
  });
}

export const GET: APIRoute = async (context) => responder(extraerPregunta(context));

export const POST: APIRoute = async ({ request }) => {
  let pregunta = '';
  try {
    const cuerpo = await request.json();
    if (typeof cuerpo?.pregunta === 'string') pregunta = cuerpo.pregunta.trim().slice(0, LONGITUD_MAXIMA);
  } catch {
    return json({ ok: false, error: 'Se esperaba JSON con el campo pregunta.' }, 400);
  }
  if (!pregunta) return json({ ok: false, error: 'La pregunta no puede estar vacía.' }, 400);
  return responder(pregunta);
};
