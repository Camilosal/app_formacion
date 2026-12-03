export const SECTION_HELP = {
  panel_operativo: {
    title: 'Panel Operativo de Formación',
    summary:
      'Centro de control diario para operar cursos, verificar asistencia en campo/talleres, revisar entregas prácticas, emitir certificados y sincronizar cupos con Reservas Hub.',
    steps: [
      'Usa "Estudio de Cursos" para crear programas, armar módulos/lecciones, editar bloques sin JSON y gestionar cohortes.',
      'Usa "Asistencia QR" al inicio de un taller presencial para escanear o digitar el código MAT-... del asistente.',
      'Usa "Entregas prácticas" para aprobar evidencias subidas por los estudiantes desde el aula.',
      'Ejecuta "Sync → Reservas" tras publicar nuevos talleres pagos para habilitar cupos y checkout en Wompi.',
    ],
    tips: [
      'Todas las variables y tarjetas KPI de esta barra tienen tooltip informativo al pasar el puntero.',
      'El botón "Strapi Admin ↗" abre el CMS técnico en caso de necesitar ajustes de auditoría avanzada.',
    ],
    variables: [
      { name: 'Marcas Hub', desc: 'Las 9 marcas del ecosistema (6 Iwagé, App IwaGranja, Espacios Plus y Marca Personal).' },
      { name: 'Eventos Inbox', desc: 'Cola idempotente de eventos recibidos vía HMAC desde app_reservas y App IwaGranja.' },
    ],
  },
  catalogo_cursos: {
    title: 'Estudio y Catálogo de Cursos',
    summary:
      'Vista unificada de todos los cursos del Hub (publicados en vitrina y borradores internos) para crear nuevos programas o abrir cualquier curso en su Estudio.',
    steps: [
      'Filtra en tiempo real por título/slug, marca del Hub, modalidad o estado (Publicado vs Solo borrador).',
      'Haz clic en "+ Nuevo Curso" para crear un programa en borrador o publicado; el slug URL se sugiere automáticamente.',
      'Pulsa "Estudio →" en cualquier fila para configurar su ficha, currículo, ediciones y alumnos.',
    ],
    tips: [
      'Crea cursos nuevos en estado "Borrador" mientras terminas de armar módulos y lecciones; como operador podrás previsualizarlos antes de publicar.',
    ],
    variables: [
      { name: 'Slug URL', desc: 'Identificador único de la ruta pública (/p/<slug>). No debe repetirse entre programas.' },
      { name: 'Nivel de acceso (L0–L5)', desc: 'Clasificación del nivel dentro de la escalera pedagógica del Hub (desde L0 esencial hasta L5 cohorte).' },
    ],
  },
  tab_ficha: {
    title: 'Pestaña 1 · Ficha Maestra y Reglas de Certificación',
    summary:
      'Define la identidad comercial, vitrina pública, precio COP y las condiciones exactas que exige el sistema para emitir un certificado verificable.',
    steps: [
      'Ajusta título, subtítulo, descripciones y portada (máx. 5 MB) para cómo aparecerá el curso en /explorar y /p/<slug>.',
      'Activa "Requiere pago previo" si el curso se cobra mediante Wompi en app_reservas y define su precio en COP.',
      'Configura las "Reglas visuales de Certificación": progreso mínimo (%), asistencia presencial obligatoria y/o entrega práctica aprobada.',
      'Elige "Publicado en portal" cuando esté listo y pulsa "Guardar Ficha del Curso".',
    ],
    tips: [
      'Si cambias el slug de un curso ya publicado, recuerda actualizar cualquier enlace externo o campaña que apuntaba al slug anterior.',
    ],
    variables: [
      { name: 'reglas_certificado_json', desc: 'Se construye visualmente con minProgresoPct, requiereAsistencia y requierePracticaAprobada.' },
      { name: 'reservas_recurso_slug', desc: 'Enlace técnico con recursos_reservables en app_reservas. Déjalo vacío para resolución automática.' },
    ],
  },
  tab_curriculo: {
    title: 'Pestaña 2 · Estructura Curricular e Importador Markdown',
    summary:
      'Organiza el temario del curso en Módulos y Lecciones ordenadas, controla qué lecciones sirven como vista previa gratuita o importa un curso entero desde Markdown.',
    steps: [
      'Crea módulos con "+ Nuevo Módulo" y usa ↑ / ↓ para definir el orden exacto que verá el alumno.',
      'Dentro de cada módulo agrega lecciones; el orden y la marca "Preview" se reflejan al instante en /p/<slug>.',
      'Pulsa "Editar bloques" en cualquier lección para diseñar su contenido interno (texto, video, checklist, quiz, descargables, 10 pasos).',
      'Si ya tienes un guion en texto, abre "Importar desde Markdown (.md)", valida con "Previsualizar (Dry-run)" e importa módulos, lecciones y bloques en un solo paso.',
    ],
    tips: [
      'Usa "Vista previa ↗" en una lección para probarla como operador en /aula incluso si el curso todavía está en borrador.',
    ],
    variables: [
      { name: 'orden', desc: 'Posición numérica consecutiva (1..N) que determina la navegación Anterior / Siguiente en el aula.' },
      { name: 'es_preview_gratis', desc: 'Permite abrir la lección sin estar matriculado ni autenticado, ideal como lección gancho en vitrina.' },
    ],
  },
  tab_ediciones: {
    title: 'Pestaña 3 · Ediciones / Cohortes y Sincronización con app_reservas',
    summary:
      'Gestiona fechas, cupos, sedes e instructores para talleres presenciales o cohortes híbridas, manteniendo sincronizados los horarios disponibles con el checkout Wompi.',
    steps: [
      'Crea una edición con "+ Nueva Edición / Cohorte" indicando un código único (ej. MELI-2026-12), cupo máximo y fechas.',
      'Marca "Sincronizar con Reservas Hub al crear" o usa el botón "Sync → Reservas" para generar/actualizar franjas de cupo en app_reservas.',
      'Pulsa "Ver cupos en vivo" para comprobar las franjas reales que verán los compradores en /p/<slug>.',
    ],
    tips: [
      'Cambia el estado a "llena", "en_curso", "finalizada" o "cancelada" cuando cierre la cohorte para ocultarla del checkout activo.',
    ],
    variables: [
      { name: 'codigo', desc: 'Código único de cohorte en MAYÚSCULAS (ej. MELI-2026-12). Se usa como sufijo automático del recurso en Reservas.' },
      { name: 'reservas_aliado_id', desc: 'Identificador opcional del aliado en Reservas cuando el taller se liquida a nombre de un anfitrión tercero.' },
    ],
  },
  tab_estudiantes: {
    title: 'Pestaña 4 · Libro de Calificaciones, Entregas y Certificación en Lote',
    summary:
      'Supervisa el avance académico de cada participante del curso, confirma asistencia presencial, aprueba evidencias prácticas y emite certificados con código QR verificable.',
    steps: [
      'Filtra por edición o busca por nombre, correo o código MAT-...; usa "+ Matricular / Becar alumno" para dar acceso manual.',
      'Usa "Check-in 1-clic" en talleres presenciales para registrar la asistencia de un participante sin escanear su QR.',
      'Revisa entregas pendientes directamente en la tabla pulsando "Aprobar" o "Ajustes".',
      'Cuando haya alumnos que cumplan las reglas del curso, pulsa "Emitir certificados a elegibles" para generar todos los PDF en lote.',
    ],
    tips: [
      'La emisión masiva es idempotente: nunca duplica certificados ya emitidos y detalla el motivo exacto de quien aún no cumple algún requisito.',
    ],
    variables: [
      { name: 'progresoPct', desc: 'Porcentaje de lecciones marcadas como completadas sobre el total publicado en el curso.' },
      { name: 'mejorQuizScore', desc: 'Puntaje más alto (0–100%) obtenido por el alumno en evaluaciones de la lección.' },
    ],
  },
  constructor_bloques: {
    title: 'Constructor Visual de Bloques de Lección (Dynamic Zone)',
    summary:
      'Arma el contenido pedagógico completo de una lección combinando cualquiera de los 7 componentes visuales, reordenándolos con ↑ / ↓ y guardando en Strapi sin tocar JSON.',
    steps: [
      'Elige el tipo de bloque en la paleta superior (+ Texto enriquecido, Video, Checklist, Quiz, Descargable, 10 Pasos o Referencia).',
      'En bloques de Texto enriquecido usa el editor visual WYSIWYG para aplicar títulos, negritas, listas, enlaces, cajas destacadas, tablas o subir imágenes directamente a Strapi.',
      'En bloques de Video puedes pegar la URL completa de YouTube, Vimeo, Bunny o Cloudflare Stream: el sistema extrae el ID automáticamente.',
      'En bloques Descargables sube el archivo directamente (máx. 15 MB) y decide si exige matrícula activa.',
      'Pulsa "Guardar bloques en Strapi" arriba a la derecha cuando termines y comprueba el resultado en "Vista previa Aula ↗".',
    ],
    tips: [
      'Si el indicador "Cambios sin guardar" aparece en ámbar, guarda antes de cerrar o cambiar de lección.',
    ],
    variables: [
      { name: '__component', desc: 'Tipo de bloque del Dynamic Zone de Strapi v5 (7 esquemas validados en backend).' },
      { name: 'requiere_matricula', desc: 'Activa ACL estricta en /api/descargas para impedir descargas sin matrícula vigente.' },
    ],
  },
  asistencia_qr: {
    title: 'Check-in de Asistencia Presencial (QR / Código)',
    summary:
      'Valida la entrada de participantes el día del taller o evento presencial, habilitando su requisito de asistencia para certificación.',
    steps: [
      'Escanea con lector QR/cámara el token QR-... del estudiante o escribe su código de matrícula MAT-2026-...',
      'Pulsa "Confirmar asistencia": el sistema valida que la matrícula esté activa, guarda timestamp y notifica al CRM/n8n.',
    ],
    tips: [
      'Si escaneas el mismo QR dos veces por accidente, el sistema es idempotente e informa que la asistencia ya estaba registrada.',
    ],
    variables: [
      { name: 'qrToken', desc: 'Token único generado al activar la matrícula y enviado en el correo de bienvenida.' },
      { name: 'asistencia_confirmada_at', desc: 'Fecha/hora ISO de confirmación que desbloquea certificados con requiereAsistencia=true.' },
    ],
  },
  matriculas_global: {
    title: 'Matrículas, Becas y Certificados (Vista Global)',
    summary:
      'Otorga accesos manuales/becas a cualquier programa publicado, revisa los últimos webhooks HMAC recibidos y emite certificados puntuales.',
    steps: [
      'Usa "Alta manual / Beca" para matricular gratis a un usuario existente o nuevo y enviarle acceso sin contraseña por correo.',
      'Revisa la tabla de matrículas activas y pulsa "Emitir" cuando un estudiante cumpla las reglas del programa.',
      'Consulta "Últimos eventos Inbox HMAC" para auditar pagos confirmados desde Wompi / app_reservas o suscripciones IwaGranja.',
    ],
    tips: [
      'Para gestionar becas, asistencia y entregas enfocadas en un solo curso, puedes usar la Pestaña 4 dentro de /operacion/cursos/<slug>.',
    ],
    variables: [
      { name: 'origenActivacion', desc: 'Las becas manuales quedan trazadas con origen beca_admin y código único MAT-....' },
      { name: 'event_id', desc: 'Identificador único de idempotencia del webhook en eventos_inbox.' },
    ],
  },
  entregas_global: {
    title: 'Revisión Global de Entregas Prácticas',
    summary:
      'Bandeja transversal con todas las evidencias de campo, fotos, documentos o enlaces enviados por los estudiantes desde cualquier aula.',
    steps: [
      'Revisa el texto de observación del alumno, abre su archivo adjunto o enlace externo de campo.',
      'Escribe una retroalimentación constructiva opcional en el campo de texto.',
      'Pulsa "Aprobar" (bloquea edición posterior del alumno y habilita certificado) o "Solicitar ajustes" (permite reenvío).',
    ],
    tips: [
      'Cada revisión dispara automáticamente el evento entrega.revisada hacia n8n/CRM con la nota del instructor.',
    ],
    variables: [
      { name: 'estado_revision', desc: 'Estados válidos en Strapi: pendiente, aprobada o ajustes_solicitados.' },
      { name: 'external_practice_ref', desc: 'Enlace o referencia hacia un registro real en App IwaGranja u otra herramienta.' },
    ],
  },
};

export const FIELD_HELP = {
  // Panel operativo global
  op_sidebar_toggle: {
    title: 'Barra lateral operativa colapsable',
    text: 'Organiza todas las acciones por etapas y roles (Creación, Edición, Divulgación, Seguimiento y Certificación). Puedes colapsarla a iconos para ganar ancho de edición.',
  },
  nav_nuevo_curso: {
    title: 'Crear nuevo curso / programa',
    text: 'Abre el catálogo de cursos con el formulario de alta rápida listo para crear un programa en borrador o publicado.',
  },
  nav_estudio_cursos: {
    title: 'Estudio y Catálogo de Cursos',
    text: 'Abre el gestor completo para crear programas, editar ficha, armar módulos/lecciones, diseñar bloques, sincronizar ediciones y emitir certificados.',
  },
  nav_asistencia_qr: {
    title: 'Check-in de Asistencia QR',
    text: 'Pantalla rápida para registrar la asistencia presencial escaneando el código QR o digitando MAT-....',
  },
  nav_matriculas: {
    title: 'Matrículas y Becas globales',
    text: 'Permite activar becas manuales en cualquier programa publicado, ver últimas inscripciones y auditar el Inbox HMAC.',
  },
  nav_entregas: {
    title: 'Entregas Prácticas',
    text: 'Bandeja para aprobar o pedir ajustes a las evidencias y archivos subidos desde el aula.',
  },
  sync_reservas_global: {
    title: 'Sincronización masiva → app_reservas',
    text: 'Recorre todos los programas publicados que requieren pago o son presenciales y sincroniza su recurso y franjas horarias en app_reservas.',
    example: 'Omite automáticamente cursos gratuitos asíncronos.',
  },
  kpi_marcas: {
    title: 'Variable: Marcas Hub',
    text: 'Cantidad de marcas publicadas en Strapi (marcas-origen) con tema visual y vitrina propia en /marca/<slug>.',
  },
  kpi_programas: {
    title: 'Variable: Programas publicados',
    text: 'Total de programas formativos con status=published visibles en el catálogo /explorar.',
  },
  kpi_matriculas: {
    title: 'Variable: Matrículas',
    text: 'Registros totales de inscripción (pagadas vía Wompi, gratuitas, becas manuales o suscripción IwaGranja).',
  },

  // Ficha maestra programa
  prog_titulo: {
    title: 'Título del curso (titulo)',
    text: 'Nombre principal visible en el catálogo, tarjetas de marca, checkout Wompi y encabezados del certificado PDF.',
    example: 'Taller Práctico de Meliponicultura Básica',
  },
  prog_slug: {
    title: 'Slug URL (slug)',
    text: 'Identificador único para la URL pública (/p/<slug>) y el aula (/aula/<slug>/...). Solo admite minúsculas, números y guiones.',
    example: 'taller-meliponicultura-basica',
  },
  prog_subtitulo: {
    title: 'Subtítulo / Promesa (subtitulo)',
    text: 'Frase corta debajo del título en la vitrina pública que resume el resultado principal del programa.',
  },
  prog_marca: {
    title: 'Marca origen (marca)',
    text: 'Asocia el curso a una de las 9 marcas del Hub para heredar su paleta de colores y mostrar su sello de autoría.',
  },
  prog_categoria: {
    title: 'Categoría temática del Marketplace (categoriaSlug)',
    text: 'Define la categoría temática principal bajo la cual aparece el programa en la pantalla de Inicio y en el catálogo /explorar. Si se deja en Automática, se clasifica por tema y contenido.',
  },
  prog_modalidad: {
    title: 'Modalidad pedagógica (modalidad)',
    text: 'Define si requiere selección de fecha/cupo presencial en checkout (taller_presencial / cohorte_hibrida) o acceso digital inmediato.',
  },
  prog_nivel: {
    title: 'Nivel técnico (nivel)',
    text: 'Etiqueta informativa en la vitrina pública: basico, intermedio, avanzado o todos.',
  },
  prog_nivel_acceso: {
    title: 'Nivel de acceso Hub (nivel_acceso)',
    text: 'Clasifica el contenido en la arquitectura L0–L5 del ecosistema (desde cápsulas gratuitas L0/L1 hasta cohortes L5).',
  },
  prog_desc_corta: {
    title: 'Descripción corta (descripcion_corta)',
    text: 'Resumen breve usado en tarjetas del catálogo, buscador y meta description SEO de la vitrina.',
  },
  prog_desc: {
    title: 'Descripción detallada (descripcion)',
    text: 'Explicación completa mostrada en la sección "Sobre este programa" de /p/<slug>. Admite párrafos y formato Markdown.',
  },
  prog_portada: {
    title: 'Imagen de portada (portada)',
    text: 'Imagen destacada del programa (JPG, PNG, WEBP o AVIF, máximo 5 MB). Se sube automáticamente a Strapi Media.',
  },
  prog_vitrina: {
    title: 'URL vitrina origen (url_vitrina_origen)',
    text: 'Enlace opcional hacia la página informativa original dentro de iwage.co, espacios.plus o camilosaldarriaga.com.',
    example: 'https://iwage.co/meliponas/taller',
  },
  prog_recurso: {
    title: 'Slug recurso en Reservas (reservas_recurso_slug)',
    text: 'Sobrescribe el slug usado en app_reservas para este programa base. Déjalo vacío para que se calcule automáticamente.',
    example: 'frm-curso-riego-ladera',
  },
  prog_requiere_pago: {
    title: 'Requiere pago previo (requiere_pago)',
    text: 'Si se activa, /p/<slug> muestra el formulario de checkout con Wompi; si está desactivado, permite inscripción gratuita inmediata.',
  },
  prog_precio: {
    title: 'Precio COP (precio_cop)',
    text: 'Valor en pesos colombianos (sin puntos ni signos). Obligatorio y mayor a 0 cuando el curso requiere pago.',
    example: '180000',
  },
  prog_certificable: {
    title: 'Emite certificado verificable (certificable)',
    text: 'Habilita la emisión de certificado PDF con código QR único HUB-CERT-... y página de verificación pública.',
  },
  prog_horas: {
    title: 'Horas certificadas (horas_certificadas)',
    text: 'Intensidad horaria impresa en el PDF del certificado oficial y usada para calcular duración en Reservas.',
    example: '8',
  },
  prog_min_progreso: {
    title: 'Progreso mínimo requerido (minProgresoPct)',
    text: 'Porcentaje mínimo (0–100%) de lecciones marcadas como completadas que debe alcanzar el estudiante para ser elegible.',
    example: '80% (permite margen de 1 lección opcional) o 100%',
  },
  prog_req_asistencia: {
    title: 'Exigir asistencia presencial (requiereAsistencia)',
    text: 'Si está activo, el sistema bloquea la emisión del certificado hasta que la matrícula tenga check-in QR o manual confirmado.',
  },
  prog_req_practica: {
    title: 'Exigir entrega práctica aprobada (requierePracticaAprobada)',
    text: 'Si está activo, exige que el alumno haya subido al menos una evidencia práctica y un instructor la haya marcado como "aprobada".',
  },
  prog_estado: {
    title: 'Estado de publicación (draft vs published)',
    text: '"Publicado en portal" hace visible el curso a todo el público; "Guardar como borrador" lo oculta manteniendo acceso de vista previa para operadores.',
  },

  // Currículo e importador MD
  mod_titulo: {
    title: 'Título del módulo (titulo)',
    text: 'Agrupación temática principal visible en la vitrina y en la barra lateral izquierda del aula.',
  },
  mod_descripcion: {
    title: 'Descripción del módulo (descripcion)',
    text: 'Subtítulo explicativo opcional sobre el objetivo de aprendizaje del módulo.',
  },
  lec_titulo: {
    title: 'Título de la lección (titulo)',
    text: 'Nombre visible de la unidad dentro del módulo y en los botones de navegación Anterior / Siguiente.',
  },
  lec_slug: {
    title: 'Slug URL de la lección (slug)',
    text: 'Segmento único de la ruta /aula/<programa>/<leccion>. Se sugiere automáticamente al escribir el título.',
    example: 'diagnostico-inicial-colmena',
  },
  lec_duracion: {
    title: 'Duración estimada (duracion_minutos)',
    text: 'Tiempo aproximado de estudio en minutos mostrado al estudiante antes de abrir la lección.',
  },
  lec_preview: {
    title: 'Vista previa gratuita (es_preview_gratis)',
    text: 'Permite que cualquier visitante no matriculado abra esta lección como demostración desde la ficha pública del curso.',
  },
  lec_nivel_acceso: {
    title: 'Nivel de acceso de la lección',
    text: 'Etiqueta L0–L5 heredada o específica para trazabilidad dentro de la ruta de aprendizaje.',
  },
  importador_md: {
    title: 'Importador de Curso Markdown',
    text: 'Convierte un guion Markdown con ## Módulo, ### Lección (15 min) [preview], Video:, Referencia:, - [ ] checklist y :::quiz en estructura real dentro de Strapi.',
    example: 'Usa "Previsualizar (Dry-run)" primero para validar conteos sin modificar la base de datos.',
  },

  // Constructor de bloques
  bloque_texto_titulo: {
    title: 'Título del bloque de texto',
    text: 'Encabezado opcional de esta tarjeta de lectura dentro de la lección.',
  },
  bloque_texto_contenido: {
    title: 'Editor visual enriquecido completo (contenido)',
    text: 'Editor académico/editorial WYSIWYG: encabezados H1–H4, tamaños, colores, resaltados, superíndice/subíndice, fórmulas LaTeX/KaTeX, símbolos técnicos, callouts, acordeones, 2 columnas, botones CTA, tablas dinámicas e imágenes subidas a Strapi. Todo HTML se sanitiza contra XSS antes de guardarse.',
  },
  rt_toolbar_heading: {
    title: 'Jerarquía de encabezados y bloques',
    text: 'Convierte la línea actual en Párrafo normal, Encabezado H1–H4, Cita textual o Bloque de código monoespaciado.',
  },
  rt_toolbar_format: {
    title: 'Estilos de texto, tamaño y color',
    text: 'Aplica negrita, cursiva, subrayado, tachado, superíndice (X²), subíndice (X₂), código en línea, tamaño tipográfico, color de texto o fondo resaltado.',
  },
  rt_toolbar_formula: {
    title: 'Editor visual de fórmulas (LaTeX / KaTeX)',
    text: 'Inserta ecuaciones en línea o centradas en bloque usando notación LaTeX con plantillas rápidas y vista previa en vivo. Haz clic sobre cualquier fórmula en el texto para editarla o eliminarla.',
    example: '\\frac{a}{b} · Q = A \\cdot v',
  },
  rt_toolbar_symbols: {
    title: 'Paleta de símbolos técnicos y científicos',
    text: 'Inserta con un clic unidades y operadores frecuentes en campo e ingeniería (±, °C, µ, ≥, ≤, →, m², m³, CO₂, H₂O, Δ, π).',
  },
  rt_toolbar_structure: {
    title: 'Componentes editoriales y diseño',
    text: 'Agrega cajas destacadas semánticas (Nota info, Consejo, Advertencia, Alerta), bloques desplegables (<details>), diseño en 2 columnas o botones CTA.',
  },
  rt_toolbar_link: {
    title: 'Insertar enlace o Botón CTA',
    text: 'Selecciona un texto (o deja el cursor) e inserta un hipervínculo normal o con estilo de Botón CTA destacado. Admite https://..., http://..., mailto: o rutas internas (/p/...).',
  },
  rt_toolbar_image: {
    title: 'Subir imagen o insertar por URL',
    text: 'Sube una imagen PNG/JPG/WEBP/GIF/AVIF (máx. 8 MB) a Strapi Media o inserta una URL externa con texto alternativo y pie de foto. También puedes pegar imágenes desde el portapapeles.',
  },
  rt_toolbar_table: {
    title: 'Creador y editor dinámico de tablas',
    text: 'Crea una tabla con filas y columnas configurables y cabecera opcional. Coloca el cursor dentro de una tabla para usar +Fila, -Fila, +Col o -Col.',
  },
  rt_toolbar_callout: {
    title: 'Insertar caja destacada (Callout)',
    text: 'Inserta un recuadro resaltado según su intención: Nota informativa (azul), Consejo práctico (verde), Advertencia (ámbar) o Alerta crítica (rojo).',
  },
  rt_toolbar_fullscreen: {
    title: 'Modo pantalla completa',
    text: 'Expande el editor visual al 100% de la pantalla para redactar lecciones largas cómodamente. Pulsa Esc o el botón nuevamente para salir.',
  },
  rt_toolbar_html: {
    title: 'Modo Visual / Código HTML',
    text: 'Alterna entre el editor visual WYSIWYG y el código HTML limpio sincronizado en tiempo real.',
  },
  bloque_video_proveedor: {
    title: 'Proveedor de video (proveedor)',
    text: 'Plataforma donde está alojado el video: youtube, vimeo, bunny o cloudflare_stream.',
  },
  bloque_video_id: {
    title: 'URL o ID del video (video_id)',
    text: 'Pega el enlace completo (https://youtu.be/..., youtube.com/watch?v=..., vimeo.com/...) y el sistema extrae el ID y proveedor al instante.',
    example: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ → dQw4w9WgXcQ',
  },
  bloque_video_duracion: {
    title: 'Duración del video en segundos',
    text: 'Metadato opcional para control de duración del material audiovisual.',
  },
  bloque_video_transcripcion: {
    title: 'Transcripción o notas (transcripcion)',
    text: 'Si se rellena, el aula muestra automáticamente un panel desplegable "Ver transcripción / notas del video".',
  },
  bloque_recurso_titulo: {
    title: 'Título del descargable',
    text: 'Nombre del botón/tarjeta de descarga que verá el estudiante en el aula.',
  },
  bloque_recurso_tipo: {
    title: 'Tipo de archivo (tipo_archivo)',
    text: 'Clasifica el recurso: pdf, dxf, plantilla, guia, zip u otro.',
  },
  bloque_recurso_archivo: {
    title: 'Subir archivo a Strapi',
    text: 'Carga archivos de hasta 15 MB hacia Strapi Media; luego pulsa "Guardar bloques en Strapi" para enlazar el ID al bloque.',
  },
  bloque_recurso_ruta_privada: {
    title: 'Ruta privada en servidor (ruta_privada)',
    text: 'Opcional. Ruta relativa dentro de /app/private-files cuando el recurso grande se aloja directo en el volumen privado del servidor.',
    example: 'planos/invernadero-v2.dxf',
  },
  bloque_recurso_matricula: {
    title: 'Solo matriculados (requiere_matricula)',
    text: 'Cuando está activo, /api/descargas exige matrícula activa/completada (o sesión de operador en vista previa).',
  },
  bloque_checklist_titulo: {
    title: 'Título del checklist',
    text: 'Encabezado de la lista verificable cuyos ítems marcados se guardan automáticamente en el progreso del alumno.',
  },
  bloque_checklist_items: {
    title: 'Ítems de verificación (items_json)',
    text: 'Cada línea crea un checkbox real en el aula cuyo estado se persiste por estudiante en progresos-lecciones.',
  },
  bloque_quiz_titulo: {
    title: 'Título de la evaluación',
    text: 'Encabezado del bloque de preguntas evaluables en el aula.',
  },
  bloque_quiz_minimo: {
    title: 'Puntaje mínimo de aprobación (%)',
    text: 'Umbral porcentual (0–100) para mostrar resultado "Aprobado" al estudiante cuando evalúe sus respuestas.',
    example: '70',
  },
  bloque_quiz_correcta: {
    title: 'Opción correcta (radio)',
    text: 'Marca el círculo junto a la alternativa verdadera; puedes agregar explicación de retroalimentación debajo de cada pregunta.',
  },
  bloque_campo_lesson_key: {
    title: 'Clave estable (lesson_key)',
    text: 'Identificador técnico que conecta esta ficha de 10 pasos con las rutas guiadas de App IwaGranja.',
    example: 'gallinas-postura-agua-01',
  },
  bloque_campo_purposes: {
    title: 'Propósitos (purposes_json)',
    text: 'Etiquetas separadas por coma que indican a qué propósitos de App IwaGranja aplica la ficha (ej. egg, meat, double).',
  },
  bloque_campo_species: {
    title: 'Especies (species_json)',
    text: 'Especies objetivo separadas por coma (ej. gallinas, pollos, patos).',
  },
  bloque_campo_b1: {
    title: '1. Pregunta de campo',
    text: 'Pregunta práctica real que se hace el productor antes de aplicar la técnica.',
  },
  bloque_campo_b2: {
    title: '2. Beneficio operativo',
    text: 'Impacto concreto en productividad, sanidad o ahorro que obtiene al dominar la lección.',
  },
  bloque_campo_b3: {
    title: '3. Explicación directa',
    text: 'Explicación llana, sin tecnicismos innecesarios, lista para leer en campo.',
  },
  bloque_campo_b4: {
    title: '4. Ejemplo práctico',
    text: 'Caso numérico o situacional concreto según la especie y etapa productiva.',
  },
  bloque_campo_b5: {
    title: '5. Comprobaciones en campo (block5_checklist_json)',
    text: 'Lista de verificación observable en lote o instalación.',
  },
  bloque_campo_b6: {
    title: '6. Tarea práctica',
    text: 'Acción que el estudiante debe ejecutar y registrar en su proyecto.',
  },
  bloque_campo_b7: {
    title: '7. Ruta módulo IwaGranja (block7_practice_module_href)',
    text: 'Ruta interna en https://biocorral.iwage.co hacia donde apunta el botón "Abrir módulo en App".',
    example: '/registros',
  },
  bloque_campo_b8: {
    title: '8. Familia tarjeta de pulso',
    text: 'Familia de analítica de App IwaGranja vinculada a este seguimiento (huevos, alimentacion, mortalidad, sanidad, etc.).',
  },
  bloque_campo_b9: {
    title: '9. Categoría Mi Red',
    text: 'Directorio territorial recomendado al usuario para profundizar o conseguir insumos/técnicos.',
  },
  bloque_campo_b10: {
    title: '10. Trazabilidad editorial',
    text: 'Versión semántica, código de norma (ej. ICA), slug del manual en la app y fuentes citadas separadas por coma.',
  },
  bloque_ref_fuente: {
    title: 'Fuente de referencia externa',
    text: 'Identifica si enlaza a Jardín Digital, Bitácora Iwagé, Bitácora Espacios, Guía IwaGranja u otro sitio.',
  },
  bloque_ref_url: {
    title: 'URL de destino',
    text: 'Dirección web completa (https://...) o ruta interna (/...) que abrirá la tarjeta en una nueva pestaña.',
  },

  // Ediciones / Reservas
  edicion_codigo: {
    title: 'Código único de edición (codigo)',
    text: 'Identificador en MAYÚSCULAS de la cohorte. No puede repetirse y define el slug automático en app_reservas.',
    example: 'MELI-2026-12',
  },
  edicion_titulo: {
    title: 'Título visible de la cohorte',
    text: 'Nombre amigable mostrado en el selector de edición del checkout y en "Próximas ediciones" de /p/<slug>.',
  },
  edicion_estado: {
    title: 'Estado de la edición',
    text: 'Solo "abierta" y "en_curso" se muestran al público en la ficha del programa y su selector de compra.',
  },
  edicion_inicio: {
    title: 'Fecha y hora de inicio',
    text: 'Fecha/hora de arranque de la cohorte o sesión presencial.',
  },
  edicion_fin: {
    title: 'Fecha y hora de finalización',
    text: 'Debe ser igual o posterior a la fecha de inicio.',
  },
  edicion_cupo: {
    title: 'Cupo máximo por franja/cohorte',
    text: 'Cantidad máxima de asistentes usada por app_reservas al crear franjas de disponibilidad.',
    example: '15',
  },
  edicion_horario: {
    title: 'Horario texto para vitrina',
    text: 'Texto descriptivo amigable mostrado al visitante en la tarjeta informativa de fechas.',
    example: 'Sábados 8:00 a.m. - 4:00 p.m.',
  },
  edicion_lugar: {
    title: 'Ubicación o URL',
    text: 'Dirección física del taller presencial o enlace de transmisión en vivo si es cohorte híbrida.',
  },
  edicion_instructor: {
    title: 'Instructor responsable',
    text: 'Nombre del facilitador o docente de la cohorte.',
  },
  edicion_recurso_slug: {
    title: 'Slug recurso Reservas (opcional)',
    text: 'Si lo dejas vacío, se genera automáticamente como <programaSlug>-<codigoEdicion>.',
  },
  edicion_aliado_id: {
    title: 'ID Aliado Reservas (opcional)',
    text: 'DocumentId del aliado en app_reservas para asociar la edición a un tercero anfitrión.',
  },
  edicion_sync: {
    title: 'Sincronizar con Reservas Hub',
    text: 'Envía el curso/edición a POST /api/admin/recursos/sync en app_reservas y actualiza franjas disponibles.',
  },

  // Libro calificaciones & Operación
  gb_emision_lote: {
    title: 'Emisión masiva de certificados elegibles',
    text: 'Evalúa todas las matrículas filtradas contra reglas_certificado_json, emite los certificados que cumplan 100% los requisitos y notifica a n8n/CRM.',
  },
  gb_beca_curso: {
    title: 'Matricular / Becar alumno en este curso',
    text: 'Activa una matrícula inmediata con origen beca_admin sin pasar por Wompi, vinculada opcionalmente a una edición.',
  },
  gb_checkin: {
    title: 'Confirmar asistencia (Check-in 1-clic)',
    text: 'Registra asistencia_confirmada_at en este instante para el alumno y dispara el webhook de asistencia a n8n.',
  },
  gb_entrega_review: {
    title: 'Revisar entrega práctica',
    text: 'Aprobar desbloquea el requisito práctico para certificado; Solicitar ajustes permite al estudiante reenviar desde el aula.',
  },
  op_qr_input: {
    title: 'Código QR o Código de Matrícula',
    text: 'Acepta tanto el token QR-... de la entrada como el código corto MAT-2026-....',
    example: 'MAT-2026-30EC45 o QR-9a8b7c...',
  },
  op_feedback_entrega: {
    title: 'Retroalimentación del instructor',
    text: 'Mensaje visible para el estudiante dentro de su tarjeta de entrega práctica en el aula y enviado al CRM.',
  },
};

export function helpAttrs(key) {
  const entry = FIELD_HELP[key];
  if (!entry) return {};
  return {
    'data-help-title': entry.title,
    'data-help-text': entry.text,
    ...(entry.example ? { 'data-help-example': entry.example } : {}),
  };
}
