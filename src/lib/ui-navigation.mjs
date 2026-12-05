import {
  GOVERNANCE_CAPABILITIES as CAP,
  hasOperatorCapability,
  normalizeEditorialRoles,
} from './kh-governance-core.mjs';

const item = (label, href, options = {}) => ({ label, href, ...options });

// Única fuente para nombrar la acción de cerrar la sesión del portal: header y páginas dicen lo mismo.
export const PORTAL_LOGOUT_LABEL = 'Salir';

function isActive(href, currentPath, currentSearch = '') {
  if (!href) return false;
  const [path, query] = href.split('?');
  if (path !== currentPath) {
    if (path === '/operacion') return currentPath === '/operacion' || currentPath === '/operacion/';
    return !path.startsWith('/api/') && currentPath.startsWith(`${path}/`);
  }
  if (!query) return true;
  return new URLSearchParams(currentSearch).get('tab') === new URLSearchParams(query).get('tab');
}

function publicNavigation(currentPath, currentSearch, hasPortalSession) {
  const links = [
    item('Explorar', '/explorar', { active: isActive('/explorar', currentPath) }),
    item('Portafolio', '/portafolio', { active: isActive('/portafolio', currentPath) }),
    item('Comunidad', '/comunidad', { active: isActive('/comunidad', currentPath) }),
  ];
  // Un único acceso: quien no tiene sesión entra; quien ya la tiene va a su página de usuario.
  const cta = hasPortalSession
    ? item('Mi aprendizaje', '/mi-aprendizaje', { variant: 'primary' })
    : item('Ingresar', '/auth/login?volver=%2Fmi-aprendizaje', { variant: 'primary' });
  return { shell: 'public', groups: [{ id: 'public', label: 'Navegación principal', items: links }], cta, currentSearch };
}

function learningNavigation(currentPath, currentSearch) {
  const links = [
    item('Mi aprendizaje', '/mi-aprendizaje'),
    item('Agenda', '/mi-aprendizaje/agenda'),
    item('Proyectos', '/mi-aprendizaje/proyectos'),
    item('Licencias', '/mi-aprendizaje/licencias'),
  ].map((link) => ({ ...link, active: isActive(link.href, currentPath) }));
  return {
    shell: 'learning',
    groups: [{ id: 'learning', label: 'Mi aprendizaje', items: links }],
    cta: { label: PORTAL_LOGOUT_LABEL, action: 'logout', variant: 'ghost' },
    currentSearch,
  };
}

/**
 * Presentation-only navigation. Route authorization remains in each server page.
 */
export function buildNavigation({
  currentPath = '/',
  currentSearch = '',
  operatorSession = null,
  portalSession = null,
  activeNav,
} = {}) {
  const path = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  if (!currentSearch && currentPath.includes('?')) currentSearch = currentPath.slice(currentPath.indexOf('?'));
  if (path === '/operacion/login') return { shell: 'auth', groups: [], contextSwitcher: [], cta: item('Volver al catálogo', '/explorar', { variant: 'ghost' }) };
  if (path.startsWith('/operacion') && operatorSession) {
    const roles = normalizeEditorialRoles(operatorSession);
    const can = (capability) => hasOperatorCapability(operatorSession, capability);
    const canCreate = roles.some((role) => ['superadmin', 'director_marca', 'autor_productor', 'coautor'].includes(role));
    const canEdit = canCreate || can(CAP.EDIT_FICHA_22);
    const canReview = can(CAP.APPROVE_TECHNICAL_REVIEW) || can(CAP.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH);
    const canOperate = can(CAP.OPERATE_EDITIONS);
    const canCurate = can(CAP.CURATE_RELATIONS) || can(CAP.MANAGE_OFFERS);
    const isAdmin = roles.includes('superadmin');
    const isAlly = roles.includes('director_marca') && !isAdmin;
    const courseMatch = path.match(/^\/operacion\/cursos\/([^/]+)/);
    const courseSlug = courseMatch?.[1] || null;
    const make = (label, href, extra = {}) => item(label, href, { ...extra, active: isActive(href, path, currentSearch) });
    const groups = [];

    groups.push({ id: 'inicio', label: 'Inicio', items: [make('Tablero', '/operacion')] });
    if (canEdit || canReview || canCurate) {
      const items = [make('Cursos', '/operacion/cursos')];
      if (!canCurate || canEdit) items.push(make('Recursos', '/operacion/recursos'));
      if (canCreate) items.push(make('Crear curso', '/operacion/cursos?accion=nuevo', { compact: true }));
      if (courseSlug && canEdit) groups.push({
        id: 'curso-actual', label: 'Curso actual', items: [
          make('Ficha', `/operacion/cursos/${courseSlug}?tab=ficha`),
          make('Currículo', `/operacion/cursos/${courseSlug}?tab=curriculo`),
          make('Ediciones', `/operacion/cursos/${courseSlug}?tab=ediciones`),
          make('Estudiantes', `/operacion/cursos/${courseSlug}?tab=estudiantes`),
          make('Vista previa', `/p/${courseSlug}`, { external: true }),
        ],
      });
      groups.push({ id: 'contenido', label: 'Cursos y recursos', items });
    }
    if (canOperate || operatorSession.canReviewEvidencias) {
      const items = [];
      if (canOperate) items.push(make('Asistencia', '/operacion/asistencia'));
      if (operatorSession.canReviewEvidencias) items.push(make('Entregas', '/operacion/entregas'));
      if (canOperate) items.push(make('Matrículas y certificados', '/operacion/matriculas'));
      if (items.length) groups.push({ id: 'seguimiento', label: 'Aprendices y seguimiento', items });
    }
    if (canOperate || isAdmin) groups.push({
      id: 'comunidad', label: 'Comunidad y asistente', items: [
        make('Comunidad', '/operacion/comunidad'),
        make('Asistente', '/operacion/asistente'),
      ],
    });
    if (isAdmin || isAlly) groups.push({
      id: 'aliados', label: 'Aliados y licencias', items: [make('Aliados', '/operacion/aliados')],
    });
    const showGovernance = (can(CAP.VIEW_GOVERNANCE) || isAdmin) && !(roles.includes('facilitador_mediador') && !roles.some((role) => role !== 'facilitador_mediador'));
    if (showGovernance) groups.push({
      id: 'gobernanza', label: 'Gobernanza', items: [make('Gobernanza y auditoría', '/operacion/gobernanza')],
    });
    if (isAdmin) groups.push({ id: 'administracion', label: 'Administración', items: [make('CMS técnico', '/admin', { external: true })] });
    return {
      shell: 'operations', groups, currentSearch, activeCursoSlug: courseSlug, roles,
      // Solo se ofrece el salto a aprendizaje si el operador también tiene sesión de estudiante.
      cta: portalSession ? item('Mi aprendizaje', '/mi-aprendizaje', { variant: 'ghost' }) : null,
      contextSwitcher: portalSession ? [
        { label: 'Operación', href: '/operacion', current: true },
        { label: 'Mi aprendizaje', href: '/mi-aprendizaje', current: false },
      ] : [],
    };
  }
  if (path.startsWith('/mi-aprendizaje') || path.startsWith('/aula') || activeNav === 'mi-aprendizaje') {
    if (portalSession) return learningNavigation(path, currentSearch);
  }
  if (activeNav === 'operacion' && !operatorSession) return { shell: 'auth', groups: [], contextSwitcher: [], cta: item('Volver al catálogo', '/explorar', { variant: 'ghost' }) };
  return publicNavigation(path, currentSearch, Boolean(portalSession));
}

export function resolveShell(context) {
  return buildNavigation(context);
}
