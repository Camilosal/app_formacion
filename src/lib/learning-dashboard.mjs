export function getLearningHighlights({ items = [], firstLessonByProgSlug = new Map(), pendingTasks = [], nextLessonByProgSlug = new Map() }) {
  const active = items.filter((item) => item.accesoVigente);
  const enrolled = active.filter((item) => item.programaSlug && item.matricula);
  const next = enrolled.find((item) => Number(item.matricula.progresoPct ?? item.matricula.progreso_pct ?? 0) < 100);
  // Motivo de la siguiente acción: la lección donde el estudiante se quedó, no la primera.
  const nextLessonSlug = next ? (nextLessonByProgSlug.get(next.programaSlug) || firstLessonByProgSlug.get(next.programaSlug)) : null;
  const progressPct = next ? Number(next.matricula.progresoPct ?? next.matricula.progreso_pct ?? 0) : 0;
  const motivo = progressPct === 0
    ? 'Comienza tu primera lección.'
    : progressPct >= 100
      ? 'Programa completado.'
      : 'Retoma desde donde lo dejaste.';
  const nextSession = active.find((item) => item.edicion);
  // Estado interrumpido: entregas con ajustes solicitados bloquean el avance.
  const ajustesPendientes = pendingTasks.filter((t) => t.status === 'ajustes_solicitados');
  return {
    activeCount: active.length,
    completedCount: enrolled.filter((item) => Number(item.matricula.progresoPct ?? item.matricula.progreso_pct ?? 0) >= 100).length,
    certificateCount: enrolled.filter((item) => item.matricula.certificadoCodigo).length,
    pendingTasks: pendingTasks.slice(0, 3),
    ajustesPendientes: ajustesPendientes.length,
    continueLearning: next ? {
      title: next.titulo,
      href: nextLessonSlug ? `/aula/${next.programaSlug}/${nextLessonSlug}` : `/p/${next.recursoSlug || next.programaSlug}`,
      progress: progressPct,
      cover: next.portadaUrl,
      lesson: nextLessonSlug,
      motivo,
    } : null,
    nextSession: nextSession ? {
      title: nextSession.edicion.titulo || nextSession.edicion.codigo || nextSession.titulo,
      schedule: nextSession.edicion.horarioTexto || nextSession.edicion.ubicacion || 'Consulta tu agenda',
      href: '/mi-aprendizaje/agenda',
    } : null,
  };
}
