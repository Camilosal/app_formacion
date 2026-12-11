/**
 * Campo-10-pasos template — quick-start wizard data for lesson stations.
 *
 * Converts the 10-field "campo-10-pasos" pedagogical template into the
 * canonical `estructura.estaciones` shape used by the station editor.
 *
 * The mapping mirrors `deriveLessonStructureFromBlocks()` in
 * `lesson-structure-core.mjs` so that wizard → estaciones → bloques
 * round-trips produce the same result as legacy conversion.
 */
import { createEmptyLessonStructure } from './lesson-structure-core.mjs';
import { VALID_INSIGHT_FAMILIES, VALID_NETWORK_CATEGORIES } from './bloques-builder-core.mjs';

/* ── Field definitions ─────────────────────────────────────── */

/**
 * Metadata for each of the 10 wizard fields plus supplementary context.
 * Used by Campo10Wizard.astro to render labels, placeholders, and validation.
 */
export const CAMPO_10_FIELDS = [
  {
    key: 'lesson_key',
    label: 'Clave de la lección',
    placeholder: 'Ej. p1-bioseguridad',
    type: 'text',
    required: true,
    group: 'contexto',
    help: 'Identificador único de la ficha en el programa.',
  },
  {
    key: 'purposes',
    label: 'Propósitos de aprendizaje',
    placeholder: 'Ej. Diagnosticar signos de estrés térmico\nReducir mortalidad evitable',
    type: 'tags',
    required: false,
    group: 'contexto',
    help: 'Lista breve de lo que el participante logrará.',
  },
  {
    key: 'species',
    label: 'Especies o contextos aplicables',
    placeholder: 'Ej. gallinas ponedoras\npollitos de engorde',
    type: 'tags',
    required: false,
    group: 'contexto',
    help: 'Especies, sistemas productivos o contextos donde aplica la lección.',
  },
  {
    key: 'block1_field_question',
    label: 'Pregunta de campo (bloque 1)',
    placeholder: '¿Cómo blindar el galpón contra el calor?',
    type: 'text',
    required: true,
    group: 'contexto',
    help: 'La pregunta práctica que guía toda la lección.',
  },
  {
    key: 'block2_learning_benefit',
    label: 'Beneficio de aprendizaje (bloque 2)',
    placeholder: 'Reduce mortalidad evitable en un 30%.',
    type: 'text',
    required: true,
    group: 'contexto',
    help: 'Qué gana el participante al aplicar lo aprendido.',
  },
  {
    key: 'block3_plain_explanation',
    label: 'Explicación práctica (bloque 3)',
    placeholder: 'Control de accesos, pediluvio y ventilación cruzada…',
    type: 'richtext',
    required: true,
    group: 'contenido',
    help: 'Desarrollo conceptual directo, sin jerga.',
  },
  {
    key: 'block4_species_stage_example',
    label: 'Ejemplo aplicado a especie/etapa (bloque 4)',
    placeholder: 'Aplicar antes de ingreso de pollitas a las 4 semanas…',
    type: 'richtext',
    required: true,
    group: 'contenido',
    help: 'Un caso concreto que conecte la teoría con la práctica real.',
  },
  {
    key: 'block5_checklist',
    label: 'Pasos de verificación (bloque 5)',
    placeholder: 'Preparar solución desinfectante\nInstalar tapete pediluvio\nRegistrar temperatura',
    type: 'tags',
    required: true,
    group: 'practica',
    help: 'Lista de pasos concretos que el participante debe verificar.',
  },
  {
    key: 'block6_practice_task',
    label: 'Tarea práctica (bloque 6)',
    placeholder: 'Registra reposición de pediluvio durante 5 días.',
    type: 'text',
    required: true,
    group: 'practica',
    help: 'Consigna de la actividad aplicada que demuestra dominio.',
  },
  {
    key: 'block7_practice_module_href',
    label: 'Enlace al módulo de práctica (bloque 7)',
    placeholder: '/registros',
    type: 'url',
    required: true,
    group: 'practica',
    help: 'Ruta relativa o URL absoluta donde se registra la práctica.',
  },
  {
    key: 'block8_follow_up_insight_family',
    label: 'Familia de pulso de seguimiento (bloque 8)',
    placeholder: '',
    type: 'enum',
    options: VALID_INSIGHT_FAMILIES,
    required: true,
    group: 'red',
    help: 'Familia temática del insight de seguimiento post-lección.',
  },
  {
    key: 'block9_network_category',
    label: 'Categoría de red (bloque 9)',
    placeholder: '',
    type: 'enum',
    options: VALID_NETWORK_CATEGORIES,
    required: true,
    group: 'red',
    help: 'Tipo de nodo de red que conecta la lección con la comunidad.',
  },
  {
    key: 'block10_editorial_meta',
    label: 'Metadatos editoriales (bloque 10)',
    placeholder: '{"version":"1.0.0","sources":["Manual de campo"]}',
    type: 'json',
    required: false,
    group: 'editorial',
    help: 'JSON con versión, fuentes y notas editoriales.',
  },
  {
    key: 'marca_contexto',
    label: 'Contexto de marca',
    placeholder: 'Ej. Escuela BioCorral — programa de avicultura familiar',
    type: 'text',
    required: false,
    group: 'editorial',
    help: 'Contexto de marca donde se inserta la lección.',
  },
  {
    key: 'error_frecuente_emt',
    label: 'Error frecuente (EMT)',
    placeholder: 'Confundir desinfección con limpieza.',
    type: 'text',
    required: false,
    group: 'editorial',
    help: 'Error de concepto más común que la lección busca prevenir.',
  },
  {
    key: 'advertencia_seguridad',
    label: 'Advertencia de seguridad',
    placeholder: 'Usar guantes al preparar la solución desinfectante.',
    type: 'text',
    required: false,
    group: 'editorial',
    help: 'Precaución que debe visible en el reto de aplicación.',
  },
];

/* ── Insight family / network category labels ──────────────── */

export const INSIGHT_FAMILY_LABELS = {
  huevos: 'Huevos',
  alimentacion: 'Alimentación',
  mortalidad: 'Mortalidad',
  venta: 'Venta',
  gasto: 'Gasto',
  sanidad: 'Sanidad',
  reproduccion: 'Reproducción',
  incubacion: 'Incubación',
  taller_obra: 'Taller / Obra',
  acabados: 'Acabados',
  mantenimiento: 'Mantenimiento',
  bioseguridad: 'Bioseguridad',
  campo_general: 'Campo general',
  trazabilidad: 'Trazabilidad',
  energia_agua: 'Energía / Agua',
  cosecha: 'Cosecha',
};

export const NETWORK_CATEGORY_LABELS = {
  proveedores: 'Proveedores',
  compradores: 'Compradores',
  tecnicos: 'Técnicos',
  financiacion: 'Financiación',
  formacion: 'Formación',
  programas: 'Programas',
  talleres_oficios: 'Talleres de oficios',
  comunidad_aprendices: 'Comunidad de aprendices',
  normativa_seguridad: 'Normativa / Seguridad',
};

/* ── Validation ────────────────────────────────────────────── */

/**
 * Validates wizard inputs before applying the template.
 * Returns `{ ok: true, inputs }` or `{ ok: false, errors: string[] }`.
 *
 * @param {object} inputs  Key-value pairs from the wizard form
 * @returns {{ ok: boolean, inputs?: object, errors?: string[] }}
 */
export function validateCampo10Inputs(inputs) {
  if (!inputs || typeof inputs !== 'object') {
    return { ok: false, errors: ['Inputs must be an object.'] };
  }

  const errors = [];
  const required = CAMPO_10_FIELDS.filter((f) => f.required);

  for (const field of required) {
    const val = inputs[field.key];
    if (field.type === 'tags') {
      const arr = Array.isArray(val)
        ? val
        : typeof val === 'string'
          ? val.split('\n').map((v) => v.trim()).filter(Boolean)
          : [];
      if (arr.length === 0) {
        errors.push(`${field.label}: requiere al menos un valor.`);
      }
    } else if (field.type === 'json') {
      // JSON fields are required but can be empty object
      if (val === undefined || val === null) {
        errors.push(`${field.label}: es obligatorio.`);
      }
    } else {
      const s = String(val || '').trim();
      if (!s) {
        errors.push(`${field.label}: es obligatorio.`);
      }
    }
  }

  // Validate enum values
  const b8 = inputs.block8_follow_up_insight_family;
  if (b8 && !VALID_INSIGHT_FAMILIES.includes(b8)) {
    errors.push(`Familia de pulso (bloque 8): valor inválido "${b8}".`);
  }

  const b9 = inputs.block9_network_category;
  if (b9 && !VALID_NETWORK_CATEGORIES.includes(b9)) {
    errors.push(`Categoría de red (bloque 9): valor inválida "${b9}".`);
  }

  // Validate URL field
  const b7 = String(inputs.block7_practice_module_href || '').trim();
  if (b7 && !/^https?:\/\//i.test(b7) && !/^\/(?!\/)/.test(b7)) {
    errors.push('Enlace de práctica (bloque 7): debe iniciar con https:// o /.');
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  // Normalize inputs
  const clean = { ...inputs };
  for (const field of CAMPO_10_FIELDS) {
    if (field.type === 'tags') {
      const raw = clean[field.key];
      clean[field.key] = Array.isArray(raw)
        ? raw.map((v) => String(v || '').trim()).filter(Boolean)
        : typeof raw === 'string'
          ? raw.split('\n').map((v) => v.trim()).filter(Boolean)
          : [];
    } else if (field.type === 'json') {
      if (typeof clean[field.key] === 'string') {
        try {
          clean[field.key] = JSON.parse(clean[field.key]);
        } catch {
          clean[field.key] = {};
        }
      }
    }
  }

  return { ok: true, inputs: clean };
}

/* ── Template application ──────────────────────────────────── */

/**
 * Applies the campo-10-pasos template to a lesson structure.
 * Uses the same mapping as `deriveLessonStructureFromBlocks()` so that
 * wizard → estaciones → projectStructureToBloques() round-trips correctly.
 *
 * @param {object} inputs  Validated wizard inputs (from validateCampo10Inputs)
 * @param {object} [brandDefaults]  Optional brand-level defaults
 * @param {string} [brandDefaults.default_insight_family]  Override for block8
 * @param {string} [brandDefaults.default_network_category]  Override for block9
 * @returns {{ ok: true, estructura: object, campo10Block: object }}
 */
export function applyCampo10Template(inputs, brandDefaults = {}) {
  const estructura = createEmptyLessonStructure();
  const est = estructura.estaciones;

  const b1 = String(inputs.block1_field_question || '').trim();
  const b2 = String(inputs.block2_learning_benefit || '').trim();
  const b3 = String(inputs.block3_plain_explanation || '').trim();
  const b4 = String(inputs.block4_species_stage_example || '').trim();
  const b5 = Array.isArray(inputs.block5_checklist) ? inputs.block5_checklist : [];
  const b6 = String(inputs.block6_practice_task || '').trim();
  const b7 = String(inputs.block7_practice_module_href || '').trim();
  const b8 = brandDefaults.default_insight_family || String(inputs.block8_follow_up_insight_family || '').trim();
  const b9 = brandDefaults.default_network_category || String(inputs.block9_network_category || '').trim();
  const b10 = inputs.block10_editorial_meta || {};
  const advertencia = String(inputs.advertencia_seguridad || '').trim();

  /* Map to estaciones — mirrors deriveLessonStructureFromBlocks() */

  // Introducción: block1 + block2 as content, block2 as objective
  const introParts = [b1, b2].filter(Boolean);
  if (introParts.length > 0) {
    est.introduccion.contenido = introParts.join('\n\n');
  }
  if (b2) {
    est.introduccion.objetivos = [b2];
  }

  // Add purposes as additional objectives if present
  const purposes = Array.isArray(inputs.purposes) ? inputs.purposes : [];
  if (purposes.length > 0) {
    const existing = est.introduccion.objetivos || [];
    est.introduccion.objetivos = [...existing, ...purposes.filter((p) => !existing.includes(p))];
  }

  // Cápsula: block3 and block4 as text items
  if (b3) {
    est.capsula.items.push({
      tipo: 'texto',
      titulo: 'Explicación práctica',
      contenido: b3,
    });
  }
  if (b4) {
    est.capsula.items.push({
      tipo: 'texto',
      titulo: 'Ejemplo aplicado',
      contenido: b4,
    });
  }

  // Reto: block6 as desafio, block5 as pasos, block7 as enlace, advertencia
  if (b6) {
    est.reto.desafio = b6;
  }
  if (b5.length > 0) {
    est.reto.pasos = b5.map((x) => (typeof x === 'string' ? x.trim() : String(x?.label || '').trim())).filter(Boolean);
  }
  if (b7 && (/^https?:\/\//i.test(b7) || /^\/(?!\/)/.test(b7))) {
    est.reto.enlace_practica = b7;
  }
  if (advertencia) {
    est.reto.advertencia_seguridad = advertencia;
  }

  // Build the legacy campo-10-pasos block for round-trip compatibility
  const campo10Block = {
    __component: 'leccion.campo-10-pasos',
    lesson_key: String(inputs.lesson_key || '').trim(),
    purposes_json: purposes.length > 0 ? purposes : (Array.isArray(inputs.purposes) ? [] : []),
    species_json: Array.isArray(inputs.species) ? inputs.species : [],
    block1_field_question: b1,
    block2_learning_benefit: b2,
    block3_plain_explanation: b3,
    block4_species_stage_example: b4,
    block5_checklist_json: est.reto.pasos,
    block6_practice_task: b6,
    block7_practice_module_href: b7,
    block8_follow_up_insight_family: b8,
    block9_network_category: b9,
    block10_editorial_meta_json: typeof b10 === 'object' && b10 !== null ? b10 : {},
  };

  if (inputs.marca_contexto) campo10Block.marca_contexto = String(inputs.marca_contexto).trim();
  if (inputs.error_frecuente_emt) campo10Block.error_frecuente_emt = String(inputs.error_frecuente_emt).trim();
  if (advertencia) campo10Block.advertencia_seguridad = advertencia;

  return { ok: true, estructura, campo10Block };
}
