import {
  GOVERNANCE_CAPABILITIES as CAP,
  hasOperatorCapability,
  normalizeEditorialRoles,
} from './kh-governance-core.mjs';
import { isSpecialistOnlySession } from './studio-ux-core.mjs';

const item = (label, href, options = {}) => ({ label, href, ...options });

// Única fuente para nombrar la acción de cerrar la sesión del portal: header y páginas dicen lo mismo.
export const PORTAL_LOGOUT_LABEL = 'Salir';

function isActive(href, currentPath, currentSearch = '') {
  if (!href) return false;
  const [path, query] = href.split('?');
  if (path === '/operacion/recursos' && (currentPath === '/operacion/cursos' || currentPath === '/operacion/cursos/')) {
    return true;
  }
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
    item('Comunidad', '/comunidad', { active: isActive('/comunidad', currentPath) }),
    item('Proyectos', '/mi-aprendizaje/proyectos', { active: isActive('/mi-aprendizaje/proyectos', currentPath) }),
    item('Portafolio', '/portafolio', { active: isActive('/portafolio', currentPath) }),
    item('Más', '/ayuda', { active: isActive('/ayuda', currentPath) }),
    item('Confianza', '/confianza', { active: isActive('/confianza', currentPath) }),
    item('Nosotros', '/nosotros', { active: isActive('/nosotros', currentPath) }),
    item('Glosario', '/ayuda/glosario', { active: isActive('/ayuda/glosario', currentPath) }),
    item('Contacto', '/contacto', { active: isActive('/contacto', currentPath) }),
  ];
  const cta = hasPortalSession
    ? item('Mi espacio', '/mi-aprendizaje', { variant: 'primary' })
    : item('Mi espacio', '/auth/login?volver=%2Fmi-aprendizaje', { variant: 'primary' });
  return { shell: 'public', groups: [{ id: 'public', label: 'Navegación principal', items: links }], cta, currentSearch };
}

function learningNavigation(currentPath, currentSearch) {
  const links = [
    item('Mi aprendizaje', '/mi-aprendizaje'),
    item('Agenda', '/mi-aprendizaje/agenda'),
    item('Acompañamiento', '/mi-aprendizaje/acompanamiento'),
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
  if (path === '/operacion/login') {
    return {
      shell: 'auth',
      groups: [],
      contextSwitcher: [],
      cta: item('Volver al catálogo', '/explorar', { variant: 'ghost' }),
    };
  }

  if (path.startsWith('/operacion') && operatorSession) {
    const roles = normalizeEditorialRoles(operatorSession);
    const make = (label, href, extra = {}) => item(label, href, { ...extra, active: isActive(href, path, currentSearch) });

    if (isSpecialistOnlySession(operatorSession)) {
      const specialistGroups = [
        {
          id: 'mi-espacio',
          label: 'Mi espacio',
          items: [make('Mis acompañamientos', '/operacion/acompanamientos')],
        },
      ];
      return {
        shell: 'operations',
        groups: specialistGroups,
        currentSearch,
        activeCursoSlug: null,
        roles,
        specialistOnly: true,
        sessionSource: operatorSession.source || 'operator_login',
        cta: portalSession ? item('Mi aprendizaje', '/mi-aprendizaje', { variant: 'ghost' }) : null,
        contextSwitcher: portalSession
          ? [
              { label: 'Mis acompañamientos', href: '/operacion/acompanamientos', current: true },
              { label: 'Mi aprendizaje', href: '/mi-aprendizaje', current: false },
            ]
          : [],
      };
    }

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
    const groups = [];

    const inicioItems = [make('Mi trabajo', '/operacion')];
    if (canCreate) inicioItems.push(make('+ Crear', '/operacion/nuevo', { primary: true }));
    groups.push({ id: 'inicio', label: 'Inicio', items: inicioItems });

    if (courseSlug && canEdit) {
      groups.push({
        id: 'curso-actual',
        label: 'Curso actual',
        items: [
          make('Ficha', `/operacion/cursos/${courseSlug}?tab=ficha`),
          make('Currículo', `/operacion/cursos/${courseSlug}?tab=curriculo`),
          make('Ediciones', `/operacion/cursos/${courseSlug}?tab=ediciones`),
          make('Estudiantes', `/operacion/cursos/${courseSlug}?tab=estudiantes`),
          make('Vista previa', `/p/${courseSlug}`, { external: true }),
        ],
      });
    }

    const showGovernance =
      (can(CAP.VIEW_GOVERNANCE) || isAdmin) &&
      !(roles.includes('facilitador_mediador') && !roles.some((role) => role !== 'facilitador_mediador'));

    if (canEdit || canReview || canCurate || showGovernance) {
      const contentItems = [];
      if (canEdit || canReview || canCurate) {
        contentItems.push(make('Catálogo', '/operacion/recursos'));
        contentItems.push(make('Rutas', '/operacion/rutas'));
      }
      if (showGovernance) {
        contentItems.push(make('Revisiones', '/operacion/gobernanza'));
      }
      if (contentItems.length) {
        groups.push({ id: 'contenido', label: 'Contenido', items: contentItems });
      }
    }

    const canSeeAcomp = canOperate || can(CAP.OPERATE_OWN_ACOMPANAMIENTOS) || isAdmin;
    if (canSeeAcomp || operatorSession.canReviewEvidencias) {
      const trackingItems = [];
      if (canSeeAcomp) trackingItems.push(make('Acompañamientos', '/operacion/acompanamientos'));
      if (canOperate) trackingItems.push(make('Asistencia QR', '/operacion/asistencia'));
      if (operatorSession.canReviewEvidencias) trackingItems.push(make('Entregas', '/operacion/entregas'));
      if (canOperate) trackingItems.push(make('Inscripciones y certificados', '/operacion/matriculas'));
      if (trackingItems.length) {
        groups.push({ id: 'seguimiento', label: 'Seguimiento', items: trackingItems });
      }
    }

    const extraItems = [];
    if (isAdmin || isAlly || can(CAP.MANAGE_SPECIALIST_HABILITATIONS)) {
      extraItems.push(make('Aliados y especialistas', '/operacion/aliados'));
    }
    if (canOperate || isAdmin) {
      extraItems.push(make('Comunidad', '/operacion/comunidad'));
      extraItems.push(make('Asistente IA', '/operacion/asistente'));
    }
    if (isAdmin) {
      extraItems.push(make('CMS técnico', '/admin', { external: true }));
    }
    if (extraItems.length > 0) {
      groups.push({
        id: 'mas-herramientas',
        label: 'Más herramientas',
        collapsed: !extraItems.some((it) => it.active),
        items: extraItems,
      });
    }

    return {
      shell: 'operations',
      groups,
      currentSearch,
      activeCursoSlug: courseSlug,
      roles,
      specialistOnly: false,
      sessionSource: operatorSession.source || 'operator_login',
      cta: portalSession ? item('Mi aprendizaje', '/mi-aprendizaje', { variant: 'ghost' }) : null,
      contextSwitcher: portalSession
        ? [
            { label: 'Operación', href: '/operacion', current: true },
            { label: 'Mi aprendizaje', href: '/mi-aprendizaje', current: false },
          ]
        : [],
    };
  }

  if (path.startsWith('/mi-aprendizaje') || path.startsWith('/aula') || activeNav === 'mi-aprendizaje') {
    if (portalSession) return learningNavigation(path, currentSearch);
  }
  if (activeNav === 'operacion' && !operatorSession) {
    return { shell: 'auth', groups: [], contextSwitcher: [], cta: item('Volver al catálogo', '/explorar', { variant: 'ghost' }) };
  }
  return publicNavigation(path, currentSearch, Boolean(portalSession));
}

export function resolveShell(context) {
  return buildNavigation(context);
}
