import { GOVERNANCE_CAPABILITIES, hasOperatorCapability, normalizeEditorialRoles } from './kh-governance-core.mjs';

export const HUMAN_RESOURCE_TYPE_LABELS = {
  curso: 'Curso aplicado',
  programa_ruta: 'Ruta de aprendizaje',
  microleccion: 'Microlección',
  guia: 'Guía técnica',
  protocolo: 'Protocolo de campo',
  formato: 'Formato operativo',
  plano: 'Plano constructivo',
  kit_tecnico: 'Kit técnico',
  taller: 'Taller práctico',
  evento: 'Evento / Encuentro',
  actividad: 'Actividad en sitio',
  acompanamiento: 'Acompañamiento especializado',
};

export const HUMAN_MODALITY_LABELS = {
  descargable: 'Descargable',
  asincrono: 'A tu ritmo (en línea)',
  presencial: 'Presencial',
  hibrido: 'Híbrido (presencial + virtual)',
  sincronico: 'En vivo por videollamada',
  interactivo: 'Interactivo',
};

export const HUMAN_EDITORIAL_STATE_LABELS = {
  borrador: 'Borrador',
  revision_tecnica: 'En revisión técnica',
  revision_editorial: 'En revisión pedagógica',
  publicado: 'Publicado',
  en_actualizacion: 'En actualización',
  archivado: 'Archivado',
  retirado: 'Retirado',
};

export const HUMAN_LICENSE_LABELS = {
  abierta_cc_by: 'Acceso abierto (CC BY)',
  abierta_cc_by_nc_sa: 'Abierta no comercial (CC BY-NC-SA)',
  uso_personal_no_redistribuible: 'Uso personal individual',
  uso_comercial_proyecto: 'Uso comercial por proyecto',
  institucional: 'Licencia institucional',
};

export const HUMAN_MATURITY_LABELS = {
  experimental: 'Inicial / piloto',
  preliminar: 'En validación',
  revisado: 'Revisado',
  validado: 'Validado en campo',
  consolidado: 'Consolidado',
};

export const CREATION_TEMPLATES = [
  {
    id: 'curso',
    title: 'Curso aplicado',
    subtitle: 'Organiza módulos, lecciones, lecturas y certificado final.',
    audienceHint: 'Ideal cuando hay varias clases secuenciales o práctica evaluada.',
    defaultTipo: 'curso',
    defaultModalidad: 'asincrono',
    endpointKind: 'programa',
    ctaLabel: 'Crear curso y abrir lecciones',
  },
  {
    id: 'descargable',
    title: 'Guía, Formato o Kit',
    subtitle: 'Entrega documentos PDF, hojas de cálculo, planos o archivos técnicos.',
    audienceHint: 'El usuario lo descarga gratis o tras completar su compra.',
    defaultTipo: 'guia',
    defaultModalidad: 'descargable',
    endpointKind: 'recurso',
    subTipos: [
      { value: 'guia', label: 'Guía técnica', description: 'Paso a paso con instrucciones claras para lograr un resultado específico.' },
      { value: 'protocolo', label: 'Protocolo de campo', description: 'Procedimiento estandarizado con criterios de calidad y puntos de control.' },
      { value: 'formato', label: 'Formato operativo', description: 'Modelo reutilizable para llenar: registros, checklists, formatos de campo.' },
      { value: 'plano', label: 'Plano constructivo', description: 'Diagrama, esquema o plano con medidas, especificaciones y detalles técnicos.' },
      { value: 'kit_tecnico', label: 'Kit técnico', description: 'Conjunto de archivos complementarios: guías, planos, formatos y referencias.' },
    ],
    ctaLabel: 'Crear recurso',
  },
  {
    id: 'evento',
    title: 'Taller o Evento en vivo',
    subtitle: 'Sesión con fecha, horario, cupo limitado y control de asistencia por QR.',
    audienceHint: 'Puede ser presencial en finca/taller, virtual en vivo o híbrido.',
    defaultTipo: 'taller',
    defaultModalidad: 'presencial',
    endpointKind: 'recurso',
    subTipos: [
      { value: 'taller', label: 'Taller práctico', description: 'Sesión hands-on con ejercicios guiados y práctica real durante el encuentro.' },
      { value: 'evento', label: 'Evento / Encuentro', description: 'Conferencia, charla o encuentro con ponentes, networking y agenda definida.' },
      { value: 'actividad', label: 'Actividad en sitio', description: 'Visita, jornada o actividad práctica realizada en finca, taller o campo.' },
    ],
    ctaLabel: 'Crear taller y fijar fechas',
  },
  {
    id: 'acompanamiento',
    title: 'Acompañamiento especializado',
    subtitle: 'Sesión individual o paquete de sesiones con sala virtual automática y notas.',
    audienceHint: 'La persona compra primero y luego elige horario con el especialista.',
    defaultTipo: 'acompanamiento',
    defaultModalidad: 'sincronico',
    endpointKind: 'recurso',
    ctaLabel: 'Crear acompañamiento y asignar especialista',
  },
];

export function slugifyTitle(input) {
  const raw = typeof input === 'string' ? input : input == null ? '' : String(input);
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
}

export function classifyCatalogBucket(tipoRecurso, hasPrograma = false) {
  const clean = String(tipoRecurso || '').trim();
  if (clean === 'acompanamiento') return 'acompanamientos';
  if (['taller', 'evento', 'actividad'].includes(clean)) return 'talleres';
  if (['guia', 'protocolo', 'formato', 'plano', 'kit_tecnico'].includes(clean)) return 'descargables';
  if (hasPrograma || ['curso', 'programa_ruta', 'microleccion'].includes(clean)) return 'cursos';
  return 'cursos';
}

export function isSpecialistOnlySession(operatorSession) {
  if (!operatorSession) return false;
  const roles = normalizeEditorialRoles(operatorSession);
  return roles.length > 0 && roles.every((r) => r === 'especialista_acompanamiento');
}

function humanizeBlocker(code) {
  switch (code) {
    case 'recurso_no_publicado':
      return {
        id: 'publicacion',
        title: 'Publicar el recurso',
        detail: 'Completa la revisión técnica y pedagógica para cambiar el estado a Publicado.',
        step: 4,
      };
    case 'licencia_no_definida':
      return {
        id: 'licencia',
        title: 'Elegir tipo de licencia o uso',
        detail: 'Define cómo puede usar el contenido quien lo adquiere.',
        step: 1,
      };
    case 'sin_version_vigente_publicada':
      return {
        id: 'version',
        title: 'Activar una versión vigente',
        detail: 'Crea y publica la versión inicial (por ejemplo 1.0.0) en el paso de entrega.',
        step: 2,
      };
    case 'sin_activos_privados_reales':
      return {
        id: 'archivo',
        title: 'Subir el archivo entregable',
        detail: 'Adjunta al menos un archivo obligatorio en la versión activa para entregarlo.',
        step: 2,
      };
    case 'sin_ediciones_abiertas':
      return {
        id: 'edicion',
        title: 'Abrir al menos una fecha o cohorte',
        detail: 'Programa una fecha con horario y cupo máximo para habilitar inscripciones.',
        step: 2,
      };
    case 'sin_oferta_comercial':
      return {
        id: 'oferta',
        title: 'Definir precio o acceso gratuito',
        detail: 'Crea una oferta gratuita o establece el valor en pesos colombianos (COP).',
        step: 3,
      };
    case 'preventa_deshabilitada_v1':
      return {
        id: 'oferta',
        title: 'Cambiar la oferta de preventa a disponible',
        detail: 'La tienda solo permite ofertas gratuitas o disponibles de inmediato.',
        step: 3,
      };
    case 'politica_version_no_definida':
      return {
        id: 'oferta',
        title: 'Indicar alcance de versiones en la oferta',
        detail: 'Selecciona si incluye versión fija o actualizaciones menores.',
        step: 3,
      };
    case 'acompanamiento_definicion_incompleta':
      return {
        id: 'acomp_def',
        title: 'Completar alcance y metodología del acompañamiento',
        detail: 'Define tipo de servicio, objetivos, metodología, límites y duración de la sesión.',
        step: 1,
      };
    case 'acompanamiento_sin_responsable':
      return {
        id: 'acomp_resp',
        title: 'Indicar responsable técnico o editorial',
        detail: 'Nombra a la persona responsable de respaldar este acompañamiento.',
        step: 2,
      };
    case 'acompanamiento_sin_especialista_habilitado':
      return {
        id: 'acomp_esp',
        title: 'Asignar un especialista habilitado',
        detail: 'Selecciona o habilita un especialista activo y vigente para prestar las sesiones.',
        step: 2,
      };
    case 'acompanamiento_sin_capacidad_operativa':
      return {
        id: 'acomp_cap',
        title: 'Confirmar horario y capacidad operativa',
        detail: 'Marca capacidad verificada, zona horaria y prestador operativo del especialista.',
        step: 2,
      };
    case 'acompanamiento_sin_politica_servicio':
      return {
        id: 'acomp_pol',
        title: 'Definir reglas de cancelación y vigencia',
        detail: 'Indica horas mínimas de aviso para cancelar/reprogramar y vigencia del paquete.',
        step: 2,
      };
    case 'venta_acompanamiento_deshabilitada':
      return {
        id: 'venta_acomp',
        title: 'Activación comercial pendiente en este entorno',
        detail: 'El módulo de venta de acompañamientos está apagado en la configuración del servidor.',
        step: 3,
      };
    default:
      if (String(code || '').startsWith('oferta_')) {
        return {
          id: 'oferta',
          title: 'Habilitar la disponibilidad de la oferta',
          detail: 'La oferta actual figura pausada, agotada o retirada; cámbiala a disponible.',
          step: 3,
        };
      }
      return {
        id: String(code || 'pendiente'),
        title: 'Revisar configuración pendiente',
        detail: 'Verifica los campos requeridos antes de publicar.',
        step: 1,
      };
  }
}

/**
 * Traduce readiness + contexto del recurso a una lista clara para "¿Qué falta para publicar?".
 */
export function translateReadinessToChecklist(readiness, context = {}) {
  const tipo = String(context.tipoRecurso || '').trim();
  const blockers = Array.isArray(readiness?.blockers) ? readiness.blockers : [];
  const blockerSet = new Set(blockers);

  const items = [];
  items.push({
    id: 'licencia',
    done: !blockerSet.has('licencia_no_definida') && !(tipo === 'acompanamiento' && blockerSet.has('acompanamiento_definicion_incompleta')),
    title: tipo === 'acompanamiento' ? 'Descripción, licencia y alcance del servicio' : 'Descripción y licencia de uso',
    detail: blockerSet.has('acompanamiento_definicion_incompleta')
      ? humanizeBlocker('acompanamiento_definicion_incompleta').detail
      : blockerSet.has('licencia_no_definida')
        ? humanizeBlocker('licencia_no_definida').detail
        : 'Listo.',
    step: 1,
  });

  if (tipo === 'acompanamiento') {
    const missingSpec =
      blockerSet.has('acompanamiento_sin_especialista_habilitado') ||
      blockerSet.has('acompanamiento_sin_capacidad_operativa') ||
      blockerSet.has('acompanamiento_sin_responsable') ||
      blockerSet.has('acompanamiento_sin_politica_servicio');
    const firstMissing = [
      'acompanamiento_sin_especialista_habilitado',
      'acompanamiento_sin_capacidad_operativa',
      'acompanamiento_sin_responsable',
      'acompanamiento_sin_politica_servicio',
    ].find((b) => blockerSet.has(b));
    items.push({
      id: 'acomp_esp',
      done: !missingSpec,
      title: 'Especialista activo, capacidad y reglas de servicio',
      detail: firstMissing ? humanizeBlocker(firstMissing).detail : 'Especialista habilitado y reglas listas.',
      step: 2,
    });
  }

  if (['curso', 'programa_ruta'].includes(tipo) && typeof context.courseStructureOk === 'boolean') {
    items.push({
      id: 'lecciones_incompletas',
      done: context.courseStructureOk,
      title: 'Lecciones completas (4 estaciones mínimas)',
      detail: context.courseStructureOk
        ? 'Todas las lecciones tienen introducción, cápsula, verificación y reto.'
        : context.courseStructureSummary || 'Revisa el currículo del curso y completa las estaciones faltantes.',
      step: 2,
    });
  } else if (typeof context.resourceStructureOk === 'boolean') {
    items.push({
      id: 'estructura_recurso',
      done: context.resourceStructureOk,
      title: 'Secciones mínimas de contenido completas',
      detail: context.resourceStructureOk
        ? 'Todas las secciones obligatorias de este recurso están listas.'
        : context.resourceStructureSummary || 'Completa las secciones obligatorias en el paso 2.',
      step: 2,
    });
  }

  const versionOk = !blockerSet.has('sin_version_vigente_publicada');
  items.push({
    id: 'version',
    done: versionOk,
    title: 'Versión inicial activa',
    detail: versionOk ? 'Versión vigente publicada.' : humanizeBlocker('sin_version_vigente_publicada').detail,
    step: 2,
  });

  if (['guia', 'protocolo', 'formato', 'plano', 'kit_tecnico'].includes(tipo) || context.modalidad === 'descargable') {
    const assetOk = !blockerSet.has('sin_activos_privados_reales');
    items.push({
      id: 'archivo',
      done: assetOk,
      title: 'Archivo principal cargado',
      detail: assetOk ? 'Archivo obligatorio listo para entregar.' : humanizeBlocker('sin_activos_privados_reales').detail,
      step: 2,
    });
  }

  if (['taller', 'evento', 'actividad'].includes(tipo)) {
    const edOk = !blockerSet.has('sin_ediciones_abiertas');
    items.push({
      id: 'edicion',
      done: edOk,
      title: 'Fecha, horario y cupos abiertos',
      detail: edOk ? 'Edición abierta para inscripciones.' : humanizeBlocker('sin_ediciones_abiertas').detail,
      step: 2,
    });
  }

  const offerBlocker = blockers.find((b) =>
    ['sin_oferta_comercial', 'preventa_deshabilitada_v1', 'politica_version_no_definida', 'venta_acompanamiento_deshabilitada'].includes(b) ||
    b.startsWith('oferta_'),
  );
  items.push({
    id: 'oferta',
    done: !offerBlocker,
    title: 'Precio o acceso gratuito configurado',
    detail: offerBlocker ? humanizeBlocker(offerBlocker).detail : 'Oferta disponible.',
    step: 3,
  });

  const pubOk = !blockerSet.has('recurso_no_publicado');
  items.push({
    id: 'publicacion',
    done: pubOk,
    title: 'Revisión y publicación activa',
    detail: pubOk ? 'Visible en el catálogo público.' : humanizeBlocker('recurso_no_publicado').detail,
    step: 4,
  });

  const pending = items.filter((it) => !it.done);
  return {
    readyToPublish: pending.length === 0 || (pending.length === 1 && pending[0].id === 'publicacion'),
    isPublishedAndReady: Boolean(readiness?.eligible) && pending.length === 0,
    completedCount: items.length - pending.length,
    totalCount: items.length,
    nextStep: pending[0]?.step || 4,
    nextAction: pending[0] || { id: 'ok', done: true, title: 'Publicado y completo', detail: 'Todo listo.', step: 4 },
    items,
  };
}

/**
 * Construye la cola accionable de "Mi trabajo" según rol y estado real del catálogo.
 */
export function buildOperatorWorkQueue({
  operatorSession,
  recursos = [],
  entregasPendientes = 0,
  expedientesActivos = 0,
} = {}) {
  if (!operatorSession) return [];
  const queue = [];
  const canCreateOrEdit = hasOperatorCapability(operatorSession, GOVERNANCE_CAPABILITIES.EDIT_RESOURCE_DRAFT);
  const canReviewTech = hasOperatorCapability(operatorSession, GOVERNANCE_CAPABILITIES.APPROVE_TECHNICAL_REVIEW);
  const canReviewEd = hasOperatorCapability(operatorSession, GOVERNANCE_CAPABILITIES.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH);
  const canOperate = hasOperatorCapability(operatorSession, GOVERNANCE_CAPABILITIES.OPERATE_EDITIONS);
  const canOperateAcomp = hasOperatorCapability(operatorSession, GOVERNANCE_CAPABILITIES.OPERATE_OWN_ACOMPANAMIENTOS);

  const list = Array.isArray(recursos) ? recursos : [];
  const enRevTec = list.filter((r) => r?.estado_editorial === 'revision_tecnica').length;
  const enRevEd = list.filter((r) => r?.estado_editorial === 'revision_editorial').length;
  const borradores = list.filter((r) => !r?.estado_editorial || r.estado_editorial === 'borrador').length;

  if (canReviewTech && enRevTec > 0) {
    queue.push({
      id: 'rev_tecnica',
      tone: 'warning',
      count: enRevTec,
      title: `${enRevTec} ${enRevTec === 1 ? 'contenido espera' : 'contenidos esperan'} revisión técnica`,
      detail: 'Valida precisión técnica y seguridad antes de pasar a revisión pedagógica.',
      ctaLabel: 'Ir a revisiones',
      href: '/operacion/gobernanza?estado=revision_tecnica',
    });
  }

  if (canReviewEd && enRevEd > 0) {
    queue.push({
      id: 'rev_editorial',
      tone: 'info',
      count: enRevEd,
      title: `${enRevEd} ${enRevEd === 1 ? 'contenido listo' : 'contenidos listos'} para publicar`,
      detail: 'Completa el checklist de calidad educativa y autoriza su publicación.',
      ctaLabel: 'Revisar y publicar',
      href: '/operacion/gobernanza?estado=revision_editorial',
    });
  }

  if (canCreateOrEdit && borradores > 0) {
    queue.push({
      id: 'borradores',
      tone: 'neutral',
      count: borradores,
      title: `${borradores} ${borradores === 1 ? 'borrador en preparación' : 'borradores en preparación'}`,
      detail: 'Completa descripción, entregable o precio y envíalos a revisión.',
      ctaLabel: 'Ver borradores',
      href: '/operacion/recursos?estado=borrador',
    });
  }

  if (operatorSession.canReviewEvidencias && entregasPendientes > 0) {
    queue.push({
      id: 'entregas',
      tone: 'warning',
      count: entregasPendientes,
      title: `${entregasPendientes} ${entregasPendientes === 1 ? 'entrega práctica por evaluar' : 'entregas prácticas por evaluar'}`,
      detail: 'Califica evidencias enviadas por estudiantes y da retroalimentación.',
      ctaLabel: 'Evaluar entregas',
      href: '/operacion/entregas',
    });
  }

  if ((canOperate || canOperateAcomp) && expedientesActivos > 0) {
    queue.push({
      id: 'acompanamientos',
      tone: 'info',
      count: expedientesActivos,
      title: `${expedientesActivos} ${expedientesActivos === 1 ? 'acompañamiento activo' : 'acompañamientos activos'}`,
      detail: 'Consulta sesiones programadas, sala virtual y notas de seguimiento.',
      ctaLabel: 'Ver acompañamientos',
      href: '/operacion/acompanamientos',
    });
  }

  if (canOperate) {
    queue.push({
      id: 'asistencia',
      tone: 'success',
      count: null,
      title: 'Control de asistencia para talleres y sesiones',
      detail: 'Registra ingresos presenciales por código QR o listado por cohorte.',
      ctaLabel: 'Abrir Asistencia QR',
      href: '/operacion/asistencia',
    });
  }

  if (queue.length === 0 && canCreateOrEdit) {
    queue.push({
      id: 'nuevo',
      tone: 'success',
      count: null,
      title: 'Todo al día en tu bandeja',
      detail: 'Crea un nuevo curso, guía descargable, taller o servicio de acompañamiento.',
      ctaLabel: '+ Crear contenido',
      href: '/operacion/nuevo',
    });
  }

  return queue;
}
