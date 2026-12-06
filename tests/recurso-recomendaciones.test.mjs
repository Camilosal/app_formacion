import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildResourceRecommendations } from '../src/lib/resource-recommendations-core.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

function makeResource(overrides = {}) {
  return {
    slug: 'recurso-base',
    titulo: 'Recurso Base',
    resumen: 'Resumen breve',
    portadaUrl: '/images/cursos/col-granja.webp',
    tipoRecurso: 'curso',
    tipoRecursoLabel: 'Curso aplicado',
    marca: { slug: 'biocorral', nombre: 'BioCorral' },
    categoria: { slug: 'agroecologia-meliponicultura', nombreCorto: 'Agroecología' },
    momentosNecesidad: ['arranque_proyecto'],
    contextosUso: ['finca'],
    condicionAcceso: 'pago',
    precioCop: 120000,
    moneda: 'COP',
    adquirible: true,
    disponibilidadLabel: 'Disponible',
    estadoDisponibilidadVisible: 'disponible_inmediato',
    ...overrides,
  };
}

test('buildResourceRecommendations genera baja barrera, complementarios y alternativas sin duplicados', () => {
  const actual = makeResource({ slug: 'curso-avicultura', precioCop: 150000, tipoRecurso: 'curso' });
  const catalogo = [
    actual,
    makeResource({
      slug: 'micro-intro-gratis',
      titulo: 'Microlección inicial gratis',
      tipoRecurso: 'microleccion',
      tipoRecursoLabel: 'Microlección',
      condicionAcceso: 'gratuito',
      precioCop: null,
    }),
    makeResource({
      slug: 'guia-economica',
      titulo: 'Guía rápida de ración',
      tipoRecurso: 'guia',
      tipoRecursoLabel: 'Guía técnica',
      precioCop: 35000,
    }),
    makeResource({
      slug: 'formato-manual',
      titulo: 'Formato de registro diario',
      tipoRecurso: 'formato',
      tipoRecursoLabel: 'Formato operativo',
      precioCop: 180000,
    }),
    makeResource({
      slug: 'acompanamiento-finca',
      titulo: 'Acompañamiento 1 a 1',
      tipoRecurso: 'acompanamiento',
      tipoRecursoLabel: 'Acompañamiento especializado',
      precioCop: 220000,
    }),
    makeResource({
      slug: 'curso-similar',
      titulo: 'Curso avanzado de postura',
      tipoRecurso: 'curso',
      tipoRecursoLabel: 'Curso aplicado',
      precioCop: 190000,
    }),
  ];

  const rec = buildResourceRecommendations({
    recursoActual: actual,
    catalogoPublico: catalogo,
    relacionesManuales: [
      { tipo: 'complement', recursoSlug: 'formato-manual', titulo: 'Formato de registro diario', tipoRecurso: 'formato' },
    ],
  });

  // Baja barrera: gratis primero, luego más económico; nunca incluye el curso de 190k ni el formato de 180k
  assert.deepEqual(
    rec.bajaBarrera.map((i) => i.slug),
    ['micro-intro-gratis', 'guia-economica'],
  );
  assert.equal(rec.bajaBarrera[0].esGratis, true);
  assert.equal(rec.bajaBarrera[1].esMasEconomico, true);
  assert.equal(rec.bajaBarrera[1].ahorroCop, 115000);

  // Complementarios: primero relación manual, luego automático de tipo distinto no usado en baja barrera
  assert.deepEqual(
    rec.complementarios.map((i) => i.slug),
    ['formato-manual', 'acompanamiento-finca'],
  );
  assert.equal(rec.complementarios[0].etiquetaRelacion, 'Complementario');

  // Alternativas: mismo tipo / categoría restante
  assert.deepEqual(
    rec.alternativas.map((i) => i.slug),
    ['curso-similar'],
  );

  // Ningún slug duplicado ni recurso actual incluido
  const allSlugs = [...rec.bajaBarrera, ...rec.complementarios, ...rec.alternativas].map((i) => i.slug);
  assert.equal(allSlugs.includes('curso-avicultura'), false);
  assert.equal(new Set(allSlugs).size, allSlugs.length);
});

test('recurso gratuito adquirible no activa baja barrera innecesaria y conserva relaciones', () => {
  const actual = makeResource({ slug: 'guia-gratis', condicionAcceso: 'gratuito', precioCop: null, tipoRecurso: 'guia' });
  const rec = buildResourceRecommendations({
    recursoActual: actual,
    catalogoPublico: [
      makeResource({ slug: 'otra-gratis', condicionAcceso: 'gratuito', precioCop: null, tipoRecurso: 'microleccion' }),
      makeResource({ slug: 'otra-guia-similar', condicionAcceso: 'pago', precioCop: 50000, tipoRecurso: 'guia' }),
      makeResource({ slug: 'curso-pago', precioCop: 90000, tipoRecurso: 'curso' }),
    ],
    relacionesManuales: [{ tipo: 'next_step', recursoSlug: 'curso-pago', titulo: 'Curso paso 2', tipoRecurso: 'curso' }],
  });

  assert.equal(rec.bajaBarrera.length, 0);
  assert.deepEqual(
    rec.complementarios.map((i) => i.slug),
    ['curso-pago', 'otra-gratis'],
  );
  assert.equal(rec.complementarios[0].etiquetaRelacion, 'Siguiente paso');
  assert.equal(rec.alternativas[0].slug, 'otra-guia-similar');
});

test('Contratos UI de cross-selling y alternativas en ficha y modal de inscripción', () => {
  const comp = read('src/components/recurso/ResourceRecommendations.astro');
  assert.match(comp, /Entrada de baja barrera/);
  assert.match(comp, /Complementa tu aprendizaje y aplicación/);
  assert.match(comp, /Otras alternativas que podrían servirte/);
  assert.doesNotMatch(comp, /\b(KH-08|EMT|LTEM)\b/);

  const modal = read('src/components/recurso/ResourceEnrollmentDialog.astro');
  assert.match(modal, /Completa tu pedido con/);
  assert.match(modal, /opción de menor barrera/);

  const page = read('src/pages/p/[slug].astro');
  assert.match(page, /<ResourceRecommendations\s+recurso=\{recurso\}\s+recomendaciones=\{recomendaciones\}\s*\/>/);
});
