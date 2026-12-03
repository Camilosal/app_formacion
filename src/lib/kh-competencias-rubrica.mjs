/**
 * Núcleo de evaluación LTEM + Rúbrica de 4 Niveles (D-PED-04 / KH-PED-012)
 *
 * Modela las 4 dimensiones oficiales de desempeño observable (LTEM Tier 6),
 * evita métricas de vanidad separando Participación vs Comprensión vs Desempeño,
 * y valida reflexión metacognitiva individual anti-free-riding + EMT.
 */

export const RUBRIC_LEVELS = [
  { level: 1, code: 'incipiente', label: 'Incipiente' },
  { level: 2, code: 'basico', label: 'Básico' },
  { level: 3, code: 'solido', label: 'Sólido' },
  { level: 4, code: 'destacado', label: 'Destacado' },
];

export const RUBRIC_LEVEL_MAP = Object.fromEntries(RUBRIC_LEVELS.map((l) => [l.level, l]));

export const RUBRIC_DIMENSIONS = [
  {
    key: 'A_diagnostico',
    shortLabel: 'A. Diagnóstico y criterio técnico',
    minRequiredDefault: 2,
    descriptors: {
      1: 'Ejecuta sin identificar restricciones del contexto ni variables críticas.',
      2: 'Reconoce variables básicas del caso, pero omite restricciones clave o seguridad.',
      3: 'Diagnostica correctamente contexto, restricciones técnicas/normativas y criterios de seguridad.',
      4: 'Optimiza el diagnóstico articulando variables sistémicas y anticipando trade-offs.',
    },
  },
  {
    key: 'B_ejecucion',
    shortLabel: 'B. Ejecución del artefacto o procedimiento',
    minRequiredDefault: 3,
    descriptors: {
      1: 'Entregable incompleto o no funcional respecto al reto planteado.',
      2: 'Entregable funcional parcial con desviaciones que requieren corrección guiada.',
      3: 'Entregable funcional, seguro y completo acorde con los requisitos del reto.',
      4: 'Entregable funcional con acabado superior, reproducible por terceros y adaptado al entorno real.',
    },
  },
  {
    key: 'C_gestion_errores',
    shortLabel: 'C. Gestión de errores e iteración (EMT)',
    minRequiredDefault: 2,
    descriptors: {
      1: 'Oculta fallos o repite el mismo error sin diagnóstico causal.',
      2: 'Identifica el fallo solo con ayuda del facilitador y aplica un ajuste puntual.',
      3: 'Documenta al menos un fallo real, analiza su causa raíz y verifica la corrección.',
      4: 'Capitaliza errores propios/de pares en reglas preventivas útiles para futuros equipos.',
    },
  },
  {
    key: 'D_documentacion',
    shortLabel: 'D. Documentación y potencial de transferencia',
    minRequiredDefault: 2,
    descriptors: {
      1: 'Sin registro comprensible ni plan de aplicación fuera de la sesión.',
      2: 'Registro parcial que requiere explicación oral para entenderse; plan vago.',
      3: 'Documenta paso a paso con lista de chequeo/evidencia clara y define próxima aplicación real.',
      4: 'Documentación abierta ejemplar (bajo consentimiento) reutilizable como referencia para la comunidad.',
    },
  },
];

function parseScore(raw) {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 1 || n > 4) return null;
  return n;
}

/**
 * Normaliza y evalúa una rúbrica de 4 niveles (1..4 por dimensión).
 * Umbral D-PED-04 por defecto: B_ejecucion >= 3 (Sólido) y A,C,D >= 2 (Básico), sin falta crítica de seguridad.
 */
export function evaluateFourLevelRubric(input = {}, options = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const minEjecucion = Number.isInteger(Number(options.minEjecucion))
    ? Math.max(1, Math.min(4, Number(options.minEjecucion)))
    : 3;
  const minOtras = Number.isInteger(Number(options.minOtras))
    ? Math.max(1, Math.min(4, Number(options.minOtras)))
    : 2;

  const scores = {};
  for (const dim of RUBRIC_DIMENSIONS) {
    const rawVal = src[dim.key] ?? src.scores?.[dim.key];
    const parsed = parseScore(rawVal);
    if (parsed === null) {
      return {
        ok: false,
        error: `Calificación inválida en "${dim.shortLabel}": debe ser entero de 1 a 4.`,
      };
    }
    scores[dim.key] = parsed;
  }

  const faltaSeguridadCritica = Boolean(src.faltaSeguridadCritica ?? src.falta_seguridad_critica);
  const evaluador = String(src.evaluador || options.evaluador || '').trim() || null;
  const evaluadoAt = String(src.evaluadoAt || new Date().toISOString());

  const values = Object.values(scores);
  const minNivel = Math.min(...values);
  const promedio = Number((values.reduce((acc, v) => acc + v, 0) / values.length).toFixed(2));

  const razonesNoAprobacion = [];
  if (faltaSeguridadCritica) {
    razonesNoAprobacion.push('Presenta una falta crítica de seguridad física, bioseguridad o normativa.');
  }
  if (scores.B_ejecucion < minEjecucion) {
    razonesNoAprobacion.push(
      `B. Ejecución (${scores.B_ejecucion}/4) requiere mínimo Nivel ${minEjecucion} (${RUBRIC_LEVEL_MAP[minEjecucion]?.label || minEjecucion}).`,
    );
  }
  for (const dimKey of ['A_diagnostico', 'C_gestion_errores', 'D_documentacion']) {
    if (scores[dimKey] < minOtras) {
      const label = RUBRIC_DIMENSIONS.find((d) => d.key === dimKey)?.shortLabel || dimKey;
      razonesNoAprobacion.push(
        `${label} (${scores[dimKey]}/4) requiere mínimo Nivel ${minOtras} (${RUBRIC_LEVEL_MAP[minOtras]?.label || minOtras}).`,
      );
    }
  }

  const aprobada = razonesNoAprobacion.length === 0;
  const estadoRevisionSugerido = aprobada ? 'aprobada' : 'ajustes_solicitados';

  return {
    ok: true,
    aprobada,
    estadoRevisionSugerido,
    ltemTier: 6,
    minNivel,
    promedio,
    faltaSeguridadCritica,
    umbral: { minEjecucion, minOtras },
    scores,
    dimensiones: RUBRIC_DIMENSIONS.map((d) => ({
      key: d.key,
      label: d.shortLabel,
      nivel: scores[d.key],
      nivelLabel: RUBRIC_LEVEL_MAP[scores[d.key]]?.label || String(scores[d.key]),
    })),
    razonesNoAprobacion,
    evaluador,
    evaluadoAt,
  };
}

/**
 * Normaliza la lista de competencias esperadas y cruza el nivel obtenido vía rúbrica Tier 6.
 */
export function buildValidatedCompetenciesSummary(competenciasInput = [], rubricResult = null) {
  const list = Array.isArray(competenciasInput) ? competenciasInput : [];
  const nivelObtenido = rubricResult?.scores?.B_ejecucion ?? rubricResult?.minNivel ?? null;
  const nivelLabel = nivelObtenido ? RUBRIC_LEVEL_MAP[nivelObtenido]?.label || String(nivelObtenido) : null;

  return list
    .map((item) => {
      if (typeof item === 'string') {
        const clean = item.trim();
        if (!clean) return null;
        return {
          codigo: null,
          nombre: clean,
          nivelEsperado: 'solido',
          nivelAlcanzado: nivelObtenido,
          nivelAlcanzadoLabel: nivelLabel,
          ltemTier: nivelObtenido ? 6 : null,
        };
      }
      if (!item || typeof item !== 'object') return null;
      const nombre = String(item.nombre || item.titulo || item.codigo || '').trim();
      if (!nombre) return null;
      return {
        codigo: typeof item.codigo === 'string' && item.codigo.trim() ? item.codigo.trim() : null,
        nombre,
        nivelEsperado: typeof item.nivelEsperado === 'string' ? item.nivelEsperado : 'solido',
        nivelAlcanzado: nivelObtenido,
        nivelAlcanzadoLabel: nivelLabel,
        ltemTier: nivelObtenido ? 6 : null,
      };
    })
    .filter(Boolean);
}

/**
 * Clasifica métricas de una matrícula o cohorte separando estrictamente:
 * - Capa 1 (Participación: NO valida aprendizaje)
 * - Capa 2 (Comprensión: quizzes situados)
 * - Capa 4 (Desempeño observable: LTEM Tier 6 con rúbrica 4 niveles)
 */
export function classifyLtemLayerProgress({
  progresoPct = 0,
  asistenciaConfirmada = false,
  quizScores = [],
  entregas = [],
} = {}) {
  const scores = (Array.isArray(quizScores) ? quizScores : [])
    .map((n) => Number(n))
    .filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);
  const quizPromedio = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;

  const listEntregas = Array.isArray(entregas) ? entregas : [];
  const evaluadas = listEntregas.filter((e) => e && e.rubrica_evaluacion_json);
  const aprobadasTier6 = listEntregas.filter((e) => {
    if (!e || e.estado_revision !== 'aprobada') return false;
    if (e.rubrica_evaluacion_json) {
      return Boolean(e.rubrica_evaluacion_json.aprobada);
    }
    return true;
  });

  const mejorNivelEjecucion = evaluadas.reduce((best, ent) => {
    const val = Number(ent.rubrica_evaluacion_json?.scores?.B_ejecucion || 0);
    return val > best ? val : best;
  }, 0);

  return {
    capa1Participacion: {
      label: 'Participación (LTEM Tiers 1-2 · NO valida competencia)',
      progresoPct: Number(progresoPct || 0),
      asistenciaConfirmada: Boolean(asistenciaConfirmada),
    },
    capa2Comprension: {
      label: 'Comprensión causal (LTEM Tier 4A)',
      quizzesEvaluados: scores.length,
      promedioPct: quizPromedio,
    },
    capa4DesempenoObservable: {
      label: 'Desempeño observable (LTEM Tier 6 · Rúbrica 4N)',
      entregasTotales: listEntregas.length,
      entregasEvaluadasConRubrica: evaluadas.length,
      entregasAprobadas: aprobadasTier6.length,
      mejorNivelEjecucion: mejorNivelEjecucion || null,
      mejorNivelLabel: mejorNivelEjecucion ? RUBRIC_LEVEL_MAP[mejorNivelEjecucion]?.label || null : null,
    },
  };
}

/**
 * Valida requisitos pedagógicos adicionales de entrega (reflexión individual anti-free-riding / EMT).
 */
export function validateEntregaPedagogicaFields({
  reflexionMetacognitiva = '',
  errorObservadoEmt = '',
  requiereReflexion = false,
} = {}) {
  const reflexion = String(reflexionMetacognitiva || '').trim();
  const emt = String(errorObservadoEmt || '').trim();
  if (requiereReflexion && reflexion.length < 15) {
    return {
      ok: false,
      error: 'Incluye tu reflexión metacognitiva individual (mínimo 15 caracteres: qué criterio o supuesto aplicaste).',
    };
  }
  return {
    ok: true,
    reflexionMetacognitiva: reflexion || null,
    errorObservadoEmt: emt || null,
  };
}
