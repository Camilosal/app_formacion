import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildBackfillPlan, D01_FREE_SLUG, D01_PAID_SLUG } from '../src/lib/kh-backfill-core.mjs';

test('buildBackfillPlan clasifica programas, respeta D-01, pausa ofertas y no inventa metadatos', () => {
  const plan = buildBackfillPlan({
    now: '2026-11-28T22:00:00Z',
    programas: [
      {
        documentId: 'prog_1',
        slug: 'ep-guia-acabados-barnizado',
        titulo: 'Guía de Acabados y Barnizado',
        modalidad: 'guia_kit',
        nivel: 'todos',
        requiere_pago: true,
        precio_cop: 25000,
        publishedAt: '2026-11-25T00:00:00Z',
        marca: { documentId: 'm1', slug: 'espacios_plus' },
        modulos: [],
      },
      {
        documentId: 'prog_2',
        slug: 'ep-plano-domo-geodesico-28',
        titulo: 'Planos Domo Geodésico 28 m2',
        modalidad: 'guia_kit',
        nivel: 'todos',
        requiere_pago: true,
        precio_cop: 150000,
        publishedAt: '2026-11-25T00:00:00Z',
        marca: { documentId: 'm1', slug: 'espacios_plus' },
        modulos: [],
      },
      {
        documentId: 'prog_3',
        slug: D01_FREE_SLUG,
        titulo: '5 Principios de Tecnología Consciente',
        modalidad: 'guia_kit',
        nivel: 'intermedio',
        requiere_pago: false,
        publishedAt: '2026-11-25T00:00:00Z',
        marca: { documentId: 'm2', slug: 'marca_personal' },
        modulos: [],
      },
      {
        documentId: 'prog_4',
        slug: D01_PAID_SLUG,
        titulo: 'Principios de Tecnología Consciente',
        modalidad: 'guia_kit',
        nivel: 'intermedio',
        requiere_pago: true,
        precio_cop: 10000,
        publishedAt: '2026-11-25T00:00:00Z',
        marca: { documentId: 'm2', slug: 'marca_personal' },
        modulos: [],
      },
      {
        documentId: 'prog_5',
        slug: 'taller-meliponicultura-basica',
        titulo: 'Taller Meliponicultura Básica',
        modalidad: 'taller_presencial',
        nivel: 'basico',
        requiere_pago: true,
        precio_cop: 120000,
        publishedAt: '2026-11-25T00:00:00Z',
        marca: { documentId: 'm3', slug: 'iwage_meliponas' },
        modulos: [{ lecciones: [{ id: 1 }] }],
      },
    ],
    ediciones: [
      {
        documentId: 'ed_1',
        codigo: 'MELI-2026-11',
        estado: 'abierta',
        fecha_fin: '2026-11-22T20:00:00Z',
        reservas_recurso_slug: 'taller-meliponicultura-basica-meli-2026-11',
        programa: { slug: 'taller-meliponicultura-basica', modalidad: 'taller_presencial' },
      },
      {
        documentId: 'ed_2',
        codigo: 'CAFE-2026-12',
        estado: 'abierta',
        fecha_fin: '2026-12-06T13:00:00Z',
        reservas_recurso_slug: null,
        programa: { slug: 'cafe-cata-calibracion-taza', modalidad: 'taller_presencial' },
      },
    ],
  });

  assert.equal(plan.sourceCount, 5);
  assert.equal(plan.recursos.length, 5);

  const guia = plan.recursos.find((r) => r.slug === 'ep-guia-acabados-barnizado');
  assert.equal(guia.tipo_recurso, 'guia');
  assert.equal(guia.oferta.version_scope, 'minor_updates');
  assert.equal(guia.oferta.disponibilidad_comercial, 'pausada');
  assert.equal(guia.licencia_tipo, null);
  assert.equal(guia.madurez_tecnica, null);
  assert.equal(guia.momentos_necesidad, null);
  assert.equal(guia.shouldLinkPrograma, false);

  const plano = plan.recursos.find((r) => r.slug === 'ep-plano-domo-geodesico-28');
  assert.equal(plano.tipo_recurso, 'plano');
  assert.equal(plano.oferta.version_scope, 'fixed_version');

  const d01Paid = plan.recursos.find((r) => r.slug === D01_PAID_SLUG);
  assert.equal(d01Paid.oferta.disponibilidad_comercial, 'pausada');
  assert.equal(plan.relaciones.length, 1);
  assert.equal(plan.relaciones[0].origenSlug, D01_PAID_SLUG);
  assert.equal(plan.relaciones[0].destinoSlug, D01_FREE_SLUG);
  assert.equal(plan.relaciones[0].tipo_relacion, 'derived_from');

  const taller = plan.recursos.find((r) => r.slug === 'taller-meliponicultura-basica');
  assert.equal(taller.shouldLinkPrograma, true);
  assert.equal(taller.tipo_recurso, 'taller');

  const meliDiag = plan.editionDiagnostics.find((e) => e.codigo === 'MELI-2026-11');
  assert.equal(meliDiag.recommendedEstado, 'finalizada');
  assert.ok(meliDiag.issues.includes('edicion_vencida_aun_abierta'));

  const cafeDiag = plan.editionDiagnostics.find((e) => e.codigo === 'CAFE-2026-12');
  assert.ok(cafeDiag.issues.includes('reservas_recurso_slug_nulo'));
});
