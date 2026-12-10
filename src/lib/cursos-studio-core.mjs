import { CATEGORIAS_MARKETPLACE, CATEGORIA_BY_SLUG, resolveProgramaCategoria, resolveProgramaCover } from './categorias-marketplace.mjs';

export { CATEGORIAS_MARKETPLACE, resolveProgramaCategoria, resolveProgramaCover };

export const VALID_CATEGORIAS = CATEGORIAS_MARKETPLACE.map((c) => c.slug);

export const VALID_MODALIDADES = [
  'microleccion_ruta',
  'curso_asincrono',
  'taller_presencial',
  'cohorte_hibrida',
  'guia_kit',
];

export const VALID_NIVELES = ['basico', 'intermedio', 'avanzado', 'todos'];

export const VALID_NIVELES_ACCESO = [
  'L0_esencial',
  'L1_capsula',
  'L2_intro_gratis',
  'L3_microleccion',
  'L4_ruta',
  'L5_cohorte',
];

export const NIVELES_LABELS = {
  basico: 'Básico',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
  todos: 'Todos los niveles',
};

export const NIVELES_ACCESO_LABELS = {
  L0_esencial: 'L0 · Esencial gratuito',
  L1_capsula: 'L1 · Cápsula rápida',
  L2_intro_gratis: 'L2 · Intro gratuita',
  L3_microleccion: 'L3 · Microlección',
  L4_ruta: 'L4 · Ruta guiada',
  L5_cohorte: 'L5 · Cohorte / Taller',
};

export const VALID_EDICION_ESTADOS = ['abierta', 'llena', 'en_curso', 'finalizada', 'cancelada'];

export const EDICION_ESTADO_LABELS = {
  abierta: 'Abierta a inscripciones',
  llena: 'Cupo lleno',
  en_curso: 'En curso',
  finalizada: 'Finalizada',
  cancelada: 'Cancelada',
};

export function slugifyCurso(text) {
  const normalized = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ñ/gi, 'n')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized.slice(0, 110);
}

export function normalizeReglasCertificado(input) {
  let obj = input;
  if (typeof obj === 'string') {
    try {
      obj = JSON.parse(obj);
    } catch {
      obj = {};
    }
  }
  const source = obj && typeof obj === 'object' ? obj : {};
  const rawPct = source.minProgresoPct ?? 100;
  const numericPct = Number(rawPct);
  const clampedPct = Number.isFinite(numericPct)
    ? Math.max(0, Math.min(100, Math.round(numericPct)))
    : 100;

  const out = {
    minProgresoPct: clampedPct,
    requiereAsistencia: Boolean(source.requiereAsistencia),
    requierePracticaAprobada: Boolean(source.requierePracticaAprobada),
  };

  const catSlug = typeof source.categoriaSlug === 'string' ? source.categoriaSlug.trim() : '';
  if (catSlug && CATEGORIA_BY_SLUG[catSlug]) {
    out.categoriaSlug = catSlug;
  }

  if (source.requiereRubrica4N !== undefined) {
    out.requiereRubrica4N = Boolean(source.requiereRubrica4N);
  }
  if (source.minRubricaEjecucion !== undefined && Number.isFinite(Number(source.minRubricaEjecucion))) {
    out.minRubricaEjecucion = Math.max(1, Math.min(4, Math.round(Number(source.minRubricaEjecucion))));
  }
  if (source.minRubricaDimensiones !== undefined && Number.isFinite(Number(source.minRubricaDimensiones))) {
    out.minRubricaDimensiones = Math.max(1, Math.min(4, Math.round(Number(source.minRubricaDimensiones))));
  }
  if (source.requiereReflexionMetacognitiva !== undefined) {
    out.requiereReflexionMetacognitiva = Boolean(source.requiereReflexionMetacognitiva);
  }
  if (typeof source.conciliacionD06Modo === 'string' && source.conciliacionD06Modo.trim()) {
    out.conciliacionD06Modo = source.conciliacionD06Modo.trim();
  }
  if (Array.isArray(source.competenciasObjetivo) && source.competenciasObjetivo.length > 0) {
    out.competenciasObjetivo = source.competenciasObjetivo
      .map((item) => {
        if (typeof item === 'string') return item.trim();
        if (item && typeof item === 'object' && item.nombre) {
          return {
            ...(item.codigo ? { codigo: String(item.codigo).trim() } : {}),
            nombre: String(item.nombre).trim(),
            ...(item.nivelEsperado ? { nivelEsperado: String(item.nivelEsperado).trim() } : {}),
          };
        }
        return null;
      })
      .filter(Boolean);
  }

  return out;
}

function parseBool(val, fallback = false) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const clean = val.trim().toLowerCase();
    if (clean === 'true' || clean === '1' || clean === 'on' || clean === 'si' || clean === 'sí') return true;
    if (clean === 'false' || clean === '0' || clean === 'off' || clean === 'no' || clean === '') return false;
  }
  return fallback;
}

function cleanOptionalString(val) {
  if (val === undefined || val === null) return null;
  const str = String(val).trim();
  return str.length > 0 ? str : null;
}

export function validateAndBuildProgramaPayload(raw = {}) {
  const titulo = String(raw.titulo || '').trim();
  if (titulo.length < 3) {
    return { ok: false, error: 'El título del curso es obligatorio (mínimo 3 caracteres).' };
  }

  const slug = slugifyCurso(raw.slug ? String(raw.slug) : titulo);
  if (slug.length < 3) {
    return { ok: false, error: 'El slug del curso debe tener al menos 3 caracteres alfanuméricos.' };
  }

  const modalidad = String(raw.modalidad || '').trim();
  if (!VALID_MODALIDADES.includes(modalidad)) {
    return { ok: false, error: 'Selecciona una modalidad válida para el curso.' };
  }

  const nivelRaw = String(raw.nivel || 'todos').trim();
  const nivel = VALID_NIVELES.includes(nivelRaw) ? nivelRaw : 'todos';

  const nivelAccesoRaw = String(raw.nivel_acceso || 'L2_intro_gratis').trim();
  const nivel_acceso = VALID_NIVELES_ACCESO.includes(nivelAccesoRaw) ? nivelAccesoRaw : 'L2_intro_gratis';

  const requiere_pago = parseBool(raw.requiere_pago, false);
  let precio_cop = null;
  if (requiere_pago) {
    const parsedPrice = Number(raw.precio_cop ?? 0);
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      return { ok: false, error: 'Cuando el curso requiere pago debes indicar un precio COP mayor a 0.' };
    }
    precio_cop = Math.round(parsedPrice);
  } else if (raw.precio_cop !== undefined && raw.precio_cop !== null && String(raw.precio_cop).trim() !== '') {
    const parsedPrice = Number(raw.precio_cop);
    precio_cop = Number.isFinite(parsedPrice) && parsedPrice >= 0 ? Math.round(parsedPrice) : null;
  }

  const urlVitrina = cleanOptionalString(raw.url_vitrina_origen);
  if (urlVitrina && !urlVitrina.startsWith('https://') && !urlVitrina.startsWith('http://') && !urlVitrina.startsWith('/')) {
    return { ok: false, error: 'La URL de vitrina origen debe iniciar por https://, http:// o /.' };
  }

  const certificable = parseBool(raw.certificable, false);
  let horas_certificadas = null;
  if (raw.horas_certificadas !== undefined && raw.horas_certificadas !== null && String(raw.horas_certificadas).trim() !== '') {
    const parsedHours = Number(raw.horas_certificadas);
    if (!Number.isFinite(parsedHours) || parsedHours < 0) {
      return { ok: false, error: 'Las horas certificadas deben ser un número entero igual o mayor a 0.' };
    }
    horas_certificadas = Math.round(parsedHours);
  }

  let minutos_practica_campo;
  if (
    raw.minutos_practica_campo !== undefined &&
    raw.minutos_practica_campo !== null &&
    String(raw.minutos_practica_campo).trim() !== ''
  ) {
    const parsedPractice = Number(raw.minutos_practica_campo);
    if (!Number.isFinite(parsedPractice) || parsedPractice < 0) {
      return { ok: false, error: 'Los minutos de práctica en campo deben ser un entero igual o mayor a 0.' };
    }
    minutos_practica_campo = Math.round(parsedPractice);
  }

  const reglas_certificado_json = normalizeReglasCertificado({
    minProgresoPct: raw.minProgresoPct ?? raw.reglas_certificado_json?.minProgresoPct ?? 100,
    requiereAsistencia: raw.requiereAsistencia ?? raw.reglas_certificado_json?.requiereAsistencia ?? false,
    requierePracticaAprobada:
      raw.requierePracticaAprobada ?? raw.reglas_certificado_json?.requierePracticaAprobada ?? false,
    categoriaSlug: raw.categoriaSlug ?? raw.reglas_certificado_json?.categoriaSlug ?? undefined,
    requiereRubrica4N:
      raw.requiereRubrica4N !== undefined
        ? parseBool(raw.requiereRubrica4N, false)
        : raw.reglas_certificado_json?.requiereRubrica4N,
    requiereReflexionMetacognitiva:
      raw.requiereReflexionMetacognitiva !== undefined
        ? parseBool(raw.requiereReflexionMetacognitiva, false)
        : raw.reglas_certificado_json?.requiereReflexionMetacognitiva,
    minRubricaEjecucion: raw.minRubricaEjecucion ?? raw.reglas_certificado_json?.minRubricaEjecucion,
    minRubricaDimensiones: raw.minRubricaDimensiones ?? raw.reglas_certificado_json?.minRubricaDimensiones,
    conciliacionD06Modo: raw.conciliacionD06Modo ?? raw.reglas_certificado_json?.conciliacionD06Modo,
    competenciasObjetivo: raw.competenciasObjetivo ?? raw.reglas_certificado_json?.competenciasObjetivo,
  });

  const data = {
    titulo,
    slug,
    subtitulo: cleanOptionalString(raw.subtitulo),
    descripcion_corta: cleanOptionalString(raw.descripcion_corta),
    descripcion: cleanOptionalString(raw.descripcion),
    modalidad,
    nivel,
    nivel_acceso,
    requiere_pago,
    precio_cop,
    moneda: 'COP',
    reservas_recurso_slug: cleanOptionalString(raw.reservas_recurso_slug),
    url_vitrina_origen: urlVitrina,
    certificable,
    horas_certificadas,
    ...(minutos_practica_campo !== undefined ? { minutos_practica_campo } : {}),
    // `programa` no tiene atributos `requisitos_previos` ni `competencias_tags_json`:
    // enviarlos hace que Strapi rechace el alta con "Invalid key". Los requisitos
    // previos viven en el recurso (`procedencia_json.requisitos_limitaciones`) y las
    // competencias en `recurso.competencias_tags_json`, que ya son la fuente de verdad.
    reglas_certificado_json,
  };

  if (raw.marcaDocumentId !== undefined) {
    const marcaDoc = cleanOptionalString(raw.marcaDocumentId);
    data.marca = marcaDoc || null;
  }

  if (raw.portadaId !== undefined && raw.portadaId !== null && Number(raw.portadaId) > 0) {
    data.portada = Number(raw.portadaId);
  }

  const publishStatus = String(raw.estadoPublicacion || 'published').trim() === 'draft' ? 'draft' : 'published';

  return { ok: true, data, publishStatus };
}

export function validateAndBuildModuloPayload(raw = {}, isUpdate = false) {
  const titulo = String(raw.titulo || '').trim();
  if (titulo.length < 2) {
    return { ok: false, error: 'El título del módulo es obligatorio (mínimo 2 caracteres).' };
  }

  const ordenNum = Number(raw.orden ?? 1);
  const orden = Number.isFinite(ordenNum) && ordenNum >= 1 ? Math.round(ordenNum) : 1;

  const data = {
    titulo,
    descripcion: cleanOptionalString(raw.descripcion),
    orden,
  };

  if (!isUpdate) {
    const programaDocumentId = cleanOptionalString(raw.programaDocumentId);
    if (!programaDocumentId) {
      return { ok: false, error: 'programaDocumentId es obligatorio para crear un módulo.' };
    }
    data.programa = programaDocumentId;
  }

  return { ok: true, data };
}

export function validateAndBuildLeccionPayload(raw = {}, isUpdate = false) {
  const titulo = String(raw.titulo || '').trim();
  if (titulo.length < 2) {
    return { ok: false, error: 'El título de la lección es obligatorio (mínimo 2 caracteres).' };
  }

  const slug = slugifyCurso(raw.slug ? String(raw.slug) : titulo);
  if (slug.length < 2) {
    return { ok: false, error: 'El slug de la lección debe tener al menos 2 caracteres alfanuméricos.' };
  }

  const ordenNum = Number(raw.orden ?? 1);
  const orden = Number.isFinite(ordenNum) && ordenNum >= 1 ? Math.round(ordenNum) : 1;

  let duracion_minutos = null;
  if (raw.duracion_minutos !== undefined && raw.duracion_minutos !== null && String(raw.duracion_minutos).trim() !== '') {
    const d = Number(raw.duracion_minutos);
    if (!Number.isFinite(d) || d < 1) {
      return { ok: false, error: 'La duración en minutos debe ser al menos 1 (o dejarse vacía).' };
    }
    duracion_minutos = Math.round(d);
  }

  const nivelAccesoRaw = String(raw.nivel_acceso || 'L2_intro_gratis').trim();
  const nivel_acceso = VALID_NIVELES_ACCESO.includes(nivelAccesoRaw) ? nivelAccesoRaw : 'L2_intro_gratis';

  const data = {
    titulo,
    slug,
    orden,
    duracion_minutos,
    nivel_acceso,
    es_preview_gratis: parseBool(raw.es_preview_gratis, false),
  };

  const moduloDoc = cleanOptionalString(raw.moduloDocumentId);
  if (!isUpdate && !moduloDoc) {
    return { ok: false, error: 'moduloDocumentId es obligatorio para crear una lección.' };
  }
  if (moduloDoc) {
    data.modulo = moduloDoc;
  }

  return { ok: true, data };
}

export function computeReorderSwap(items = [], targetDocumentId, direction) {
  const sorted = [...items]
    .filter((it) => it && it.documentId)
    .sort((a, b) => Number(a.orden ?? 0) - Number(b.orden ?? 0));

  const idx = sorted.findIndex((it) => it.documentId === targetDocumentId);
  if (idx < 0) return [];

  const swapIdx = direction === 'up' ? idx - 1 : direction === 'down' ? idx + 1 : -1;
  if (swapIdx < 0 || swapIdx >= sorted.length) return [];

  const reordered = [...sorted];
  const [moved] = reordered.splice(idx, 1);
  reordered.splice(swapIdx, 0, moved);

  const updates = [];
  reordered.forEach((it, index) => {
    const nextOrden = index + 1;
    if (Number(it.orden) !== nextOrden) {
      updates.push({ documentId: it.documentId, orden: nextOrden });
    }
  });

  return updates;
}

export function normalizeCodigoEdicion(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ñ/gi, 'n')
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
}

export function normalizeDatetimeLocalToIso(raw) {
  const s = String(raw || '').trim();
  if (!s) return { ok: true, value: null };
  const date = new Date(s);
  if (Number.isNaN(date.getTime())) {
    return { ok: false, value: null };
  }
  return { ok: true, value: date.toISOString() };
}

export function validateAndBuildEdicionPayload(raw = {}, isUpdate = false) {
  const codigo = normalizeCodigoEdicion(raw.codigo);
  if (codigo.length < 3) {
    return { ok: false, error: 'El código de la edición es obligatorio (mínimo 3 caracteres alfanuméricos).' };
  }

  const estadoRaw = String(raw.estado || 'abierta').trim();
  if (!VALID_EDICION_ESTADOS.includes(estadoRaw)) {
    return { ok: false, error: 'Selecciona un estado válido para la edición.' };
  }

  let cupo_maximo = null;
  if (raw.cupo_maximo !== undefined && raw.cupo_maximo !== null && String(raw.cupo_maximo).trim() !== '') {
    const cupo = Number(raw.cupo_maximo);
    if (!Number.isFinite(cupo) || cupo < 1) {
      return { ok: false, error: 'El cupo máximo debe ser un entero mayor o igual a 1.' };
    }
    cupo_maximo = Math.round(cupo);
  }

  const inicioParsed = normalizeDatetimeLocalToIso(raw.fecha_inicio);
  if (!inicioParsed.ok) {
    return { ok: false, error: 'La fecha de inicio no tiene un formato válido.' };
  }
  const finParsed = normalizeDatetimeLocalToIso(raw.fecha_fin);
  if (!finParsed.ok) {
    return { ok: false, error: 'La fecha de fin no tiene un formato válido.' };
  }
  if (inicioParsed.value && finParsed.value && new Date(finParsed.value).getTime() < new Date(inicioParsed.value).getTime()) {
    return { ok: false, error: 'La fecha de fin no puede ser anterior a la fecha de inicio.' };
  }

  const rawRecursoSlug = cleanOptionalString(raw.reservas_recurso_slug);
  const reservas_recurso_slug = rawRecursoSlug ? slugifyCurso(rawRecursoSlug) : null;

  const data = {
    codigo,
    titulo: cleanOptionalString(raw.titulo),
    fecha_inicio: inicioParsed.value,
    fecha_fin: finParsed.value,
    horario_texto: cleanOptionalString(raw.horario_texto),
    ubicacion_o_url: cleanOptionalString(raw.ubicacion_o_url),
    cupo_maximo,
    instructor_nombre: cleanOptionalString(raw.instructor_nombre),
    reservas_aliado_id: cleanOptionalString(raw.reservas_aliado_id),
    reservas_recurso_slug,
    estado: estadoRaw,
  };

  if (!isUpdate) {
    const programaDocumentId = cleanOptionalString(raw.programaDocumentId);
    if (!programaDocumentId) {
      return { ok: false, error: 'programaDocumentId es obligatorio para crear una edición.' };
    }
    data.programa = programaDocumentId;
  }

  return { ok: true, data };
}

/**
 * Resuelve el `codigo` de la oferta que acompaña al expediente del recurso.
 *
 * `codigo` es único en Strapi y puede seguir ocupado por la oferta del expediente
 * que se borró fuera de la aplicación (migración o API directa). Reconectar esa
 * oferta huérfana deja el expediente con su oferta y evita el 400 de unicidad que
 * truncaba `ensure_expediente` a medias; si el codigo lo tiene una oferta viva, se
 * toma el siguiente sufijo libre.
 *
 * @param {string} slug slug del programa/recurso
 * @param {Array<{documentId?: string, codigo?: string, recurso?: {documentId?: string}|null}>} ofertas
 * @returns {{codigo: string, reusarDocumentId: string|null}}
 */
export function resolverCodigoOfertaExpediente(slug, ofertas = []) {
  const base = `OF-${String(slug || '').trim()}`.slice(0, 60);
  const usadas = new Map(ofertas.map((o) => [String(o?.codigo || ''), o]));
  const limite = Math.max(ofertas.length + 1, 2);

  for (let n = 1; n <= limite; n += 1) {
    const codigo = `${base}-${n}`.slice(0, 60);
    const dueña = usadas.get(codigo);
    if (!dueña) return { codigo, reusarDocumentId: null };
    if (!dueña.recurso?.documentId) {
      return { codigo, reusarDocumentId: String(dueña.documentId || '') || null };
    }
  }
  return { codigo: `${base}-${limite}`.slice(0, 60), reusarDocumentId: null };
}
