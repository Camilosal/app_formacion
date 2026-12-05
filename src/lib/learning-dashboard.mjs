export function getLearningHighlights({ items = [], firstLessonByProgSlug = new Map(), pendingTasks = [] }) {
  const active = items.filter((item) => item.accesoVigente);
  const enrolled = active.filter((item) => item.programaSlug && item.matricula);
  const next = enrolled.find((item) => Number(item.matricula.progresoPct ?? item.matricula.progreso_pct ?? 0) < 100);
  const lesson = next ? firstLessonByProgSlug.get(next.programaSlug) : null;
  const nextSession = active.find((item) => item.edicion);
  return {
    activeCount: active.length,
    completedCount: enrolled.filter((item) => Number(item.matricula.progresoPct ?? item.matricula.progreso_pct ?? 0) >= 100).length,
    certificateCount: enrolled.filter((item) => item.matricula.certificadoCodigo).length,
    pendingTasks: pendingTasks.slice(0, 3),
    continueLearning: next ? {
      title: next.titulo,
      href: lesson ? `/aula/${next.programaSlug}/${lesson}` : `/p/${next.recursoSlug || next.programaSlug}`,
      progress: Number(next.matricula.progresoPct ?? next.matricula.progreso_pct ?? 0),
      cover: next.portadaUrl,
      lesson,
    } : null,
    nextSession: nextSession ? {
      title: nextSession.edicion.titulo || nextSession.edicion.codigo || nextSession.titulo,
      schedule: nextSession.edicion.horarioTexto || nextSession.edicion.ubicacion || 'Consulta tu agenda',
      href: '/mi-aprendizaje/agenda',
    } : null,
  };
}
