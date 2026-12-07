import crypto from 'node:crypto';
import { EDITORIAL_STATES, MATURITY_LEVELS, evaluateAcompanamientoGovernance } from './kh-domain-core.mjs';

export const PRODUCTION_STATES = [
  'identificado',
  'en_recuperacion',
  'en_produccion',
  'en_revision_tecnica',
  'en_revision_editorial',
  'preparado',
  'publicado',
  'en_actualizacion',
  'retirado',
];

/**
 * 10 roles editoriales y operativos por marca (Plan Maestro v0.2.1 sec. 12 + KH-07 + KH-PED-01).
 */
export const EDITORIAL_ROLES = [
  'superadmin',
  'director_marca',
  'autor_productor',
  'coautor',
  'revisor_tecnico',
  'revisor_editorial',
  'curador_catalogo',
  'facilitador_mediador',
  'especialista_acompanamiento',
  'auditor_lectura',
  'revisor',
];

export const EDITORIAL_ROLE_LABELS = {
  superadmin: 'Superadmin Transversal',
  director_marca: 'Director / Admin de Marca',
  autor_productor: 'Autor / Productor de Activos',
  coautor: 'Coautor / Maestro de Campo',
  revisor_tecnico: 'Revisor Técnico',
  revisor_editorial: 'Revisor Editorial / Pedagógico',
  curador_catalogo: 'Curador de Catálogo y Ruta',
  facilitador_mediador: 'Facilitador / Mediador de Cohortes',
  especialista_acompanamiento: 'Especialista de Acompañamiento',
  auditor_lectura: 'Auditor de Solo Lectura',
  revisor: 'Revisor Editorial Integral',
};

export const GOVERNANCE_CAPABILITIES = {
  VIEW_GOVERNANCE: 'view_governance',
  EDIT_RESOURCE_DRAFT: 'edit_resource_draft',
  EDIT_FICHA_22: 'edit_ficha_22',
  MANAGE_VERSIONS_ASSETS: 'manage_versions_assets',
  MANAGE_OFFERS: 'manage_offers',
  CURATE_RELATIONS: 'curate_relations',
  OPERATE_EDITIONS: 'operate_editions',
  SUBMIT_FOR_TECHNICAL_REVIEW: 'submit_for_technical_review',
  APPROVE_TECHNICAL_REVIEW: 'approve_technical_review',
  RETURN_FROM_TECHNICAL_REVIEW: 'return_from_technical_review',
  APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH: 'approve_pedagogical_gate_and_publish',
  RETURN_FROM_EDITORIAL_REVIEW: 'return_from_editorial_review',
  START_UPDATE_CYCLE: 'start_update_cycle',
  ARCHIVE_RESOURCE: 'archive_resource',
  RETIRE_RESOURCE: 'retire_resource',
  UPDATE_MATURITY: 'update_maturity',
  UPDATE_PRODUCTION_STATE: 'update_production_state',
  MANAGE_SPECIALIST_HABILITATIONS: 'manage_specialist_habilitations',
  OPERATE_OWN_ACOMPANAMIENTOS: 'operate_own_acompanamientos',
};

const ALL_CAPS = Object.values(GOVERNANCE_CAPABILITIES);

export const ROLE_CAPABILITIES_MATRIX = {
  superadmin: ALL_CAPS,
  director_marca: ALL_CAPS,
  autor_productor: [
    GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE,
    GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
    GOVERNANCE_CAPABILITIES.EDIT_FICHA_22,
    GOVERNANCE_CAPABILITIES.MANAGE_VERSIONS_ASSETS,
    GOVERNANCE_CAPABILITIES.SUBMIT_FOR_TECHNICAL_REVIEW,
    GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
    GOVERNANCE_CAPABILITIES.UPDATE_PRODUCTION_STATE,
  ],
  coautor: [
    GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE,
    GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
    GOVERNANCE_CAPABILITIES.EDIT_FICHA_22,
    GOVERNANCE_CAPABILITIES.MANAGE_VERSIONS_ASSETS,
    GOVERNANCE_CAPABILITIES.SUBMIT_FOR_TECHNICAL_REVIEW,
    GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
  ],
  revisor_tecnico: [
    GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE,
    GOVERNANCE_CAPABILITIES.EDIT_FICHA_22,
    GOVERNANCE_CAPABILITIES.APPROVE_TECHNICAL_REVIEW,
    GOVERNANCE_CAPABILITIES.RETURN_FROM_TECHNICAL_REVIEW,
    GOVERNANCE_CAPABILITIES.UPDATE_MATURITY,
    GOVERNANCE_CAPABILITIES.UPDATE_PRODUCTION_STATE,
    GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
  ],
  revisor_editorial: [
    GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE,
    GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
    GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH,
    GOVERNANCE_CAPABILITIES.RETURN_FROM_EDITORIAL_REVIEW,
    GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
    GOVERNANCE_CAPABILITIES.ARCHIVE_RESOURCE,
    GOVERNANCE_CAPABILITIES.UPDATE_PRODUCTION_STATE,
  ],
  curador_catalogo: [
    GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE,
    GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT,
    GOVERNANCE_CAPABILITIES.EDIT_FICHA_22,
    GOVERNANCE_CAPABILITIES.MANAGE_VERSIONS_ASSETS,
    GOVERNANCE_CAPABILITIES.MANAGE_OFFERS,
    GOVERNANCE_CAPABILITIES.CURATE_RELATIONS,
    GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
    GOVERNANCE_CAPABILITIES.ARCHIVE_RESOURCE,
    GOVERNANCE_CAPABILITIES.UPDATE_PRODUCTION_STATE,
    GOVERNANCE_CAPABILITIES.MANAGE_SPECIALIST_HABILITATIONS,
  ],
  facilitador_mediador: [
    GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE,
    GOVERNANCE_CAPABILITIES.OPERATE_EDITIONS,
    GOVERNANCE_CAPABILITIES.OPERATE_OWN_ACOMPANAMIENTOS,
  ],
  especialista_acompanamiento: [
    GOVERNANCE_CAPABILITIES.OPERATE_OWN_ACOMPANAMIENTOS,
  ],
  auditor_lectura: [GOVERNANCE_CAPABILITIES.VIEW_GOVERNANCE],
};

/**
 * Compuerta Editorial Pedagógica KH-PED-016 (docs/kh-ped-01/01-fundamentos-pedagogicos.md sec. 5).
 */
export const PEDAGOGICAL_GATE_CRITERIA = [
  {
    key: 'proposito_conductual',
    label: 'Propósito conductual declarado (Action Mapping)',
    description: 'Especifica qué hará distinto el usuario en campo/taller tras consultarlo.',
  },
  {
    key: 'clasificacion_necesidad',
    label: 'Clasificación de necesidad explícita',
    description: 'Identifica si atiende Aplicar/Cambiar/Resolver (ayuda breve) o Nuevo/Más (misión/ruta).',
  },
  {
    key: 'techo_carga_cognitiva',
    label: 'Techo de carga cognitiva (CLT <= 7 ítems)',
    description: 'Máximo 7 elementos clave por ficha/esquema; sin párrafos ornamentales ni ruido visual.',
  },
  {
    key: 'cero_neuromitos',
    label: 'Cero neuromitos (Anti-VAK / VARK)',
    description: 'Sin referencias a estilos de aprendizaje VAK/VARK ni afirmaciones neurocientíficas sin respaldo.',
  },
  {
    key: 'anticipacion_errores_emt',
    label: 'Anticipación de errores reales (EMT)',
    description: 'Incluye al menos 1–2 fallos frecuentes en campo/taller y su criterio de diagnóstico.',
  },
  {
    key: 'accesibilidad_movil_claro',
    label: 'Accesibilidad móvil (360px) y lenguaje llano',
    description: 'Legible en smartphone sin desbordamiento, en español colombiano claro y peso liviano.',
  },
  {
    key: 'seguridad_tecnica',
    label: 'Seguridad física, bioseguridad y límites técnicos',
    description: 'Declara EPP, bioseguridad o límites normativos (ej. NSR-10 o manejo de herramientas).',
  },
  {
    key: 'verificacion_minima',
    label: 'Verificación mínima observable (LTEM)',
    description: 'Incluye lista de chequeo, recuperación activa o evidencia observable.',
  },
];

/**
 * Ficha Estándar de Producción de 22 campos (INVENTARIO-ACTIVOS-PENDIENTES.md sec. 2 / AJ-12).
 */
export const FICHA_22_FIELDS = [
  'recurso_id',
  'slug',
  'marca_productora',
  'autor_responsable',
  'proposito',
  'audiencia',
  'fuente_original',
  'proyecto_experimento_ref',
  'madurez_tecnica',
  'entregables_obligatorios',
  'entregables_complementarios',
  'formatos',
  'dependencias',
  'instrucciones_uso',
  'criterios_revision_tecnica',
  'licencia_tipo',
  'version_semver',
  'politica_actualizaciones',
  'oferta_comercial',
  'estado_produccion',
  'evidencia_validacion',
  'bloqueadores',
];

export const VAK_FORBIDDEN_PATTERNS = [
  /\bestilo[s]?\s+de\s+aprendizaje\b/i,
  /\bestilo[s]?\s+vak\b/i,
  /\bvark\b/i,
  /\blearning\s+style[s]?\b/i,
  /\bvisual[\s,/|-]+auditiv[oa][\s,/|-]+kinest[eé]sic[oa]\b/i,
  /\bhemisferio\s+(izquierdo|derecho)\b/i,
];

function cleanStr(v) {
  return typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim();
}

export function normalizeEditorialRoles({ role = '', editorialRole = '', editorialRoles = [] } = {}) {
  const out = new Set();
  const addRole = (raw) => {
    const clean = cleanStr(raw).toLowerCase();
    if (EDITORIAL_ROLES.includes(clean)) {
      out.add(clean);
    }
  };

  if (Array.isArray(editorialRoles)) {
    for (const r of editorialRoles) addRole(r);
  }
  if (editorialRole) {
    for (const part of String(editorialRole).split(',')) addRole(part);
  }

  // Fallback retrocompatible estricto con sesiones V1/KH-01..06
  if (out.size === 0) {
    const baseRole = cleanStr(role).toLowerCase();
    if (baseRole === 'superadmin') {
      out.add('superadmin');
    } else if (baseRole === 'revisor') {
      out.add('revisor_tecnico');
      out.add('revisor_editorial');
    } else if (baseRole === 'operador') {
      out.add('autor_productor');
      out.add('facilitador_mediador');
    }
  }

  return Array.from(out);
}

export function deriveBaseRoleFromEditorialRoles(editorialRoles = [], currentBaseRole = '') {
  const normalized = normalizeEditorialRoles({ role: currentBaseRole, editorialRoles });
  if (normalized.includes('superadmin')) return 'superadmin';
  if (
    normalized.includes('director_marca') ||
    normalized.includes('revisor_tecnico') ||
    normalized.includes('revisor_editorial')
  ) {
    return 'revisor';
  }
  return 'operador';
}

export function operatorMatchesResourceBrand(operatorSession, recurso = null) {
  if (!operatorSession) return false;
  const edRoles = normalizeEditorialRoles(operatorSession);
  if (edRoles.includes('superadmin') || cleanStr(operatorSession.role).toLowerCase() === 'superadmin') {
    return true;
  }

  if (!recurso) {
    return (Array.isArray(operatorSession.marcas) && operatorSession.marcas.length > 0) ||
      (Array.isArray(operatorSession.programas) && operatorSession.programas.length > 0);
  }

  const marcas = Array.isArray(operatorSession.marcas)
    ? operatorSession.marcas.map((m) => cleanStr(m).toLowerCase()).filter(Boolean)
    : [];
  const programas = Array.isArray(operatorSession.programas)
    ? operatorSession.programas.map((p) => cleanStr(p).toLowerCase()).filter(Boolean)
    : [];

  if (marcas.includes('*') || programas.includes('*')) return true;

  const marcaSlug = cleanStr(recurso?.marca?.slug || recurso?.marcaSlug).toLowerCase();
  const recursoSlug = cleanStr(recurso?.slug || recurso?.recursoSlug).toLowerCase();
  const progSlug = cleanStr(recurso?.programa_aprendizaje?.slug || recurso?.programaSlug).toLowerCase();

  if (marcaSlug && marcas.includes(marcaSlug)) return true;
  if (recursoSlug && programas.includes(recursoSlug)) return true;
  if (progSlug && programas.includes(progSlug)) return true;
  return false;
}

export function hasOperatorCapability(operatorSession, capability, recurso = null) {
  if (!operatorSession || !capability) return false;
  const edRoles = normalizeEditorialRoles(operatorSession);
  if (edRoles.length === 0) return false;
  const hasCap = edRoles.some((r) => (ROLE_CAPABILITIES_MATRIX[r] || []).includes(capability));
  if (!hasCap) return false;
  if (edRoles.includes('superadmin')) return true;
  if (!recurso) return true;
  return operatorMatchesResourceBrand(operatorSession, recurso);
}

/**
 * Mapa normativo de transiciones válidas del ciclo editorial (KH-07).
 */
export const EDITORIAL_TRANSITIONS = [
  {
    from: 'borrador',
    to: 'revision_tecnica',
    capability: GOVERNANCE_CAPABILITIES.SUBMIT_FOR_TECHNICAL_REVIEW,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: false,
    action: 'transicion_editorial',
    label: 'Enviar a revisión técnica',
  },
  {
    from: 'borrador',
    to: 'publicado',
    capability: GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: true,
    requiresObservations: false,
    autonomousOnly: true,
    action: 'publicacion',
    label: 'Publicar directamente (Aliado verificado · Compuerta automática)',
  },
  {
    from: 'en_actualizacion',
    to: 'revision_tecnica',
    capability: GOVERNANCE_CAPABILITIES.SUBMIT_FOR_TECHNICAL_REVIEW,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: false,
    action: 'transicion_editorial',
    label: 'Enviar actualización a revisión técnica',
  },
  {
    from: 'revision_tecnica',
    to: 'revision_editorial',
    capability: GOVERNANCE_CAPABILITIES.APPROVE_TECHNICAL_REVIEW,
    requiresTechnicalApproval: true,
    requiresPedagogicalGate: false,
    requiresObservations: false,
    action: 'aprobacion_tecnica',
    label: 'Aprobar revisión técnica → Revisión editorial',
  },
  {
    from: 'revision_tecnica',
    to: 'borrador',
    capability: GOVERNANCE_CAPABILITIES.RETURN_FROM_TECHNICAL_REVIEW,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: true,
    action: 'devolucion',
    label: 'Devolver a borrador (con observaciones)',
  },
  {
    from: 'revision_editorial',
    to: 'publicado',
    capability: GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: true,
    requiresObservations: false,
    action: 'publicacion',
    label: 'Aprobar Compuerta Pedagógica y Publicar',
  },
  {
    from: 'revision_editorial',
    to: 'revision_tecnica',
    capability: GOVERNANCE_CAPABILITIES.RETURN_FROM_EDITORIAL_REVIEW,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: true,
    action: 'devolucion',
    label: 'Devolver a revisión técnica',
  },
  {
    from: 'revision_editorial',
    to: 'borrador',
    capability: GOVERNANCE_CAPABILITIES.RETURN_FROM_EDITORIAL_REVIEW,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: true,
    action: 'devolucion',
    label: 'Devolver a borrador',
  },
  {
    from: 'publicado',
    to: 'en_actualizacion',
    capability: GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: false,
    action: 'transicion_editorial',
    label: 'Abrir ciclo en actualización',
  },
  {
    from: 'en_actualizacion',
    to: 'publicado',
    capability: GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: true,
    requiresObservations: false,
    action: 'publicacion',
    label: 'Re-publicar actualización aprobada',
  },
  {
    from: 'publicado',
    to: 'archivado',
    capability: GOVERNANCE_CAPABILITIES.ARCHIVE_RESOURCE,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: true,
    action: 'archivo',
    label: 'Archivar (conserva concesiones previas)',
  },
  {
    from: 'en_actualizacion',
    to: 'archivado',
    capability: GOVERNANCE_CAPABILITIES.ARCHIVE_RESOURCE,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: true,
    action: 'archivo',
    label: 'Archivar (conserva concesiones previas)',
  },
  {
    from: 'archivado',
    to: 'en_actualizacion',
    capability: GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: false,
    action: 'transicion_editorial',
    label: 'Reabrir para actualización',
  },
  {
    from: 'archivado',
    to: 'borrador',
    capability: GOVERNANCE_CAPABILITIES.START_UPDATE_CYCLE,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: false,
    action: 'transicion_editorial',
    label: 'Reabrir como borrador',
  },
  ...['borrador', 'revision_tecnica', 'revision_editorial', 'publicado', 'en_actualizacion', 'archivado'].map((from) => ({
    from,
    to: 'retirado',
    capability: GOVERNANCE_CAPABILITIES.RETIRE_RESOURCE,
    requiresTechnicalApproval: false,
    requiresPedagogicalGate: false,
    requiresObservations: true,
    action: 'retiro',
    label: 'Retirar definitivamente',
  })),
];

function isAutonomousVerifiedAllyResource(recurso) {
  const m = recurso?.marca && typeof recurso.marca === 'object' ? recurso.marca : null;
  if (!m) return false;
  return (
    cleanStr(m.tipo_marca) === 'aliado' &&
    cleanStr(m.nivel_confianza) === 'verificado_autonomo' &&
    cleanStr(m.estado_curaduria || 'activo') === 'activo' &&
    m.activa !== false
  );
}

export function findEditorialTransition(fromState, toState) {
  const from = cleanStr(fromState || 'borrador');
  const to = cleanStr(toState);
  return EDITORIAL_TRANSITIONS.find((t) => t.from === from && t.to === to) || null;
}

export function listAllowedTransitionsForSession({ estadoActual = 'borrador', operatorSession = null, recurso = null } = {}) {
  const from = cleanStr(estadoActual || 'borrador');
  const autonomous = isAutonomousVerifiedAllyResource(recurso);
  return EDITORIAL_TRANSITIONS.filter((t) => {
    if (t.from !== from) return false;
    if (t.autonomousOnly && !autonomous) return false;
    return !operatorSession || hasOperatorCapability(operatorSession, t.capability, recurso);
  });
}

export function scanForbiddenVakContent(payload = {}) {
  const texts = [];
  const collect = (val, path) => {
    if (typeof val === 'string') {
      texts.push({ path, text: val });
    } else if (Array.isArray(val)) {
      val.forEach((item, idx) => collect(item, `${path}[${idx}]`));
    } else if (val && typeof val === 'object') {
      for (const [k, v] of Object.entries(val)) {
        if (['estilo_vak', 'vak', 'vark', 'learning_style'].includes(k) && v !== undefined && v !== null && v !== '') {
          texts.push({ path: `${path}.${k}`, text: '__FORBIDDEN_VAK_KEY__' });
        } else {
          collect(v, `${path}.${k}`);
        }
      }
    }
  };
  collect(payload, 'recurso');

  const hits = [];
  for (const item of texts) {
    if (item.text === '__FORBIDDEN_VAK_KEY__') {
      hits.push({ path: item.path, reason: 'Atributo VAK prohibido' });
      continue;
    }
    for (const rx of VAK_FORBIDDEN_PATTERNS) {
      if (rx.test(item.text)) {
        hits.push({ path: item.path, reason: `Neuromito / término VAK detectado (${rx.source})` });
        break;
      }
    }
  }
  return hits;
}

export function normalizePedagogicalGate(rawGate = null) {
  const gateObj = rawGate && typeof rawGate === 'object' ? rawGate : {};
  const criteriosInput = gateObj.criterios && typeof gateObj.criterios === 'object' ? gateObj.criterios : gateObj;
  const criterios = {};
  for (const def of PEDAGOGICAL_GATE_CRITERIA) {
    criterios[def.key] = Boolean(criteriosInput?.[def.key]);
  }
  return {
    estado: cleanStr(gateObj.estado || 'pendiente') || 'pendiente',
    actor: cleanStr(gateObj.actor) || null,
    rol: cleanStr(gateObj.rol) || null,
    fecha: cleanStr(gateObj.fecha) || null,
    observaciones: cleanStr(gateObj.observaciones) || null,
    criterios,
  };
}

export function evaluatePedagogicalGate({ recurso = {}, gobernanza = {}, overrideCriteria = null, observaciones = '' } = {}) {
  const rawGate = overrideCriteria
    ? { ...(gobernanza?.compuertaPedagogica || {}), criterios: overrideCriteria }
    : gobernanza?.compuertaPedagogica;
  const gate = normalizePedagogicalGate(rawGate);

  const missingCriteria = PEDAGOGICAL_GATE_CRITERIA
    .filter((def) => gate.criterios[def.key] !== true)
    .map((def) => def.key);

  const vakHits = scanForbiddenVakContent({
    titulo: recurso?.titulo,
    subtitulo: recurso?.subtitulo,
    resumen: recurso?.resumen,
    descripcion: recurso?.descripcion,
    observaciones,
    gobernanza,
  });

  if (vakHits.length > 0 && !missingCriteria.includes('cero_neuromitos')) {
    missingCriteria.push('cero_neuromitos');
  }

  const passedCount = PEDAGOGICAL_GATE_CRITERIA.length - missingCriteria.length;
  return {
    ok: missingCriteria.length === 0 && vakHits.length === 0,
    passedCount,
    totalCriteria: PEDAGOGICAL_GATE_CRITERIA.length,
    missingCriteria,
    vakHits,
    criterios: gate.criterios,
  };
}

export function evaluateFicha22Completeness({ recurso = {}, bundle = null, gobernanza = {} } = {}) {
  const f22 = gobernanza?.fichaProduccion22 && typeof gobernanza.fichaProduccion22 === 'object'
    ? gobernanza.fichaProduccion22
    : {};
  const proc = recurso?.procedencia_json && typeof recurso.procedencia_json === 'object'
    ? recurso.procedencia_json
    : {};

  const primaryOffer = Array.isArray(bundle?.ofertas) ? bundle.ofertas[0] : null;
  const resolved = {
    recurso_id: cleanStr(recurso?.documentId || recurso?.id || f22.recurso_id),
    slug: cleanStr(recurso?.slug || f22.slug),
    marca_productora: cleanStr(recurso?.marca?.slug || recurso?.marcaSlug || f22.marca_productora),
    autor_responsable: cleanStr(f22.autor_responsable || gobernanza?.autorResponsable || proc.autor),
    proposito: cleanStr(f22.proposito || proc.propuesta_valor || recurso?.resumen),
    audiencia: cleanStr(f22.audiencia || proc.publico_objetivo),
    fuente_original: cleanStr(f22.fuente_original || proc.fuente_original),
    proyecto_experimento_ref: cleanStr(f22.proyecto_experimento_ref || proc.proyecto_experimento_ref),
    madurez_tecnica: cleanStr(recurso?.madurez_tecnica || f22.madurez_tecnica),
    entregables_obligatorios: cleanStr(
      f22.entregables_obligatorios || (Array.isArray(bundle?.activos) && bundle.activos.length > 0 ? `${bundle.activos.length} activo(s)` : ''),
    ),
    entregables_complementarios: cleanStr(f22.entregables_complementarios),
    formatos: cleanStr(f22.formatos || recurso?.modalidad_entrega),
    dependencias: cleanStr(f22.dependencias),
    instrucciones_uso: cleanStr(f22.instrucciones_uso || recurso?.descripcion),
    criterios_revision_tecnica: cleanStr(
      f22.criterios_revision_tecnica || gobernanza?.aprobacionTecnica?.criteriosTecnicos,
    ),
    licencia_tipo: cleanStr(recurso?.licencia_tipo || f22.licencia_tipo),
    version_semver: cleanStr(bundle?.versionVigente?.semver || f22.version_semver),
    politica_actualizaciones: cleanStr(primaryOffer?.version_scope || f22.politica_actualizaciones),
    oferta_comercial: cleanStr(primaryOffer?.codigo || f22.oferta_comercial),
    estado_produccion: cleanStr(recurso?.estado_produccion || f22.estado_produccion),
    evidencia_validacion: cleanStr(
      f22.evidencia_validacion || (bundle?.activos?.[0]?.checksum_sha256 ? `sha256:${bundle.activos[0].checksum_sha256}` : ''),
    ),
    bloqueadores: cleanStr(f22.bloqueadores),
  };

  const missing = FICHA_22_FIELDS.filter((field) => !resolved[field]);
  return {
    total: FICHA_22_FIELDS.length,
    filled: FICHA_22_FIELDS.length - missing.length,
    missing,
    fields: resolved,
  };
}

/**
 * Evalúa una transición de estado editorial completa con reglas KH-07 y KH-PED-016.
 */
export function evaluateEditorialTransition({
  recurso = {},
  bundle = null,
  toState,
  operatorSession,
  observaciones = '',
  criteriosPedagogicos = null,
  criteriosTecnicos = '',
  strictAuthorReviewerSeparation = false,
} = {}) {
  const fromState = cleanStr(recurso?.estado_editorial || 'borrador') || 'borrador';
  const targetState = cleanStr(toState);

  if (!EDITORIAL_STATES.includes(targetState)) {
    return { ok: false, status: 400, code: 'invalid_editorial_state', error: `estado_editorial inválido: ${targetState}` };
  }
  if (!operatorSession) {
    return { ok: false, status: 401, code: 'unauthorized', error: 'Sesión de operador requerida.' };
  }
  if (!operatorMatchesResourceBrand(operatorSession, recurso)) {
    return {
      ok: false,
      status: 403,
      code: 'operator_brand_forbidden',
      error: 'Tu operador no tiene alcance sobre la marca de este recurso.',
    };
  }
  if (fromState === targetState) {
    return { ok: false, status: 409, code: 'same_editorial_state', error: `El recurso ya está en estado ${targetState}.` };
  }

  const transition = findEditorialTransition(fromState, targetState);
  const autonomousBrand = isAutonomousVerifiedAllyResource(recurso);
  if (!transition || (transition.autonomousOnly && !autonomousBrand)) {
    return {
      ok: false,
      status: 409,
      code: 'invalid_editorial_transition',
      error: `Transición editorial prohibida: ${fromState} → ${targetState}. Respeta el flujo borrador → revision_tecnica → revision_editorial → publicado.`,
    };
  }

  if (!hasOperatorCapability(operatorSession, transition.capability, recurso)) {
    return {
      ok: false,
      status: 403,
      code: 'editorial_role_forbidden',
      error: `Tu rol editorial (${normalizeEditorialRoles(operatorSession).join(', ')}) no puede ejecutar la transición ${fromState} → ${targetState}.`,
    };
  }

  const cleanObs = cleanStr(observaciones);
  if (transition.requiresObservations && !cleanObs) {
    return {
      ok: false,
      status: 400,
      code: 'observations_required',
      error: `Debes registrar observaciones/motivo para pasar de ${fromState} a ${targetState}.`,
    };
  }

  const gob = recurso?.gobernanza_json && typeof recurso.gobernanza_json === 'object' ? recurso.gobernanza_json : {};

  if (strictAuthorReviewerSeparation && (transition.action === 'aprobacion_tecnica' || transition.action === 'publicacion')) {
    const lastSubmitActor = cleanStr(gob?.ultimaRevisionSolicitadaPor || gob?.autorResponsable);
    const edRoles = normalizeEditorialRoles(operatorSession);
    const canAutonomousSelfPublish = autonomousBrand && edRoles.includes('director_marca') && transition.action === 'publicacion';
    if (lastSubmitActor && lastSubmitActor === cleanStr(operatorSession.username) && !edRoles.includes('superadmin') && !canAutonomousSelfPublish) {
      return {
        ok: false,
        status: 403,
        code: 'self_approval_forbidden',
        error: 'Segregación de funciones: quien envió el recurso a revisión no puede auto-aprobarlo.',
      };
    }
  }

  if (transition.requiresTechnicalApproval) {
    const techNotes = cleanStr(criteriosTecnicos || gob?.fichaProduccion22?.criterios_revision_tecnica || gob?.aprobacionTecnica?.criteriosTecnicos || cleanObs);
    if (!techNotes) {
      return {
        ok: false,
        status: 409,
        code: 'technical_criteria_required',
        error: 'Para aprobar revisión técnica hacia revisión editorial debes registrar criterios o observaciones de validación técnica.',
      };
    }
  }

  let gateResult = null;
  if (transition.requiresPedagogicalGate) {
    gateResult = evaluatePedagogicalGate({
      recurso,
      gobernanza: gob,
      overrideCriteria: criteriosPedagogicos,
      observaciones: cleanObs,
    });
    if (!gateResult.ok) {
      return {
        ok: false,
        status: 409,
        code: 'pedagogical_gate_failed',
        error: `Compuerta Editorial Pedagógica KH-PED-016 incompleta (${gateResult.passedCount}/${gateResult.totalCriteria}). Faltan: ${gateResult.missingCriteria.join(', ')}.`,
        gate: gateResult,
      };
    }
  }

  if (targetState === 'publicado' && cleanStr(recurso?.tipo_recurso) === 'acompanamiento') {
    const acompGov = evaluateAcompanamientoGovernance(recurso);
    if (!acompGov.ok) {
      return {
        ok: false,
        status: 409,
        code: 'acompanamiento_governance_incomplete',
        error: `Un acompañamiento incompleto no puede publicarse. Bloqueadores: ${acompGov.blockers.join(', ')}.`,
        blockers: acompGov.blockers,
      };
    }
    if (bundle && (!bundle.versionVigente || bundle.versionVigente.estado !== 'publicada' || !bundle.versionVigente.es_vigente)) {
      return {
        ok: false,
        status: 409,
        code: 'acompanamiento_version_required',
        error: 'Un acompañamiento requiere versión vigente publicada antes de publicarse.',
        blockers: ['sin_version_vigente_publicada'],
      };
    }
  }

  const strapiStatus = ['publicado', 'en_actualizacion', 'archivado', 'retirado'].includes(targetState)
    ? 'published'
    : 'draft';

  return {
    ok: true,
    transition,
    fromState,
    toState: targetState,
    strapiStatus,
    gate: gateResult,
  };
}

/**
 * Evalúa actualización independiente de madurez_tecnica (KH-07).
 * Nunca muta ni bloquea estado_editorial o disponibilidad comercial.
 */
export function evaluateMaturityTransition({
  recurso = {},
  toMaturity,
  operatorSession,
  observaciones = '',
} = {}) {
  const target = cleanStr(toMaturity);
  if (!MATURITY_LEVELS.includes(target)) {
    return { ok: false, status: 400, code: 'invalid_maturity_level', error: `madurez_tecnica inválida: ${target}` };
  }
  if (!operatorSession) {
    return { ok: false, status: 401, code: 'unauthorized', error: 'Sesión de operador requerida.' };
  }
  if (!hasOperatorCapability(operatorSession, GOVERNANCE_CAPABILITIES.UPDATE_MATURITY, recurso)) {
    return {
      ok: false,
      status: 403,
      code: 'maturity_role_forbidden',
      error: `Tu rol editorial (${normalizeEditorialRoles(operatorSession).join(', ')}) no puede certificar cambios de madurez técnica.`,
    };
  }
  const cleanObs = cleanStr(observaciones);
  if (!cleanObs) {
    return {
      ok: false,
      status: 400,
      code: 'observations_required',
      error: 'Debes indicar evidencia u observaciones técnicas para cambiar madurez_tecnica.',
    };
  }

  return {
    ok: true,
    fromMaturity: cleanStr(recurso?.madurez_tecnica || '') || null,
    toMaturity: target,
    editorialStateUnchanged: cleanStr(recurso?.estado_editorial || 'borrador') || 'borrador',
  };
}

export function buildGovernanceAuditPayload({
  recurso,
  operatorSession,
  accion,
  estadoEditorialAnterior = null,
  estadoEditorialNuevo = null,
  madurezAnterior = null,
  madurezNueva = null,
  estadoProduccionAnterior = null,
  estadoProduccionNuevo = null,
  observaciones = '',
  snapshotCompuerta = null,
  metadata = null,
  now = new Date(),
}) {
  const edRoles = normalizeEditorialRoles(operatorSession);
  const ts = (now instanceof Date ? now : new Date(now)).toISOString();
  const nonce = crypto.randomBytes(6).toString('hex');
  const slug = cleanStr(recurso?.slug || 'recurso');
  return {
    event_key: `gov:${slug}:${accion}:${ts}:${nonce}`,
    recurso: recurso?.documentId || undefined,
    recurso_slug: slug,
    recurso_titulo: cleanStr(recurso?.titulo || slug),
    marca_slug: cleanStr(recurso?.marca?.slug || recurso?.marcaSlug) || null,
    accion,
    actor_username: cleanStr(operatorSession?.username || 'sistema'),
    actor_role: cleanStr(operatorSession?.role || 'operador'),
    editorial_role: edRoles[0] || 'operador',
    estado_editorial_anterior: estadoEditorialAnterior,
    estado_editorial_nuevo: estadoEditorialNuevo,
    madurez_anterior: madurezAnterior,
    madurez_nueva: madurezNueva,
    estado_produccion_anterior: estadoProduccionAnterior,
    estado_produccion_nuevo: estadoProduccionNuevo,
    observaciones: cleanStr(observaciones) || null,
    snapshot_compuerta_json: snapshotCompuerta || null,
    metadata_json: metadata || null,
    ocurrido_at: ts,
  };
}
