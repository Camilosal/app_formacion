import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { decidirRedireccionLegado } from '../src/lib/kh13-legado-canonical.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');

// DEFECTO 8 (medido en producción con el flag encendido, imagen 94e742f): el respaldo del catálogo
// estático se resuelve por slug, pero la autoridad del núcleo editorial es la clave. Mientras el
// sitemap ya filtraba por `clavesPublicadas`, las páginas de detalle no: 61 URLs del catálogo
// (12 políticas + 14 institucionales + 35 glosario) respondían 200 y se auto-declaraban canónicas
// frente a la revisión publicada de la misma pieza, que vive en otro slug. Cuatro de ellas además
// anunciaban «Término en validación» un término ya publicado.
// La regla corregida es la misma del sitemap: si la clave está publicada, la canónica es la del
// núcleo, y la ruta legada se mueve con 301. Si no está publicada, el catálogo sigue sirviendo.

describe('KH-13.8 — legado del catálogo estático hacia la canónica del núcleo', () => {
  describe('decidirRedireccionLegado: decisión pura', () => {
    it('redirige a la canónica del núcleo cuando la clave publicada vive en otro slug', () => {
      const destino = decidirRedireccionLegado({
        pathActual: '/confianza/privacidad-y-datos-personales',
        revision: { familia: 'politica', slug: 'tratamiento-datos' },
      });
      assert.equal(destino, '/confianza/tratamiento-datos');
    });

    it('no redirige cuando el slug del catálogo ya es la canónica (evita bucle de 301)', () => {
      const destino = decidirRedireccionLegado({
        pathActual: '/confianza/tratamiento-datos',
        revision: { familia: 'politica', slug: 'tratamiento-datos' },
      });
      assert.equal(destino, null, 'una ruta que coincide consigo misma no puede redirigirse a sí misma');
    });

    it('no redirige cuando la única diferencia es la barra final', () => {
      assert.equal(
        decidirRedireccionLegado({
          pathActual: '/nosotros/filosofia/',
          revision: { familia: 'institucional', slug: 'filosofia' },
        }),
        null,
      );
    });

    it('no redirige si la revisión publicada no trae familia o slug', () => {
      for (const revision of [null, {}, { familia: 'glosario' }, { slug: 'retracto' }]) {
        assert.equal(
          decidirRedireccionLegado({ pathActual: '/ayuda/glosario/retracto-devolucion', revision }),
          null,
          `no debe inventarse un destino con ${JSON.stringify(revision)}`,
        );
      }
    });

    it('usa el taxónomo para el prefijo, no literales de ruta propios', () => {
      // glosario → /ayuda/glosario y politica → /confianza: si el helper volviera a escribir
      // prefijos, el desalineamiento con canonicalUrl reaparecería como en el sitemap.
      const src = read('src/lib/kh13-legado-canonical.mjs');
      assert.match(src, /kh13-editorial-taxonomia/, 'el helper no importa el taxónomo');
      assert.match(src, /canonicalUrl\(/, 'el helper no deriva la ruta de canonicalUrl');
      assert.doesNotMatch(src, /['"]\/(confianza|nosotros|ayuda)\/['"]/, 'el helper reescribe prefijos a mano');
    });
  });

  describe('las tres páginas con catálogo estático aplican la regla desde un único helper', () => {
    const paginas = [
      'src/pages/confianza/[slug].astro',
      'src/pages/nosotros/[slug].astro',
      'src/pages/ayuda/glosario/[slug].astro',
    ];

    for (const rel of paginas) {
      it(`${rel} delega la decisión en resolverLegadoEditorial y responde 301`, () => {
        const src = read(rel);
        assert.match(src, /resolverLegadoEditorial/, `${rel} no consulta la canónica por clave`);
        assert.match(src, /Astro\.redirect\([^)]*301\)/, `${rel} no mueve el legado con 301`);
      });
    }

    it('la consulta a Strapi del legado no se duplica en las páginas', () => {
      // La búsqueda de la revisión vigente por clave es una sola, en el helper. Si cada página
      // repite el filtro, cualquier corrección del invariante tendría que aplicarse tres veces.
      for (const rel of paginas) {
        const src = read(rel);
        const filtrosPorClave = (src.match(/articulo:\s*\{\s*clave/g) || []).length;
        assert.equal(filtrosPorClave, 0, `${rel} vuelve a consultar Strapi por clave en vez de usar el helper`);
      }
    });

    it('el helper existe y es la única fuente de la consulta por clave', () => {
      const src = read('src/lib/kh13-legado.ts');
      assert.match(src, /articulo:\s*\{\s*clave/, 'el helper no consulta la revisión vigente por clave');
      assert.match(src, /estado:\s*['"]publicada['"]/, 'el helper no exige estado publicada');
      assert.match(src, /es_vigente:\s*true/, 'el helper no exige la revisión vigente');
    });
  });
});
