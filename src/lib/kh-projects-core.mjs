import { createHash, randomBytes } from 'node:crypto';

export const PROJECT_STATES = ['borrador', 'activo', 'en_pausa', 'completado', 'archivado'];

export const PROJECT_DOMAINS = [
  'granja',
  'meliponas',
  'carpinteria_espacios',
  'cafe',
  'tierras',
  'general',
];

export const PROJECT_DOMAIN_LABELS = {
  granja: 'Granja Iwagé / BioCorral',
  meliponas: 'Meliponas y Biodiversidad',
  carpinteria_espacios: 'Carpintería y Espacios Plus',
  cafe: 'Café y Origen',
  tierras: 'Tierras y Análisis Rural',
  general: 'Proyecto General del Hub',
};

export const MILESTONE_STATES = ['pendiente', 'en_progreso', 'completado'];

export const MILESTONE_APP_ORIGINS = ['formacion', 'iwagranja_app', 'espacios_plus', 'presencial'];

export const TRANSFER_CLASSIFICATIONS = ['asistida', 'autonoma', 'no_transferida'];

export const FOLLOWUP_PRESETS = {
  estandar_30_60_90: [30, 60, 90],
  ciclo_biologico_15_45_90: [15, 45, 90],
  obra_mobiliario_30_60_120: [30, 60, 120],
};

export const MAX_NEXT_STEP_RECOMMENDATIONS = 3;

export function generateProjectCode(now = new Date()) {
  const year = now.getUTCFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `PRY-${year}-${suffix}`;
}

/**
 * Clave del proyecto anclado a una ruta: "un proyecto por (estudiante, ruta)". KH-14.2 I0.6 (R-I05-02).
 *
 * `generateProjectCode()` es aleatorio, así que dos instancias del BFF que comparten la misma base y
 * compiten por iniciar la misma ruta producían dos proyectos `activo` para el mismo estudiante: la
 * Unique existente sobre `codigo` no las separaba porque cada una inventaba un valor distinto. Derivar
 * el codigo del par (subject_key, documentId de la ruta) traslada la decisión a la base de datos, que
 * sí es un punto único de verdad entre instancias. No lleva año a propósito —`PRY-<año>-<aleatorio>`
 * cambiaría de clave con el calendario y rompería la idempotencia—; el prefijo `PRY-` se conserva
 * porque el ecosistema lo trata como identificador de proyecto.
 */
export function deriveRouteProjectCode(subjectKey, rutaDocumentId) {
  const digest = createHash('sha256')
    .update(`proyecto-ruta:v1:${String(subjectKey || '').trim()}:${String(rutaDocumentId || '').trim()}`)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
  return `PRY-${digest}`;
}

export function generateMilestoneCode(now = new Date()) {
  const year = now.getUTCFullYear();
  const suffix = randomBytes(4).toString('hex').toUpperCase();
  return `HIT-${year}-${suffix}`;
}

export function normalizeFollowupSchedule(raw) {
  if (!raw) return [...FOLLOWUP_PRESETS.estandar_30_60_90];
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (FOLLOWUP_PRESETS[trimmed]) return [...FOLLOWUP_PRESETS[trimmed]];
    const parts = trimmed
      .split(/[,;/\s]+/)
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365);
    const unique = Array.from(new Set(parts)).sort((a, b) => a - b).slice(0, 6);
    return unique.length > 0 ? unique : [...FOLLOWUP_PRESETS.estandar_30_60_90];
  }
  if (Array.isArray(raw)) {
    const nums = raw
      .map((v) => Number(v))
      .filter((n) => Number.isInteger(n) && n >= 1 && n <= 365);
    const unique = Array.from(new Set(nums)).sort((a, b) => a - b).slice(0, 6);
    return unique.length > 0 ? unique : [...FOLLOWUP_PRESETS.estandar_30_60_90];
  }
  return [...FOLLOWUP_PRESETS.estandar_30_60_90];
}

export function validateProjectOwnership(proyecto, subjectKey) {
  if (!proyecto || !subjectKey) return false;
  const ownerKey = String(proyecto.subject_key || proyecto.estudiante?.subject_key || '').trim();
  return Boolean(ownerKey && ownerKey === String(subjectKey).trim());
}

export function validateProjectInput(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const titulo = String(src.titulo || '').trim().replace(/\s+/g, ' ');
  if (titulo.length < 3 || titulo.length > 140) {
    return { ok: false, error: 'El título del proyecto debe tener entre 3 y 140 caracteres.' };
  }

  const descripcionRaw = typeof src.descripcion === 'string' ? src.descripcion.trim() : '';
  const descripcion = descripcionRaw ? descripcionRaw.slice(0, 2000) : null;

  const dominioRaw = String(src.dominio || 'general').trim().toLowerCase();
  const dominio = PROJECT_DOMAINS.includes(dominioRaw) ? dominioRaw : 'general';

  const estadoRaw = String(src.estado || 'activo').trim().toLowerCase();
  const estado = PROJECT_STATES.includes(estadoRaw) ? estadoRaw : 'activo';

  let fechaInicio = null;
  if (src.fechaInicio || src.fecha_inicio) {
    const parsedDate = new Date(String(src.fechaInicio || src.fecha_inicio));
    if (Number.isNaN(parsedDate.getTime())) {
      return { ok: false, error: 'fechaInicio no es una fecha válida.' };
    }
    fechaInicio = parsedDate.toISOString();
  } else {
    fechaInicio = new Date().toISOString();
  }

  const seguimientoDias = normalizeFollowupSchedule(
    src.seguimientoPreset || src.seguimientoDias || src.seguimiento_dias_json,
  );

  let impacto = null;
  if (src.impacto && typeof src.impacto === 'object') {
    const nota = String(src.impacto.nota || '').trim().slice(0, 1000);
    const unidad = String(src.impacto.unidad || '').trim().slice(0, 60);
    const categoria = String(src.impacto.categoria || '').trim().slice(0, 60);
    const valorNum =
      src.impacto.valorReportado !== undefined && src.impacto.valorReportado !== ''
        ? Number(src.impacto.valorReportado)
        : null;
    if (nota || unidad || categoria || Number.isFinite(valorNum)) {
      impacto = {
        categoria: categoria || 'operativo',
        unidad: unidad || null,
        valorReportado: Number.isFinite(valorNum) ? valorNum : null,
        nota: nota || null,
        actualizadoAt: new Date().toISOString(),
      };
    }
  }

  return {
    ok: true,
    value: {
      titulo,
      descripcion,
      dominio,
      estado,
      fecha_inicio: fechaInicio,
      seguimiento_dias_json: seguimientoDias,
      impacto_json: impacto,
      consentimiento_portafolio: Boolean(src.consentimientoPortafolio ?? src.consentimiento_portafolio),
    },
  };
}

export function validateMilestoneInput(input = {}) {
  const src = input && typeof input === 'object' ? input : {};
  const titulo = String(src.titulo || '').trim().replace(/\s+/g, ' ');
  if (titulo.length < 3 || titulo.length > 140) {
    return { ok: false, error: 'El título del hito debe tener entre 3 y 140 caracteres.' };
  }

  const descripcion = typeof src.descripcion === 'string' && src.descripcion.trim() ? src.descripcion.trim().slice(0, 1500) : null;
  const notasAvance =
    typeof (src.notasAvance ?? src.notas_avance) === 'string' && String(src.notasAvance ?? src.notas_avance).trim()
      ? String(src.notasAvance ?? src.notas_avance).trim().slice(0, 1500)
      : null;

  const estadoRaw = String(src.estado || 'pendiente').trim().toLowerCase();
  if (!MILESTONE_STATES.includes(estadoRaw)) {
    return { ok: false, error: `Estado de hito inválido: ${estadoRaw}` };
  }

  const appRaw = String(src.appOrigen || src.app_origen || 'formacion').trim().toLowerCase();
  const appOrigen = MILESTONE_APP_ORIGINS.includes(appRaw) ? appRaw : 'formacion';

  const ordenNum = Number(src.orden ?? 1);
  const orden = Number.isInteger(ordenNum) && ordenNum >= 1 ? ordenNum : 1;

  const diaRaw = src.diaObjetivo ?? src.dia_objetivo;
  const diaNum = diaRaw !== undefined && diaRaw !== null && diaRaw !== '' ? Number(diaRaw) : null;
  if (diaNum !== null && (!Number.isInteger(diaNum) || diaNum < 1 || diaNum > 365)) {
    return { ok: false, error: 'diaObjetivo debe ser un entero entre 1 y 365.' };
  }

  const externalRef =
    typeof (src.externalRef ?? src.external_ref) === 'string' && String(src.externalRef ?? src.external_ref).trim()
      ? String(src.externalRef ?? src.external_ref).trim().slice(0, 180)
      : null;

  return {
    ok: true,
    value: {
      titulo,
      descripcion,
      orden,
      estado: estadoRaw,
      dia_objetivo: diaNum,
      app_origen: appOrigen,
      external_ref: externalRef,
      notas_avance: notasAvance,
      completado_at: estadoRaw === 'completado' ? new Date().toISOString() : null,
    },
  };
}

export function validateFollowupCheckInput(input = {}, allowedDays = null) {
  const src = input && typeof input === 'object' ? input : {};
  const dia = Number(src.dia);
  if (!Number.isInteger(dia) || dia < 1 || dia > 365) {
    return { ok: false, error: 'El día de seguimiento debe ser un entero entre 1 y 365.' };
  }
  if (Array.isArray(allowedDays) && allowedDays.length > 0 && !allowedDays.includes(dia)) {
    return {
      ok: false,
      error: `El día ${dia} no está configurado en el calendario de este proyecto (${allowedDays.join('/')}).`,
    };
  }

  const clasificacionRaw = String(
    src.clasificacionTransferencia || src.clasificacion_transferencia || 'asistida',
  )
    .trim()
    .toLowerCase();
  if (!TRANSFER_CLASSIFICATIONS.includes(clasificacionRaw)) {
    return {
      ok: false,
      error: `clasificacionTransferencia inválida: ${clasificacionRaw}. Valores permitidos: ${TRANSFER_CLASSIFICATIONS.join(', ')}.`,
    };
  }

  const evidenciaTexto = String(src.evidenciaTexto || src.evidencia_texto || '').trim().slice(0, 2000);
  if (evidenciaTexto.length < 10) {
    return {
      ok: false,
      error: 'Describe qué aplicaste o qué resultado verificaste en campo/taller (mínimo 10 caracteres).',
    };
  }

  const obstaculoObservado =
    typeof (src.obstaculoObservado ?? src.obstaculo) === 'string' && String(src.obstaculoObservado ?? src.obstaculo).trim()
      ? String(src.obstaculoObservado ?? src.obstaculo).trim().slice(0, 1000)
      : null;

  return {
    ok: true,
    value: {
      dia,
      clasificacionTransferencia: clasificacionRaw,
      evidenciaTexto,
      obstaculoObservado,
      usoAyudasQr: Boolean(src.usoAyudasQr ?? src.uso_ayudas_qr),
      soportePares: Boolean(src.soportePares ?? src.soporte_pares),
      externalPracticeRef:
        typeof (src.externalPracticeRef ?? src.external_practice_ref) === 'string' &&
        String(src.externalPracticeRef ?? src.external_practice_ref).trim()
          ? String(src.externalPracticeRef ?? src.external_practice_ref).trim().slice(0, 180)
          : null,
      registradoAt: new Date().toISOString(),
    },
  };
}

export function evaluateFollowupWindows({ fechaInicio, seguimientoDias, checks = [], now = new Date() }) {
  const days = normalizeFollowupSchedule(seguimientoDias);
  const baseDate = fechaInicio ? new Date(fechaInicio) : new Date(now);
  const baseMs = Number.isNaN(baseDate.getTime()) ? now.getTime() : baseDate.getTime();
  const checkMap = new Map();
  if (Array.isArray(checks)) {
    for (const c of checks) {
      if (c && Number.isInteger(Number(c.dia))) {
        checkMap.set(Number(c.dia), c);
      }
    }
  }

  const nowMs = now.getTime();
  return days.map((dia) => {
    const dueMs = baseMs + dia * 86_400_000;
    const check = checkMap.get(dia) || null;
    const diffDays = Math.ceil((dueMs - nowMs) / 86_400_000);
    let status = 'futuro';
    if (check) {
      status = 'completado';
    } else if (diffDays <= 0) {
      status = 'pendiente_vencido';
    } else if (diffDays <= 7) {
      status = 'proximo';
    }
    return {
      dia,
      fechaObjetivo: new Date(dueMs).toISOString(),
      status,
      check,
    };
  });
}

export function computeProjectProgress(hitos = []) {
  const list = Array.isArray(hitos) ? hitos : [];
  const total = list.length;
  const completados = list.filter((h) => h?.estado === 'completado').length;
  const enProgreso = list.filter((h) => h?.estado === 'en_progreso').length;
  const pendientes = Math.max(0, total - completados - enProgreso);
  const pct = total > 0 ? Math.round((completados / total) * 100) : 0;
  return { total, pendientes, enProgreso, completados, pct };
}

export function serializeUserProject(proyecto, now = new Date()) {
  if (!proyecto || typeof proyecto !== 'object') return null;
  const hitos = Array.isArray(proyecto.hitos)
    ? [...proyecto.hitos]
        .sort((a, b) => Number(a?.orden ?? 0) - Number(b?.orden ?? 0))
        .map((h) => ({
          documentId: h.documentId,
          codigo: h.codigo,
          titulo: h.titulo,
          descripcion: h.descripcion || null,
          orden: Number(h.orden ?? 1),
          estado: h.estado || 'pendiente',
          diaObjetivo: h.dia_objetivo ?? null,
          completadoAt: h.completado_at || null,
          appOrigen: h.app_origen || 'formacion',
          externalRef: h.external_ref || null,
          notasAvance: h.notas_avance || null,
        }))
    : [];

  const seguimientoDias = normalizeFollowupSchedule(proyecto.seguimiento_dias_json);
  const checks = Array.isArray(proyecto.seguimiento_checks_json) ? proyecto.seguimiento_checks_json : [];

  return {
    documentId: proyecto.documentId,
    codigo: proyecto.codigo,
    subjectKey: proyecto.subject_key,
    titulo: proyecto.titulo,
    descripcion: proyecto.descripcion || null,
    dominio: proyecto.dominio || 'general',
    dominioLabel: PROJECT_DOMAIN_LABELS[proyecto.dominio || 'general'] || proyecto.dominio || 'General',
    estado: proyecto.estado || 'activo',
    fechaInicio: proyecto.fecha_inicio || proyecto.createdAt || null,
    seguimientoDias,
    ventanasSeguimiento: evaluateFollowupWindows({
      fechaInicio: proyecto.fecha_inicio || proyecto.createdAt,
      seguimientoDias,
      checks,
      now,
    }),
    seguimientoChecks: checks,
    impacto: proyecto.impacto_json || null,
    consentimientoPortafolio: Boolean(proyecto.consentimiento_portafolio),
    recurso: proyecto.recurso?.slug
      ? {
          documentId: proyecto.recurso.documentId,
          slug: proyecto.recurso.slug,
          titulo: proyecto.recurso.titulo,
          tipoRecurso: proyecto.recurso.tipo_recurso || null,
        }
      : null,
    matricula: proyecto.matricula?.codigo
      ? {
          documentId: proyecto.matricula.documentId,
          codigo: proyecto.matricula.codigo,
        }
      : null,
    progresoHitos: computeProjectProgress(hitos),
    hitos,
  };
}

/**
 * Construye el tablero LTEM (capas diferenciadas 1..6/Tiers 1..8) sin métricas de vanidad:
 * nunca mezcla Participación (Tier 1-2) con Desempeño Observable (Tier 6) ni Transferencia (Tier 7).
 */
export function buildLtemDashboardSummary({
  matriculas = [],
  progresos = [],
  entregas = [],
  proyectos = [],
  xapiEvents = [],
} = {}) {
  const matList = Array.isArray(matriculas) ? matriculas : [];
  const progList = Array.isArray(progresos) ? progresos : [];
  const entList = Array.isArray(entregas) ? entregas : [];
  const pryList = Array.isArray(proyectos) ? proyectos : [];
  const evtList = Array.isArray(xapiEvents) ? xapiEvents : [];

  const asistenciasConfirmadas = matList.filter((m) => Boolean(m?.asistencia_confirmada_at)).length;
  const accesosEventos = evtList.filter((e) => e?.verb === 'accessed' || e?.verb === 'completed').length;

  const quizScores = progList
    .map((p) => Number(p?.puntaje_quiz))
    .filter((n) => Number.isFinite(n) && n >= 0);
  const quizPromedio =
    quizScores.length > 0 ? Math.round(quizScores.reduce((a, b) => a + b, 0) / quizScores.length) : null;
  const comprensionEventos = evtList.filter((e) => e?.verb === 'attempted' || e?.verb === 'diagnosed').length;

  const aprobadas = entList.filter((e) => e?.estado_revision === 'aprobada');
  const ajustesSolicitados = entList.filter((e) => e?.estado_revision === 'ajustes_solicitados');
  const conRubrica = entList.filter((e) => e?.rubrica_evaluacion_json?.scores);
  const nivelesB = conRubrica
    .map((e) => Number(e?.rubrica_evaluacion_json?.scores?.B_ejecucion))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 4);
  const certificadosEmitidos = matList.filter((m) => Boolean(m?.certificado?.codigo_verificacion)).length;

  const allChecks = pryList.flatMap((p) =>
    Array.isArray(p?.seguimiento_checks_json)
      ? p.seguimiento_checks_json
      : Array.isArray(p?.seguimientoChecks)
        ? p.seguimientoChecks
        : [],
  );
  const checksPorClasificacion = {
    autonoma: allChecks.filter((c) => c?.clasificacionTransferencia === 'autonoma').length,
    asistida: allChecks.filter((c) => c?.clasificacionTransferencia === 'asistida').length,
    no_transferida: allChecks.filter((c) => c?.clasificacionTransferencia === 'no_transferida').length,
  };
  const totalHitos = pryList.reduce((acc, p) => acc + (Array.isArray(p?.hitos) ? p.hitos.length : 0), 0);
  const hitosCompletados = pryList.reduce(
    (acc, p) => acc + (Array.isArray(p?.hitos) ? p.hitos.filter((h) => h?.estado === 'completado').length : 0),
    0,
  );

  const conImpacto = pryList.filter((p) => Boolean(p?.impacto_json?.nota || p?.impacto?.nota));

  return {
    politicaAntiVanidad:
      'La participación (Tiers 1–2) y comprensión teórica (Tier 4A) se muestran por separado y nunca validan desempeño real (Tier 6) ni transferencia (Tier 7).',
    participacion: {
      ltemTier: 'Tiers 1–2 (Participación)',
      noValidaCompetencia: true,
      matriculasTotales: matList.length,
      asistenciasConfirmadas,
      eventosTrazados: accesosEventos,
    },
    comprension: {
      ltemTier: 'Tiers 3A y 4A (Comprensión causal / Pre-Lab)',
      noValidaDesempeno: true,
      quizzesRegistrados: quizScores.length,
      promedioQuizPct: quizPromedio,
      eventosDiagnostico: comprensionEventos,
    },
    desempenoObservable: {
      ltemTier: 'Tier 6 (Desempeño observable — Rúbrica 4N)',
      entregasTotales: entList.length,
      entregasAprobadas: aprobadas.length,
      entregasEnAjuste: ajustesSolicitados.length,
      mejorNivelEjecucion: nivelesB.length > 0 ? Math.max(...nivelesB) : null,
      certificadosEmitidos,
    },
    transferencia306090: {
      ltemTier: 'Tier 7 (Transferencia 30/60/90 días)',
      proyectosActivos: pryList.filter((p) => (p?.estado || 'activo') === 'activo').length,
      proyectosCompletados: pryList.filter((p) => p?.estado === 'completado').length,
      hitosTotales: totalHitos,
      hitosCompletados,
      checkinsRegistrados: allChecks.length,
      clasificacion: checksPorClasificacion,
    },
    impacto: {
      ltemTier: 'Tier 8 (Impacto documentado en entorno real)',
      proyectosConImpactoDocumentado: conImpacto.length,
    },
  };
}

/**
 * Regla École 42 (KH-PED-018): devuelve entre 0 y máximo 3 próximos pasos concretos
 * derivados estrictamente del grafo real `relacion-recurso` o del catálogo publicado vigente,
 * evitando mostrar árboles abrumadores.
 */
export function buildNextStepRecommendations({
  resources = [],
  relations = [],
  ownedResourceSlugs = [],
  activeProjects = [],
  maxItems = MAX_NEXT_STEP_RECOMMENDATIONS,
} = {}) {
  const cap = Math.max(1, Math.min(MAX_NEXT_STEP_RECOMMENDATIONS, Number(maxItems) || MAX_NEXT_STEP_RECOMMENDATIONS));
  const ownedSet = new Set((ownedResourceSlugs || []).map((s) => String(s || '').trim()).filter(Boolean));

  const projectResourceSlugs = new Set(
    (activeProjects || [])
      .map((p) => p?.recurso?.slug || p?.recursoSlug)
      .filter(Boolean)
      .map((s) => String(s).trim()),
  );
  const seedSlugs = new Set([...ownedSet, ...projectResourceSlugs]);
  const activeDomains = new Set(
    (activeProjects || [])
      .map((p) => String(p?.dominio || '').trim())
      .filter((d) => d && d !== 'general'),
  );

  const bySlug = new Map();
  for (const r of resources || []) {
    if (!r?.slug) continue;
    const editorial = String(r.estado_editorial || r.estadoEditorial || 'publicado').trim();
    if (!['publicado', 'en_actualizacion'].includes(editorial)) continue;
    bySlug.set(r.slug, r);
  }

  const candidates = [];
  const seenSlugs = new Set();

  const pushCandidate = (rec, reason, priority, relationType) => {
    if (!rec?.slug || seenSlugs.has(rec.slug)) return;
    seenSlugs.add(rec.slug);
    candidates.push({
      slug: rec.slug,
      titulo: rec.titulo,
      tipoRecurso: rec.tipo_recurso || rec.tipoRecurso || 'guia',
      modalidadEntrega: rec.modalidad_entrega || rec.modalidadEntrega || null,
      marcaNombre: rec.marca?.nombre || rec.marcaNombre || 'Iwagé Conocimiento',
      razon: reason,
      prioridad: priority,
      tipoRelacion: relationType,
      href: `/p/${encodeURIComponent(rec.slug)}`,
    });
  };

  for (const rel of relations || []) {
    const origenSlug = rel?.origen?.slug || rel?.origenSlug;
    const destinoSlug = rel?.destino?.slug || rel?.destinoSlug;
    const tipo = String(rel?.tipo_relacion || rel?.tipoRelacion || '').trim();
    if (!origenSlug || !destinoSlug || !tipo) continue;

    // 1. Prerrequisito directo faltante (origen requires destino, usuario tiene origen pero no destino)
    if (tipo === 'requires' && seedSlugs.has(origenSlug) && !ownedSet.has(destinoSlug)) {
      const target = bySlug.get(destinoSlug);
      if (target) {
        pushCandidate(
          target,
          `Prerrequisito recomendado para profundizar en ${bySlug.get(origenSlug)?.titulo || origenSlug}.`,
          1,
          'requires',
        );
      }
    }

    // 2. Recursos que implementan, complementan o amplían algo que el usuario ya tiene o aplica
    if (['implements', 'used_in', 'complements', 'related_to'].includes(tipo) && seedSlugs.has(origenSlug) && !ownedSet.has(destinoSlug)) {
      const target = bySlug.get(destinoSlug);
      if (target) {
        const label =
          tipo === 'implements'
            ? 'Lleva a práctica directa tu recurso actual.'
            : tipo === 'used_in'
              ? 'Se aplica en este flujo operativo del Hub.'
              : 'Complemento sugerido desde tus recursos actuales.';
        pushCandidate(target, label, 2, tipo);
      }
    }

    // 3. Si un recurso es parte de una ruta mayor (`part_of`) y el usuario aún no recorre la ruta padre
    if (tipo === 'part_of' && seedSlugs.has(origenSlug) && !ownedSet.has(destinoSlug)) {
      const target = bySlug.get(destinoSlug);
      if (target) {
        pushCandidate(
          target,
          `Forma parte de la ruta integral ${target.titulo}.`,
          3,
          'part_of',
        );
      }
    }
  }

  // Fallback controlado desde dominio del proyecto si el grafo aún tiene menos de `cap` sugerencias
  if (candidates.length < cap && activeDomains.size > 0) {
    const domainKeyword = {
      granja: 'agroecologia-meliponicultura',
      meliponas: 'agroecologia-meliponicultura',
      carpinteria_espacios: 'arquitectura-mobiliario-espacios',
      cafe: 'cafe-gastronomia-origen',
      tierras: 'tierras-finanzas-gestion-rural',
    };
    const wantedCats = new Set(Array.from(activeDomains).map((d) => domainKeyword[d]).filter(Boolean));
    for (const rec of bySlug.values()) {
      if (candidates.length >= cap) break;
      const catSlug = rec.categoria_slug || rec.categoriaSlug;
      if (wantedCats.has(catSlug) && !ownedSet.has(rec.slug)) {
        pushCandidate(rec, 'Siguiente recurso sugerido para el dominio de tu proyecto activo.', 4, 'domain_match');
      }
    }
  }

  return candidates.sort((a, b) => a.prioridad - b.prioridad).slice(0, cap);
}
