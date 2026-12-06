function clampPct(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function isFeaturedEntrega(entrega) {
  return Boolean(entrega?.rubrica_evaluacion_json?.casoDestacado);
}

export function applyFeaturedToRubricPayload(existingRubric, featured) {
  const base =
    existingRubric && typeof existingRubric === 'object' && !Array.isArray(existingRubric)
      ? { ...existingRubric }
      : {};
  base.casoDestacado = Boolean(featured);
  return base;
}

function getProgramInfo(entityWithPrograma) {
  const prog = entityWithPrograma?.matricula?.programa || entityWithPrograma?.programa || entityWithPrograma?.recurso?.programa;
  if (prog && (prog.documentId || prog.slug)) {
    return {
      key: String(prog.documentId || prog.slug),
      titulo: String(prog.titulo || prog.slug || 'Programa sin título'),
      slug: prog.slug ? String(prog.slug) : null,
      lessonCount: Array.isArray(prog.modulos)
        ? prog.modulos.reduce((acc, m) => acc + (Array.isArray(m?.lecciones) ? m.lecciones.length : 0), 0)
        : 0,
    };
  }
  return {
    key: '_general',
    titulo: 'Otros programas / recursos',
    slug: null,
    lessonCount: 0,
  };
}

export function countToolRunsInChecklist(checklist) {
  if (!Array.isArray(checklist)) return 0;
  return checklist.filter((item) => String(item || '').startsWith('herramienta:')).length;
}

export function computeFacilitator3DAnalytics({
  entregas = [],
  progresos = [],
  matriculas = [],
  proyectos = [],
} = {}) {
  const buckets = new Map();

  function ensureBucket(info) {
    if (!buckets.has(info.key)) {
      buckets.set(info.key, {
        key: info.key,
        titulo: info.titulo,
        slug: info.slug,
        lessonCount: info.lessonCount,
        matriculas: [],
        progresos: [],
        entregas: [],
        proyectos: [],
      });
    }
    const existing = buckets.get(info.key);
    if (info.lessonCount > existing.lessonCount) existing.lessonCount = info.lessonCount;
    if (info.titulo && existing.titulo === 'Otros programas / recursos') existing.titulo = info.titulo;
    return existing;
  }

  for (const m of Array.isArray(matriculas) ? matriculas : []) {
    const prog = m?.programa;
    if (!prog) continue;
    const lessonCount = Array.isArray(prog.modulos)
      ? prog.modulos.reduce((acc, mod) => acc + (Array.isArray(mod?.lecciones) ? mod.lecciones.length : 0), 0)
      : 0;
    ensureBucket({
      key: String(prog.documentId || prog.slug || '_general'),
      titulo: String(prog.titulo || prog.slug || 'Programa'),
      slug: prog.slug || null,
      lessonCount,
    }).matriculas.push(m);
  }

  for (const p of Array.isArray(progresos) ? progresos : []) {
    ensureBucket(getProgramInfo(p)).progresos.push(p);
  }

  for (const e of Array.isArray(entregas) ? entregas : []) {
    ensureBucket(getProgramInfo(e)).entregas.push(e);
  }

  for (const pr of Array.isArray(proyectos) ? proyectos : []) {
    ensureBucket(getProgramInfo(pr)).proyectos.push(pr);
  }

  const byProgram = [];

  for (const b of buckets.values()) {
    // 1. Consumo y consulta
    const completedLessons = b.progresos.filter((p) => p?.estado === 'completada').length;
    const startedLessons = b.progresos.filter((p) => p?.estado === 'en_progreso' || p?.estado === 'completada').length;
    const nonToolChecks = b.progresos.reduce((acc, p) => {
      const checks = Array.isArray(p?.checklist_marcado_json) ? p.checklist_marcado_json : [];
      return acc + checks.filter((k) => !String(k || '').startsWith('herramienta:')).length;
    }, 0);

    let consumoPct = 0;
    if (b.matriculas.length > 0 && b.lessonCount > 0) {
      const expectedTotalLessons = b.matriculas.length * b.lessonCount;
      const weighted = completedLessons + (startedLessons - completedLessons) * 0.5;
      consumoPct = clampPct((weighted / expectedTotalLessons) * 100);
    } else if (b.progresos.length > 0) {
      const weighted = completedLessons + (startedLessons - completedLessons) * 0.5;
      consumoPct = clampPct((weighted / b.progresos.length) * 100);
    } else if (b.matriculas.length > 0) {
      const avgMat =
        b.matriculas.reduce((acc, m) => acc + Number(m?.progreso_pct ?? 0), 0) / b.matriculas.length;
      consumoPct = clampPct(avgMat);
    }

    // 2. Uso y ejecución (herramientas, quizzes, reportes enviados)
    const toolRunsCount = b.progresos.reduce(
      (acc, p) => acc + countToolRunsInChecklist(p?.checklist_marcado_json),
      0,
    );
    const quizScores = b.progresos
      .map((p) => Number(p?.puntaje_quiz))
      .filter((score) => Number.isFinite(score) && score >= 0);
    const avgQuizPct =
      quizScores.length > 0
        ? clampPct(quizScores.reduce((acc, v) => acc + v, 0) / quizScores.length)
        : null;

    const entregasScores = b.entregas.map((ent) => {
      if (ent?.estado_revision === 'aprobada') return 100;
      if (ent?.estado_revision === 'ajustes_solicitados') return 40;
      return 70;
    });
    const avgEntregasUso =
      entregasScores.length > 0
        ? entregasScores.reduce((acc, v) => acc + v, 0) / entregasScores.length
        : null;

    const usoSignals = [];
    if (toolRunsCount > 0) usoSignals.push(100);
    else if (b.matriculas.length > 0 || b.progresos.length > 0) {
      // solo considerar si al menos hay evaluaciones o entregas; no penalizar doble si el programa no tiene calculadoras
    }
    if (avgQuizPct !== null) usoSignals.push(avgQuizPct);
    if (avgEntregasUso !== null) usoSignals.push(avgEntregasUso);
    const usoPct =
      usoSignals.length > 0
        ? clampPct(usoSignals.reduce((acc, v) => acc + v, 0) / usoSignals.length)
        : 0;

    // 3. Aplicación en campo (75% entregas aprobadas + 25% hitos 30/60/90d cuando hay proyectos)
    const entregasAprobadas = b.entregas.filter((e) => e?.estado_revision === 'aprobada').length;
    const entregasPendientes = b.entregas.filter((e) => e?.estado_revision === 'pendiente').length;
    const entregasAjustes = b.entregas.filter((e) => e?.estado_revision === 'ajustes_solicitados').length;
    const casosDestacadosCount = b.entregas.filter(isFeaturedEntrega).length;

    const aprobadasRate =
      b.entregas.length > 0 ? (entregasAprobadas / b.entregas.length) * 100 : 0;

    let hitosTotales = 0;
    let hitosCompletados = 0;
    for (const pr of b.proyectos) {
      const hitos = Array.isArray(pr?.hitos) ? pr.hitos : [];
      hitosTotales += hitos.length;
      hitosCompletados += hitos.filter((h) => h?.estado === 'completado').length;
    }
    const hitosRate = hitosTotales > 0 ? (hitosCompletados / hitosTotales) * 100 : null;
    const aplicacionPct =
      hitosRate !== null
        ? clampPct(aprobadasRate * 0.75 + hitosRate * 0.25)
        : clampPct(aprobadasRate);

    byProgram.push({
      key: b.key,
      titulo: b.titulo,
      slug: b.slug,
      matriculasCount: b.matriculas.length,
      consumoPct,
      usoPct,
      aplicacionPct,
      completedLessons,
      nonToolChecks,
      toolRunsCount,
      quizCount: quizScores.length,
      avgQuizPct,
      entregasTotal: b.entregas.length,
      entregasPendientes,
      entregasAjustes,
      entregasAprobadas,
      casosDestacadosCount,
      hitosCompletados,
      hitosTotales,
    });
  }

  byProgram.sort((a, b) => b.entregasTotal - a.entregasTotal || b.matriculasCount - a.matriculasCount);

  const totalEntregas = Array.isArray(entregas) ? entregas.length : 0;
  const totalPendientes = (Array.isArray(entregas) ? entregas : []).filter(
    (e) => e?.estado_revision === 'pendiente',
  ).length;
  const totalAjustes = (Array.isArray(entregas) ? entregas : []).filter(
    (e) => e?.estado_revision === 'ajustes_solicitados',
  ).length;
  const totalAprobadas = (Array.isArray(entregas) ? entregas : []).filter(
    (e) => e?.estado_revision === 'aprobada',
  ).length;
  const totalDestacados = (Array.isArray(entregas) ? entregas : []).filter(isFeaturedEntrega).length;
  const totalToolRuns = byProgram.reduce((acc, p) => acc + p.toolRunsCount, 0);
  const totalQuizCount = byProgram.reduce((acc, p) => acc + p.quizCount, 0);
  const totalHitos = byProgram.reduce((acc, p) => acc + p.hitosTotales, 0);
  const totalHitosDone = byProgram.reduce((acc, p) => acc + p.hitosCompletados, 0);

  const avgConsumo =
    byProgram.length > 0
      ? clampPct(byProgram.reduce((acc, p) => acc + p.consumoPct, 0) / byProgram.length)
      : 0;
  const avgUso =
    byProgram.length > 0
      ? clampPct(byProgram.reduce((acc, p) => acc + p.usoPct, 0) / byProgram.length)
      : 0;
  const avgAplicacion =
    byProgram.length > 0
      ? clampPct(byProgram.reduce((acc, p) => acc + p.aplicacionPct, 0) / byProgram.length)
      : 0;

  return {
    global: {
      matriculasCount: Array.isArray(matriculas) ? matriculas.length : 0,
      consumoPct: avgConsumo,
      usoPct: avgUso,
      aplicacionPct: avgAplicacion,
      totalEntregas,
      totalPendientes,
      totalAjustes,
      totalAprobadas,
      totalDestacados,
      totalToolRuns,
      totalQuizCount,
      totalHitosDone,
      totalHitos,
    },
    byProgram,
  };
}
