/**
 * Gina — Orientación de punto de partida.
 *
 * Función determinista que, a partir de cuatro respuestas numéricas,
 * recomienda uno de los seis momentos del conocimiento aplicado.
 *
 * No utiliza IA ni servicios externos. No almacena datos personales.
 * El resultado es orientativo, no una clasificación permanente.
 */

/** Identificadores de momento recomendados. */
export const MOMENTOS_GINA = /** @type {const} */ ([
  'explorar',
  'comprender',
  'preparar',
  'experimentar',
  'implementar',
  'compartir',
]);

/** Etiquetas visibles para cada momento. */
export const MOMENTO_GINA_LABEL = {
  explorar: 'Explorar',
  comprender: 'Comprender',
  preparar: 'Preparar',
  experimentar: 'Experimentar',
  implementar: 'Implementar',
  compartir: 'Compartir',
};

/** Icono SVG (trazo 24×24) por momento. Reutiliza los del recorrido editorial. */
export const MOMENTO_GINA_ICONO = {
  explorar: 'M12 21v-8M12 13c0-3.3-2.7-6-6-6 0 3.3 2.7 6 6 6ZM12 13c0-3.3 2.7-6 6-6 0 3.3-2.7 6-6 6Z',
  comprender: 'M12 5v15M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-1-9 1-3-2-6-2-9-1z',
  preparar: 'M9 4.5h6v2.5H9zM8 5.5H6.5A1.5 1.5 0 0 0 5 7v12a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V7a1.5 1.5 0 0 0-1.5-1.5H16',
  experimentar: 'M13 2.5 4.5 14H11l-1 7.5L18.5 10H12l1-7.5Z',
  implementar: 'M20 12a8 8 0 1 1-2.4-5.7M20 4.5V8h-3.5',
  compartir: 'M4 19h16M7 16V9.5M12 16v-4M17 16V6.5',
};

/** Orientación breve por momento (resultado Gina). */
export const MOMENTO_GINA_ORIENTACION = {
  explorar: 'Identifica posibilidades y concreta tu propósito.',
  comprender: 'Fortalece conocimientos y aclara dudas.',
  preparar: 'Organiza recursos, requisitos y condiciones.',
  experimentar: 'Realiza pruebas acotadas, observa y ajusta.',
  implementar: 'Lleva la solución a la práctica con los requisitos correspondientes.',
  compartir: 'Organiza tus evidencias y transmite aprendizajes.',
};

/** Recursos o capacidades sugeridas por momento. */
export const MOMENTO_GINA_RECURSOS = {
  explorar: 'Experiencias, casos y rutas por objetivos.',
  comprender: 'Cursos, guías y referencias.',
  preparar: 'Plantillas, formatos, planos y herramientas.',
  experimentar: 'Protocolos, actividades prácticas y acompañamiento.',
  implementar: 'Rutas, herramientas, actividades y servicios especializados.',
  compartir: 'Comunidad, portafolio y experiencias.',
};

/**
 * Correspondencia orientativa entre momento pedagógico y faceta de catálogo.
 * No es equivalencia semántica exacta — solo guía el filtro inicial.
 */
export const MOMENTO_GINA_FACETA = {
  explorar: ['nuevo'],
  comprender: ['nuevo', 'mas'],
  preparar: ['aplicar'],
  experimentar: ['aplicar', 'cambiar'],
  implementar: ['aplicar', 'resolver'],
  compartir: [],
};

/** Destino de navegación por momento (CTA principal). */
export const MOMENTO_GINA_DESTINO = {
  explorar: '/explorar',
  comprender: '/explorar?tipo=curso',
  preparar: '/explorar?tipo=formato',
  experimentar: '/explorar?tipo=protocolo',
  implementar: '/explorar?tab=rutas',
  compartir: '/comunidad',
};

/** Etiqueta del CTA por momento. */
export const MOMENTO_GINA_CTA_LABEL = {
  explorar: 'Explorar el catálogo',
  comprender: 'Ver cursos disponibles',
  preparar: 'Ver formatos y planos',
  experimentar: 'Ver protocolos de campo',
  implementar: 'Ver rutas de aprendizaje',
  compartir: 'Ir a la comunidad',
};

/**
 * Preguntas del cuestionario Gina.
 * Los valores numéricos son internos y no se muestran al usuario.
 */
export const GINA_PREGUNTAS = [
  {
    id: 'proposito',
    titulo: 'Claridad del propósito',
    enunciado: '¿Qué tan claro tienes lo que quieres lograr?',
    opciones: [
      { valor: 0, texto: 'Tengo una inquietud, pero todavía no sé qué hacer.' },
      { valor: 1, texto: 'Tengo una idea y quiero entenderla mejor.' },
      { valor: 2, texto: 'Tengo un objetivo concreto.' },
      { valor: 3, texto: 'Ya tengo una solución que quiero mejorar o compartir.' },
    ],
  },
  {
    id: 'conocimiento',
    titulo: 'Conocimiento',
    enunciado: '¿Cuánto conoces sobre aquello que quieres hacer?',
    opciones: [
      { valor: 0, texto: 'Muy poco, necesito orientación.' },
      { valor: 1, texto: 'He consultado información, pero tengo dudas.' },
      { valor: 2, texto: 'Conozco los métodos y requisitos principales.' },
      { valor: 3, texto: 'Tengo experiencia práctica en el tema.' },
    ],
  },
  {
    id: 'preparacion',
    titulo: 'Preparación',
    enunciado: '¿Con qué cuentas actualmente para hacerlo realidad?',
    opciones: [
      { valor: 0, texto: 'Todavía no he identificado qué necesito.' },
      { valor: 1, texto: 'He identificado algunos recursos y requisitos.' },
      { valor: 2, texto: 'Tengo un plan y los medios para realizar una prueba.' },
      { valor: 3, texto: 'Tengo las condiciones para operar o implementar.' },
    ],
  },
  {
    id: 'experiencia',
    titulo: 'Experiencia práctica',
    enunciado: '¿Qué has conseguido hacer hasta ahora?',
    opciones: [
      { valor: 0, texto: 'Todavía no he realizado actividades prácticas.' },
      { valor: 1, texto: 'He realizado algunas pruebas, pero necesito ajustar.' },
      { valor: 2, texto: 'Tengo resultados satisfactorios a pequeña escala.' },
      { valor: 3, texto: 'Ya lo estoy implementando y quiero mejorarlo.' },
      { valor: 4, texto: 'Tengo resultados documentados que quiero compartir.' },
    ],
  },
];

/**
 * @typedef {Object} GinaRespuestas
 * @property {number} proposito
 * @property {number} conocimiento
 * @property {number} preparacion
 * @property {number} experiencia
 */

/**
 * @typedef {Object} GinaResultado
 * @property {string} momento — Identificador del momento recomendado.
 * @property {string} label — Etiqueta visible del momento.
 * @property {string} orientacion — Explicación breve.
 * @property {string} recursos — Recursos o capacidades sugeridas.
 * @property {string} destino — URL del CTA principal.
 * @property {string} ctaLabel — Texto del CTA.
 * @property {string[]} facetas — Facetas de catálogo orientativas.
 * @property {string} explicacion — Explicación contextual basada en las respuestas.
 */

/**
 * Evalúa las cuatro respuestas y retorna el momento recomendado.
 *
 * Las condiciones se evalúan en orden; se retorna el primer resultado aplicable.
 * «Preparar la implementación» se mapea a `preparar` con explicación contextual.
 *
 * @param {GinaRespuestas} r — Respuestas numéricas (proposito, conocimiento, preparacion, experiencia).
 * @returns {GinaResultado}
 */
export function evaluarGina(r) {
  const { proposito, conocimiento, preparacion, experiencia } = r;

  let momento;
  let explicacion;

  // Evaluar condiciones en orden — primer match gana.
  if (proposito === 0) {
    momento = 'explorar';
    explicacion = 'Aún estás definiendo tu propósito. Lo mejor es explorar posibilidades antes de comprometerte con una dirección.';
  } else if (experiencia === 4 && proposito >= 2) {
    momento = 'compartir';
    explicacion = 'Ya tienes resultados documentados y un propósito claro. Es momento de organizar tus evidencias y transmitir lo aprendido.';
  } else if (proposito === 1 || conocimiento === 0) {
    momento = 'comprender';
    explicacion = 'Necesitas fortalecer tu comprensión del tema antes de avanzar. Cursos y guías te darán la base necesaria.';
  } else if (conocimiento === 1 && experiencia === 0) {
    momento = 'comprender';
    explicacion = 'Tienes información pero aún con dudas y sin práctica. Comprender a fondo te dará la confianza para actuar.';
  } else if (experiencia === 3) {
    momento = 'implementar';
    explicacion = 'Ya estás implementando y quieres mejorar. Enfócate en llevar tu solución a escala con los requisitos adecuados.';
  } else if (preparacion <= 1) {
    momento = 'preparar';
    explicacion = 'Te falta organizar recursos y condiciones. Dedica tiempo a preparar antes de experimentar o implementar.';
  } else if (experiencia === 1) {
    momento = 'experimentar';
    explicacion = 'Has hecho pruebas pero necesitas ajustar. Realiza experimentos acotados para refinar tu enfoque.';
  } else if (experiencia === 2 && preparacion === 2) {
    momento = 'preparar';
    explicacion = 'Tienes resultados a pequeña escala y un plan parcial. Refuerza tu preparación antes de dar el salto a la implementación.';
  } else if (experiencia === 2 && preparacion === 3) {
    momento = 'implementar';
    explicacion = 'Tienes resultados sólidos y las condiciones dadas. Es momento de implementar en pleno.';
  } else if (experiencia === 0 && preparacion === 2) {
    momento = 'experimentar';
    explicacion = 'Tienes un plan pero aún sin práctica. Haz una prueba acotada para validar tus suposiciones.';
  } else if (experiencia === 0 && preparacion === 3) {
    momento = 'implementar';
    explicacion = 'Tienes las condiciones listas aunque sin práctica previa. Puedes avanzar directamente a implementar con seguimiento.';
  } else {
    momento = 'preparar';
    explicacion = 'Tu perfil sugiere que organizar recursos y condiciones es el siguiente paso antes de avanzar.';
  }

  return {
    momento,
    label: MOMENTO_GINA_LABEL[momento],
    orientacion: MOMENTO_GINA_ORIENTACION[momento],
    recursos: MOMENTO_GINA_RECURSOS[momento],
    destino: MOMENTO_GINA_DESTINO[momento],
    ctaLabel: MOMENTO_GINA_CTA_LABEL[momento],
    facetas: MOMENTO_GINA_FACETA[momento],
    explicacion,
  };
}
