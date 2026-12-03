import { resolveProgramaCategoria } from './categorias-marketplace.mjs';
import { defaultVersionScopeForResourceType } from './kh-domain-core.mjs';

export const D01_FREE_SLUG = 'mp-5-principios-tecnologia-consciente';
export const D01_PAID_SLUG = 'mp-principios-tecnologia-consciente';

const DOWNLOADABLE_RESOURCE_TYPES = new Set(['guia', 'protocolo', 'formato', 'plano', 'kit_tecnico']);

export function classifyLegacyPrograma(programa) {
  const slug = String(programa?.slug || '').trim();
  const modalidad = String(programa?.modalidad || '').trim();
  const modulosCount = Array.isArray(programa?.modulos) ? programa.modulos.length : Number(programa?.modulosCount || 0);
  const leccionesCount = Array.isArray(programa?.modulos)
    ? programa.modulos.reduce((acc, m) => acc + (Array.isArray(m?.lecciones) ? m.lecciones.length : 0), 0)
    : Number(programa?.leccionesCount || 0);

  let tipo_recurso = 'guia';
  let modalidad_entrega = 'descargable';

  if (modalidad === 'taller_presencial') {
    tipo_recurso = 'taller';
    modalidad_entrega = 'presencial';
  } else if (modalidad === 'curso_asincrono') {
    tipo_recurso = 'curso';
    modalidad_entrega = 'asincrono';
  } else if (modalidad === 'cohorte_hibrida') {
    tipo_recurso = 'evento';
    modalidad_entrega = 'hibrido';
  } else if (modalidad === 'microleccion_ruta') {
    tipo_recurso = modulosCount <= 1 && leccionesCount === 1 ? 'microleccion' : 'programa_ruta';
    modalidad_entrega = 'asincrono';
  } else if (modalidad === 'guia_kit') {
    modalidad_entrega = 'descargable';
    if (slug.includes('protocolo') || slug.includes('expediente-regulatorio')) {
      tipo_recurso = 'protocolo';
    } else if (slug.includes('plano') || slug.includes('pack-planos')) {
      tipo_recurso = 'plano';
    } else if (slug.includes('kit-') || slug.includes('boilerplate')) {
      tipo_recurso = 'kit_tecnico';
    } else if (slug.includes('plantilla') || slug.includes('checklist') || slug.includes('modelo-financiero')) {
      tipo_recurso = 'formato';
    } else {
      tipo_recurso = 'guia';
    }
  }

  const categoria = resolveProgramaCategoria(programa);
  const version_scope = defaultVersionScopeForResourceType(tipo_recurso);
  const precioCop = Number(programa?.precio_cop || 0);
  const requierePago = Boolean(programa?.requiere_pago && precioCop > 0);
  const isD01Paid = slug === D01_PAID_SLUG;
  const isD01Free = slug === D01_FREE_SLUG;

  const editorialNeeds = [];
  editorialNeeds.push('sin_licencia_definida', 'sin_madurez_tecnica_verificada', 'sin_taxonomia_pedagogica_d_ped_02');
  if (DOWNLOADABLE_RESOURCE_TYPES.has(tipo_recurso)) {
    editorialNeeds.push('sin_archivo_privado_en_origen');
  }
  if (isD01Paid) {
    editorialNeeds.push('d01_pago_bloqueado_hasta_entregable_diferenciado');
  }
  if (isD01Free) {
    editorialNeeds.push('d01_edicion_gratuita_introductoria');
  }

  const shouldLinkPrograma = modulosCount > 0 || tipo_recurso === 'curso' || tipo_recurso === 'programa_ruta' || tipo_recurso === 'taller' || tipo_recurso === 'microleccion' || tipo_recurso === 'evento';

  return {
    legacyProgramaDocumentId: String(programa?.documentId || ''),
    slug,
    titulo: String(programa?.titulo || slug),
    subtitulo: programa?.subtitulo || null,
    resumen: programa?.descripcion_corta || null,
    descripcion: programa?.descripcion || null,
    tipo_recurso,
    modalidad_entrega,
    nivel: ['basico', 'intermedio', 'avanzado', 'todos'].includes(programa?.nivel) ? programa.nivel : 'todos',
    categoria_slug: categoria?.slug || null,
    licencia_tipo: null,
    madurez_tecnica: null,
    estado_editorial: programa?.publishedAt ? 'publicado' : 'borrador',
    estado_produccion: DOWNLOADABLE_RESOURCE_TYPES.has(tipo_recurso) ? 'identificado' : null,
    momentos_necesidad: null,
    contextos_uso: null,
    objetivos_aplicacion_json: null,
    competencias_tags_json: null,
    modalidad_ayuda_inmediata: null,
    shouldLinkPrograma,
    marcaSlug: programa?.marca?.slug || null,
    marcaDocumentId: programa?.marca?.documentId || null,
    oferta: {
      codigo: `OF-${slug}-1`,
      titulo: isD01Paid
        ? `${programa?.titulo || slug} · Edición comercial diferenciada (D-01)`
        : `${programa?.titulo || slug}`,
      es_gratuita: !requierePago,
      precio_cop: requierePago ? precioCop : 0,
      moneda: programa?.moneda || 'COP',
      // Regla 4.6: no activar disponibilidad comercial automáticamente al migrar metadatos
      disponibilidad_comercial: 'pausada',
      version_scope,
      entitlement_requerido: programa?.entitlement_requerido || null,
      reservas_recurso_slug: programa?.reservas_recurso_slug || null,
      condiciones_comerciales_json: {
        legacy_requiere_pago: Boolean(programa?.requiere_pago),
        legacy_nivel_acceso: programa?.nivel_acceso || null,
        d01_role: isD01Paid ? 'paid_extended_edition_blocked' : isD01Free ? 'free_intro_edition' : null,
      },
    },
    procedencia_json: {
      marca_slug: programa?.marca?.slug || null,
      fuente_externa_tipo: programa?.fuente_externa_tipo || null,
      fuente_externa_id: programa?.fuente_externa_id || null,
      url_vitrina_origen: programa?.url_vitrina_origen || null,
    },
    editorialNeeds,
  };
}

export function buildBackfillPlan({ programas = [], ediciones = [], now = new Date() }) {
  const nowMs = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const recursos = [];
  const relaciones = [];
  const editionDiagnostics = [];
  const editorialNeeds = [];

  for (const programa of programas) {
    const classified = classifyLegacyPrograma(programa);
    recursos.push(classified);
    editorialNeeds.push({
      slug: classified.slug,
      needs: classified.editorialNeeds,
    });
  }

  const hasFree = recursos.some((r) => r.slug === D01_FREE_SLUG);
  const hasPaid = recursos.some((r) => r.slug === D01_PAID_SLUG);
  if (hasFree && hasPaid) {
    relaciones.push({
      origenSlug: D01_PAID_SLUG,
      destinoSlug: D01_FREE_SLUG,
      tipo_relacion: 'derived_from',
      orden: 1,
      notas: 'Decisión D-01: edición comercial diferenciada derivada de la guía gratuita introductoria.',
    });
  }

  for (const ed of ediciones) {
    const finMs = ed?.fecha_fin ? new Date(ed.fecha_fin).getTime() : null;
    const isExpiredOpen = Boolean(ed?.estado === 'abierta' && finMs && Number.isFinite(finMs) && finMs < nowMs);
    const missingReservasSlug = !ed?.reservas_recurso_slug;
    const issues = [];
    if (isExpiredOpen) issues.push('edicion_vencida_aun_abierta');
    if (missingReservasSlug) issues.push('reservas_recurso_slug_nulo');

    editionDiagnostics.push({
      documentId: ed?.documentId || null,
      codigo: ed?.codigo || null,
      programaSlug: ed?.programa?.slug || null,
      estadoActual: ed?.estado || null,
      recommendedEstado: isExpiredOpen ? 'finalizada' : ed?.estado || null,
      recommendedTipoEvento: ed?.programa?.modalidad === 'taller_presencial' ? 'taller' : 'cohorte',
      issues,
    });
  }

  return {
    sourceCount: programas.length,
    recursos,
    relaciones,
    editionDiagnostics,
    editorialNeeds,
  };
}
