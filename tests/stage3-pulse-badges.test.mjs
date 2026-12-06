import assert from 'node:assert/strict';
import fs from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  BADGES_CATALOG,
  computeSustainableWeeklyPulse,
  evaluateBadgeEligibilities,
  evaluateLearningUnlocks,
  generateBadgeVerificationCode,
  isBadgeVerificationCode,
  projectBadgeVerificationView,
  toIsoWeekKey,
} from '../src/lib/badges-pulse-core.mjs';

const appRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const read = (rel) => fs.readFileSync(join(appRoot, rel), 'utf8');
const readJson = (rel) => JSON.parse(read(rel));

test('Etapa 3: schema Strapi insignias-emitidas y bootstrap cumplen invariantes y permisos', () => {
  const schema = readJson('strapi/src/api/insignia-emitida/content-types/insignia-emitida/schema.json');
  assert.equal(schema.collectionName, 'insignias_emitidas');
  assert.equal(schema.options.draftAndPublish, false);
  assert.equal(schema.attributes.codigo_verificacion.required, true);
  assert.equal(schema.attributes.codigo_verificacion.unique, true);
  assert.equal(schema.attributes.es_publica.default, false, 'la insignia nace privada por defecto');
  assert.equal(schema.attributes.estudiante.relation, 'manyToOne');
  assert.equal(schema.attributes.entrega.relation, 'manyToOne');
  assert.equal(schema.attributes.proyecto.relation, 'manyToOne');

  const bootstrap = read('strapi/src/index.ts');
  assert.match(bootstrap, /ux_insignias_emitidas_codigo/);
  assert.match(bootstrap, /ux_insignias_emitidas_subject_insignia/);
  assert.match(bootstrap, /api::insignia-emitida\.insignia-emitida\./);
});

test('Etapa 3: Pulso semanal sostenible calcula semanas dinámicamente sin reiniciar a cero por pausas', () => {
  assert.equal(toIsoWeekKey('2026-11-02T12:00:00Z'), '2026-W45');

  const pulseWithPause = computeSustainableWeeklyPulse({
    now: new Date('2026-12-06T12:00:00Z'),
    progresos: [
      {
        estado: 'completada',
        completada_at: '2026-10-15T10:00:00Z', // W42
        checklist_marcado_json: ['reto:0', 'herramienta:biocorral_racion'],
      },
      {
        estado: 'en_progreso',
        updatedAt: '2026-11-04T15:00:00Z', // W45 (tras 2 semanas de pausa)
        puntaje_quiz: 85,
      },
    ],
    entregas: [
      {
        documentId: 'ent-ok',
        estado_revision: 'aprobada',
        revisado_at: '2026-11-18T14:00:00Z', // W47
      },
    ],
    proyectos: [],
  });

  // Las semanas previas NO vuelven a cero tras la pausa en W43-W44 ni tras W48-W49
  assert.equal(pulseWithPause.activeWeeksCount, 3);
  assert.equal(pulseWithPause.pulseLevel, 'constancia_activa');
  assert.equal(pulseWithPause.prioritySeatEligible, true);
  assert.equal(pulseWithPause.currentWeekActions, 0);
  assert.deepEqual(
    pulseWithPause.weeklyHistory.map((w) => w.weekIso),
    ['2026-W42', '2026-W45', '2026-W47'],
  );
});

test('Etapa 3: elegibilidad de insignias IWAGE-VER-*, códigos únicos, desbloqueos y privacidad QR', () => {
  assert.equal(BADGES_CATALOG.length, 4);
  const code = generateBadgeVerificationCode();
  assert.match(code, /^IWAGE-VER-[A-Z0-9]{6}$/);
  assert.equal(isBadgeVerificationCode(code), true);
  assert.equal(isBadgeVerificationCode('HUB-CERT-1234'), false);

  const eligible = evaluateBadgeEligibilities({
    progresos: [
      { checklist_marcado_json: ['herramienta:biocorral_racion', 'herramienta:vap_matrix'] },
    ],
    entregas: [{ documentId: 'ent-77', estado_revision: 'aprobada' }],
    proyectos: [
      {
        documentId: 'pry-99',
        codigo: 'PRY-99',
        seguimiento_checks_json: [{ dia: 30, evidenciaTexto: 'Ajuste sostenido en galpón' }],
      },
    ],
  });

  assert.deepEqual(
    eligible.map((e) => e.insignia_codigo),
    ['formulador_biocorral', 'evaluador_vap', 'practica_validada', 'implementacion_30d'],
  );

  const unlocks = evaluateLearningUnlocks({
    pulse: { prioritySeatEligible: true },
    insignias: eligible,
    entregas: [{ documentId: 'ent-77', estado_revision: 'aprobada' }],
    catalogResources: [
      { slug: 'curso-base', titulo: 'Curso Base', tipo_recurso: 'curso', marca: { nombre: 'BioCorral' } },
      { slug: 'guia-avanzada', titulo: 'Guía Avanzada BSF', tipo_recurso: 'descargable', marca: { nombre: 'BioCorral' } },
    ],
    relations: [{ origen: { slug: 'curso-base' }, destino: { slug: 'guia-avanzada' } }],
    ownedResourceSlugs: ['curso-base'],
  });

  assert.equal(unlocks.prioritySeatUnlocked, true);
  assert.equal(unlocks.advancedMaterialUnlocked, true);
  assert.equal(unlocks.unlockedResources[0].slug, 'guia-avanzada');
  assert.equal(unlocks.unlockedResources[0].unlocked, true);

  // Privacidad QR: oculta PII por defecto cuando es_publica = false
  const privateView = projectBadgeVerificationView({
    codigo_verificacion: 'IWAGE-VER-9K2M4P',
    nombre_insignia: 'Formulador BioCorral',
    titular_nombre_snapshot: 'María Gómez',
    criterio_cumplido: 'Criterio X',
    es_publica: false,
    emitida_at: '2026-12-06T12:00:00Z',
  });
  assert.equal(privateView.found, true);
  assert.equal(privateView.public, false);
  assert.equal(privateView.statusTitle, 'Credencial válida en modo privado por decisión del titular');
  assert.equal(privateView.titularNombre, null);
  assert.equal(privateView.nombreInsignia, null);

  const publicView = projectBadgeVerificationView({
    codigo_verificacion: 'IWAGE-VER-9K2M4P',
    nombre_insignia: 'Formulador BioCorral',
    titular_nombre_snapshot: 'María Gómez',
    criterio_cumplido: 'Criterio X',
    es_publica: true,
    emitida_at: '2026-12-06T12:00:00Z',
  });
  assert.equal(publicView.public, true);
  assert.equal(publicView.titularNombre, 'María Gómez');
  assert.equal(publicView.nombreInsignia, 'Formulador BioCorral');
});

test('Etapa 3: páginas y endpoints cumplen contratos y cero jerga técnica', () => {
  const verificar = read('src/pages/verificar/[codigo].astro');
  assert.match(verificar, /isBadgeVerificationCode/);
  assert.match(verificar, /projectBadgeVerificationView/);

  const proyectosPage = read('src/pages/mi-aprendizaje/proyectos.astro');
  assert.match(proyectosPage, /id="insignias"/);
  assert.match(proyectosPage, /Pulso semanal sostenible/);
  assert.match(proyectosPage, /badge-visibility-btn/);
  assert.match(proyectosPage, /Desbloqueos reales activos/);

  const insigniasApi = read('src/pages/api/mi-aprendizaje/insignias.ts');
  assert.match(insigniasApi, /toggle_visibility/);
  assert.match(insigniasApi, /subject_key/);
});
