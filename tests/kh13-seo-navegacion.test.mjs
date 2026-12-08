import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const ROOT = resolve(import.meta.dirname, '..');

describe('KH-13.8 — Navegación, SEO, accesibilidad y privacidad', () => {
  describe('KH-13.8.01: shell y navegación', () => {
    it('ui-navigation.mjs incluye Ayuda, Confianza, Nosotros en navegación pública', async () => {
      const navSrc = readFileSync(resolve(ROOT, 'src/lib/ui-navigation.mjs'), 'utf8');
      assert.ok(navSrc.includes("item('Ayuda', '/ayuda'"), 'Missing Ayuda link');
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

    it('páginas del glosario usan Container y ui-title', () => {
      const glosarioIndex = readFileSync(resolve(ROOT, 'src/pages/ayuda/glosario/index.astro'), 'utf8');
      assert.ok(glosarioIndex.includes('Container'), 'Glosario index missing Container');
      assert.ok(glosarioIndex.includes('ui-title'), 'Glosario index missing ui-title');

      const glosarioSlug = readFileSync(resolve(ROOT, 'src/pages/ayuda/glosario/[slug].astro'), 'utf8');
      assert.ok(glosarioSlug.includes('Container'), 'Glosario detail missing Container');
      assert.ok(glosarioSlug.includes('ui-title'), 'Glosario detail missing ui-title');
    });

    it('páginas institucionales usan Container y ui-title', () => {
      const nosotros = readFileSync(resolve(ROOT, 'src/pages/nosotros.astro'), 'utf8');
      assert.ok(nosotros.includes('Container'), 'Nosotros missing Container');
      assert.ok(nosotros.includes('ui-title'), 'Nosotros missing ui-title');
      assert.ok(nosotros.includes('ui-section-title'), 'Nosotros missing ui-section-title');
      assert.ok(nosotros.includes('ui-card-title'), 'Nosotros missing ui-card-title');
    });

    it('páginas de glosario e institucionales tienen breadcrumbs con aria-label', () => {
      const glosarioSlug = readFileSync(resolve(ROOT, 'src/pages/ayuda/glosario/[slug].astro'), 'utf8');
      assert.ok(glosarioSlug.includes('aria-label="Migas de ruta"'), 'Glosario missing breadcrumb label');

      const nosotrosSlug = readFileSync(resolve(ROOT, 'src/pages/nosotros/[slug].astro'), 'utf8');
      assert.ok(nosotrosSlug.includes('aria-label="Migas de ruta"'), 'Nosotros subpage missing breadcrumb label');
    });
  });
});
