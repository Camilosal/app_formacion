import { CATEGORIA_BY_SLUG, CATEGORIAS_MARKETPLACE, resolveProgramaCategoria, resolveProgramaCover } from './categorias-marketplace.mjs';
import { compareSemver, evaluateReleaseReadiness, validateAcompanamientoDefinition } from './kh-domain-core.mjs';
import { isPartnerBrandPublic, serializeProducerProfile } from './kh-aliados-core.mjs';
import { resolveResourceShowcaseMedia } from './resource-showcase-core.mjs';

export const RESOURCE_TYPE_LABELS = {
  guia: 'Guía técnica',
  protocolo: 'Protocolo de campo',
  formato: 'Formato operativo',
  plano: 'Plano constructivo',
  kit_tecnico: 'Kit técnico',
  curso: 'Curso aplicado',
  programa_ruta: 'Ruta de aprendizaje',
  microleccion: 'Microlección',
  taller: 'Taller práctico',
  evento: 'Evento / Encuentro',
  actividad: 'Actividad en sitio',
  acompanamiento: 'Acompañamiento especializado',
};

export const ACOMPANAMIENTO_SUBTYPE_LABELS = {
  coaching: 'Coaching',
  mentoria: 'Mentoría',
  asesoria_tecnica: 'Asesoría técnica',
  tutoria: 'Tutoría',
  revision_experta: 'Revisión experta',
  clinica_casos: 'Clínica de casos',
  acompanamiento_campo: 'Acompañamiento en campo',
  facilitacion: 'Facilitación',
};

export const ACOMPANAMIENTO_PARTICIPATION_LABELS = {
  individual: 'Individual',
  grupal: 'Grupal',
  equipo: 'Equipo',
  familiar: 'Familiar',
  comunitaria: 'Comunitaria',
  institucional: 'Institucional',
};

export const ACOMPANAMIENTO_SCHEDULING_LABELS = {
  no_requerido: 'Sin agenda previa',
  fecha_fija: 'Fecha fija programada',
  disponibilidad: 'Agenda por disponibilidad',
  coordinacion_previa: 'Coordinación previa',
};

export const DELIVERY_MODALITY_LABELS = {
  descargable: 'Descargable',
  asincrono: 'Virtual a tu ritmo',
  presencial: 'Presencial en sede',
  hibrido: 'Híbrido',
  sincronico: 'Sesión en vivo',
  interactivo: 'Interactivo',
};

export const LICENSE_LABELS = {
  abierta_cc_by: 'Abierta CC BY 4.0',
  abierta_cc_by_nc_sa: 'Abierta CC BY-NC-SA 4.0',
  uso_personal_no_redistribuible: 'Uso personal (no redistribuible)',
  uso_comercial_proyecto: 'Licencia de uso en proyecto',
  institucional: 'Licencia institucional',
};

export const MATURITY_LABELS = {
  experimental: 'Experimental',
  preliminar: 'Preliminar',
  revisado: 'Revisado',
  validado: 'Validado en campo',
  consolidado: 'Consolidado',
};

export const VERSION_SCOPE_LABELS = {
  fixed_version: 'Solo versión adquirida (fija)',
  minor_updates: 'Incluye mejoras menores de la misma versión mayor',
  all_versions: 'Incluye todas las versiones futuras',
  time_boxed: 'Acceso vigente durante la ventana temporal',
};

export const GRANT_ORIGIN_LABELS = {
  pago_reservas: 'Compra en Reservas',
  gratis: 'Acceso gratuito',
  abierto_publico: 'Acceso abierto',
  suscripcion_iwagranja: 'Suscripción BioCorral',
  codigo_bono: 'Bono / Cupón',
  beca_admin: 'Beca / Cortesía',
  paquete: 'Paquete incluido',
};

export const AVAILABILITY_LABELS = {
  disponible: 'Disponible',
  proximamente: 'Próximamente',
  en_preparacion: 'En preparación',
  temporalmente_no_disponible: 'Temporalmente no disponible',
};

export const ACCESS_CONDITION_LABELS = {
  gratuito: 'Gratuito',
  pago: 'De pago',
  suscripcion: 'Incluido en suscripción',
  en_preparacion: 'En preparación',
};

/**
 * Texto y tono del estado comercial de un recurso.
 *
 * `soloEstado` existe porque el importe se pinta una sola vez, en la tarjeta de acceso y compra: el
 * hero y los encabezados tienen que decir si algo está disponible sin duplicar la cifra.
 */
export function etiquetaDisponibilidad({
  adquirible = false,
  disponibilidad = '',
  disponibilidadLabel = '',
  condicionAcceso = '',
  precioCop = null,
  moneda = 'COP',
  soloEstado = false,
} = {}) {
  if (adquirible) {
    if (condicionAcceso === 'gratuito') return { texto: 'Acceso gratuito', tono: 'success' };
    if (condicionAcceso === 'suscripcion') {
      return {
        texto:
          !soloEstado && precioCop
            ? `Suscripción · $${Number(precioCop).toLocaleString('es-CO')}`
            : 'Incluido en suscripción',
        tono: 'success',
      };
    }
    if (!soloEstado && precioCop) {
      return { texto: `$${Number(precioCop).toLocaleString('es-CO')} ${moneda || 'COP'}`, tono: 'success' };
    }
    return { texto: AVAILABILITY_LABELS.disponible, tono: 'success' };
  }
  if (disponibilidad === 'proximamente') return { texto: 'Próximamente', tono: 'neutral' };
  if (disponibilidad === 'temporalmente_no_disponible') return { texto: 'No disponible', tono: 'danger' };
  return { texto: disponibilidadLabel || AVAILABILITY_LABELS.en_preparacion, tono: 'warning' };
}

export const MOMENTO_LABELS = {
  nuevo: 'Empezar algo nuevo',
  mas: 'Profundizar / escalar',
  aplicar: 'Aplicar paso a paso',
  cambiar: 'Mejorar o transformar',
  resolver: 'Resolver un problema urgente',
};

// Iconos SVG de línea fina sobre retícula 24x24. Son decorativos: el título de la tarjeta ya nombra
// la necesidad, así que el icono solo ayuda a escanear la rejilla de un vistazo.
export const MOMENTO_ICONO = {
  nuevo: 'M12 21v-8M12 13c0-3.3-2.7-6-6-6 0 3.3 2.7 6 6 6ZM12 13c0-3.3 2.7-6 6-6 0 3.3-2.7 6-6 6Z',
  aplicar: 'M9 4.5h6v2.5H9zM8 5.5H6.5A1.5 1.5 0 0 0 5 7v12a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V7a1.5 1.5 0 0 0-1.5-1.5H16M8.5 13.5l2 2 5-5',
  resolver: 'M13 2.5 4.5 14H11l-1 7.5L18.5 10H12l1-7.5Z',
  cambiar: 'M20 12a8 8 0 1 1-2.4-5.7M20 4.5V8h-3.5',
  mas: 'M4 19h16M7 16V9.5M12 16v-4M17 16V6.5',
};

export const MOMENTO_DESCRIPCION = {
  nuevo: 'Punto de partida con orden: qué mirar, qué decidir y qué hacer primero.',
  aplicar: 'Checklists y formatos listos para ejecutar hoy mismo en el campo.',
  resolver: 'Protocolos para destrabar un problema que ya te está costando.',
  cambiar: 'Rutas para mejorar o transformar lo que ya está operando.',
  mas: 'Planes, datos y alianzas para profundizar o escalar lo que funciona.',
};

export const CONTEXTO_LABELS = {
  campo: 'En campo / finca',
  taller: 'En taller / obra',
  hogar_espacio: 'En hogar o espacio',
  oficina_gestion: 'Oficina y gestión',
  aula_digital: 'Aula digital',
  visita_fisica: 'Visita presencial',
};

export const AYUDA_LABELS = {
  ficha_visual: 'Ficha visual rápida',
  checklist_interactivo: 'Checklist práctico',
  microvideo_90s: 'Microguía rápida',
  guia_diagnostico: 'Guía de diagnóstico',
  consulta_whatsapp: 'Orientación asistida',
  qr_estacion: 'Acceso directo QR en estación',
};

const DOWNLOADABLE_TYPES = new Set(['guia', 'protocolo', 'formato', 'plano', 'kit_tecnico']);
const EVENT_TYPES = new Set(['taller', 'evento', 'actividad']);

/**
 * Clasifica el tipo de ficha adaptativa sin presentar descargables como cursos ficticios.
 */
export function classifyResourcePresentation(tipoRecurso) {
  const clean = String(tipoRecurso || '').trim();
  if (DOWNLOADABLE_TYPES.has(clean)) return 'descargable';
  if (EVENT_TYPES.has(clean)) return 'evento';
  if (clean === 'acompanamiento') return 'acompanamiento';
  return 'academico';
}

function cleanStringArray(value, preferredKeys = []) {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item.trim();
      if (item && typeof item === 'object') {
        for (const k of preferredKeys) {
          if (typeof item[k] === 'string' && item[k].trim()) return item[k].trim();
        }
        return '';
      }
      return String(item || '').trim();
    })
    .filter(Boolean);
}

function buildCategoryObject(recurso, programa) {
  if (recurso?.categoria_slug && CATEGORIA_BY_SLUG[recurso.categoria_slug]) {
    return CATEGORIA_BY_SLUG[recurso.categoria_slug];
  }
  return resolveProgramaCategoria({
    ...(programa || {}),
    slug: recurso?.slug || programa?.slug,
    titulo: recurso?.titulo || programa?.titulo,
    descripcion_corta: recurso?.resumen || programa?.descripcion_corta,
    tema_categoria: recurso?.categoria_slug || programa?.tema_categoria,
    marca: recurso?.marca || programa?.marca,
  });
}

function sanitizeAssetSummary(activo) {
  return {
    assetKey: activo.asset_key || null,
    titulo: activo.titulo || activo.nombre_archivo || 'Entregable',
    rolEntregable: activo.rol_entregable || 'obligatorio',
    formato: activo.formato || 'pdf',
    tamanoBytes: activo.tamano_bytes ? Number(activo.tamano_bytes) : null,
    esPrincipal: Boolean(activo.es_principal),
  };
}

function selectPrimaryOffer(ofertas = []) {
  const nonPresale = ofertas.filter((o) => o && o.disponibilidad_comercial !== 'preventa');
  return (
    nonPresale.find((o) => o.disponibilidad_comercial === 'disponible' && o.es_principal !== false) ||
    nonPresale.find((o) => o.disponibilidad_comercial === 'disponible') ||
    nonPresale[0] ||
    ofertas[0] ||
    null
  );
}

/**
 * Proyecta un recurso de conocimiento hacia contrato público seguro (sin rutas físicas ni preventa activa).
 */
export function projectPublicResource({
  recurso,
  versiones = [],
  versionVigente = null,
  activos = [],
  ofertas = [],
  ediciones = [],
  programa = null,
  relaciones = [],
}) {
  const cleanOffers = (Array.isArray(ofertas) ? ofertas : []).filter(Boolean);
  const visibleOffers = cleanOffers.filter((o) => o.disponibilidad_comercial !== 'preventa');
  const ofertaPrincipal = selectPrimaryOffer(cleanOffers);
  const openEditions = (Array.isArray(ediciones) ? ediciones : []).filter(
    (e) => e && (e.estado === 'abierta' || e.estado === 'en_curso'),
  );

  const readiness = evaluateReleaseReadiness({
    recurso,
    versionVigente,
    activos,
    oferta: ofertaPrincipal,
    ediciones: openEditions,
  });

  const categoria = buildCategoryObject(recurso, programa);
  const procedencia = recurso?.procedencia_json && typeof recurso.procedencia_json === 'object'
    ? recurso.procedencia_json
    : {};
  const ayuda =
    recurso?.modalidad_ayuda_inmediata && recurso.modalidad_ayuda_inmediata !== 'no_aplica'
      ? recurso.modalidad_ayuda_inmediata
      : null;

  const isSuscripcion =
    Boolean(ofertaPrincipal?.incluye_suscripcion) ||
    Boolean(ofertaPrincipal?.condiciones_comerciales_json?.suscripcion_elegible);

  let condicionAcceso = 'en_preparacion';
  if (readiness.eligible && ofertaPrincipal) {
    if (ofertaPrincipal.es_gratuita) {
      condicionAcceso = 'gratuito';
    } else if (isSuscripcion) {
      condicionAcceso = 'suscripcion';
    } else {
      condicionAcceso = 'pago';
    }
  }

  const precioCop =
    ofertaPrincipal && !ofertaPrincipal.es_gratuita && ofertaPrincipal.precio_cop != null
      ? Number(ofertaPrincipal.precio_cop)
      : null;

  const mappedOffers = visibleOffers.map((of) => {
    const r = evaluateReleaseReadiness({
      recurso,
      versionVigente,
      activos,
      oferta: of,
      ediciones: openEditions,
    });
    return {
      codigo: of.codigo,
      titulo: of.titulo || recurso.titulo,
      esGratuita: Boolean(of.es_gratuita),
      precioCop: of.precio_cop != null ? Number(of.precio_cop) : null,
      moneda: of.moneda || 'COP',
      versionScope: of.version_scope || 'minor_updates',
      versionScopeLabel: VERSION_SCOPE_LABELS[of.version_scope] || of.version_scope,
      adquirible: r.eligible,
      estadoDisponibilidadVisible: r.estadoDisponibilidadVisible,
      incluyeSuscripcion: Boolean(of.incluye_suscripcion),
      reservasRecursoSlug: of.reservas_recurso_slug || null,
      modoComercial:
        of.condiciones_comerciales_json?.modo_comercial ||
        (recurso.tipo_recurso === 'acompanamiento' ? recurso.acompanamiento_json?.modo_comercial || 'autonomo' : 'base'),
      sesionesIncluidas: Number.isInteger(Number(of.condiciones_comerciales_json?.unidades_prestacion))
        ? Math.max(0, Number(of.condiciones_comerciales_json.unidades_prestacion))
        : 0,
      condicionesResumen:
        typeof of.condiciones_comerciales_json?.resumen === 'string' && of.condiciones_comerciales_json.resumen.trim()
          ? of.condiciones_comerciales_json.resumen.trim()
          : null,
    };
  });

  const safeVersionesPublicadas = (Array.isArray(versiones) ? versiones : [])
    .filter((v) => v && v.estado === 'publicada')
    .sort((a, b) => (compareSemver(b.semver, a.semver) ?? 0))
    .map((v) => ({
      semver: v.semver,
      titulo: v.titulo_version || null,
      notasCambio: v.notas_cambio || null,
      publicadaAt: v.publicada_at || null,
      esVigente: Boolean(v.es_vigente),
    }));

  return {
    documentId: recurso.documentId,
    slug: recurso.slug,
    titulo: recurso.titulo,
    subtitulo: recurso.subtitulo || programa?.subtitulo || null,
    resumen: recurso.resumen || programa?.descripcion_corta || null,
    descripcion: recurso.descripcion || programa?.descripcion || null,
    portadaUrl: resolveProgramaCover({
      slug: recurso.slug,
      portada: recurso.portada || programa?.portada,
      tema_categoria: categoria.slug,
      marca: recurso.marca || programa?.marca,
    }),
    marca: recurso.marca
      ? {
          slug: recurso.marca.slug,
          nombre: recurso.marca.nombre,
          tema: recurso.marca.tema_json || null,
          tipoMarca: recurso.marca.tipo_marca || 'hub',
          estadoCuraduria: recurso.marca.estado_curaduria || 'activo',
          nivelConfianza: recurso.marca.nivel_confianza || 'curado',
        }
      : { slug: 'iwage_hub', nombre: 'Hub Iwagé', tema: null, tipoMarca: 'hub', estadoCuraduria: 'activo', nivelConfianza: 'curado' },
    productores: (Array.isArray(recurso.productores) ? recurso.productores : [])
      .map(serializeProducerProfile)
      .filter((p) => p && p.estado === 'activo'),
    categoria: {
      slug: categoria.slug,
      nombre: categoria.nombre,
      nombreCorto: categoria.nombreCorto,
      icono: categoria.icono,
      badgeBg: categoria.badgeBg,
      badgeText: categoria.badgeText,
      accentHex: categoria.accentHex,
    },
    tipoRecurso: recurso.tipo_recurso,
    tipoRecursoLabel: RESOURCE_TYPE_LABELS[recurso.tipo_recurso] || recurso.tipo_recurso,
    presentacion: classifyResourcePresentation(recurso.tipo_recurso),
    acompanamiento: (() => {
      if (recurso.tipo_recurso !== 'acompanamiento') return null;
      const parsed = validateAcompanamientoDefinition(recurso.acompanamiento_json ?? null).normalized;
      if (!parsed) return null;
      const pol = parsed.politica_servicio;
      const politicaServicioResumen =
        typeof pol === 'string'
          ? pol
          : pol && typeof pol === 'object'
            ? pol.resumen || [pol.cancelacion, pol.reprogramacion, pol.inasistencia, pol.vigencia].filter(Boolean).join(' · ') || null
            : null;
      return {
        subtipo: parsed.subtipo,
        subtipoLabel: parsed.subtipo ? ACOMPANAMIENTO_SUBTYPE_LABELS[parsed.subtipo] || parsed.subtipo : null,
        objetivos: parsed.objetivos,
        alcance: parsed.alcance,
        metodologia: parsed.metodologia,
        limites: parsed.limites,
        duracionMinutos: parsed.duracion_minutos,
        formatoParticipacion: parsed.formato_participacion,
        formatoParticipacionLabel:
          ACOMPANAMIENTO_PARTICIPATION_LABELS[parsed.formato_participacion] || parsed.formato_participacion,
        modoAgendamiento: parsed.modo_agendamiento,
        modoAgendamientoLabel: parsed.modo_agendamiento
          ? ACOMPANAMIENTO_SCHEDULING_LABELS[parsed.modo_agendamiento] || parsed.modo_agendamiento
          : null,
        momentoReserva: parsed.momento_reserva,
        patronPrestacion: parsed.patron_prestacion,
        modoComercial: parsed.modo_comercial,
        capacidadSimultanea: parsed.capacidad_simultanea,
        politicaServicioResumen,
      };
    })(),
    modalidadEntrega: recurso.modalidad_entrega,
    modalidadEntregaLabel: DELIVERY_MODALITY_LABELS[recurso.modalidad_entrega] || recurso.modalidad_entrega,
    nivel: recurso.nivel || 'todos',
    licenciaTipo: recurso.licencia_tipo || null,
    licenciaLabel: recurso.licencia_tipo ? LICENSE_LABELS[recurso.licencia_tipo] || recurso.licencia_tipo : null,
    madurezTecnica: recurso.madurez_tecnica || null,
    madurezLabel: recurso.madurez_tecnica ? MATURITY_LABELS[recurso.madurez_tecnica] || recurso.madurez_tecnica : null,
    estadoEditorial: recurso.estado_editorial || 'borrador',
    estadoProduccion: recurso.estado_produccion || 'identificado',
    procedencia: {
      autor: procedencia.autor || null,
      entidad: procedencia.entidad || recurso.marca?.nombre || null,
      publicoObjetivo: procedencia.publico_objetivo || null,
      resultadosEsperados: cleanStringArray(procedencia.resultados_esperados),
      requisitosLimitaciones: cleanStringArray(procedencia.requisitos_limitaciones),
      propuestaValor: procedencia.propuesta_valor || null,
    },
    estructuraContenido: procedencia.estructura_contenido || null,
    momentosNecesidad: cleanStringArray(recurso.momentos_necesidad),
    contextosUso: cleanStringArray(recurso.contextos_uso),
    actoresObjetivo: cleanStringArray(recurso.actores_objetivo),
    anclasSitio: cleanStringArray(recurso.anclas_sitio),
    objetivosAplicacion: cleanStringArray(recurso.objetivos_aplicacion_json, ['accionObservable', 'objetivo', 'titulo']),
    competenciasTags: cleanStringArray(recurso.competencias_tags_json, ['nombre', 'titulo', 'slug']),
    modalidadAyudaInmediata: ayuda,
    modalidadAyudaLabel: ayuda ? AYUDA_LABELS[ayuda] || ayuda : null,
    versionVigente: versionVigente && versionVigente.estado === 'publicada'
      ? {
          semver: versionVigente.semver,
          titulo: versionVigente.titulo_version || null,
          notasCambio: versionVigente.notas_cambio || null,
          publicadaAt: versionVigente.publicada_at || null,
          esVigente: Boolean(versionVigente.es_vigente),
        }
      : null,
    versionesPublicadas: safeVersionesPublicadas,
    activosResumen: (Array.isArray(activos) ? activos : [])
      .filter((a) => a && a.activo !== false)
      .map(sanitizeAssetSummary),
    ofertas: mappedOffers,
    ofertaPrincipalCodigo: ofertaPrincipal?.codigo || null,
    versionScopePrincipal: ofertaPrincipal?.version_scope || null,
    versionScopeLabel: ofertaPrincipal?.version_scope
      ? VERSION_SCOPE_LABELS[ofertaPrincipal.version_scope] || ofertaPrincipal.version_scope
      : null,
    adquirible: readiness.eligible,
    estadoDisponibilidadVisible: readiness.estadoDisponibilidadVisible,
    disponibilidadLabel: AVAILABILITY_LABELS[readiness.estadoDisponibilidadVisible] || readiness.estadoDisponibilidadVisible,
    condicionAcceso,
    condicionAccesoLabel: ACCESS_CONDITION_LABELS[condicionAcceso] || condicionAcceso,
    precioCop,
    moneda: ofertaPrincipal?.moneda || 'COP',
    programaSlug: programa?.slug || null,
    horasCertificadas: programa?.horas_certificadas || null,
    certificable: Boolean(programa?.certificable),
    edicionesAbiertas: openEditions.map((ed) => ({
      codigo: ed.codigo,
      titulo: ed.titulo || ed.codigo,
      tipoEvento: ed.tipo_evento || 'cohorte',
      modalidad: ed.modalidad || 'presencial',
      estado: ed.estado || 'abierta',
      fechaInicio: ed.fecha_inicio || null,
      fechaFin: ed.fecha_fin || null,
      horarioTexto: ed.horario_texto || null,
      ubicacion: ed.ubicacion_o_url || null,
      instructor: ed.instructor_nombre || null,
      requiereQr: ed.requiere_qr !== false,
      agendaSesiones: Array.isArray(ed.agenda_sesiones_json) ? ed.agenda_sesiones_json : [],
      notasLogistica: ed.notas_logistica || null,
      cupoMaximo: ed.cupo_maximo || null,
      reservasRecursoSlug: ed.reservas_recurso_slug || null,
    })),
    relaciones: Array.isArray(relaciones) ? relaciones : [],
    showcaseMedia: resolveResourceShowcaseMedia(recurso),
  };
}

/**
 * Construye facetas estrictamente desde datos existentes (no inventa clasificaciones vacías).
 */
export function buildCatalogFacets(items = []) {
  const countMap = (extractor, labelResolver) => {
    const counts = new Map();
    for (const item of items) {
      const vals = extractor(item);
      for (const val of vals) {
        if (!val) continue;
        counts.set(val, (counts.get(val) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([value, count]) => ({ value, label: labelResolver(value), count }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'es'));
  };

  return {
    marcas: countMap(
      (i) => (i.marca?.slug ? [i.marca.slug] : []),
      (slug) => items.find((i) => i.marca?.slug === slug)?.marca?.nombre || slug,
    ),
    categorias: countMap(
      (i) => (i.categoria?.slug ? [i.categoria.slug] : []),
      (slug) => items.find((i) => i.categoria?.slug === slug)?.categoria?.nombreCorto || slug,
    ),
    tipos: countMap((i) => [i.tipoRecurso], (v) => RESOURCE_TYPE_LABELS[v] || v),
    subtiposAcompanamiento: countMap(
      (i) => (i.acompanamiento?.subtipo ? [i.acompanamiento.subtipo] : []),
      (v) => ACOMPANAMIENTO_SUBTYPE_LABELS[v] || v,
    ),
    modalidades: countMap((i) => [i.modalidadEntrega], (v) => DELIVERY_MODALITY_LABELS[v] || v),
    accesos: countMap((i) => [i.condicionAcceso], (v) => ACCESS_CONDITION_LABELS[v] || v),
    disponibilidades: countMap((i) => [i.estadoDisponibilidadVisible], (v) => AVAILABILITY_LABELS[v] || v),
    momentos: countMap((i) => i.momentosNecesidad || [], (v) => MOMENTO_LABELS[v] || v),
    contextos: countMap((i) => i.contextosUso || [], (v) => CONTEXTO_LABELS[v] || v),
    actores: countMap((i) => i.actoresObjetivo || [], (v) => v),
    anclas: countMap((i) => i.anclasSitio || [], (v) => v),
    objetivos: countMap((i) => i.objetivosAplicacion || [], (v) => v),
    ayudas: countMap((i) => (i.modalidadAyudaInmediata ? [i.modalidadAyudaInmediata] : []), (v) => AYUDA_LABELS[v] || v),
  };
}

/** Etiqueta de conteo lista para pintar: un solo recurso se lee en singular. */
export function etiquetaRecursos(count = 0) {
  return `${count} ${count === 1 ? 'recurso' : 'recursos'}`;
}

/**
 * Enriquece la faceta de momentos para la portada (KH-UX): cada necesidad gana su icono y su
 * descripción corta sin tocar el orden ni el conteo que ya calculan las facetas. Un valor fuera del
 * catálogo queda sin textos en vez de inventarlos o de romper la página.
 */
export function necesidadesDestacadas(facetsMomentos = [], limite = 4) {
  return facetsMomentos.slice(0, limite).map((momento) => ({
    ...momento,
    icono: MOMENTO_ICONO[momento.value],
    descripcion: MOMENTO_DESCRIPCION[momento.value],
    conteo: etiquetaRecursos(momento.count),
  }));
}

/**
 * Agrupa recursos ya filtrados por categoría/tema para el listado de /explorar (KH-UX).
 * El orden lo fija el taxónomo del marketplace; las categorías sin resultados no se crean y lo
 * que no tiene categoría reconocida queda agrupado al final, nunca repartido a la fuerza.
 */
export const SIN_CATEGORIA_SLUG = 'sin-categoria';

export function agruparPorCategoria(items = []) {
  const buckets = new Map();
  for (const item of items) {
    const slug = item?.categoria?.slug || SIN_CATEGORIA_SLUG;
    if (!buckets.has(slug)) buckets.set(slug, []);
    buckets.get(slug).push(item);
  }

  const conocidos = CATEGORIAS_MARKETPLACE.map((categoria) => categoria.slug);
  const extras = Array.from(buckets.keys())
    .filter((slug) => slug !== SIN_CATEGORIA_SLUG && !conocidos.includes(slug))
    .sort((a, b) => String(buckets.get(a)[0]?.categoria?.nombreCorto || a).localeCompare(String(buckets.get(b)[0]?.categoria?.nombreCorto || b), 'es'));
  const orden = [...conocidos.filter((slug) => buckets.has(slug)), ...extras];
  if (buckets.has(SIN_CATEGORIA_SLUG)) orden.push(SIN_CATEGORIA_SLUG);

  return orden.map((slug) => {
    const grupo = buckets.get(slug);
    const taxonomia = CATEGORIA_BY_SLUG[slug];
    const nombre = slug === SIN_CATEGORIA_SLUG ? 'Sin categoría' : taxonomia?.nombre || grupo[0]?.categoria?.nombre || slug;
    return {
      slug,
      nombre,
      nombreCorto: slug === SIN_CATEGORIA_SLUG ? 'Sin categoría' : taxonomia?.nombreCorto || grupo[0]?.categoria?.nombreCorto || nombre,
      descripcion: slug === SIN_CATEGORIA_SLUG ? 'Recursos todavía sin temática asignada en el catálogo.' : taxonomia?.descripcion || grupo[0]?.categoria?.descripcion || '',
      icono: taxonomia?.icono || grupo[0]?.categoria?.icono || '',
      items: grupo,
      total: grupo.length,
    };
  });
}

/**
 * Filtra recursos proyectados según parámetros reales del Marketplace KH-04.1.
 */
export function filterPublicResources(items = [], query = {}) {
  const clean = (k) => String(query?.[k] || '').trim();
  const q = clean('q').toLowerCase();
  const marca = clean('marca');
  const categoria = clean('categoria');
  const tipo = clean('tipo');
  const subtipo = clean('subtipo');
  const modalidad = clean('modalidad');
  const acceso = clean('acceso');
  const disponibilidad = clean('disponibilidad');
  const momento = clean('momento');
  const contexto = clean('contexto');
  const actor = clean('actor');
  const ancla = clean('ancla');
  const objetivo = clean('objetivo');
  const ayuda = clean('ayuda');

  return items.filter((item) => {
    if (marca && item.marca?.slug !== marca) return false;
    if (categoria && item.categoria?.slug !== categoria) return false;
    if (tipo && item.tipoRecurso !== tipo) return false;
    if (subtipo && item.acompanamiento?.subtipo !== subtipo) return false;
    if (modalidad && item.modalidadEntrega !== modalidad) return false;
    if (acceso && item.condicionAcceso !== acceso) return false;
    if (disponibilidad && item.estadoDisponibilidadVisible !== disponibilidad) return false;
    if (momento && !(item.momentosNecesidad || []).includes(momento)) return false;
    if (contexto && !(item.contextosUso || []).includes(contexto)) return false;
    if (actor && !(item.actoresObjetivo || []).includes(actor)) return false;
    if (ancla && !(item.anclasSitio || []).includes(ancla)) return false;
    if (objetivo && !(item.objetivosAplicacion || []).includes(objetivo)) return false;
    if (ayuda && item.modalidadAyudaInmediata !== ayuda) return false;
    if (q) {
      const hay = [
        item.titulo,
        item.subtitulo,
        item.resumen,
        item.marca?.nombre,
        item.categoria?.nombre,
        item.tipoRecursoLabel,
        item.acompanamiento?.subtipoLabel,
        item.acompanamiento?.metodologia,
        ...(item.acompanamiento?.objetivos || []),
        ...(item.objetivosAplicacion || []),
        ...(item.competenciasTags || []),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}
