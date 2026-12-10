/**
 * Derivaciones de la ficha pública (/p/[slug]).
 *
 * Varias piezas leen el mismo recurso y necesitan la misma conclusión: qué tipo de experiencia es,
 * qué oferta manda, cuánto cuesta y si quien mira ya tiene acceso. Se resuelven aquí una sola vez
 * para que el importe del panel de acceso y el del diálogo de inscripción no puedan contradecirse.
 */

/** Banderas del recurso, con las mismas reglas con las que lo entiende el catálogo. */
export function derivarFicha(recurso) {
  const r = recurso || {};
  const isEvent = r.presentacion === 'evento';
  const offers = Array.isArray(r.ofertas) ? r.ofertas : [];
  const primaryOffer = offers.find((offer) => offer?.codigo === r.ofertaPrincipalCodigo) || offers[0] || null;
  return {
    isDownloadable: r.presentacion === 'descargable',
    isEvent,
    isAcademic: r.presentacion === 'academico',
    isAcompanamiento: r.presentacion === 'acompanamiento',
    // Un evento se presencia aunque la ficha no declare modalidad: sin fecha no hay experiencia.
    isPresencial: r.modalidadEntrega === 'presencial' || r.modalidadEntrega === 'hibrido' || isEvent,
    offers,
    primaryOffer,
    isFreeOffer: Boolean(primaryOffer?.esGratuita || r.condicionAcceso === 'gratuito'),
    ediciones: Array.isArray(r.edicionesAbiertas) ? r.edicionesAbiertas : [],
  };
}

/** Único texto de importe: precio publicado, gratuidad o lo que diga la disponibilidad comercial. */
export function precioFicha(recurso) {
  const r = recurso || {};
  if (r.precioCop != null) return `$${Number(r.precioCop).toLocaleString('es-CO')} ${r.moneda || 'COP'}`;
  return derivarFicha(r).isFreeOffer ? 'Acceso gratuito' : r.disponibilidadLabel || '';
}

/** Acceso vigente por concesión de biblioteca o por matrícula activa/completada. */
export function tieneAcceso(activeGrantEntry, matricula) {
  return Boolean(activeGrantEntry?.accesoVigente || matricula);
}

/** Versiones que la biblioteca del visitante puede abrir. */
export function versionesAccesibles(activeGrantEntry) {
  const versiones = activeGrantEntry?.versionesAccesibles;
  return Array.isArray(versiones) ? versiones : [];
}

/**
 * Primer asset con enlace real de entrega; `null` si todavía no hay nada entregable.
 *
 * La entrega puede ser un archivo servido por el portal (`downloadUrl`) o un enlace vivo externo
 * (`urlExterna`, activos `storage_driver='external_url'` con visibilidad distinta de `solo_grant`).
 * Se prefiere el archivo propio cuando ambos existen.
 */
export function activoDescargable(versiones) {
  const lista = Array.isArray(versiones) ? versiones : [];
  const activos = lista.flatMap((version) => version?.activos || []);
  return activos.find((asset) => asset?.downloadUrl) || activos.find((asset) => asset?.urlExterna) || null;
}

/** Destino de entrega de un asset: el archivo propio manda; si no, el enlace externo. */
export function enlaceActivo(asset) {
  if (asset?.downloadUrl) return { href: asset.downloadUrl, esExterno: false };
  if (asset?.urlExterna) return { href: asset.urlExterna, esExterno: true };
  return { href: null, esExterno: false };
}

/** Primera lección del programa, para enlazar el aula sin recorrer módulos en cada panel. */
export function primeraLeccion(modulos) {
  const lista = Array.isArray(modulos) ? modulos : [];
  return lista.flatMap((module) => module?.lecciones || [])[0] || null;
}

/**
 * Deriva opciones explícitas de adquisición separando acceso base de acompañamientos adicionales.
 * Nunca expone ofertas no elegibles como adquiribles ni permite recompra implícita de contenido ya poseído.
 */
export function derivarOpcionesAdquisicion(recurso, { hasAccess = false, derechosDisponibles = null } = {}) {
  const r = recurso || {};
  const ofertas = Array.isArray(r.ofertas) ? r.ofertas : [];
  const elegibles = ofertas.filter((o) => o && o.adquirible === true);

  const opcionesBase = elegibles.filter((o) => o.modoComercial !== 'adicional');
  const opcionesAcompanamientoAdicional = elegibles.filter((o) => o.modoComercial === 'adicional');

  return {
    opcionesBase,
    opcionesAcompanamientoAdicional,
    bloquearRecompraContenido: Boolean(hasAccess),
    mostrarComplementosAcompanamiento: opcionesAcompanamientoAdicional.length > 0,
    sesionesAgotadas: derechosDisponibles !== null && Number(derechosDisponibles) <= 0,
  };
}

const UI_STATUS_MAP = {
  kh11_acompanamiento_sale_disabled: {
    titulo: 'Adquisición en preparación',
    mensaje: 'Este acompañamiento aún no está habilitado para adquisición directa.',
    tono: 'warning',
    role: 'status',
  },
  kh11_checkout_disabled: {
    titulo: 'Compra no habilitada',
    mensaje: 'El nuevo flujo de compra aún no está habilitado.',
    tono: 'warning',
    role: 'status',
  },
  kh11_booking_disabled: {
    titulo: 'Agenda no habilitada',
    mensaje: 'La agenda de acompañamientos aún no está habilitada.',
    tono: 'warning',
    role: 'status',
  },
  provider_slot_conflict: {
    titulo: 'Franja ocupada',
    mensaje: 'La franja elegida ya fue tomada. Selecciona otro horario disponible.',
    tono: 'warning',
    role: 'alert',
  },
  insufficient_balance: {
    titulo: 'Sesiones agotadas',
    mensaje: 'No tienes unidades disponibles en este derecho para agendar una nueva sesión.',
    tono: 'warning',
    role: 'alert',
  },
  pending_reconciliation: {
    titulo: 'Confirmación en revisión',
    mensaje: 'Tu solicitud está en verificación. No intentes pagarla de nuevo hasta confirmar su estado.',
    tono: 'warning',
    role: 'status',
  },
  review_required: {
    titulo: 'En revisión operativa',
    mensaje: 'El registro requiere validación del equipo antes de activarse.',
    tono: 'warning',
    role: 'status',
  },
  payment_pending: {
    titulo: 'Pago pendiente',
    mensaje: 'Estamos esperando confirmación de la pasarela de pago.',
    tono: 'neutral',
    role: 'status',
  },
  activated: {
    titulo: 'Acceso activado',
    mensaje: 'Tu derecho quedó activo en Mi Biblioteca.',
    tono: 'success',
    role: 'status',
  },
  resource_not_ready: {
    titulo: 'No disponible todavía',
    mensaje: 'Este recurso aún no cumple las condiciones de disponibilidad.',
    tono: 'warning',
    role: 'status',
  },
  presale_disabled_v1: {
    titulo: 'Preventa no habilitada',
    mensaje: 'La preventa no está disponible en esta versión.',
    tono: 'warning',
    role: 'status',
  },
};

export function estadoAdquisicionUi(code) {
  const key = String(code || '').trim();
  return (
    UI_STATUS_MAP[key] || {
      titulo: 'No se pudo completar la solicitud',
      mensaje: 'Ocurrió un inconveniente al procesar tu solicitud. Intenta de nuevo en unos momentos.',
      tono: 'danger',
      role: 'alert',
    }
  );
}
