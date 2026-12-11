import type { APIRoute } from 'astro';
import { strapiFetch } from '../lib/strapi';
import { canonicalUrl } from '../lib/kh13-editorial-taxonomia.mjs';
import { INS_PAGES } from '../lib/kh13-institucional-data';
import { GLO_ENTRIES } from '../lib/kh13-glosario-data';
import { loadPublicCatalog } from '../lib/kh-catalog-loader';

export const prerender = false;

const SITE_URL = 'https://formacion.iwage.co';

const STATIC_PAGES = [
  { url: '/', priority: '1.0', changefreq: 'weekly' },
  { url: '/explorar', priority: '0.9', changefreq: 'daily' },
  { url: '/portafolio', priority: '0.7', changefreq: 'weekly' },
  { url: '/comunidad', priority: '0.7', changefreq: 'weekly' },
  { url: '/ayuda', priority: '0.8', changefreq: 'weekly' },
  { url: '/ayuda/glosario', priority: '0.7', changefreq: 'monthly' },
  { url: '/confianza', priority: '0.7', changefreq: 'monthly' },
  { url: '/nosotros', priority: '0.7', changefreq: 'monthly' },
  { url: '/contacto', priority: '0.5', changefreq: 'yearly' },
];

const LEGADO_POR_RUTA: Record<string, string> = { '/nosotros': 'INS-01', '/contacto': 'INS-16' };

function escapeXml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

function buildUrlEntry(loc: string, lastmod?: string, changefreq?: string, priority?: string): string {
  let xml = `  <url>\n    <loc>${escapeXml(loc)}</loc>`;
  if (lastmod) xml += `\n    <lastmod>${lastmod}</lastmod>`;
  if (changefreq) xml += `\n    <changefreq>${changefreq}</changefreq>`;
  if (priority) xml += `\n    <priority>${priority}</priority>`;
  xml += '\n  </url>';
  return xml;
}

// CANONICAL_PATHS declara novedad → /nosotros/novedades/{slug}, pero esa ruta no tiene página: es
// una decisión provisional reservada para KH-13.6. Mientras no exista el endpoint, una novedad
// publicada no puede enlazarse desde el sitemap sin anunciar un 404. MEDIDO: 0 artículos en la
// familia, así que hoy la exclusión no oculta contenido; si se publica el primero, lo que hay que
// hacer es dar de alta la página, no quitar esta línea.
const FAMILIAS_SIN_PAGINA = new Set(['novedad']);

export const GET: APIRoute = async () => {
  const urls: string[] = [];
  const vistos = new Set<string>();
  // Clave (AY-53, GLO-07, INS-02…) de toda pieza que el núcleo editorial ya publica. El catálogo
  // estático comparte clave con el núcleo pero no siempre slug, así que esta es la única llave que
  // permite decir "esto ya tiene canónica" sin duplicar la URL.
  const clavesPublicadas = new Set<string>();
  const now = new Date().toISOString().split('T')[0];

  // Con el flag encendido el catálogo estático y el núcleo editorial publican la misma pieza, y no
  // siempre bajo el mismo slug; sin dedupe el sitemap llegaba a listar dos locs por término
  // (medido: 70 entradas de /ayuda/glosario para 35 términos).
  const add = (path: string, lastmod: string, changefreq: string, priority: string) => {
    const loc = `${SITE_URL}${path}`;
    if (vistos.has(loc)) return;
    vistos.add(loc);
    urls.push(buildUrlEntry(loc, lastmod, changefreq, priority));
  };

  const publicEnabled = process.env.KH13_EDITORIAL_PUBLIC_ENABLED === 'true';

  // El núcleo se recorre primero: su canónica manda, y lo que publica define qué páginas del
  // catálogo estático siguen aportando algo.
  if (publicEnabled) {
    try {
      // VE-08: Strapi recorta pageSize a 200 sin avisar, así que leer "todos" en una sola llamada
      // deja el resto fuera del sitemap en silencio. Se recorre hasta agotar pageCount.
      let page = 1;
      let pageCount = 1;
      while (page <= pageCount) {
        const res = await strapiFetch('revisiones-articulo', {
          filters: { estado: 'publicada', es_vigente: true },
          populate: ['articulo'],
          sort: ['articulo.titulo:asc'],
          pagination: { page, pageSize: 200 },
        });
        pageCount = Number(res.meta?.pagination?.pageCount || 1);

        for (const rev of res.data || []) {
          const art = (rev as Record<string, any>).articulo;
          if (!art?.slug) continue;
          const familia = String(art.familia || 'ayuda');
          if (FAMILIAS_SIN_PAGINA.has(familia)) continue;
          if (art.clave) clavesPublicadas.add(String(art.clave));
          // canonicalUrl es la única fuente del prefijo. La cadena de ifs que había aquí comparaba
          // la familia contra el literal de la ruta, y en política esos dos nombres no coinciden
          // (el enum dice politica, la URL es /confianza): las 12 políticas publicadas se quedaron
          // fuera del sitemap.
          const path = canonicalUrl({ familia, slug: String(art.slug) });
          const lastmod = rev.publicada_at ? new Date(rev.publicada_at).toISOString().split('T')[0] : now;
          add(path, lastmod, 'monthly', '0.6');
        }
        page += 1;
      }
    } catch (err) {
      console.error('[sitemap] error cargando artículos:', err);
    }
  }

  for (const page of STATIC_PAGES) {
    // Defecto 10: `/nosotros` y `/contacto` son superficie del catálogo Y del núcleo (INS-01, INS-16).
    // Publicada la clave, la página responde 301 a la canónica del núcleo, así que enlistar la legada
    // sería indexar un redirect. Misma regla que las tablas del catálogo con `clavesPublicadas`.
    const claveLegada = LEGADO_POR_RUTA[page.url];
    if (claveLegada && clavesPublicadas.has(claveLegada)) continue;
    add(page.url, now, page.changefreq, page.priority);
  }

  for (const ins of INS_PAGES.filter((p) => p.slug && !clavesPublicadas.has(p.id))) {
    add(`/nosotros/${ins.slug}`, now, 'monthly', '0.5');
  }

  for (const glo of GLO_ENTRIES.filter((g) => !clavesPublicadas.has(g.id))) {
    add(`/ayuda/glosario/${glo.slug}`, now, 'monthly', '0.4');
  }

  // Recursos del catálogo público: cada ficha /p/{slug} es una página indexable.
  // Sin esto, el sitemap solo lista páginas estáticas y contenido editorial, dejando todo el
  // catálogo invisible para Google y LLMs que usan el sitemap como grafo de descubrimiento.
  try {
    const catalog = await loadPublicCatalog();
    for (const item of catalog.items || []) {
      if (item.slug) {
        add(`/p/${item.slug}`, now, 'weekly', '0.6');
      }
    }
  } catch (err) {
    console.error('[sitemap] error cargando catálogo público:', err);
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
