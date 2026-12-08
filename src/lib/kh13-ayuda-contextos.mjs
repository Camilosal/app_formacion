/**
 * KH-13.3.01 — Inventario de contextos de ayuda.
 *
 * Mapas de pantallas, secciones y campos operativos a artículos AY del núcleo editorial.
 * Cada entrada vincula una clave de ayuda (SECTION_HELP / FIELD_HELP / ruta) con el
 * artículo AY aprobado que la respalda. El resolver (kh13-ayuda-resolver.mjs) consume
 * este inventario para devolver extracto + URL canónica.
 *
 * Convenciones:
 *   - `ayudaId` — identificador AMC del artículo (p. ej. 'AY-30').
 *   - `slug` — slug público del artículo en /ayuda/<slug>.
 *   - `rol` — roles que ven esta ayuda (operador, autor, beneficiario, todos).
 *   - `pantalla` — ruta Astro donde aparece el contexto.
 */

export const CONTEXTO_AYUDA = {
  panel_operativo: {
    ayudaId: 'AY-30',
    slug: 'crear-recurso-studio',
    titulo: 'Crear un recurso en Studio',
    pantalla: '/operacion',
    rol: ['operador'],
  },
  catalogo_cursos: {
    ayudaId: 'AY-30',
    slug: 'crear-recurso-studio',
    titulo: 'Crear un recurso en Studio',
    pantalla: '/operacion/cursos',
    rol: ['operador'],
  },
  tab_ficha: {
    ayudaId: 'AY-30',
    slug: 'crear-recurso-studio',
    titulo: 'Crear un recurso en Studio',
    pantalla: '/operacion/cursos/[slug]',
    rol: ['operador'],
  },
  tab_curriculo: {
    ayudaId: 'AY-16',
    slug: 'utilizar-aula-consultar-progreso',
    titulo: 'Utilizar el aula y consultar progreso',
    pantalla: '/operacion/cursos/[slug]',
    rol: ['operador'],
  },
  tab_ediciones: {
    ayudaId: 'AY-21',
    slug: 'agendar-seleccionar-especialista',
    titulo: 'Agendar y seleccionar especialista',
    pantalla: '/operacion/cursos/[slug]',
    rol: ['operador'],
  },
  tab_estudiantes: {
    ayudaId: 'AY-27',
    slug: 'insignias-constancias-competencias',
    titulo: 'Insignias, constancias y competencias',
    pantalla: '/operacion/cursos/[slug]',
    rol: ['operador'],
  },
  constructor_bloques: {
    ayudaId: 'AY-30',
    slug: 'crear-recurso-studio',
    titulo: 'Crear un recurso en Studio',
    pantalla: '/operacion/cursos/[slug]/lecciones/[leccionId]',
    rol: ['operador'],
  },
  asistencia_qr: {
    ayudaId: 'AY-16',
    slug: 'utilizar-aula-consultar-progreso',
    titulo: 'Utilizar el aula y consultar progreso',
    pantalla: '/operacion/asistencia',
    rol: ['operador'],
  },
  matriculas_global: {
    ayudaId: 'AY-13',
    slug: 'encontrar-recursos-mi-aprendizaje',
    titulo: 'Encontrar recursos en Mi Aprendizaje',
    pantalla: '/operacion/matriculas',
    rol: ['operador'],
  },
  entregas_global: {
    ayudaId: 'AY-17',
    slug: 'actividades-entregas',
    titulo: 'Actividades y entregas',
    pantalla: '/operacion/entregas',
    rol: ['operador'],
  },
};

/**
 * KH-13.3.01 — Mapa de campos a artículos AY.
 * Los campos de FIELD_HELP que comparten tema se agrupan bajo el mismo AY.
 */
export const CAMPO_A_AY = {
  prog_titulo: 'AY-30', prog_slug: 'AY-30', prog_subtitulo: 'AY-30',
  prog_marca: 'AY-30', prog_categoria: 'AY-30', prog_modalidad: 'AY-30',
  prog_nivel: 'AY-30', prog_nivel_acceso: 'AY-30', prog_desc_corta: 'AY-30',
  prog_desc: 'AY-30', prog_portada: 'AY-30', prog_vitrina: 'AY-30',
  prog_recurso: 'AY-30', prog_requiere_pago: 'AY-08', prog_precio: 'AY-07',
  prog_certificable: 'AY-27', prog_horas: 'AY-27',
  prog_min_progreso: 'AY-27', prog_req_asistencia: 'AY-27', prog_req_practica: 'AY-27',
  prog_estado: 'AY-30',
  mod_titulo: 'AY-16', mod_descripcion: 'AY-16',
  lec_titulo: 'AY-16', lec_slug: 'AY-16', lec_duracion: 'AY-16',
  lec_preview: 'AY-03', lec_nivel_acceso: 'AY-16',
  importador_md: 'AY-30',
  bloque_texto_titulo: 'AY-30', bloque_texto_contenido: 'AY-30',
  rt_toolbar_heading: 'AY-30', rt_toolbar_format: 'AY-30',
  rt_toolbar_formula: 'AY-30', rt_toolbar_symbols: 'AY-30',
  rt_toolbar_structure: 'AY-30', rt_toolbar_link: 'AY-30',
  rt_toolbar_image: 'AY-30', rt_toolbar_table: 'AY-30',
  rt_toolbar_callout: 'AY-30', rt_toolbar_fullscreen: 'AY-30',
  rt_toolbar_html: 'AY-30',
  bloque_video_proveedor: 'AY-30', bloque_video_id: 'AY-30',
  bloque_video_duracion: 'AY-30', bloque_video_transcripcion: 'AY-30',
  bloque_recurso_titulo: 'AY-14', bloque_recurso_tipo: 'AY-14',
  bloque_recurso_archivo: 'AY-14', bloque_recurso_ruta_privada: 'AY-14',
  bloque_recurso_matricula: 'AY-14',
  bloque_checklist_titulo: 'AY-16', bloque_checklist_items: 'AY-16',
  bloque_quiz_titulo: 'AY-17', bloque_quiz_minimo: 'AY-17',
  bloque_quiz_correcta: 'AY-17',
  bloque_campo_lesson_key: 'AY-30', bloque_campo_purposes: 'AY-30',
  bloque_campo_species: 'AY-30', bloque_campo_b1: 'AY-30',
  bloque_campo_b2: 'AY-30', bloque_campo_b3: 'AY-30',
  bloque_campo_b4: 'AY-30', bloque_campo_b5: 'AY-30',
  bloque_campo_b6: 'AY-30', bloque_campo_b7: 'AY-30',
  bloque_campo_b8: 'AY-30', bloque_campo_b9: 'AY-30',
  bloque_campo_b10: 'AY-30',
  bloque_ref_fuente: 'AY-30', bloque_ref_url: 'AY-30',
  edicion_codigo: 'AY-21', edicion_titulo: 'AY-21', edicion_estado: 'AY-21',
  edicion_inicio: 'AY-21', edicion_fin: 'AY-21', edicion_cupo: 'AY-21',
  edicion_horario: 'AY-21', edicion_lugar: 'AY-21', edicion_instructor: 'AY-21',
  edicion_recurso_slug: 'AY-21', edicion_aliado_id: 'AY-21', edicion_sync: 'AY-21',
  gb_emision_lote: 'AY-27', gb_beca_curso: 'AY-13', gb_checkin: 'AY-16',
  gb_entrega_review: 'AY-17',
  op_qr_input: 'AY-16', op_feedback_entrega: 'AY-17',
  op_sidebar_toggle: 'AY-30', nav_nuevo_curso: 'AY-30',
  nav_estudio_cursos: 'AY-30', nav_asistencia_qr: 'AY-16',
  nav_matriculas: 'AY-13', nav_entregas: 'AY-17',
  sync_reservas_global: 'AY-08',
  kpi_marcas: 'AY-01', kpi_programas: 'AY-01', kpi_matriculas: 'AY-01',
};

/**
 * KH-13.3.04 — Contextos de Reservas que enlazan al destino legal/ayuda autorizado.
 * Cada entrada conecta una pantalla de Reservas con su AY correspondiente
 * y opcionalmente con una política CF.
 */
export const CONTEXTOS_RESERVAS = {
  checkout: {
    ayudaId: 'AY-08',
    slug: 'realizar-adquisicion',
    politicaId: 'CF-04',
    politicaSlug: 'condiciones-comerciales',
  },
  pago_pendiente: {
    ayudaId: 'AY-09',
    slug: 'pago-pendiente-fallido-duplicado',
    politicaId: 'CF-05',
    politicaSlug: 'politica-pagos',
  },
  pago_aprobado_sin_recurso: {
    ayudaId: 'AY-10',
    slug: 'pago-aprobado-sin-recurso',
  },
  retracto: {
    ayudaId: 'AY-12',
    slug: 'solicitar-retracto-devolucion',
    politicaId: 'CF-05',
    politicaSlug: 'politica-pagos',
  },
  facturacion: {
    ayudaId: 'AY-11',
    slug: 'facturacion-comprobantes',
    politicaId: 'CF-04',
    politicaSlug: 'condiciones-comerciales',
  },
  agendar: {
    ayudaId: 'AY-21',
    slug: 'agendar-seleccionar-especialista',
  },
  reprogramar: {
    ayudaId: 'AY-22',
    slug: 'reprogramar-cancelar-inasistencia',
    politicaId: 'CF-06',
    politicaSlug: 'politica-acompanamiento',
  },
  encuentro: {
    ayudaId: 'AY-23',
    slug: 'ingresar-encuentro-resolver-problemas',
  },
};

/**
 * KH-13.3.01 — Mapa de rutas de la aplicación a su contexto de ayuda principal.
 * Permite resolver la ayuda apropiada solo con la URL actual.
 */
export const RUTA_A_CONTEXTO = {
  '/operacion': 'panel_operativo',
  '/operacion/': 'panel_operativo',
  '/operacion/cursos': 'catalogo_cursos',
  '/operacion/cursos/': 'catalogo_cursos',
  '/operacion/asistencia': 'asistencia_qr',
  '/operacion/asistencia/': 'asistencia_qr',
  '/operacion/matriculas': 'matriculas_global',
  '/operacion/matriculas/': 'matriculas_global',
  '/operacion/entregas': 'entregas_global',
  '/operacion/entregas/': 'entregas_global',
  '/operacion/articulos': 'catalogo_cursos',
  '/operacion/articulos/': 'catalogo_cursos',
};
