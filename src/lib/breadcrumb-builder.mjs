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
  'cursos': 'Catálogo',
  'recursos': 'Catálogo',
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
 * @param {string} [context.resourceTitle] - Título del recurso actual
 * @param {string} [context.courseHref] - URL personalizada para el enlace del curso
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
    
    // Caso especial: sección "cursos"
    if (segment === 'cursos' && i + 1 < segments.length) {
      crumbs.push({
        label: BREADCRUMB_LABELS['cursos'],
        href: currentHref,
        current: false,
      });
      continue;
    }
    
    // Caso especial: sección "recursos"
    if (segment === 'recursos' && i + 1 < segments.length) {
      crumbs.push({
        label: BREADCRUMB_LABELS['recursos'],
        href: currentHref,
        current: false,
      });
      continue;
    }
    
    // Título legible del curso (slug después de "cursos")
    if (i === 2 && segments[1] === 'cursos') {
      crumbs.push({
        label: context.courseTitle || formatSegment(segment),
        href: context.courseHref || currentHref,
        current: isLast,
      });
      continue;
    }
    
    // Título legible del recurso (slug después de "recursos")
    if (i === 2 && segments[1] === 'recursos') {
      crumbs.push({
        label: context.resourceTitle || formatSegment(segment),
        href: currentHref,
        current: isLast,
      });
      continue;
    }
    
    // Ruta de lección: saltar el nivel intermedio "Lecciones" y añadir módulo si disponible
    if (segment === 'lecciones' && i + 1 < segments.length && segments[1] === 'cursos') {
      const lessonId = segments[i + 1];
      const lessonHref = currentHref + `/${lessonId}`;
      const lessonIsLast = (i + 1) === segments.length - 1;
      
      // Insertar módulo como nivel intermedio si el courseTree está disponible
      if (courseTree && courseTree.length > 0) {
        for (const mod of courseTree) {
          const match = (mod.lecciones || []).find((l) => l.documentId === lessonId);
          if (match) {
            crumbs.push({
              label: mod.titulo,
              href: context.courseHref || currentHref.replace(/\/lecciones$/, ''),
              current: false,
            });
            break;
          }
        }
      }
      
      crumbs.push({
        label: context.lessonTitle || formatSegment(lessonId),
        href: lessonHref,
        current: lessonIsLast,
      });
      
      // Saltar el segmento del lessonId (ya procesado)
      i++;
      currentHref = lessonHref;
      continue;
    }
    
    crumbs.push({
      label: BREADCRUMB_LABELS[segment] || formatSegment(segment),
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
