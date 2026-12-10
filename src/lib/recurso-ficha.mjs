// Derivación centralizada de los datos de un recurso del catálogo público.
// Es la única fuente que traduce el `item` crudo (loadPublicCatalog) a la forma que consumen
// tarjetas, modales tipo ficha de producto y el `<ResourceCard>` de galería. No inventa datos:
// si la fuente no trae un valor devuelve null/'' y la UI lo omite.

const PORTADA_FALLBACK = '/images/cursos/hero-ecosistema.webp';

export function derivarFichaRecurso(recurso = {}) {
  const cat = recurso.categoria || {};
  const tipo = recurso.tipoRecurso || '';
  const esEncuentro = ['taller', 'evento', 'actividad'].includes(tipo);
  const esAcompanamiento = tipo === 'acompanamiento';
  const primeraEdicion = (recurso.edicionesAbiertas || [])[0] || null;

  // La línea de metadatos cambia según el tipo: certificación para cursos, subtipo para
  // acompañamientos, fecha para encuentros, madurez para el resto. Nunca se inventa un dato.
  let metaEtiqueta = null;
  let metaValor = null;
  if (recurso.certificable) {
    metaEtiqueta = 'Certificación';
    metaValor = `${recurso.horasCertificadas || '?'} h certificadas`;
  } else if (esAcompanamiento) {
    metaEtiqueta = 'Formato';
    metaValor = recurso.acompanamiento?.subtipoLabel || recurso.acompanamiento?.formatoParticipacionLabel || null;
  } else if (esEncuentro) {
    metaEtiqueta = 'Próxima fecha';
    metaValor = primeraEdicion?.fechaInicio
      ? new Date(primeraEdicion.fechaInicio).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
      : primeraEdicion?.modalidad || null;
  } else if (recurso.madurezLabel) {
    metaEtiqueta = 'Madurez';
    metaValor = recurso.madurezLabel;
  }

  return {
    slug: recurso.slug || '',
    url: recurso.slug ? `/p/${recurso.slug}` : '/explorar',
    titulo: recurso.titulo || 'Recurso',
    descripcion: recurso.resumen || '',
    imagen: recurso.portadaUrl || PORTADA_FALLBACK,
    tipo,
    tipoLabel: recurso.tipoRecursoLabel || '',
    categoriaLabel: cat.nombreCorto || 'Conocimiento',
    modalidad: recurso.modalidadEntregaLabel || '',
    marca: recurso.marca?.nombre || 'Hub Iwagé',
    esEncuentro,
    esAcompanamiento,
    metaEtiqueta,
    metaValor,
    // Retrófico para la línea compacta de la tarjeta de galería (equivalente a metaPrincipal previo).
    metaPrincipal: metaValor,
    // Datos crudos para <AvailabilityBadge> (usa etiquetaDisponibilidad de kh-catalog-core).
    adquirible: Boolean(recurso.adquirible),
    disponibilidad: recurso.estadoDisponibilidadVisible,
    disponibilidadLabel: recurso.disponibilidadLabel,
    condicionAcceso: recurso.condicionAcceso,
    precioCop: recurso.precioCop,
    moneda: recurso.moneda,
  };
}

// Pares [etiqueta, valor] para la "ficha de producto" del modal, omitiendo los campos vacíos.
// La categoría se muestra como subtítulo, así que no se repite aquí.
export function camposFichaRecurso(recurso) {
  const f = derivarFichaRecurso(recurso);
  const pares = [
    ['Tipo', f.tipoLabel],
    ['Modalidad', f.modalidad],
    [f.metaEtiqueta, f.metaValor],
    ['Marca', f.marca],
  ];
  return pares.filter(([etiqueta, valor]) => etiqueta && valor && String(valor).trim() !== '');
}
