import { resolveBioCorralSchoolSlug } from '../../../../lib/biocorral-brand';
import type { APIRoute } from 'astro';
import { cacheGet, cacheSet } from '../../../../lib/redis';
import { strapiFetch } from '../../../../lib/strapi';

const ALLOWED_ORIGINS = [
  /^https:\/\/([a-z0-9-]+\.)?iwage\.co$/i,
  /^https:\/\/(www\.)?espaciosplus\.com$/i,
  /^https:\/\/(www\.)?camilosaldarriaga\.com$/i,
  /^http:\/\/127\.0\.0\.1(:\d+)?$/i,
  /^http:\/\/localhost(:\d+)?$/i,
];

function corsHeaders(originHeader: string | null): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
  };
  if (originHeader && ALLOWED_ORIGINS.some((re) => re.test(originHeader))) {
    headers['Access-Control-Allow-Origin'] = originHeader;
    headers['Vary'] = 'Origin';
  }
  return headers;
}

export const GET: APIRoute = async ({ params, request }) => {
  const originHeader = request.headers.get('origin');
  const slug = resolveBioCorralSchoolSlug((params.slug || '').trim());
  if (!slug) {
    return new Response(JSON.stringify({ ok: false, error: 'slug requerido' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const cacheKey = `public:programa:${slug}`;
  const cached = await cacheGet<Record<string, unknown>>(cacheKey);
  if (cached) {
    return new Response(JSON.stringify(cached), { status: 200, headers: corsHeaders(originHeader) });
  }

  try {
    const pRes = await strapiFetch<Record<string, any>>('programas', {
      status: 'published',
      filters: { slug: { $eq: slug } },
      populate: {
        marca: true,
        ediciones: true,
        modulos: {
          sort: ['orden:asc'],
          populate: {
            lecciones: {
              sort: ['orden:asc'],
              fields: ['titulo', 'slug', 'orden', 'duracion_minutos', 'nivel_acceso', 'es_preview_gratis'],
            },
          },
        },
      },
      pagination: { pageSize: 1 },
    });

    const p = pRes.data[0];
    if (!p) {
      return new Response(JSON.stringify({ ok: false, error: 'Programa no encontrado' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
      });
    }

    const payload = {
      ok: true,
      data: {
        documentId: p.documentId,
        slug: p.slug,
        titulo: p.titulo,
        subtitulo: p.subtitulo || null,
        descripcion_corta: p.descripcion_corta || null,
        descripcion: p.descripcion || null,
        modalidad: p.modalidad,
        nivel: p.nivel,
        nivel_acceso: p.nivel_acceso,
        requiere_pago: Boolean(p.requiere_pago),
        precio_cop: p.precio_cop ?? null,
        moneda: p.moneda || 'COP',
        reservas_recurso_slug: p.reservas_recurso_slug || `frm-${p.slug}`,
        url_vitrina_origen: p.url_vitrina_origen || null,
        certificable: Boolean(p.certificable),
        horas_certificadas: p.horas_certificadas ?? null,
        marca: p.marca
          ? {
              slug: p.marca.slug,
              nombre: p.marca.nombre,
              dominio_publico: p.marca.dominio_publico,
              tema_json: p.marca.tema_json || null,
            }
          : null,
        ediciones: Array.isArray(p.ediciones)
          ? p.ediciones
              .filter((e: any) => e.estado === 'abierta' || e.estado === 'en_curso')
              .map((e: any) => ({
                documentId: e.documentId,
                codigo: e.codigo,
                titulo: e.titulo,
                fecha_inicio: e.fecha_inicio,
                fecha_fin: e.fecha_fin,
                horario_texto: e.horario_texto,
                ubicacion_o_url: e.ubicacion_o_url,
                cupo_maximo: e.cupo_maximo,
                instructor_nombre: e.instructor_nombre,
                reservas_recurso_slug: e.reservas_recurso_slug || `${p.slug}-${String(e.codigo).toLowerCase()}`,
                estado: e.estado,
              }))
          : [],
        modulos: Array.isArray(p.modulos)
          ? p.modulos.map((m: any) => ({
              documentId: m.documentId,
              titulo: m.titulo,
              descripcion: m.descripcion || null,
              orden: m.orden,
              lecciones: Array.isArray(m.lecciones)
                ? m.lecciones.map((l: any) => ({
                    documentId: l.documentId,
                    titulo: l.titulo,
                    slug: l.slug,
                    orden: l.orden,
                    duracion_minutos: l.duracion_minutos ?? null,
                    es_preview_gratis: Boolean(l.es_preview_gratis),
                  }))
                : [],
            }))
          : [],
      },
    };

    await cacheSet(cacheKey, payload, 300);
    return new Response(JSON.stringify(payload), { status: 200, headers: corsHeaders(originHeader) });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Error cargando programa' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
