/**
 * breadcrumb-builder.mjs
 * 
 * Fase 5: Breadcrumb y Estado - Navegación de 3 capas
 * 
 * Construye la ruta jerárquica de navegación para el panel de operaciones.
 * - buildBreadcrumb(currentPath, courseTree, context): retorna array de crumbs
 * - Cada crumb: { label, href, current }
 * - Usa courseTree para obtener títulos de módulos/lecciones
 */

/**
 * Etiquetas para las secciones principales de operaciones.
 */
export const BREADCRUMB_LABELS = {
  '/operacion': 'Mi trabajo',
  'cursos': 'Catálogo de Cursos',
  'recursos': 'Catálogo de Recursos',
  'rutas': 'Rutas de Conocimiento',
  'acompanamientos': 'Acompañamientos',
  'entregas': 'Entregas',
  'matriculas': 'Matrículas',
  'gobernanza': 'Gobernanza',
  'aliados': 'Aliados',
  'comunidad': 'Comunidad',
  'asistente': 'Asistente',
  'asistencia': 'Asistencia',
  'nuevo': 'Nuevo contenido',
  'articulos': 'Artículos',
  'lecciones': 'Lecciones',
};

/**
 * Construye la ruta jerárquica de navegación.
 * @param {string} currentPath - Ruta actual (ej: "/operacion/cursos/fotografia")
 * @param {Array|null} courseTree - Árbol de módulos/lecciones del curso actual
 * @param {Object} [context] - Contexto adicional
 * @param {string} [context.courseTitle] - Título del curso actual
 * @param {string} [context.lessonTitle] - Título de la lección actual
 * @returns {Array<{ label: string, href: string, current: boolean }>}
 */
export function buildBreadcrumb(currentPath = '/', courseTree = null, context = {}) {
  // Normalizar la ruta
  const path = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  
  // Solo construir breadcrumb para rutas de operación
  if (!path.startsWith('/operacion')) return [];
  
  const crumbs = [];
  const segments = path.split('/').filter(Boolean);
  
  // Primer nivel: Panel Operativo (siempre presente)
  crumbs.push({
    label: BREADCRUMB_LABELS['/operacion'] || 'Panel Operativo',
    href: '/operacion',
    current: false,
  });
  
  // Si estamos en /operacion sin más segmentos, es la página actual
  if (segments.length <= 1) {
    crumbs[0].current = true;
    return crumbs;
  }
  
  // Construir niveles intermedios
  let currentHref = '/operacion';
  
  for (let i = 1; i < segments.length; i++) {
    const segment = segments[i];
    currentHref += `/${segment}`;
    const isLast = i === segments.length - 1;
    
    // Determinar la etiqueta del segmento
    let label = BREADCRUMB_LABELS[segment] || formatSegment(segment);
    
    // Caso especial: curso específico (slug)
    if (segment === 'cursos' && i + 1 < segments.length) {
      // "cursos" como sección
      crumbs.push({
        label: BREADCRUMB_LABELS['cursos'] || 'Cursos',
        href: currentHref,
        current: false,
      });
      continue;
    }
    
    // Si estamos en /operacion/cursos/[slug], mostrar título del curso
    if (i === 2 && segments[1] === 'cursos') {
      label = context.courseTitle || formatSegment(segment);
      crumbs.push({
        label,
        href: currentHref,
        current: isLast,
      });
      continue;
    }
    
    // Si estamos en /operacion/cursos/[slug]/lecciones/[leccionId]
    if (segment === 'lecciones' && i + 1 < segments.length) {
      crumbs.push({
        label: BREADCRUMB_LABELS['lecciones'] || 'Lecciones',
        href: currentHref,
        current: false,
      });
      continue;
    }
    
    // Si es el ID de una lección
    if (i === 4 && segments[1] === 'cursos' && segments[3] === 'lecciones') {
      label = context.lessonTitle || formatSegment(segment);
    }
    
    crumbs.push({
      label,
      href: currentHref,
      current: isLast,
    });
  }
  
  return crumbs;
}

/**
 * Formatea un slug como etiqueta legible.
 * @param {string} slug - Slug a formatear (ej: "fotografia-basica")
 * @returns {string} - Etiqueta formateada (ej: "Fotografía Básica")
 */
function formatSegment(slug) {
  return slug
    .split('-')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
