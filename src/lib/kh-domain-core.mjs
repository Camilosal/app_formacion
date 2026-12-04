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
}) {
  const canonical = [
    String(origenActivacion || '').trim(),
    String(referenciaExterna || '').trim(),
    String(ofertaCodigo || '').trim(),
    String(subjectKey || '').trim(),
    String(recursoId || '').trim(),
  ].join('|');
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

export function evaluateReleaseReadiness({
  recurso,
  versionVigente = null,
  activos = [],
  oferta = null,
  ediciones = [],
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
    const readyAssets = activeAssets.filter(
      (a) => a.storage_driver === 'private_fs' && typeof a.ruta_privada === 'string' && a.ruta_privada.startsWith('recursos/'),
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

  const eligible = blockers.length === 0;
  let estadoDisponibilidadVisible = 'disponible';
  if (!eligible) {
    if (blockers.includes('sin_activos_privados_reales') || blockers.includes('sin_version_vigente_publicada')) {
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
