/**
 * Especificaciones pedagógicas completas de las 27 lecciones restantes del Curso Maestro
 * (cobertura de Pilotos P2, P3, P4, P5, P7 y consolidación integral de los 14 módulos / 56 lecciones).
 * Regla editorial: cero códigos internos visibles (RMxx, Px, esc-*) en el contenido para estudiantes.
 */

export const RESTANTE_P2_TO_P7_LESSON_SPECS = [
  // ─── Módulo 2: Registro, identidad y trabajo sin señal (RM02.L01, RM02.L04) ───
  {
    canonicalKey: 'RM02.L01',
    conceptoResumen:
      'Antes de capturar cualquier número, el registrador identifica con exactitud sobre qué nivel actúa: todo el predio, una ubicación física, un lote homogéneo o un animal individual.',
    criteriosTecnicos: [
      '<strong>Tres niveles que nunca se confunden:</strong> (1) <em>predio o granja</em> (compras generales o gastos fijos compartidos); (2) <em>lote o cohorte</em> (grupo de aves, pollos, patos, cuyes o conejos que ingresan o producen juntos); (3) <em>ejemplar o pareja reproductora</em> (solo cuando el proyecto lleva seguimiento individual).',
      '<strong>Regla anti-lotes fantasma:</strong> nunca crear un lote duplicado con otro nombre porque no apareció a primera vista en pantalla; siempre buscar el código o nombre vigente primero.',
      '<strong>Uso opcional de etiquetas QR o placas físicas:</strong> cuando el predio tiene varios corrales, pozas o jaulas y el escáner está habilitado, la placa confirma la ubicación exacta antes de digitar.',
    ],
    adaptacionContexto: [
      { eje: 'Pequeña granja con lotes mixtos', criterio: 'Mantener un identificador claro por cada grupo (ej. ponedoras corral 1, pollos ceba febrero, pozas cuyes A) sin abrir fichas individuales innecesarias.' },
      { eje: 'Unidad con reproductores o manejo por poza/jaula', criterio: 'Definir qué eventos van por poza/jaula (ej. nacimientos en conejos o cuyes) y cuáles quedan a nivel general de granja.' },
    ],
    erroresYLimites:
      'Error frecuente: crear tres lotes distintos para el mismo galpón ("gallinas", "lote rojo", "ponedoras 2") partiendo el historial en pedazos que después nadie puede conciliar.',
    preparacion: 'Listar en papel o consultar en BioCorral los nombres de todas las ubicaciones y lotes vivos actuales del predio (5–10 min).',
    practicaInicial: 'Relacionar dos eventos reales distintos del predio con sus identificadores exactos (un evento por lote y otro por ubicación/predio), probando la lectura por QR o selector solo si está habilitado en el piloto (15–20 min).',
    repeticion: 'Antes de registrar una semana nueva, confirmar que todas las personas que anotan usan exactamente los mismos nombres de lote.',
    rolParticipante: 'Ubica físicamente cada lote y selecciona su identificador vigente sin crear duplicados.',
    rolFacilitador: 'Verifica que el esquema de nombres coincida con la escala real del predio sin exigir complejidad innecesaria.',
    contingenciaPapel: 'Pegar una tarjeta legible con el nombre y especie del lote en la puerta de cada corral, galpón o poza.',
    evidenciaAula: 'Enumera tus lotes/ubicaciones reales, distingue qué evento se anota por lote frente a todo el predio y confirma cómo evitas lotes repetidos.',
    criteriosLogro: [
      'Distingue claramente predio, ubicación física, lote y animal individual según su sistema.',
      'Localiza dos casos reales con sus identificadores vigentes sin crear lotes alternos.',
      'Verifica compatibilidad de nombres entre cuaderno físico y aplicación.',
    ],
    quiz: [
      {
        pregunta: 'En el galpón de ponedoras ya existe un lote llamado "Postura 1", pero el lunes otro integrante de la familia no lo vio en su lista rápida y creó "Gallinas piso" para anotar los huevos de ese día. ¿Qué problema genera?',
        opciones: [
          'Mejora la precisión porque separa los huevos del lunes de los del martes.',
          'No afecta el inventario mientras las gallinas estén en la misma granja.',
          'Divide el historial de postura y alimento en dos lotes ficticios impidiendo leer producción y costos reales.',
        ],
        correcta: 2,
        explicacion: 'Crear lotes alternos para un mismo grupo rompe toda lectura de balance, postura y costos unitarios.',
      },
      {
        pregunta: '¿Qué movimiento corresponde asignar a nivel de predio/ubicación general en vez de atribuirlo solo a una poza de cuyes si comparte medidor?',
        opciones: [
          'Una factura general de agua o electricidad compartida por varios alojamientos antes de definir criterio de reparto.',
          'Los gazapos destetados dentro de esa única poza.',
          'El conteo diario de huevos de un corral cerrado.',
        ],
        correcta: 0,
        explicacion: 'Cada hecho se registra en el nivel real en que ocurre para no distorsionar costos por lote.',
      },
    ],
    bioCorralHref: '/animales',
    bioCorralLabel: 'Identificar lotes y ubicaciones en BioCorral',
    guideSlug: 'gestionar-gallinas',
  },
  {
    canonicalKey: 'RM02.L04',
    conceptoResumen:
      'Convertir el registro en un hábito sostenible exige asociarlo a un momento fijo de la rutina diaria y usarlo semanalmente para responder una pregunta propia, en lugar de llenar casillas sin utilidad.',
    criteriosTecnicos: [
      '<strong>Anclar la captura a una acción física:</strong> anotar justo al recoger huevos, al cerrar bodega en la tarde o al pesar animales el fin de semana cuesta menos esfuerzo que intentar reconstruir cinco días después.',
      '<strong>Regla de retorno útil:</strong> todo dato exigido debe responder una decisión concreta del productor o grupo (cuánto alimento queda, qué lote baja consumo, cuánto se puede ofrecer); si un campo no responde nada, se simplifica.',
      '<strong>Lectura de progreso propia:</strong> consultar el resumen cada 7 días convierte el trabajo de registro en herramienta propia y no en tarea para entregar al técnico.',
    ],
    adaptacionContexto: [
      { eje: 'Hogar o unidad pequeña (aves, patos, cuyes, conejos)', criterio: 'Acordar un único momento de cierre al día de 3 minutos en cocina o bodega usando libreta o celular.' },
      { eje: 'Unidad comercial con varios encargados', criterio: 'Fijar turno de entrega y revisión rápida de cierre semanal antes de hacer pedidos de alimento o despachos.' },
    ],
    erroresYLimites:
      'Error frecuente: pedir 20 datos diarios por presión externa hasta que el productor se agota y abandona por completo el cuaderno o la app en la segunda semana.',
    preparacion: 'Definir una única pregunta semanal propia que quieras responder con tus registros (ej. "¿cuántos días alcanza el alimento?" o "¿qué lote produce más apto?") (5–10 min).',
    practicaInicial: 'Sostener el registro mínimo acordado durante el intervalo definido en la ruta (7 días o ciclo corto) y consultar los datos guardados al cierre para responder explícitamente tu pregunta propia (15–20 min).',
    repeticion: 'Mantener el horario fijo de captura y ajustar la hora o formato si notas días olvidados consecutivos.',
    rolParticipante: 'Elige su momento diario práctico, sostiene la captura y formula la respuesta obtenida con sus propios datos.',
    rolFacilitador: 'Ayuda a recortar campos redundantes y valida que el productor consulte su información en vez de mirar solo informes técnicos.',
    contingenciaPapel: 'Dejar lápiz atado a la tabla de registro colgada en bodega/corral para anotar al momento y revisar cada domingo.',
    evidenciaAula: 'Comparte la pregunta que guiaba tu semana de registro, cuántos días lograste capturar en el momento acordado y la respuesta concreta que viste en tus datos.',
    criteriosLogro: [
      'El registro permanece usable y completo durante el intervalo pactado sin reconstrucciones tardías.',
      'El participante responde una pregunta operativa propia leyendo sus datos.',
      'Identifica y simplifica cualquier paso del registro que resulte pesado.',
    ],
    quiz: [
      {
        pregunta: 'Un productor registra juiciosamente sus datos durante siete días en su unidad, pero nunca mira los resúmenes ni los usa para decidir compras, destinos o ventas. ¿Qué ocurre con el hábito a mediano plazo?',
        opciones: [
          'Tiende a abandonarse pronto, porque si el dato no responde ninguna decisión útil se vuelve carga sin sentido.',
          'Se fortalece automáticamente aunque no sirva para ninguna decisión.',
          'Debe obligarse a llenar el doble de casillas para motivarse.',
        ],
        correcta: 0,
        explicacion: 'El hábito solo se sostiene cuando el dato ahorra errores, dinero o tiempo en una decisión real.',
      },
      {
        pregunta: '¿Cuál es el mejor momento para capturar las unidades recogidas o el insumo servido en el corral?',
        opciones: [
          'Al finalizar el mes sumando recibos perdidos.',
          'Justo al terminar la labor física en un horario fijo de menos de 3 minutos, en papel o en la app.',
          'Solo cuando llega el técnico de visita.',
        ],
        correcta: 1,
        explicacion: 'Anclar la captura al cierre inmediato de la tarea física elimina olvidos y dobles trabajos.',
      },
    ],
    bioCorralHref: '/analisis/adopcion',
    bioCorralLabel: 'Consultar continuidad del registro en BioCorral',
    guideSlug: 'kpis-reportes',
  },

  // ─── Módulo 3: Instalaciones, equipos y bienestar (RM03.L02..L04) ───
  {
    canonicalKey: 'RM03.L02',
    conceptoResumen:
      'Inspeccionar instalaciones con orden distingue entre un equipo roto, un problema de acceso para el animal y una tarea de mantenimiento rutinario, usando criterios específicos por especie.',
    criteriosTecnicos: [
      '<strong>Tres hallazgos diferentes:</strong> (1) <em>daño físico</em> (malla suelta, niple goteando, tabla partida); (2) <em>problema de acceso</em> (bebedero muy alto para pollitos o cuyes, comedero bloqueado, poca sombra); (3) <em>mantenimiento preventivo</em> (limpiar filtros, tensar cortinas, cambiar cama húmeda).',
      '<strong>Lista adaptada por especie:</strong> en gallinas y pollos revisar perchas/nidales y altura de tolvas; en patos drenaje y tanques sin barro; en conejos y cuyes estado de rejillas, pisos anti-pododermatitis y protección contra corrientes.',
      '<strong>Priorizar un solo hallazgo accionable:</strong> no listar 15 reparaciones imposibles; ordenar qué pone en riesgo inmediato el agua, seguridad o cama para actuar ya.',
    ],
    adaptacionContexto: [
      { eje: 'Aves en piso o semi-pastoreo (gallinas, pollos, patos)', criterio: 'Verificar fugas de bebederos que empapan la viruta, altura de borde respecto al dorso y cierres seguros contra depredadores nocturnos.' },
      { eje: 'Jaulas o pozas (cuyes y conejos)', criterio: 'Revisar aristas cortantes en alambres/tablas, humedad acumulada bajo chupos y ventilación sin chiflones directos.' },
    ],
    erroresYLimites:
      'Error frecuente: aplicar listas estandarizadas diseñadas para granjas tecnificadas industriales a unidades familiares rurales, o intentar reparaciones eléctricas sin personal calificado.',
    preparacion: 'Adaptar una lista corta de 5 a 7 puntos físicos reales según las especies que maneja tu predio (5–10 min).',
    practicaInicial: 'Recorrer las áreas operativas junto al técnico o en rutina guiada usando la lista corta, señalar ubicación y prioridad de los hallazgos encontrados y definir responsable de cada punto (20–30 min).',
    repeticion: 'Hacer una ronda semanal rápida sobre los puntos críticos detectados (especialmente niples, techos tras lluvias y mallas).',
    rolParticipante: 'Inspecciona sus equipos y prioriza qué condición afecta más el bienestar diario del lote.',
    rolFacilitador: 'Aporta criterio técnico por especie y separa arreglos de rutina de intervenciones eléctricas o estructurales que requieren especialista.',
    contingenciaPapel: 'Llevar hoja de chequeo por corral/poza con columnas: Equipo/Ubicación, Señal observada, Prioridad y Responsable.',
    evidenciaAula: 'Presenta tu lista de inspección con especie/etapa, al menos 3 elementos revisados, ubicación de un hallazgo priorizado y responsable asignado.',
    criteriosLogro: [
      'Lista ajustada realmente a la especie y escala de la unidad.',
      'Distingue daño, problema de acceso y rutina de mantenimiento.',
      'Prioriza un hallazgo concreto con ubicación, señal y responsable.',
    ],
    quiz: [
      {
        pregunta: 'En un corral de patos y gallinas ves un bebedero perfectamente sano pero colgado tan alto que los animales jóvenes no alcanzan a tomar agua. ¿Cómo se clasifica el hallazgo?',
        opciones: [
          'Daño grave del plástico que obliga a comprar equipo nuevo.',
          'Problema de acceso/regulación por etapa, corregible ajustando altura de forma segura y sin costo.',
          'Falta de alimento concentrado.',
        ],
        correcta: 1,
        explicacion: 'Muchas caídas de consumo vienen de altura o ubicación inadecuada del equipo, no de rotura física.',
      },
      {
        pregunta: 'Durante la inspección notas cables eléctricos pelados cerca de una criadora de pollos con humedad en el piso. ¿Cuál es la prioridad correcta?',
        opciones: [
          'Dejarlo para fin de mes mientras arreglas primero las puertas del corral.',
          'Ignorarlo porque no afecta el número de comederos.',
          'Marcar riesgo crítico inmediato de seguridad, aislar la zona y coordinar reparación con personal eléctrico competente antes de continuar.',
        ],
        correcta: 2,
        explicacion: 'Riesgos eléctricos o estructurales siempre son prioridad crítica y exigen intervención calificada.',
      },
    ],
    bioCorralHref: '/operaciones/mantenimiento',
    bioCorralLabel: 'Registrar revisión y mantenimiento en BioCorral',
    guideSlug: 'mantenimiento',
  },
  {
    canonicalKey: 'RM03.L03',
    conceptoResumen:
      'Hacer un ajuste pequeño y seguro significa ejecutar una única mejora de bajo riesgo sobre el hallazgo priorizado, comprobando antes y después que no se traslada el problema hacia otro corral o etapa.',
    criteriosTecnicos: [
      '<strong>Cambio de bajo riesgo y reversible:</strong> bajar/nivelar bebederos, colocar base drenante bajo tanques de patos, corregir fuga de acople, poner protección contra viento en poza de cuyes o reparar una malla exterior.',
      '<strong>Vigilar desplazamiento del problema:</strong> cerrar por completo una lona para frenar viento frío puede disparar humedad y amoníaco si se elimina toda salida de aire arriba; todo ajuste debe cuidar el balance.',
      '<strong>Consentimiento técnico cuando aplica:</strong> antes de mover estructuras de carga, sistemas de gas/calefacción o electricidad, contar con visto bueno expreso del técnico.',
    ],
    adaptacionContexto: [
      { eje: 'Aves (gallinas, pollos, patos)', criterio: 'Nivelar líneas de agua a altura del ojo/dorso, elevar tolvas y ordenar camas húmedas puntuales sustituyendo viruta mojada.' },
      { eje: 'Cuyes y conejos', criterio: 'Adecuar forrajeras elevadas para evitar que orinen sobre la comida o instalar cortaviento parcial dejando respiración superior.' },
    ],
    erroresYLimites:
      'Error frecuente: alterar cinco cosas del galpón el mismo día sin foto o nota previa, haciendo imposible saber qué mejoró ni detectar un efecto negativo nuevo.',
    preparacion: 'Documentar el estado "Antes" (foto o nota exacta de ubicación, nivel o goteo) y confirmar que la herramienta y repuestos están listos y seguros (5–10 min).',
    practicaInicial: 'Ejecutar la única mejora acordada con criterios de seguridad (o con supervisión del técnico si aplica), registrar la fecha y dejar constancia del estado "Después" en el punto ajustado (25–40 min).',
    repeticion: 'Vigilar durante las primeras 24 a 48 horas si los animales usan mejor el espacio sin generar charcos, frío o peleas.',
    rolParticipante: 'Realiza la adecuación segura permitida a su alcance y documenta el antes y después.',
    rolFacilitador: 'Valida límites de seguridad física/sanitaria del ajuste y advierte posibles efectos secundarios en ventilación o espacio.',
    contingenciaPapel: 'Llenar tarjeta "Antes / Ajuste aplicado / Fecha / Visto bueno" en la bitácora física de mantenimiento.',
    evidenciaAula: 'Comparte el registro "Antes y Después" de tu ajuste seguro: qué cambió, ubicación, fecha, verificación de no desplazamiento de riesgo y conformidad si aplicaba.',
    criteriosLogro: [
      'Documenta estado antes y después del ajuste con fecha clara.',
      'Ejecuta cambio proporcional y seguro sin asumir riesgos eléctricos o estructurales no aprobados.',
      'Verifica que el ajuste no creó un problema nuevo en ventilación, humedad o acceso.',
    ],
    quiz: [
      {
        pregunta: 'Para evitar corrientes frías nocturnas en un galpón de pollos y patos, un productor decide clavar plástico hermético sellando hasta el techo por los cuatro lados. ¿Qué riesgo introduce ese ajuste?',
        opciones: [
          'Que disminuya la entrada de lluvia por las canaletas exteriores.',
          'Que las aves coman menos porque no ven al vecino.',
          'Desplaza el problema hacia asfixia por falta de aireación, condensación de humedad y acumulación tóxica de amoníaco.',
        ],
        correcta: 2,
        explicacion: 'Todo ajuste ambiental equilibra protección contra corrientes directas con renovación superior de aire.',
      },
      {
        pregunta: '¿Por qué se recomienda fotografiar o anotar con detalle el estado "Antes" y hacer una sola adecuación a la vez?',
        opciones: [
          'Para poder contrastar con evidencia si ese cambio específico funcionó y revertirlo fácil si empeora algo.',
          'Solo para llenar espacio en la memoria del teléfono.',
          'Porque nunca se pueden hacer mejoras en dos días distintos.',
        ],
        correcta: 0,
        explicacion: 'Aislar un ajuste a la vez y documentar su base evita atribuir efectos al azar.',
      },
    ],
    bioCorralHref: '/operaciones/mantenimiento',
    bioCorralLabel: 'Registrar ajuste ejecutado en BioCorral',
    guideSlug: 'mantenimiento',
  },
  {
    canonicalKey: 'RM03.L04',
    conceptoResumen:
      'Comprobar si una mejora en instalaciones se sostiene exige repetir la misma observación física en un momento y horario comparable, ponderando tanto el efecto observado como el esfuerzo diario que requiere mantenerlo.',
    criteriosTecnicos: [
      '<strong>Comparabilidad horaria y climática:</strong> revisar la cama o el amontonamiento en el mismo tramo del día (ej. 6:30 a. m. en días con temperatura similar) bajo la misma regla de observación.',
      '<strong>Evaluar esfuerzo de mantenimiento:</strong> un ajuste que obliga a secar camas dos veces por día no resolvió la fuga; sostener implica verificar si la rutina cabe en la jornada real.',
      '<strong>Prudencia al leer el efecto:</strong> documentar cambios físicos observables (cama seca, aves distribuidas, cero goteo) sin atribuir al ajuste aumentos productivos que dependen también de dieta o edad.',
    ],
    adaptacionContexto: [
      { eje: 'Aves en piso o semi-pastoreo', criterio: 'Repetir el croquis rápido al cabo de una semana en igual horario y contrastar puntos de humedad y distribución.' },
      { eje: 'Cuyes o conejos en poza/jaula', criterio: 'Revisar estado de cama/rejilla y aprovechamiento del forraje en forrajera tras siete días de rutina normal.' },
    ],
    erroresYLimites:
      'Error frecuente: observar un corral recién barrido al mediodía soleado y concluir que un problema de humedad nocturna quedó resuelto para siempre.',
    preparacion: 'Recuperar el croquis o registro previo "Antes" y escoger exactamente el mismo horario de observación (5 min).',
    practicaInicial: 'Repetir la lectura física del alojamiento tras el plazo acordado (5–10 días), comparar lado a lado qué mejoró, qué esfuerzo diario implicó y decidir si se mantiene, se ajusta o se escala apoyo (15–25 min).',
    repeticion: 'Incorporar la verificación rápida dentro de las rondas mensuales de mantenimiento.',
    rolParticipante: 'Repite el recorrido de observación, evalúa esfuerzo frente a beneficio y toma decisión sobre el ajuste.',
    rolFacilitador: 'Contrasta que la comparación use las mismas condiciones y evita promesas productivas no medidas.',
    contingenciaPapel: 'Anotar en el reverso del croquis inicial: "Revisión día X — misma hora — resultado observado — decisión".',
    evidenciaAula: 'Presenta tu comparación en condiciones equivalentes indicando horario revisado, cambio físico observado, esfuerzo requerido y decisión final (mantener, ajustar o pedir apoyo).',
    criteriosLogro: [
      'Repite la observación usando el mismo método y un momento comparable.',
      'Pondera esfuerzo de sostenimiento además del resultado físico inmediato.',
      'Evita atribuir al ajuste físico mejoras productivas no comprobadas.',
    ],
    quiz: [
      {
        pregunta: 'Antes del ajuste el galpón tenía charcos bajo los bebederos a las 6:00 a. m. Para verificar si la reparación funcionó una semana después, ¿en qué momento conviene revisar?',
        opciones: [
          'Cerca de las 6:00 a. m. después de una noche normal de uso, usando los mismos criterios del croquis inicial.',
          'Al mediodía justo después de cambiar toda la cama.',
          'Preguntándole por teléfono a alguien que no ha entrado al galpón.',
        ],
        correcta: 0,
        explicacion: 'Solo momentos y métodos equivalentes permiten afirmar si la condición física realmente mejoró.',
      },
      {
        pregunta: 'Tras ajustar el bebedero, la cama ya no se moja alrededor y los pollos descansan parejos, pero aún no se ha pesado el lote. ¿Qué conclusión es honesta?',
        opciones: [
          'El ajuste duplicó la conversión alimenticia y garantiza 20 % más de ganancias.',
          'Se constató corrección de humedad en cama y mejor distribución espacial del lote; no se atribuyen impactos de peso o ingresos aún no medidos.',
          'El ajuste no sirvió hasta no pesar todo el año.',
        ],
        correcta: 1,
        explicacion: 'Reportar exactamente el cambio físico observado mantiene rigor técnico y evita atribuciones infundadas.',
      },
    ],
    bioCorralHref: '/ubicaciones',
    bioCorralLabel: 'Actualizar estado de ubicaciones en BioCorral',
    guideSlug: 'lugares-manejo',
  },

  // ─── Módulo 4: Alimentación, agua y bodega (RM04.L01, RM04.L03, RM04.L04) ───
  {
    canonicalKey: 'RM04.L01',
    conceptoResumen:
      'Reconocer qué insumo consume cada lote exige vincular exactamente el grupo animal, su etapa productiva, la dieta o forraje asignado y una unidad pesable real — sin convertir la lección en formulación nutricional.',
    criteriosTecnicos: [
      '<strong>Vínculo lote + etapa + insumo:</strong> pollitos en iniciación, gallinas en pico de postura, patos en recría o cuyes/conejos en ceba no reciben la misma ración ni la misma presentación.',
      '<strong>Ofrecido medido vs. servido "a ojo":</strong> un "balde" cambia según el tamaño del recipiente o si va colmado o raso; calibrar cuánto pesa un balde o ración en balanza convierte el hábito diario en dato real.',
      '<strong>Límite nutricional estricto:</strong> esta lección enseña a identificar y registrar qué se usa y cuánto se mide; cambiar fórmulas o raciones requiere revisión de zootecnista o médico veterinario.',
    ],
    adaptacionContexto: [
      { eje: 'Aves (gallinas, pollos, patos)', criterio: 'Anotar tipo exacto (iniciación, engorde, prepico, postura), código de lote y kg reales pesados antes de repartir.' },
      { eje: 'Cuyes y conejos (mixta forraje + concentrado)', criterio: 'Registrar por separado el concentrado peletizado pesado y los manojos/kg aproximados de forraje oreado servido.' },
    ],
    erroresYLimites:
      'Error frecuente: anotar "1 bolsa" o "2 baldes" sin haber pesado jamás cuánto pesa ese recipiente, o usar concentrado de postura en aves jóvenes de levante por confusión de bultos.',
    preparacion: 'Pesar en balanza exactamente una medida estándar usada en campo (balde, taza o manojo de forraje) para conocer su peso real en kg o gramos (5–10 min).',
    practicaInicial: 'Observar una jornada completa de suministro sobre uno o dos lotes, confirmar nombre del insumo y etapa, medir la cantidad real ofrecida y capturar el movimiento en BioCorral o ficha (20–30 min).',
    repeticion: 'Verificar durante tres días consecutivos que quien sirve la comida usa la medida calibrada y anota sobre el lote correcto.',
    rolParticipante: 'Calibra su recipiente real, identifica insumo por etapa y registra la entrega exacta.',
    rolFacilitador: 'Verifica coincidencia entre etapa biológica e insumo servido y deriva dudas nutricionales al profesional competente.',
    contingenciaPapel: 'Poner cartel junto al barril o estiba: "Lote X · Etapa Y · Insumo Z · 1 balde raso = W kg".',
    evidenciaAula: 'Reporta el registro de suministro de una jornada indicando: lote, especie/etapa, nombre del insumo, peso calibrado de tu medida y qué representa la cifra.',
    criteriosLogro: [
      'Identifica con exactitud insumo, lote y etapa productiva en cada entrega.',
      'Diferencia cantidad estimada a ojo de cantidad calibrada/medida en unidad estándar.',
      'Respeta el límite técnico sin improvisar cambios de formulación por cuenta propia.',
    ],
    quiz: [
      {
        pregunta: 'Un operario llena un balde amarillo para las ponedoras y otro balde con lo que sobra para pollos de engorde, anotando solo "2 baldes de concentrado". ¿Qué falla hay en el registro?',
        opciones: [
          'Ninguna, porque el total de baldes siempre es 2.',
          'Falta identificar qué insumo exacto recibió cada lote/etapa y cuántos kilogramos reales pesa cada recipiente.',
          'Que el balde debe pintarse de color blanco.',
        ],
        correcta: 1,
        explicacion: 'Mezclar insumos de distinta etapa en una unidad sin peso calibrado impide controlar nutrición y costos.',
      },
      {
        pregunta: 'En pozas de cuyes y jaulas de conejos, ¿qué conviene verificar al anotar la dieta diaria si combinas forraje verde y balanceado?',
        opciones: [
          'Registrar todo junto dentro del saldo de bultos de concentrado.',
          'No anotar el concentrado porque los cuyes comen pasto.',
          'Registrar el peso del concentrado en kg aparte del forraje oreado, respetando la ración formulada por el especialista.',
        ],
        correcta: 2,
        explicacion: 'Mantener separados concentrado de bodega y forraje asegura control real de consumo e inventario.',
      },
    ],
    bioCorralHref: '/produccion/alimentacion',
    bioCorralLabel: 'Registrar alimentación por lote en BioCorral',
    guideSlug: 'inventario-alimentos',
  },
  {
    canonicalKey: 'RM04.L03',
    conceptoResumen:
      'Calcular cuántos días alcanza el alimento permite anticipar pedidos antes de quedar sin existencia, dividiendo únicamente el saldo físico utilizable entre el consumo diario real del grupo, declarando variaciones posibles.',
    criteriosTecnicos: [
      '<strong>Fórmula clara de cobertura:</strong> Días de cobertura estimados = Existencia utilizable en bodega (kg) ÷ Consumo diario medido de los lotes (kg/día).',
      '<strong>Excluir producto dañado:</strong> bultos vencidos, mojados o con hongos NO entran como existencia utilizable; sumarlos oculta un desabastecimiento inminente.',
      '<strong>Punto de pedido frente a tiempo de entrega:</strong> si la bodega cubre 6 días pero el proveedor o entrega colectiva tarda 4 días hábiles más festivos, el pedido debe activarse hoy.',
    ],
    adaptacionContexto: [
      { eje: 'Granja con crecimiento rápido (pollos, gazapos o recría)', criterio: 'Recordar que el consumo diario sube cada semana a medida que crecen los animales; ajustar el consumo promedio al de la semana actual.' },
      { eje: 'Compra individual vs. compra colectiva en vereda', criterio: 'Incluir días adicionales de margen cuando el flete o pedido comunitario depende de fecha fija mensual.' },
    ],
    erroresYLimites:
      'Error frecuente: calcular días restantes usando consumos antiguos de cuando los pollos tenían 2 semanas, quedándose sin alimento justo el fin de semana cuando ya comen el triple.',
    preparacion: 'Tomar el saldo físico utilizable contado en bodega (en kg) y el promedio diario consumido de los últimos 3 a 7 días del mismo insumo (5–10 min).',
    practicaInicial: 'Calcular manualmente o en BioCorral los días de cobertura de tu insumo principal, compararlos contra los días que tarda en llegar tu próximo pedido y registrar una decisión fechada de reposición con sus supuestos explícitos (15–25 min).',
    repeticion: 'Recalcular cobertura cada vez que cambie la edad de un lote en crecimiento o ingresen/salgan animales.',
    rolParticipante: 'Ejecuta la división con sus propios saldos reales y fija la fecha de reposición.',
    rolFacilitador: 'Verifica que el cálculo excluya bultos averiados y considere el tiempo real de entrega local.',
    contingenciaPapel: 'Anotar junto a la tarjeta de bodega: "Saldo útil ___ kg ÷ ___ kg/día = ___ días · Pedir el día ___".',
    evidenciaAula: 'Sube tu cálculo de cobertura indicando: insumo, saldo útil en kg, consumo diario asumido y su fuente, tiempo de reposición local y fecha decidida para el siguiente pedido.',
    criteriosLogro: [
      'Calcula cobertura dividiendo existencia utilizable entre consumo diario comparable.',
      'Declara supuestos (crecimiento del lote, variaciones) y plazo real del proveedor.',
      'Fija fecha y cantidad prudente de reposición evitando cambios bruscos de dieta.',
    ],
    quiz: [
      {
        pregunta: 'Tienes 200 kg en bodega (160 kg sanos en estiba y 40 kg dañados por humedad no aptos para uso). Tus aves y conejos consumen juntos 20 kg diarios del concentrado y el pedido tarda 5 días en llegar. ¿Cuántos días reales de cobertura útil tienes?',
        opciones: [
          '10 días útiles de sobra porque hay 200 kg en el piso.',
          '6 días solamente si se dividen entre 30.',
          '8 días de cobertura útil (160 ÷ 20), por lo que en máximo 3 días debes emitir el pedido para no quedar en cero al quinto día.',
        ],
        correcta: 2,
        explicacion: 'Nunca se cuenta alimento dañado como usable y el pedido se activa descontando el tiempo real de entrega.',
      },
      {
        pregunta: 'Un lote de pollos de engorde consumía 8 kg/día la semana 2, pero ya entró a semana 4 y consume 18 kg/día. ¿Qué consumo debe usarse para estimar cuántos días dura la bodega?',
        opciones: [
          'El consumo medido actual o proyectado de la etapa vigente (18 kg/día), ajustando conforme crece el lote.',
          'El promedio desde el día 1 de vida.',
          'Siempre 10 kg diarios fijos.',
        ],
        correcta: 0,
        explicacion: 'En etapas de crecimiento el consumo diario aumenta rápidamente; usar cifras atrasadas provoca desabastecimiento.',
      },
    ],
    bioCorralHref: '/inventarios/insumos',
    bioCorralLabel: 'Revisar cobertura y existencias en BioCorral',
    guideSlug: 'inventario-insumos',
  },
  {
    canonicalKey: 'RM04.L04',
    conceptoResumen:
      'Verificar el acceso al agua limpia exige distinguir entre una obstrucción o falla física reparable en sitio, una interrupción del suministro y una sospecha de problema de calidad que requiere escalamiento técnico y verificación de cierre.',
    criteriosTecnicos: [
      '<strong>Tres situaciones distintas en campo:</strong> (1) <em>falla de acceso/mecánica</em> (niple atascado, flotador trabado, manguera doblada, altura errada); (2) <em>interrupción</em> (tanque vacío o corte veredal sin reserva); (3) <em>sospecha de calidad</em> (mal olor, turbidez, algas o color inusual).',
      '<strong>Regla de oro ante ausencia de agua:</strong> un lote sin agua reduce consumo de alimento de inmediato y sufre estrés agudo (especialmente gallinas en postura, pollos con calor, patos y conejas/cuyes lactantes).',
      '<strong>Ninguna incidencia queda abierta en el aire:</strong> toda novedad anotada se sigue hasta confirmar arreglo físico verificado o concepto técnico recibido.',
    ],
    adaptacionContexto: [
      { eje: 'Aves (gallinas, pollos y patos)', criterio: 'Probar niples/copas uno por uno al final de la línea, revisar presión y temperatura en tanques al sol y garantizar agua limpia separada de barro en patos.' },
      { eje: 'Cuyes y conejos', criterio: 'Comprobar diariamente que los chupos/bebederos no estén atascados con restos vegetales ni vacíos en horas de calor.' },
    ],
    erroresYLimites:
      'Error frecuente: mirar desde el pasillo que "el tanque tiene agua" sin comprobar los bebederos del fondo donde una burbuja de aire o mugre cortó el paso, o agregar desinfectantes al agua sin dosificación aprobada.',
    preparacion: 'Definir la ruta de prueba desde la entrada o tanque hacia el punto más alejado de cada corral o jaula (5 min).',
    practicaInicial: 'Revisar todos los puntos de agua durante la rutina real, anotar lugar y hora exacta si aparece cualquier hallazgo, aplicar corrección física segura o escalar si hay sospecha de calidad, y confirmar el cierre posterior (15–25 min).',
    repeticion: 'Probar siempre los puntos terminales (bebederos finales) al inicio de la mañana y en horas cálidas.',
    rolParticipante: 'Verifica acceso físico real por corral/jaula, registra la incidencia con lugar y hora y confirma su solución.',
    rolFacilitador: 'Verifica método de revisión en puntos finales y atiende o deriva sospechas de contaminación/calidad de fuente.',
    contingenciaPapel: 'Registrar en bitácora: "Hora / Ubicación / Qué falló / Acción aplicada o a quién se escaló / Hora en que quedó funcionando".',
    evidenciaAula: 'Documenta tu verificación de agua indicando los puntos probados y, si hubo hallazgo o simulacro, lugar, hora, diferenciación acceso vs. calidad y cierre comprobado.',
    criteriosLogro: [
      'Distingue falla física de acceso, corte de suministro y sospecha de calidad del agua.',
      'Prueba puntos terminales y registra lugar, hora y acción acordada.',
      'Documenta la verificación posterior confirmando que la incidencia quedó resuelta o escalada.',
    ],
    quiz: [
      {
        pregunta: 'A la 1:00 p. m. notas que las jaulas de conejos y la última línea de gallinas dejaron de tomar agua porque el agua sale tibia, turbia y con mal olor desde el reservorio abierto. ¿Qué tipo de hallazgo es y qué procede?',
        opciones: [
          'Sospecha de calidad/contaminación: registrar hora y lugar, impedir consumo si hay riesgo y escalar al técnico o responsable sanitario sin improvisar químicos al ojo.',
          'Problema menor que se resuelve golpeando los niples.',
          'Cambiar únicamente los comederos de posición.',
        ],
        correcta: 0,
        explicacion: 'Alteraciones de olor, color o turbidez exceden un simple destape mecánico y exigen revisión técnica y protección del lote.',
      },
      {
        pregunta: '¿Por qué revisar únicamente si el tanque principal tiene agua NO garantiza que todo el lote esté hidratado?',
        opciones: [
          'Porque los bebederos funcionan incluso con tanque vacío.',
          'Porque una obstrucción, flotador trabado o manguera doblada en el tramo intermedio deja secos justamente a los animales del final.',
          'Porque las aves solo toman agua una vez a la semana.',
        ],
        correcta: 1,
        explicacion: 'La prueba válida se hace directamente en los bebederos más alejados del recorrido.',
      },
    ],
    bioCorralHref: '/configuracion/fallas',
    bioCorralLabel: 'Registrar y cerrar incidencias de agua en BioCorral',
    guideSlug: 'reportar-fallas',
  },

  // ─── Módulo 5: Sanidad y bioseguridad (RM05.L02..L04) ───
  {
    canonicalKey: 'RM05.L02',
    conceptoResumen:
      'La bioseguridad de entrada estudia exactamente cómo llegan personas, calzado, vehículos, animales externos y empaques a cada alojamiento, permitiendo acordar puntos de control viables con quienes trabajan allí.',
    criteriosTecnicos: [
      '<strong>Rutas silenciosas de contagio:</strong> visitantes de otras granjas, bandejas reutilizadas sin lavar, costales prestados, perros, roedores y aves silvestres transportan agentes infecciosos en suelas, llantas y plumas.',
      '<strong>Punto de control realista antes que letreros vacíos:</strong> un pediluvio sucio o botas que nadie usa no protegen nada; sirve un único filtro viable acordado con quienes sí entran cada día.',
      '<strong>Diferenciar áreas limpias y sucias:</strong> nunca pasar del corral de cuarentena o poza con novedad hacia los lotes sanos jóvenes sin cambio de calzado y lavado previo de manos.',
    ],
    adaptacionContexto: [
      { eje: 'Granja familiar de pequeña escala', criterio: 'Designar un par exclusivo de botas junto a la puerta del corral/pozas y evitar que ingresen compradores o vecinos directamente entre los animales.' },
      { eje: 'Unidad comercial o con visitas técnicas', criterio: 'Establecer punto de entrega externa para cubetas/bultos, lavado/desinfección de calzado activo y bitácora básica de ingresos.' },
    ],
    erroresYLimites:
      'Error frecuente: colocar un letrero de "Prohibido el paso" mientras el comprador entra con sus propias cubetas usadas hasta dentro del galpón para contar los huevos o escoger pollos.',
    preparacion: 'Caminar desde la entrada externa del predio hasta la puerta de cada galpón, corral o poza anotando qué personas y materiales cruzan (10 min).',
    practicaInicial: 'Hacer un recorrido de observación de entradas y salidas junto al técnico o equipo familiar, dibujar un croquis simple de flujos y acordar un punto de control concreto viable para todos quienes operan el predio (25–35 min).',
    repeticion: 'Comprobar en jornadas de entrega o compra de insumos que las cubetas externas y visitantes respetan el punto acordado.',
    rolParticipante: 'Identifica rutas reales de entrada cotidiana y acepta un filtro viable para su rutina.',
    rolFacilitador: 'Propone controles preventivos realistas adaptados al predio sin sustituir decisiones sanitarias especializadas.',
    contingenciaPapel: 'Dibujar croquis simple en cartelera con la línea de "Hasta aquí entran terceros / Cambio de calzado aquí".',
    evidenciaAula: 'Sube foto o descripción de tu croquis de ingresos indicando puntos críticos de acceso (personas/empaques/animales) y el control preventivo concreto aceptado en tu predio.',
    criteriosLogro: [
      'Mapea flujos reales de personas, materiales y posibles vectores externos.',
      'Identifica al menos un punto crítico real de entrada.',
      'Acuerda un control preventivo aceptado y viable con quienes trabajan en la unidad.',
    ],
    quiz: [
      {
        pregunta: 'Un comprador habitual llega cada miércoles en moto visitando cinco veredas y pide entrar directamente al galpón de gallinas y a las pozas de cuyes para recoger sus pedidos en sus propias cajas plásticas. ¿Qué control práctico reduce ese riesgo?',
        opciones: [
          'Dejarlo pasar pero pedirle que camine rápido.',
          'Recibir al comprador únicamente en el punto externo acordado, trasvasando la producción a empaques limpios sin ingresar calzado ni cajas ajenas a los corrales.',
          'Lavar las ruedas de la moto una vez al año.',
        ],
        correcta: 1,
        explicacion: 'Mantener un punto de entrega fuera de los alojamientos corta el tráfico directo de patógenos entre fincas.',
      },
      {
        pregunta: 'Si un predio tiene 1 lote joven de pollitos/conejos recién llegados y 1 lote adulto en observación sanitaria, ¿en qué orden debe hacerse la ronda diaria?',
        opciones: [
          'Empezar por la enfermería para salir rápido.',
          'Usar las mismas botas en ambas áreas para ahorrar tiempo.',
          'Entrar siempre de los lotes más sanos y jóvenes hacia los lotes en observación o más antiguos, lavando manos y cambiando botas antes de retornar.',
        ],
        correcta: 2,
        explicacion: 'El flujo sanitario siempre va de los animales más susceptibles y sanos hacia los mayores o aislados.',
      },
    ],
    bioCorralHref: '/sanidad/bioseguridad',
    bioCorralLabel: 'Definir puntos de bioseguridad en BioCorral',
    guideSlug: 'bioseguridad-bienestar',
  },
  {
    canonicalKey: 'RM05.L03',
    conceptoResumen:
      'Una rutina preventiva pactada solo funciona cuando tiene tres elementos claros: una señal o frecuencia exacta de inicio, un responsable identificado y una forma simple de comprobar si sí se ejecutó — sin confiar en la memoria.',
    criteriosTecnicos: [
      '<strong>Tres componentes de toda rutina sanitaria:</strong> (1) <em>señal o momento</em> (cada cambio de solución del pediluvio cada lunes/jueves, lavado de bebederos cada mañana, desinfección de jaulas entre tandas); (2) <em>responsable</em>; (3) <em>verificación visible</em>.',
      '<strong>Ejecución demostrada vs. casilla marcada:</strong> marcar "listo" por hábito o revisar al mes desde memoria no comprueba bioseguridad; si hubo una omisión real se anota para ajustar el horario.',
      '<strong>Material aprobado por especie:</strong> concentraciones de desinfectantes, tiempos de contacto y calendarios preventivos siguen siempre la indicación técnica competente para aves, patos, cuyes o conejos.',
    ],
    adaptacionContexto: [
      { eje: 'Aves (gallinas, pollos y patos)', criterio: 'Establecer frecuencia de recambio de pediluvio (especialmente si entra barro o sol), lavado de bebederos y descanso sanitario entre lotes.' },
      { eje: 'Cuyes y conejos', criterio: 'Acordar días fijos de limpieza de bandejas/pozas y desinfección segura de bebederos y comederos evitando humedad residual.' },
    ],
    erroresYLimites:
      'Error frecuente: preparar un pediluvio con agua sucia llena de materia orgánica donde el desinfectante ya perdió efecto hace varios días, dando una falsa sensación de seguridad.',
    preparacion: 'Definir junto al técnico o familia qué rutina preventiva puntual se demostrará hoy y con qué insumos seguros se cuenta (5–10 min).',
    practicaInicial: 'Demostrar paso a paso la práctica preventiva pactada (ej. preparación de filtro de calzado, lavado y desinfección física de bebederos o limpieza de jaulas), repetirla en una jornada operativa normal y anotar cualquier ajuste ante omisiones (25–40 min).',
    repeticion: 'Sostener la verificación de cumplimiento durante al menos dos semanas seguidas registrando fecha y responsable real.',
    rolParticipante: 'Ejecuta la rutina completa respetando orden y medidas de seguridad y registra cualquier dificultad práctica.',
    rolFacilitador: 'Observa la ejecución práctica sin reemplazar al productor y valida ajuste realista ante omisiones o barreras.',
    contingenciaPapel: 'Colgar tarjeta plastificada en la puerta del área con casillas: Fecha / Rutina ejecutada / Responsable / Novedad.',
    evidenciaAula: 'Presenta tu lista validada de rutina pactada indicando: señal de inicio, responsable, pasos verificados en jornada normal y ajuste acordado si ocurrió alguna omisión.',
    criteriosLogro: [
      'La rutina tiene señal de inicio clara, responsable nombrado y verificación observable.',
      'Se observa la ejecución en jornada normal, no solo en explicación verbal.',
      'Documenta honestamente omisiones o tropiezos y ajusta la rutina.',
    ],
    quiz: [
      {
        pregunta: 'El protocolo acordado dice cambiar el agua del pediluvio cada 3 días o cuando esté sucio con barro. El jueves amaneció lleno de lodo por lluvia fuerte. ¿Qué corresponde según la rutina pactada?',
        opciones: [
          'Esperar al sábado para no dañar el calendario.',
          'Lavar el recipiente y renovar solución limpia de inmediato, porque la señal de suciedad/materia orgánica activa la tarea antes de la fecha fija.',
          'Echar más polvo encima del lodo sin cambiar el agua.',
        ],
        correcta: 1,
        explicacion: 'La materia orgánica inactiva la mayoría de desinfectantes; lavar y renovar mantiene vivo el filtro.',
      },
      {
        pregunta: 'Al revisar el calendario sanitario de la semana, el martes quedó en blanco porque hubo corte de agua en la vereda. ¿Qué registro sirve mejor?',
        opciones: [
          'Marcar "ejecutado" el martes para que el reporte salga completo.',
          'Ocultar la tarjeta semanal.',
          'Anotar la omisión del martes con su causa real (corte de agua) y programar recuperación/ajuste para evitar brechas futuras.',
        ],
        correcta: 2,
        explicacion: 'Reconocer las causas reales de omisión permite diseñar soluciones prácticas (ej. reserva de agua para limpieza).',
      },
    ],
    bioCorralHref: '/sanidad/calendario',
    bioCorralLabel: 'Seguir calendario sanitario en BioCorral',
    guideSlug: 'calendario-rutinas',
  },
  {
    canonicalKey: 'RM05.L04',
    conceptoResumen:
      'Avisar y dejar seguimiento construye una cadena de comunicación accionable ante alertas sanitarias o eventos críticos, dejando constancia de hora, canal, persona receptora y paso siguiente — sin sustituir criterio veterinario.',
    criteriosTecnicos: [
      '<strong>Cinco datos que evitan llamadas repetidas:</strong> quién reporta y en qué predio/lote, fecha/hora del hallazgo, qué signos o mortalidad ocurrieron exactamente, qué separación o bloqueo se aplicó ya y qué dato falta.',
      '<strong>Trazabilidad del aviso:</strong> no basta decir "yo mandé un mensaje"; registrar a qué hora se avisó, por qué canal (llamada, WhatsApp, registro en app), quién recibió y qué orientación o visita confirmó.',
      '<strong>Frontera clínica inviolable:</strong> el simulacro o tablero ordena información para quien tiene licencia o competencia sanitaria; ni la app ni esta lección emiten diagnósticos o recetas médicas.',
    ],
    adaptacionContexto: [
      { eje: 'Simulacro de entrenamiento (sin evento activo)', criterio: 'Rotular obligatoriamente todo el ejercicio como "SIMULACIÓN DE AVISO" para nunca activar alertas reales por error ni contaminar estadísticas de mortalidad.' },
      { eje: 'Caso real en campo', criterio: 'Activar aislamiento preventivo del corral/poza y bloquear movimientos o ventas del lote hasta recibir orientación veterinaria.' },
    ],
    erroresYLimites:
      'Error frecuente: enviar un audio vago ("doctor, las gallinas o los cuyes están tristes") sin indicar cuántos son, qué lote ni desde cuándo, obligando a tres idas y vueltas mientras el cuadro avanza.',
    preparacion: 'Verificar que el contacto del profesional veterinario, técnico local o autoridad sanitaria competente está actualizado y probar en simulación cómo se estructura el reporte (5–10 min).',
    practicaInicial: 'Ejecutar un simulacro de aviso sanitario rotulado (o revisar un caso histórico real cerrado) completando el mensaje mínimo, registrando hora, canal, receptor y la siguiente acción acordada de seguimiento (20–30 min).',
    repeticion: 'Revisar cada trimestre que los teléfonos de emergencia e inventario de aislamiento siguen vigentes.',
    rolParticipante: 'Redacta y transmite el aviso completo sin omitir lote/hora/cantidad y registra la respuesta acordada.',
    rolFacilitador: 'Actúa como receptor en la simulación, evalúa si el mensaje se entiende sin repreguntar lo básico y aclara límite de derivación profesional.',
    contingenciaPapel: 'Mantener plantilla impresa de "Aviso Sanitario Mínimo" pegada junto a la cartelera y libreta para leer al técnico por llamada si no hay internet.',
    evidenciaAula: 'Comparte el texto de tu aviso simulado (rotulado explícitamente como simulación) junto al registro de hora, canal, receptor simulado y acción de seguimiento indicada.',
    criteriosLogro: [
      'El receptor comprende el caso completo sin tener que pedir los datos básicos faltantes.',
      'Documenta hora, canal usado, receptor y siguiente paso acordado.',
      'Respeta estrictamente que la ruta organiza el aviso y nunca reemplaza valoración médica veterinaria.',
    ],
    quiz: [
      {
        pregunta: 'Un participante envía este aviso en simulación: "Hola técnico, tengo mortalidad en el corral". ¿Qué dato básico falta para que el receptor pueda dimensionar y actuar?',
        opciones: [
          'Falta fecha/hora de inicio, lote y especie exactos, cuántos animales van afectados del total, signos observables e historia de aislamiento aplicada.',
          'Falta únicamente el nombre de la marca de huevos que vende.',
          'No falta ningún dato, ese mensaje ya está completo.',
        ],
        correcta: 0,
        explicacion: 'Un aviso accionable especifica dónde, cuándo, cuánto del total, qué se ve y qué separación preventiva se aplicó.',
      },
      {
        pregunta: 'Después de enviar el reporte al veterinario o técnico competente, ¿qué debe quedar anotado en la bitácora del predio?',
        opciones: [
          'Nada, con haber enviado el mensaje termina la responsabilidad.',
          'Hora exacta del aviso, canal usado, nombre de quien lo recibió y la instrucción o fecha de seguimiento confirmada.',
          'Recetar por iniciativa propia vitaminas o antibióticos mientras responden.',
        ],
        correcta: 1,
        explicacion: 'Documentar el seguimiento cierra el ciclo de responsabilidad y evita olvidos entre turnos.',
      },
    ],
    bioCorralHref: '/sanidad/alertas',
    bioCorralLabel: 'Revisar alertas y avisos en BioCorral',
    guideSlug: 'alertas-mortalidad',
  },

  // ─── Módulo 6: Producción, calidad y trazabilidad (RM06.L02) ───
  {
    canonicalKey: 'RM06.L02',
    conceptoResumen:
      'Clasificar y ordenar sin perder la pista consiste en aplicar criterios repetibles de calidad por especie y producto, y rotar existencias mediante el principio PEPS (primero en entrar, primero en salir) manteniendo identificada cada partida.',
    criteriosTecnicos: [
      '<strong>Criterio único repetible:</strong> sea por calibre/limpieza en huevos de gallina o pato, o por rango de peso y estado de canal en pollo, cuy o conejo, dos personas distintas deben clasificar igual usando la misma ficha.',
      '<strong>Principio PEPS en almacén o frío:</strong> la partida recogida el lunes sale o se consume antes que la del jueves; nunca apilar bandejas nuevas encima de antiguas tapando fechas.',
      '<strong>Etiquetado mínimo por partida:</strong> fecha de postura/beneficio + lote origen + categoría/calibre evitan mezclar producto viejo con fresco.',
    ],
    adaptacionContexto: [
      { eje: 'Huevos (gallina, pato, codorniz)', criterio: 'Usar ficha de calibres si hay venta (ej. NTC 1240 como referente en gallina) o separación limpia en apto/mediano/grande; marcar fecha en la pestaña de cada cubeta.' },
      { eje: 'Carne o beneficio (pollo, conejo, cuy)', criterio: 'Rotular cada bolsa o canastilla en frío/congelación con lote, fecha de beneficio y peso neto.' },
    ],
    erroresYLimites:
      'Error frecuente: rellenar espacios vacíos de una bandeja vieja de hace 5 días con huevos recién recogidos hoy, perdiendo por completo la edad real y calidad del conjunto.',
    preparacion: 'Definir la tabla o regla simple de clasificación de tu unidad y disponer marcadores o etiquetas de papel con fecha (5–10 min).',
    practicaInicial: 'Clasificar físicamente una partida real de producción usando el criterio definido, ordenar al menos dos partidas de fechas distintas aplicando regla PEPS (adelante lo más antiguo, atrás lo nuevo) y verificar su registro en bodega (20–30 min).',
    repeticion: 'Confirmar en tres salidas consecutivas que se despachó o usó efectivamente la partida con fecha más antigua.',
    rolParticipante: 'Clasifica una partida, la etiqueta con lote/fecha y organiza el estante o nevera bajo orden PEPS.',
    rolFacilitador: 'Verifica si otra persona logra repetir la misma clasificación con la ficha y revisa que no queden partidas sin rótulo.',
    contingenciaPapel: 'Colocar papeletas adhesivas o tiras de cartulina con "Fecha / Lote / Categoría" en cada cubeta o empaque.',
    evidenciaAula: 'Describe tu ejercicio de clasificación y orden PEPS: criterio utilizado, las dos partidas ordenadas por fecha/lote y comprobación de salida de la más antigua.',
    criteriosLogro: [
      'La regla de clasificación resulta clara y repetible por otra persona del predio.',
      'Cada partida queda identificada inequívocamente por fecha y lote.',
      'El orden físico garantiza salida PEPS sin mezclar fechas diferentes.',
    ],
    quiz: [
      {
        pregunta: 'En nevera o bodega tienes 4 bandejas tipo AA recogidas el lunes y hoy miércoles recoges 2 bandejas más del mismo calibre pero faltan 6 huevos para llenar la sexta bandeja. ¿Qué práctica respeta la trazabilidad y PEPS?',
        opciones: [
          'Mezclar todo sin marcar fechas para ahorrar bandejas.',
          'Etiquetar claramente el bloque del lunes para darle salida primero (PEPS) y mantener identificada aparte la recolección del miércoles.',
          'Entregar primero lo del miércoles porque se ve más brillante.',
        ],
        correcta: 1,
        explicacion: 'Mantener fechas separadas y rotar primero lo más antiguo protege frescura frente al consumidor y evita reclamos.',
      },
      {
        pregunta: '¿Qué demuestra que tu esquema de clasificación está bien construido?',
        opciones: [
          'Que cambia cada día según quién recoja.',
          'Que únicamente el dueño sabe cuánto pesa cada categoría.',
          'Que cualquier integrante de la familia o del grupo clasifica las partidas igual siguiendo la misma referencia.',
        ],
        correcta: 2,
        explicacion: 'La consistencia entre personas vuelve confiables inventario, precios y entregas.',
      },
    ],
    bioCorralHref: '/inventarios/huevos',
    bioCorralLabel: 'Ordenar existencias y rotación PEPS en BioCorral',
    guideSlug: 'inventario-huevos',
  },

  // ─── Módulo 7: Reproducción, incubación y reemplazo (RM07 completo) ───
  {
    canonicalKey: 'RM07.L01',
    conceptoResumen:
      'Decidir si conviene renovar con animales propios, comprar lote externo ya iniciado o esperar exige evaluar capacidad real, tiempo hasta producir, riesgos sanitarios y caja disponible — sin prometer rendimientos automáticos.',
    criteriosTecnicos: [
      '<strong>Tres alternativas frente al envejecimiento o expansión:</strong> (1) <em>incubar o reproducir en finca</em> (menor desembolso inicial, pero exige meses de levante, equipos térmicos y riesgo sanitario/genético); (2) <em>comprar aves o crías ya levantadas</em> (acorta espera, requiere capital y cuarentena); (3) <em>esperar y consolidar</em> primero el lote actual.',
      '<strong>Capacidad física y financiera primero:</strong> antes de traer animales nuevos verificar si hay corral vacío para aislamiento, bebederos suficientes y alimento asegurado hasta que produzcan.',
      '<strong>Sin promesas de rentabilidad fija:</strong> comparar escenarios honestos indicando qué restricciones existen hoy (ej. agua insuficiente o falta de capital de levante).',
    ],
    adaptacionContexto: [
      { eje: 'Aves de postura o carne (gallinas, patos, codornices)', criterio: 'Evaluar semanas sin ingreso durante levante de pollitas frente a comprar pollas pre-postura o ajustar fecha del ciclo de engorde.' },
      { eje: 'Especies de ciclo continuo (cuyes y conejos)', criterio: 'Decidir entre conservar hembras de reemplazo propias (cuidando evitar consanguinidad) o adquirir reproductores externos certificados.' },
    ],
    erroresYLimites:
      'Error frecuente: encargar o incubar reemplazos por entusiasmo sin haber calculado dónde dormirán los nuevos sin mezclarlos con aves viejas ni con qué dinero se comerán durante 16 semanas de levante.',
    preparacion: 'Revisar el estado y edad actual de tus lotes activos y listar dos opciones concretas de renovación o espera (10 min).',
    practicaInicial: 'Comparar las dos opciones evaluando capacidad instalada disponible, tiempo hasta retorno, riesgo sanitario y recursos económicos necesarios; tomar una decisión argumentada declarando al menos una restricción real y la fecha en que se volverá a revisar (25–35 min).',
    repeticion: 'Revisar la decisión en la fecha pactada si cambiaron precios de alimento, espacio o condiciones climáticas.',
    rolParticipante: 'Evalúa capacidad y caja reales de su predio y argumenta su decisión de renovar, comprar o esperar.',
    rolFacilitador: 'Cuestiona supuestos optimistas sobre capacidad o levante y valida criterios por especie antes de iniciar lotes nuevos.',
    contingenciaPapel: 'Llenar cuadro comparativo en hoja: "Opción A vs. Opción B (Inversión inicial / Tiempo espera / Riesgo / Espacio disponible) → Decisión y fecha de revisión".',
    evidenciaAula: 'Presenta tu comparación argumentada entre las dos opciones evaluadas, indicando la decisión tomada, al menos una restricción concreta detectada y fecha acordada de revisión.',
    criteriosLogro: [
      'Compara al menos dos opciones reales frente a capacidad, riesgos y continuidad.',
      'Declara explícitamente restricciones físicas, financieras o sanitarias existentes.',
      'Fija fecha de revisión y no asume rendimientos garantizados.',
    ],
    quiz: [
      {
        pregunta: 'Un galpón único solo tiene espacio para las 30 gallinas actuales que siguen poniendo al 60 %, y no hay capital ni espacio de aislamiento para criar pollitas por 4 meses. ¿Qué decisión es más prudente?',
        opciones: [
          'Comprar 30 pollitas de un día ya mismo y meterlas debajo de las adultas.',
          'Pedir dinero fiado sin saber cuánto alimento consumen durante el levante.',
          'Esperar o programar la renovación cuando exista espacio, cuarentena y caja prevista para el periodo improductivo, fijando fecha de revisión.',
        ],
        correcta: 2,
        explicacion: 'Mezclar edades en el mismo espacio sin aislamiento dispara enfermedades y competencia física.',
      },
      {
        pregunta: 'En cuyes y conejos, ¿qué riesgo aparece si un productor decide renovar sus reproductoras indefinidamente solo con machos y hembras nacidos del mismo corral?',
        opciones: [
          'Consanguinidad progresiva, pérdida de vigor en crías y problemas productivos; requiere planear refrescamiento genético externo con control sanitario.',
          'Ninguno, mejora indefinidamente la camada.',
          'Los animales dejan de comer forraje.',
        ],
        correcta: 0,
        explicacion: 'Incluso al renovar con animales propios debe planearse origen y cruce ordenado para no perder vigor de camada.',
      },
    ],
  },
  {
    canonicalKey: 'RM07.L02',
    conceptoResumen:
      'Preparar un ciclo o incorporación nueva exige asegurar con anticipación origen trazable, protocolo de limpieza y descanso del alojamiento, insumos acordes a la edad de llegada y un criterio claro que impediría recibir o iniciar si falta alguna condición.',
    criteriosTecnicos: [
      '<strong>Identidad y procedencia verificable:</strong> anotar granja o proveedor de origen, edad exacta al ingreso, línea/raza, vacunas o manejos previos declarados — nunca mezclar lotes nuevos sin registrar procedencia.',
      '<strong>Vacío sanitario y alistamiento previo:</strong> limpiar, lavar, desinfectar y dejar descansar corrales, criadoras, pozas o jaulas; probar fuentes de calor (pollitos/paticos), alturas de agua y disponibilidad de alimento iniciador.',
      '<strong>Condición explícita de freno:</strong> dejar por escrito qué faltante detiene el ingreso (ej. falta de agua continua, techo con goteras o ausencia de corral separado para cuarentena).',
    ],
    adaptacionContexto: [
      { eje: 'Incorporación avícola (pollitos, pollonas o patos)', criterio: 'Definir calendario desde vacío sanitario → alistamiento de cama/calor 24 h antes → recepción → fechas clave de cambio de fase.' },
      { eje: 'Cuyes o conejos (reproductores o tandas de engorde)', criterio: 'Verificar jaulas/pozas secas y desinfectadas, área apartada de cuarentena de al menos 15–21 días según técnico y transición gradual de forraje.' },
    ],
    erroresYLimites:
      'Error frecuente: recibir los animales primero y "sobre la marcha" salir a barrer la cama vieja o buscar comederos prestados sin lavar, exponiendo el lote recién llegado desde la primera hora.',
    preparacion: 'Definir la especie, etapa de ingreso planeada y revisar el calendario técnico validado para esa variante (10 min).',
    practicaInicial: 'Armar el calendario preparatorio y la lista física de verificación previa del alojamiento, identificando qué faltante existe hoy en la unidad y redactando la condición expresa que impediría iniciar hasta resolverla (20–30 min).',
    repeticion: 'Ejecutar la lista de chequeo física 48 horas antes de recibir cualquier lote o cargar incubadora.',
    rolParticipante: 'Construye el calendario real de preparación y verifica físicamente qué falta antes del ingreso.',
    rolFacilitador: 'Valida que la preparación corresponda a la especie y escala, y confirma que exista criterio firme de detención ante condiciones incompletas.',
    contingenciaPapel: 'Llenar formato impreso "Lista pre-llegada" junto a la puerta del alojamiento antes de confirmar fecha de envío con el proveedor.',
    evidenciaAula: 'Comparte tu calendario de preparación y lista pre-ingreso señalando: especie, origen previsto, al menos un faltante detectado hoy y la condición que impediría iniciar.',
    criteriosLogro: [
      'Asegura identidad de lote, procedencia y responsables antes de recibir animales.',
      'Adapta el calendario y preparativos físicos exactamente a la especie y variante.',
      'Explicita una condición objetiva de freno que detiene el inicio si faltan condiciones.',
    ],
    quiz: [
      {
        pregunta: 'Faltan 2 días para recibir 40 pollitos, pero al revisar el área todavía tiene gallinaza del lote anterior sin lavar, falta el bombillo de cría y la manguera de agua gotea sobre la cama. ¿Qué debe activarse?',
        opciones: [
          'La condición de freno: postergar recepción o completar limpieza, desinfección, prueba de agua y calor estable antes de ingresar los animales.',
          'Recibir los pollitos encima de la cama anterior porque mantiene el calor.',
          'Pasar los pollitos a dormir en la bodega de alimentos.',
        ],
        correcta: 0,
        explicacion: 'Nunca se ingresa un lote nuevo sin vacío sanitario, ambiente seco y condiciones básicas probadas.',
      },
      {
        pregunta: 'Al comprar dos conejos o cuyes reproductores de otra finca para renovar sangre, ¿qué práctica preparatoria protege al resto de tus pozas actuales?',
        opciones: [
          'Juntarlos esa misma noche con todas las hembras para ganar tiempo.',
          'Habilitar previamente un espacio separado de cuarentena y observación, anotando procedencia y fecha de ingreso.',
          'Cambiarles de golpe toda la dieta sin transición.',
        ],
        correcta: 1,
        explicacion: 'Aislar animales recién incorporados permite detectar novedades sanitarias sin comprometer todo el plantel residente.',
      },
    ],
    bioCorralHref: '/produccion/plan-parvada',
    bioCorralLabel: 'Planear incorporación y calendario en BioCorral',
    guideSlug: 'plan-parvada',
  },
  {
    canonicalKey: 'RM07.L03',
    conceptoResumen:
      'Seguir un ciclo reproductivo o de incubación requiere separar en la línea de tiempo lo previsto por calendario biológico de lo realmente observado en cada hito, anotando anomalías y cuándo pedir ayuda — sin mezclar especies ni tandas.',
    criteriosTecnicos: [
      '<strong>Previsto vs. observado:</strong> si la tabla biológica espera ovoscopia al día 7 o parto probable de coneja a los 30–32 días, se anota por separado la fecha esperada y el día/resultado que realmente ocurrió.',
      '<strong>Calendarios incompatibles entre especies:</strong> gallina incuba ~21 días, pato ~28 días (y algunos cruces ~35), codorniz ~17–18 días; gestación en coneja ~30–32 días y en cuy ~63–68 días — jamás usar la misma plantilla ciega para todas.',
      '<strong>Rotular simulaciones o casos históricos:</strong> si no hay incubación o gestación viva durante el curso, practicar reconstruyendo un caso histórico o simulado rotulándolo como tal.',
    ],
    adaptacionContexto: [
      { eje: 'Incubación (gallinas, patos, codornices)', criterio: 'Registrar tanda de carga, fecha esperada de eclosión según especie, temperatura/humedad observada en controles y anomalías en nacimiento.' },
      { eje: 'Reproducción de mamíferos menores (cuyes y conejos)', criterio: 'Llevar ficha por hembra/poza anotando fecha de empadre, fecha probable de parto, nacidos vivos/muertos y fecha real de destete.' },
    ],
    erroresYLimites:
      'Error frecuente: colocar huevos de pato y gallina en la misma tanda de nacimiento sin separar fechas o anotar nacimientos de memoria mezclando crías de dos conejas o cuyes sin saber cuál es de qué madre.',
    preparacion: 'Seleccionar una cohorte activa (o un caso histórico/simulado si no hay ciclo vivo) y confirmar el calendario exacto de su especie (10 min).',
    practicaInicial: 'Registrar secuencialmente los hitos previstos frente a los observados en el ciclo (o en simulación rotulada), anotando cualquier anomalía térmica, retraso o baja y qué criterio de escalamiento aplica (20–30 min).',
    repeticion: 'Revisar en cada hito biológico previsto los registros acumulados sin esperar al último día del ciclo.',
    rolParticipante: 'Distingue calendario esperado de observación real por tanda o cohorte y registra anomalías.',
    rolFacilitador: 'Verifica correspondencia biológica por especie y evita confusión entre caso vivo y caso histórico/simulado.',
    contingenciaPapel: 'Mantener tarjeta calendario adherida a la incubadora o jaula de maternidad anotando "Previsto · Real · Observación".',
    evidenciaAula: 'Presenta tu seguimiento de hitos (indicando si fue ciclo activo o simulación rotulada) con fechas previstas vs. observadas, especie y anomalías/escalamiento.',
    criteriosLogro: [
      'Mantiene calendarios diferenciados según especie exacta sin mezclar tandas.',
      'Distingue claramente fecha prevista, hito observado y anomalía.',
      'Conserva trazabilidad completa por lote o cohorte.',
    ],
    quiz: [
      {
        pregunta: 'Un productor carga en la misma bandeja huevos de gallina (21 días) y de pato (28 días) bajo una sola etiqueta "Lote Abril" sin diferenciar fechas de eclosión. ¿Qué problema ocurre hacia el día 20?',
        opciones: [
          'Que las temperaturas de nacimiento e incremento de humedad para las gallinas desordenan los últimos días de incubación de los patos y confunden el conteo de fertilidad.',
          'Ambos nacen exactamente el mismo día.',
          'Solo cambia el color del cascarón sin ningún efecto operativo.',
        ],
        correcta: 0,
        explicacion: 'Cada especie tiene su propio calendario térmico, de humedad y duración; mezclar tandas rompe la trazabilidad.',
      },
      {
        pregunta: 'Al practicar el registro reproductivo durante un mes en el que ninguna coneja ni incubadora está activa, ¿cómo debe guardarse la práctica?',
        opciones: [
          'Inventar crías vivas dentro del inventario real de ventas de la granja.',
          'Dejar la ficha vacía sin practicar.',
          'Reconstruir un caso histórico real o ejercicio rotulado explícitamente como "Simulación de práctica" para no alterar los saldos reales.',
        ],
        correcta: 2,
        explicacion: 'Rotular simulaciones enseña el método manteniendo limpio el inventario real de la finca.',
      },
    ],
    bioCorralHref: '/produccion/incubacion',
    bioCorralLabel: 'Seguir calendario de incubación y cohortes en BioCorral',
    guideSlug: 'incubacion',
  },
  {
    canonicalKey: 'RM07.L04',
    conceptoResumen:
      'Cerrar un ciclo de reproducción o reemplazo requiere calcular resultados con numerador, denominador y periodo claros, evitando generalizar lo ocurrido en una sola cohorte como regla definitiva de todo el plantel.',
    criteriosTecnicos: [
      '<strong>Siempre con denominador completo:</strong> decir "nacieron 18 pollitos" dice poco si no sabes si cargaste 24 huevos (75 %) o 100 huevos (18 %); igual en destete: nacidos vivos vs. destetados al día X sobre total de camadas.',
      '<strong>Una cohorte no es todo el sistema:</strong> un corte eléctrico de 4 horas o una ola de calor puntual puede explicar un mal porcentaje sin implicar que el lote reproductor no sirve.',
      '<strong>Decisión con base y límites:</strong> proponer un ajuste concreto para el próximo ciclo evitando atribuir resultados a una sola causa cuando intervinieron varios factores.',
    ],
    adaptacionContexto: [
      { eje: 'Cierre de incubación o levante (aves)', criterio: 'Calcular % eclosión sobre huevos cargados/fértiles o % supervivencia al cierre del levante, documentando fallas eléctricas o climáticas.' },
      { eje: 'Cierre de camada (cuyes o conejos)', criterio: 'Calcular sobrevivencia del parto al destete por cohorte y evaluar condición corporal/descanso de la madre antes de siguiente monta.' },
    ],
    erroresYLimites:
      'Error frecuente: comparar una sola tanda pequeña de 10 huevos o 2 hembras contra promedios de granjas comerciales o sacar conclusiones definitivas sin medir denominador y factores climáticos.',
    preparacion: 'Reunir los datos de inicio (número de huevos cargados o crías nacidas) y los datos de cierre (nacidos sanos o destetados) del mismo periodo (10 min).',
    practicaInicial: 'Calcular el indicador del ciclo cerrado con denominador explícito, listar factores externos o fallas registradas durante el periodo y redactar un ajuste específico para la siguiente decisión (20–30 min).',
    repeticion: 'Guardar la ficha de cierre junto al historial para contrastar cuando cierre la segunda tanda.',
    rolParticipante: 'Calcula el resultado real con denominador correcto y propone qué ajustar en el próximo ciclo.',
    rolFacilitador: 'Verifica consistencia del denominador y frena conclusiones apresuradas cuando una sola cohorte tuvo factores anómalos.',
    contingenciaPapel: 'Llenar ficha de cierre de cohorte: "Entrada inicial / Logro final / Porcentaje / Factores externos / Ajuste para siguiente ciclo".',
    evidenciaAula: 'Comparte la ficha de cierre de tu cohorte mostrando numerador y denominador usados, periodo, al menos una limitación o factor externo y tu decisión siguiente.',
    criteriosLogro: [
      'Expresa el resultado siempre con numerador, denominador y periodo exacto.',
      'Señala limitaciones o factores de contexto sin atribuir causas no comprobadas.',
      'Formula un ajuste verificable para la próxima decisión reproductiva o de compra.',
    ],
    quiz: [
      {
        pregunta: 'En el ciclo anterior de conejas nacieron 24 gazapos vivos de 4 partos, y al destete llegaron 16 sanos. Un vecino dice que murió muy poco porque él solo logró 10 en total. ¿Qué falta para comparar seriamente?',
        opciones: [
          'El denominador: saber cuántos gazapos nacieron o cuántas madres parieron en el caso del vecino y en qué periodo ocurre el conteo.',
          'Nada, siempre es mejor comparar totales absolutos sin mirar cuántas madres habían.',
          'Calcular cuántas gallinas ponedoras hay en la misma vereda.',
        ],
        correcta: 0,
        explicacion: 'Sin denominador comparable (crías nacidas o madres en el mismo intervalo), los números absolutos inducen a engaño.',
      },
      {
        pregunta: 'Durante una incubación de patos hubo 12 horas sin energía por tormenta y eclosionó solo el 35 %. ¿Cuál aprendizaje es riguroso?',
        opciones: [
          'Descartar a las patas reproductoras inmediatamente diciendo que son infértiles.',
          'Documentar la interrupción eléctrica de 12 horas como limitación fuerte de atribución y evaluar respaldo térmico antes de juzgar la fertilidad del lote.',
          'No anotar el apagón para no dañar la estadística.',
        ],
        correcta: 1,
        explicacion: 'Registrar incidentes ambientales o de energía evita confundir fallas operativas externas con calidad genética.',
      },
    ],
    bioCorralHref: '/analisis/kpis',
    bioCorralLabel: 'Revisar cierres históricos por lote en BioCorral',
    guideSlug: 'kpis-reportes',
  },

  // ─── Módulo 9: Costos y decisiones económicas (RM09.L01, RM09.L04) ───
  {
    canonicalKey: 'RM09.L01',
    conceptoResumen:
      'Una contabilidad agrícola útil separa rigurosamente cuatro hechos que nunca significan lo mismo: dinero cobrado en efectivo, cartera por cobrar, movimientos de inventario sin pago y valor estimado del autoconsumo.',
    criteriosTecnicos: [
      '<strong>Cuatro columnas separadas:</strong> (1) <em>efectivo en caja</em> (dinero que realmente entró o salió hoy); (2) <em>cuentas pendientes</em> (entregas fiadas o compras por pagar); (3) <em>movimiento de bodega</em> (bultos consumidos o producto guardado); (4) <em>valor de reposición familiar</em> (lo ahorrado al consumir huevos, pollo o cuy propio).',
      '<strong>El autoconsumo no entra a caja:</strong> si la familia comió $25.000 COP equivalentes en huevos o pollo, es ahorro para el hogar, pero no paga facturas en tienda.',
      '<strong>Comprar bultos no equivale a consumirlos hoy:</strong> pagar $400.000 COP por alimento afecta la caja hoy, pero solo entra al costo a medida que los animales lo consumen.',
    ],
    adaptacionContexto: [
      { eje: 'Granja familiar con destino mixto', criterio: 'Clasificar los eventos reales de una semana distinguiendo con color o columna lo cobrado en efectivo frente al autoconsumo en casa.' },
      { eje: 'Unidad comercial multiespecie', criterio: 'Mantener cuentas por cobrar separadas de ventas ya cobradas en efectivo y no confundir transferencias entre bodegas con ingresos.' },
    ],
    erroresYLimites:
      'Error frecuente: sumar "lo que vendí en efectivo + lo que me deben + lo que comió la casa" dentro de un único número diciendo "me gané tanto en efectivo esta semana".',
    preparacion: 'Reunir los apuntes de ingresos, compras, fiados y consumo familiar de los últimos 7 a 15 días (10 min).',
    practicaInicial: 'Clasificar en una tabla de cuatro tipos los movimientos reales del periodo elegido (incluyendo al menos un movimiento no comercial o de inventario si existe) y comprobar que el autoconsumo queda fuera de caja (20–30 min).',
    repeticion: 'Aplicar la misma separación en cuatro columnas cada fin de semana al cuadrar ventas y egresos.',
    rolParticipante: 'Clasifica cada movimiento según su naturaleza real sin mezclar ahorro familiar con efectivo.',
    rolFacilitador: 'Verifica ejemplos confusos (anticipos, bultos en stock, fiados y autoconsumo) y comprueba limpieza de caja.',
    contingenciaPapel: 'Dibujar 4 columnas en cuaderno: "Caja (efectivo real) | Pendientes (por cobrar/pagar) | Bodega (inventario) | Hogar (autoconsumo)".',
    evidenciaAula: 'Entrega tu tabla clasificada del periodo elegido mostrando al menos un movimiento por categoría aplicable y confirmando que el autoconsumo no sumó a caja.',
    criteriosLogro: [
      'Separa sin ambigüedad efectivo cobrado, saldo pendiente, inventario y valor de autoconsumo.',
      'Excluye el valor estimado del autoconsumo de las entradas de caja en efectivo.',
      'Incluye movimientos no comerciales reales cuando ocurrieron en la unidad.',
    ],
    quiz: [
      {
        pregunta: 'En la semana vendiste $120.000 COP de pollo de contado, entregaste $40.000 COP fiados de huevos a una tienda para el lunes, y la familia consumió un conejo y una bandeja valorados en $35.000 COP. ¿Cuánto dinero efectivo entró a caja esta semana?',
        opciones: [
          '$195.000 COP en total.',
          '$160.000 COP.',
          '$120.000 COP en efectivo real (aparte quedan $40.000 COP por cobrar y $35.000 COP de ahorro por autoconsumo familiar).',
        ],
        correcta: 2,
        explicacion: 'Solo lo cobrado al contado entra en caja disponible hoy; cartera y ahorro en cocina van aparte.',
      },
      {
        pregunta: 'Si compras $500.000 COP en bultos de concentrado hoy y los guardas en bodega para 4 semanas, ¿por qué conviene separar caja de inventario?',
        opciones: [
          'Porque la salida de caja ocurrió hoy completa, pero el costo real del alimento ocurre semana a semana a medida que el lote lo consume.',
          'Porque nunca se debe anotar cuando pagas bultos de contado.',
          'Porque los bultos guardados no valen dinero.',
        ],
        correcta: 0,
        explicacion: 'Distinguir caja de consumo de bodega impide creer una semana que quebraste al surtir bodega y otra que ganaste el 100 % al gastar lo guardado.',
      },
    ],
    bioCorralHref: '/finanzas',
    bioCorralLabel: 'Clasificar caja, cartera y balances en BioCorral',
    guideSlug: 'balance-financiero',
  },
  {
    canonicalKey: 'RM09.L04',
    conceptoResumen:
      'Probar un cambio antes de comprometer dinero consiste en comparar el escenario base medido contra la variación de una sola variable relevante — rotulando explícitamente toda simulación como estimación y nunca como hecho medido.',
    criteriosTecnicos: [
      '<strong>Una variable a la vez:</strong> si simulas qué ocurre cuando sube 15 % el bulto de concentrado, o si baja la merma por rotura, deja fijas las demás cifras base para ver con claridad qué tan sensible es tu unidad.',
      '<strong>Estimación ≠ medición real:</strong> todo cálculo proyectado lleva etiqueta "Escenario simulado" y enumera qué dato real hace falta confirmar primero antes de gastar dinero.',
      '<strong>Condición de activación prudente:</strong> definir bajo qué respuesta mínima del dato buscado (ej. precio real de otro proveedor o demanda confirmada) sí se da el siguiente paso.',
    ],
    adaptacionContexto: [
      { eje: 'Ajuste de precio, proveedor o merma (huevos/carne)', criterio: 'Usar datos base del mes pasado de postura, pollo, cuy o conejo y variar únicamente costo del bulto o porcentaje de pérdida.' },
      { eje: 'Ampliación pequeña o diversificación de especie', criterio: 'Simular escenario conservador (no pico óptimo) y listar qué cotizaciones o pruebas de compra faltan confirmar.' },
    ],
    erroresYLimites:
      'Error frecuente: construir presupuestos optimistas suponiendo 95 % de postura todo el año o 0 % de mortalidad y endeudarse dando por segura esa hoja de cálculo.',
    preparacion: 'Tomar el cálculo de margen parcial o costo por unidad real ya levantado como línea base de partida (10 min).',
    practicaInicial: 'Simular un escenario cambiando únicamente una variable (precio del insumo, precio de venta o reducción realista de merma), rotularlo como estimación y definir qué dato real concreto confirmarías en territorio antes de decidir (20–30 min).',
    repeticion: 'Repetir ejercicios cortos de sensibilidad cada vez que cambien bruscamente precios de grano o insumos.',
    rolParticipante: 'Elige la variable que más inquieta su negocio, realiza la prueba comparativa y define qué verificar primero.',
    rolFacilitador: 'Cuestiona supuestos irreales (mortalidad cero o venta al 100 % garantizada) y asegura que las proyecciones queden rotuladas como estimaciones.',
    contingenciaPapel: 'Dibujar dos columnas simples: "Base observada hoy" vs. "Escenario simulado (+/− 1 cambio) + Dato por confirmar antes de actuar".',
    evidenciaAula: 'Presenta tu comparación base vs. escenario simulado (rotulado explícitamente), el cambio único probado, qué dato confirmarás en campo y tu decisión condicionada.',
    criteriosLogro: [
      'Parte de datos base reales y varía una sola condición relevante a la vez.',
      'Rotula explícitamente la prueba como estimación o escenario simulado.',
      'Condiciona la decisión real a datos confirmables en campo.',
    ],
    quiz: [
      {
        pregunta: 'Un presupuesto simulado muestra que si bajas la merma de huevos quebrados o pollos rezagados en 4 %, ahorrarías $80.000 COP al mes, pero todavía no has medido la causa de esa pérdida. ¿Qué procede hacer?',
        opciones: [
          'Comprar equipos costosos a crédito dando por ganados los $80.000 COP.',
          'Considerar la simulación como dinero ya cobrado en caja.',
          'Tratar la cifra como estimación simulada y salir a confirmar primero la causa real y costo exacto del ajuste antes de comprometer dinero.',
        ],
        correcta: 2,
        explicacion: 'Las simulaciones sirven para orientar qué medir o confirmar en la realidad, nunca como dinero garantizado.',
      },
      {
        pregunta: 'Al probar en papel qué pasa si suben $10.000 COP el bulto de concentrado para patos o cuyes, ¿por qué se dejan quietos el precio de venta y los demás gastos durante ese ejercicio?',
        opciones: [
          'Porque si cambias cinco números a la vez, nunca sabrás cuánto te golpea exactamente el alza del concentrado.',
          'Porque en la vida real el concentrado nunca cambia.',
          'Solo para simplificar la suma.',
        ],
        correcta: 0,
        explicacion: 'Cambiar una sola variable revela la sensibilidad real del resultado ante ese riesgo concreto.',
      },
    ],
    bioCorralHref: '/finanzas/presupuestos',
    bioCorralLabel: 'Probar escenarios en presupuestos de BioCorral',
    guideSlug: 'presupuestos',
  },

  // ─── Módulo 10: Comercialización y servicio al comprador (RM10.L01, RM10.L04) ───
  {
    canonicalKey: 'RM10.L01',
    conceptoResumen:
      'Entender para quién sería útil tu oferta empieza por formular una hipótesis concreta de comprador (quién compra, qué necesidad resuelve, con qué frecuencia y bajo qué requisito de presentación o pago) y contrastarla con observaciones reales sin asumir la venta.',
    criteriosTecnicos: [
      '<strong>Cuatro preguntas antes de producir para vender:</strong> (1) ¿quién es el comprador concreto (vecino, tienda de vereda, restaurante, acopio)?; (2) ¿qué problema o preferencia valora (huevo campesino semanal, pollo pelado fresco, cuy limpio empacado, pago a 8 días)?; (3) ¿qué frecuencia y volumen busca?; (4) ¿qué exige de higiene o empaque?',
      '<strong>Hipótesis contrastada ≠ venta cerrada:</strong> escuchar en una conversación real que "prefieren bandejas pequeñas de 12 en lugar de cubetas de 30" o "ya tienen proveedor fijo barato" es evidencia comercial valiosa.',
      '<strong>No sobrevender capacidad inexistente:</strong> investigar demanda nunca compromete entregas sin haber calculado inventario disponible y costo real.',
    ],
    adaptacionContexto: [
      { eje: 'Pequeño productor con excedentes locales', criterio: 'Contrastar primero con 2 o 3 vecinos o tiendas conocidas del sector qué formato, peso o empaque compran realmente cada semana.' },
      { eje: 'Grupo o emprendimiento en diversificación', criterio: 'Documentar objeciones reales (precio, frecuencia, frío, transporte) antes de comprar empaques o ampliar lotes.' },
    ],
    erroresYLimites:
      'Error frecuente: salir a producir más pollos, huevos de pato o conejos suponiendo "eso se vende fácil en la plaza", sin averiguar antes a qué precio compran, qué peso prefieren y cómo pagan.',
    preparacion: 'Elegir un producto real o proyectado de tu granja y redactar en 3 líneas a qué perfil de comprador crees que le serviría y por qué (10 min).',
    practicaInicial: 'Contrastar tu hipótesis revisando los registros de contactos o clientes que ya tienes o mediante una conversación exploratoria respetuosa sin presión de cierre; anotar al menos una observación concreta que confirma, ajusta o contradice tu hipótesis inicial (20–30 min).',
    repeticion: 'Registrar cada comentario o preferencia expresada por compradores potenciales en la ficha de contactos antes de lanzar ofertas.',
    rolParticipante: 'Formula su hipótesis de comprador, escucha objeciones reales sin forzar ventas y documenta lo observado.',
    rolFacilitador: 'Ayuda a preparar preguntas abiertas de exploración sin prometer precios ni cerrar contratos en nombre del productor.',
    contingenciaPapel: 'Llenar tarjeta de contacto exploratorio: "Comprador / Qué pide / Frecuencia y empaque / Cómo paga / Qué observamos que cambia nuestra idea".',
    evidenciaAula: 'Comparte tu hipótesis inicial de comprador, la evidencia o conversación de contraste realizada y qué observación concreta la respaldó o contradijo.',
    criteriosLogro: [
      'Define segmento, necesidad, frecuencia y requisito concreto del comprador.',
      'Contrasta la hipótesis con al menos una observación o conversación verificable.',
      'No da por hecha ni registrada ninguna venta en la fase de exploración.',
    ],
    quiz: [
      {
        pregunta: 'Creías que las tiendas locales querían cubetas de 30 huevos, pero tras conversar con tres tenderos ves que sus clientes solo llevan de a 6 o 12 huevos empacados y pagan los lunes contra factura. ¿Qué valor tiene ese hallazgo?',
        opciones: [
          'Es irrelevante porque debes convencerlos de llevar cubetas de 30.',
          'Significa que ya tienes tres pedidos firmes para entregar mañana.',
          'Contradice la hipótesis inicial de formato y aporta datos reales sobre empaque y flujo de pago antes de imprimir etiquetas o comprar material.',
        ],
        correcta: 2,
        explicacion: 'Detectar desajustes en empaque, volumen o plazo antes de invertir ahorra pérdidas y devoluciones.',
      },
      {
        pregunta: 'En la etapa de explorar para quién sería útil tu oferta de pollo, conejo o huevos de pato, ¿qué error debe evitarse?',
        opciones: [
          'Anotar una conversación de exploración como si ya fuera venta asegurada o comprometer entregas sin revisar tu capacidad y costo.',
          'Preguntar por requisitos de higiene, tamaño y frecuencia de entrega.',
          'Registrar las preferencias reales en tu lista de contactos.',
        ],
        correcta: 0,
        explicacion: 'Explorar demanda busca aprender restricciones y preferencias reales sin comprometer stock inexistente.',
      },
    ],
    bioCorralHref: '/contactos',
    bioCorralLabel: 'Registrar perfil de compradores en BioCorral',
    guideSlug: 'clientes-proveedores',
  },
  {
    canonicalKey: 'RM10.L04',
    conceptoResumen:
      'Aprender del resultado de una prueba comercial significa leer en conjunto cinco señales reales —repetición de compra, reclamos, producto sobrante, puntualidad de pago y esfuerzo de entrega— para decidir con base si conviene repetir, ajustar canal o detener el ensayo.',
    criteriosTecnicos: [
      '<strong>Cinco señales que cuentan historias distintas:</strong> un cliente puede pedir por primera vez por cortesía, pero no repetir; otro paga muy bien pero exige entregas de a 1 bandeja a 1 hora en moto que destruye el margen por flete.',
      '<strong>Leer reclamos y devoluciones sin esconderlos:</strong> rotura en transporte, peso menor al pactado o falta de frescura señalan exactamente qué ajustar en clasificación o empaque.',
      '<strong>Tres salidas válidas tras la prueba:</strong> (1) <em>repetir y consolidar</em> el canal; (2) <em>ajustar condiciones</em> (frecuencia, volumen mínimo, precio puesto o empaque); (3) <em>detener ensayo</em> cuando el esfuerzo o la cartera morosa no compensan.',
    ],
    adaptacionContexto: [
      { eje: 'Prueba de venta local (huevos o carne fresca)', criterio: 'Contrastar costo real total incluyendo transporte, empaque y tiempo usado contra efectivo efectivamente recaudado en mano.' },
      { eje: 'Canal grupal o entrega periódica', criterio: 'Evaluar puntualidad de cobro, devoluciones por calidad y cansancio logístico de quienes reparten antes de aceptar otro pedido.' },
    ],
    erroresYLimites:
      'Error frecuente: celebrar que "se vendió todo el lote" el primer día sin notar que quedó la mitad sin pagar a 30 días, hubo sobrantes perdidos por mal frío o el productor gastó la ganancia en pasajes y empaques.',
    preparacion: 'Reunir los apuntes de la prueba comercial ejecutada (entregas, cobros reales, sobrantes, quejas y gastos de entrega) (10 min).',
    practicaInicial: 'Revisar las cinco señales sobre tu prueba comercial ejecutada o simulada, contrastarlas con al menos una restricción real (tiempo, distancia, frío o capital de trabajo) y redactar la decisión de repetir, ajustar o detener el canal (20–30 min).',
    repeticion: 'Repetir la misma evaluación breve después de cada nuevo cliente o cambio de ruta de entrega.',
    rolParticipante: 'Lee objetivamente qué funcionó y qué falló en su prueba y decide repetir, modificar condiciones o cerrar el canal.',
    rolFacilitador: 'Acompaña la lectura equilibrada visibilizando costos ocultos de tiempo, espera y cobro tardío.',
    contingenciaPapel: 'Anotar detrás de la hoja comercial: "Lo que repitió / Reclamos o sobrantes / Pagos recibidos / Esfuerzo real → Decisión".',
    evidenciaAula: 'Presenta tu balance de la prueba comercial indicando al menos una observación concreta de resultado, una restricción real identificada y tu decisión fundamentada.',
    criteriosLogro: [
      'Analiza juntos repetición, reclamos, sobrantes, pagos recibidos y esfuerzo de entrega.',
      'Elige explícitamente repetir, ajustar canal/volumen o detener el ensayo.',
      'Sustenta la decisión en una observación comprobada y una restricción real.',
    ],
    quiz: [
      {
        pregunta: 'Entregaste dos semanas seguidas pollo y huevos a un restaurante cercano. Pagaron puntual, pero te exigieron ir tres veces por semana con cargas muy pequeñas, haciendo que el gasto de gasolina y empaque borre casi todo el margen. ¿Qué decisión es coherente?',
        opciones: [
          'Mantener las tres entregas semanales pequeñas aunque pierdas dinero en logística.',
          'Proponer ajustar condiciones (ej. consolidar en una sola entrega semanal con pedido mínimo o recargo de envío, o detener ese canal si no es viable).',
          'Subir la producción a la fuerza sin cambiar la entrega.',
        ],
        correcta: 1,
        explicacion: 'Evaluar esfuerzo y logística junto al margen permite renegociar el canal o cerrarlo a tiempo.',
      },
      {
        pregunta: 'Al cerrar una prueba comercial en plaza, ningún cliente volvió a pedir a la segunda semana y hubo 2 devoluciones por empaque aplastado. ¿Qué señal domina la lectura?',
        opciones: [
          'Que las ventas siempre son cuestión de suerte.',
          'Que ya se consolidó la marca comercial.',
          'Fallo operativo concreto en empaque/presentación que explica la falta de repetición y debe ajustarse antes de repetir el ensayo.',
        ],
        correcta: 2,
        explicacion: 'Reclamos y baja recompra indican dónde corregir calidad o presentación en la prueba siguiente.',
      },
    ],
    bioCorralHref: '/finanzas/ventas',
    bioCorralLabel: 'Analizar cierres y ventas de prueba en BioCorral',
    guideSlug: 'registrar-venta',
  },

  // ─── Módulo 11: Circularidad y eficiencia de recursos (RM11.L02..L04) ───
  {
    canonicalKey: 'RM11.L02',
    conceptoResumen:
      'Medir una línea base pequeña convierte una sospecha de pérdida o residuo en un dato comparable antes de tocar nada, aclarando unidades, método de captura, frecuencia e incertidumbre observada.',
    criteriosTecnicos: [
      '<strong>Medido vs. estimado:</strong> anotar si se pesó exactamente el estiércol o el concentrado caído en balanza frente a un conteo aproximado de baldes; nunca hacer pasar un cálculo estimado por pesaje exacto.',
      '<strong>Misma unidad y frecuencia:</strong> definir si la medición dura 3, 7 o 14 días en kg o litros sobre el mismo punto delimitado en el mapa de flujo.',
      '<strong>Registrar la duda/incertidumbre:</strong> lluvia que humedece pilas al aire libre, bultos de distinto tamaño o limpieza parcial deben anotarse como incertidumbre del dato base.',
    ],
    adaptacionContexto: [
      { eje: 'Residuos orgánicos (gallinaza, pollinaza, cuyaza, conejaza)', criterio: 'Pesar en báscula o balde calibrado lo recolectado en una semana exacta sobre un lote definido.' },
      { eje: 'Desperdicio de agua o alimento en granja', criterio: 'Medir litros fugados en 10 minutos multiplicados por jornada o recolectar en plástico bajo comedero el alimento derramado en 24 horas.' },
    ],
    erroresYLimites:
      'Error frecuente: empezar a modificar comederos o mezclar abono antes de saber cuánto se perdía o generaba originalmente, haciendo imposible saber después si el cambio sirvió.',
    preparacion: 'Ubicar el punto exacto delimitado en el mapa de flujo, alistar balanza o recipiente aforado limpio y definir el intervalo de medición (10 min).',
    practicaInicial: 'Ejecutar la medición del recurso durante el intervalo acordado con método accesible y seguro, registrar cantidad, unidad, fuente e incertidumbres observadas (20–30 min distribuidos).',
    repeticion: 'Confirmar durante el periodo elegido que nadie limpia o retira el residuo/merma sin anotar en la ficha.',
    rolParticipante: 'Aplica el método seguro de pesaje o aforo, anota datos reales y reporta fuentes de variación.',
    rolFacilitador: 'Verifica unidad consistente, evita métodos inseguros con residuos crudos y valida registro honesto de incertidumbre.',
    contingenciaPapel: 'Pegar tabla sencilla junto al punto de medida: "Fecha / Hora / Cantidad medida (kg o L) / Observación o lluvia".',
    evidenciaAula: 'Presenta tu dato base medido indicando flujo elegido, fechas de intervalo, cantidad con unidad exacta, método usado e incertidumbres anotadas.',
    criteriosLogro: [
      'Aplica método seguro y accesible manteniendo unidad e intervalo fijos.',
      'Distingue claramente medición física observada frente a estimaciones.',
      'Registra la incertidumbre o variación externa ocurrida durante el muestreo.',
    ],
    quiz: [
      {
        pregunta: 'Quieres medir cuánta agua gotea de un acople dañado en el galpón para saber si vale la pena cambiarlo primero. ¿Qué método construye una línea base pequeña y verificable?',
        opciones: [
          'Mirar el piso húmedo y adivinar "como 50 litros al mes".',
          'Reparar primero con cinta y medir después de arreglado.',
          'Colocar un recipiente aforado 15 minutos, medir el volumen exacto en litros y anotar la incertidumbre si la presión del tanque varía entre día y noche.',
        ],
        correcta: 2,
        explicacion: 'Una muestra física corta con unidad, método y variación declarada provee línea base verificable.',
      },
      {
        pregunta: 'Al pesar en una semana el estiércol (cuyaza y gallinaza) acumulado bajo jaulas/corral, el quinto día entró lluvia por un alero mojando la mezcla antes de pesar. ¿Cómo debe quedar en la línea base?',
        opciones: [
          'Registrar el peso observado anotando explícitamente que incluye agua de lluvia del quinto día como incertidumbre que altera la comparación futura.',
          'Restar 50 % al azar sin anotar la lluvia.',
          'Usar el dato húmedo como si fuera peso seco puro.',
        ],
        correcta: 0,
        explicacion: 'Declarar factores que alteran el peso evita falsas lecturas cuando compares semanas secas más adelante.',
      },
    ],
    bioCorralHref: '/inventarios/gallinaza',
    bioCorralLabel: 'Registrar línea base de residuos en BioCorral',
    guideSlug: 'gallinaza-produccion',
  },
  {
    canonicalKey: 'RM11.L03',
    conceptoResumen:
      'Cambiar una sola cosa consiste en acordar e implementar una mejora técnica puntual, reversible y sanitariamente segura sobre el flujo medido, definiendo por adelantado bajo qué señal se detendría si genera efectos adversos.',
    criteriosTecnicos: [
      '<strong>Intervención única, segura y reversible:</strong> regular altura de tolva y anillo anti-desperdicio, aislar fugas de agua con drenaje limpio, o separar estiércol en área techada/compostera térmica controlada.',
      '<strong>Criterio previo de detención ("semáforo rojo"):</strong> si sube consumo de agua sin causa, aumentan olores/moscas en compostera, o los animales comen menos al ajustar el comedero, se detiene y corrige de inmediato.',
      '<strong>Prohibición sanitaria estricta:</strong> el técnico valida siempre el destino; jamás proponer ni aplicar residuos frescos o estiércol sin estabilización comprobada en huertas de consumo directo, quebradas o ración animal.',
    ],
    adaptacionContexto: [
      { eje: 'Manejo y compostaje de gallinaza, cuyaza o conejaza', criterio: 'Acordar cobertura contra lluvia, relación carbono/nitrógeno con material seco, control de volteos y zona alejada de fuentes hídricas.' },
      { eje: 'Reducción de pérdida en comedero o agua', criterio: 'Probar ajuste de tolvas máximo a 1/3 de llenado o reparación de niples/flotadores manteniendo fácil retorno si estorba al lote.' },
    ],
    erroresYLimites:
      'Error frecuente: entregar residuos o compostaje sin estabilización térmica completa directamente al huerto de lechugas o verter lixiviados hacia acequias por no cubrir ni contener la pila.',
    preparacion: 'Revisar la línea base levantada y confirmar con el técnico que el ajuste elegido cumple criterios sanitarios y de seguridad (10 min).',
    practicaInicial: 'Ejecutar el único cambio acordado registrando fecha de inicio, exactamente qué se modificó, qué prácticas se mantuvieron intactas y bajo qué señal concreta se detendría o revertiría el ajuste (25–35 min).',
    repeticion: 'Vigilar el punto ajustado a las 48 horas y cada semana de prueba buscando señales tempranas del criterio de detención.',
    rolParticipante: 'Aplica el ajuste único acordado, vigila comportamiento del lote o pila y respeta el criterio de freno.',
    rolFacilitador: 'Valida destino seguro y límites sanitarios antes de iniciar, impidiendo prácticas riesgosas en alimentos o suelos.',
    contingenciaPapel: 'Anotar ficha física de experimento corto: "Qué cambió | Qué sigue igual | Señal para detener de inmediato | Fecha".',
    evidenciaAula: 'Documenta el cambio único realizado detallando: ajuste aplicado, validación técnica/sanitaria del destino, qué permaneció igual y tu criterio explícito de detención.',
    criteriosLogro: [
      'Aplica una sola intervención clara, reversible y con validación sanitaria previa.',
      'Mantiene registradas qué variables quedaron igual para no confundir efectos.',
      'Incluye criterio objetivo para detener si aparecen riesgos o efectos indeseados.',
    ],
    quiz: [
      {
        pregunta: 'Un participante propone mezclar gallinaza cruda recién salida del galpón con pasto fresco picado y dársela directamente a conejos o vacas para "aprovechar proteína" sin validación técnica. ¿Qué corresponde indicar?',
        opciones: [
          'Detener de inmediato esa práctica: está fuera de alcance técnico/sanitario por riesgo biológico y regulatorio en alimentación animal.',
          'Probar con la mitad del lote primero durante una semana.',
          'Mezclarla solo si hace sol fuerte ese día.',
        ],
        correcta: 0,
        explicacion: 'Ninguna práctica de circularidad puede comprometer inocuidad ni cruzar límites sanitarios sobre alimento animal o suelo.',
      },
      {
        pregunta: 'Al iniciar un ajuste de pilas cubiertas para compostaje de cuyaza y residuos vegetales, ¿por qué se escribe antes el "criterio de detención"?',
        opciones: [
          'Para llenar un requisito sin uso posterior.',
          'Porque si aparecen escorrentías hacia agua, sobrecalentamiento extremo o proliferación de moscas, queda claro cuándo parar y corregir antes de contaminar.',
          'Solo aplica en granjas mayores de 10.000 aves.',
        ],
        correcta: 1,
        explicacion: 'Definir alertas tempranas previene que una prueba mal ajustada agrave riesgos ambientales o sanitarios.',
      },
    ],
    bioCorralHref: '/operaciones/gallinaza',
    bioCorralLabel: 'Registrar ajuste y seguimiento de residuos en BioCorral',
    guideSlug: 'gestion-gallinaza',
  },
  {
    canonicalKey: 'RM11.L04',
    conceptoResumen:
      'Comparar después del ajuste y decidir si se escala exige repetir exactamente el método de medición inicial, contabilizar desplazamiento de costos o trabajo extra, y decidir con prudencia sin declarar mitigaciones ambientales no medidas.',
    criteriosTecnicos: [
      '<strong>Misma medición antes y después:</strong> repetir en igual unidad y ventana (ej. kg perdidos por semana frente a línea base) para saber si hubo cambio real y no impresión subjetiva.',
      '<strong>Vigilar desplazamiento de costos o esfuerzo:</strong> ahorrar 10 kg de agua o alimento dedicando 2 horas extra diarias de mano de obra pesada o comprando materiales caros puede no compensar si no se evalúa completo.',
      '<strong>Prohibido vender logros no medidos:</strong> jamás afirmar "reducción de huella de carbono" ni "granja cero residuos" con base en una prueba de campo sin inventario y método acreditado.',
    ],
    adaptacionContexto: [
      { eje: 'Reducción de pérdida de alimento o agua', criterio: 'Medir nuevo nivel de pérdida con igual método y revisar si la carga de trabajo semanal bajó o subió.' },
      { eje: 'Aprovechamiento seguro de abono compostado', criterio: 'Evaluar calidad física del compost maduro (olor a tierra, temperatura estable, humedad sin goteo), costos reales de volteo y ahorro medido en fertilizante si existió factura previa.' },
    ],
    erroresYLimites:
      'Error frecuente: publicar certificados o promesas de "impacto ambiental positivo verificado" a partir de dos semanas de compostaje casero sin mediciones de gases, análisis ni línea base comparable.',
    preparacion: 'Tener a mano los datos de la línea base inicial y medir nuevamente con la misma balanza o aforo bajo condiciones equivalentes (10 min).',
    practicaInicial: 'Ejecutar la segunda medición, compararla lado a lado frente a la línea base inicial, listar costo/esfuerzo adicional o efectos no deseados y tomar una decisión prudente (continuar, ajustar o descartar/no escalar) (25–30 min).',
    repeticion: 'Repetir verificación trimestral si el ajuste queda adoptado para confirmar que no pierde eficiencia.',
    rolParticipante: 'Realiza la segunda medición comparable, pondera esfuerzo/ahorro real y decide si mantiene o ajusta.',
    rolFacilitador: 'Evita declaraciones ambientales infladas y revisa que no existan costos o impactos trasladados a otra área.',
    contingenciaPapel: 'Completar fila final en la hoja del flujo: "Antes | Después | Esfuerzo y efectos observados | Decisión prudente".',
    evidenciaAula: 'Presenta tu comparación antes/después en la misma unidad, anotando ahorros o efectos observados, esfuerzo/costos y decisión prudente sin prometer reducciones ambientales no medidas.',
    criteriosLogro: [
      'Compara antes/después exactamente en la misma unidad y método.',
      'Evalúa esfuerzo, costos desplazados y posibles efectos no deseados.',
      'Toma decisión prudente sin presentar reducciones climáticas/ambientales no medidas.',
    ],
    quiz: [
      {
        pregunta: 'Tras ajustar los comederos de pollos y patos durante 7 días, la merma recogida bajó de 12 kg/semana a 4 kg/semana y no aumentó la carga de trabajo. ¿Qué afirmación respeta los límites de atribución?',
        opciones: [
          'En el punto medido se observó una reducción de 8 kg semanales de desperdicio bajo igual método de pesaje, por lo que conviene mantener la práctica.',
          'La unidad quedó certificada como carbono neutral y cero residuos.',
          'No hace falta seguir revisando las tolvas jamás.',
        ],
        correcta: 0,
        explicacion: 'Reportar exactamente el cambio observado en su unidad respeta rigor y evita afirmaciones ambientales no respaldadas.',
      },
      {
        pregunta: 'Para capturar 2 kg semanales de polvo de alimento seco tendrías que pasar 1 hora al día cerniendo manualmente cama usada, restando tiempo al cuidado de agua y sanidad. ¿Qué evaluación es correcta?',
        opciones: [
          'Escalar inmediatamente a toda la finca sin importar el tiempo.',
          'Evaluar que el esfuerzo y desplazamiento de tiempo (además del riesgo sanitario en cama usada) superan el beneficio; conviene descartar esa idea y atender otra causa.',
          'Ocultar las horas trabajadas en la evaluación.',
        ],
        correcta: 1,
        explicacion: 'La sostenibilidad operativa exige comprobar que la mejora sí compensa en trabajo, economía e inocuidad.',
      },
    ],
    bioCorralHref: '/operaciones/compostaje',
    bioCorralLabel: 'Consolidar ciclo de circularidad en BioCorral',
    guideSlug: 'compostaje',
  },

  // ─── Módulo 13: Acompañamiento, extensión y facilitación (RM13 completo) ───
  {
    canonicalKey: 'RM13.L01',
    conceptoResumen:
      'Preparar una visita de acompañamiento alrededor de la brecha real del participante evita llegar a dictar charlas genéricas, respetando el saber previo de la persona, el tiempo disponible y su consentimiento sobre datos.',
    criteriosTecnicos: [
      '<strong>Guion breve centrado en una brecha:</strong> partir de lo acordado en el diagnóstico inicial (no del menú de moda), llevar una pregunta detonadora clara, una práctica demostrable y saber exactamente qué evidencia mínima se necesita — y nada más.',
      '<strong>Respetar el tiempo y contexto rural:</strong> adaptar la sesión a las labores reales del día (ej. visita de 45 min respetando horas de recolección o alimentación) y prever contingencia sin señal.',
      '<strong>Límites del rol y consentimiento:</strong> recordar qué es acompañamiento técnico/formativo frente a decisión del hogar o consulta médica veterinaria especializada.',
    ],
    adaptacionContexto: [
      { eje: 'Visita en finca familiar o lote pequeño', criterio: 'Acordar hora previa respetando labores de cocina o campo, llevar ficha física impresa por si falla el celular y no entrar a corrales sin permiso y calzado limpio.' },
      { eje: 'Sesión con grupo o cohorte', criterio: 'Preparar materiales visibles en papelógrafo/tarjetas para demostrar una sola práctica real sobre una unidad anfitriona.' },
    ],
    erroresYLimites:
      'Error frecuente: llegar a la unidad sin haber leído la línea base previa, improvisando un monólogo técnico de hora y media mientras la persona tiene trabajo esperando y sin plan B ante falta de internet.',
    preparacion: 'Revisar el propósito y última anotación de diagnóstico del participante antes de salir a terreno (10 min).',
    practicaInicial: 'Construir un guion de visita de una página indicando: pregunta inicial abierta, saber previo a reconocer, práctica concreta a demostrar/replicar, tiempo estimado, plan B sin señal y evidencia mínima necesaria con consentimiento (25–30 min).',
    repeticion: 'Ajustar el guion tras contrastarlo en una simulación breve con otro facilitador o promotor.',
    rolParticipante: 'El facilitador en formación redacta su guion centrado en la brecha real y evita sobrecargar el encuentro.',
    rolFacilitador: 'Otro facilitador o mentor revisa el guion verificando claridad de pregunta, límites del rol y contingencia sin conectividad.',
    contingenciaPapel: 'Llevar siempre versión impresa de ficha de visita y matriz básica de registro en carpeta.',
    evidenciaAula: 'Sube tu guion de visita de una página mostrando propósito de la brecha, pregunta inicial, práctica, contingencia sin señal y evidencia mínima acordada.',
    criteriosLogro: [
      'Guion centrado explícitamente en la brecha y saber previo del participante.',
      'Incluye pregunta inicial clara, práctica acotada y evidencia estrictamente necesaria.',
      'Prevé contingencia física sin internet y límites claros del rol facilitador.',
    ],
    quiz: [
      {
        pregunta: 'Un extensionista prepara su primera visita llevando 45 diapositivas en tablet sobre nutrición avícola avanzada sin haber consultado cuál era la dificultad prioritaria de la familia ni verificar si hay señal o electricidad en la vereda. ¿Qué regla de preparación falló?',
        opciones: [
          'Le faltó llevar más diapositivas.',
          'Debió partir de la brecha acordada en diagnóstico, diseñar una pregunta/práctica breve de campo y llevar ficha física por si falla el dispositivo.',
          'No debería preguntar nada a la familia en la primera visita.',
        ],
        correcta: 1,
        explicacion: 'El acompañamiento efectivo se adapta al problema priorizado y las condiciones reales del predio.',
      },
      {
        pregunta: 'Al pedir evidencia fotográfica o datos del hogar durante la visita, ¿qué principio guía al facilitador?',
        opciones: [
          'Recolectar la mayor cantidad de fotos y datos personales posible "por si algún día sirven".',
          'Subir los datos a redes sociales sin avisar para difundir avances.',
          'Recoger únicamente la evidencia mínima necesaria para verificar la práctica, previa explicación y consentimiento explícito del participante.',
        ],
        correcta: 2,
        explicacion: 'Minimizar recolección y respetar consentimiento fortalece la confianza territorial.',
      },
    ],
    bioCorralHref: '/analisis/adopcion',
    bioCorralLabel: 'Consultar contexto previo de adopción en BioCorral',
    guideSlug: 'kpis-reportes',
  },
  {
    canonicalKey: 'RM13.L02',
    conceptoResumen:
      'Demostrar y dejar espacio para la réplica exige mostrar primero paso a paso, pedir luego que la persona explique con sus palabras qué entendió, y observar en silencio mientras ejecuta — evitando cogerle el celular, hacer clic o decidir en su lugar.',
    criteriosTecnicos: [
      '<strong>Secuencia Yo muestro → Tú explicas → Tú haces:</strong> primero el técnico ejecuta un ejemplo claro en voz alta; segundo verifica comprensión pidiendo al participante describir el criterio; tercero entrega el cuaderno, balanza o celular al participante.',
      '<strong>Manos atrás del facilitador:</strong> cuando el técnico "ayuda" digitando rápido en BioCorral para ahorrar tiempo, el aprendizaje queda en cero aunque la base de datos tenga una fila nueva.',
      '<strong>Anotar el apoyo mínimo prestado:</strong> distinguir en el registro exactamente qué hizo el participante autónomamente y en qué paso puntual requirió pista verbal.',
    ],
    adaptacionContexto: [
      { eje: 'Demostración práctica física (comederos, pesaje, revisión)', criterio: 'Dejar que el productor o promotora manipule la balanza, regule el bebedero o anote en la tarjeta mientras el facilitador observa.' },
      { eje: 'Demostración con celular / BioCorral', criterio: 'Si hay timidez con la pantalla, acompañar indicando verbalmente ("toca donde dice...") sin arrebatar el teléfono.' },
    ],
    erroresYLimites:
      'Error frecuente: confundir "hice el registro por don Pedro porque estaba ocupadito y el formulario ya quedó subido" con acompañamiento efectivo, creando dependencia permanente del técnico.',
    preparacion: 'Definir con claridad la práctica concreta a demostrar y el rol que asumirá quien observa en simulación o campo (5–10 min).',
    practicaInicial: 'Ejecutar una demostración breve y observar inmediatamente la réplica completa por parte del participante (o entre pares facilitadores en simulación rotulada), registrando por separado qué ejecutó el técnico frente a qué replicó el participante y cuál fue el mínimo apoyo dado (30–40 min).',
    repeticion: 'Repetir la observación de réplica entre facilitadores antes de salir a cohorte masiva para corregir tics directivos.',
    rolParticipante: 'Quien aprende explica con sus palabras y ejecuta físicamente o en pantalla; el facilitador solo observa y registra apoyos.',
    rolFacilitador: 'Modela una vez sin abrumar, deja espacio real al error corregible y entrega retroalimentación respetuosa específica.',
    contingenciaPapel: 'Dividir la ficha de observación en dos columnas: "Qué demostró el facilitador | Qué hizo por su cuenta el participante (apoyos requeridos)".',
    evidenciaAula: 'Presenta tu lista de observación (campo o simulación entre pares) diferenciando claramente lo ejecutado por el técnico, lo replicado por el participante y el mínimo apoyo prestado.',
    criteriosLogro: [
      'Distingue en registro lo hecho por el facilitador frente a lo ejecutado por el participante.',
      'Evita tomar el control del dispositivo o decidir en lugar del productor durante la réplica.',
      'Anota con precisión el tipo y grado de apoyo dado si fue necesario.',
    ],
    quiz: [
      {
        pregunta: 'Durante una visita, doña María duda 15 segundos buscando en qué pestaña registrar la postura del corral de patos y gallinas. ¿Cuál respuesta del facilitador protege mejor el aprendizaje?',
        opciones: [
          'Decirle tranquilo dónde mirar en el menú ("mira el ícono de producción arriba"), esperar a que ella misma lo toque y anotar luego que requirió esa pista verbal.',
          'Tomar el celular de la mano, digitar los huevos en 5 segundos y felicitarla por terminar rápido.',
          'Dejar de anotar ese día.',
        ],
        correcta: 0,
        explicacion: 'Sostener el impulso de hacer las cosas por la persona y dar únicamente la pista verbal mínima consolida su autonomía.',
      },
      {
        pregunta: 'Al observar a un promotor campesino replicar una demostración sobre cuyes o conejos antes de visitar veredas, ¿qué debe buscar la revisión entre pares?',
        opciones: [
          'Que use las palabras técnicas más difíciles posibles.',
          'Confirmar que demuestra claro, comprueba comprensión sin interrumpir al productor y anota apoyos sin hacer el registro por él.',
          'Que termine la visita en menos de 3 minutos aunque nadie haya practicado.',
        ],
        correcta: 1,
        explicacion: 'La observación previa entre facilitadores afina escucha y método antes del despliegue en campo.',
      },
    ],
  },
  {
    canonicalKey: 'RM13.L03',
    conceptoResumen:
      'Cuando una persona no aplica lo acordado, rara vez es simple falta de interés: diagnosticar si la barrera real es de acceso al equipo, tiempo en la jornada, señal, utilidad percibida o diseño del formato permite adaptar el acompañamiento con acierto.',
    criteriosTecnicos: [
      '<strong>Cinco tipos de barrera operativa:</strong> (1) <em>acceso</em> (teléfono compartido con hijos, mala vista en pantalla pequeña); (2) <em>tiempo</em> (labor cae en hora pico de cocina u ordeño); (3) <em>señal/batería</em>; (4) <em>utilidad</em> (no entiende para qué sirve el dato); (5) <em>diseño</em> (muchos pasos o términos confusos).',
      '<strong>Adaptaciones legítimas y sin estigma:</strong> cambiar captura diaria a ficha de pared, involucrar a un familiar de apoyo acordado, simplificar frecuencia semanal o usar lectura por voz/QR.',
      '<strong>Evaluar el ajuste después:</strong> toda adaptación de acompañamiento queda documentada para comprobar si realmente destrabó el avance.',
    ],
    adaptacionContexto: [
      { eje: 'Barrera de señal o teléfono compartido', criterio: 'Pasar a tarjeta física de pared o cuaderno por turnos y transcribir una sola vez semanal cuando el equipo llega a casa.' },
      { eje: 'Barrera de tiempo o sobrecarga de campos', criterio: 'Recortar la captura únicamente al dato nuclear de la brecha dejando los detalles secundarios.' },
    ],
    erroresYLimites:
      'Error frecuente: etiquetar al productor como "apático o resistente al cambio" cuando en realidad el formulario exigía 10 minutos con internet inestable en un horario imposible.',
    preparacion: 'Identificar un caso real (o simulación documentada) donde la captura o práctica se detuvo tras la primera semana (10 min).',
    practicaInicial: 'Diagnosticar junto al participante qué barrera concreta frenó el flujo (sin culpabilizar), acordar una adaptación específica (ficha en papel, apoyo de par familiar, cambio de hora o simplificación) y registrar qué pasó tras probar ese ajuste (20–30 min).',
    repeticion: 'Preguntar abiertamente "¿qué estorbó esta semana?" al abrir cada contacto de seguimiento.',
    rolParticipante: 'Explica con franqueza qué dificultó la tarea y valida si la adaptación acordada le cabe en su rutina.',
    rolFacilitador: 'Indaga causas prácticas (acceso, señal, diseño, horario) sin juzgar y propone alternativas equivalentes válidas.',
    contingenciaPapel: 'Validar formalmente la ficha impresa simplificada como canal principal cuando la barrera digital es real.',
    evidenciaAula: 'Documenta el caso atendido indicando: barrera específica identificada (más allá de "falta de ganas"), adaptación probada y resultado observado tras el ajuste.',
    criteriosLogro: [
      'Diagnostica la barrera real diferenciando acceso, tiempo, utilidad, señal o diseño.',
      'Acuerda y aplica una adaptación práctica viable respetando al participante.',
      'Registra qué ocurrió después de probar la adaptación.',
    ],
    quiz: [
      {
        pregunta: 'Un adulto mayor que maneja bien 25 gallinas y 10 patos dejó de usar la app a la tercera noche porque las letras le parecen muy chicas sin gafas y su nieto se lleva el celular al colegio. ¿Cuál es la barrera real y qué ajuste corresponde?',
        opciones: [
          'Desinterés total en aprender; retirarlo de la cohorte.',
          'Barrera de acceso al dispositivo y usabilidad visual; acordar ficha física con letra grande colgada en bodega y, si la familia quiere, traslado semanal acordado con su nieto sin penalización.',
          'Exigirle que compre un celular nuevo más grande.',
        ],
        correcta: 1,
        explicacion: 'Diagnosticar barreras de acceso y adaptar al canal físico sostiene la práctica productiva real.',
      },
      {
        pregunta: '¿Qué confirma si la adaptación propuesta al acompañamiento realmente funcionó?',
        opciones: [
          'Que suene muy ingeniosa en el acta del coordinador.',
          'Que el productor nunca vuelva a tener dudas.',
          'Comprobar en la siguiente revisión si la práctica o captura se reactivó y resultó más cómoda para el participante.',
        ],
        correcta: 2,
        explicacion: 'Toda adaptación del acompañamiento se contrasta con su efecto práctico en el siguiente seguimiento.',
      },
    ],
    bioCorralHref: '/escanear',
    bioCorralLabel: 'Probar captura alternativa y offline en BioCorral',
    guideSlug: 'modo-offline-voz',
  },
  {
    canonicalKey: 'RM13.L04',
    conceptoResumen:
      'Cerrar una visita con orden deja retroalimentación específica sobre lo ejecutado, un siguiente intento acotado con fecha y responsable claro, el registro del nivel de apoyo y criterios precisos de cuándo escalar si aparece un riesgo.',
    criteriosTecnicos: [
      '<strong>Retroalimentación específica y constructiva:</strong> nombrar concretamente qué logró solo el participante ("logró separar aptos de averiados y verificar saldo") y un único punto puntual por afinar la próxima vez.',
      '<strong>Tres acuerdos de cierre antes de despedirse:</strong> (1) qué repite la persona por su cuenta y desde cuándo; (2) quién y cuándo verifica (fecha realista y canal disponible); (3) ante qué señal alerta o escala antes de esa fecha.',
      '<strong>No recolectar de más:</strong> confirmar exactamente qué evidencia mínima se revisará en el próximo contacto respetando los acuerdos de privacidad.',
    ],
    adaptacionContexto: [
      { eje: 'Cierre en visita presencial', criterio: 'Pedir al participante resumir en voz alta con sus propias palabras qué hará esta semana para confirmar claridad mutua antes de salir del predio.' },
      { eje: 'Seguimiento remoto (llamada o mensajería)', criterio: 'Enviar mensaje breve de 4 líneas confirmando el acuerdo pactado y fecha exacta de chequeo.' },
    ],
    erroresYLimites:
      'Error frecuente: despedirse diciendo "ahí nos vamos hablando la otra semana, siga practicando" sin dejar fecha, siguiente responsable, criterio de verificación ni alerta de escalamiento clara.',
    preparacion: 'Revisar las notas de observación de la visita (nivel de apoyo observado y punto puntual por reforzar) antes de conversar el cierre (5 min).',
    practicaInicial: 'Conducir el cierre breve de una visita (real o en simulación de pares) entregando retroalimentación específica, pactando siguiente intento, fecha, responsable, nivel de ayuda y señal de escalamiento en el canal disponible, y pedir a la persona explicar qué hará (15–25 min).',
    repeticion: 'Confirmar en las primeras visitas de la cohorte que la fecha pactada sí es respetada y anotar si requirió reprogramación.',
    rolParticipante: 'Explica con sus palabras qué paso repetirá y cuándo, y valida por qué canal mostrarán avance sin saturación.',
    rolFacilitador: 'Entrega retroalimentación precisa sin sobrecargar tareas, registra nivel real de ayuda y agenda seguimiento realista.',
    contingenciaPapel: 'Dejar nota breve fechada de 4 líneas en la última hoja del cuaderno del participante ("Qué quedó bien | Qué repito | Próximo chequeo | Teléfono si pasa X").',
    evidenciaAula: 'Sube un ejemplo de cierre de visita documentado (real o simulado) con retroalimentación específica, siguiente intento fechado, responsable, nivel de apoyo y regla de escalamiento.',
    criteriosLogro: [
      'La persona atendida explica con claridad qué hará, cuándo y cómo se verificará.',
      'El registro recoge retroalimentación específica, nivel de ayuda y fecha/canal de seguimiento.',
      'Evita pedir evidencias redundantes o datos excesivos fuera del acuerdo.',
    ],
    quiz: [
      {
        pregunta: 'Al cerrar una visita de prácticas con pollos de engorde, el facilitador dice: "Todo muy bien, ahí vamos mirando cómo nos va". ¿Qué falla crítica tiene ese cierre?',
        opciones: [
          'Faltó hablar media hora más sobre genética avícola.',
          'Carece de retroalimentación específica, siguiente práctica acotada con fecha/responsable, nivel de apoyo registrado y criterio claro de escalamiento.',
          'No tiene falla mientras hayan tomado tinto juntos.',
        ],
        correcta: 1,
        explicacion: 'Sin un acuerdo concreto fechado ni retroalimentación puntual se diluye la continuidad entre visitas.',
      },
      {
        pregunta: 'Para confirmar que el cierre fue realmente comprendido sin sonar a examen escolar, ¿qué gesto sencillo ayuda al facilitador?',
        opciones: [
          'Hacer firmar un reglamento de 10 páginas.',
          'Volver a explicarlo cinco veces seguidas sin preguntar.',
          'Pedirle amablemente a la persona contar con sus propias palabras qué paso repetirá esta semana, cuándo y cómo lo revisarán.',
        ],
        correcta: 2,
        explicacion: 'Escuchar el resumen en palabras propias del participante revela al instante si hubo malentendidos sobre horarios o pasos.',
      },
    ],
  },
];
