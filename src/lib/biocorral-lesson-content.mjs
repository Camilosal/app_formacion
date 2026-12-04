import { PILOTO_P1_LESSON_SPECS } from './biocorral-lessons-p1.mjs';
import { PILOTO_P6_AND_CORE_LESSON_SPECS } from './biocorral-lessons-p6-core.mjs';
import { RESTANTE_P2_TO_P7_LESSON_SPECS } from './biocorral-lessons-p2-p5-p7.mjs';
import { getFieldWorksheetBlockForLessonKey } from './biocorral-field-sheets.mjs';
import { validateAndNormalizeBloques } from './bloques-builder-core.mjs';

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function buildFrameworkHtml(spec) {
  const criteriaItems = spec.criteriosTecnicos
    .map((item) => `<li>${item}</li>`)
    .join('');

  const adaptationRows = spec.adaptacionContexto
    .map(
      (row) =>
        `<tr><td><strong>${escapeHtml(row.eje)}</strong></td><td>${escapeHtml(row.criterio)}</td></tr>`,
    )
    .join('');

  return [
    `<p>${escapeHtml(spec.conceptoResumen)}</p>`,
    '<h3>Criterios clave para decidir en campo</h3>',
    `<ul>${criteriaItems}</ul>`,
    '<h3>Cómo se adapta según tu contexto</h3>',
    '<table class="rt-table"><thead><tr><th>Escenario</th><th>Ajuste recomendado</th></tr></thead>' +
      `<tbody>${adaptationRows}</tbody></table>`,
    `<div class="rt-callout rt-callout-warning"><p><strong>Errores frecuentes y alcance:</strong> ${escapeHtml(
      spec.erroresYLimites,
    )}</p></div>`,
  ].join('');
}

function buildActivityHtml(spec) {
  return [
    '<p>Esta lección se consolida practicando en tu unidad o grupo en tres momentos consecutivos:</p>',
    '<ol>' +
      `<li><strong>Preparación breve (5–12 min):</strong> ${escapeHtml(spec.preparacion)}</li>` +
      `<li><strong>Práctica inicial (15–45 min):</strong> ${escapeHtml(spec.practicaInicial)}</li>` +
      `<li><strong>Repetición en la operación normal:</strong> ${escapeHtml(spec.repeticion)}</li>` +
      '</ol>',
    '<h3>Reparto de responsabilidades durante el acompañamiento</h3>',
    '<ul>' +
      `<li><strong>Lo que ejecuta quien opera la unidad:</strong> ${escapeHtml(spec.rolParticipante)}</li>` +
      `<li><strong>Lo que acompaña y contrasta el técnico o facilitador:</strong> ${escapeHtml(
        spec.rolFacilitador,
      )}</li>` +
      `<li><strong>Contingencia sin señal o sin dispositivo:</strong> ${escapeHtml(spec.contingenciaPapel)}</li>` +
      '</ul>',
    `<div class="rt-callout rt-callout-tip"><p><strong>Evidencia sugerida para esta lección:</strong> ${escapeHtml(
      spec.evidenciaAula,
    )}</p><p><em>La revisión distingue cuatro niveles de desempeño: Autónomo, Con apoyo (anotando cuál), No demostrado y No observable.</em></p></div>`,
  ].join('');
}

export function buildFullLessonBlocks(spec) {
  const blocks = [
    {
      __component: 'leccion.texto-enriquecido',
      titulo: 'Marco técnico y criterios de decisión',
      contenido: buildFrameworkHtml(spec),
    },
    {
      __component: 'leccion.texto-enriquecido',
      titulo: 'Guía de actividad en campo, roles y evaluación',
      contenido: buildActivityHtml(spec),
    },
    {
      __component: 'leccion.checklist',
      titulo: 'Criterios de logro observables',
      items_json: [...spec.criteriosLogro],
    },
    {
      __component: 'leccion.quiz',
      titulo: 'Comprobación de criterio en situaciones reales',
      puntaje_minimo: 70,
      preguntas_json: spec.quiz.map((q) => ({
        pregunta: q.pregunta,
        opciones: [...q.opciones],
        correcta: q.correcta,
        explicacion: q.explicacion,
      })),
    },
  ];

  const worksheetBlock = getFieldWorksheetBlockForLessonKey(spec.canonicalKey);
  if (worksheetBlock) {
    blocks.push(worksheetBlock);
  }

  if (spec.bioCorralHref) {
    const cleanPath = spec.bioCorralHref.startsWith('/') ? spec.bioCorralHref : `/${spec.bioCorralHref}`;
    blocks.push({
      __component: 'leccion.referencia-externa',
      titulo: spec.bioCorralLabel || 'Abrir pantalla relacionada en BioCorral',
      fuente: 'guia_iwagranja',
      url: `https://biocorral.iwage.co${cleanPath}`,
      resumen: spec.guideSlug
        ? `Si necesitas ver pasos de botones o captura en la app, abre el módulo directo o consulta /guia/${spec.guideSlug}.`
        : 'Pantalla operativa en BioCorral donde se ejecuta y guarda el registro diario.',
    });
  }

  const check = validateAndNormalizeBloques(blocks);
  if (!check.ok) {
    throw new Error(`Bloques inválidos en ${spec.canonicalKey}: ${check.error}`);
  }
  return check.bloques;
}

export const ALL_PILOT_LESSON_SPECS = Object.freeze([
  ...PILOTO_P1_LESSON_SPECS,
  ...PILOTO_P6_AND_CORE_LESSON_SPECS,
  ...RESTANTE_P2_TO_P7_LESSON_SPECS,
]);

export const ALL_MASTER_LESSON_SPECS = ALL_PILOT_LESSON_SPECS;

export const FULL_LESSON_SPEC_BY_KEY = new Map(
  ALL_PILOT_LESSON_SPECS.map((spec) => [spec.canonicalKey, spec]),
);

export function getFullLessonBlocksByKey(canonicalKey) {
  const spec = FULL_LESSON_SPEC_BY_KEY.get(String(canonicalKey || '').trim());
  if (!spec) return null;
  return buildFullLessonBlocks(spec);
}
