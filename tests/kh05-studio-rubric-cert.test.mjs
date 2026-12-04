import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import {
  buildCertificatePdfBytes,
  computeConciliatedProgramHours,
  evaluateCertificateEligibility,
} from '../src/lib/certificados-core.mjs';
import { buildGradebookRows } from '../src/lib/curso-markdown-importer.mjs';
import {
  buildValidatedCompetenciesSummary,
  classifyLtemLayerProgress,
  evaluateFourLevelRubric,
  validateEntregaPedagogicaFields,
} from '../src/lib/kh-competencias-rubrica.mjs';
import { buildKh05ReconciliationPlan } from '../src/lib/kh05-reconciliation-core.mjs';
import { validateAndNormalizeBloques } from '../src/lib/bloques-builder-core.mjs';

const appRoot = dirname(dirname(fileURLToPath(import.meta.url)));

test('KH-05.1 Studio Modular refactorizó el monolito cursos/[slug] y añadió Studio de Recursos y Relaciones', () => {
  const studioSlugPath = join(appRoot, 'src/pages/operacion/cursos/[slug].astro');
  const sizeBytes = statSync(studioSlugPath).size;
  assert.ok(sizeBytes < 22000, `cursos/[slug].astro debe ser modular (<22 KB, actual ${sizeBytes} B)`);

  for (const relPath of [
    'src/components/operacion/studio/StudioFichaTab.astro',
    'src/components/operacion/studio/StudioCurriculoTab.astro',
    'src/components/operacion/studio/StudioEdicionesTab.astro',
    'src/components/operacion/studio/StudioEstudiantesTab.astro',
    'src/components/operacion/studio/StudioScripts.astro',
    'src/pages/operacion/recursos/[slug].astro',
    'src/pages/api/operacion/recursos/relaciones.ts',
    'src/lib/certificado-emision.ts',
  ]) {
    assert.ok(existsSync(join(appRoot, relPath)), `Falta archivo modular KH-05: ${relPath}`);
  }
});

test('KH-PED-011 campo-10-pasos soporta bloques multi-marca, EMT y seguridad preservando retrocompatibilidad', () => {
  const res = validateAndNormalizeBloques([
    {
      __component: 'leccion.campo-10-pasos',
      lesson_key: 'ep-acabados-barniz-1',
      marca_contexto: 'espacios_plus',
      error_frecuente_emt: 'Aplicar barniz poliuretano con humedad ambiental > 80% genera velado lechoso.',
      advertencia_seguridad: 'Usar respirador para vapores orgánicos (P100/OV) y ventilación cruzada.',
      block1_field_question: '¿Cómo diagnosticar la madera antes de sellar?',
      block2_learning_benefit: 'Evita retrabajos y descascaramiento en 6 meses.',
      block3_plain_explanation: 'Verifica humedad < 12% y lijado progresivo 120->180->220.',
      block4_species_stage_example: 'Roble interior en Ibagué con humedad relativa 72%.',
      block5_checklist_json: ['Medir humedad de tabla', 'Limpiar polvo con paño húmedo'],
      block6_practice_task: 'Registra lectura de higrómetro y prueba en retal.',
      block7_practice_module_href: '/configurador-acabados',
      block8_follow_up_insight_family: 'acabados',
      block9_network_category: 'talleres_oficios',
      block10_editorial_meta_json: { version: '1.0.0', sources: ['MPEC-Iwagé'] },
    },
  ]);

  assert.equal(res.ok, true);
  if (res.ok) {
    assert.equal(res.bloques[0].marca_contexto, 'espacios_plus');
    assert.equal(res.bloques[0].block8_follow_up_insight_family, 'acabados');
    assert.equal(res.bloques[0].block9_network_category, 'talleres_oficios');
    assert.ok(res.bloques[0].error_frecuente_emt.includes('velado lechoso'));
    assert.ok(res.bloques[0].advertencia_seguridad.includes('respirador'));
  }
});

test('KH-05.3 / D-PED-04 evaluateFourLevelRubric exige Ejecución >= 3, resto >= 2 y cero faltas críticas', () => {
  const invalidScore = evaluateFourLevelRubric({
    A_diagnostico: 5,
    B_ejecucion: 3,
    C_gestion_errores: 3,
    D_documentacion: 3,
  });
  assert.equal(invalidScore.ok, false);

  const failedExec = evaluateFourLevelRubric({
    A_diagnostico: 3,
    B_ejecucion: 2,
    C_gestion_errores: 3,
    D_documentacion: 3,
  });
  assert.equal(failedExec.ok, true);
  if (failedExec.ok) {
    assert.equal(failedExec.aprobada, false);
    assert.equal(failedExec.estadoRevisionSugerido, 'ajustes_solicitados');
  }

  const failedSafety = evaluateFourLevelRubric({
    A_diagnostico: 4,
    B_ejecucion: 4,
    C_gestion_errores: 4,
    D_documentacion: 4,
    faltaSeguridadCritica: true,
  });
  assert.equal(failedSafety.ok, true);
  if (failedSafety.ok) {
    assert.equal(failedSafety.aprobada, false);
  }

  const passed = evaluateFourLevelRubric({
    A_diagnostico: 3,
    B_ejecucion: 3,
    C_gestion_errores: 2,
    D_documentacion: 3,
  });
  assert.equal(passed.ok, true);
  if (passed.ok) {
    assert.equal(passed.aprobada, true);
    assert.equal(passed.estadoRevisionSugerido, 'aprobada');
    assert.equal(passed.ltemTier, 6);
  }
});

test('KH-05.3 valida reflexión anti-free-riding y separa Participación vs Comprensión vs Desempeño Tier 6', () => {
  const missingRef = validateEntregaPedagogicaFields({
    reflexionMetacognitiva: 'muy bien',
    requiereReflexion: true,
  });
  assert.equal(missingRef.ok, false);

  const validRef = validateEntregaPedagogicaFields({
    reflexionMetacognitiva: 'Ajusté el rango de humedad de secado al notar condensación en la pieza.',
    errorObservadoEmt: 'Primer lote salió opaco por lijado saltado de 120 a 220.',
    requiereReflexion: true,
  });
  assert.equal(validRef.ok, true);

  const layers = classifyLtemLayerProgress({
    progresoPct: 100,
    asistenciaConfirmada: true,
    quizScores: [80, 90],
    entregas: [
      {
        estado_revision: 'aprobada',
        rubrica_evaluacion_json: {
          aprobada: true,
          scores: { A_diagnostico: 3, B_ejecucion: 4, C_gestion_errores: 3, D_documentacion: 3 },
        },
      },
    ],
  });
  assert.equal(layers.capa1Participacion.progresoPct, 100);
  assert.equal(layers.capa2Comprension.promedioPct, 85);
  assert.equal(layers.capa4DesempenoObservable.mejorNivelEjecucion, 4);
  assert.equal(layers.capa4DesempenoObservable.mejorNivelLabel, 'Destacado');
});

test('KH-05.4 / D-06 concilia horas verificables, bloquea desfase D-06 y genera PDF con competencias/rúbrica', async () => {
  const gapFail = computeConciliatedProgramHours({
    modulos: [{ lecciones: [{ duracion_minutos: 45 }] }],
    minutosPracticaCampo: 0,
    horasCertificadasDeclaradas: 6,
    modalidad: 'taller_presencial',
    certificable: true,
  });
  assert.equal(gapFail.conciliadoD06, false);
  assert.equal(gapFail.reason, 'desfase_horario_mayor_30min');

  const conciliated = computeConciliatedProgramHours({
    modulos: [{ lecciones: [{ duracion_minutos: 45 }] }],
    minutosPracticaCampo: 315,
    horasCertificadasDeclaradas: 6,
    modalidad: 'taller_presencial',
    certificable: true,
  });
  assert.equal(conciliated.conciliadoD06, true);
  assert.equal(conciliated.totalMinutes, 360);

  const deniedByRubric = evaluateCertificateEligibility({
    reglas: {
      minProgresoPct: 100,
      requiereAsistencia: true,
      requierePracticaAprobada: true,
      requiereRubrica4N: true,
      requiereReflexionMetacognitiva: true,
    },
    progresoPct: 100,
    asistenciaConfirmada: true,
    entregas: [{ estado_revision: 'aprobada', rubrica_evaluacion_json: null }],
    horasConciliacion: conciliated,
    enforceD06: true,
  });
  assert.equal(deniedByRubric.eligible, false);
  assert.ok(deniedByRubric.missingReasons.length >= 2);

  const rubric = evaluateFourLevelRubric({
    A_diagnostico: 3,
    B_ejecucion: 4,
    C_gestion_errores: 3,
    D_documentacion: 3,
  });
  assert.equal(rubric.ok, true);

  const eligOk = evaluateCertificateEligibility({
    reglas: {
      minProgresoPct: 100,
      requiereAsistencia: true,
      requierePracticaAprobada: true,
      requiereRubrica4N: true,
      requiereReflexionMetacognitiva: true,
    },
    progresoPct: 100,
    asistenciaConfirmada: true,
    entregas: [
      {
        estado_revision: 'aprobada',
        reflexion_metacognitiva: 'Documenté los tres errores frecuentes y validé el protocolo.',
        rubrica_evaluacion_json: rubric,
      },
    ],
    horasConciliacion: conciliated,
    enforceD06: true,
  });
  assert.equal(eligOk.eligible, true);

  const compSummary = buildValidatedCompetenciesSummary(
    [{ codigo: 'COMP-NAT-02', nombre: 'Diseño seguro de experiencias', nivelEsperado: 'solido' }],
    rubric,
  );
  assert.equal(compSummary[0].nivelAlcanzado, 4);

  const gb = buildGradebookRows({
    totalLecciones: 1,
    reglasCertificado: {
      minProgresoPct: 100,
      requierePracticaAprobada: true,
      requiereRubrica4N: true,
    },
    horasConciliacion: conciliated,
    enforceD06: true,
    matriculas: [
      {
        documentId: 'mat_rub_1',
        codigo: 'MAT-RUB-1',
        estado: 'activa',
        progreso_pct: 100,
        estudiante: { nombre: 'Camila', email: 'camila@iwage.co' },
        entregas: [{ documentId: 'ent_1', estado_revision: 'aprobada', rubrica_evaluacion_json: rubric }],
      },
    ],
  });
  assert.equal(gb.rows[0].eligible, true);
  assert.equal(gb.stats.aprobadasTier6, 1);

  const pdfBytes = await buildCertificatePdfBytes({
    codigo: 'HUB-CERT-KH05OK',
    nombreTitular: 'Camila Productora',
    tituloPrograma: 'Diseño de Experiencias Bosque de Niebla',
    marcaNombre: 'Iwagé Natura',
    horasCertificadas: 6,
    horasDigitalesMinutos: 45,
    horasPracticaMinutos: 315,
    competenciasValidadas: compSummary,
    nivelRubrica: rubric,
    emitidoAt: '2026-11-29T13:00:00.000Z',
    verifyUrl: 'https://formacion.iwage.co/verificar/HUB-CERT-KH05OK',
  });
  assert.equal(Buffer.from(pdfBytes.slice(0, 5)).toString('ascii'), '%PDF-');
});

test('KH-05.2 buildKh05ReconciliationPlan retira descargables, consolida 8 rutas BioCorral part_of y concilia D-06', () => {
  const plan = buildKh05ReconciliationPlan({
    programas: [
      {
        documentId: 'p_guia',
        slug: 'tierras-protocolo-vap-propietarios',
        modalidad: 'guia_kit',
        certificable: true,
        horas_certificadas: 2,
        modulos: [{ lecciones: [{ duracion_minutos: 35 }] }],
      },
      {
        documentId: 'p_escuela',
        slug: 'escuela-operacion-iwagranja',
        modalidad: 'microleccion_ruta',
        certificable: true,
        horas_certificadas: 8,
        modulos: [{ lecciones: [{ duracion_minutos: 36 }] }],
      },
      {
        documentId: 'p_ruta1',
        slug: 'iwg-ruta-manejo-bienestar',
        modalidad: 'microleccion_ruta',
        certificable: true,
        horas_certificadas: 1,
        modulos: [{ lecciones: [{ duracion_minutos: 4 }] }],
      },
      {
        documentId: 'p_meli',
        slug: 'taller-meliponicultura-basica',
        modalidad: 'taller_presencial',
        certificable: true,
        horas_certificadas: 14,
        modulos: [{ lecciones: [{ duracion_minutos: 345 }] }],
      },
    ],
    recursos: [
      { documentId: 'r_escuela', slug: 'escuela-operacion-iwagranja', tipo_recurso: 'programa_ruta' },
      { documentId: 'r_ruta1', slug: 'iwg-ruta-manejo-bienestar', tipo_recurso: 'microleccion' },
      { documentId: 'r_meli', slug: 'taller-meliponicultura-basica', tipo_recurso: 'taller' },
    ],
    relacionesExistentes: [],
  });

  assert.equal(plan.summary.descargablesNoCertificables, 1);
  assert.equal(plan.summary.microRutasConsolidadas, 1);
  assert.equal(plan.summary.cursosYTalleresConciliados, 2);
  assert.equal(plan.relationsToCreate.length, 1);
  assert.equal(plan.relationsToCreate[0].tipo_relacion, 'part_of');
  assert.equal(plan.relationsToCreate[0].destinoSlug, 'escuela-operacion-iwagranja');

  const escuelaUpd = plan.programUpdates.find((p) => p.slug === 'escuela-operacion-iwagranja');
  assert.equal(escuelaUpd?.horas_certificadas, 4);
  assert.equal(escuelaUpd?.minutos_practica_campo, 204);
  assert.equal(escuelaUpd?.reglas_certificado_json.requiereRubrica4N, true);

  const meliUpd = plan.programUpdates.find((p) => p.slug === 'taller-meliponicultura-basica');
  assert.equal(meliUpd?.horas_certificadas, 14);
  assert.equal(meliUpd?.minutos_practica_campo, 495);
  assert.equal(meliUpd?.reglas_certificado_json.requiereAsistencia, true);
});
