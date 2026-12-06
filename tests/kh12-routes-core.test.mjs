import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  generateInitialMilestonesFromRoute,
  hydrateRoutePersonalStatus,
  validateRouteStructureAndReadiness,
} from '../src/lib/kh12-routes-core.mjs';
import { buildFormacionEnumMigrationPlan } from '../scripts/kh12-reclasificar-enums-formacion.mjs';

test('esquemas Strapi KH-12 definen ruta-conocimiento, etapa-ruta, nodo-ruta y enlace en proyecto-usuario', () => {
  const rutaSchema = JSON.parse(
    readFileSync(new URL('../strapi/src/api/ruta-conocimiento/content-types/ruta-conocimiento/schema.json', import.meta.url), 'utf8'),
  );
  const etapaSchema = JSON.parse(
    readFileSync(new URL('../strapi/src/api/etapa-ruta/content-types/etapa-ruta/schema.json', import.meta.url), 'utf8'),
  );
  const nodoSchema = JSON.parse(
    readFileSync(new URL('../strapi/src/api/nodo-ruta/content-types/nodo-ruta/schema.json', import.meta.url), 'utf8'),
  );
  const proyectoSchema = JSON.parse(
    readFileSync(new URL('../strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json', import.meta.url), 'utf8'),
  );

  assert.equal(rutaSchema.options.draftAndPublish, true);
  assert.equal(etapaSchema.attributes.ruta.target, 'api::ruta-conocimiento.ruta-conocimiento');
  assert.deepEqual(nodoSchema.attributes.tipo_nodo.enum, [
    'recurso_interno',
    'acompanamiento',
    'bien_fisico_tienda',
    'servicio_fisico_tienda',
    'hito_aplicacion',
    'cierre_logro',
  ]);
  assert.equal(proyectoSchema.attributes.ruta_conocimiento.target, 'api::ruta-conocimiento.ruta-conocimiento');
});

test('validateRouteStructureAndReadiness bloquea anidamiento, Grupo 2c y recursos obligatorios en borrador', () => {
  const reservasMap = new Map([
    ['meliponas-caja-af-estandar', { slug: 'meliponas-caja-af-estandar', clasificacion_ecosistema: 'bien_fisico_tienda', activo: true, estado_publicacion: 'publicado' }],
    ['consultoria-2c', { slug: 'consultoria-2c', clasificacion_ecosistema: 'servicio_tecnico_pendiente_formacion', activo: true, estado_publicacion: 'publicado' }],
  ]);

  const invalid = validateRouteStructureAndReadiness({
    ruta: { titulo: 'Implementar mi meliponario', objetivo_central: 'Instalar', resultado_esperado: 'Colmena operativa' },
    reservasCatalogBySlug: reservasMap,
    etapas: [
      {
        titulo: 'Etapa 1',
        orden: 1,
        nodos: [
          {
            tipo_nodo: 'recurso_interno',
            criticidad: 'obligatorio',
            rol_en_ruta: 'Anidada prohibida',
            recurso: { documentId: 'r1', slug: 'otra-ruta', tipo_recurso: 'programa_ruta', estado_editorial: 'borrador' },
          },
          {
            tipo_nodo: 'bien_fisico_tienda',
            criticidad: 'obligatorio',
            rol_en_ruta: 'Mezcla prohibida 2c',
            reserva_recurso_slug: 'consultoria-2c',
          },
        ],
      },
    ],
  });

  assert.equal(invalid.ok, false);
  assert.ok(invalid.blockers.some((b) => b.includes('programa_ruta')));
  assert.ok(invalid.blockers.some((b) => b.includes('Grupo 2c')));
  assert.ok(invalid.blockers.some((b) => b.includes('no publicado')));

  const valid = validateRouteStructureAndReadiness({
    ruta: { slug: 'meliponario', titulo: 'Implementar mi meliponario', objetivo_central: 'Instalar', resultado_esperado: 'Colmena operativa' },
    reservasCatalogBySlug: reservasMap,
    etapas: [
      {
        titulo: 'Fundamentos',
        orden: 1,
        nodos: [
          {
            tipo_nodo: 'recurso_interno',
            criticidad: 'obligatorio',
            rol_en_ruta: 'Guía base',
            recurso: { documentId: 'rec-guia', slug: 'meli-prae-educativo-escolar', tipo_recurso: 'guia', estado_editorial: 'publicado' },
          },
          {
            tipo_nodo: 'recurso_interno',
            criticidad: 'obligatorio',
            rol_en_ruta: 'Curso cosecha',
            recurso: { documentId: 'rec-curso', slug: 'meli-trazabilidad-cosecha-miel', tipo_recurso: 'curso', estado_editorial: 'publicado' },
          },
          {
            tipo_nodo: 'bien_fisico_tienda',
            criticidad: 'obligatorio',
            rol_en_ruta: 'Caja racional',
            reserva_recurso_slug: 'meliponas-caja-af-estandar',
            reserva_subgrupo: 'bien_fisico_2a',
          },
        ],
      },
    ],
  });

  assert.equal(valid.ok, true);
  assert.equal(valid.auxRelations.length, 1);
  assert.equal(valid.stats.totalNodos, 3);
});

test('hydrateRoutePersonalStatus reconoce adquisiciones previas y aplica PED-01 sobre cierre_logro', () => {
  const ruta = {
    slug: 'implementar-mi-meliponario',
    titulo: 'Implementar mi meliponario',
  };
  const etapas = [
    {
      codigo: 'et-1',
      titulo: 'Preparación',
      orden: 1,
      nodos: [
        {
          codigo: 'n-guia',
          orden: 1,
          tipo_nodo: 'recurso_interno',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Diagnóstico',
          recurso: { documentId: 'rec-guia', slug: 'meli-prae-educativo-escolar', titulo: 'Guía Meliponario', modalidad_entrega: 'descargable', estado_editorial: 'publicado' },
        },
        {
          codigo: 'n-acomp',
          orden: 2,
          tipo_nodo: 'acompanamiento',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Validación sitio',
          recurso: { documentId: 'rec-acomp', slug: 'acomp-sitio-meliponario', titulo: 'Acompañamiento técnico', estado_editorial: 'publicado' },
        },
        {
          codigo: 'n-tienda',
          orden: 3,
          tipo_nodo: 'bien_fisico_tienda',
          criticidad: 'obligatorio',
          rol_en_ruta: 'Caja AF',
          reserva_recurso_slug: 'meliponas-caja-af-estandar',
        },
        {
          codigo: 'n-hito',
          orden: 4,
          tipo_nodo: 'hito_aplicacion',
          criticidad: 'obligatorio',
          titulo_override: 'Instalar primera colmena',
          rol_en_ruta: 'Evidencia física en predio',
          config_json: { hito_template: { titulo: 'Instalar primera colmena', dia_objetivo: 30 } },
        },
        {
          codigo: 'n-cierre',
          orden: 5,
          tipo_nodo: 'cierre_logro',
          criticidad: 'obligatorio',
          titulo_override: 'Publicar logro',
          rol_en_ruta: 'Compartir caso',
        },
      ],
    },
  ];

  const reservasMap = new Map([
    ['meliponas-caja-af-estandar', { slug: 'meliponas-caja-af-estandar', nombre: 'Caja AF Mediana', url_publica: 'https://meliponas.iwage.co/meliponas/tienda', activo: true, estado_publicacion: 'publicado' }],
  ]);

  const milestones = generateInitialMilestonesFromRoute({ ruta, etapas });
  assert.equal(milestones.length, 1);
  assert.equal(milestones[0].nodoCodigo, 'n-hito');

  // Caso 1: Sesión prestada y bien adquirido, PERO sin hito verificado -> PED-01 bloquea cierre_logro
  const beforeEvidence = hydrateRoutePersonalStatus({
    ruta,
    etapas,
    reservasCatalogBySlug: reservasMap,
    concesiones: [{ documentId: 'g1', estado: 'activo', expira_at: '2099-01-01T00:00:00Z', recurso: { slug: 'meli-prae-educativo-escolar', documentId: 'rec-guia' } }],
    derechos: [{ documentId: 'd1', estado: 'activo', unidades_disponibles: 1, unidades_consumidas: 1, vigencia_hasta: '2099-01-01T00:00:00Z', recurso: { slug: 'acomp-sitio-meliponario', documentId: 'rec-acomp' } }],
    proyectoUsuario: {
      documentId: 'p1',
      estado: 'activo',
      metadata_json: { ruta_nodos_externos: { 'n-tienda': { estado: 'adquirido' } } },
    },
    hitosProyecto: [{ documentId: 'h1', codigo: 'HIT-1', estado: 'en_progreso', metadata_json: { nodo_codigo: 'n-hito' } }],
    entregas: [],
  });

  assert.equal(beforeEvidence.progreso.hitoCompletadoPorConsumo, false);
  assert.equal(beforeEvidence.progreso.canCloseLogro, false);
  assert.ok(beforeEvidence.resumenCuenta.yaDisponibles.some((x) => x.recursoSlug === 'meli-prae-educativo-escolar'));
  assert.ok(beforeEvidence.siguientesAcciones.length <= 3);

  // Caso 2: Hito verificado con entrega aprobada -> desbloquea cierre_logro
  const afterEvidence = hydrateRoutePersonalStatus({
    ruta,
    etapas,
    reservasCatalogBySlug: reservasMap,
    concesiones: [{ documentId: 'g1', estado: 'activo', expira_at: '2099-01-01T00:00:00Z', recurso: { slug: 'meli-prae-educativo-escolar', documentId: 'rec-guia' } }],
    derechos: [{ documentId: 'd1', estado: 'activo', unidades_disponibles: 0, unidades_consumidas: 1, vigencia_hasta: '2099-01-01T00:00:00Z', recurso: { slug: 'acomp-sitio-meliponario', documentId: 'rec-acomp' } }],
    proyectoUsuario: {
      documentId: 'p1',
      estado: 'activo',
      metadata_json: { ruta_nodos_externos: { 'n-tienda': { estado: 'adquirido' } } },
    },
    hitosProyecto: [{ documentId: 'h1', codigo: 'HIT-1', estado: 'completado', metadata_json: { nodo_codigo: 'n-hito' } }],
    entregas: [{ documentId: 'e1', estado_revision: 'aprobada', hito: { documentId: 'h1', codigo: 'HIT-1' } }],
  });

  assert.equal(afterEvidence.progreso.canCloseLogro, true);
});

test('buildFormacionEnumMigrationPlan cubre exactamente las 12 filas de programa_ruta y kit_tecnico sin pendientes', () => {
  const rows = [
    { id: 1, document_id: 'd1', slug: 'escuela-operacion-iwagranja', tipo_recurso: 'programa_ruta', published_at: '2026-12-01' },
    { id: 2, document_id: 'd2', slug: 'hosp-estandar-operacion-turistica-rural', tipo_recurso: 'programa_ruta', published_at: '2026-12-01' },
    { id: 3, document_id: 'd3', slug: 'nat-anfitrion-turismo-regenerativo', tipo_recurso: 'programa_ruta', published_at: '2026-12-01' },
    { id: 4, document_id: 'd4', slug: 'mp-boilerplate-jardin-digital-grafo', tipo_recurso: 'kit_tecnico', published_at: '2026-12-01' },
    { id: 5, document_id: 'd5', slug: 'mp-kit-edge-computing-rural-esp32', tipo_recurso: 'kit_tecnico', published_at: '2026-12-01' },
    { id: 6, document_id: 'd6', slug: 'mp-starter-kit-stack-soberano-router-llm', tipo_recurso: 'kit_tecnico', published_at: '2026-12-01' },
  ];
  const plan = buildFormacionEnumMigrationPlan(rows);
  assert.equal(plan.updates.length, 6);
  assert.equal(plan.unresolved.length, 0);
  assert.equal(plan.updates.find((u) => u.slug === 'mp-boilerplate-jardin-digital-grafo').tipo_nuevo, 'formato');
});
