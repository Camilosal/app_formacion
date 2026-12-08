import type { APIRoute } from 'astro';
import { strapiFetch } from '../lib/strapi';
import { INS_PAGES } from '../lib/kh13-institucional-data';
import { GLO_ENTRIES } from '../lib/kh13-glosario-data';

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

export const GET: APIRoute = async () => {
  const urls: string[] = [];
  const now = new Date().toISOString().split('T')[0];

  for (const page of STATIC_PAGES) {
    urls.push(buildUrlEntry(`${SITE_URL}${page.url}`, now, page.changefreq, page.priority));
  }

  for (const ins of INS_PAGES.filter((p) => p.slug)) {
    urls.push(buildUrlEntry(`${SITE_URL}/nosotros/${ins.slug}`, now, 'monthly', '0.5'));
  }

  for (const glo of GLO_ENTRIES) {
    urls.push(buildUrlEntry(`${SITE_URL}/ayuda/glosario/${glo.slug}`, now, 'monthly', '0.4'));
  }

  const publicEnabled = import.meta.env.KH13_EDITORIAL_PUBLIC_ENABLED === 'true';
  if (publicEnabled) {
    try {
      const res = await strapiFetch('revisiones-articulo', {
        filters: { estado: 'publicada', es_vigente: true },
        populate: ['articulo'],
        sort: ['articulo.titulo:asc'],
        pagination: { pageSize: 500 },
      });

      for (const rev of res.data || []) {
        const art = rev.articulo;
        if (!art?.slug) continue;
        const familia = art.familia || 'ayuda';
        let path = '';
        if (familia === 'ayuda') path = `/ayuda/${art.slug}`;
        else if (familia === 'confianza') path = `/confianza/${art.slug}`;
        else if (familia === 'institucional') path = `/nosotros/${art.slug}`;
        else if (familia === 'glosario') path = `/ayuda/glosario/${art.slug}`;
        if (!path) continue;
        const lastmod = rev.publicada_at ? new Date(rev.publicada_at).toISOString().split('T')[0] : now;
        urls.push(buildUrlEntry(`${SITE_URL}${path}`, lastmod, 'monthly', '0.6'));
      }
    } catch (err) {
      console.error('[sitemap] error cargando artículos:', err);
    }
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
