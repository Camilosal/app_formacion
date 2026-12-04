#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import path from 'node:path';
import {
  BIOCORRAL_MASTER_LESSONS,
  BIOCORRAL_MODULES,
  BIOCORRAL_SEED_MICROLESSONS,
} from '../src/lib/biocorral-taxonomy.mjs';
import { getFullLessonBlocksByKey } from '../src/lib/biocorral-lesson-content.mjs';

function loadEnvFile(filePath) {
  try {
    const raw = readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const idx = trimmed.indexOf('=');
      if (idx <= 0) continue;
      const k = trimmed.slice(0, idx).trim();
      let v = trimmed.slice(idx + 1).trim();
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
        v = v.slice(1, -1);
      }
      if (!process.env[k]) process.env[k] = v;
    }
  } catch {
    // optional
  }
}

loadEnvFile(path.resolve(process.cwd(), '.env'));
loadEnvFile('/home/ubuntu/negocio/.env');

const STRAPI_URL = (process.env.STRAPI_URL || process.env.STRAPI_FORMACION_URL || 'http://127.0.0.1:1341').replace(/\/+$/, '');
const STRAPI_TOKEN = (process.env.STRAPI_TOKEN || process.env.STRAPI_FORMACION_TOKEN || '').trim();
if (!STRAPI_TOKEN) {
  console.error('Falta STRAPI_TOKEN en el entorno.');
  process.exit(1);
}

async function api(method, endpoint, body) {
  const res = await fetch(`${STRAPI_URL}/api/${endpoint.replace(/^\/+/, '')}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${STRAPI_TOKEN}`,
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${method} ${endpoint} -> HTTP ${res.status}: ${JSON.stringify(parsed)}`);
  }
  return parsed;
}

const consolidatedPracticeBlocks = JSON.parse(
  readFileSync(new URL('../src/lib/biocorral-practicas-consolidadas.json', import.meta.url), 'utf8'),
);

const LEGACY_MODULE_TO_RM = {
  'Manejo animal y bienestar': 'RM03',
  'Nutrición y bodega': 'RM04',
  'Sanidad y bioseguridad': 'RM05',
  'Producción y calidad': 'RM06',
  'Gestión económica': 'RM09',
  'Comercialización y red': 'RM10',
  'Tecnología de campo': 'RM02',
  'Sostenibilidad y mejora': 'RM11',
};

const LEGACY_LESSON_TO_RM = {
  'esc-manejo-espacio-v1': 'RM03.L01',
  'esc-nutricion-comederos-v1': 'RM04.L02',
  'esc-sanidad-observacion-v1': 'RM05.L01',
  'esc-produccion-lectura-v1': 'RM06.L01',
  'esc-economia-margen-v1': 'RM09.L03',
  'esc-comercio-oferta-v1': 'RM10.L02',
  'esc-tech-offline-qr-v1': 'RM02.L03',
  'esc-sostenibilidad-mermas-v1': 'RM11.L01',
};

async function main() {
  // 1. Localizar programa bandera y recurso relacionado, y alinear copy BioCorral (14 módulos / 5 tramos)
  const progRes = await api(
    'GET',
    'programas?status=published&filters[slug][$eq]=escuela-operacion-iwagranja&populate[recurso_conocimiento][fields][0]=documentId&populate[modulos][populate][lecciones][fields][0]=documentId',
  );
  const programa = progRes?.data?.[0];
  if (!programa?.documentId) {
    throw new Error('No se encontró el programa escuela-operacion-iwagranja en Strapi.');
  }
  const recursoDocId = programa.recurso_conocimiento?.documentId || null;

  const newProgTitle = 'Escuela de Operación BioCorral: Ruta Maestra de Campo';
  const newProgSubtitle =
    '14 módulos en 5 tramos y 7 propósitos: manejo animal, nutrición, sanidad, reproducción, hogar, finanzas y circularidad';
  const newProgSummary =
    'Formación práctica en campo organizada por tramos de aprendizaje y conectada directamente a los módulos operativos de biocorral.iwage.co.';
  const newProgDesc =
    'Aprende a operar tu granja apoyándote en BioCorral. Sus 14 módulos traducen buenas prácticas zootécnicas, sanitarias, alimenticias, financieras y de circularidad en acciones concretas dentro de tu finca.';

  await api('PUT', `programas/${programa.documentId}?status=published`, {
    data: {
      titulo: newProgTitle,
      subtitulo: newProgSubtitle,
      descripcion_corta: newProgSummary,
      descripcion: newProgDesc,
      url_vitrina_origen: 'https://biocorral.iwage.co/escuela',
    },
  });

  if (recursoDocId) {
    await api('PUT', `recursos-conocimiento/${recursoDocId}?status=published`, {
      data: {
        titulo: newProgTitle,
        subtitulo: newProgSubtitle,
        resumen: newProgSummary,
        descripcion: newProgDesc,
      },
    });

    const offerRes = await api(
      'GET',
      'ofertas-comerciales?status=published&filters[codigo][$eq]=OF-escuela-operacion-iwagranja-1&pagination[pageSize]=1',
    );
    const offerDocId = offerRes?.data?.[0]?.documentId || null;
    if (offerDocId) {
      await api('PUT', `ofertas-comerciales/${offerDocId}?status=published`, {
        data: { titulo: newProgTitle },
      });
    }
  }

  const marcaRes = await api(
    'GET',
    'marcas-origen?status=published&filters[slug][$eq]=app_iwagranja&pagination[pageSize]=1',
  );
  const marcaDocId = marcaRes?.data?.[0]?.documentId || null;
  if (marcaDocId) {
    await api('PUT', `marcas-origen/${marcaDocId}?status=published`, {
      data: {
        nombre: 'Escuela BioCorral',
        dominio_publico: 'https://biocorral.iwage.co',
        descripcion:
          '14 módulos curriculares de campo organizados en 5 tramos y 7 propósitos, conectados directamente a la operación en BioCorral.',
      },
    });
  }

  // 2. Consultar todos los módulos actuales del programa (published y draft)
  const modRes = await api(
    'GET',
    `modulos?status=published&filters[programa][documentId][$eq]=${programa.documentId}&pagination[pageSize]=100&populate[lecciones][populate]=bloques`,
  );
  const existingModules = Array.isArray(modRes?.data) ? modRes.data : [];

  const moduleByTitle = new Map(existingModules.map((m) => [String(m.titulo || '').trim(), m]));
  const moduleDocByKey = new Map();

  for (const modDef of BIOCORRAL_MODULES) {
    let existing = moduleByTitle.get(modDef.title) || null;
    if (!existing) {
      const legacyTitle = Object.entries(LEGACY_MODULE_TO_RM).find(([, mk]) => mk === modDef.moduleKey)?.[0];
      if (legacyTitle) existing = moduleByTitle.get(legacyTitle) || null;
    }

    const payload = {
      titulo: modDef.title,
      descripcion: modDef.objective,
      orden: modDef.order,
      programa: programa.documentId,
    };

    if (existing?.documentId) {
      const updated = await api('PUT', `modulos/${existing.documentId}?status=published`, {
        data: payload,
      });
      moduleDocByKey.set(modDef.moduleKey, updated.data.documentId);
    } else {
      const created = await api('POST', 'modulos?status=published', { data: payload });
      moduleDocByKey.set(modDef.moduleKey, created.data.documentId);
    }
  }

  // 3. Indexar todas las lecciones existentes del programa
  const lecRes = await api(
    'GET',
    `lecciones?status=published&filters[modulo][programa][documentId][$eq]=${programa.documentId}&pagination[pageSize]=200&populate=bloques`,
  );
  const existingLessons = Array.isArray(lecRes?.data) ? lecRes.data : [];
  const lessonByExtOrSlug = new Map();
  for (const lec of existingLessons) {
    if (lec.external_lesson_key) {
      const mapped = LEGACY_LESSON_TO_RM[lec.external_lesson_key] || lec.external_lesson_key;
      lessonByExtOrSlug.set(mapped, lec);
      lessonByExtOrSlug.set(lec.external_lesson_key, lec);
    }
    if (lec.slug) {
      const mapped = LEGACY_LESSON_TO_RM[lec.slug] || lec.slug;
      lessonByExtOrSlug.set(mapped, lec);
      lessonByExtOrSlug.set(lec.slug, lec);
    }
  }

  const lessonDocByCanonical = new Map();
  let updatedLessons = 0;
  let createdLessons = 0;
  let populatedLessons = 0;

  for (const lecDef of BIOCORRAL_MASTER_LESSONS) {
    const modDocId = moduleDocByKey.get(lecDef.moduleKey);
    if (!modDocId) throw new Error(`Falta moduleDocId para ${lecDef.moduleKey}`);

    const existing =
      lessonByExtOrSlug.get(lecDef.canonicalKey) ||
      lessonByExtOrSlug.get(lecDef.slug) ||
      null;

    const pilotBlocks = getFullLessonBlocksByKey(lecDef.canonicalKey);
    if (pilotBlocks && consolidatedPracticeBlocks[lecDef.canonicalKey]) {
      pilotBlocks.push(consolidatedPracticeBlocks[lecDef.canonicalKey]);
    }
    if (pilotBlocks) populatedLessons += 1;

    const data = {
      titulo: lecDef.title,
      slug: lecDef.slug,
      orden: lecDef.order,
      duracion_minutos: lecDef.durationMinutes,
      nivel_acceso: lecDef.level,
      es_preview_gratis: Boolean(lecDef.isFreePreview),
      external_lesson_key: lecDef.canonicalKey,
      modulo: modDocId,
      ...(pilotBlocks ? { bloques: pilotBlocks } : {}),
    };

    if (existing?.documentId) {
      const res = await api('PUT', `lecciones/${existing.documentId}?status=published`, { data });
      lessonDocByCanonical.set(lecDef.canonicalKey, res.data.documentId);
      updatedLessons += 1;
    } else {
      const res = await api('POST', 'lecciones?status=published', {
        data: {
          ...data,
          bloques: pilotBlocks || [],
        },
      });
      lessonDocByCanonical.set(lecDef.canonicalKey, res.data.documentId);
      createdLessons += 1;
    }
  }

  // 4. Sembrar o actualizar colección microlecciones-contextuales
  const microRes = await api(
    'GET',
    'microlecciones-contextuales?status=published&pagination[pageSize]=200',
  );
  const existingMicros = new Map(
    (Array.isArray(microRes?.data) ? microRes.data : []).map((m) => [
      String(m.canonical_key || '').trim(),
      m,
    ]),
  );

  let updatedMicros = 0;
  let createdMicros = 0;
  for (const seed of BIOCORRAL_SEED_MICROLESSONS) {
    const leccionDocId = lessonDocByCanonical.get(seed.canonicalKey) || null;
    const data = {
      canonical_key: seed.canonicalKey,
      legacy_key: seed.legacyKey || null,
      module_key: seed.moduleKey,
      stage_key: seed.stageKey,
      titulo: seed.title,
      pregunta_campo: seed.fieldQuestion,
      beneficio_operativo: seed.learningBenefit,
      explicacion_breve: seed.plainExplanation,
      ejemplo_especie_etapa: seed.speciesStageExample,
      checklist_json: [...seed.checklist],
      tarea_practica: seed.practiceTask,
      pantalla_biocorral_href: seed.practiceModuleHref,
      familia_insight: seed.insightFamily,
      categoria_red: seed.networkCategory,
      propositos_json: [...seed.purposeKeys],
      especies_json: [...seed.species],
      duracion_minutos: seed.durationMinutes,
      nivel_acceso: seed.accessLevel,
      guia_app_slug: seed.appGuideSlug,
      version_editorial: '1.0.0',
      estado_editorial: 'publicada',
      editorial_meta_json: {
        version: '1.0.0',
        sources: ['Ruta Maestra BioCorral v0.2'],
        appGuideSlug: seed.appGuideSlug,
      },
      orden: seed.order,
      ...(leccionDocId ? { leccion_completa: leccionDocId } : {}),
      ...(recursoDocId ? { recurso_relacionado: recursoDocId } : {}),
    };

    const existing = existingMicros.get(seed.canonicalKey);
    if (existing?.documentId) {
      await api('PUT', `microlecciones-contextuales/${existing.documentId}?status=published`, { data });
      updatedMicros += 1;
    } else {
      await api('POST', 'microlecciones-contextuales?status=published', { data });
      createdMicros += 1;
    }
  }

  console.log(
    JSON.stringify({
      ok: true,
      programaDocumentId: programa.documentId,
      modulosTotal: moduleDocByKey.size,
      leccionesTotal: lessonDocByCanonical.size,
      leccionesCreadas: createdLessons,
      leccionesActualizadas: updatedLessons,
      leccionesConContenido: populatedLessons,
      microleccionesCreadas: createdMicros,
      microleccionesActualizadas: updatedMicros,
    }),
  );
}

main().catch((err) => {
  console.error('Error sembrando Ruta Maestra:', err?.message || err);
  process.exit(1);
});
