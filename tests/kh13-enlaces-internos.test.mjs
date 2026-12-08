import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { readdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { canonicalUrl } from '../src/lib/kh13-editorial-taxonomia.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const CONTENIDOS = join(ROOT, 'docs/kh-13/contenidos');
const IMPORTACION = join(ROOT, 'docs/kh-13/importacion');

// MEDIDO (defecto 12): 26 enlaces del corpus apuntaban a `/glosario/<slug>`, una forma que no existe
// como ruta; el lector público respondía 404 en 12 piezas. La causa no fue el literal sino que nadie
// verificaba los enlaces del cuerpo contra el taxónomo. Esta guarda hace esa verificación permanente.
const FAMILIAS_POR_SEGMENTO = { ayuda: 'ayuda', confianza: 'politica', nosotros: 'institucional' };
const RUTAS_NO_EDITORIALES = new Set([
  '/ayuda',
  '/confianza',
  '/nosotros',
  '/contacto',
  '/ayuda/glosario',
  '/nosotros/novedades',
]);

function piezas() {
  return JSON.parse(readFileSync(join(IMPORTACION, 'articulos.json'), 'utf8'));
}

function rutasEditoriales() {
  return new Set(piezas().map((a) => canonicalUrl({ familia: a.familia, slug: a.slug })));
}

function archivosDeContenido() {
  const out = [];
  for (const dir of readdirSync(CONTENIDOS)) {
    const full = join(CONTENIDOS, dir);
    if (!statSync(full).isDirectory()) continue;
    for (const f of readdirSync(full)) if (f.endsWith('.md')) out.push(join(full, f));
  }
  return out;
}

function enlacesInternos(cuerpo) {
  const re = /\[[^\]]*\]\((\/[a-z0-9-]+(?:\/[a-z0-9-]+)*)\/?\)/g;
  return [...cuerpo.matchAll(re)].map((m) => m[1]);
}

describe('KH-13.8.02b / defecto 12 — enlaces internos del corpus contra el taxónomo', () => {
  const rutas = rutasEditoriales();

  it('todo enlace editorial del corpus resuelve a una ruta canónica publicada', () => {
    const huespedes = [];
    for (const archivo of archivosDeContenido()) {
      const cuerpo = readFileSync(archivo, 'utf8');
      for (const enlace of enlacesInternos(cuerpo)) {
        const segmento = enlace.split('/')[1];
        const esEditorial = enlace.startsWith('/ayuda/glosario/') || segmento in FAMILIAS_POR_SEGMENTO;
        if (!esEditorial || RUTAS_NO_EDITORIALES.has(enlace)) continue;
        if (!rutas.has(enlace)) huespedes.push(`${archivo.slice(ROOT.length + 1)} -> ${enlace}`);
      }
    }
    assert.deepEqual(huespedes, [], `enlaces sin ruta canónica publicada:\n${huespedes.join('\n')}`);
  });

  it('ninguna pieza vuelve a usar la forma jubilada /glosario/<slug>', () => {
    const rezagados = archivosDeContenido()
      .filter((a) => /]\(\/glosario\//.test(readFileSync(a, 'utf8')))
      .map((a) => a.slice(ROOT.length + 1));
    assert.deepEqual(rezagados, [], `forma jubilada en: ${rezagados.join(', ')}`);
  });
});

describe('KH-13.10 — el convertidor conserva la trazabilidad de las rutas anidadas', () => {
  it('un enlace /ayuda/glosario/<slug> aporta su relación a fuentes_json', () => {
    // El enlace cambió de forma al cerrar el defecto 12 y la expresión del convertidor solo aceptaba
    // un segmento: las relaciones desaparecían sin error. Se fija el caso medido (AY-02).
    const revisiones = JSON.parse(readFileSync(join(IMPORTACION, 'revisiones.json'), 'utf8'));
    const ay02 = revisiones.find((r) => r.clave === 'AY-02');
    const glosario = (ay02?.fuentes_json || []).filter((f) => f.familia === 'glosario').map((f) => f.slug).sort();
    assert.deepEqual(glosario, ['curso', 'guia', 'plantilla'], 'AY-02 perdió sus referencias al glosario');
  });

  it('el recuento de relaciones no cae al reescribir enlaces', () => {
    const revisiones = JSON.parse(readFileSync(join(IMPORTACION, 'revisiones.json'), 'utf8'));
    const total = revisiones.reduce((n, r) => n + (r.fuentes_json || []).length, 0);
    assert.ok(total >= 401, `relaciones ${total} < 401: la reescritura de rutas perdió trazabilidad`);
  });
});

describe('KH-13.8.02 / defecto 13 — la imagen social declarada existe', () => {
  const destino = join(ROOT, 'public/images/og-default.webp');

  it('og-default.webp está en public/images y no es un archivo vacío', () => {
    assert.ok(existsSync(destino), 'falta public/images/og-default.webp (og:image daría 404)');
    assert.ok(statSync(destino).size > 4096, 'og-default.webp pesa menos de 4 KB');
    assert.equal(readFileSync(destino).subarray(0, 4).toString('latin1'), 'RIFF', 'no es un WEBP');
  });

  it('PortalLayout declara esa imagen como og:image por defecto', () => {
    const layout = readFileSync(join(ROOT, 'src/components/PortalLayout.astro'), 'utf8');
    assert.match(layout, /images\/og-default\.webp/, 'PortalLayout no apunta a og-default.webp');
  });
});
