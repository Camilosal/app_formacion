import { sanitizePublicAlias } from './kh-comunidad-core.mjs';
import { NOMBRE_PRODUCTO } from './marca-producto.mjs';

export const COMUNIDAD_TABS = ['encuentros', 'clinica', 'directorio'];

export const COMUNIDAD_TAB_META = [
  {
    key: 'encuentros',
    label: 'Agenda de Encuentros',
    description: 'Talleres presenciales, clínicas en vivo y días de campo con reserva integrada.',
  },
  {
    key: 'clinica',
    label: 'Clínica de Campo SOS',
    description: 'Dudas prácticas, hallazgos técnicos y convocatorias vinculadas a cada guía o curso.',
  },
  {
    key: 'directorio',
    label: 'Directorio Territorial',
    description: 'Red voluntaria por territorio y oficio para conectar entre productores y aprendices.',
  },
];

export const DIRECTORIO_VERTICALES = [
  { key: 'granja', label: 'Granja y BioCorral' },
  { key: 'meliponas', label: 'Meliponicultura' },
  { key: 'carpinteria_espacios', label: 'Carpintería y Espacios' },
  { key: 'cafe', label: 'Café y Origen' },
  { key: 'tierras', label: 'Tierras y Diagnóstico' },
  { key: 'turismo', label: 'Turismo de Naturaleza' },
];

const VERTICAL_LABEL_MAP = Object.fromEntries(DIRECTORIO_VERTICALES.map((v) => [v.key, v.label]));
const MODALIDAD_LABELS = {
  presencial: 'Presencial',
  virtual: 'Virtual en vivo',
  hibrido: 'Híbrido',
};

export function resolveActiveComunidadTab({ tabParam = '', tipoParam = '', recursoParam = '' } = {}) {
  const cleanTab = String(tabParam || '').trim().toLowerCase();
  if (COMUNIDAD_TABS.includes(cleanTab)) return cleanTab;
  if (String(tipoParam || '').trim() || String(recursoParam || '').trim()) return 'clinica';
  return 'encuentros';
}

export function projectEncuentroCard(
  edicion,
  {
    reservasPublicUrl = 'https://reservas.iwage.co',
    enrolledEditionIds = [],
    prioritySeatUnlocked = false,
    now = new Date(),
  } = {},
) {
  if (!edicion || typeof edicion !== 'object') return null;
  if (!['abierta', 'en_curso'].includes(String(edicion.estado || ''))) return null;

  const nowMs = new Date(now).getTime();
  if (edicion.fecha_inicio) {
    const startMs = new Date(edicion.fecha_inicio).getTime();
    if (Number.isFinite(startMs) && startMs < nowMs - 24 * 3600 * 1000) {
      return null;
    }
  }

  const baseReservas = String(reservasPublicUrl || 'https://reservas.iwage.co').replace(/\/+$/, '');
  const recursoSlug = String(edicion.recurso?.slug || edicion.programa?.slug || '').trim() || null;
  const modalidad = String(edicion.modalidad || 'presencial').trim();
  const isPresencialOHibrido = modalidad === 'presencial' || modalidad === 'hibrido';
  const reservasSlug = String(edicion.reservas_recurso_slug || '').trim();
  const yaInscrito = Array.isArray(enrolledEditionIds) && enrolledEditionIds.includes(edicion.documentId);

  const cupoMaximo = Number(edicion.cupo_maximo || 0);
  // null significa "no se midió": cuando la consulta no pobló matrículas no hay base para decir
  // cuántos cupos quedan, así que se omite la cifra en vez de anunciar el aforo como si estuviera libre.
  const ocupados = Array.isArray(edicion.matriculas)
    ? edicion.matriculas.filter((m) => m?.estado !== 'cancelada' && m?.estado !== 'reembolsada').length
    : null;
  const cuposDisponibles = cupoMaximo > 0 && ocupados !== null ? Math.max(0, cupoMaximo - ocupados) : null;

  let actionUrl = recursoSlug ? `/p/${encodeURIComponent(recursoSlug)}` : '/explorar';
  let actionLabel = 'Ver ficha e inscribirme →';
  let externalBooking = false;

  if (yaInscrito) {
    actionUrl = '/mi-aprendizaje/agenda';
    actionLabel = 'Ir a mi pase y agenda →';
  } else if (isPresencialOHibrido && reservasSlug) {
    actionUrl = `${baseReservas}/reservar/${encodeURIComponent(reservasSlug)}`;
    actionLabel = 'Reservar cupo en Reservas ↗';
    externalBooking = true;
  }

  return {
    documentId: edicion.documentId,
    codigo: edicion.codigo || '',
    titulo: edicion.titulo || edicion.recurso?.titulo || edicion.programa?.titulo || 'Encuentro práctico',
    tipoEvento: edicion.tipo_evento || 'evento',
    modalidad,
    modalidadLabel: MODALIDAD_LABELS[modalidad] || modalidad,
    fechaInicio: edicion.fecha_inicio || null,
    horarioTexto: edicion.horario_texto || '',
    ubicacion: edicion.ubicacion_o_url || '',
    instructorNombre: edicion.instructor_nombre || '',
    marcaNombre: edicion.programa?.marca?.nombre || edicion.recurso?.marca?.nombre || NOMBRE_PRODUCTO,
    recursoSlug,
    cupoMaximo: cupoMaximo > 0 ? cupoMaximo : null,
    cuposDisponibles,
    yaInscrito,
    prioritySeatUnlocked: Boolean(prioritySeatUnlocked && isPresencialOHibrido),
    actionUrl,
    actionLabel,
    externalBooking,
  };
}

export function normalizeDirectoryOptInInput(input = {}, fallbackAlias = 'Participante Hub') {
  const src = input && typeof input === 'object' ? input : {};
  const optIn = Boolean(src.optIn);
  const nowIso = new Date().toISOString();

  if (!optIn) {
    return {
      ok: true,
      profile: {
        optIn: false,
        aliasPublico: sanitizePublicAlias(src.aliasPublico || fallbackAlias),
        region: String(src.region || '').trim().slice(0, 80),
        verticales: [],
        intereses: '',
        consentimientoAt: null,
        revocadoAt: nowIso,
        actualizadoAt: nowIso,
      },
    };
  }

  const region = String(src.region || '').trim().slice(0, 80);
  if (region.length < 2) {
    return { ok: false, error: 'Indica tu municipio, departamento o territorio (mínimo 2 caracteres).' };
  }

  const rawVerticales = Array.isArray(src.verticales) ? src.verticales : [];
  const validKeys = DIRECTORIO_VERTICALES.map((v) => v.key);
  const verticales = Array.from(
    new Set(rawVerticales.map((v) => String(v || '').trim()).filter((v) => validKeys.includes(v))),
  );
  if (verticales.length === 0) {
    return { ok: false, error: 'Selecciona al menos una línea de práctica para el directorio.' };
  }

  const intereses = String(src.intereses || '').trim().replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[privado]').slice(0, 220);

  return {
    ok: true,
    profile: {
      optIn: true,
      aliasPublico: sanitizePublicAlias(src.aliasPublico || fallbackAlias),
      region,
      verticales,
      intereses,
      consentimientoAt: nowIso,
      revocadoAt: null,
      actualizadoAt: nowIso,
    },
  };
}

export function projectDirectoryCard(estudiante) {
  const dir = estudiante?.metadata?.directorio_territorial;
  if (!dir || typeof dir !== 'object') return null;
  if (dir.optIn !== true || dir.revocadoAt || !dir.consentimientoAt) return null;

  const verticales = (Array.isArray(dir.verticales) ? dir.verticales : [])
    .map((k) => ({ key: String(k), label: VERTICAL_LABEL_MAP[k] || String(k) }))
    .filter((v) => v.key);

  if (!dir.region || verticales.length === 0) return null;

  return {
    aliasPublico: sanitizePublicAlias(dir.aliasPublico || estudiante?.nombre || 'Participante Hub'),
    region: String(dir.region).trim(),
    verticales,
    intereses: String(dir.intereses || '').trim(),
    actualizadoAt: dir.actualizadoAt || dir.consentimientoAt,
  };
}
