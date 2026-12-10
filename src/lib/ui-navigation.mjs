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

/**
 * Icon Rail: hasta 7 secciones para navegación de 3 capas (Fase 1)
 * 
 * Retorna los items del icon rail (capa más externa, 60px) según permisos.
 * Cada item tiene: id, label, href, icon, active, badge?, dropdown?
 *
 * `dropdown: true` marca el item que monta el Course Switcher: el rail no decide
 * contenidos, solo qué sección los hospeda (ver OperationsIconRail.astro).
 *
 * Nota Studio único: «cursos» dejó de ser una sección del rail. Un curso es hoy un
 * recurso más del catálogo unificado, así que tener 📚 y 📦 era mantener dos puertas
 * para la misma habitación; `/operacion/cursos` sobrevive como ruta de compatibilidad
 * (lista programas y 301 hacia el Studio) y por eso deja activo el item «recursos».
 *
 * @param {Object} options
 * @param {string} options.currentPath - Ruta actual para marcar activo
 * @param {Object} options.operatorSession - Sesión del operador
 * @param {number} [options.pendingDeliveriesCount] - Entregas pendientes para badge
 * @returns {Array} Array de items del icon rail
 */
export function buildIconRailItems({ currentPath = '/', operatorSession = null, pendingDeliveriesCount = 0 } = {}) {
  const path = currentPath.split('?')[0].replace(/\/+$/, '') || '/';
  
  // Especialistas solo ven acompañamientos
  if (operatorSession && isSpecialistOnlySession(operatorSession)) {
    return [
      {
        id: 'acompanamientos',
        label: 'Mis acompañamientos',
        href: '/operacion/acompanamientos',
        icon: '🎓',
        active: path.startsWith('/operacion/acompanamientos'),
      },
    ];
  }
  
  const can = (capability) => operatorSession && hasOperatorCapability(operatorSession, capability);
  const roles = operatorSession ? normalizeEditorialRoles(operatorSession) : [];
  const isAdmin = roles.includes('superadmin');
  // Gobernanza visible si tiene permiso VIEW_GOVERNANCE Y no es solo facilitador_mediador
  const showGovernance = (can(CAP.VIEW_GOVERNANCE) || isAdmin) &&
    !(roles.includes('facilitador_mediador') && !roles.some((role) => role !== 'facilitador_mediador'));
  const canReviewEvidencias = operatorSession?.canReviewEvidencias || false;
  const canCreate = roles.some((r) => ['superadmin', 'director_marca', 'autor_productor', 'coautor'].includes(r));
  
  const items = [];
  
  // 1. Inicio (Mi trabajo)
  items.push({
    id: 'inicio',
    label: 'Mi trabajo',
    href: '/operacion',
    icon: '🏠',
    active: path === '/operacion' || path === '/operacion/',
  });
  
  // 2. Crear (hub de creación)
  if (canCreate) {
    items.push({
      id: 'crear',
      label: 'Crear',
      href: '/operacion/nuevo',
      icon: '➕',
      active: path === '/operacion/nuevo',
    });
  }
  
  // 3. Catálogo (recursos, y cursos porque un curso es un recurso)
  items.push({
    id: 'recursos',
    label: 'Catálogo',
    href: '/operacion/recursos',
    icon: '📦',
    dropdown: true,
    active: path.startsWith('/operacion/recursos') || path.startsWith('/operacion/cursos'),
  });
  
  // 4. Acompañamientos
  items.push({
    id: 'acompanamientos',
    label: 'Acompañamientos',
    href: '/operacion/acompanamientos',
    icon: '🎓',
    active: path.startsWith('/operacion/acompanamientos'),
  });
  
  // 5. Entregas (solo si puede revisar evidencias)
  if (canReviewEvidencias) {
    const entregasItem = {
      id: 'entregas',
      label: 'Entregas',
      href: '/operacion/entregas',
      icon: '✅',
      active: path.startsWith('/operacion/entregas'),
    };
    if (pendingDeliveriesCount > 0) {
      entregasItem.badge = pendingDeliveriesCount;
    }
    items.push(entregasItem);
  }
  
  // 6. Gobernanza (solo si tiene permiso)
  if (showGovernance) {
    items.push({
      id: 'gobernanza',
      label: 'Gobernanza',
      href: '/operacion/gobernanza',
      icon: '📊',
      active: path.startsWith('/operacion/gobernanza'),
    });
  }
  
  // 7. Más herramientas (Aliados, Comunidad, PQR, Asistente, CMS)
  items.push({
    id: 'mas',
    label: 'Más',
    href: '/operacion/aliados',
    icon: '⚙️',
    active: path.startsWith('/operacion/aliados') || 
            path.startsWith('/operacion/comunidad') || 
            path.startsWith('/operacion/pqr') ||
            path.startsWith('/operacion/asistente'),
  });
  
  return items;
}

function publicNavigation(currentPath, currentSearch, hasPortalSession) {
  const links = [
    item('Explorar', '/explorar', { active: isActive('/explorar', currentPath) }),
    item('Comunidad', '/comunidad', { active: isActive('/comunidad', currentPath) }),
    // "Proyectos" es la vitrina abierta de aplicaciones de los usuarios. El cuaderno privado
    // (/mi-aprendizaje/proyectos) no va en el menú público: sin sesión devuelve a otro producto.
    item('Proyectos', '/portafolio', { active: isActive('/portafolio', currentPath) }),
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
    // Studio único: la ruta canónica es /operacion/recursos/<slug>. Se acepta también
    // /operacion/cursos/<slug> porque esa ruta redirige 301 y puede quedar en el historial.
    const courseMatch = path.match(/^\/operacion\/(?:cursos|recursos)\/([^/?#]+)/);
    const courseSlug = courseMatch?.[1] || null;
    const courseBase = `/operacion/recursos/${courseSlug}`;
    const groups = [];

    const inicioItems = [make('Mi trabajo', '/operacion')];
    if (canCreate) inicioItems.push(make('+ Crear', '/operacion/nuevo', { primary: true }));
    groups.push({ id: 'inicio', label: 'Inicio', items: inicioItems });

    if (courseSlug && canEdit) {
      groups.push({
        id: 'curso-actual',
        label: 'Contenido actual',
        items: [
          make('Ficha', `${courseBase}?tab=ficha`),
          make('Currículo', `${courseBase}?tab=curriculo`),
          make('Ediciones', `${courseBase}?tab=ediciones`),
          make('Estudiantes', `${courseBase}?tab=estudiantes`),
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
