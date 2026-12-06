export const NATIVE_TOOLS_CATALOG = [
  {
    id: 'biocorral_racion',
    label: 'Calculadora de Ración y Conversión (BioCorral)',
    shortLabel: 'Ración BioCorral',
    description: 'Calcula consumo diario, semanal y conversión estimada según aves, ración y ganancia de peso.',
  },
  {
    id: 'vap_matrix',
    label: 'Matriz de Viabilidad de Predio (VAP)',
    shortLabel: 'Matriz VAP',
    description: 'Evalúa viabilidad física, jurídica, normativa y ambiental con semáforo inmediato.',
  },
  {
    id: 'barnizado_calc',
    label: 'Calculadora de Barnizado Natural',
    shortLabel: 'Barnizado Natural',
    description: 'Calcula gramos y mililitros exactos de cera carnauba, cera de abejas, linaza y aceite de naranja.',
  },
];

export const VALID_NATIVE_TOOL_IDS = NATIVE_TOOLS_CATALOG.map((item) => item.id);

export function getNativeToolDefinition(toolId) {
  const clean = String(toolId || '').trim();
  return NATIVE_TOOLS_CATALOG.find((item) => item.id === clean) || null;
}

export function computeBiocorralRacion(input = {}) {
  const rawBirds = Number(input.birds);
  const rawGrams = Number(input.gramPerBird);
  const rawGain = Number(input.gainKg);

  const birds = Number.isFinite(rawBirds) ? Math.max(1, Math.min(100000, Math.round(rawBirds))) : 90;
  const gramPerBird = Number.isFinite(rawGrams) ? Math.max(20, Math.min(1000, Math.round(rawGrams))) : 120;
  const gainKg = Number.isFinite(rawGain) ? Math.max(0.2, Math.min(5000, Number(rawGain.toFixed(2)))) : 5.8;

  const dailyKg = Number(((birds * gramPerBird) / 1000).toFixed(1));
  const weeklyKg = Number((dailyKg * 7).toFixed(1));
  const conversionEst = Number((dailyKg / gainKg).toFixed(2));

  return {
    birds,
    gramPerBird,
    gainKg,
    dailyKg,
    weeklyKg,
    conversionEst,
    summary: `${birds} aves · ${dailyKg.toFixed(1)} kg/día · Conversión ${conversionEst.toFixed(2)}`,
  };
}

export const VAP_DIMENSIONS = [
  { key: 'fisico', label: 'Dimensión Física (linderos y acceso)' },
  { key: 'juridico', label: 'Dimensión Jurídica (tradición y titularidad)' },
  { key: 'normativo', label: 'Dimensión Normativa (POT / uso de suelo)' },
  { key: 'ambiental', label: 'Dimensión Ambiental (rondas hídricas y restricciones)' },
];

export const VALID_VAP_VALUES = ['viable', 'condicionado', 'no_viable'];

export function evaluateVapMatrix(input = {}) {
  const normalize = (v) => (VALID_VAP_VALUES.includes(v) ? v : 'condicionado');
  const matrix = {
    fisico: normalize(input.fisico || 'viable'),
    juridico: normalize(input.juridico || 'condicionado'),
    normativo: normalize(input.normativo || 'condicionado'),
    ambiental: normalize(input.ambiental || 'viable'),
  };

  const values = Object.values(matrix);
  const noViable = values.filter((v) => v === 'no_viable').length;
  const condicionado = values.filter((v) => v === 'condicionado').length;
  const viable = values.filter((v) => v === 'viable').length;

  let status = 'viable';
  let statusText = 'Viable — Predio apto para avanzar';
  let tone = 'success';
  if (noViable > 0) {
    status = 'no_viable';
    statusText = 'No viable — Subsanar bloqueo antes de intervenir';
    tone = 'danger';
  } else if (condicionado > 0) {
    status = 'condicionado';
    statusText = 'Condicionado — Viable con soportes pendientes';
    tone = 'warning';
  }

  return {
    matrix,
    status,
    statusText,
    tone,
    counts: { viable, condicionado, noViable },
    summary: `${status === 'no_viable' ? 'No viable' : status === 'condicionado' ? 'Condicionado' : 'Viable'} (${viable} Viable, ${condicionado} Cond., ${noViable} No viable)`,
  };
}

export function computeBarnizadoFormula(input = {}) {
  const rawArea = Number(input.area);
  const rawCoats = Number(input.coats);

  const area = Number.isFinite(rawArea) ? Math.max(0.5, Math.min(5000, Number(rawArea.toFixed(2)))) : 2.5;
  const coats = Number.isFinite(rawCoats) ? Math.max(1, Math.min(5, Math.round(rawCoats))) : 2;

  const totalGrams = Math.round(area * coats * 80);
  const carnaubaGrams = Math.round(totalGrams * 0.075);
  const abejasGrams = Math.round(totalGrams * 0.15);
  const linazaMl = Math.round(totalGrams * 0.525);
  const naranjaMl = Math.round(totalGrams * 0.25);

  return {
    area,
    coats,
    totalGrams,
    carnaubaGrams,
    abejasGrams,
    linazaMl,
    naranjaMl,
    summary: `${area} m² × ${coats} manos · ${carnaubaGrams}g carnauba · ${abejasGrams}g abejas · ${linazaMl}ml linaza · ${naranjaMl}ml naranja`,
  };
}
