/**
 * Especificaciones pedagógicas completas de:
 * - Las 9 lecciones adicionales del Piloto P6 (Organización productiva y mercados locales:
 *   RM06.L04, RM09.L02, RM09.L03, RM10.L02, RM10.L03, RM12.L01..L04).
 * - Ampliación completa de las 4 lecciones núcleo ya iniciadas (RM03.L01, RM04.L02, RM05.L01, RM11.L01).
 * Regla editorial: cero códigos internos visibles (RMxx, Px, esc-*) en el contenido para estudiantes.
 */

export const PILOTO_P6_AND_CORE_LESSON_SPECS = [
  // ─── Trazabilidad cruzada (Piloto P6) ───
  {
    canonicalKey: 'RM06.L04',
    conceptoResumen:
      'La trazabilidad práctica permite que cualquier integrante del equipo o comprador autorizado reconstruya de qué lote, fecha y clasificación salió una partida entregada, o detecte con precisión qué dato faltó.',
    criteriosTecnicos: [
      '<strong>Cadena mínima de rastreo:</strong> código o nombre del lote de origen → fecha de recolección/beneficio → clasificación/cantidad → identificador o fecha de salida/entrega.',
      '<strong>Prueba de segunda persona:</strong> un registro solo prueba trazabilidad cuando una persona distinta a quien lo anotó puede seguir la pista sin llamar a preguntar de memoria.',
      '<strong>Separar partidas mezcladas:</strong> si una entrega junta producto de dos lotes o dos fechas, ambas fuentes deben quedar anotadas explícitamente.',
    ],
    adaptacionContexto: [
      { eje: 'Granja individual en transición a ventas fijas (huevos o carne)', criterio: 'Rotular cada bandeja de gallina/pato o empaque de pollo, conejo o cuy con fecha y código corto del lote antes de salir de bodega.' },
      { eje: 'Operación colectiva o acopio grupal', criterio: 'Registrar además qué productor aportó cada lote y en qué cantidad antes de consolidar entrega conjunta.' },
    ],
    erroresYLimites:
      'Error frecuente: mezclar huevos de fechas distintas en la misma cubeta sin marca PEPS o juntar canales de pollos, cuyes o conejos de distintos lotes bajo un solo apunte genérico ("venta del día").',
    preparacion: 'Elegir al azar una entrega, consumo o venta de la última semana para hacer el ejercicio inverso de rastreo (5–10 min).',
    practicaInicial: 'Intercambiar un caso con otro participante o con el técnico: buscar en BioCorral o en las fichas el lote exacto, fecha de origen y destino final de esa partida, señalando si faltó algún eslabón (20–30 min).',
    repeticion: 'Repetir la verificación al cerrar entregas semanales o antes de despachar a un comprador nuevo.',
    rolParticipante: 'Localiza el origen y destino de una partida entregada usando solo los registros existentes.',
    rolFacilitador: 'Actúa como segunda persona verificadora y ayuda a identificar en qué paso se rompe la pista si falta un dato.',
    contingenciaPapel: 'Mantener etiqueta física o tarjeta en cada lote/caja con fecha, origen y destino al entregar.',
    evidenciaAula: 'Documenta el caso rastreado indicando: partida revisada, lote y fecha de origen encontrados, destino final y qué dato faltó si no se pudo reconstruir completa.',
    criteriosLogro: [
      'Reconstruye lote, fecha y destino desde los registros sin apelar a memoria.',
      'Identifica con precisión el eslabón faltante cuando el rastreo queda incompleto.',
      'Registra aportes separados cuando una entrega combina más de un origen.',
    ],
    quiz: [
      {
        pregunta: 'Un comprador reporta un inconveniente con una entrega de hace cuatro días. Al revisar solo aparece "Venta 5 bandejas - jueves" sin lote ni fecha de postura. ¿Qué evidencia esta situación?',
        opciones: [
          'Trazabilidad completa, porque se sabe el día de venta.',
          'Falla de trazabilidad: el registro no identifica de qué lote ni de qué fecha de producción salió la partida.',
          'Que las bandejas no debieron clasificarse por tamaño.',
        ],
        correcta: 1,
        explicacion: 'Sin vínculo entre la salida, la fecha de recolección y el lote origen es imposible rastrear qué ocurrió.',
      },
      {
        pregunta: 'Al entregar un pedido armado con producto de dos socios distintos de una asociación, ¿qué práctica conserva la trazabilidad?',
        opciones: [
          'Anotar todo a nombre del coordinador del grupo.',
          'No registrar los aportes hasta recibir el pago.',
          'Registrar qué cantidad y lote aportó cada integrante antes de consolidar la entrega al comprador.',
        ],
        correcta: 2,
        explicacion: 'Conservar el detalle por productor y lote protege tanto la calidad como el reparto justo al cerrar cuentas.',
      },
    ],
    bioCorralHref: '/inventarios/huevos',
    bioCorralLabel: 'Consultar trazabilidad de inventarios en BioCorral',
    guideSlug: 'inventario-huevos',
  },

  // ─── Costos y decisiones económicas (RM09.L02, RM09.L03 - Piloto P6) ───
  {
    canonicalKey: 'RM09.L02',
    conceptoResumen:
      'Calcular un costo por unidad real exige alinear numerador (gasto o consumo en el periodo) y denominador (unidades aptas producidas) exactamente sobre el mismo lote, periodo y alcance declarado.',
    criteriosTecnicos: [
      '<strong>Regla estricta de numerador y denominador:</strong> si el numerador mide el concentrado consumido por un lote en 7 días, el denominador son las unidades aptas producidas por ese mismo lote en esos mismos 7 días.',
      '<strong>Alcance explícito:</strong> indicar siempre si el costo calculado es solo costo alimenticio, costo directo variable o incluye mano de obra/depreciación — nunca compararlos como iguales.',
      '<strong>Cero producción = costo unitario no calculable:</strong> en fases de levante o días sin postura, dividir entre cero genera errores o absurdos; el indicador queda explícitamente marcado como no calculable y se expresa como costo diario por animal o por lote.',
    ],
    adaptacionContexto: [
      { eje: 'Lote único de postura (gallina o pato) o ceba (pollo, cuy, conejo)', criterio: 'Cruzar consumo medido de alimento + forraje/insumos directos del lote contra huevos aptos o kg ganados en el mismo tramo.' },
      { eje: 'Granja multiespecie', criterio: 'Separar por centro de costo/especie para evitar subsidios cruzados donde un lote sano oculta pérdidas de otro.' },
    ],
    erroresYLimites:
      'Error frecuente: dividir la factura de compra de un mes de alimento (que aún sigue medio guardado en bodega) entre las ventas de una sola semana.',
    preparacion: 'Reunir el consumo real (no la compra bruta en bodega) y la producción apta del mismo lote y fechas exactas (10 min).',
    practicaInicial: 'Calcular manualmente o en hoja de cálculo el costo unitario de un insumo principal cruzado con las unidades aptas del mismo lote, especificando la unidad (por huevo, por kg, por animal/día) y comprobando si un tercero puede reproducirlo (20–30 min).',
    repeticion: 'Recalcular al cierre de cada quincena o ciclo cuando cambie el precio del bulto o la tasa de postura.',
    rolParticipante: 'Selecciona los dos datos compatibles del mismo periodo y reproduce el cálculo paso a paso.',
    rolFacilitador: 'Verifica coincidencia de fechas/lotes entre gasto y producto y detecta divisiones entre compras acumuladas en bodega.',
    contingenciaPapel: 'Anotar la fórmula explícita en cuaderno: Costo consumido en periodo ÷ Unidades aptas del mismo lote = Costo parcial por unidad.',
    evidenciaAula: 'Comparte tu cálculo reproducible mostrando: lote, fechas exactas, valor consumido (numerador), unidades aptas (denominador), alcance y costo unitario resultante.',
    criteriosLogro: [
      'Numerador y denominador pertenecen exactamente al mismo lote, alcance y fechas.',
      'Aclara explícitamente si el valor es por unidad, por kilo o por día/animal.',
      'Deja el costo unitario como no calculable cuando hay cero producción apta.',
    ],
    quiz: [
      {
        pregunta: 'Compraste 5 bultos de alimento para un mes ($500.000 COP), pero en esta semana las gallinas solo consumieron 1 bulto ($100.000 COP) y pusieron 200 huevos aptos. ¿Cuál es el costo de alimento por huevo esta semana?',
        opciones: [
          '$2.500 COP por huevo ($500.000 ÷ 200).',
          'No se puede calcular nunca mientras quede alimento en bodega.',
          '$500 COP por huevo ($100.000 consumidos en la semana ÷ 200 huevos de esa misma semana).',
        ],
        correcta: 2,
        explicacion: 'El inventario comprado y guardado sigue siendo activo en bodega; al costo unitario de la semana entra solo lo efectivamente consumido en ese periodo.',
      },
      {
        pregunta: 'Un lote de recría de cuyes, conejos o pollonas aún no tiene animales listos ni postura en la semana (producción aprovechable = 0). ¿Cómo se reporta el costo?',
        opciones: [
          'Marcar costo por unidad final como no calculable todavía y reportar costo acumulado o costo diario por animal.',
          'Dividir entre 1 para poner un número en la casilla.',
          'Usar los resultados de otro lote adulto para estimarlo.',
        ],
        correcta: 0,
        explicacion: 'Cuando no hay producción apta en el periodo, el costo unitario de producto es no calculable; se sigue como inversión acumulada o costo por animal/día.',
      },
    ],
    bioCorralHref: '/finanzas/egresos',
    bioCorralLabel: 'Revisar consumos y egresos en BioCorral',
    guideSlug: 'registrar-egreso',
  },
  {
    canonicalKey: 'RM09.L03',
    conceptoResumen:
      'Leer la economía de la unidad exige distinguir entre dinero en caja observado, margen parcial con alcance declarado y rentabilidad total neta, sin ocultar costos pendientes.',
    criteriosTecnicos: [
      '<strong>Caja observada vs. margen parcial:</strong> la caja suma entradas efectivamente cobradas menos pagos realizados en efectivo; el margen parcial compara ventas devengadas frente a los costos directos explícitos asignados al mismo lote o periodo.',
      '<strong>Nombrar siempre el alcance del margen:</strong> decir "margen sobre alimento e insumos directos" es riguroso; llamarlo "ganancia neta" omitiendo mano de obra familiar, mortandad o reemplazo lleva a errores graves.',
      '<strong>Lista explícita de rubros pendientes:</strong> todo margen parcial debe acompañarse de los costos aún no descontados antes de concluir rentabilidad.',
    ],
    adaptacionContexto: [
      { eje: 'Pequeño productor familiar', criterio: 'Comparar ingresos por ventas + valor de reposición aparte frente a compras de alimento y gastos directos visibles del mes.' },
      { eje: 'Unidad comercial o grupal (huevos de gallina/pato o carne de pollo, cuy y conejo)', criterio: 'Incluir costos de fletes, empaque/beneficio, mano de obra y reservas de reposición de animales e instalaciones.' },
    ],
    erroresYLimites:
      'Error frecuente: repartir o gastar toda la diferencia positiva de la caja semanal como "ganancia", olvidando apartar dinero para comprar los animales de reemplazo (pollitos, gazapos, crías de cuy o patos) o reponer bodega.',
    preparacion: 'Definir el mismo periodo de corte (ej. último mes o último ciclo) para armar ambas lecturas lado a lado (10 min).',
    practicaInicial: 'Construir en BioCorral o ficha dos lecturas separadas del mismo periodo: (1) caja observada (cobrado menos pagado en efectivo) y (2) margen parcial declarando qué rubros se incluyeron y qué costos quedaron pendientes por asignar (25–35 min).',
    repeticion: 'Repetir la lectura mensual antes de comprometer gastos personales o ampliaciones de capacidad.',
    rolParticipante: 'Clasifica sus movimientos del periodo y enumera qué costos aún faltan en su lectura.',
    rolFacilitador: 'Evita celebrar utilidades infladas cuando faltan costos clave (reemplazo, mano de obra o energía) y valida ausencia de doble conteo.',
    contingenciaPapel: 'Dibujar dos tarjetas separadas en cuaderno: "Caja en mano" y "Margen parcial (alcance declarado + pendientes)".',
    evidenciaAula: 'Entrega tu comparación del mismo periodo con las dos lecturas separadas (caja observada y margen parcial), aclarando rubros incluidos y lista de costos pendientes.',
    criteriosLogro: [
      'Presenta caja observada y margen parcial como lecturas separadas sobre el mismo periodo.',
      'Declara el alcance exacto de los costos restados sin doble conteo.',
      'Incluye lista explícita de rubros faltantes antes de hablar de rentabilidad final.',
    ],
    quiz: [
      {
        pregunta: 'Este mes vendiste $800.000 COP (te pagaron $600.000 y te deben $200.000) y gastaste $450.000 COP en alimento, sin haber descontado empaques, agua ni ahorro para reponer las gallinas. ¿Cuál lectura es correcta?',
        opciones: [
          'Caja observada de +$150.000 COP ($600.000 cobrados - $450.000 pagados) y margen parcial de $350.000 solo sobre alimento, con saldo pendiente por cobrar y costos faltantes listados.',
          'Ganancia neta total de $350.000 COP.',
          'Pérdida de $250.000 COP.',
        ],
        correcta: 0,
        explicacion: 'Separar efectivo cobrado, cartera por cobrar y el alcance parcial de costos evita gastar dinero no cobrado o no reservado.',
      },
      {
        pregunta: '¿Por qué debe incluirse siempre la lista de costos pendientes al calcular un margen parcial?',
        opciones: [
          'Solo para llenar requisitos bancarios.',
          'Para evitar tomar decisiones de ampliación o reparto creyendo que el margen parcial es utilidad neta disponible.',
          'Porque los costos indirectos nunca afectan la caja real.',
        ],
        correcta: 1,
        explicacion: 'Nombrar qué quedó por fuera protege al productor o grupo frente a decisiones apresuradas.',
      },
    ],
    bioCorralHref: '/finanzas',
    bioCorralLabel: 'Consultar resumen económico en BioCorral',
    guideSlug: 'balance-financiero',
  },

  // ─── Comercialización y servicio al comprador (RM10.L02, RM10.L03 - Piloto P6) ───
  {
    canonicalKey: 'RM10.L02',
    conceptoResumen:
      'La capacidad disponible para ofrecer en el mercado nunca equivale a la producción total: se calcula restando reserva familiar, producto no apto, compromisos previos y verificando costos y logística de entrega.',
    criteriosTecnicos: [
      '<strong>Capacidad comercial disponible real:</strong> Producción apta esperada − reserva acordada para el hogar − margen de seguridad por rotura/variación − pedidos ya comprometidos.',
      '<strong>Coherencia de oferta con costo unitario:</strong> ningún canal se compromete sin comparar el precio neto ofrecido (descontando empaque y transporte) frente al costo real obtenido en la unidad.',
      '<strong>Condiciones explícitas antes de ofertar:</strong> cantidad disponible, frecuencia realista, clasificación/calibre, lugar/costo de entrega y plazo de cobro.',
    ],
    adaptacionContexto: [
      { eje: 'Productor individual con excedentes (huevos o beneficio)', criterio: 'Ofertar únicamente excedentes confirmados después de apartar hogar y compromisos fijos (bandejas en aves de postura o animales/kg listos en pollos, cuyes, conejos o patos).' },
      { eje: 'Venta conjunta de grupo o asociación', criterio: 'Sumar únicamente los compromisos confirmados y medibles de los socios que cumplen el mismo estándar de calidad.' },
    ],
    erroresYLimites:
      'Error frecuente: prometer el 100 % de la postura teórica a un restaurante o tienda semanalmente, incumpliendo cuando el lote entra en muda, hay calor o aumenta consumo en casa.',
    preparacion: 'Consultar el balance de inventario disponible y el costo unitario del lote antes de redactar la propuesta comercial (10 min).',
    practicaInicial: 'Redactar una oferta de prueba real indicando producto, clasificación, cantidad segura semanal, fecha/ventana, condiciones de entrega, precio base coherente con costo y límite de capacidad (20–30 min).',
    repeticion: 'Actualizar la capacidad disponible antes de renovar pedidos con el comprador.',
    rolParticipante: 'Calcula su saldo comercial real descontando hogar/calidad y redacta las condiciones de su oferta.',
    rolFacilitador: 'Contrasta la oferta contra la capacidad real y advierte costos logísticos olvidados antes de comprometer entregas.',
    contingenciaPapel: 'Completar la ficha impresa de oferta comercial de prueba con capacidad calculada y piso mínimo de precio.',
    evidenciaAula: 'Comparte tu ficha de oferta de prueba detallando: producción total de base, descuentos por hogar/calidad, cantidad segura ofertada, precio frente a costo unitario y condiciones logísticas.',
    criteriosLogro: [
      'Descuenta autoconsumo, descartes de calidad y compromisos previos al definir oferta.',
      'El precio ofertado cubre el costo unitario directo más costos de entrega declarados.',
      'Define cantidad, fecha/frecuencia y logística realistas antes de prometer venta.',
    ],
    quiz: [
      {
        pregunta: 'Tu lote pone 140 huevos aptos por semana, tu hogar aparta 30 y ya entregas 60 fijos a un vecino. Un comprador nuevo pide 80 huevos semanales fijos. ¿Qué corresponde hacer?',
        opciones: [
          'Aceptar el pedido de 80 y ver cada semana cómo se completa.',
          'Calcular la capacidad libre real (140 - 30 - 60 = 50 huevos) y ofertar hasta 50 o negociar frecuencia menor sin incumplir.',
          'Dejar de apartar para casa temporalmente aunque había acuerdo familiar.',
        ],
        correcta: 1,
        explicacion: 'Comprometer por encima de la capacidad disponible destruye la confianza del comprador y desordena las metas de la unidad.',
      },
      {
        pregunta: 'El costo directo en granja de cada bandeja es $12.000 COP y enviarla al pueblo cuesta $2.000 COP adicionales. Un comprador ofrece $13.000 COP puesta en su tienda. ¿Qué revela el cálculo?',
        opciones: [
          'Deja ganancia de $1.000 COP por bandeja.',
          'El flete no cuenta dentro de la decisión comercial.',
          'Cuesta $14.000 COP puesta en tienda, por lo que aceptarla a $13.000 COP pierde $1.000 COP por bandeja.',
        ],
        correcta: 2,
        explicacion: 'La oferta siempre compara precio neto en el punto de entrega pactado contra costo directo + logística.',
      },
    ],
    bioCorralHref: '/finanzas/ventas',
    bioCorralLabel: 'Revisar ventas y disponibilidad en BioCorral',
    guideSlug: 'registrar-venta',
  },
  {
    canonicalKey: 'RM10.L03',
    conceptoResumen:
      'En una operación comercial ordenada se confirman de antemano precio, plazo, cantidad y responsable, y se registran por separado cuatro hitos distintos: interés, pedido confirmado, entrega y pago.',
    criteriosTecnicos: [
      '<strong>Cuatro estados que nunca se mezclan:</strong> (1) <em>Interés o cotización</em> (alguien preguntó); (2) <em>Pedido confirmado</em> (cantidad, fecha y precio pactados); (3) <em>Entrega realizada</em> (sale del inventario físico con firma o acuse); (4) <em>Pago cobrado</em> (entra a caja o queda en cuenta por cobrar con vencimiento).',
      '<strong>Prueba comercial autorizada y pequeña:</strong> ensayar primero con un lote pequeño verificable antes de firmar contratos largos o entregar grandes volúmenes fiados.',
      '<strong>Control estricto de cartera fiada:</strong> toda entrega no cobrada al momento debe quedar en cuentas por cobrar con fecha pactada y responsable de recaudo.',
    ],
    adaptacionContexto: [
      { eje: 'Venta directa de contado o fiado corto (huevos, pollos, cuyes, conejos o patos)', criterio: 'Registrar salida por unidad o kg y cobro por separado cuando haya crédito a días, verificando el vencimiento en Cuentas.' },
      { eje: 'Simulación o ensayo antes de primera entrega grupal', criterio: 'Ensayar la secuencia completa con el técnico rotulándola como simulación antes de salir a entregar producto real.' },
    ],
    erroresYLimites:
      'Error frecuente: anotar un pedido de WhatsApp como venta cobrada antes de entregar o antes de recibir el dinero, o entregar mercancía fiada sin dejar fecha ni responsable.',
    preparacion: 'Definir las condiciones exactas de la transacción o simulación (precio, cantidad, lugar, responsable de entrega y forma/fecha de pago) (10 min).',
    practicaInicial: 'Ejecutar una transacción real autorizada por el participante (o simulación rotulada con el equipo), verificando cada hito por separado: confirmación de condiciones → salida/entrega → registro de pago o cuenta pendiente (20–30 min).',
    repeticion: 'Confirmar que en cada entrega siguiente queda explícito qué se entregó y qué sigue pendiente de cobro.',
    rolParticipante: 'Confirma condiciones claras con el comprador o en simulación y captura entrega y pago sin mezclar estados.',
    rolFacilitador: 'Acompaña la primera prueba comercial verificando capacidad y claridad de acuerdos antes de despachar.',
    contingenciaPapel: 'Emitir recibo simple duplicado o nota en talonario con: fecha, cantidad, lote, valor total, pagado hoy y saldo pendiente.',
    evidenciaAula: 'Registra tu prueba comercial (indicando si fue real o simulada) detallando qué se confirmó de antemano, qué hitos ocurrieron y qué sigue pendiente de entrega o cobro.',
    criteriosLogro: [
      'Distingue interés verbal, pedido confirmado, entrega realizada y pago cobrado.',
      'Registra precio, plazo, cantidad y responsable explícitos.',
      'Indica con claridad qué ya ocurrió y qué sigue pendiente (saldo o entrega).',
    ],
    quiz: [
      {
        pregunta: 'Un cliente escribe: "Posiblemente te compre 4 bandejas el viernes". ¿En qué estado está la operación?',
        opciones: [
          'Es una venta confirmada y debe descontarse ya del saldo disponible.',
          'Debe registrarse en caja como ingreso futuro.',
          'Es interés preliminar: requiere confirmar cantidad, precio, entrega y plazo antes de apartar firme.',
        ],
        correcta: 2,
        explicacion: 'No se confunde interés con pedido firme ni pedido con dinero en caja.',
      },
      {
        pregunta: 'Entregaste hoy $90.000 COP en producto: te pagaron $50.000 COP en efectivo y el resto quedó para dentro de 8 días. ¿Cómo debe registrarse?',
        opciones: [
          'Registrar salida de inventario y venta de $90.000 COP, entrada a caja por $50.000 COP y cuenta por cobrar por $40.000 COP a 8 días.',
          'Registrar $90.000 COP en caja hoy para no olvidarlo.',
          'Registrar solo $50.000 COP de venta y anotar el resto en una servilleta.',
        ],
        correcta: 0,
        explicacion: 'Separar entrega/venta de efectivo cobrado y saldo pendiente mantiene real tanto la caja como las cuentas por cobrar.',
      },
    ],
    bioCorralHref: '/finanzas/cuentas',
    bioCorralLabel: 'Gestionar entregas y cobros en BioCorral',
    guideSlug: 'cuentas-cobrar-pagar',
  },

  // ─── Organización y operación colectiva (RM12 completo - Piloto P6) ───
  {
    canonicalKey: 'RM12.L01',
    conceptoResumen:
      'Trabajar en grupo solo vale la pena cuando el problema elegido genera mayor beneficio neto que actuar por separado, descontando el tiempo y los costos reales de coordinarse.',
    criteriosTecnicos: [
      '<strong>Costos de coordinación reales:</strong> reunirse, consolidar pedidos, esperar a quien se atrasa, verificar calidades y repartir cuentas consumen tiempo y transporte; una operación conjunta debe compensarlos claramente.',
      '<strong>Empezar por una operación pequeña y acotada:</strong> antes de constituir estructuras complejas o prometer entregas masivas, elegir un único ejercicio práctico (ej. compra común de un insumo o entrega conjunta de una semana).',
      '<strong>Beneficio visible para cada participante:</strong> cada integrante debe entender por qué le conviene sumarse y qué arriesga o aporta.',
    ],
    adaptacionContexto: [
      { eje: 'Grupo informal o vecinos de vereda', criterio: 'Comparar opciones concretas (ej. compra compartida de bultos para aves o peletizado para cuyes y conejos, vs. entrega conjunta de pollos, patos o huevos) y elegir solo una prueba.' },
      { eje: 'Asociación constituida con socios activos', criterio: 'Focalizar la prueba en un subgrupo de socios que tengan disponibilidad real e interés común verificable en el mes.' },
    ],
    erroresYLimites:
      'Error frecuente: arrancar por estatutos interminables o prometer contratos comerciales grandes antes de probar si el grupo logra coordinar una operación pequeña sin conflictos.',
    preparacion: 'Listar dos o tres problemas comunes que afectan a los participantes del grupo (flete caro, empaques, comprador que exige mayor volumen o compra de insumos) (10 min).',
    practicaInicial: 'En taller grupal, comparar dos alternativas de operación conjunta estimando esfuerzo de coordinación, riesgo y beneficio esperado por persona; elegir una sola operación piloto y redactar el acuerdo inicial (30–40 min).',
    repeticion: 'Validar que quienes firmaron el acuerdo inicial mantienen su disponibilidad antes de fijar las reglas operativas.',
    rolParticipante: 'Evalúa si la operación elegida le aporta beneficio real y confirma qué puede aportar sin sobrecomprometerse.',
    rolFacilitador: 'Modera la comparación objetiva de costos de coordinación vs. beneficio sin empujar al grupo a metas desproporcionadas.',
    contingenciaPapel: 'Esta lección está pensada para ejecutarse en taller con papelógrafo y acta física; no requiere ningún módulo asociativo en software.',
    evidenciaAula: 'Sube el acuerdo inicial del grupo indicando: problema común elegido, lista de participantes confirmados, alternativas comparadas y razón concreta para escoger esa operación piloto.',
    criteriosLogro: [
      'Compara al menos dos opciones evaluando beneficio frente a costos de coordinación.',
      'Define objetivo acotado y medible para la primera operación conjunta.',
      'Confirma quiénes participan realmente y por qué les conviene.',
    ],
    quiz: [
      {
        pregunta: 'Un grupo de 6 productores ahorra $1.000 COP por bulto comprando juntos, pero cada socio gasta $6.000 COP en pasajes para ir a reclamar 1 bulto y pierde medio día esperando al coordinador. ¿Qué muestra el análisis?',
        opciones: [
          'Que los costos de coordinación y transporte individual superan el ahorro del bulto; conviene rediseñar el punto de entrega o elegir otro problema.',
          'Que la compra común es siempre mejor sin importar el costo logístico.',
          'Que deben aumentar obligatoriamente a 50 socios sin cambiar la logística.',
        ],
        correcta: 0,
        explicacion: 'Calcular honestamente el costo de coordinarse evita impulsar acciones grupales que terminan costando más que trabajar individualmente.',
      },
      {
        pregunta: 'Para validar la capacidad operativa de una organización nueva, ¿qué conviene hacer primero?',
        opciones: [
          'Firmar un contrato anual de suministro diario con toda la comunidad.',
          'Ejecutar una operación conjunta pequeña y verificable con pocos pasos antes de escalar.',
          'Esperar a tener software asociativo dedicado antes de reunirse.',
        ],
        correcta: 1,
        explicacion: 'Una operación pequeña y concreta pone a prueba roles y reglas con riesgo controlado y puede llevarse incluso en papel.',
      },
    ],
    bioCorralHref: '/configuracion/usuarios',
    bioCorralLabel: 'Ver equipo y permisos en BioCorral',
    guideSlug: 'usuarios-y-roles',
  },
  {
    canonicalKey: 'RM12.L02',
    conceptoResumen:
      'Las buenas intenciones fracasan en los grupos cuando no queda escrito quién decide, quién registra, quién reemplaza si alguien falta, qué datos se comparten y cómo se resuelve una diferencia.',
    criteriosTecnicos: [
      '<strong>Cinco cláusulas mínimas del acta operativa:</strong> (1) titular de cada rol y su reemplazo; (2) regla clara de decisión (consenso o mayoría simple y quórum); (3) qué dato mínimo se registra y quién lo custodia; (4) límite de privacidad (no exponer datos personales de predios no relacionados); (5) protocolo ante incumplimiento o excepción.',
      '<strong>Probar la excepción antes de salir a operar:</strong> recorrer en mesa un caso hipotético ("¿qué pasa si un socio entrega menos cantidad o llega tarde el pago?") descubre ambigüedades a tiempo.',
      '<strong>Liderazgo distribuido y transparente:</strong> evitar que una sola persona decida, maneje el dinero y lleve el registro sin contraparte revisora.',
    ],
    adaptacionContexto: [
      { eje: 'Compra conjunta de insumos', criterio: 'Definir fecha límite de aporte en dinero, lugar exacto de descarga (concentrado, viruta o peletizado para pollos, patos, cuyes o conejos), criterio ante faltante y recibo.' },
      { eje: 'Entrega o venta conjunta', criterio: 'Aclarar estándar mínimo de calidad aceptado (bandejas o canales en peso pactado), cómo se rechaza producto dañado y regla exacta de reparto del pago.' },
    ],
    erroresYLimites:
      'Error frecuente: asumir que "entre vecinos todos nos entendemos" y no dejar por escrito quién reemplaza a un ausente ni qué ocurre si un producto llega rechazado por el comprador.',
    preparacion: 'Definir los pasos concretos de la operación elegida (ej. recolección de aportes → pedido → recepción → reparto) (10 min).',
    practicaInicial: 'En taller, asignar responsables y reemplazos por paso, acordar qué datos verá el grupo y recorrer paso a paso al menos un escenario de incumplimiento o falla hasta redactar el acta simple de reglas (35–45 min).',
    repeticion: 'Leer el acta en voz alta antes de iniciar la operación real y confirmar que todas las personas presentes la comprenden.',
    rolParticipante: 'Asume o valida roles concretos, propone reglas justas ante excepciones y firma/acepta el acta.',
    rolFacilitador: 'Cuida que las reglas no centralicen todo el poder ni el trabajo en una sola persona y evita que el técnico asuma rol de tesorero.',
    contingenciaPapel: 'Acta escrita en hoja o cuaderno de actas del grupo firmada por participantes; fotografiar o transcribir si se usa en Formación.',
    evidenciaAula: 'Adjunta o transcribe el acta simple de reglas con: roles y reemplazos, regla de decisión, dato mínimo compartido y protocolo acordado ante una excepción real.',
    criteriosLogro: [
      'Define explícitamente quién decide, quién ejecuta, quién registra y quién reemplaza.',
      'Incluye regla clara para resolver al menos un caso de incumplimiento o excepción.',
      'Limita la información compartida a lo estrictamente necesario para la operación conjunta.',
    ],
    quiz: [
      {
        pregunta: 'El grupo acuerda vender huevos juntos, pero el día de la entrega la socia encargada de consolidar está enferma y el comprador rechaza 1 bandeja rota sin estar previsto en el acta. ¿Qué falló en la preparación?',
        opciones: [
          'No debieron intentar nunca una venta conjunta.',
          'Faltó definir reemplazos de roles y regla previa para manejar excepciones o rechazos de calidad.',
          'El facilitador técnico debió salir a comprar bandejas nuevas de su bolsillo.',
        ],
        correcta: 1,
        explicacion: 'Prever reemplazos y excepciones en el acta evita improvisaciones y conflictos personales durante la ejecución.',
      },
      {
        pregunta: 'En una compra colectiva, un coordinador pide publicar los ingresos y deudas privadas de cada familia del grupo para "dar ejemplo". ¿Qué corresponde aplicar?',
        opciones: [
          'Publicar todos los estados financieros personales de cada familia.',
          'Ocultar también cuánto pagó el grupo por el pedido conjunto.',
          'Compartir solo lo mínimo necesario de la operación común (cantidad aportada/pedida y pago grupal) protegiendo los datos individuales privados.',
        ],
        correcta: 2,
        explicacion: 'La transparencia colectiva aplica sobre la operación conjunta, nunca exponiendo información privada ajena a ella.',
      },
    ],
  },
  {
    canonicalKey: 'RM12.L03',
    conceptoResumen:
      'Ejecutar una operación conjunta requiere separar compromisos prometidos de movimientos realmente ejecutados, registrando en el momento cada entrega, aporte, recepción y novedad para que cualquiera pueda reconstruirla.',
    criteriosTecnicos: [
      '<strong>Compromiso vs. hecho ejecutado:</strong> anotar primero lo que cada socio se comprometió a entregar/pagar y marcar aparte lo que efectivamente entregó o recibió con fecha y visto bueno.',
      '<strong>Trazabilidad compartida mínima:</strong> cantidad aportada/entregada por participante, calidad/observaciones, dinero recibido/pagado y responsable presente en la verificación.',
      '<strong>Manejo honesto de novedades:</strong> mermas de transporte, cambios de precio a última hora o entregas parciales se anotan al instante como novedad con su causa.',
    ],
    adaptacionContexto: [
      { eje: 'Operación real en campo (compra o acopio multi-finca)', criterio: 'Ejecutar el pedido de concentrado/forraje o la entrega de huevos, pollos, patos, cuyes o conejos aplicando el acta paso a paso en planilla compartida.' },
      { eje: 'Registro compartido en papel o digital', criterio: 'Dejar copia visible o fotografía de la planilla de la jornada para todos los participantes antes de cerrar el encuentro.' },
    ],
    erroresYLimites:
      'Error frecuente: entregar dinero o cajas de paso "después anotamos en la casa", lo que genera desconfianza o diferencias inexplicables al cerrar cuentas.',
    preparacion: 'Llevar al punto de encuentro la planilla/ficha de operación conjunta, el acta de reglas y balanza o conteo acordado (10 min).',
    practicaInicial: 'Ejecutar la operación real acordada (compra común, entrega o uso compartido), registrando en vivo cada aporte/entrega, responsable y novedad, de modo que dos integrantes distintos puedan leer el registro y explicar qué ocurrió (30–45 min).',
    repeticion: 'Verificar que ninguna diferencia ocurrida durante el día quedó sin anotar antes de dispersarse.',
    rolParticipante: 'Ejecuta el paso de su rol, firma/verifica sus propias entregas o aportes y revisa los registros del compañero.',
    rolFacilitador: 'Observa el ciclo real, apoya ante trabas sin tomar decisiones por el grupo y constata que dos participantes logran reconstruir la operación.',
    contingenciaPapel: 'Llevar talonario o planilla física en doble revisión (quien entrega y quien recibe verifican el mismo apunte).',
    evidenciaAula: 'Sube la ficha de operación realizada (foto o resumen) mostrando compromisos vs. ejecución real, novedades registradas y confirmación de que al menos dos participantes reconstruyen lo ocurrido.',
    criteriosLogro: [
      'Separa claramente los compromisos previos de lo ejecutado realmente.',
      'Documenta cantidades, responsables y novedades en el momento de la operación.',
      'Dos integrantes del grupo pueden reconstruir el movimiento y explicar cualquier diferencia.',
    ],
    quiz: [
      {
        pregunta: 'Cinco socios se comprometieron a aportar 2 cubetas cada uno (10 en total), pero el día de entrega Juan solo llevó 1 cubeta porque llovió fuerte en su vereda. ¿Cómo debe quedar la ficha?',
        opciones: [
          'Cambiar en el compromiso inicial de Juan a 1 cubeta para que no aparezca diferencia.',
          'Anotar 10 cubetas igual y repartir el faltante al azar.',
          'Mantener compromiso de 2, registrar entrega real de 1 cubeta (total entregado: 9) y anotar la novedad acordada según el acta.',
        ],
        correcta: 2,
        explicacion: 'Separar compromiso de ejecución mantiene intacta la trazabilidad y explica por qué salió o ingresó un total distinto.',
      },
      {
        pregunta: '¿Qué prueba que la ficha de operación conjunta quedó bien llevada?',
        opciones: [
          'Que dos participantes distintos pueden leer la ficha y reconstruir aportes, entregas y novedades sin depender de explicaciones verbales ocultas.',
          'Que solo el tesorero entiende los apuntes.',
          'Que no hubo ninguna novedad escrita.',
        ],
        correcta: 0,
        explicacion: 'La trazabilidad compartida por al menos dos personas evita cuellos de botella y sospechas en el grupo.',
      },
    ],
    bioCorralHref: '/configuracion/usuarios',
    bioCorralLabel: 'Ver equipo y permisos en BioCorral',
    guideSlug: 'usuarios-y-roles',
  },
  {
    canonicalKey: 'RM12.L04',
    conceptoResumen:
      'Cerrar cuentas de una operación conjunta implica transparentar ingresos, gastos y saldos, comparar esfuerzo vs. resultado por integrante, documentar disensos con respeto y decidir qué ajustar para el próximo ciclo.',
    criteriosTecnicos: [
      '<strong>Cierre numérico transparente:</strong> ingresos totales cobrados − costos compartidos (empaque, flete, merma acordada) = saldo neto distribuido o reservado, cotejado contra comprobantes reales.',
      '<strong>Distribución del esfuerzo y del resultado:</strong> revisar no solo el dinero, sino si la carga de trabajo (gestión, espera, transporte) fue equilibrada o necesita rotación.',
      '<strong>Documentar disensos y pendientes:</strong> si alguien no quedó conforme con una regla o saldo, anotar el desacuerdo explícito y un responsable para resolver o ajustar el siguiente ciclo.',
    ],
    adaptacionContexto: [
      { eje: 'Cierre de primera prueba pequeña (acopio, beneficio o compra común)', criterio: 'Hacer reunión breve de 20–30 minutos apenas se liquide la operación de huevos, pollos, patos, cuyes o conejos mientras los detalles están frescos.' },
      { eje: 'Ciclos recurrentes', criterio: 'Dejar el cierre archivado y usar un ajuste concreto para actualizar el acta antes del segundo ciclo.' },
    ],
    erroresYLimites:
      'Error frecuente: postergar la rendición de cuentas por semanas, repartir dinero "al ojo" sin restar mermas ni gastos de coordinación, o silenciar desacuerdos por cortesía dejando que crezca el malestar.',
    preparacion: 'Consolidar la ficha de operación ejecutada y todos los recibos o comprobantes de gasto/venta antes de reunir al grupo (15 min).',
    practicaInicial: 'En taller breve, presentar las cuentas completas frente al grupo, revisar cómo se sintió la carga de trabajo, anotar pendientes o disensos y acordar un ajuste específico con responsable para la siguiente operación (30–40 min).',
    repeticion: 'Incorporar ese ajuste en el acta antes de lanzar el próximo ciclo colectivo.',
    rolParticipante: 'Revisa y valida el cierre numérico, expresa observaciones o desacuerdos constructivos y vota el ajuste siguiente.',
    rolFacilitador: 'Asegura que el grupo tome decisiones propias, da voz a integrantes silenciosos y registra disensos sin imponer su opinión.',
    contingenciaPapel: 'Registrar el balance de cierre, pendientes y decisión de continuidad en la misma libreta de actas.',
    evidenciaAula: 'Presenta el acta breve de cierre grupal con: balance neto y reparto, carga de esfuerzo observada, disensos o pendientes visibles y decisión de ajuste o continuidad con responsable.',
    criteriosLogro: [
      'El cierre numérico cuadra contra aportes, ventas, costos y saldos pendientes.',
      'El grupo revisa equidad de esfuerzo y documenta disensos explícitamente si existieron.',
      'Queda visible la decisión de continuidad y al menos un ajuste concreto con responsable.',
    ],
    quiz: [
      {
        pregunta: 'Al cerrar cuentas de la primera entrega conjunta, dos socias sienten que cargaron todo el trabajo de empaque y transporte sin reconocimiento en el reparto. ¿Qué procede en el cierre?',
        opciones: [
          'Documentar esa observación en el acta y acordar rotación de turnos o reconocimiento de ese costo operativo en la regla del próximo ciclo.',
          'Ignorarlo porque "lo importante es que ya se vendió".',
          'Pedir al técnico que asuma el empaque en adelante.',
        ],
        correcta: 0,
        explicacion: 'Revisar tanto resultado como esfuerzo y ajustar las reglas evita el desgaste y abandono de quienes más trabajan.',
      },
      {
        pregunta: '¿Por qué se documentan los disensos en el cierre en vez de anotar "todo aprobado por unanimidad" si hubo reservas?',
        opciones: [
          'Solo para extender el acta.',
          'Porque registrar disensos y pendientes protege acuerdos futuros y permite corregir fallas reales en lugar de acumular conflictos ocultos.',
          'Porque impide hacer un segundo ciclo.',
        ],
        correcta: 1,
        explicacion: 'Documentar disensos de forma respetuosa y concreta convierte las diferencias en ajustes verificables.',
      },
    ],
  },

  // ─── Ampliación completa de las 4 lecciones núcleo ya iniciadas ───
  {
    canonicalKey: 'RM03.L01',
    conceptoResumen:
      'Leer el espacio significa observar cómo se distribuyen, hidratan, comen y respiran realmente los animales dentro del galpón o corral antes de invertir en reformas, evitando confundir signos observables con diagnósticos definitivos.',
    criteriosTecnicos: [
      '<strong>Cuatro zonas clave del recorrido:</strong> (1) accesos y corrientes de aire/sol/humedad; (2) puntos de agua y alimentación; (3) zonas de descanso, perchas o nidales; (4) puntos donde los animales se amontonan o evitan estar.',
      '<strong>Observación vs. diagnóstico:</strong> anotar "las aves se amontonan lejos de la malla norte y la cama tiene charco junto al bebedero 2" es un hallazgo verificable; afirmar sin comprobar "tienen peste" es adivinar.',
      '<strong>Diferenciar por especie y etapa:</strong> densidad, altura de bebederos, temperatura de cama y ventilación cambian drásticamente entre gallinas ponedoras, pollos de engorde, patos, conejos o cuyes.',
    ],
    adaptacionContexto: [
      { eje: 'Aves en piso o semi-pastoreo (gallinas, pollos y patos)', criterio: 'Verificar bebederos al nivel del dorso, cama seca sin costra ni olor a amoníaco; en patos separar zona húmeda con drenaje para no encharcar descanso.' },
      { eje: 'Cuyes o conejos en jaula/poza', criterio: 'Observar ventilación sin corrientes directas de viento frío, protección de pisos/camas contra humedad y acceso constante a agua limpia.' },
    ],
    erroresYLimites:
      'Error frecuente: copiar la solución de una granja vecina (ej. cerrar todas las cortinas) cuando en tu predio el problema es exceso de amoníaco o humedad acumulada. Si una adecuación toca instalaciones eléctricas, estructurales o manejo sanitario crítico, debe validarse primero con técnico competente.',
    preparacion: 'Entrar con calma al alojamiento (sin agitar a los animales) con papel y lápiz o cámara para mirar durante 5 minutos antes de tocar equipos (5–10 min).',
    practicaInicial: 'Dibujar un croquis sencillo del galpón/corral marcando puertas, bebederos, comederos, nidales/camas y señalar exactamente dónde se concentran o evitan estar los animales y qué condición física se observa en ese punto (20–30 min).',
    repeticion: 'Confirmar en otro horario del día (ej. madrugada fría o mediodía caluroso) si los puntos observados se mantienen o cambian.',
    rolParticipante: 'Observa el comportamiento espacial del lote, dibuja el croquis y nombra las condiciones observadas.',
    rolFacilitador: 'Acompaña el recorrido señalando riesgos que requieren apoyo especializado y evitando confundir observación física con diagnóstico clínico.',
    contingenciaPapel: 'Dibujar el croquis a mano en una hoja con flechas de viento/sol y marca en los puntos críticos; revisar también ubicaciones en BioCorral.',
    evidenciaAula: 'Sube foto o descripción de tu croquis indicando zonas del alojamiento, dónde se concentran los animales y al menos dos hallazgos observables sin mezclar diagnósticos no confirmados.',
    criteriosLogro: [
      'Croquis legible con accesos, agua, comedero y puntos de concentración/evitación.',
      'Describe hallazgos observables (humedad, olor, corriente, aglomeración) con ubicación.',
      'No confunde observación espacial con diagnóstico clínico ni aplica medidas de alto riesgo sin técnico.',
    ],
    quiz: [
      {
        pregunta: 'Al entrar al galpón por la mañana notas amontonamiento en una esquina, cama mojada bajo un bebedero y olor picante a amoníaco. ¿Cuál registro corresponde?',
        opciones: [
          'Anotar "enfermedad respiratoria confirmada" y aplicar antibiótico por cuenta propia.',
          'Anotar exactamente esas tres observaciones físicas y su ubicación en el croquis para ajustar altura/fuga del bebedero y ventilación con revisión técnica si hace falta.',
          'Mover las aves a la fuerza al centro sin revisar por qué evitaban la otra esquina.',
        ],
        correcta: 1,
        explicacion: 'Nombrar hechos observables y su ubicación orienta ajustes físicos seguros o escalamiento técnico sin medicar a ciegas.',
      },
      {
        pregunta: '¿Por qué es un error aplicar la misma regla de altura de bebederos y densidad a pollos de engorde, patos, conejos y cuyes?',
        opciones: [
          'Solo para vender equipos distintos.',
          'En realidad todos usan exactamente el mismo estándar.',
          'Porque cada especie y etapa tiene requerimientos distintos de acceso, humedad de cama, termorregulación y espacio.',
        ],
        correcta: 2,
        explicacion: 'Las condiciones de bienestar siempre se ajustan a la especie, edad y etapa productiva.',
      },
    ],
    bioCorralHref: '/ubicaciones',
    bioCorralLabel: 'Revisar lugares y alojamientos en BioCorral',
    guideSlug: 'lugares-manejo',
  },
  {
    canonicalKey: 'RM04.L02',
    conceptoResumen:
      'Hacer un conteo y cuadrar bodega consiste en comparar la existencia física real frente al saldo registrado en una sola unidad estándar, documentando entradas, salidas y mermas sin inventar movimientos.',
    criteriosTecnicos: [
      '<strong>Inventario físico vs. teórico:</strong> existencia teórica = saldo anterior + entradas confirmadas − salidas medidas (consumos/entregas); existencia física = conteo real de bultos o pesaje en bodega.',
      '<strong>Una sola unidad comparable:</strong> convertir todo a kilogramos o bultos exactos del mismo peso (ej. 40 kg) antes de restar o comparar.',
      '<strong>Diferencias investigadas, nunca ocultadas:</strong> humedad, roedores, bultos rotos o salidas no anotadas explican descuadres; si no coinciden, se abre corrección o revisión en lugar de maquillar el saldo.',
    ],
    adaptacionContexto: [
      { eje: 'Bodega de concentrado para gallinas, pollos y patos', criterio: 'Rotar siempre primero lo más antiguo (PEPS), apilar sobre estibas separadas de pared y regular tolvas al dorso para evitar desperdicio en cama.' },
      { eje: 'Forrajes y balanceado para cuyes o conejos', criterio: 'Orear el forraje verde antes de servir, proteger pacas/grano de humedad y pesar las entregas diarias en la misma unidad antes de comparar saldos.' },
    ],
    erroresYLimites:
      'Error frecuente: confundir bultos de 40 kg con presentaciones de 50 kg, asumir que se consumió lo teórico sin contar la bodega, o cambiar de dieta abruptamente sin consultar al profesional cuando falta un insumo.',
    preparacion: 'Ordenar visualmente la bodega separando bultos cerrados por lote o fecha y dejar visible la báscula o registro de salidas (10 min).',
    practicaInicial: 'Contar físicamente un insumo principal en una sola unidad (kg o bultos exactos), cotejar contra el saldo registrado en BioCorral o cuaderno, identificar cualquier diferencia y abrir corrección o nota explicativa verificable (20–30 min).',
    repeticion: 'Repetir el conteo físico semanal para anticipar días reales de cobertura antes de quedar sin alimento.',
    rolParticipante: 'Realiza el conteo físico en bodega, compara en una sola unidad y registra la diferencia documentada.',
    rolFacilitador: 'Contrasta unidad, etapa del lote y conteo físico; deriva dudas de formulación nutricional al especialista.',
    contingenciaPapel: 'Llenar tarjeta de bodega (Fecha, Entrada, Salida, Saldo físico contado y Diferencia observada) junto a los bultos.',
    evidenciaAula: 'Reporta el cuadre de un insumo indicando: unidad usada, existencia física contada, saldo previo del registro, diferencia encontrada y acción o explicación documentada.',
    criteriosLogro: [
      'Mantiene una sola unidad coherente en todo el cotejo (sin mezclar bultos de distinto peso ni kg sin convertir).',
      'Registra saldo físico real frente al saldo teórico.',
      'Documenta diferencias sin inventar consumos ni disfrazar mermas.',
    ],
    quiz: [
      {
        pregunta: 'Según el registro de bodega deberían quedar 6 bultos de 40 kg (240 kg), pero al contar físicamente encuentras 5 bultos cerrados y 10 kg en un bulto abierto (210 kg). ¿Qué procede?',
        opciones: [
          'Anotar una salida falsa de 30 kg el día de hoy como si los animales se lo hubieran comido esta mañana.',
          'Dejar 240 kg en el sistema porque la diferencia es pequeña.',
          'Registrar el faltante real de 30 kg, abrir ajuste/revisión investigando si se sirvió de más o faltó anotar salidas, y cuidar el despacho.',
        ],
        correcta: 2,
        explicacion: 'Documentar el descuadre en lugar de inventar consumos revela desperdicio en comederos, fallas de captura o problemas en bodega.',
      },
      {
        pregunta: 'Si ves gorgojo o humedad dañando 1 bulto antiguo en el fondo de la bodega, ¿qué hábito preventivo falla normalmente?',
        opciones: [
          'Falta rotación PEPS (salir primero lo que entró primero) y uso de estibas limpias separadas de pared y piso.',
          'Las estibas deben pegarse contra las paredes húmedas para ahorrar espacio.',
          'No hace falta revisar fechas de llegada.',
        ],
        correcta: 0,
        explicacion: 'Almacenar sobre tarimas ventiladas y aplicar salida PEPS reduce drásticamente pérdidas de calidad y mermas.',
      },
    ],
    bioCorralHref: '/inventarios/alimentacion',
    bioCorralLabel: 'Cuadrar inventario de alimento en BioCorral',
    guideSlug: 'alimentar-aves',
  },
  {
    canonicalKey: 'RM05.L01',
    conceptoResumen:
      'La bioseguridad temprana empieza por observar y reportar con datos precisos cuándo algo cambia en el lote, diferenciando observación y sospecha de un diagnóstico clínico — y sabiendo cuándo detener prácticas por cuenta propia y llamar al veterinario.',
    criteriosTecnicos: [
      '<strong>Observación vs. sospecha vs. diagnóstico:</strong> observar significa describir hechos ("3 pollos o gallinas decaídas, o 2 cuyes/conejos con diarrea y pelo erizado en poza B desde ayer"); sospechar orienta alerta; diagnosticar y medicar exige criterio veterinario competente.',
      '<strong>Cuándo detener y escalar de inmediato:</strong> mortalidad súbita fuera de rango, signos neurológicos/respiratorios en aves o patos, timpanismo agudo en cuyes o conejos, caída brusca de consumo o sospecha de enfermedad de notificación obligatoria (ICA): NO esperar al siguiente taller.',
      '<strong>Tiempos de retiro obligatorios:</strong> cuando existe tratamiento médico indicado, respetar estrictamente los días de retiro bloqueando ventas o autoconsumo de huevos y carne del lote tratado (pollos, gallinas, patos, conejos o cuyes).',
    ],
    adaptacionContexto: [
      { eje: 'Pequeña granja familiar', criterio: 'Aislar de inmediato el animal afectado en jaula de observación lejos de los demás y anotar los datos mínimos antes de consultar.' },
      { eje: 'Unidad comercial o grupal', criterio: 'Activar protocolo de control de ingreso, pediluvios/desinfección y notificación al médico veterinario o autoridad sanitaria según caso.' },
    ],
    erroresYLimites:
      'Error frecuente: automedicar antibióticos sin receta ("para prevenir") o esperar varios días a que "pase solo" mientras se visitan otros corrales llevando contaminación en botas o bandejas. Límite obligatorio: esta lección NO sustituye criterio médico veterinario.',
    preparacion: 'Identificar y dejar anotado en lugar visible el número del médico veterinario o técnico sanitario competente de la zona (5–10 min).',
    practicaInicial: 'Con base en un caso ilustrativo real o simulado (rotulado), elaborar un reporte completo con fecha, lote, señal observable exacta, información aún faltante, medidas preventivas inmediatas de separación y a quién se escala (20–25 min).',
    repeticion: 'Ante cualquier novedad real en campo, registrar observación y consultar la ruta de escalamiento antes de mover animales o productos.',
    rolParticipante: 'Redacta el reporte descriptivo sin inventar causas clínicas y demuestra que conoce a quién escalar.',
    rolFacilitador: 'Valida distinción entre hecho observable y diagnóstico y recuerda el límite de derivación oportuna al veterinario.',
    contingenciaPapel: 'Mantener tarjeta plastificada con lista de datos de aviso sanitario y teléfono de emergencia junto a la entrada de los alojamientos.',
    evidenciaAula: 'Comparte un reporte ilustrativo (aclarando si es caso simulado) que incluya: fecha, lote, señales observables exactas, datos faltantes, bloqueo de venta/retiro si aplica y contacto de escalamiento.',
    criteriosLogro: [
      'Describe señales verificables sin atribuir diagnósticos clínicos no confirmados.',
      'Identifica qué datos faltan y qué contacto recibe el escalamiento.',
      'Sabe cuándo detener práctica autónoma y derivar sin demora ante riesgo sanitario.',
    ],
    quiz: [
      {
        pregunta: 'Un lunes mueren 5 aves en un mismo lote con signos respiratorios agudos y diarrea. La próxima reunión del grupo es dentro de 12 días. ¿Qué debe hacerse?',
        opciones: [
          'Aislar, restringir tránsito entre lotes/predios, registrar la observación exacta y derivar de inmediato al veterinario o canal sanitario acordado sin esperar al próximo encuentro.',
          'Aplicar cualquier antibiótico restante de otro ciclo y esperar 12 días.',
          'Vender rápidamente los animales que aún se ven sanos.',
        ],
        correcta: 0,
        explicacion: 'Una sospecha sanitaria real se aísla y se escala de forma oportuna; ni se espera ni se venden animales potencialmente enfermos.',
      },
      {
        pregunta: 'Si se aplicó un medicamento con 7 días de tiempo de retiro en huevos bajo indicación veterinaria, ¿qué ocurre durante esos 7 días?',
        opciones: [
          'Solo se suspende la venta, pero sí puede comerlos la familia en casa.',
          'No deben destinarse ni a venta ni a consumo humano hasta cumplir el retiro completo indicado.',
          'Basta con lavar los huevos antes de entregarlos.',
        ],
        correcta: 1,
        explicacion: 'Los residuos farmacológicos afectan a cualquier consumidor; el tiempo de retiro protege tanto al hogar como a compradores.',
      },
    ],
    bioCorralHref: '/sanidad/bioseguridad',
    bioCorralLabel: 'Consultar bioseguridad y retiros en BioCorral',
    guideSlug: 'plan-sanitario',
  },
  {
    canonicalKey: 'RM11.L01',
    conceptoResumen:
      'Antes de implementar mejoras ambientales o de aprovechamiento, se dibuja el mapa de flujo de un solo recurso (entradas, uso, saldo y salidas/pérdidas) fijando una frontera clara para medir sin trasladar problemas ni prometer impactos no medidos.',
    criteriosTecnicos: [
      '<strong>Un solo flujo y una frontera clara:</strong> elegir únicamente un punto manejable (ej. pérdida de concentrado/forraje, agua en bebederos de aves o patos, o estiércol/cama recogida como gallinaza, pollinaza, cuyaza o conejaza para compostaje).',
      '<strong>Destinos seguros y autorizados:</strong> los residuos orgánicos (gallinaza, pollinaza, cuyaza, conejaza o mortalidad higienizada) requieren estabilización térmica controlada y destino autorizado; nunca proponer usos en alimento animal o suelo sin respaldo técnico y sanitario.',
      '<strong>Evitar desplazamiento del problema:</strong> bajar desperdicio de comida mojando o contaminando el alimento restante, o apilar residuos cerca de quebradas/fuentes de agua, empeora el problema en otra zona.',
    ],
    adaptacionContexto: [
      { eje: 'Compostaje de gallinaza, cuyaza, conejaza y mermas', criterio: 'Controlar mezcla carbono/nitrógeno, humedad, cubierta contra lluvia y temperatura/volteos antes de uso agrícola.' },
      { eje: 'Ahorro en bodega, forraje y agua (pollos, patos, cuyes y conejos)', criterio: 'Identificar primero dónde se pierde cada día (fugas en bebederos de patos, forraje caído en poza o tolvas sin borde) y medir en una sola unidad antes de intervenir.' },
    ],
    erroresYLimites:
      'Error frecuente: declarar "producción cero residuos / carbono neutro" sin línea base ni medición verificada, o reutilizar residuos crudos sin compostaje térmico seguro.',
    preparacion: 'Escoger un único flujo visible en la unidad donde sospeches pérdida o residuo aprovechable (10 min).',
    practicaInicial: 'Dibujar el recorrido de ese único recurso desde que entra hasta donde sale o se pierde, marcar la frontera del mapa, señalar el punto exacto donde se medirá y anotar qué destinos ya se conocen y cuáles faltan por confirmar (20–30 min).',
    repeticion: 'Confirmar con el técnico que la práctica de destino o aprovechamiento seleccionada es segura antes de medir la línea base.',
    rolParticipante: 'Ubica físicamente por dónde entra, dónde se pierde o acumula y adónde va hoy el recurso elegido.',
    rolFacilitador: 'Valida seguridad sanitaria/ambiental de los destinos y evita usos riesgosos en suelo, agua o alimentación animal.',
    contingenciaPapel: 'Dibujar en hoja el diagrama simple de 4 cajas (Entrada → Uso → Saldo → Salida/Pérdida) indicando punto de medida.',
    evidenciaAula: 'Comparte foto o esquema de tu mapa de flujo indicando: recurso elegido, frontera, punto de medición definido y destino actual conocido o pendiente.',
    criteriosLogro: [
      'Delimita un solo recurso concreto con frontera clara de entrada y salida.',
      'Identifica un punto seguro y accesible donde se medirá la línea base.',
      'Respeta límites sanitarios y técnicos sin atribuir reducciones ambientales no medidas.',
    ],
    quiz: [
      {
        pregunta: 'Al mapear residuos del galpón, un productor propone usar gallinaza fresca cruda directamente sobre hortalizas de consumo rápido y gallinaza sin procesar como parte del alimento. ¿Qué corresponde indicar?',
        opciones: [
          'Aprobar ambos usos para ahorrar costos rápido.',
          'Detener la idea: requiere estabilización térmica/compostaje validado y no deben proponerse usos en alimentos ni suelo fuera de alcance técnico y sanitario.',
          'Usarla solo los días de lluvia.',
        ],
        correcta: 1,
        explicacion: 'La circularidad segura exige respetar barreras sanitarias y procesos de estabilización comprobados.',
      },
      {
        pregunta: '¿Qué requisito hace útil un mapa de pérdida de recursos antes de probar un cambio?',
        opciones: [
          'Abarcar al menos 10 recursos distintos en todo el municipio.',
          'Estimar ahorros futuros en dinero desde el primer dibujo.',
          'Delimitar un solo flujo con frontera clara, punto de medición y destino verificado o pendiente.',
        ],
        correcta: 2,
        explicacion: 'Aislar un único flujo con punto de medida comparable permite evaluar luego si el ajuste realmente redujo la pérdida.',
      },
    ],
    bioCorralHref: '/operaciones/compostaje',
    bioCorralLabel: 'Registrar compostaje o aprovechamiento en BioCorral',
    guideSlug: 'compostaje',
  },
];
