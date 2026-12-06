import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  DEFERRED_PHASE2_DECISIONS,
  evaluatePriorRightsRecognition,
  KH11_ROUTE_EXTENSION_SCHEMA_VERSION,
  linkAccompanimentToMissionMilestone,
  validateAppliedRouteCompositionContract,
} from '../src/lib/kh11-extensibility-contract.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

const VALID_ROUTE = {
  schemaVersion: KH11_ROUTE_EXTENSION_SCHEMA_VERSION,
  rutaId: 'ruta-meliponicultura-aplicada',
  titulo: 'Ruta de Transferencia en Meliponicultura',
  preservaAutonomiaFase1: true,
  estructuraPedagogica: [
    {
      etapaId: 'etapa-1-base',
      nodos: [
        { tipoNodo: 'recurso', recursoSlug: 'guia-meliponario-base' },
        { tipoNodo: 'acompanamiento', acompanamientoRef: 'mentoria-campo-1' },
      ],
    },
    {
      etapaId: 'etapa-2-cosecha',
      nodos: [{ tipoNodo: 'acompanamiento', recursoSlug: 'revision-protocolo-miel' }],
    },
  ],
  composicionComercial: {
    opciones: [{ offerCode: 'RUTA-MELI-COMPLETA', skuId: 'sku_ruta_meli' }],
  },
};

test('KH-11.11.01 contrato de composición referencia entidades sin clonar ni acoplar capas', () => {
  const ok = validateAppliedRouteCompositionContract(VALID_ROUTE);
  assert.equal(ok.ok, true);
  assert.equal(ok.normalized?.nodosCount, 3);
  assert.equal(ok.normalized?.preservaAutonomiaFase1, true);

  // Rechaza clonación de lecciones o precios en un nodo
  const cloned = validateAppliedRouteCompositionContract({
    ...VALID_ROUTE,
    estructuraPedagogica: [
      {
        etapaId: 'etapa-1',
        nodos: [{ tipoNodo: 'recurso', recursoSlug: 'guia-1', precio_minor: 50000, lecciones: ['L1'] }],
      },
    ],
  });
  assert.equal(cloned.ok, false);
  assert.equal(cloned.code, 'cloning_not_allowed');

  // Rechaza acoplamiento comercial-pedagógico o pérdida de autonomía de Fase 1
  const coupled = validateAppliedRouteCompositionContract({
    ...VALID_ROUTE,
    composicionComercial: { etapas: ['e1'], opciones: [{ skuId: 's1' }] },
  });
  assert.equal(coupled.ok, false);
  assert.equal(coupled.code, 'commercial_pedagogical_coupling_forbidden');

  const noAutonomy = validateAppliedRouteCompositionContract({
    ...VALID_ROUTE,
    preservaAutonomiaFase1: false,
  });
  assert.equal(noAutonomy.ok, false);
  assert.equal(noAutonomy.code, 'phase1_autonomy_required');
});

test('KH-11.11.02 reconoce derechos y licencias previas evitando doble cobro y detecta expirados/agotados', () => {
  const now = new Date('2026-12-06T00:00:00.000Z');
  const recon = evaluatePriorRightsRecognition({
    routeSpec: VALID_ROUTE,
    concesionesPrevias: [
      { documentId: 'conc-1', estado: 'activa', recursoSlug: 'guia-meliponario-base', vigencia_hasta: '2027-01-01T00:00:00.000Z' },
    ],
    derechosPrevios: [
      {
        documentId: 'der-1',
        estado: 'activo',
        recursoSlug: 'mentoria-campo-1',
        unidades_disponibles: 2,
        vigencia_hasta: '2027-01-01T00:00:00.000Z',
      },
      {
        documentId: 'der-2',
        estado: 'expirado',
        recursoSlug: 'revision-protocolo-miel',
        unidades_disponibles: 1,
        vigencia_hasta: '2026-01-01T00:00:00.000Z',
      },
    ],
    now,
  });

  assert.equal(recon.ok, true);
  assert.equal(recon.evitaDobleCobro, true);
  assert.equal(recon.reconocidos.length, 2);
  assert.deepEqual(recon.itemsExcluidosDeCobro, ['guia-meliponario-base', 'mentoria-campo-1']);
  assert.equal(recon.complementosRecomendados.length, 1);
  assert.equal(recon.complementosRecomendados[0].recursoSlug, 'revision-protocolo-miel');
  assert.equal(recon.complementosRecomendados[0].motivo, 'derecho_expirado');
});

test('KH-11.11.03 enlace con Misiones Vivas distingue consumo de sesiones de progreso y competencia', () => {
  const withoutEvidence = linkAccompanimentToMissionMilestone({
    expedienteRef: 'EXP-1',
    reservaRef: 'RES-1',
    proyectoUsuarioId: 'proy-1',
    hitoProyectoId: 'hito-1',
    sesionesConsumidas: 3,
  });
  assert.equal(withoutEvidence.ok, true);
  assert.equal(withoutEvidence.link?.progresoIndependienteDeConsumo, true);
  assert.equal(withoutEvidence.link?.hitoCompletadoPorConsumo, false);
  assert.equal(withoutEvidence.link?.competenciaEmitida, false);
  assert.equal(withoutEvidence.link?.estadoAplicacion, 'en_seguimiento_autonomo');

  const withEvidence = linkAccompanimentToMissionMilestone({
    expedienteRef: 'EXP-1',
    reservaRef: 'RES-1',
    proyectoUsuarioId: 'proy-1',
    hitoProyectoId: 'hito-1',
    sesionesConsumidas: 3,
    evidenciaAplicacion: { evidenciaId: 'ev-approved-1', aprobada: true },
  });
  assert.equal(withEvidence.ok, true);
  assert.equal(withEvidence.link?.hitoCompletadoPorConsumo, false);
  assert.equal(withEvidence.link?.competenciaEmitida, true);
  assert.equal(withEvidence.link?.estadoAplicacion, 'aplicacion_verificada');
});

test('KH-11.11.04 registro de decisiones diferidas DP-013/DP-014 y documento de extensibilidad', () => {
  const ids = DEFERRED_PHASE2_DECISIONS.map((d) => d.id);
  assert.deepEqual(ids, ['DP-013', 'DP-014']);
  assert.equal(DEFERRED_PHASE2_DECISIONS[0].implementaOrquestadorAhora, false);
  assert.equal(DEFERRED_PHASE2_DECISIONS[1].mueveLedgerAhora, false);

  const doc = read('docs/kh-11/13-contrato-extensibilidad-kh11-11-20261206.md');
  assert.match(doc, /kh11\.route-extension\.v1/);
  assert.match(doc, /DP-013/);
  assert.match(doc, /DP-014/);
  assert.match(doc, /Gate G5/);
});
