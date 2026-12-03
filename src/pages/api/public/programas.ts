import type { APIRoute } from 'astro';
import { cacheGet, cacheSet } from '../../../lib/redis';
import { strapiFetch } from '../../../lib/strapi';
import { CATEGORIAS_MARKETPLACE, resolveProgramaCategoria, resolveProgramaCover } from '../../../lib/tema-marca';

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

export const GET: APIRoute = async ({ request, url }) => {
  const originHeader = request.headers.get('origin');
  const categoria = (url.searchParams.get('categoria') || '').trim();
  const marca = (url.searchParams.get('marca') || '').trim();
  const modalidad = (url.searchParams.get('modalidad') || '').trim();
  const nivel = (url.searchParams.get('nivel') || '').trim();
  const gratis = (url.searchParams.get('gratis') || '').trim();

  const cacheKey = `public:programas:${categoria}:${marca}:${modalidad}:${nivel}:${gratis}`;
  const cached = await cacheGet<Record<string, unknown>>(cacheKey);
  if (cached) {
    return new Response(JSON.stringify(cached), {
      status: 200,
      headers: corsHeaders(originHeader),
    });
  }

  const filters: Record<string, unknown> = {};
  if (marca) filters.marca = { slug: { $eq: marca } };
  if (modalidad) filters.modalidad = { $eq: modalidad };
  if (nivel) filters.nivel = { $eq: nivel };
  if (gratis === 'true') filters.requiere_pago = { $eq: false };
  if (gratis === 'false') filters.requiere_pago = { $eq: true };

  try {
    const [programasRes, marcasRes] = await Promise.all([
      strapiFetch<Record<string, any>>('programas', {
        status: 'published',
        filters,
        populate: ['marca', 'ediciones', 'portada'],
        sort: ['titulo:asc'],
        pagination: { pageSize: 100 },
      }),
      strapiFetch<Record<string, any>>('marcas-origen', {
        status: 'published',
        filters: { activa: { $eq: true } },
        sort: ['nombre:asc'],
        pagination: { pageSize: 50 },
      }),
    ]);

    const mapped = programasRes.data
      .map((p) => {
        const cat = resolveProgramaCategoria(p);
        return {
          documentId: p.documentId,
          slug: p.slug,
          titulo: p.titulo,
          subtitulo: p.subtitulo || null,
          descripcion_corta: p.descripcion_corta || null,
          modalidad: p.modalidad,
          nivel: p.nivel,
          nivel_acceso: p.nivel_acceso,
          requiere_pago: Boolean(p.requiere_pago),
          precio_cop: p.precio_cop ?? null,
          moneda: p.moneda || 'COP',
          reservas_recurso_slug: p.reservas_recurso_slug || null,
          certificable: Boolean(p.certificable),
          horas_certificadas: p.horas_certificadas ?? null,
          portadaUrl: resolveProgramaCover(p),
          categoria: {
            slug: cat.slug,
            nombre: cat.nombre,
            nombreCorto: cat.nombreCorto,
            icono: cat.icono,
          },
          marca: p.marca
            ? { slug: p.marca.slug, nombre: p.marca.nombre, dominio_publico: p.marca.dominio_publico }
            : null,
          ediciones: Array.isArray(p.ediciones)
            ? p.ediciones
                .filter((e: any) => e.estado === 'abierta' || e.estado === 'en_curso')
                .map((e: any) => ({
                  codigo: e.codigo,
                  titulo: e.titulo,
                  fecha_inicio: e.fecha_inicio,
                  fecha_fin: e.fecha_fin,
                  horario_texto: e.horario_texto,
                  ubicacion_o_url: e.ubicacion_o_url,
                  cupo_maximo: e.cupo_maximo,
                  estado: e.estado,
                }))
            : [],
        };
      })
      .filter((p) => !categoria || p.categoria.slug === categoria);

    const payload = {
      ok: true,
      categorias: CATEGORIAS_MARKETPLACE.map((c) => ({
        slug: c.slug,
        nombre: c.nombre,
        nombreCorto: c.nombreCorto,
        icono: c.icono,
      })),
      marcas: marcasRes.data.map((m) => ({
        slug: m.slug,
        nombre: m.nombre,
        dominio_publico: m.dominio_publico,
        descripcion: m.descripcion,
        tema_json: m.tema_json || null,
      })),
      data: mapped,
      total: mapped.length,
    };

    await cacheSet(cacheKey, payload, 300);
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: corsHeaders(originHeader),
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ ok: false, error: err?.message || 'Error consultando programas' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });
  }
};
