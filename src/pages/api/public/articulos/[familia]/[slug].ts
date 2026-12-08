import type { APIRoute } from 'astro';
import { proyeccionPermitida, verificarSelloRevision } from '../../../../../lib/kh13-editorial-core.mjs';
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
    // T09 (KH-13.1-R1): comprobar que el documento-identidad sigue activo antes de servir.
    // Un artículo puede estar archivado o inactivo incluso si su revisión está publicada+vigente.
    // VE-09: el lector no sirve piezas de documentos inactivos.
    if (art.estado_documento && art.estado_documento !== 'activo') {
      return json({ ok: false, error: 'no_encontrado' }, 404);
    }
    // VE-03 · verificación en lectura. Una fila publicada+vigente AFIRMA estar sellada: se
    // recalcula `kh13.digest.v1` sobre su contenido y se compara. Un desenlace distinto de
    // `ok` es un fallo duro: NO se sirve la fila y NO se re-sella en silencio.
    //   - `digest_inconsistente` / `digest_invalido` / `digest_ausente`: el contenido no
    //     corresponde al sello (edición fuera de flujo, fila cruzada, columna vacía).
    //   - `digest_legacy_v0`: sello de la regla antigua (solo el cuerpo). Se reconoce como
    //     legado, se reporta así en el log y se rechaza: un v0 nunca se equipara a un v1.
    // Códigos: 503 (no 404, no 500). 404 ocultaría la alteración al operador y la haría
    // indistinguible de «no existe»; 500 acusaría un bug de código cuando el fallo es de
    // integridad de datos. No se rompe la opacidad del borrador: la fila ya es pública por
    // diseño (la gate de arriba exigió publicada+vigente), así que no se revela contenido
    // privado — solo que LO PÚBLICO no se puede verificar. Envelope `{ ok:false, error }`
    // y `Cache-Control: no-store` como en el resto de la proyección.
    const sello = verificarSelloRevision(revision, art.clave);
    if (!sello.ok) {
      console.error('[kh13][publico] sello no verificado: se retira la pieza del lector', {
        familia, slug, code: sello.code, digest_esquema: sello.esquema,
      });
      return json({ ok: false, error: 'integridad_no_verificable', code: 'sello_no_verificable' }, 503);
    }
    return json({
      ok: true,
      data: {
        clave: art.clave, familia, slug, titulo: revision.titulo || art.titulo,
        resumen: revision.resumen || null, cuerpo: revision.cuerpo,
        digest: revision.digest || null, numero: revision.numero,
        canonical: canonicalUrl({ familia, slug }),
        // KH-13.2.02: metadatos públicos de revisión y contexto estructurado
        audiencia: art.audiencia || null,
        categoria: art.categoria || null,
        publicada_at: revision.publicada_at || null,
        contexto_json: art.contexto_json || null,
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
