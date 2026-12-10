import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

describe('KH-13.8 — Navegación, SEO, accesibilidad y privacidad', () => {
  describe('KH-13.8.01: shell y navegación', () => {
    it('ui-navigation.mjs incluye Más, Confianza, Nosotros en navegación pública', async () => {
      const navSrc = readFileSync(resolve(ROOT, 'src/lib/ui-navigation.mjs'), 'utf8');
      assert.ok(navSrc.includes("item('Más', '/ayuda'"), 'Missing Más link');
      assert.ok(navSrc.includes("item('Confianza', '/confianza'"), 'Missing Confianza link');
      assert.ok(navSrc.includes("item('Nosotros', '/nosotros'"), 'Missing Nosotros link');
    });

    it('ShellFrame.astro footer incluye enlaces institucionales', () => {
      const footerSrc = readFileSync(resolve(ROOT, 'src/components/shells/ShellFrame.astro'), 'utf8');
      assert.ok(footerSrc.includes('href="/ayuda"'), 'Footer missing /ayuda');
      assert.ok(footerSrc.includes('href="/confianza"'), 'Footer missing /confianza');
      assert.ok(footerSrc.includes('href="/nosotros"'), 'Footer missing /nosotros');
      assert.ok(footerSrc.includes('href="/contacto"'), 'Footer missing /contacto');
    });
  });

  describe('KH-13.8.02: metadatos e indexación', () => {
    it('PortalLayout incluye canonical URL', () => {
      const layoutSrc = readFileSync(resolve(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
      assert.ok(layoutSrc.includes('rel="canonical"'), 'Missing canonical link');
    });

    it('la canonical sale del origen declarado y no del Host de la petición', () => {
      // El proxy exterior no preserva el Host: si el origen volviera a ser Astro.url.origin, el HTML
      // publicado declararía la dirección interna del servicio como canónica (defecto 11).
      const layoutSrc = readFileSync(resolve(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
      assert.match(layoutSrc, /const siteUrl = \(process\.env\.APP_URL/, 'PortalLayout no ancla siteUrl a APP_URL');
      assert.doesNotMatch(layoutSrc, /const siteUrl = Astro\.url\.origin/, 'siteUrl dependería otra vez del Host de la petición');
    });

    it('PortalLayout incluye Open Graph tags', () => {
      const layoutSrc = readFileSync(resolve(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
      assert.ok(layoutSrc.includes('og:title'), 'Missing og:title');
      assert.ok(layoutSrc.includes('og:description'), 'Missing og:description');
      assert.ok(layoutSrc.includes('og:url'), 'Missing og:url');
      assert.ok(layoutSrc.includes('og:image'), 'Missing og:image');
      assert.ok(layoutSrc.includes('og:locale'), 'Missing og:locale');
    });

    it('PortalLayout incluye Twitter Card tags', () => {
      const layoutSrc = readFileSync(resolve(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
      assert.ok(layoutSrc.includes('twitter:card'), 'Missing twitter:card');
      assert.ok(layoutSrc.includes('twitter:title'), 'Missing twitter:title');
      assert.ok(layoutSrc.includes('twitter:image'), 'Missing twitter:image');
    });

    it('robots.txt existe y tiene directivas correctas', () => {
      const robotsPath = resolve(ROOT, 'public/robots.txt');
      assert.ok(existsSync(robotsPath), 'robots.txt does not exist');
      const content = readFileSync(robotsPath, 'utf8');
      assert.ok(content.includes('User-agent: *'), 'Missing User-agent');
      assert.ok(content.includes('Allow: /'), 'Missing Allow');
      assert.ok(content.includes('Disallow: /operacion/'), 'Missing /operacion/ disallow');
      assert.ok(content.includes('Disallow: /api/'), 'Missing /api/ disallow');
      assert.ok(content.includes('Sitemap:'), 'Missing Sitemap directive');
    });

    it('sitemap.xml.ts existe como endpoint dinámico', () => {
      const sitemapPath = resolve(ROOT, 'src/pages/sitemap.xml.ts');
      assert.ok(existsSync(sitemapPath), 'sitemap.xml.ts does not exist');
      const content = readFileSync(sitemapPath, 'utf8');
      assert.ok(content.includes('application/xml'), 'Missing XML content type');
      assert.ok(content.includes('urlset'), 'Missing urlset element');
      assert.ok(content.includes('STATIC_PAGES'), 'Missing static pages');
    });
  });

  describe('KH-13.8.02b: el sitemap deriva la canónica del taxónomo, no de literales propios', () => {
    // MEDIDO en producción: /confianza/<slug> no aparecía ni una vez en /sitemap.xml con 12
    // políticas publicadas y vigentes, porque la cadena de if usaba familia === 'confianza' y el
    // valor del enum es 'politica'. La causa no es el literal: es que el endpoint duplicaba el
    // mapa de CANONICAL_PATHS en vez de llamar a canonicalUrl.
    const sitemapSrc = readFileSync(resolve(ROOT, 'src/pages/sitemap.xml.ts'), 'utf8');

    it('reutiliza canonicalUrl de kh13-editorial-taxonomia', () => {
      assert.match(sitemapSrc, /kh13-editorial-taxonomia/, 'El sitemap no importa el taxónomo');
      assert.match(sitemapSrc, /canonicalUrl\(/, 'El sitemap no llama a canonicalUrl');
    });

    it('no vuelve a escribir el mapa familia-ruta como literales sueltos', () => {
      assert.doesNotMatch(
        sitemapSrc,
        /familia === ['"](ayuda|politica|confianza|glosario|institucional|novedad)['"]/g,
        'El sitemap vuelve a enumerar familias en vez de derivarlas del taxónomo',
      );
    });

    it('excluye las familias cuya canónica no tiene página, con la decisión citada', () => {
      assert.match(sitemapSrc, /SIN_PAGINA|sinPagina/, 'Nada declara qué familias no tienen ruta');
      assert.match(sitemapSrc, /novedad/, 'La exclusión de novedad no queda documentada');
    });

    it('recorre todas las páginas de la consulta: pageSize de Strapi topea en 200', () => {
      // VE-08: una sola llamada con pageSize mayor que 200 se recorta en silencio.
      assert.match(sitemapSrc, /pageCount/, 'El sitemap lee una sola página de revisiones');
    });

    it('deduplica las URL antes de emitirlas', () => {
      // Con el flag encendido el catálogo estático y el núcleo publican el mismo término; sin
      // dedupe el sitemap lista /ayuda/glosario dos veces por término (medido: 70 locs para 35).
      assert.match(sitemapSrc, /new Set\(/, 'El sitemap no deduplica rutas');
    });

    it('no repite desde el catálogo estático lo que el núcleo ya publica con otro slug', () => {
      // MEDIDO: tras derivar la canónica del taxónomo quedaban 4 locs de más en /ayuda/glosario,
      // los 4 términos publicados cuyo slug del núcleo difiere del estático. La regla es por
      // clave: si el núcleo publica la pieza, su canónica es la del núcleo y el estático no aporta
      // URL, solo cubre lo aún no publicado.
      assert.match(sitemapSrc, /CLAVES_PUBLICADAS|clavesPublicadas/, 'Nada relaciona clave y publicación');
      assert.match(sitemapSrc, /clavesPublicadas\.has/, 'El catálogo estático no se filtra por clave publicada');
    });
  });

  describe('KH-13.8.03: privacidad técnica', () => {
    it('PortalLayout acepta prop noindex para páginas sensibles', () => {
      const layoutSrc = readFileSync(resolve(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
      assert.ok(layoutSrc.includes('noindex'), 'Missing noindex support');
      assert.ok(layoutSrc.includes('explicitNoindex'), 'Missing explicit noindex prop');
    });

    it('navegación pública no incluye links a /operacion/ sin sesión', () => {
      const navSrc = readFileSync(resolve(ROOT, 'src/lib/ui-navigation.mjs'), 'utf8');
      assert.ok(
        navSrc.includes("path.startsWith('/operacion') && operatorSession"),
        'Operations nav should require operatorSession'
      );
    });
  });

  describe('KH-13.8.04: accesibilidad', () => {
    it('ShellFrame tiene skip-link al contenido principal', () => {
      const shellSrc = readFileSync(resolve(ROOT, 'src/components/shells/ShellFrame.astro'), 'utf8');
      assert.ok(shellSrc.includes('href="#main-content"'), 'Missing skip-link');
      assert.ok(shellSrc.includes('id="main-content"'), 'Missing main-content target');
    });

    it('ShellFrame tiene focus trap en menú móvil', () => {
      const shellSrc = readFileSync(resolve(ROOT, 'src/components/shells/ShellFrame.astro'), 'utf8');
      assert.ok(shellSrc.includes('Escape'), 'Missing Escape key handler');
      assert.ok(shellSrc.includes('focus()'), 'Missing focus management');
    });

    it('PortalLayout establece lang="es" en html', () => {
      const layoutSrc = readFileSync(resolve(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
      assert.ok(layoutSrc.includes('lang="es"'), 'Missing lang attribute');
    });

    it('páginas del glosario usan Container y las primitivas de título', () => {
      const glosarioIndex = readFileSync(resolve(ROOT, 'src/pages/ayuda/glosario/index.astro'), 'utf8');
      assert.ok(glosarioIndex.includes('Container'), 'Glosario index missing Container');
      assert.ok(glosarioIndex.includes('ui-mini-hero'), 'Glosario index sin el mini-hero que titula los índices del rediseño');
      assert.ok(glosarioIndex.includes('ui-title'), 'Glosario index sin la primitiva de título anclado');

      const glosarioSlug = readFileSync(resolve(ROOT, 'src/pages/ayuda/glosario/[slug].astro'), 'utf8');
      assert.ok(glosarioSlug.includes('Container'), 'Glosario detail missing Container');
      assert.ok(glosarioSlug.includes('ui-title'), 'Glosario detail missing ui-title');
    });

    it('páginas institucionales usan Container y las primitivas de título', () => {
      // 95dbdd8 movió /nosotros de `nosotros.astro` a `nosotros/index.astro` y en el traslado se
      // perdieron las primitivas tipográficas de la versión anterior; el rediseño del kh14.2 titula
      // además desde .ui-mini-hero, así que se pointa el archivo que sirve la ruta y se exige tanto
      // el contenedor de superficie como la primitiva anclada (mientras la lectura apuntara a un
      // archivo borrado, el caso no comprobaba nada del sitio publicado).
      const indice = readFileSync(resolve(ROOT, 'src/pages/nosotros/index.astro'), 'utf8');
      assert.ok(indice.includes('Container'), 'Nosotros missing Container');
      assert.ok(indice.includes('ui-mini-hero'), 'Nosotros sin el mini-hero que titula los índices del rediseño');
      assert.ok(indice.includes('ui-title'), 'Nosotros missing ui-title');
      assert.ok(indice.includes('ui-section-title'), 'Nosotros missing ui-section-title');
      assert.ok(indice.includes('ui-card-title'), 'Nosotros missing ui-card-title');

      const ficha = readFileSync(resolve(ROOT, 'src/pages/nosotros/[slug].astro'), 'utf8');
      assert.ok(ficha.includes('Container'), 'Ficha de Nosotros missing Container');
      assert.ok(ficha.includes('ui-title'), 'Ficha de Nosotros missing ui-title');
      assert.ok(ficha.includes('ui-card-title'), 'Ficha de Nosotros missing ui-card-title');
    });

    it('páginas de glosario e institucionales tienen breadcrumbs con aria-label', () => {
      const glosarioSlug = readFileSync(resolve(ROOT, 'src/pages/ayuda/glosario/[slug].astro'), 'utf8');
      assert.ok(glosarioSlug.includes('aria-label="Migas de ruta"'), 'Glosario missing breadcrumb label');

      const nosotrosSlug = readFileSync(resolve(ROOT, 'src/pages/nosotros/[slug].astro'), 'utf8');
      assert.ok(nosotrosSlug.includes('aria-label="Migas de ruta"'), 'Nosotros subpage missing breadcrumb label');
    });
  });
});
