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

/** Primer asset con enlace real de descarga; `null` si todavía no hay nada entregable. */
export function activoDescargable(versiones) {
  const lista = Array.isArray(versiones) ? versiones : [];
  return lista.flatMap((version) => version?.activos || []).find((asset) => asset?.downloadUrl) || null;
}

/** Primera lección del programa, para enlazar el aula sin recorrer módulos en cada panel. */
export function primeraLeccion(modulos) {
  const lista = Array.isArray(modulos) ? modulos : [];
  return lista.flatMap((module) => module?.lecciones || [])[0] || null;
}
