import crypto from 'node:crypto';

export const RESOURCE_TYPES = [
  'curso',
  'programa_ruta',
  'microleccion',
  'guia',
  'protocolo',
  'formato',
  'plano',
  'kit_tecnico',
  'taller',
  'evento',
  'actividad',
  'acompanamiento',
];

export const ACOMPANAMIENTO_SUBTYPES = [
  'coaching',
  'mentoria',
  'asesoria_tecnica',
  'tutoria',
  'revision_experta',
  'clinica_casos',
  'acompanamiento_campo',
  'facilitacion',
];

export const ACOMPANAMIENTO_PARTICIPATION_FORMATS = [
  'individual',
  'grupal',
  'equipo',
  'familiar',
  'comunitaria',
  'institucional',
];

export const ACOMPANAMIENTO_SCHEDULING_MODES = [
  'no_requerido',
  'fecha_fija',
  'disponibilidad',
  'coordinacion_previa',
];

export const ACOMPANAMIENTO_BOOKING_MOMENTS = [
  'antes_compra',
  'despues_compra',
];

export const ACOMPANAMIENTO_DELIVERY_PATTERNS = [
  'encuentro_unico',
  'paquete',
  'periodico',
  'condicionado_hitos',
];

export const ACOMPANAMIENTO_COMMERCIAL_MODES = [
  'autonomo',
  'incluido',
  'adicional',
];

export const DELIVERY_MODALITIES = [
  'descargable',
  'asincrono',
  'presencial',
  'hibrido',
  'sincronico',
  'interactivo',
];

export const MATURITY_LEVELS = ['experimental', 'preliminar', 'revisado', 'validado', 'consolidado'];
export const EDITORIAL_STATES = [
  'borrador',
  'revision_tecnica',
  'revision_editorial',
  'publicado',
  'en_actualizacion',
  'archivado',
  'retirado',
];
export const COMMERCIAL_AVAILABILITIES = ['disponible', 'agotada', 'pausada', 'retirada', 'preventa'];
export const VERSION_SCOPES = ['fixed_version', 'minor_updates', 'all_versions', 'time_boxed'];
export const BASE_VERSION_SCOPES = ['fixed_version', 'minor_updates', 'all_versions'];
export const RELATION_TYPES = [
  'part_of',
  'requires',
  'complements',
  'derived_from',
  'implements',
  'supersedes',
  'used_in',
  'validated_by',
  'related_to',
];
export const DAG_RELATION_TYPES = ['part_of', 'requires', 'supersedes'];

export const MOMENTOS_NECESIDAD = ['nuevo', 'mas', 'aplicar', 'cambiar', 'resolver'];
export const CONTEXTOS_USO = ['campo', 'taller', 'hogar_espacio', 'oficina_gestion', 'aula_digital', 'visita_fisica'];
export const ROLES_ALIADO = ['titular', 'operador', 'anfitrion_guia', 'proveedor'];
export const ACTORES_OBJETIVO = ['cliente', 'titular', 'operador', 'anfitrion_guia', 'proveedor'];
export const STAGES_JOURNEY = ['tramo_inicio', 'tramo_operacion', 'tramo_decisiones', 'tramo_colectivo', 'tramo_continuidad'];
export const ANCLAS_SITIO = [
  'hospeda/propietarios', 'hospeda/propietarios/modelo-alianzas', 'hospeda/propietarios/valoracion', 'hospeda/alojamientos', 'hospeda/ayuda',
  'naturaleza/se-anfitrion', 'naturaleza/anfitriones', 'naturaleza/experiencias', 'naturaleza/programas', 'naturaleza/ayuda',
  'tierras/comprar', 'tierras/vender', 'tierras/vender/recursos', 'tierras/protocolo-vap', 'tierras/territorio', 'tierras/lab', 'tierras/propiedades',
  'cafe/proveedores', 'cafe/menu', 'cafe/visitantes', 'cafe/recetas',
  'meliponas/polinizacion', 'meliponas/tienda', 'meliponas/proyectos',
  'granja/visitas', 'granja/servicios', 'granja/subsistemas', 'granja/tienda',
];
export const MODALIDADES_AYUDA_INMEDIATA = [
  'ficha_visual',
  'checklist_interactivo',
  'microvideo_90s',
  'guia_diagnostico',
  'consulta_whatsapp',
  'qr_estacion',
  'no_aplica',
];

export function parseSemver(value) {
  const match = String(value || '').trim().match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!match) return null;
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    raw: `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`,
  };
}

export function compareSemver(a, b) {
  const pa = typeof a === 'string' ? parseSemver(a) : a;
  const pb = typeof b === 'string' ? parseSemver(b) : b;
  if (!pa || !pb) return null;
  if (pa.major !== pb.major) return pa.major < pb.major ? -1 : 1;
  if (pa.minor !== pb.minor) return pa.minor < pb.minor ? -1 : 1;
  if (pa.patch !== pb.patch) return pa.patch < pb.patch ? -1 : 1;
  return 0;
}

export function defaultVersionScopeForResourceType(tipoRecurso) {
  const clean = String(tipoRecurso || '').trim();
  if (clean === 'plano' || clean === 'kit_tecnico') {
    return 'fixed_version';
  }
  // Guías, formatos, protocolos, plantillas y cursos/rutas por defecto minor_updates (D-05)
  return 'minor_updates';
}

export function computeOriginDedupKey({
  origenActivacion,
  referenciaExterna = '',
  ofertaCodigo = '',
  subjectKey,
  recursoId,
  lineaId = '',
  componenteId = '',
}) {
  const baseSegments = [
    String(origenActivacion || '').trim(),
    String(referenciaExterna || '').trim(),
    String(ofertaCodigo || '').trim(),
    String(subjectKey || '').trim(),
    String(recursoId || '').trim(),
  ];
  const cleanLine = String(lineaId || '').trim();
  const cleanComp = String(componenteId || '').trim();
  if (cleanLine || cleanComp) {
    baseSegments.push(cleanLine, cleanComp);
  }
  const canonical = baseSegments.join('|');
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function evaluateVersionAccess({ targetSemver, versionEstado = 'publicada', grant, now = new Date() }) {
  if (!grant || grant.estado !== 'activo') {
    return { allowed: false, reason: 'grant_inactive' };
  }
  if (versionEstado === 'borrador') {
    return { allowed: false, reason: 'version_draft' };
  }

  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  if (grant.expira_at) {
    const expMs = new Date(grant.expira_at).getTime();
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      return { allowed: false, reason: 'grant_expired' };
    }
  }

  const scope = String(grant.version_scope || '').trim();
  const effectiveScope = scope === 'time_boxed'
    ? String(grant.version_scope_base || 'minor_updates').trim()
    : scope;

  if (scope === 'time_boxed' && !grant.expira_at) {
    return { allowed: false, reason: 'time_boxed_missing_expiry' };
  }

  if (effectiveScope === 'all_versions') {
    return { allowed: true, reason: 'all_versions' };
  }

  const target = parseSemver(targetSemver);
  const initial = parseSemver(grant.version_inicial);
  if (!target || !initial) {
    return { allowed: false, reason: 'invalid_semver' };
  }

  if (effectiveScope === 'fixed_version') {
    const allowed = compareSemver(target, initial) === 0;
    return { allowed, reason: allowed ? 'fixed_version_match' : 'fixed_version_mismatch' };
  }

  if (effectiveScope === 'minor_updates') {
    const sameMajor = target.major === initial.major;
    const gteInitial = (compareSemver(target, initial) ?? -1) >= 0;
    const allowed = sameMajor && gteInitial;
    return { allowed, reason: allowed ? 'minor_updates_match' : 'minor_updates_out_of_scope' };
  }

  return { allowed: false, reason: 'unsupported_scope' };
}

export function validateRelationGraph({ existingEdges = [], newEdge }) {
  const origen = String(newEdge?.origen || '').trim();
  const destino = String(newEdge?.destino || '').trim();
  const tipo = String(newEdge?.tipo_relacion || '').trim();

  if (!origen || !destino || !tipo) {
    return { ok: false, reason: 'missing_fields' };
  }
  if (!RELATION_TYPES.includes(tipo)) {
    return { ok: false, reason: 'invalid_relation_type' };
  }
  if (origen === destino) {
    return { ok: false, reason: 'self_reference' };
  }

  const duplicate = existingEdges.some(
    (e) =>
      String(e.origen || '').trim() === origen &&
      String(e.destino || '').trim() === destino &&
      String(e.tipo_relacion || '').trim() === tipo,
  );
  if (duplicate) {
    return { ok: false, reason: 'duplicate_relation' };
  }

  if (DAG_RELATION_TYPES.includes(tipo)) {
    const adj = new Map();
    for (const edge of existingEdges) {
      if (String(edge.tipo_relacion || '').trim() !== tipo) continue;
      const o = String(edge.origen || '').trim();
      const d = String(edge.destino || '').trim();
      if (!o || !d) continue;
      if (!adj.has(o)) adj.set(o, []);
      adj.get(o).push(d);
    }

    const queue = [destino];
    const visited = new Set();
    while (queue.length > 0) {
      const node = queue.shift();
      if (node === origen) {
        return { ok: false, reason: 'cycle_detected' };
      }
      if (visited.has(node)) continue;
      visited.add(node);
      for (const nxt of adj.get(node) || []) {
        if (!visited.has(nxt)) queue.push(nxt);
      }
    }
  }

  return { ok: true };
}

export function isKh11FlagEnabled(flagName, env = process.env) {
  const key = String(flagName || '').trim();
  if (!key || !env || typeof env !== 'object') return false;
  return String(env[key] || '').trim().toLowerCase() === 'true';
}

function normalizeStringList(raw) {
  if (raw === undefined || raw === null) return [];
  if (Array.isArray(raw)) {
    return raw.map((item) => String(item || '').trim()).filter(Boolean);
  }
  if (typeof raw === 'string') {
    return raw
      .split(/\r?\n|;/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return null;
}

function isPlainObject(val) {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Valida y normaliza la definición canónica de un recurso de acompañamiento (KH-11.1).
 */
export function validateAcompanamientoDefinition(raw) {
  if (raw === undefined || raw === null) {
    return { ok: true, errors: [], normalized: null };
  }
  if (!isPlainObject(raw)) {
    return { ok: false, errors: ['acompanamiento_json debe ser un objeto JSON'], normalized: null };
  }

  const errors = [];
  const subtipo = raw.subtipo !== undefined && raw.subtipo !== null ? String(raw.subtipo).trim() : null;
  if (subtipo && !ACOMPANAMIENTO_SUBTYPES.includes(subtipo)) {
    errors.push(`subtipo inválido: ${subtipo}`);
  }

  const objetivos = normalizeStringList(raw.objetivos);
  if (objetivos === null) {
    errors.push('objetivos debe ser un arreglo o texto separable');
  }

  const limites = normalizeStringList(raw.limites);
  if (limites === null) {
    errors.push('limites debe ser un arreglo o texto separable');
  }

  let duracionMinutos = null;
  if (raw.duracion_minutos !== undefined && raw.duracion_minutos !== null && raw.duracion_minutos !== '') {
    const parsedDur = Number(raw.duracion_minutos);
    if (!Number.isInteger(parsedDur) || parsedDur <= 0 || parsedDur > 480) {
      errors.push('duracion_minutos debe ser un entero entre 1 y 480');
    } else {
      duracionMinutos = parsedDur;
    }
  }

  const formatoParticipacion =
    raw.formato_participacion !== undefined && raw.formato_participacion !== null && String(raw.formato_participacion).trim() !== ''
      ? String(raw.formato_participacion).trim()
      : 'individual';
  if (!ACOMPANAMIENTO_PARTICIPATION_FORMATS.includes(formatoParticipacion)) {
    errors.push(`formato_participacion inválido: ${formatoParticipacion}`);
  }

  const modoAgendamiento =
    raw.modo_agendamiento !== undefined && raw.modo_agendamiento !== null && String(raw.modo_agendamiento).trim() !== ''
      ? String(raw.modo_agendamiento).trim()
      : null;
  if (modoAgendamiento && !ACOMPANAMIENTO_SCHEDULING_MODES.includes(modoAgendamiento)) {
    errors.push(`modo_agendamiento inválido: ${modoAgendamiento}`);
  }

  const momentoReserva =
    raw.momento_reserva !== undefined && raw.momento_reserva !== null && String(raw.momento_reserva).trim() !== ''
      ? String(raw.momento_reserva).trim()
      : 'despues_compra';
  if (!ACOMPANAMIENTO_BOOKING_MOMENTS.includes(momentoReserva)) {
    errors.push(`momento_reserva inválido: ${momentoReserva}`);
  }

  const patronPrestacion =
    raw.patron_prestacion !== undefined && raw.patron_prestacion !== null && String(raw.patron_prestacion).trim() !== ''
      ? String(raw.patron_prestacion).trim()
      : 'encuentro_unico';
  if (!ACOMPANAMIENTO_DELIVERY_PATTERNS.includes(patronPrestacion)) {
    errors.push(`patron_prestacion inválido: ${patronPrestacion}`);
  }

  const modoComercial =
    raw.modo_comercial !== undefined && raw.modo_comercial !== null && String(raw.modo_comercial).trim() !== ''
      ? String(raw.modo_comercial).trim()
      : 'autonomo';
  if (!ACOMPANAMIENTO_COMMERCIAL_MODES.includes(modoComercial)) {
    errors.push(`modo_comercial inválido: ${modoComercial}`);
  }

  let capacidadSimultanea = null;
  if (raw.capacidad_simultanea !== undefined && raw.capacidad_simultanea !== null && raw.capacidad_simultanea !== '') {
    const parsedCap = Number(raw.capacidad_simultanea);
    if (!Number.isInteger(parsedCap) || parsedCap < 1) {
      errors.push('capacidad_simultanea debe ser un entero mayor o igual a 1');
    } else {
      capacidadSimultanea = parsedCap;
    }
  }

  let politicaServicio = null;
  if (raw.politica_servicio !== undefined && raw.politica_servicio !== null && raw.politica_servicio !== '') {
    if (typeof raw.politica_servicio === 'string') {
      politicaServicio = raw.politica_servicio.trim() || null;
    } else if (isPlainObject(raw.politica_servicio)) {
      const cleanPol = {};
      for (const k of ['cancelacion', 'reprogramacion', 'inasistencia', 'vigencia', 'resumen']) {
        if (raw.politica_servicio[k] !== undefined && raw.politica_servicio[k] !== null) {
          const val = String(raw.politica_servicio[k]).trim();
          if (val) cleanPol[k] = val;
        }
      }
      politicaServicio = Object.keys(cleanPol).length > 0 ? cleanPol : {};
    } else {
      errors.push('politica_servicio debe ser texto u objeto JSON');
    }
  }

  let especialistaHabilitado = null;
  if (raw.especialista_habilitado !== undefined && raw.especialista_habilitado !== null) {
    if (!isPlainObject(raw.especialista_habilitado)) {
      errors.push('especialista_habilitado debe ser un objeto JSON');
    } else {
      especialistaHabilitado = {
        habilitado: raw.especialista_habilitado.habilitado === true,
        especialista_id: raw.especialista_habilitado.especialista_id ? String(raw.especialista_habilitado.especialista_id).trim() : null,
        prestador_id: raw.especialista_habilitado.prestador_id ? String(raw.especialista_habilitado.prestador_id).trim() : null,
        nombre: raw.especialista_habilitado.nombre ? String(raw.especialista_habilitado.nombre).trim() : null,
        vigencia_hasta: raw.especialista_habilitado.vigencia_hasta ? String(raw.especialista_habilitado.vigencia_hasta).trim() : null,
      };
    }
  }

  let capacidadOperativa = null;
  if (raw.capacidad_operativa !== undefined && raw.capacidad_operativa !== null) {
    if (!isPlainObject(raw.capacidad_operativa)) {
      errors.push('capacidad_operativa debe ser un objeto JSON');
    } else {
      capacidadOperativa = {
        verificada: raw.capacidad_operativa.verificada === true,
        mecanismo_coordinacion: raw.capacidad_operativa.mecanismo_coordinacion
          ? String(raw.capacidad_operativa.mecanismo_coordinacion).trim()
          : null,
        zona_horaria: raw.capacidad_operativa.zona_horaria ? String(raw.capacidad_operativa.zona_horaria).trim() : null,
        prestador_id: raw.capacidad_operativa.prestador_id ? String(raw.capacidad_operativa.prestador_id).trim() : null,
      };
    }
  }

  const normalized = {
    subtipo: subtipo || null,
    objetivos: objetivos || [],
    alcance: raw.alcance ? String(raw.alcance).trim() : null,
    metodologia: raw.metodologia ? String(raw.metodologia).trim() : null,
    limites: limites || [],
    duracion_minutos: duracionMinutos,
    formato_participacion: formatoParticipacion,
    modo_agendamiento: modoAgendamiento,
    momento_reserva: momentoReserva,
    patron_prestacion: patronPrestacion,
    modo_comercial: modoComercial,
    capacidad_simultanea: capacidadSimultanea,
    responsable_curaduria: raw.responsable_curaduria ? String(raw.responsable_curaduria).trim() : null,
    politica_servicio: politicaServicio,
    especialista_habilitado: especialistaHabilitado,
    capacidad_operativa: capacidadOperativa,
  };

  return { ok: errors.length === 0, errors, normalized };
}

/**
 * Evalúa gobernanza editorial y operativa mínima de un recurso `acompanamiento`.
 */
export function evaluateAcompanamientoGovernance(recurso, { now = new Date() } = {}) {
  const defCheck = validateAcompanamientoDefinition(recurso?.acompanamiento_json ?? null);
  const norm = defCheck.normalized;
  const blockers = [];
  const missingFields = [];

  if (!defCheck.ok || !norm) {
    missingFields.push('subtipo', 'objetivos', 'metodologia', 'limites', 'duracion_minutos', 'modo_agendamiento');
    blockers.push('acompanamiento_definicion_incompleta');
    blockers.push('acompanamiento_sin_responsable');
    blockers.push('acompanamiento_sin_especialista_habilitado');
    blockers.push('acompanamiento_sin_capacidad_operativa');
    blockers.push('acompanamiento_sin_politica_servicio');
    return { ok: false, blockers, missingFields, normalized: norm };
  }

  if (!norm.subtipo) missingFields.push('subtipo');
  if (!Array.isArray(norm.objetivos) || norm.objetivos.length === 0) missingFields.push('objetivos');
  if (!norm.metodologia) missingFields.push('metodologia');
  if (!Array.isArray(norm.limites) || norm.limites.length === 0) missingFields.push('limites');
  if (!norm.duracion_minutos || norm.duracion_minutos <= 0) missingFields.push('duracion_minutos');
  if (!ACOMPANAMIENTO_PARTICIPATION_FORMATS.includes(norm.formato_participacion)) {
    missingFields.push('formato_participacion');
  }
  if (!norm.modo_agendamiento) missingFields.push('modo_agendamiento');

  if (missingFields.length > 0) {
    blockers.push('acompanamiento_definicion_incompleta');
  }

  const gob = isPlainObject(recurso?.gobernanza_json) ? recurso.gobernanza_json : {};
  const proc = isPlainObject(recurso?.procedencia_json) ? recurso.procedencia_json : {};
  const responsable = String(norm.responsable_curaduria || gob.autorResponsable || proc.autor || '').trim();
  if (!responsable) {
    blockers.push('acompanamiento_sin_responsable');
  }

  const esp = norm.especialista_habilitado;
  let specialistOk = Boolean(esp && esp.habilitado === true && esp.especialista_id);
  if (specialistOk && esp.vigencia_hasta) {
    const expMs = new Date(esp.vigencia_hasta).getTime();
    const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
    if (!Number.isFinite(expMs) || expMs <= nowMs) {
      specialistOk = false;
    }
  }
  if (!specialistOk) {
    blockers.push('acompanamiento_sin_especialista_habilitado');
  }

  const cap = norm.capacidad_operativa;
  let capacityOk = false;
  if (norm.modo_agendamiento === 'no_requerido') {
    capacityOk = Boolean(cap && (cap.verificada === true || cap.mecanismo_coordinacion));
  } else if (norm.modo_agendamiento === 'coordinacion_previa') {
    capacityOk = Boolean(cap && cap.verificada === true && cap.zona_horaria);
  } else if (norm.modo_agendamiento === 'disponibilidad' || norm.modo_agendamiento === 'fecha_fija') {
    const prestadorId = cap?.prestador_id || esp?.prestador_id;
    capacityOk = Boolean(cap && cap.verificada === true && cap.zona_horaria && prestadorId);
  }
  if (!capacityOk) {
    blockers.push('acompanamiento_sin_capacidad_operativa');
  }

  const pol = norm.politica_servicio;
  const policyOk =
    typeof pol === 'string'
      ? pol.trim().length > 0
      : isPlainObject(pol) && Object.values(pol).some((v) => typeof v === 'string' && v.trim().length > 0);
  if (!policyOk) {
    blockers.push('acompanamiento_sin_politica_servicio');
  }

  return {
    ok: blockers.length === 0,
    blockers,
    missingFields,
    normalized: norm,
  };
}

export function evaluateReleaseReadiness({
  recurso,
  versionVigente = null,
  activos = [],
  oferta = null,
  ediciones = [],
  kh11CheckoutEnabled = isKh11FlagEnabled('KH11_CHECKOUT_ENABLED'),
}) {
  const blockers = [];

  if (!recurso || recurso.estado_editorial !== 'publicado') {
    blockers.push('recurso_no_publicado');
  }
  if (!recurso?.licencia_tipo) {
    blockers.push('licencia_no_definida');
  }

  if (!versionVigente || versionVigente.estado !== 'publicada' || !versionVigente.es_vigente) {
    blockers.push('sin_version_vigente_publicada');
  }

  if (!oferta) {
    blockers.push('sin_oferta_comercial');
  } else {
    if (oferta.disponibilidad_comercial === 'preventa') {
      blockers.push('preventa_deshabilitada_v1');
    } else if (oferta.disponibilidad_comercial !== 'disponible') {
      blockers.push(`oferta_${oferta.disponibilidad_comercial || 'no_disponible'}`);
    }
    if (!oferta.version_scope) {
      blockers.push('politica_version_no_definida');
    }
  }

  const tipo = String(recurso?.tipo_recurso || '').trim();
  const isDownloadableType = ['guia', 'protocolo', 'formato', 'plano', 'kit_tecnico'].includes(tipo);
  if (isDownloadableType || recurso?.modalidad_entrega === 'descargable') {
    const activeAssets = (Array.isArray(activos) ? activos : []).filter(
      (a) => a && a.activo !== false && a.rol_entregable === 'obligatorio',
    );
    // La entrega puede ser un archivo propio o un enlace ya publicado en otro sistema
    // (Studio único: un descargable cuyo activo es `external_url` también entrega algo).
    // Se exige visibilidad distinta de `solo_grant` porque los loaders solo exponen
    // `urlExterna` en ese caso; un enlace invisible no se puede entregar al público.
    const readyAssets = activeAssets.filter(
      (a) =>
        (a.storage_driver === 'private_fs' && typeof a.ruta_privada === 'string' && a.ruta_privada.startsWith('recursos/')) ||
        (a.storage_driver === 'external_url' &&
          a.visibilidad !== 'solo_grant' &&
          typeof a.url_externa === 'string' &&
          /^https?:\/\//.test(a.url_externa.trim())),
    );
    if (readyAssets.length === 0) {
      blockers.push('sin_activos_privados_reales');
    }
  }

  if (['taller', 'evento', 'actividad'].includes(tipo)) {
    const openEditions = (Array.isArray(ediciones) ? ediciones : []).filter(
      (ed) => ed && (ed.estado === 'abierta' || ed.estado === 'en_curso'),
    );
    if (openEditions.length === 0) {
      blockers.push('sin_ediciones_abiertas');
    }
  }

  if (tipo === 'acompanamiento') {
    const acompGov = evaluateAcompanamientoGovernance(recurso);
    for (const blocker of acompGov.blockers) {
      if (!blockers.includes(blocker)) {
        blockers.push(blocker);
      }
    }
    if (!kh11CheckoutEnabled) {
      blockers.push('venta_acompanamiento_deshabilitada');
    }
  }

  const eligible = blockers.length === 0;
  let estadoDisponibilidadVisible = 'disponible';
  if (!eligible) {
    if (
      blockers.includes('acompanamiento_definicion_incompleta') ||
      blockers.includes('acompanamiento_sin_responsable') ||
      blockers.includes('acompanamiento_sin_especialista_habilitado') ||
      blockers.includes('acompanamiento_sin_capacidad_operativa') ||
      blockers.includes('acompanamiento_sin_politica_servicio')
    ) {
      estadoDisponibilidadVisible = 'en_preparacion';
    } else if (blockers.includes('venta_acompanamiento_deshabilitada')) {
      estadoDisponibilidadVisible =
        recurso?.estado_produccion === 'en_revision_tecnica' || recurso?.estado_produccion === 'en_revision_editorial'
          ? 'en_preparacion'
          : 'proximamente';
    } else if (blockers.includes('sin_activos_privados_reales') || blockers.includes('sin_version_vigente_publicada')) {
      estadoDisponibilidadVisible =
        recurso?.estado_produccion === 'en_revision_tecnica' || recurso?.estado_produccion === 'en_revision_editorial'
          ? 'en_preparacion'
          : 'proximamente';
    } else {
      estadoDisponibilidadVisible = 'temporalmente_no_disponible';
    }
  }

  return {
    eligible,
    blockers,
    estadoDisponibilidadVisible,
  };
}

export function validatePedagogicalMetadata(meta) {
  if (!meta || typeof meta !== 'object') return { ok: true };
  for (const key of ['estilo_vak', 'vak', 'vark', 'learning_style']) {
    if (key in meta && meta[key] !== undefined && meta[key] !== null) {
      return { ok: false, error: `Campo prohibido VAK: ${key}` };
    }
  }
  if (meta.momentos_necesidad !== undefined && meta.momentos_necesidad !== null) {
    if (!Array.isArray(meta.momentos_necesidad) || meta.momentos_necesidad.some((x) => !MOMENTOS_NECESIDAD.includes(x))) {
      return { ok: false, error: 'momentos_necesidad contiene valores fuera de catálogo' };
    }
  }
  if (meta.contextos_uso !== undefined && meta.contextos_uso !== null) {
    if (!Array.isArray(meta.contextos_uso) || meta.contextos_uso.some((x) => !CONTEXTOS_USO.includes(x))) {
      return { ok: false, error: 'contextos_uso contiene valores fuera de catálogo' };
    }
  }
  const fueraDeCatalogo = (valores, catalogo) =>
    !Array.isArray(valores) || valores.some((x) => !catalogo.includes(x));

  if (meta.actores_objetivo !== undefined && meta.actores_objetivo !== null) {
    if (fueraDeCatalogo(meta.actores_objetivo, ACTORES_OBJETIVO)) {
      return { ok: false, error: 'actores_objetivo contiene valores fuera de catálogo' };
    }
  }

  if (meta.anclas_sitio !== undefined && meta.anclas_sitio !== null) {
    if (fueraDeCatalogo(meta.anclas_sitio, ANCLAS_SITIO)) {
      return { ok: false, error: 'anclas_sitio contiene valores fuera de catálogo' };
    }
  }
  if (
    meta.modalidad_ayuda_inmediata !== undefined &&
    meta.modalidad_ayuda_inmediata !== null &&
    !MODALIDADES_AYUDA_INMEDIATA.includes(meta.modalidad_ayuda_inmediata)
  ) {
    return { ok: false, error: 'modalidad_ayuda_inmediata inválida' };
  }
  return { ok: true };
}
