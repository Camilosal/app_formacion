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
 * @param {string} currentPath - Ruta actual (ej: "/operacion/cursos/fotografia")
 * @param {string} contextType - Tipo de contexto (course, resource-list, accompaniment, dashboard, etc.)
 * @returns {Array<{ id: string, label: string, icon: string, href?: string, shortcut?: string, description?: string }>}
 */
export function buildQuickActions(currentPath = '/', contextType = '') {
  // Solo mostrar acciones en páginas de operación
  if (!currentPath.startsWith('/operacion')) return [];
  
  switch (contextType) {
    case 'course':
      return buildCourseActions(currentPath);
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
 */
function buildCourseActions(currentPath) {
  // Extraer el slug del curso de la ruta
  const match = currentPath.match(/^\/operacion\/cursos\/([^/]+)/);
  const courseSlug = match ? match[1] : '';
  const courseBase = `/operacion/cursos/${courseSlug}`;
  
  return [
    {
      id: 'new-lesson',
      label: 'Nueva lección',
      icon: '📝',
      href: `${courseBase}/lecciones/nueva`,
      shortcut: 'Ctrl+N',
      description: 'Crear una nueva lección en este curso',
    },
    {
      id: 'new-module',
      label: 'Nuevo módulo',
      icon: '📁',
      href: `${courseBase}?action=new-module`,
      description: 'Agregar un nuevo módulo al curso',
    },
    {
      id: 'edit-course',
      label: 'Editar ficha',
      icon: '✏️',
      href: `${courseBase}?tab=ficha`,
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
