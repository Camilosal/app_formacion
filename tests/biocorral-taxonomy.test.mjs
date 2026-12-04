import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOCORRAL_MASTER_LESSONS,
  BIOCORRAL_MODULES,
  BIOCORRAL_PURPOSES,
  BIOCORRAL_SEED_MICROLESSONS,
  BIOCORRAL_STAGES,
  findMasterLessonByKey,
  getModuleByKey,
  mapPurposeToMasterCode,
  normalizePurposeKey,
  resolveBioCorralStationContext,
  resolveMissionBlueprint,
} from '../src/lib/biocorral-taxonomy.mjs';
import {
  ALL_PILOT_LESSON_SPECS,
  FULL_LESSON_SPEC_BY_KEY,
  buildFullLessonBlocks,
  getFullLessonBlocksByKey,
} from '../src/lib/biocorral-lesson-content.mjs';
import {
  buildFieldWorksheetPdfBytes,
  getFieldWorksheetBlockForLessonKey,
} from '../src/lib/biocorral-field-sheets.mjs';
import { PILOTO_P1_LESSON_SPECS } from '../src/lib/biocorral-lessons-p1.mjs';
import { PILOTO_P6_AND_CORE_LESSON_SPECS } from '../src/lib/biocorral-lessons-p6-core.mjs';
import { RESTANTE_P2_TO_P7_LESSON_SPECS } from '../src/lib/biocorral-lessons-p2-p5-p7.mjs';

const INTERNAL_CODE_RE = /\b(RM\d{2}|P[1-7]|esc-[a-z0-9-]+|COM-[A-Z0-9-]+)\b/;
const VAK_RE = /\b(estilos?\s+de\s+aprendizaje|kinest[eé]sic[oa]s?|visual\s+y\s+auditivo)\b/i;

test('Taxonomía BioCorral <-> Formación define exactamente 7 propósitos, 5 tramos, 14 módulos y 56 lecciones', () => {
  assert.equal(BIOCORRAL_PURPOSES.length, 7);
  assert.equal(BIOCORRAL_STAGES.length, 5);
  assert.equal(BIOCORRAL_MODULES.length, 14);
  assert.equal(BIOCORRAL_MASTER_LESSONS.length, 56);

  const uniqueKeys = new Set(BIOCORRAL_MASTER_LESSONS.map((l) => l.canonicalKey));
  assert.equal(uniqueKeys.size, 56);

  const stageKeys = new Set(BIOCORRAL_STAGES.map((s) => s.key));
  for (const mod of BIOCORRAL_MODULES) {
    assert.ok(stageKeys.has(mod.stageKey), `Módulo ${mod.moduleKey} sin tramo válido`);
    assert.ok(findMasterLessonByKey(mod.inauguralLessonKey), `Falta lección inaugural ${mod.inauguralLessonKey}`);
  }
});

test('Ningún nombre o etiqueta visible al usuario expone llaves o códigos internos', () => {
  for (const p of BIOCORRAL_PURPOSES) {
    assert.doesNotMatch(p.label, INTERNAL_CODE_RE);
    assert.doesNotMatch(p.shortLabel, INTERNAL_CODE_RE);
    assert.doesNotMatch(p.description, INTERNAL_CODE_RE);
  }
  for (const s of BIOCORRAL_STAGES) {
    assert.doesNotMatch(s.title, INTERNAL_CODE_RE);
    assert.doesNotMatch(s.description, INTERNAL_CODE_RE);
  }
  for (const m of BIOCORRAL_MODULES) {
    assert.doesNotMatch(m.title, INTERNAL_CODE_RE);
    assert.doesNotMatch(m.objective, INTERNAL_CODE_RE);
  }
  for (const l of BIOCORRAL_MASTER_LESSONS) {
    assert.doesNotMatch(l.title, INTERNAL_CODE_RE);
  }
  for (const mic of BIOCORRAL_SEED_MICROLESSONS) {
    assert.doesNotMatch(mic.title, INTERNAL_CODE_RE);
    assert.doesNotMatch(mic.fieldQuestion, INTERNAL_CODE_RE);
  }
});

test('Normaliza alias legacy reproduccion -> sanidad_bienestar y resuelve las 8 microlecciones reclasificadas + P1', () => {
  assert.equal(normalizePurposeKey('reproduccion'), 'sanidad_bienestar');
  assert.equal(mapPurposeToMasterCode('reproduccion'), 'P4');
  assert.equal(mapPurposeToMasterCode('diversificacion'), 'P2');

  const expectedLegacyReclass = {
    'esc-tech-offline-qr-v1': 'RM02.L03',
    'esc-manejo-espacio-v1': 'RM03.L01',
    'esc-nutricion-comederos-v1': 'RM04.L02',
    'esc-sanidad-observacion-v1': 'RM05.L01',
    'esc-produccion-lectura-v1': 'RM06.L01',
    'esc-economia-margen-v1': 'RM09.L03',
    'esc-comercio-oferta-v1': 'RM10.L02',
    'esc-sostenibilidad-mermas-v1': 'RM11.L01',
  };

  for (const [legacyKey, canonicalKey] of Object.entries(expectedLegacyReclass)) {
    const found = findMasterLessonByKey(legacyKey);
    assert.ok(found, `Falta equivalencia legacy ${legacyKey}`);
    assert.equal(found.canonicalKey, canonicalKey);
  }

  const coveredModules = new Set(BIOCORRAL_SEED_MICROLESSONS.map((m) => m.moduleKey));
  assert.equal(coveredModules.size, 14, 'Las microlecciones iniciales deben cubrir los 14 módulos');

  const p1Mission = resolveMissionBlueprint({ purposes: ['hogar'], primaryPurpose: 'hogar' });
  assert.deepEqual(p1Mission.moduleKeys, ['RM01', 'RM02', 'RM06', 'RM08', 'RM14']);
  assert.equal(getModuleByKey('RM08')?.title, 'Autoconsumo y disponibilidad familiar');
});

test('Catálogo de microlecciones incluye las 36 semillas ordenadas y cubre los 7 propósitos sin códigos internos', () => {
  assert.equal(BIOCORRAL_SEED_MICROLESSONS.length, 36);
  const orders = BIOCORRAL_SEED_MICROLESSONS.map((m) => m.order);
  assert.deepEqual(
    orders,
    Array.from({ length: 36 }, (_, i) => i + 1),
  );
  for (const requiredKey of [
    'RM02.L01',
    'RM02.L04',
    'RM03.L02',
    'RM04.L01',
    'RM04.L03',
    'RM04.L04',
    'RM05.L02',
    'RM05.L03',
    'RM05.L04',
    'RM06.L02',
    'RM06.L04',
    'RM07.L02',
    'RM09.L01',
    'RM09.L02',
    'RM10.L03',
    'RM11.L02',
    'RM11.L03',
  ]) {
    const found = BIOCORRAL_SEED_MICROLESSONS.find((m) => m.canonicalKey === requiredKey);
    assert.ok(found, `Falta microlección ${requiredKey}`);
  }
  for (const mic of BIOCORRAL_SEED_MICROLESSONS) {
    const joined = [
      mic.title,
      mic.fieldQuestion,
      mic.learningBenefit,
      mic.plainExplanation,
      mic.speciesStageExample,
      mic.practiceTask,
      ...(mic.checklist || []),
    ].join(' ');
    assert.doesNotMatch(joined, INTERNAL_CODE_RE, `Código interno visible en microlección ${mic.canonicalKey}`);
    assert.doesNotMatch(joined, VAK_RE, `Término VAK en microlección ${mic.canonicalKey}`);
    assert.doesNotMatch(joined, /app\.iwage\.co/i);
  }
});

test('Las 56 lecciones completas (16 P1 + 13 P6/Core + 27 P2-P5/P7) construyen bloques válidos sin vacíos restantes', () => {
  assert.equal(ALL_PILOT_LESSON_SPECS.length, 56);
  assert.equal(FULL_LESSON_SPEC_BY_KEY.size, 56);
  assert.equal(PILOTO_P1_LESSON_SPECS.length, 16);
  assert.equal(PILOTO_P6_AND_CORE_LESSON_SPECS.length, 13);
  assert.equal(RESTANTE_P2_TO_P7_LESSON_SPECS.length, 27);

  let builtCount = 0;
  let stubCount = 0;
  for (const lec of BIOCORRAL_MASTER_LESSONS) {
    const blocks = getFullLessonBlocksByKey(lec.canonicalKey);
    if (blocks) {
      builtCount += 1;
      assert.ok(blocks.length >= 4, `Lección ${lec.canonicalKey} debe tener al menos 4 bloques`);
      const components = blocks.map((b) => b.__component);
      assert.ok(components.includes('leccion.texto-enriquecido'), `${lec.canonicalKey} sin texto enriquecido`);
      assert.ok(components.includes('leccion.checklist'), `${lec.canonicalKey} sin checklist`);
      assert.ok(components.includes('leccion.quiz'), `${lec.canonicalKey} sin quiz`);
      const spec = FULL_LESSON_SPEC_BY_KEY.get(lec.canonicalKey);
      if (spec?.bioCorralHref) {
        assert.ok(components.includes('leccion.referencia-externa'), `${lec.canonicalKey} con bioCorralHref sin referencia externa`);
      }

      const serialized = JSON.stringify(blocks);
      assert.doesNotMatch(serialized, INTERNAL_CODE_RE, `Código interno en bloques de ${lec.canonicalKey}`);
      assert.doesNotMatch(serialized, VAK_RE, `Neuromito VAK en bloques de ${lec.canonicalKey}`);
      assert.doesNotMatch(serialized, /app\.iwage\.co/i, `URL legacy app.iwage.co en ${lec.canonicalKey}`);
      if (spec?.bioCorralHref) {
        assert.match(serialized, /https:\/\/biocorral\.iwage\.co\//, `Debe enlazar BioCorral vigente en ${lec.canonicalKey}`);
      }
    } else {
      stubCount += 1;
    }
  }

  assert.equal(builtCount, 56);
  assert.equal(stubCount, 0);

  const sample = ALL_PILOT_LESSON_SPECS[0];
  assert.ok(buildFullLessonBlocks(sample).length >= 4);
});

test('Decisiones editoriales: solo 3 previews públicas, rutas 1:1 con BioCorral, quizzes balanceados y multiespecie', () => {
  const freeKeys = BIOCORRAL_MASTER_LESSONS.filter((l) => l.isFreePreview).map((l) => l.canonicalKey);
  assert.deepEqual(freeKeys, ['RM01.L01', 'RM01.L02', 'RM01.L03']);

  const microByKey = new Map(BIOCORRAL_SEED_MICROLESSONS.map((m) => [m.canonicalKey, m]));
  for (const spec of ALL_PILOT_LESSON_SPECS) {
    const micro = microByKey.get(spec.canonicalKey);
    if (micro) {
      assert.equal(
        spec.bioCorralHref,
        micro.practiceModuleHref,
        `Ruta divergente entre lección y microlección en ${spec.canonicalKey}`,
      );
      assert.equal(
        spec.guideSlug,
        micro.appGuideSlug,
        `Guía divergente entre lección y microlección en ${spec.canonicalKey}`,
      );
    }
  }

  const counts = [0, 0, 0];
  for (const spec of ALL_PILOT_LESSON_SPECS) {
    assert.equal(spec.quiz.length, 2, `Quiz debe tener 2 preguntas en ${spec.canonicalKey}`);
    const [q1, q2] = spec.quiz;
    assert.notEqual(q1.correcta, q2.correcta, `No repetir mismo índice en ${spec.canonicalKey}`);
    counts[q1.correcta] += 1;
    counts[q2.correcta] += 1;
  }
  assert.deepEqual(counts, [37, 38, 37]);

  for (const groupSpecs of [
    PILOTO_P1_LESSON_SPECS,
    PILOTO_P6_AND_CORE_LESSON_SPECS,
    RESTANTE_P2_TO_P7_LESSON_SPECS,
  ]) {
    const corpus = JSON.stringify(groupSpecs).toLowerCase();
    for (const animal of ['pollo', 'cuy', 'conejo', 'pato']) {
      assert.match(corpus, new RegExp(animal, 'i'), `Falta ejemplo de ${animal}`);
    }
  }
});

test('resolveBioCorralStationContext resuelve los 14 módulos por legacyRouteSlug, modulo o estación sin 404', () => {
  for (const mod of BIOCORRAL_MODULES) {
    const byLegacy = resolveBioCorralStationContext({ rawSlug: mod.legacyRouteSlug });
    assert.equal(byLegacy.module?.moduleKey, mod.moduleKey, `No resolvió ${mod.legacyRouteSlug}`);
    assert.ok(byLegacy.lesson?.checklist?.length, `Falta checklist contextual para ${mod.moduleKey}`);
  }

  const byRouteUnderscore = resolveBioCorralStationContext({
    rawSlug: 'escuela-operacion-iwagranja',
    modulo: 'diagnostico_mejora',
    leccion: 'que-me-gustaria-que-funcionara-mejor',
  });
  assert.equal(byRouteUnderscore.module?.moduleKey, 'RM01');
  assert.equal(byRouteUnderscore.lesson?.canonicalKey, 'RM01.L01');

  const byStation = resolveBioCorralStationContext({
    rawSlug: 'escuela-operacion-iwagranja',
    estacion: 'granja_reproduccion_reemplazo',
  });
  assert.equal(byStation.module?.moduleKey, 'RM07');
});

test('Los 14 módulos inaugurales incluyen ficha de campo descargable PDF válida sin códigos internos', async () => {
  let worksheetsInBlocks = 0;
  for (const mod of BIOCORRAL_MODULES) {
    const desc = getFieldWorksheetBlockForLessonKey(mod.inauguralLessonKey);
    assert.ok(desc, `Falta ficha descargable para ${mod.moduleKey} (${mod.inauguralLessonKey})`);
    assert.doesNotMatch(desc.titulo, INTERNAL_CODE_RE);
    assert.doesNotMatch(desc.ruta_privada, INTERNAL_CODE_RE);
    assert.equal(desc.requiere_matricula, mod.moduleKey !== 'RM01');

    const blocks = getFullLessonBlocksByKey(mod.inauguralLessonKey);
    assert.ok(
      blocks?.some((b) => b.__component === 'leccion.recurso-descargable' && b.ruta_privada === desc.ruta_privada),
      `Bloque descargable faltante en ${mod.inauguralLessonKey}`,
    );
    worksheetsInBlocks += 1;
  }
  assert.equal(worksheetsInBlocks, 14);

  const sampleMod = BIOCORRAL_MODULES[0];
  const sampleMicro = BIOCORRAL_SEED_MICROLESSONS.filter((m) => m.moduleKey === sampleMod.moduleKey);
  const bytes = await buildFieldWorksheetPdfBytes({
    moduleMeta: sampleMod,
    fullSpec: FULL_LESSON_SPEC_BY_KEY.get(sampleMod.inauguralLessonKey),
    microLessons: sampleMicro,
  });
  assert.ok(Buffer.from(bytes).toString('latin1', 0, 5) === '%PDF-', 'Debe generar cabecera PDF válida');
});
