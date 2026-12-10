/**
 * quick-actions-context.mjs
 * 
 * Fase 4: Quick Actions y Atajos - Navegación de 3 capas
 * 
 * Define las acciones rápidas disponibles según el contexto de navegación.
 * - buildQuickActions(currentPath, contextType): retorna array de acciones
 * - Cada acción: { id, label, icon, href?, shortcut?, description? }
 */

/**
 * Construye las acciones rápidas disponibles según el contexto actual.
 * @param {string} currentPath - Ruta actual (ej: "/operacion/recursos/fotografia")
 * @param {string} contextType - Tipo de contexto (course, resource-list, accompaniment, dashboard, etc.)
 * @param {{ programaSlug?: string | null }} [context] - Slug del programa dueño del currículo.
 * @returns {Array<{ id: string, label: string, icon: string, href?: string, shortcut?: string, description?: string }>}
 */
export function buildQuickActions(currentPath = '/', contextType = '', context = {}) {
  // Solo mostrar acciones en páginas de operación
  if (!currentPath.startsWith('/operacion')) return [];
  
  switch (contextType) {
    case 'course':
      return buildCourseActions(currentPath, context);
    case 'resource-list':
      return buildResourceActions();
    case 'accompaniment':
      return buildAccompanimentActions();
    case 'dashboard':
      return buildDashboardActions();
    case 'delivery-list':
    case 'governance':
    case 'ally':
    case 'community':
      // Contextos sin acciones de creación directa
      return [];
    default:
      return [];
  }
}

/**
 * Acciones disponibles dentro de un curso.
 *
 * Studio único: la ruta canónica del editor es /operacion/recursos/<slug>, pero el
 * editor de lecciones sigue viviendo bajo /operacion/cursos/<programaSlug>. Por eso
 * los saltos de tab usan la ruta del recurso y la lección la del programa.
 */
function buildCourseActions(currentPath, context = {}) {
  // Extraer el slug de la ruta del Studio (canónica o legacy).
  const match = currentPath.match(/^\/operacion\/(?:cursos|recursos)\/([^/?#]+)/);
  const rutaSlug = match ? match[1] : '';
  const studioBase = `/operacion/recursos/${rutaSlug}`;
  const programaSlug = String(context.programaSlug || '').trim() || rutaSlug;
  
  return [
    {
      id: 'new-lesson',
      label: 'Nueva lección',
      icon: '📝',
      href: `/operacion/cursos/${programaSlug}/lecciones/nueva`,
      shortcut: 'Ctrl+N',
      description: 'Crear una nueva lección en este curso',
    },
    {
      id: 'new-module',
      label: 'Nuevo módulo',
      icon: '📁',
      href: `${studioBase}?action=new-module`,
      description: 'Agregar un nuevo módulo al curso',
    },
    {
      id: 'edit-course',
      label: 'Editar ficha',
      icon: '✏️',
      href: `${studioBase}?tab=ficha`,
      description: 'Editar la ficha del curso',
    },
  ];
}

/**
 * Acciones disponibles en el catálogo de recursos.
 */
function buildResourceActions() {
  return [
    {
      id: 'new-resource',
      label: 'Nuevo recurso',
      icon: '📦',
      href: '/operacion/nuevo?tipo=recurso',
      shortcut: 'Ctrl+N',
      description: 'Crear un nuevo recurso de conocimiento',
    },
  ];
}

/**
 * Acciones disponibles en acompañamientos.
 */
function buildAccompanimentActions() {
  return [
    {
      id: 'new-session',
      label: 'Nueva sesión',
      icon: '🎓',
      href: '/operacion/acompanamientos?accion=nueva-sesion',
      shortcut: 'Ctrl+N',
      description: 'Registrar una nueva sesión de acompañamiento',
    },
  ];
}

/**
 * Acciones disponibles en el dashboard (Mi trabajo).
 */
function buildDashboardActions() {
  return [
    {
      id: 'new-course',
      label: 'Nuevo curso',
      icon: '📚',
      href: '/operacion/nuevo?tipo=curso',
      description: 'Crear un nuevo programa/curso',
    },
    {
      id: 'new-resource',
      label: 'Nuevo recurso',
      icon: '📦',
      href: '/operacion/nuevo?tipo=recurso',
      description: 'Crear un nuevo recurso de conocimiento',
    },
    {
      id: 'new-route',
      label: 'Nueva ruta',
      icon: '🗺️',
      href: '/operacion/nuevo?tipo=ruta',
      description: 'Crear una nueva ruta de conocimiento',
    },
  ];
}
