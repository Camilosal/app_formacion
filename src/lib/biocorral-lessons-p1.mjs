/**
 * Especificaciones pedagógicas completas de las 16 lecciones del Piloto P1
 * (Seguridad y autonomía alimentaria / hogares rurales).
 * Regla editorial: cero códigos internos visibles (RMxx, Px, esc-*) en el contenido para estudiantes.
 */

export const PILOTO_P1_LESSON_SPECS = [
  // ─── Módulo 1: Diagnóstico y plan de mejora (RM01) ───
  {
    canonicalKey: 'RM01.L01',
    conceptoResumen:
      'Toda mejora empieza por nombrar una dificultad concreta observada en la última semana y distinguir el síntoma visible de su causa probable, antes de abrir formularios o cambiar rutinas.',
    criteriosTecnicos: [
      '<strong>Síntoma vs. causa probable:</strong> bajar en postura, retraso de peso o quedarse sin producto en casa son síntomas; su causa puede ser falta de agua, tolvas altas, forraje húmedo en cuyes o conejos, cama encharcada o ausencia de registro.',
      '<strong>Del malestar vago al propósito concreto:</strong> una frase como "todo está caro" no se puede probar en campo; en cambio, "evitar que se acabe el concentrado sin avisar antes del fin de semana" sí se puede observar y medir.',
      '<strong>Reconocer lo que ya funciona:</strong> partir de la brecha no significa borrar lo que la familia o granja ya resuelve bien; primero se identifica qué prácticas sostener.',
    ],
    adaptacionContexto: [
      { eje: 'Hogar familiar (aves de postura o especies menores)', criterio: 'Escoger una necesidad cotidiana sencilla (ej. huevos disponibles en gallinas o patos, o crías/peso en pollos, cuyes o conejos) sin imponer metas comerciales pesadas.' },
      { eje: 'Unidad comercial o en transición', criterio: 'Priorizar el problema que genera mayor pérdida evitable de unidades aptas, insumo o dinero en caja.' },
      { eje: 'Sin señal estable', criterio: 'Conversar el episodio de la semana en libreta o ficha física de diagnóstico y confirmar luego los objetivos en el panel.' },
    ],
    erroresYLimites:
      'Error frecuente: intentar resolver cinco problemas al mismo tiempo o formular soluciones sin haber descrito el episodio real. Límite técnico: esta sesión acuerda el propósito de arranque, no reemplaza el diagnóstico sanitario veterinario cuando hay sospecha de enfermedad.',
    preparacion: 'Revisar en silencio o con la familia qué ocurrió en los últimos 7 días en la granja que generó más dificultad o duda (5–10 min).',
    practicaInicial: 'Describir un episodio real (día aproximado, lote o lugar involucrado, qué pasó) y redactar en una oración qué resultado concreto se espera notar tras probar una mejora (15–20 min).',
    repeticion: 'Antes de iniciar cualquier práctica nueva en la semana, releer esa frase de propósito para verificar si la acción elegida sí responde al problema nombrado.',
    rolParticipante: 'Nombra su dificultad principal con sus propias palabras y decide qué quiere mejorar primero.',
    rolFacilitador: 'Escucha, ayuda a distinguir síntoma de causa con preguntas abiertas y evita redactar el diagnóstico en nombre del participante.',
    contingenciaPapel: 'Si no hay señal o equipo disponible, anotar la frase de propósito y el episodio en la ficha de diagnóstico en papel.',
    evidenciaAula: 'Sube o escribe tu frase de propósito con: (1) episodio observado de la última semana y (2) resultado reconocible que esperas observar.',
    criteriosLogro: [
      'Describe un episodio real reciente sin confundir opinión general con hecho observado.',
      'Formula una frase de propósito vinculada a una necesidad concreta de la unidad.',
      'Señala al menos un resultado observable para saber si la mejora funcionó.',
    ],
    quiz: [
      {
        pregunta: 'Una productora dice: "Mis gallinas están mal esta semana". ¿Cuál es el mejor siguiente paso antes de proponer una solución?',
        opciones: [
          'Describir un episodio observable (cuántos animales, qué cambió, desde qué día) para separar síntoma de causa probable.',
          'Cambiar de inmediato la marca de concentrado y limpiar todo el galpón ese mismo día.',
          'Inscribirla en los 14 módulos del catálogo para que revise toda la teoría.',
        ],
        correcta: 0,
        explicacion: 'Primero se observa y describe el episodio concreto; saltar a soluciones o a todo el catálogo sin precisar la brecha dispersa recursos.',
      },
      {
        pregunta: 'En la primera conversación de diagnóstico, ¿qué corresponde hacer al técnico o facilitador?',
        opciones: [
          'Llenar la ficha en su celular con lo que cree conveniente para ahorrar tiempo.',
          'Escuchar al participante, contrastar lo observado en campo y dejar que acuerde qué cambio sí puede probar.',
          'Definir metas productivas fijas iguales para todas las familias del grupo.',
        ],
        correcta: 1,
        explicacion: 'El cambio debe nacer de las condiciones reales de la unidad; el técnico acompaña y contrasta, no decide por la persona.',
      },
    ],
    bioCorralHref: '/inicio',
    bioCorralLabel: 'Confirmar mis objetivos en BioCorral',
    guideSlug: 'primeros-pasos',
  },
  {
    canonicalKey: 'RM01.L02',
    conceptoResumen:
      'La línea base fija qué indicador mirar, en qué unidad exacta y durante qué periodo antes de aplicar un cambio. Un dato que falta nunca equivale a cero.',
    criteriosTecnicos: [
      '<strong>Qué medir según la brecha:</strong> elegir un solo dato verificable relacionado directamente con el propósito elegido (ej. huevos aptos de gallina o pato por día, kg ganados en pollos, destetes en cuyes o conejos, o consumo de alimento durante 7 días).',,
      '<strong>Misma unidad y fuente clara:</strong> definir si se cuenta en unidades, bandejas de 30, bultos de 40 kg o kilogramos, y de dónde sale el dato (conteo físico, cuaderno o aplicación).',
      '<strong>Dato faltante vs. cero real:</strong> si un día no se anotó la recolección o no se pesó el alimento, se deja como dato ausente y se documenta el motivo; poner cero distorsiona promedios y decisiones.',
    ],
    adaptacionContexto: [
      { eje: 'Recién iniciando sin historial', criterio: 'Levantar una línea base corta de 3 a 7 días desde hoy en lugar de exigir meses hacia atrás.' },
      { eje: 'Con animales y bodega activos', criterio: 'Verificar en recorrido físico el saldo vivo del lote y las existencias físicas reales para no partir de supuestos.' },
      { eje: 'Sin señal en el predio', criterio: 'Registrar la fotografía inicial con fecha en ficha física o cuaderno y fotografiarla o transcribirla al volver a conexión.' },
    ],
    erroresYLimites:
      'Error frecuente: confundir el recuerdo aproximado del mes pasado con una línea base verificable, o rellenar huecos faltantes con ceros. Sin línea base comparable no se puede afirmar al final si hubo mejora.',
    preparacion: 'Definir qué única medida servirá de referencia y en qué unidad se anotará durante el recorrido (5–10 min).',
    practicaInicial: 'Recorrer la unidad o galpón, verificar el dato inicial real del problema elegido y anotar recursos disponibles y al menos una restricción real (tiempo, agua, espacio, presupuesto o señal) (20–30 min).',
    repeticion: 'Confirmar que en los registros posteriores de la semana se mantiene exactamente la misma unidad y fuente.',
    rolParticipante: 'Realiza el conteo o verificación en su unidad, confirma la fecha y señala las restricciones cotidianas.',
    rolFacilitador: 'Contrasta la unidad elegida, ayuda a anotar restricciones explícitas y verifica que no se asuma cero donde falta dato.',
    contingenciaPapel: 'Llenar la ficha inicial de línea base en papel con fecha, unidad, fuente y limitación explícita.',
    evidenciaAula: 'Comparte una fotografía o resumen de tu ficha de línea base indicando: fecha, dato observado con unidad, fuente y al menos una limitación explícita.',
    criteriosLogro: [
      'Incluye fecha, unidad de medida inequívoca y fuente del dato.',
      'Diferencia explícitamente datos no medidos frente a valores en cero.',
      'Declara al menos una restricción práctica del hogar o unidad.',
    ],
    quiz: [
      {
        pregunta: 'Al revisar el cuaderno de la semana pasada falta el registro del miércoles porque la familia estuvo fuera todo el día. ¿Cómo debe interpretarse en la línea base?',
        opciones: [
          'Registrar cero huevos ese día para completar la tabla.',
          'Marcar el miércoles como día sin dato y no mezclarlo como cero en el promedio.',
          'Copiar el valor del martes para rellenar el vacío.',
        ],
        correcta: 1,
        explicacion: 'Dato faltante nunca equivale a cero; imputar ceros o repetir valores introduce sesgos en cualquier comparación posterior.',
      },
      {
        pregunta: '¿Qué requisito hace verificable un dato inicial en campo?',
        opciones: [
          'Abarcar al menos 15 indicadores distintos aunque falten medidas físicas.',
          'Usar promedios de memoria de los últimos seis meses.',
          'Tener fecha, cantidad con unidad definida, fuente conocida y restricciones visibles.',
        ],
        correcta: 2,
        explicacion: 'Una línea base útil es pequeña pero trazable: fecha, unidad, fuente y límites explícitos.',
      },
    ],
    bioCorralHref: '/animales',
    bioCorralLabel: 'Verificar lotes y saldos en BioCorral',
    guideSlug: 'gestionar-gallinas',
  },
  {
    canonicalKey: 'RM01.L03',
    conceptoResumen:
      'Priorizar significa comparar opciones de cambio según utilidad esperada, esfuerzo diario necesario y riesgo técnico o económico, eligiendo una sola práctica viable.',
    criteriosTecnicos: [
      '<strong>Tres filtros de priorización:</strong> (1) ¿resuelve el problema de la línea base?, (2) ¿cabe en el tiempo y dinero reales del hogar?, (3) ¿qué riesgo implica si sale mal?',
      '<strong>Una práctica a la vez:</strong> probar cambios pequeños y reversibles permite observar si el ajuste realmente ayudó sin desordenar toda la granja.',
      '<strong>Condiciones previas antes de empezar:</strong> verificar si la práctica depende de un insumo, adecuación física o apoyo técnico; si falta la condición, no se compromete la práctica.',
    ],
    adaptacionContexto: [
      { eje: 'Hogar con poco tiempo disponible', criterio: 'Priorizar cambios de bajo esfuerzo (ej. separar destino del hogar 7 días en aves, o bien orear forraje en cuyes/conejos y regular bebederos en pollos o patos) frente a reformas costosas.' },
      { eje: 'Práctica de infraestructura o sanidad', criterio: 'Validar siempre con técnico qué parte es segura para ejecución autónoma y qué requiere supervisión especializada.' },
    ],
    erroresYLimites:
      'Error frecuente: escoger la mejora más llamativa o cara en lugar de la que ataca la restricción real y se puede sostener sin apoyo externo permanente.',
    preparacion: 'Listar dos posibles prácticas para el problema definido y los recursos que requiere cada una (10 min).',
    practicaInicial: 'Comparar ambas prácticas usando utilidad, esfuerzo y riesgo; escoger una sola y escribir explícitamente qué parte hará el productor/hogar y qué apoyo necesita del equipo técnico (20 min).',
    repeticion: 'Sostener esa práctica única durante el plazo del ensayo antes de sumar una segunda mejora.',
    rolParticipante: 'Evalúa si el esfuerzo diario es realista para su rutina y elige la práctica con la que se compromete.',
    rolFacilitador: 'Advierte riesgos técnicos o dependencias ocultas y valida que el acuerdo sea proporcionado.',
    contingenciaPapel: 'Anotar la tabla comparativa simple (Opción A vs. Opción B: utilidad, esfuerzo, riesgo) en hoja de trabajo.',
    evidenciaAula: 'Envía un texto breve comparando las dos opciones consideradas, justificando la elegida y detallando quién hace qué.',
    criteriosLogro: [
      'Compara al menos dos alternativas concretas evaluando esfuerzo y riesgo.',
      'Explica con claridad por qué eligió la práctica seleccionada.',
      'Define quién ejecuta en la unidad y qué apoyo específico requiere.',
    ],
    quiz: [
      {
        pregunta: 'Tienes dos opciones: (A) anotar cada tarde el destino familiar de huevos durante 7 días; (B) ampliar todo el galpón y comprar aves nuevas sin capital disponible. ¿Qué criterio respalda priorizar primero A o B?',
        opciones: [
          'B, porque a mayor inversión siempre hay mejor resultado en el aprendizaje.',
          'Ejecutar ambas al mismo tiempo sin línea base previa.',
          'A, porque atiende la brecha con esfuerzo acorde a las condiciones reales y sin riesgo financiero.',
        ],
        correcta: 2,
        explicacion: 'Una práctica viable comienza por lo que la unidad sí puede sostener y verificar con sus condiciones actuales.',
      },
      {
        pregunta: '¿Qué no puede faltar en el acuerdo de la práctica elegida?',
        opciones: [
          'El detalle explícito de qué parte ejecuta la persona/hogar y qué apoyo necesita.',
          'Una promesa garantizada de aumento de ingresos en 30 días.',
          'Un cronograma obligatorio igual para todos los participantes del municipio.',
        ],
        correcta: 0,
        explicacion: 'Los acuerdos de práctica delimitan responsabilidades y apoyos sin atribuir resultados no garantizados.',
      },
    ],
  },
  {
    canonicalKey: 'RM01.L04',
    conceptoResumen:
      'Armar la ruta personal implica seleccionar únicamente las lecciones que cierran la brecha elegida, fijar un hito verificable y acordar qué información se comparte y por qué.',
    criteriosTecnicos: [
      '<strong>Ruta mínima suficiente:</strong> una unidad familiar con gallinas o patos de postura solo requiere recolección, destinos del hogar, registro básico y verificación final — y en lotes de pollos, cuyes o conejos basta lo propio de pesaje/forraje y bodega, nunca el catálogo entero.',
      '<strong>Hito con fecha real:</strong> el hito sigue el ritmo biológico u operativo (ej. 7 días de destinos registrados), no fechas arbitrarias.',
      '<strong>Consentimiento y mínima captura:</strong> el registro operativo diario vive en BioCorral o ficha física; a Formación o al proyecto solo se comparte la evidencia formativa explícitamente autorizada.',
    ],
    adaptacionContexto: [
      { eje: 'Uso con conectividad e internet', criterio: 'Activar los propósitos en BioCorral para ver la ruta recomendada y programar las prácticas en el calendario.' },
      { eje: 'Operación comunitaria o sin datos móviles', criterio: 'Dejar el plan personal impreso o en cuaderno con fechas de visita y permiso firmado o verbal documentado.' },
    ],
    erroresYLimites:
      'Error frecuente: obligar a todo productor a cursar prerequisitos teóricos que ya domina en práctica, o exigir doble captura diaria en app y en formularios del portal.',
    preparacion: 'Revisar las lecciones recomendadas según tu objetivo y descartar lo que no aplica a tu especie o etapa actual (10 min).',
    practicaInicial: 'Definir tu ruta con: prácticas seleccionadas, fecha de primera prueba y fecha de revisión, y marcar qué evidencia se compartirá y con qué fin (15–20 min).',
    repeticion: 'Consultar la ruta en el punto medio del ensayo para confirmar si el ritmo funciona o requiere ajuste.',
    rolParticipante: 'Aprueba su ruta personal, fecha el hito y decide qué datos comparte.',
    rolFacilitador: 'Propone los módulos pertinentes según el diagnóstico y respeta los límites de privacidad acordados.',
    contingenciaPapel: 'Registrar acuerdos, fechas y firma o nota de consentimiento en la ficha de diagnóstico del proyecto.',
    evidenciaAula: 'Registra tu ruta personal con las prácticas acordadas, fecha de revisión y alcance de permiso para compartir evidencia.',
    criteriosLogro: [
      'Incluye únicamente prácticas coherentes con el propósito y la brecha.',
      'Fija fecha realista de hito y criterio de logro reconocible.',
      'Explicita qué dato se comparte, con quién, para qué y con consentimiento del titular.',
    ],
    quiz: [
      {
        pregunta: 'Un participante ya sabe calcular sus raciones diarias, pero comete errores al conciliar destinos familiares. ¿Qué debe incluir su ruta personal?',
        opciones: [
          'Reconocer su experiencia previa y enfocar la ruta en conciliación de producción y destinos del hogar.',
          'Repetir obligatoriamente todos los módulos básicos desde cero.',
          'Agregarle módulos avanzados de exportación financiera aunque no los use.',
        ],
        correcta: 0,
        explicacion: 'Las rutas se componen por brecha y reconocen la experiencia demostrada sin obligar a repetir contenido innecesario.',
      },
      {
        pregunta: 'Respecto a los datos diarios registrados en BioCorral frente al seguimiento en Formación:',
        opciones: [
          'El productor debe volver a digitar cada movimiento diario en el portal de Formación.',
          'Se evita doble captura: el registro operativo queda en BioCorral o ficha, y solo se comparte evidencia mínima con consentimiento.',
          'Todos los datos económicos familiares quedan públicos automáticamente para toda la cohorte.',
        ],
        correcta: 1,
        explicacion: 'Proteger privacidad y evitar doble captura sostiene la adopción real en campo.',
      },
    ],
    bioCorralHref: '/configuracion/modulos',
    bioCorralLabel: 'Ajustar mis objetivos y módulos en BioCorral',
    guideSlug: 'escala-y-modulos',
  },

  // ─── Módulo 2: Registro, identidad y trabajo sin señal (RM02) ───
  {
    canonicalKey: 'RM02.L02',
    conceptoResumen:
      'Todo registro operativo confiable responde cuatro preguntas mínimas: quién o qué unidad, cuándo ocurrió, cuánto fue y en qué unidad de medida, permitiendo corregir errores sin duplicar movimientos.',
    criteriosTecnicos: [
      '<strong>Cuatro datos mínimos obligatorios:</strong> (1) lote o entidad exacta, (2) fecha efectiva del hecho, (3) cantidad verificable y (4) unidad estándar (huevos en postura, kg en pollo o cuy, crías destetadas en conejo, litros).',
      '<strong>Corrección sin doble conteo:</strong> ante una equivocación al digitar o pesar, se anula o ajusta el registro original con nota explicativa, en lugar de crear un segundo movimiento encima.',
      '<strong>Recuperabilidad como prueba:</strong> un registro solo sirve si otra persona (o el mismo productor días después) puede volver a encontrarlo y saber exactamente qué representa.',
    ],
    adaptacionContexto: [
      { eje: 'Uso digital en BioCorral', criterio: 'Verificar el lote seleccionado en el encabezado antes de guardar postura o egresos y comprobar el historial inmediatamente.' },
      { eje: 'Registro en libreta o ficha física', criterio: 'Reservar columnas fijas para fecha, lote, descripción, cantidad con unidad y tache limpio con corrección al lado (sin sobrescribir cifras).' },
    ],
    erroresYLimites:
      'Error frecuente: guardar un mismo evento dos veces por duda de conexión, o anotar cantidades sin unidad ("2" sin aclarar si son huevos, bandejas o kilos).',
    preparacion: 'Identificar la operación real que vas a registrar hoy y confirmar su lote y unidad estándar (5 min).',
    practicaInicial: 'Capturar una operación real en BioCorral o ficha física, volver a buscarla en el historial para confirmar su recuperación y realizar un ensayo controlado de corrección de un dato de prueba sin dejar duplicado (15–20 min).',
    repeticion: 'Al cierre de cada jornada de la semana, verificar que el último movimiento del historial coincide una sola vez con el conteo físico.',
    rolParticipante: 'Captura el hecho real, lo localiza de vuelta y ejecuta la corrección cuando corresponde.',
    rolFacilitador: 'Observa que el participante identifique lote y unidad por su cuenta y comprueba en historial que no quedaron duplicados.',
    contingenciaPapel: 'Si la app no está disponible, usar tarjeta diaria con campos fijos y trasladar al sistema una sola vez al recuperar acceso.',
    evidenciaAula: 'Describe qué operación real capturaste hoy, cómo comprobaste fecha/cantidad/unidad en el historial y cómo evitaste duplicados.',
    criteriosLogro: [
      'El dato capturado incluye fecha, lote/unidad y cantidad en medida estándar.',
      'El participante recupera el registro consultando el historial por su cuenta.',
      'La corrección ensayada dejó un solo registro válido sin doble conteo.',
    ],
    quiz: [
      {
        pregunta: 'Te equivocaste al registrar 24 huevos cuando en realidad fueron 21 huevos en el galpón 1. ¿Cuál es la práctica correcta?',
        opciones: [
          'Registrar un segundo movimiento con 21 huevos y dejar ambos activos.',
          'Editar o anular el movimiento original errado dejando una sola anotación final de 21 huevos.',
          'Dejar 24 huevos y restar 3 mañana sin anotar nada.',
        ],
        correcta: 1,
        explicacion: 'Duplicar movimientos o compensar de memoria arruina el inventario; siempre se corrige o anula el movimiento origen.',
      },
      {
        pregunta: '¿Qué demuestra realmente que un registro quedó útil?',
        opciones: [
          'Que la pantalla mostró una confirmación rápida al pulsar guardar.',
          'Que se escribió una descripción larga en notas generales.',
          'Que otra persona o tú mismo pueden recuperar el movimiento y leer fecha, lote, cantidad y unidad sin adivinar.',
        ],
        correcta: 2,
        explicacion: 'La recuperabilidad y la claridad de unidad/lote/fecha definen la utilidad operativa del registro.',
      },
    ],
    bioCorralHref: '/animales',
    bioCorralLabel: 'Consultar lotes e historial en BioCorral',
    guideSlug: 'gestionar-gallinas',
  },
  {
    canonicalKey: 'RM02.L03',
    conceptoResumen:
      'Operar sin señal exige distinguir con certeza entre un dato guardado solo en el dispositivo, un registro pendiente en cola y uno ya sincronizado en el servidor — y contar siempre con una contingencia en papel.',
    criteriosTecnicos: [
      '<strong>Tres estados del dato en modo sin señal:</strong> (1) <em>guardado local</em> en la memoria del navegador/dispositivo, (2) <em>pendiente de envío</em> esperando conexión estable y (3) <em>sincronizado</em> confirmado por la base central.',
      '<strong>Prohibido repetir manualmente un pendiente:</strong> si el registro ya está en cola pendiente en la aplicación, volverlo a capturar al recuperar Wi-Fi o anotarlo también al trasladar desde papel genera duplicidad.',
      '<strong>Identidad sin ambigüedad con QR/IwaTags:</strong> en predios con varios galpones o lotes, verificar el nombre del lote al escanear evita asignar postura o alimento al grupo equivocado.',
    ],
    adaptacionContexto: [
      { eje: 'Zona rural sin cobertura en corrales', criterio: 'Abrir la sesión en BioCorral con señal antes de recorrer galpones de pollos, patos o ponedoras y pozas/jaulas de cuyes o conejos; capturar en campo y conciliar pendientes al regresar.' },
      { eje: 'Sin equipo propio o batería descargada', criterio: 'Aplicar contingencia en papel usando el mismo formato mínimo (fecha, lote, evento, unidad, cantidad) y marcar "trasladado" tras digitarlo una sola vez.' },
    ],
    erroresYLimites:
      'Error frecuente: cerrar o borrar caché del navegador antes de sincronizar los pendientes locales, o digitar de nuevo registros creyendo que no se guardaron. Si el modo offline no se pudo demostrar en campo, practicar primero con ficha física.',
    preparacion: 'Verificar con conexión qué indicadores de estado muestra BioCorral en tu teléfono antes de pasar a modo avión o zona sin señal (5–10 min).',
    practicaInicial: 'Ensayar junto al técnico un registro de prueba entendiendo dónde queda guardado mientras no hay red; luego realizar la captura normal y verificar en historial que aparece exactamente una vez tras sincronizar (20–30 min).',
    repeticion: 'Al volver de una jornada en campo sin señal, revisar la cola de pendientes hasta confirmar estado sincronizado.',
    rolParticipante: 'Realiza la captura, ubica los registros pendientes y confirma la sincronización final o traslado único.',
    rolFacilitador: 'Verifica en campo que el equipo del productor retiene la sesión offline y valida la conciliación al volver la red.',
    contingenciaPapel: 'Si el dispositivo no mantiene persistencia local comprobada, trabajar en ficha impresa y marcar cada fila al trasladarla al sistema.',
    evidenciaAula: 'Explica dónde quedaban guardados tus registros mientras estuviste sin señal y cómo confirmaste que subieron una sola vez.',
    criteriosLogro: [
      'Diferencia sin confusión guardado local, pendiente y sincronizado.',
      'Recupera el dato ya sincronizado en el servidor con un solo registro válido.',
      'Conoce la contingencia en papel y cuándo marcar "trasladado".',
    ],
    quiz: [
      {
        pregunta: 'Capturaste la postura de la mañana sin señal y ves 1 movimiento "pendiente de sincronizar". Al llegar a la casa con Wi-Fi, ¿qué debes hacer?',
        opciones: [
          'Digitar nuevamente la postura por si acaso el sistema no la sube.',
          'Borrar los datos del navegador para refrescar la app.',
          'Abrir la app, esperar o disparar la sincronización de pendientes y confirmar en el historial que aparece una sola vez.',
        ],
        correcta: 2,
        explicacion: 'Volver a digitar un movimiento que ya está en cola crea doble conteo y borrar datos del navegador elimina la cola local sin enviar.',
      },
      {
        pregunta: 'Si en la vereda no es posible comprobar la persistencia sin señal en el celular disponible, ¿qué corresponde acordar para no frenar el piloto?',
        opciones: [
          'Usar contingencia en ficha física con marca de "trasladado" al capturar una sola vez con señal.',
          'Detener todos los registros hasta comprar un teléfono nuevo.',
          'Registrar todo de memoria al finalizar el mes.',
        ],
        correcta: 0,
        explicacion: 'La ficha física con traslado único y verificado garantiza continuidad operativa sin perder datos.',
      },
    ],
    bioCorralHref: '/escanear',
    bioCorralLabel: 'Probar escáner y pendientes en BioCorral',
    guideSlug: 'modo-offline-voz',
  },

  // ─── Módulo 6: Producción, calidad y trazabilidad (RM06.L01, RM06.L03) ───
  {
    canonicalKey: 'RM06.L01',
    conceptoResumen:
      'Medir producción real exige distinguir el conteo bruto total de las unidades verdaderamente aptas para consumo o entrega, usando unidades comparables por fecha y lote.',
    criteriosTecnicos: [
      '<strong>Producción total vs. producto apto:</strong> huevos rotos en nidal, en fárfara, muy sucios no recuperables o descartes por daño no entran como saldo disponible ni deben mezclarse con unidades aptas.',
      '<strong>Lectura contra animales realmente activos:</strong> comparar recolección o ganancia entre días solo tiene sentido si se contrasta contra las hembras en postura (gallinas o patos) o los animales en ceba/recría (pollos, cuyes o conejos) del mismo lote.',
      '<strong>Norma técnica como referencia según escala:</strong> en huevo de gallina la norma NTC 1240 orienta calibres comerciales (Jumbo a C) para venta; en consumo familiar basta separar aptos de rotos/averiados.',
    ],
    adaptacionContexto: [
      { eje: 'Hogar familiar / pequeña escala', criterio: 'Contar unidades recogidas separando únicamente huevos sanos (aptos) de quebrados o perdidos.' },
      { eje: 'Lotes comerciales o venta por calibre', criterio: 'Clasificar por tamaño/calibre y registrar mermas por rotura para calcular pérdida real en porcentaje.' },
      { eje: 'Carne / otras especies (pollo, conejo, cuy)', criterio: 'Registrar peso en kg o número de animales aptos en beneficio, indicando si es peso vivo o canal.' },
    ],
    erroresYLimites:
      'Error frecuente: sumar huevos quebrados como inventario bueno, o alarmarse por una caída de un día sin verificar si cambió la hora de recolección o si salieron aves del lote.',
    preparacion: 'Definir la hora fija de recolección y los dos recipientes o casillas separadas para producto apto y producto no apto (5 min).',
    practicaInicial: 'Medir o contar toda la producción de una jornada de un lote activo separando aptos de averiados, registrarlo en BioCorral y verificar el registro en la ficha del lote (15–25 min).',
    repeticion: 'Sostener la separación entre apto y descarte durante siete días consecutivos en las mismas condiciones horarias.',
    rolParticipante: 'Realiza el conteo o pesaje físico, separa no aptos y captura el movimiento.',
    rolFacilitador: 'Verifica el criterio aplicado para considerar una unidad apta frente al uso esperado (hogar o venta).',
    contingenciaPapel: 'Anotar dos columnas separadas en libreta: "Aptos" y "Rotos / No aptos" con fecha y lote.',
    evidenciaAula: 'Reporta tu conteo de una jornada indicando lote, fecha, unidades totales, unidades aptas, descartes y porcentaje de postura o rendimiento si aplica.',
    criteriosLogro: [
      'Anota fecha, lote exacto y unidad de medida consistente.',
      'Separa producto apto de merma/rotura sin sumarlos como disponibles.',
      'Coteja el número anotado frente al conteo físico sin diferencias inexplicadas.',
    ],
    quiz: [
      {
        pregunta: 'Recogiste 26 huevos hoy, pero 2 salieron rotos y no sirven para guardar ni vender. ¿Cuántos deben sumarse al inventario disponible?',
        opciones: [
          '24 aptos al inventario disponible y 2 registrados aparte como pérdida/rotura.',
          '26, porque igual fueron puestos por las gallinas hoy.',
          '24 solamente, sin anotar los 2 rotos en ninguna parte.',
        ],
        correcta: 0,
        explicacion: 'Registrar 24 como aptos mantiene real el saldo disponible, y anotar los 2 rotos aparte permite detectar si hay un problema de manejo o calcio.',
      },
      {
        pregunta: 'Un lunes recogiste a las 5:00 p. m. y el martes recogiste a las 10:00 a. m., viendo una caída aparente de postura. ¿Qué debes revisar primero?',
        opciones: [
          'Aplicar suplementos nutricionales inmediatos.',
          'El desfase horario entre ambas recolecciones antes de atribuir una caída productiva al lote.',
          'Eliminar el registro del martes.',
        ],
        correcta: 1,
        explicacion: 'Las mediciones productivas solo son comparables cuando se toman en intervalos equivalentes y sobre el mismo lote.',
      },
    ],
    bioCorralHref: '/produccion/huevos',
    bioCorralLabel: 'Registrar postura o producción en BioCorral',
    guideSlug: 'recoger-huevos',
  },
  {
    canonicalKey: 'RM06.L03',
    conceptoResumen:
      'Conciliar la producción con sus destinos asegura que cada unidad que entró al inventario explica exactamente a dónde salió (hogar, venta, otro destino, pérdida o saldo actual) sin doble conteo.',
    criteriosTecnicos: [
      '<strong>Ecuación de balance de inventario:</strong> Saldo inicial + Producción apta = Autoconsumo hogar + Ventas + Otros destinos (regalo/trueque/incubación) + Pérdidas en almacenamiento + Saldo físico final.',
      '<strong>Una unidad, un solo destino:</strong> si huevos destinados al hogar terminan vendiéndose, o viceversa, se ajusta el destino sin sumar la salida dos veces.',
      '<strong>Faltante documentado, nunca disfrazado:</strong> cuando el saldo teórico del cuaderno/app no coincide con lo que está físicamente en bodega o nevera, se documenta la diferencia y se revisa dónde ocurrió.',
    ],
    adaptacionContexto: [
      { eje: 'Hogar con postura familiar (gallina o pato)', criterio: 'Cerrar un balance simple de 7 días sumando saldo físico al día 1 + postura de la semana = lo usado en casa + entregado/vendido + lo que quedó al día 7.' },
      { eje: 'Producción mixta o carne (pollo, cuy, conejo)', criterio: 'Verificar en unidades o kg que los movimientos en Autoconsumo no se dupliquen al descargar inventario en Ventas.' },
    ],
    erroresYLimites:
      'Error frecuente: ajustar a mano el saldo del sistema para "hacer cuadrar" un faltante sin investigar si se debió a consumo familiar no anotado, error de unidad (bandeja vs. unidad) o merma.',
    preparacion: 'Definir una fecha fija de corte semanal (ej. domingo tarde) para contar el saldo físico en cocina/bodega (5–10 min).',
    practicaInicial: 'Sumar producción del periodo corto elegido, clasificar todos los destinos registrados, contar físicamente lo que queda hoy y conciliar la diferencia si existe (20–30 min).',
    repeticion: 'Repetir el cuadre semanal durante el ensayo para comprobar que las diferencias entre físico y registro disminuyen.',
    rolParticipante: 'Realiza el conteo físico final y explica en qué destino real estuvo cualquier diferencia encontrada.',
    rolFacilitador: 'Ayuda a detectar dónde pudo ocurrir un doble conteo o una omisión sin juzgar el resultado.',
    contingenciaPapel: 'Usar hoja simple de balance semanal (Entradas = Salidas por destino + Saldo físico final).',
    evidenciaAula: 'Presenta tu tabla de balance de un periodo corto mostrando saldo inicial, entradas, salidas por cada destino, saldo físico final y explicación de diferencias si hubo.',
    criteriosLogro: [
      'Clasifica todos los destinos bajo una convención explícita y sin doble conteo.',
      'Compara el saldo teórico contra un conteo físico real.',
      'Documenta cualquier diferencia encontrada sin inventar movimientos.',
    ],
    quiz: [
      {
        pregunta: 'Durante 7 días recogiste 70 huevos aptos (tenías 0 al inicio). Anotaste 28 usados en casa y 30 vendidos, pero en la nevera solo hay 8 huevos. ¿Qué ocurre?',
        opciones: [
          'El balance cuadró exactamente.',
          'Hay un faltante sin explicar de 4 huevos que conviene revisar con el hogar antes de cerrar.',
          'Se deben restar 4 huevos de las ventas aunque ya hayan sido cobrados.',
        ],
        correcta: 1,
        explicacion: '28 + 30 + 8 = 66, frente a 70 entrados: faltan 4 unidades por identificar (ej. consumo en casa o rotura no anotada). Documentarlo permite mejorar la captura.',
      },
      {
        pregunta: '¿Qué principio evita duplicar registros al conciliar producción y autoconsumo?',
        opciones: [
          'Anotar el consumo familiar tanto en ventas con precio cero como en autoconsumo.',
          'Registrar solo lo vendido y estimar lo demás al final del año.',
          'Garantizar que cada unidad salida recibe exactamente un único destino en el inventario.',
        ],
        correcta: 2,
        explicacion: 'Cada unidad producida solo puede ir a un destino (hogar, venta, reserva/otro o descarte); de lo contrario el total no cuadra.',
      },
    ],
    bioCorralHref: '/inventarios/balance',
    bioCorralLabel: 'Consultar balance de inventarios en BioCorral',
    guideSlug: 'balance-inventarios',
  },

  // ─── Módulo 8: Autoconsumo y disponibilidad familiar (RM08 completo - Piloto P1) ───
  {
    canonicalKey: 'RM08.L01',
    conceptoResumen:
      'Nombrar todos los destinos reales del producto en el hogar permite visibilizar cuánto aporta la unidad a la alimentación familiar sin confundirlo con venta en efectivo ni perder el rastro del total.',
    criteriosTecnicos: [
      '<strong>Cinco destinos posibles:</strong> (1) queda para consumo en casa, (2) se vende o intercambia por ingreso, (3) se regala o comparte fuera del hogar, (4) queda en reserva para los próximos días o incubación, (5) se pierde o descarta.',
      '<strong>Conversación con quienes deciden en casa:</strong> quien recoge en el corral no siempre es quien cocina, reparte o vende; alinear el vocabulario evita omisiones silenciosas.',
      '<strong>Sin juicios ni metas nutricionales impuestas:</strong> este módulo ordena la disponibilidad y el acuerdo propio del hogar; no mide ni diagnostica estado nutricional.',
    ],
    adaptacionContexto: [
      { eje: 'Hogar solo autoconsumo (huevos o beneficio familiar)', criterio: 'Distingue lo consumido hoy en casa (huevos de gallina/pato o presas de pollo, cuy o conejo), lo reservado para la semana y lo obsequiado a terceros.' },
      { eje: 'Hogar mixto (casa + venta de excedentes)', criterio: 'Definir regla clara de qué queda primero en casa antes de ofertar excedentes a compradores.' },
    ],
    erroresYLimites:
      'Error frecuente: anotar "autoconsumo" mezclando lo que comió la familia en casa con huevos regalados a terceros o dañados en cocina. Tampoco debe inferirse impacto nutricional médico a partir de un registro de cocina.',
    preparacion: 'Identificar quiénes recogen el producto y quiénes deciden su uso en la cocina o entrega en el hogar (5–10 min).',
    practicaInicial: 'Reconstruir un día reciente completo con las personas del hogar, ubicando cada unidad producida en uno de los destinos sin repetirla y dejando explícito quién toma la decisión diaria (15–25 min).',
    repeticion: 'Confirmar que durante la semana todo el hogar usa las mismas categorías de destino.',
    rolParticipante: 'Clasifica un día real junto con su familia y acuerda quién anotará los destinos.',
    rolFacilitador: 'Facilita la conversación respetando la autonomía familiar, sin imponer cuánto debe comer el hogar.',
    contingenciaPapel: 'Colgar o dejar cerca de cocina/despensa una hoja con casillas de destinos (Casa / Reserva / Regalo / Venta / No aprovechado).',
    evidenciaAula: 'Describe la reconstrucción de un día reciente indicando total disponible, unidades por destino y quién decide cada destino en tu hogar.',
    criteriosLogro: [
      'El hogar clasifica el 100 % de la jornada reconstruida sin doble conteo.',
      'Distingue claramente consumo en casa frente a regalo, reserva, venta y descarte.',
      'Identifica con nombre o rol quién decide sobre el producto en el hogar.',
    ],
    quiz: [
      {
        pregunta: 'Si un hogar obsequió 4 huevos a un familiar que vive en otra casa, consumió 6 en el desayuno y apartó 10 en reserva, ¿cómo deben clasificarse?',
        opciones: [
          'Los 20 como autoconsumo familiar.',
          'Solo anotar los 6 del desayuno y olvidar los demás.',
          '6 consumo en hogar, 4 regalo/entrega a terceros y 10 en reserva disponible.',
        ],
        correcta: 2,
        explicacion: 'Distinguir lo que efectivamente queda para el hogar de regalos externos y reserva evita creer que la familia consumió el doble o que falta inventario.',
      },
      {
        pregunta: '¿Qué NO debe afirmar ni hacer un equipo técnico al trabajar autoconsumo?',
        opciones: [
          'Imponer metas obligatorias de ingesta o declarar mejoras nutricionales médicas basadas solo en el conteo de huevos.',
          'Ayudar a la familia a distinguir destinos para no perder el rastro del inventario.',
          'Proteger la privacidad de los datos familiares.',
        ],
        correcta: 0,
        explicacion: 'El acompañamiento respeta las decisiones del hogar y no sustituye evaluaciones ni intervenciones nutricionales clínicas.',
      },
    ],
    bioCorralHref: '/soberania',
    bioCorralLabel: 'Abrir módulo de Autoconsumo y Soberanía en BioCorral',
    guideSlug: 'soberania-alimentaria',
  },
  {
    canonicalKey: 'RM08.L02',
    conceptoResumen:
      'Un acuerdo semanal traduce una intención general en una práctica concreta para siete días, diferenciando claramente lo que el hogar acuerda probar de una expectativa impuesta desde afuera.',
    criteriosTecnicos: [
      '<strong>Acuerdo vs. expectativa externa:</strong> la meta de disponibilidad nace del hogar según su número de integrantes, gustos y capacidad real del lote.',
      '<strong>Reglas mínimas del acuerdo de 7 días:</strong> qué se aparta o prioriza, quién es responsable de anotarlo cada día, dónde queda registrado (BioCorral o ficha familiar) y qué información familiar es privada.',
      '<strong>Protección explícita de privacidad:</strong> los detalles internos del consumo del hogar solo se comparten si la familia autoriza expresamente mostrarlos en el seguimiento del proyecto.',
    ],
    adaptacionContexto: [
      { eje: 'Aves en postura (gallinas o patos)', criterio: 'Definir por ejemplo: apartar primero una bandeja o cantidad acordada por día/semana para casa antes de destinar excedentes.' },
      { eje: 'Producción por beneficio o ciclo (pollos, cuyes, conejos)', criterio: 'Acordar qué animales o kg se reservan para consumo familiar al cerrar el ciclo o ajustar la ventana al beneficio.' },
    ],
    erroresYLimites:
      'Error frecuente: que el técnico redacte un acuerdo "ideal" que la familia no puede cumplir porque necesita vender esos huevos para comprar alimento concentrado esa misma semana.',
    preparacion: 'Revisar el saldo vivo del lote y la necesidad de caja de los próximos 7 días antes de pactar qué cantidad queda en casa (10 min).',
    practicaInicial: 'Conversar en familia, elegir un ajuste pequeño viable para los próximos siete días y dejar por escrito: práctica acordada, responsable del registro, herramienta (app o ficha) y fecha de revisión al día 7 (20 min).',
    repeticion: 'Sostener el registro pactado durante los 7 días del ensayo sin cambiar la regla a mitad de semana salvo emergencia.',
    rolParticipante: 'Propone y aprueba libremente la meta de la semana y designa al responsable familiar.',
    rolFacilitador: 'Verifica que el acuerdo sea coherente con las finanzas mínimas del lote y asegura confidencialidad de los datos.',
    contingenciaPapel: 'Registrar el acuerdo fechado y firmado/aceptado en la parte superior de la ficha semanal familiar en papel.',
    evidenciaAula: 'Comparte el texto de tu acuerdo semanal (sin exponer datos sensibles que no desees compartir): qué cambio probarán, responsable y fecha de inicio/cierre.',
    criteriosLogro: [
      'Acuerdo fechado por exactamente 7 días y aceptado libremente por el hogar.',
      'Define responsable concreto del registro diario y medio (BioCorral o ficha).',
      'Explicita protección y consentimiento de los datos familiares.',
    ],
    quiz: [
      {
        pregunta: 'Una familia necesita vender al menos 2 cubetas esta semana para pagar un bulto de concentrado, pero quisiera apartar todo para el hogar. ¿Qué debe hacerse al acordar la semana?',
        opciones: [
          'Acordar una reserva realista que respete tanto la alimentación de las aves/caja mínima como la prioridad del hogar.',
          'Prometer que no venderán nada aunque falte comida para las aves la otra semana.',
          'Omitir la venta en los registros durante esa semana.',
        ],
        correcta: 0,
        explicacion: 'Los acuerdos sostenibles parten de las restricciones reales del predio y no obligan a descapitalizar el lote.',
      },
      {
        pregunta: '¿Quién define si los datos de consumo interno de la familia pueden mostrarse en el reporte de un proyecto?',
        opciones: [
          'El software automáticamente al instalar la app.',
          'Exclusivamente los integrantes responsables del hogar mediante consentimiento explícito.',
          'Cualquier integrante del grupo colectivo.',
        ],
        correcta: 1,
        explicacion: 'La información del hogar requiere consentimiento explícito y nunca se expone por defecto.',
      },
    ],
    bioCorralHref: '/soberania',
    bioCorralLabel: 'Registrar acuerdo en Autoconsumo en BioCorral',
    guideSlug: 'soberania-alimentaria',
  },
  {
    canonicalKey: 'RM08.L03',
    conceptoResumen:
      'Leer los siete días registrados implica cruzar destinos contra el balance total de producción, detectar ausencias sin confundirlas con cero y distinguir cuándo registró la familia por sí misma frente al técnico.',
    criteriosTecnicos: [
      '<strong>Cruce con el balance de producción:</strong> sumar los destinos anotados durante los 7 días y compararlos contra la producción total apta del mismo periodo.',
      '<strong>Leer días en blanco con honestidad:</strong> distinguir si un día sin registro significa "ese día nadie anotó" frente a "ese día no hubo consumo/postura".',
      '<strong>Separar autonomía digital de apoyo técnico:</strong> anotar si los datos fueron ingresados directamente por un integrante del hogar (app o ficha) o transcritos con ayuda del técnico en la visita.',
    ],
    adaptacionContexto: [
      { eje: 'Uso directo de BioCorral (aves o especies menores)', criterio: 'Consultar el historial de Soberanía Alimentaria (huevos de gallina/pato o kg de pollo, cuy o conejo) y compararlo con Balance de inventarios.' },
      { eje: 'Uso mixto ficha física + visita', criterio: 'Revisar los días llenados a mano antes de cargar el consolidado en sistema, anotando cualquier día faltante sin rellenar.' },
    ],
    erroresYLimites:
      'Error frecuente: borrar o corregir retroactivamente la ficha de los 7 días para que parezca perfecta, ocultando los días reales en que se olvidó anotar o falló la app.',
    preparacion: 'Reunir los registros de producción y de destinos de los 7 días transcurridos (10 min).',
    practicaInicial: 'Cotejar los destinos de la semana contra el balance de producción, marcar qué días faltaron o tuvieron variación inusual y explicar por escrito al menos una discrepancia o ausencia real (20–30 min).',
    repeticion: 'Antes de la visita de cierre, verificar que el hogar puede abrir y explicar sus propios números.',
    rolParticipante: 'Localiza sus datos de la semana y explica con sus palabras qué pasó en los días de variación o ausencia.',
    rolFacilitador: 'Acompaña el cruce sin corregir en secreto ni reprochar huecos; identifica si hubo una barrera práctica de registro.',
    contingenciaPapel: 'Resaltar con color distinto en la ficha física los días en que no hubo captura frente a los días registrados en cero.',
    evidenciaAula: 'Resume tu lectura de los 7 días: total producido en la semana, total por destino, explicación de una ausencia o discrepancia y quién registró.',
    criteriosLogro: [
      'El hogar recupera por sí mismo la información de la semana (en app o ficha).',
      'Cruza destinos con producción y distingue ausencias de registro de valores en cero.',
      'Explica al menos una discrepancia o variación observada durante el ensayo.',
    ],
    quiz: [
      {
        pregunta: 'Al leer los 7 días en la ficha de autoconsumo, el jueves aparece en blanco y el total semanal muestra 6 huevos menos que la postura. ¿Qué explicación es honesta?',
        opciones: [
          'Escribir 6 huevos el jueves para cerrar la suma exacta aunque nadie recuerde qué pasó.',
          'Dejar constancia de que el jueves faltó captura y verificar con el hogar si esos 6 huevos fueron usados ese día o si siguen en reserva.',
          'Descontar esos 6 huevos del galpón como mortalidad.',
        ],
        correcta: 1,
        explicacion: 'Mantener visible la ausencia y corroborarla con la familia enseña a leer los límites del dato sin maquillar cifras.',
      },
      {
        pregunta: '¿Por qué es importante registrar si los 7 días los capturó el hogar o el técnico?',
        opciones: [
          'Para calificar con menor nota al hogar si pidió ayuda.',
          'No tiene importancia mientras la base de datos tenga filas.',
          'Para saber si la práctica de registro realmente es autónoma para la familia o depende de la presencia del técnico.',
        ],
        correcta: 2,
        explicacion: 'Evaluar adopción requiere distinguir registro autónomo de registro asistido.',
      },
    ],
    bioCorralHref: '/soberania',
    bioCorralLabel: 'Revisar historial semanal en BioCorral',
    guideSlug: 'balance-inventarios',
  },
  {
    canonicalKey: 'RM08.L04',
    conceptoResumen:
      'En la visita o llamada de revisión, la familia contrasta lo acordado frente a lo realmente observado, distingue producto reservado, valor estimado de reposición e ingreso por venta, y decide si mantiene, ajusta o suspende el acuerdo.',
    criteriosTecnicos: [
      '<strong>Tres valores económicos distintos:</strong> (1) el producto que se consume en casa representa ahorro al no comprarlo (valor de reposición estimado), (2) lo reservado sigue disponible en inventario, (3) lo efectivamente cobrado por ventas es ingreso en efectivo.',
      '<strong>Decisión con base en los propios datos:</strong> mantener el acuerdo tal cual, ajustarlo (ej. cambiar cantidad o frecuencia de registro) o suspenderlo por un motivo claro del hogar.',
      '<strong>Separar desempeño de uso digital:</strong> una familia puede haber mejorado o sostenido su acuerdo en cocina aunque haya preferido llevar la cuenta en cuaderno físico.',
    ],
    adaptacionContexto: [
      { eje: 'Segunda visita presencial en predio (multiespecie)', criterio: 'La familia toma la palabra primero para contar qué ocurrió durante los 7 días con huevos o beneficio (gallinas, pollos, patos, cuyes o conejos); el técnico contrasta con el balance.' },
      { eje: 'Seguimiento por llamada o mensajería', criterio: 'Revisar los tres números clave acordados y registrar de común acuerdo la decisión de continuidad o ajuste.' },
    ],
    erroresYLimites:
      'Error frecuente: que el técnico concluya que el ensayo "mejoró la nutrición del hogar" sin medición nutricional válida, o que imponga continuar una práctica que la familia percibe como pesada e inútil.',
    preparacion: 'Preparar en el hogar la lectura de los 7 días y listar qué fue fácil y qué estorbó en la rutina (10 min).',
    practicaInicial: 'Conversar los resultados previstos frente a los observados, valorar cuánto hubiera costado comprar lo consumido en casa frente a lo ingresado por ventas si aplica, y documentar la decisión de mantener, ajustar o suspender con razones explícitas (20–30 min).',
    repeticion: 'Si se decide mantener o ajustar, fijar una fecha de chequeo posterior en el ciclo de continuidad.',
    rolParticipante: 'Explica los resultados observados y toma la decisión soberana de mantener, cambiar o detener el acuerdo.',
    rolFacilitador: 'Ayuda a comparar previsto vs. observado, distingue ahorro estimado de caja en efectivo y documenta razones sin imponer metas.',
    contingenciaPapel: 'Completar el recuadro final de "Decisión familiar después de 7 días" en la misma ficha semanal.',
    evidenciaAula: 'Presenta la ficha de cierre familiar: comparación previsto vs. observado, separación entre autoconsumo/reposición y venta, y decisión tomada con sus razones.',
    criteriosLogro: [
      'Contrasta explícitamente lo previsto al inicio con lo observado en los 7 días.',
      'Distingue valor de reposición en hogar, saldo en reserva e ingreso en efectivo.',
      'Documenta decisión (mantener, ajustar o suspender) respaldada por los datos, sin inferir impacto nutricional médico.',
    ],
    quiz: [
      {
        pregunta: 'Si la familia consumió en casa 30 huevos que en tienda local valdrían $18.000 COP, ¿qué es correcto registrar sobre esos $18.000?',
        opciones: [
          'Anotarlos como dinero ingresado en efectivo en caja de ventas.',
          'Considerar que tuvieron cero valor económico porque no entró dinero.',
          'Reconocerlos como valor estimado de reposición/ahorro para el hogar, separado del efectivo real por ventas.',
        ],
        correcta: 2,
        explicacion: 'El autoconsumo ahorra compra (valor de reposición), pero no genera efectivo disponible en caja para pagar concentrado.',
      },
      {
        pregunta: 'Después de 7 días, el hogar concluye que anotar cada huevo a diario toma mucho tiempo, pero apartar una bandeja cada lunes y verificar el domingo sí funciona. ¿Qué decisión procede?',
        opciones: [
          'Ajustar el acuerdo a conteo semanal los domingos respaldado por esa experiencia observada.',
          'Forzar el registro diario obligatorio para no romper la plantilla.',
          'Suspender todo seguimiento porque no fue diario.',
        ],
        correcta: 0,
        explicacion: 'El ensayo sirve justamente para adaptar la regla a lo que es viable sostener en cada hogar.',
      },
    ],
  },

  // ─── Módulo 14: Evaluación, transferencia y continuidad (RM14 completo) ───
  {
    canonicalKey: 'RM14.L01',
    conceptoResumen:
      'Saber explicar una regla en clase o hacer clic en el portal no demuestra competencia operativa: la evaluación válida observa el desempeño ejecutado en un caso real (o simulación explícitamente rotulada) bajo una rúbrica de cuatro niveles.',
    criteriosTecnicos: [
      '<strong>Saber declarativo vs. desempeño observado:</strong> responder un quiz mide comprensión básica, pero demostrar la práctica exige ejecutarla en condiciones reales sin que nadie la haga por el participante.',
      '<strong>Cuatro niveles de rúbrica obligatorios:</strong> (1) <em>Autónomo</em>: ejecuta y explica en su contexto sin dictado; (2) <em>Con apoyo</em>: ejecuta con ayuda identificable anotando cuál; (3) <em>No demostrado</em>: hubo oportunidad y aún no cumple criterio; (4) <em>No observable</em>: no existió ocasión real y no cuenta como fallo.',
      '<strong>Rotular simulaciones con honestidad:</strong> cuando no hay un evento real disponible (ej. aviso sanitario o corrección de lote), puede evaluarse mediante simulación siempre que quede rotulada explícitamente como simulada.',
    ],
    adaptacionContexto: [
      { eje: 'Demostración en predio o unidad (todas las especies)', criterio: 'El participante ejecuta la práctica elegida (postura en gallinas/patos, pesaje en pollos o control de gazapos/crías en cuyes o conejos) mientras el evaluador observa en silencio y solo anota apoyos.' },
      { eje: 'Evaluación de grupo o simulación', criterio: 'Marcar explícitamente en el registro de evidencia "Evaluación en caso simulado" cuando no corresponda a operación viva.' },
    ],
    erroresYLimites:
      'Error frecuente: calificar "aprobado" por asistencia al taller o consumo de lecturas, o castigar como fallo cuando un hecho no pudo observarse por falta de ciclo o evento activo.',
    preparacion: 'Revisar los criterios de logro de la práctica priorizada en tu ruta antes de la demostración (5–10 min).',
    practicaInicial: 'Ejecutar la práctica completa en tu unidad (sin dictado en lo posible) y repetir específicamente aquel punto donde hubo duda o error durante el ensayo previo (20–30 min).',
    repeticion: 'Anotar el nivel real obtenido en la rúbrica y qué punto requiere refuerzo si quedó "Con apoyo" o "No demostrado".',
    rolParticipante: 'Ejecuta la tarea real de principio a fin y explica con sus palabras el porqué de cada paso.',
    rolFacilitador: 'Observa, anota exactamente qué apoyo prestó si intervino y evita tocar la pantalla o decidir en lugar del participante.',
    contingenciaPapel: 'Evaluar sobre el cuaderno o ficha física usando exactamente la misma rúbrica de 4 niveles.',
    evidenciaAula: 'Sube la evidencia de tu demostración (nota o archivo) detallando si fue caso real o simulación, qué parte ejecutaste sin ayuda y si requeriste algún apoyo específico.',
    criteriosLogro: [
      'Distingue ejecución observada de respuesta teórica o simulada.',
      'Aplica los 4 niveles de rúbrica especificando exactamente qué apoyo hubo, si aplica.',
      'No penaliza casos clasificados como No observable por ausencia de evento.',
    ],
    quiz: [
      {
        pregunta: 'Durante la evaluación, el productor logró cuadrar el balance físico, pero necesitó que el técnico le recordara cómo abrir la pantalla de inventarios en el celular. ¿Qué nivel corresponde?',
        opciones: [
          'Con apoyo, anotando explícitamente que el apoyo fue recordar la navegación hacia inventarios.',
          'Autónomo, porque al final el número quedó bien.',
          'No demostrado, porque debió usar el celular sin ninguna indicación.',
        ],
        correcta: 0,
        explicacion: 'El nivel Con apoyo documenta exactamente qué se ejecutó bien y qué ayuda puntual necesitó, orientando el siguiente refuerzo.',
      },
      {
        pregunta: 'El módulo incluye verificar un evento sanitario real, pero ningún animal presentó síntomas ni novedad durante el mes. ¿Cómo se registra en la rúbrica?',
        opciones: [
          'No demostrado, como fallo de aprendizaje.',
          'No observable por ausencia de evento real (o simulación rotulada aparte si se ensayó caso ficticio).',
          'Autónomo automáticamente.',
        ],
        correcta: 1,
        explicacion: 'Nunca se castiga como fallo aquello para lo que no existió oportunidad real de observación.',
      },
    ],
    bioCorralHref: '/analisis/kpis',
    bioCorralLabel: 'Consultar indicadores operativos en BioCorral',
    guideSlug: 'kpis-reportes',
  },
  {
    canonicalKey: 'RM14.L02',
    conceptoResumen:
      'Transferencia significa volver a ejecutar la práctica en la operación normal cuando ya pasó el impulso de la primera sesión o visita; ver un video o completar un formulario una vez no prueba continuidad.',
    criteriosTecnicos: [
      '<strong>Primera práctica vs. repetición posterior:</strong> la adopción real se observa en una ventana posterior comparable (ej. 15, 30 o 45 días según el ritmo del ciclo) revisando si el hábito siguió vivo.',
      '<strong>Verificación objetiva:</strong> cotejar historial en BioCorral, cuaderno del predio, observación en visita o confirmación verificable por llamada.',
      '<strong>Honestidad ante ausencia de prueba:</strong> si no fue posible verificar el periodo posterior, el estado queda registrado explícitamente como "no verificado" en lugar de suponer continuidad.',
    ],
    adaptacionContexto: [
      { eje: 'Práctica diaria o semanal (postura en gallinas/patos o ceba en pollos)', criterio: 'Verificar en registros continuos a las 2–4 semanas si la captura y lectura siguen activas.' },
      { eje: 'Práctica por ciclo o parto (incubación, reemplazo, cuyes o conejos)', criterio: 'Ajustar la fecha de revisión al próximo hito biológico real en lugar de forzar cortes fijos de 15/45/90 días sin sentido.' },
    ],
    erroresYLimites:
      'Error frecuente: asumir que quien no usó la aplicación abandonó la práctica, cuando en realidad la siguió aplicando en papel o con apoyo de un familiar en casa.',
    preparacion: 'Revisar qué periodo transcurrió desde la demostración inicial y qué evidencia de repetición corresponde buscar (5–10 min).',
    practicaInicial: 'Cotejar los registros de un periodo posterior real (en BioCorral o ficha física), identificar fecha, frecuencia sostenida y nivel de autonomía actual frente al primer intento (15–25 min).',
    repeticion: 'Documentar qué obstáculo apareció (falta de señal, tiempo, insumo o cambio de responsable) si la práctica se interrumpió.',
    rolParticipante: 'Muestra los registros posteriores de su operación normal o explica qué impidió sostener la práctica.',
    rolFacilitador: 'Contrasta evidencia real con respeto, registra barreras reales de uso y evita presionar respuestas positivas.',
    contingenciaPapel: 'Validar fotografías del cuaderno físico fechado cuando el predio no sincronizó datos digitales.',
    evidenciaAula: 'Registra la verificación de repetición posterior indicando fecha revisada, cuántas repeticiones se constataron, nivel actual de apoyo (o "no verificado" si faltó prueba) y si apareció algún obstáculo.',
    criteriosLogro: [
      'Indica fechas exactas del periodo posterior revisado.',
      'Documenta grado actual de apoyo y separa repetición práctica de clics en el portal.',
      'Registra "no verificado" y su motivo cuando falta evidencia comparable.',
    ],
    quiz: [
      {
        pregunta: 'Un usuario completó todas las lecturas del curso en Formación, pero en las 3 semanas siguientes no registró movimientos ni en app ni en ficha física. ¿Se puede certificar transferencia de la práctica?',
        opciones: [
          'Sí, porque ya completó el 100 % del contenido en el aula.',
          'No; las lecturas muestran consumo de contenido, no transferencia ni repetición en la operación normal.',
          'Sí, siempre que responda el cuestionario final.',
        ],
        correcta: 1,
        explicacion: 'Consumir contenido o hacer clic no equivale a haber repetido la práctica en condiciones reales de campo.',
      },
      {
        pregunta: 'Si un técnico no logró visitar ni contactar al productor en el mes de seguimiento, ¿qué estado corresponde anotar?',
        opciones: [
          '"Práctica abandonada" por defecto.',
          '"Sostenida" suponiendo que siguió igual.',
          '"No verificado", explicando que no se realizó el contacto o revisión del periodo.',
        ],
        correcta: 2,
        explicacion: 'La transparencia de evidencia obliga a registrar "no verificado" cuando no se pudo comprobar.',
      },
    ],
    bioCorralHref: '/analisis/adopcion',
    bioCorralLabel: 'Consultar continuidad en BioCorral',
    guideSlug: 'kpis-reportes',
  },
  {
    canonicalKey: 'RM14.L03',
    conceptoResumen:
      'Leer los resultados exige comparar el periodo posterior contra la línea base con la misma unidad, separando lo que es cambio productivo, lo que es simple uso digital y los límites reales de atribución.',
    criteriosTecnicos: [
      '<strong>Comparar solo sobre base comparable:</strong> misma unidad (ej. huevos por semana, % postura, saldo de bodega en kg), mismo alcance y periodo equivalente; si no hubo línea base comparable, no se declara mejora.',
      '<strong>Cinco dimensiones separadas:</strong> cobertura, aprendizaje observado, práctica sostenida, resultado en la unidad y adopción de herramienta digital son cosas distintas.',
      '<strong>Límites de atribución explícitos:</strong> clima extremo, entrega de insumos/aves externas, enfermedades o cambios de precio en el mercado también explican cambios; el curso aislado nunca se atribuye todo el impacto.',
    ],
    adaptacionContexto: [
      { eje: 'Piloto familiar de autoconsumo', criterio: 'Observar cambio en claridad del destino semanal y continuidad de registro sin prometer impactos médicos ni de ingresos no medidos.' },
      { eje: 'Unidad con metas de costos o ventas', criterio: 'Contrastando indicador económico contra línea base, anotando variaciones de precio de concentrado o clima en el mismo periodo.' },
    ],
    erroresYLimites:
      'Error frecuente: presentar una mejora temporal en postura, ganancia de peso en pollos o destetes en cuyes/conejos y patos causada por entrega de lotes nuevos o clima favorable como efecto exclusivo de una microlección.',
    preparacion: 'Poner lado a lado la ficha de línea base inicial y los datos consolidados del periodo de seguimiento (10 min).',
    practicaInicial: 'Calcular o revisar el cambio observado en el indicador acordado, listar explícitamente interrupciones, cambios externos del contexto o datos faltantes y redactar una conclusión prudente con límites claros (20–30 min).',
    repeticion: 'Usar esta misma regla de lectura honesta al evaluar cualquier nuevo ensayo futuro en la granja.',
    rolParticipante: 'Interpreta qué cambió en su unidad y señala factores externos (clima, precios, edad del lote, imprevistos).',
    rolFacilitador: 'Evita atribuir impactos mágicos al curso o a la app y deja documentados los límites del método.',
    contingenciaPapel: 'Dibujar en hoja una tabla de dos columnas ("Antes · Línea base" vs. "Después · Seguimiento" + fila de "Factores del entorno").',
    evidenciaAula: 'Redacta tu lectura comparada: indicador con unidad y periodo, valor en línea base, valor observado después, contexto/interrupciones y alcance o límite de la conclusión.',
    criteriosLogro: [
      'Usa la misma unidad y periodo comparable entre línea base y cierre.',
      'Anota explícitamente cambios del contexto, faltantes o interrupciones.',
      'No declara mejora cuando falta línea base comparable ni confunde uso de app con resultado productivo.',
    ],
    quiz: [
      {
        pregunta: 'Un lote aumentó su postura total en el mes de cierre porque el proyecto entregó 15 gallinas nuevas en edad de pico a mitad del ensayo. ¿Qué afirmación es honesta?',
        opciones: [
          'La capacitación incrementó en 50 % la productividad biológica por sí sola.',
          'No es necesario mencionar la entrega de las aves nuevas en la lectura.',
          'Se registró aumento de unidades recogidas en el periodo, influido directamente por la incorporación de 15 aves nuevas, por lo que no se atribuye únicamente a la formación.',
        ],
        correcta: 2,
        explicacion: 'Cuando entran activos productivos nuevos, el aumento de volumen responde al paquete completo y debe señalarse como límite de atribución.',
      },
      {
        pregunta: '¿Qué requisito impide declarar una mejora estadística al revisar un periodo?',
        opciones: [
          'Ausencia de una línea base comparable medida en la misma unidad y condiciones.',
          'Que la captura se haya hecho en ficha física en lugar de tablet.',
          'Que la familia haya ajustado la práctica a mitad del ciclo.',
        ],
        correcta: 0,
        explicacion: 'Sin punto de referencia comparable no existe base objetiva para afirmar cambio.',
      },
    ],
  },
  {
    canonicalKey: 'RM14.L04',
    conceptoResumen:
      'Cerrar un ciclo formativo es acordar quién sostiene el cambio hacia adelante, cuál es el mínimo seguimiento útil (y qué deja de recogerse por innecesario) o documentar un cierre justificado si no conviene seguir.',
    criteriosTecnicos: [
      '<strong>Rutina futura sostenible:</strong> definir frecuencia realista (ej. balance semanal en 10 minutos los domingos), responsable concreto dentro de la unidad y próximo punto de revisión.',
      '<strong>Descontinuar registros superfluos:</strong> si un formato o dato adicional sirvió solo para el ensayo diagnóstico y ya cumplió su ciclo, acordar dejar de recogerlo para no fatigar a la familia.',
      '<strong>Traspaso y cierre de datos compartidos:</strong> conforme al consentimiento inicial, aclarar hasta cuándo se comparte evidencia con un proyecto externo y cómo conserva el productor su propio historial en BioCorral o cuaderno.',
    ],
    adaptacionContexto: [
      { eje: 'Continuidad autónoma de la unidad (aves, patos, cuyes o conejos)', criterio: 'Dejar configurado únicamente lo indispensable según especie en BioCorral (o ficha familiar) y pactar fecha de revisión opcional.' },
      { eje: 'Cierre de cohorte o proyecto temporal', criterio: 'Entregar el acta de continuidad con pendientes, responsable en territorio si aplica y revocación/expiración de compartición temporal de datos.' },
    ],
    erroresYLimites:
      'Error frecuente: mantener indefinidamente decenas de reportes que ya nadie lee, o terminar el proyecto sin dejar claro a quién acudir ante una alerta sanitaria o técnica futura.',
    preparacion: 'Revisar qué prácticas del ensayo merecen volverse rutina permanente y qué anotaciones fueron demasiado pesadas (10 min).',
    practicaInicial: 'Redactar el plan breve de continuidad (o acta de cierre justificado) definiendo rutina que continúa, responsable, datos que se conservan, datos que dejan de pedirse y siguiente hito de control (15–25 min).',
    repeticion: 'Confirmar al siguiente hito si la rutina simplificada se mantuvo con comodidad.',
    rolParticipante: 'Elige qué rutina adopta de forma permanente, nombra al responsable y confirma el cierre de compartición si culmina un acompañamiento.',
    rolFacilitador: 'Entrega criterios finales con claridad, evita crear dependencia y cierra la ficha de acompañamiento ordenadamente.',
    contingenciaPapel: 'Firmar/anotar el cierre breve en el reverso de la última ficha familiar o acta grupal.',
    evidenciaAula: 'Sube tu acta o plan de continuidad con: (1) rutina que sigue y frecuencia, (2) responsable, (3) qué se deja de recoger por innecesario y (4) próximos pendientes o cierre.',
    criteriosLogro: [
      'Define rutina futura realista, responsable y próximo punto de verificación.',
      'Explicita qué evidencia se conserva y qué registro deja de recopilarse.',
      'Si opta por cerrar o suspender una práctica, deja razones y pendientes documentados.',
    ],
    quiz: [
      {
        pregunta: 'Al terminar un piloto de 7 días intensivos, la familia entiende el balance, pero dice que llenar notas largas cada tarde resulta pesado. ¿Cuál es la mejor decisión de continuidad?',
        opciones: [
          'Mantener únicamente el dato mínimo esencial en casa y un cuadre semanal de 10 minutos, dejando de pedir notas que ya no aportan decisión.',
          'Exigir las mismas notas largas para todo el año.',
          'Eliminar todo tipo de seguimiento y borrar el historial.',
        ],
        correcta: 0,
        explicacion: 'Sostener el cambio en el tiempo requiere simplificar al mínimo necesario y retirar cargas innecesarias.',
      },
      {
        pregunta: 'Al concluir un proyecto de acompañamiento con datos compartidos temporalmente, ¿qué corresponde acordar en el cierre?',
        opciones: [
          'Mantener abierta la compartición de datos privados indefinidamente sin fecha límite.',
          'Dejar claro que el historial operativo permanece en poder de la granja/hogar y cerrar o renovar expresamente el permiso de compartición externa.',
          'Entregar los datos de la unidad a terceros sin consultar.',
        ],
        correcta: 1,
        explicacion: 'La soberanía de datos exige acordar claramente su custodia, vencimiento de permisos y continuidad.',
      },
    ],
    bioCorralHref: '/exportar',
    bioCorralLabel: 'Consultar respaldos y cierre en BioCorral',
    guideSlug: 'kpis-reportes',
  },
];
