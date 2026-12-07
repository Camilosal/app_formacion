import type { APIRoute } from 'astro';
import { proyeccionPermitida } from '../../../../../lib/kh13-editorial-core.mjs';
import { validarSlugEditorial, canonicalUrl } from '../../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ params }) => {
  const familia = String(params.familia || '').trim().toLowerCase();
  const slug = String(params.slug || '').trim().toLowerCase();
  const sv = validarSlugEditorial(slug);
  if (!sv.ok) return json({ ok: false, error: 'no_encontrado' }, 404);
  // Con el flag apagado no se consulta siquiera Strapi: la puerta cierra antes de tocar datos.
  const publicEnabled = process.env.KH13_EDITORIAL_PUBLIC_ENABLED === 'true';
  if (!publicEnabled) return json({ ok: false, error: 'no_encontrado' }, 404);
  try {
    // Búsqueda acotada: solo la revisión vigente y publicada de ESTA familia+slug.
    const res = await strapiFetch('revisiones-articulo', {
      filters: { estado: 'publicada', es_vigente: true, articulo: { familia, slug } },
      populate: ['articulo'], pagination: { pageSize: 1 },
    });
    const revision: any = res.data?.[0] || null;
    const gate = proyeccionPermitida({ publicEnabled, revision });
    if (!gate.ok) return json({ ok: false, error: 'no_encontrado' }, 404);
    const art = revision.articulo || {};
    return json({
      ok: true,
      data: {
        clave: art.clave, familia, slug, titulo: revision.titulo || art.titulo,
        resumen: revision.resumen || null, cuerpo: revision.cuerpo,
        digest: revision.digest || null, numero: revision.numero,
        canonical: canonicalUrl({ familia, slug }),
      },
    });
  } catch (err: any) {
    // Nunca se filtra información de borradores/privados ante error: la respuesta sigue
    // siendo 404 opaca, pero el fallo de consulta queda observable en el log del servidor.
    console.warn('[kh13][publico] fallo de consulta Strapi en la proyección pública', {
      familia, slug, error: err?.message || 'error',
    });
    return json({ ok: false, error: 'no_encontrado' }, 404);
  }
};
