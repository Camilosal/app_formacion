import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PORTFOLIO_SORT_OPTIONS,
  extractPortfolioFacets,
  filterAndSortPortfolioCards,
  projectPublicPortfolioCard,
} from '../src/lib/kh-portfolio-core.mjs';

const ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

function makeEntrega({
  id,
  destacado = false,
  marcaNombre = 'BioCorral',
  marcaSlug = 'biocorral',
  programaTitulo = 'Avicultura Práctica',
  programaSlug = 'avicultura-practica',
  leccionTitulo = 'Cálculo de ración',
  autor = 'Camila',
  evidenciaTexto = 'Registro completo en campo.',
  reflexion = 'Se optimizó el consumo diario.',
  error = 'Desperdicio inicial por tolva baja.',
  promedio = 3.5,
  pares = [],
  archivo = null,
  fecha = '2026-12-01T10:00:00.000Z',
}) {
  return {
    documentId: id,
    estado_revision: 'aprobada',
    privacidad: 'publicable_autorizada',
    consentimiento_publicacion_at: fecha,
    revisado_at: fecha,
    evidencia_texto: evidenciaTexto,
    reflexion_metacognitiva: reflexion,
    error_observado_emt: error,
    archivo_privado_ruta: archivo,
    rubrica_evaluacion_json: {
      promedio,
      casoDestacado: destacado,
      scores: { A_diagnostico: 3, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 4 },
    },
    revisiones_pares_json: pares,
    leccion: { titulo: leccionTitulo },
    matricula: {
      estudiante: { nombre: autor },
      programa: {
        titulo: programaTitulo,
        slug: programaSlug,
        marca: { nombre: marcaNombre, slug: marcaSlug },
      },
    },
  };
}

test('projectPublicPortfolioCard expone destacado y marcaSlug junto a la ficha pública', () => {
  const card = projectPublicPortfolioCard(
    makeEntrega({
      id: 'ent-dest-1',
      destacado: true,
      marcaNombre: 'Espacios Plus',
      marcaSlug: 'espacios-plus',
      archivo: 'evidencias/planos.pdf',
      pares: [{ reviewerSubjectKey: 'peer-1' }],
    }),
  );

  assert.ok(card);
  assert.equal(card.destacado, true);
  assert.equal(card.marcaSlug, 'espacios-plus');
  assert.equal(card.tieneArchivoPublico, true);
  assert.equal(card.paresCount, 1);
});

test('extractPortfolioFacets y filterAndSortPortfolioCards clasifican, buscan sin tildes y ordenan en 3 modos', () => {
  const cards = [
    projectPublicPortfolioCard(
      makeEntrega({
        id: 'c-reciente',
        destacado: false,
        marcaNombre: 'BioCorral',
        marcaSlug: 'biocorral',
        programaTitulo: 'Ración de Postura',
        programaSlug: 'racion-postura',
        evidenciaTexto: 'Ajuste de proteína y calcio en lote 4.',
        promedio: 3.2,
        fecha: '2026-12-05T12:00:00.000Z',
      }),
    ),
    projectPublicPortfolioCard(
      makeEntrega({
        id: 'c-destacado',
        destacado: true,
        marcaNombre: 'Espacios Plus',
        marcaSlug: 'espacios-plus',
        programaTitulo: 'Acabados y Barnizado',
        programaSlug: 'acabados-barnizado',
        evidenciaTexto: 'Aplicación de sellador poliuretánico en carpintería.',
        promedio: 3.6,
        archivo: 'foto-acabado.jpg',
        fecha: '2026-12-02T12:00:00.000Z',
      }),
    ),
    projectPublicPortfolioCard(
      makeEntrega({
        id: 'c-rubrica',
        destacado: false,
        marcaNombre: 'Café de Origen',
        marcaSlug: 'cafe-origen',
        programaTitulo: 'Beneficio de Café',
        programaSlug: 'beneficio-cafe',
        evidenciaTexto: 'Control de fermentación en tanque lavado.',
        promedio: 4.0,
        fecha: '2026-12-03T12:00:00.000Z',
      }),
    ),
  ];

  const facets = extractPortfolioFacets(cards);
  assert.equal(facets.total, 3);
  assert.equal(facets.destacadosCount, 1);
  assert.equal(facets.conAdjuntoCount, 1);
  assert.deepEqual(
    facets.marcas.map((m) => m.value),
    ['biocorral', 'cafe-origen', 'espacios-plus'],
  );

  // Orden por defecto: destacados primero, luego recientes
  const byDestacados = filterAndSortPortfolioCards(cards, { orden: 'destacados' });
  assert.deepEqual(
    byDestacados.map((c) => c.documentId),
    ['c-destacado', 'c-reciente', 'c-rubrica'],
  );

  // Orden recientes
  const byRecientes = filterAndSortPortfolioCards(cards, { orden: 'recientes' });
  assert.deepEqual(
    byRecientes.map((c) => c.documentId),
    ['c-reciente', 'c-rubrica', 'c-destacado'],
  );

  // Orden rubrica
  const byRubrica = filterAndSortPortfolioCards(cards, { orden: 'rubrica' });
  assert.deepEqual(
    byRubrica.map((c) => c.documentId),
    ['c-rubrica', 'c-destacado', 'c-reciente'],
  );

  // Búsqueda sin tildes y case-insensitive
  const bySearch = filterAndSortPortfolioCards(cards, { q: 'carpinteria' });
  assert.deepEqual(
    bySearch.map((c) => c.documentId),
    ['c-destacado'],
  );

  // Filtro por marca + adjunto + soloDestacados
  const byMarca = filterAndSortPortfolioCards(cards, { marca: 'biocorral' });
  assert.deepEqual(
    byMarca.map((c) => c.documentId),
    ['c-reciente'],
  );
  const byAdjunto = filterAndSortPortfolioCards(cards, { conAdjunto: true });
  assert.deepEqual(
    byAdjunto.map((c) => c.documentId),
    ['c-destacado'],
  );
  const byDest = filterAndSortPortfolioCards(cards, { soloDestacados: true });
  assert.deepEqual(
    byDest.map((c) => c.documentId),
    ['c-destacado'],
  );

  assert.equal(PORTFOLIO_SORT_OPTIONS.length, 3);
});

test('Portafolio index usa ficha resumida con filtros/búsqueda y /portafolio/[id] renderiza caso detallado', () => {
  const indexAstro = read('src/pages/portafolio/index.astro');
  assert.match(indexAstro, /id="portfolio-filter-form"/);
  assert.match(indexAstro, /name="q"/);
  assert.match(indexAstro, /name="marca"/);
  assert.match(indexAstro, /name="programa"/);
  assert.match(indexAstro, /name="orden"/);
  assert.match(indexAstro, /★ Caso destacado/);
  assert.match(indexAstro, /Práctica aprobada/);
  assert.match(indexAstro, /Abrir caso detallado/);

  const detailAstro = read('src/pages/portafolio/[id].astro');
  assert.match(detailAstro, /Evidencia documentada/);
  assert.match(detailAstro, /Aprendizaje desde el error/);
  assert.match(detailAstro, /Reflexión de transferencia/);
  assert.match(detailAstro, /Ver adjunto autorizado/);
  assert.match(detailAstro, /Astro\.response\.status = 404/);
});
