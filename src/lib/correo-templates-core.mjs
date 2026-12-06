function cleanStr(val) {
  return String(val ?? '').trim();
}

export function buildFormacionNotificationTemplate({
  eventType,
  data = {},
  appUrl = 'https://formacion.iwage.co',
} = {}) {
  const baseUrl = cleanStr(appUrl || 'https://formacion.iwage.co').replace(/\/+$/, '');
  const to = cleanStr(data?.email).toLowerCase();
  if (!to || !to.includes('@')) {
    return { skip: true, reason: 'missing_recipient_email' };
  }

  const nombre = cleanStr(data?.nombre) || 'Estudiante';
  const progTitulo = cleanStr(data?.programaTitulo || data?.programaSlug || 'tu formación');
  const leccionTitulo = cleanStr(data?.leccionTitulo || '');

  switch (eventType) {
    case 'entrega.revisada': {
      const aprobada = data?.estadoRevision === 'aprobada';
      const feedback = cleanStr(data?.feedbackInstructor);
      const ctaPath = data?.programaSlug ? `/mi-aprendizaje/proyectos` : '/mi-aprendizaje';
      return {
        skip: false,
        to,
        subject: aprobada
          ? `Entrega práctica aprobada${leccionTitulo ? `: ${leccionTitulo}` : ''}`
          : `Ajustes sugeridos en tu entrega práctica${leccionTitulo ? `: ${leccionTitulo}` : ''}`,
        heading: aprobada ? '¡Tu entrega práctica fue aprobada!' : 'Tu entrega tiene observaciones para ajustar',
        paragraphs: [
          `Hola ${nombre}, revisamos tu práctica${leccionTitulo ? ` de la lección "${leccionTitulo}"` : ''}.`,
          feedback ? `Comentarios del facilitador: ${feedback}` : 'Ya puedes consultar el detalle completo de tu evaluación en el portal.',
        ],
        ctaLabel: aprobada ? 'Ver portafolio e insignias' : 'Revisar observaciones',
        ctaUrl: `${baseUrl}${ctaPath}`,
      };
    }

    case 'programa.completado':
      return {
        skip: false,
        to,
        subject: `¡Completaste ${progTitulo}!`,
        heading: 'Recorrido completado',
        paragraphs: [
          `Hola ${nombre}, alcanzaste el 100% de las lecciones de ${progTitulo}.`,
          'Revisa si tienes entregas prácticas o insignias verificables listas en tu perfil.',
        ],
        ctaLabel: 'Ir a Mi Aprendizaje',
        ctaUrl: `${baseUrl}/mi-aprendizaje`,
      };

    case 'certificado.emitido': {
      const codigo = cleanStr(data?.codigoVerificacion || data?.codigo || '');
      return {
        skip: false,
        to,
        subject: `Certificado verificado emitido${progTitulo ? `: ${progTitulo}` : ''}`,
        heading: 'Tu certificado ya está disponible',
        paragraphs: [
          `Hola ${nombre}, tu certificado${codigo ? ` (${codigo})` : ''} fue emitido correctamente.`,
          'Puedes descargarlo en PDF o compartir su enlace oficial de verificación QR.',
        ],
        ctaLabel: 'Verificar certificado',
        ctaUrl: codigo ? `${baseUrl}/verificar/${encodeURIComponent(codigo)}` : `${baseUrl}/mi-aprendizaje`,
      };
    }

    case 'insignia.emitida': {
      const nombreInsignia = cleanStr(data?.nombreInsignia || 'Insignia verificable');
      const codigo = cleanStr(data?.codigoVerificacion || '');
      return {
        skip: false,
        to,
        subject: `Nueva insignia verificable obtenida: ${nombreInsignia}`,
        heading: `Obtuviste "${nombreInsignia}"`,
        paragraphs: [
          `Hola ${nombre}, tu práctica verificada activó una nueva insignia${codigo ? ` (${codigo})` : ''}.`,
          'Por privacidad nace oculta al público; desde Mis Proyectos puedes activar su QR público cuando quieras compartirla.',
        ],
        ctaLabel: 'Ver mis insignias',
        ctaUrl: `${baseUrl}/mi-aprendizaje/proyectos#insignias`,
      };
    }

    case 'encuentro.recordatorio_24h': {
      const edicionTitulo = cleanStr(data?.edicionTitulo || progTitulo);
      const horario = cleanStr(data?.horarioTexto || data?.fechaInicio || '');
      const ubicacion = cleanStr(data?.ubicacion || '');
      return {
        skip: false,
        to,
        subject: `Recordatorio (24 h): ${edicionTitulo}`,
        heading: `Tu encuentro es mañana: ${edicionTitulo}`,
        paragraphs: [
          `Hola ${nombre}, te recordamos tu próximo encuentro formativo.`,
          horario ? `Horario: ${horario}` : null,
          ubicacion ? `Ubicación / enlace: ${ubicacion}` : null,
          'Ten a mano tu pase QR desde la sección de Agenda en el portal.',
        ].filter(Boolean),
        ctaLabel: 'Abrir agenda y pase QR',
        ctaUrl: `${baseUrl}/mi-aprendizaje/agenda`,
      };
    }

    case 'seguimiento.recordatorio': {
      const proyectoTitulo = cleanStr(data?.proyectoTitulo || 'tu proyecto aplicado');
      const dia = Number(data?.dia || 30);
      return {
        skip: false,
        to,
        subject: `Seguimiento práctico a ${dia} días: ${proyectoTitulo}`,
        heading: `¿Cómo va "${proyectoTitulo}" a los ${dia} días?`,
        paragraphs: [
          `Hola ${nombre}, llegó la ventana de seguimiento de ${dia} días para tu proyecto aplicado.`,
          'Tómate un par de minutos para registrar qué funcionó en campo o taller, qué ajustaste y si necesitas apoyo.',
        ],
        ctaLabel: 'Registrar seguimiento',
        ctaUrl: `${baseUrl}/mi-aprendizaje/proyectos`,
      };
    }

    case 'entrega.enviada':
      return { skip: true, reason: 'no_student_email_needed_on_submit' };

    case 'asistencia.confirmada':
      return {
        skip: false,
        to,
        subject: 'Asistencia confirmada en tu formación',
        heading: 'Asistencia registrada ✓',
        paragraphs: [
          `Hola ${nombre}, confirmamos tu asistencia${edicionTituloFallback(data)}.`,
          'Puedes continuar con los recursos y retos prácticos desde tu aula.',
        ],
        ctaLabel: 'Ir a Mi Aprendizaje',
        ctaUrl: `${baseUrl}/mi-aprendizaje`,
      };

    case 'matricula.activada':
      return {
        skip: false,
        to,
        subject: `Acceso habilitado: ${progTitulo}`,
        heading: 'Tu acceso ya está activo',
        paragraphs: [
          `Hola ${nombre}, ya tienes acceso completo a ${progTitulo}.`,
        ],
        ctaLabel: 'Comenzar ahora',
        ctaUrl: `${baseUrl}/mi-aprendizaje`,
      };

    case 'matricula.revocada':
      return {
        skip: false,
        to,
        subject: `Actualización de acceso: ${progTitulo}`,
        heading: 'Estado de acceso actualizado',
        paragraphs: [
          `Hola ${nombre}, te informamos que el acceso asociado a ${progTitulo} fue cerrado o revocado.`,
          'Si tienes dudas, responde a este mensaje o comunícate con nuestro equipo.',
        ],
        ctaLabel: 'Ir al portal',
        ctaUrl: `${baseUrl}/mi-aprendizaje`,
      };

    default:
      return { skip: true, reason: 'unsupported_event_type' };
  }
}

function edicionTituloFallback(data) {
  const ed = cleanStr(data?.edicionTitulo || data?.programaTitulo || '');
  return ed ? ` en ${ed}` : '';
}
