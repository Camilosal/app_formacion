export const BRAND_TYPES = ['hub', 'aliado'];
export const CURATION_STATES = ['pendiente', 'activo', 'suspendido'];
export const TRUST_LEVELS = ['curado', 'verificado_autonomo'];
export const PRODUCER_TYPES = ['experto', 'colectivo', 'institucion', 'maestro_campo'];
export const PRODUCER_STATES = ['activo', 'suspendido'];

export const TRUST_LEVEL_LABELS = {
  curado: 'Aliado Curado (revisión Hub)',
  verificado_autonomo: 'Aliado Verificado Autónomo (Compuerta automática)',
};

export const PRODUCER_TYPE_LABELS = {
  experto: 'Experto / Autor externo',
  colectivo: 'Colectivo / Taller aliado',
  institucion: 'Institución / Aliado territorial',
  maestro_campo: 'Maestro de campo',
};

function cleanStr(value) {
  return String(value ?? '').trim();
}

export function slugifySafe(value) {
  return cleanStr(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function isPartnerBrandPublic(marca) {
  if (!marca) return false;
  if (marca.activa === false) return false;
  const curation = cleanStr(marca.estado_curaduria || 'activo').toLowerCase();
  return curation === 'activo';
}

export function serializeProducerProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const marca = raw.marca && typeof raw.marca === 'object' ? raw.marca : null;
  return {
    documentId: cleanStr(raw.documentId) || null,
    codigo: cleanStr(raw.codigo),
    slug: cleanStr(raw.slug),
    nombre_publico: cleanStr(raw.nombre_publico),
    tipo_productor: PRODUCER_TYPES.includes(cleanStr(raw.tipo_productor)) ? cleanStr(raw.tipo_productor) : 'experto',
    tipoLabel: PRODUCER_TYPE_LABELS[cleanStr(raw.tipo_productor)] || PRODUCER_TYPE_LABELS.experto,
    bio_corta: cleanStr(raw.bio_corta) || null,
    especialidad: cleanStr(raw.especialidad) || null,
    territorio: cleanStr(raw.territorio) || null,
    sitio_url: cleanStr(raw.sitio_url) || null,
    redes_json: raw.redes_json && typeof raw.redes_json === 'object' ? raw.redes_json : null,
    estado: PRODUCER_STATES.includes(cleanStr(raw.estado)) ? cleanStr(raw.estado) : 'activo',
    marcaSlug: cleanStr(marca?.slug || raw.marcaSlug) || null,
    marcaNombre: cleanStr(marca?.nombre || raw.marcaNombre) || null,
  };
}

export function normalizePartnerBrand(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const tipo = BRAND_TYPES.includes(cleanStr(raw.tipo_marca)) ? cleanStr(raw.tipo_marca) : 'hub';
  const estadoCuraduria = CURATION_STATES.includes(cleanStr(raw.estado_curaduria))
    ? cleanStr(raw.estado_curaduria)
    : 'activo';
  const nivelConfianza = TRUST_LEVELS.includes(cleanStr(raw.nivel_confianza))
    ? cleanStr(raw.nivel_confianza)
    : 'curado';
  const productores = Array.isArray(raw.productores)
    ? raw.productores.map(serializeProducerProfile).filter((p) => p && p.estado === 'activo')
    : [];

  return {
    documentId: cleanStr(raw.documentId) || null,
    slug: cleanStr(raw.slug),
    nombre: cleanStr(raw.nombre),
    descripcion: cleanStr(raw.descripcion) || null,
    dominio_publico: cleanStr(raw.dominio_publico) || null,
    tema_json: raw.tema_json && typeof raw.tema_json === 'object' ? raw.tema_json : null,
    webhook_url: cleanStr(raw.webhook_url) || null,
    activa: raw.activa !== false,
    tipo_marca: tipo,
    reservas_aliado_id: cleanStr(raw.reservas_aliado_id) || null,
    estado_curaduria: estadoCuraduria,
    nivel_confianza: nivelConfianza,
    nivelConfianzaLabel: TRUST_LEVEL_LABELS[nivelConfianza] || TRUST_LEVEL_LABELS.curado,
    publicaEnCatalogo: raw.activa !== false && estadoCuraduria === 'activo',
    productores,
  };
}

export function validatePartnerBrandInput(raw = {}) {
  const nombre = cleanStr(raw.nombre);
  const slug = cleanStr(raw.slug) || slugifySafe(nombre);
  const reservasAliadoId = cleanStr(raw.reservas_aliado_id);
  const tipoMarca = cleanStr(raw.tipo_marca || 'aliado');
  const estadoCuraduria = cleanStr(raw.estado_curaduria || 'activo');
  const nivelConfianza = cleanStr(raw.nivel_confianza || 'curado');
  const dominioPublico = cleanStr(raw.dominio_publico);

  if (nombre.length < 2) {
    return { ok: false, error: 'El nombre de la marca aliada debe tener al menos 2 caracteres.' };
  }
  if (!/^[a-z0-9][a-z0-9_-]{1,79}$/.test(slug)) {
    return { ok: false, error: 'Slug de marca inválido (usa minúsculas, dígitos y guiones).' };
  }
  if (!BRAND_TYPES.includes(tipoMarca)) {
    return { ok: false, error: `tipo_marca inválido: ${tipoMarca}` };
  }
  if (!CURATION_STATES.includes(estadoCuraduria)) {
    return { ok: false, error: `estado_curaduria inválido: ${estadoCuraduria}` };
  }
  if (!TRUST_LEVELS.includes(nivelConfianza)) {
    return { ok: false, error: `nivel_confianza inválido: ${nivelConfianza}` };
  }
  if (tipoMarca === 'aliado' && !reservasAliadoId) {
    return { ok: false, error: 'Las marcas de tipo aliado requieren reservas_aliado_id vinculado en app_reservas.' };
  }
  if (dominioPublico && !/^https?:\/\//i.test(dominioPublico)) {
    return { ok: false, error: 'dominio_publico debe iniciar con http:// o https://.' };
  }

  return {
    ok: true,
    data: {
      nombre,
      slug,
      descripcion: cleanStr(raw.descripcion) || null,
      dominio_publico: dominioPublico || null,
      tipo_marca: tipoMarca,
      reservas_aliado_id: reservasAliadoId || null,
      estado_curaduria: estadoCuraduria,
      nivel_confianza: nivelConfianza,
      activa: raw.activa !== false && estadoCuraduria !== 'suspendido',
      tema_json: raw.tema_json && typeof raw.tema_json === 'object' ? raw.tema_json : null,
    },
  };
}

export function validateProducerProfileInput(raw = {}) {
  const nombre = cleanStr(raw.nombre_publico);
  const slug = cleanStr(raw.slug) || slugifySafe(nombre);
  const tipo = cleanStr(raw.tipo_productor || 'experto');
  const estado = cleanStr(raw.estado || 'activo');
  const sitioUrl = cleanStr(raw.sitio_url);

  if (nombre.length < 2) {
    return { ok: false, error: 'nombre_publico debe tener al menos 2 caracteres.' };
  }
  if (!/^[a-z0-9][a-z0-9_-]{1,79}$/.test(slug)) {
    return { ok: false, error: 'Slug de productor inválido.' };
  }
  if (!PRODUCER_TYPES.includes(tipo)) {
    return { ok: false, error: `tipo_productor inválido: ${tipo}` };
  }
  if (!PRODUCER_STATES.includes(estado)) {
    return { ok: false, error: `estado de productor inválido: ${estado}` };
  }
  if (sitioUrl && !sitioUrl.startsWith('https://') && !sitioUrl.startsWith('http://') && !sitioUrl.startsWith('/')) {
    return { ok: false, error: 'sitio_url debe iniciar por https://, http:// o /.' };
  }

  return {
    ok: true,
    data: {
      nombre_publico: nombre,
      slug,
      tipo_productor: tipo,
      bio_corta: cleanStr(raw.bio_corta).slice(0, 600) || null,
      especialidad: cleanStr(raw.especialidad).slice(0, 140) || null,
      territorio: cleanStr(raw.territorio).slice(0, 120) || null,
      sitio_url: sitioUrl || null,
      redes_json: raw.redes_json && typeof raw.redes_json === 'object' ? raw.redes_json : null,
      estado,
      subject_key: cleanStr(raw.subject_key) || null,
      reservas_aliado_id: cleanStr(raw.reservas_aliado_id) || null,
    },
  };
}

/**
 * Resuelve el rol operativo y alcance de marca al ingresar vía SSO de aliado desde app_reservas.
 */
export function resolveAllyGovernanceAccess({ marcas = [], aliadoId = '' } = {}) {
  const cleanAliadoId = cleanStr(aliadoId);
  if (!cleanAliadoId) {
    return { allowed: false, code: 'missing_aliado_id', error: 'Falta aliadoId en el token SSO.' };
  }

  const matched = (Array.isArray(marcas) ? marcas : [])
    .map(normalizePartnerBrand)
    .filter((m) => m && m.reservas_aliado_id === cleanAliadoId && m.tipo_marca === 'aliado');

  if (matched.length === 0) {
    return {
      allowed: false,
      code: 'ally_brand_not_linked',
      error: 'No hay marca curada en Iwagé Conocimiento vinculada a este aliado.',
    };
  }

  const nonSuspended = matched.filter((m) => m.estado_curaduria !== 'suspendido' && m.activa !== false);
  if (nonSuspended.length === 0) {
    return {
      allowed: false,
      code: 'ally_brand_suspended',
      error: 'La marca de este aliado se encuentra suspendida en curaduría.',
    };
  }

  const allVerifiedAutonomous = nonSuspended.every(
    (m) => m.estado_curaduria === 'activo' && m.nivel_confianza === 'verificado_autonomo',
  );

  return {
    allowed: true,
    username: `aliado:${cleanAliadoId}`,
    role: allVerifiedAutonomous ? 'revisor' : 'operador',
    editorialRoles: allVerifiedAutonomous ? ['director_marca'] : ['autor_productor'],
    marcas: nonSuspended.map((m) => m.slug).filter(Boolean),
    programas: [],
    canReviewEvidencias: false,
    trustLevel: allVerifiedAutonomous ? 'verificado_autonomo' : 'curado',
    matchedBrands: nonSuspended,
  };
}
