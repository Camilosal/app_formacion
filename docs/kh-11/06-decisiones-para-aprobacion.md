# 06 — Decisiones preparadas para aprobación

**Estado:** propuestas, no aprobaciones. El responsable del proyecto define titulares y valida el ADR/adenda; Formación, Reservas, Operaciones y responsables de producto/comercial revisan sus ámbitos. Las reglas de precio, vigencia, devolución, impuestos y no-show no se inventan ni se aplican mediante este documento.

## A. Paquete técnico recomendado

| ID | Recomendación preparada | Responsable propuesto | Estado |
|---|---|---|---|
| D-KH11-01/05/08 | Recurso, SKU, servicio, participantes y unidades con identidades separadas; adquisición de acompañamiento independiente del acceso existente. | Arquitectura + Formación/Reservas | Pendiente de aprobación. |
| D-KH11-02/09 | Snapshot autenticado y persistido por Reservas antes de pago; suma de componentes en unidad menor y validación bilateral. | Formación + Reservas | Pendiente; formato canónico, claves y vectores de firma por cerrar. |
| D-KH11-03/07 | Dimensiones de modalidad y agendamiento separadas; reutilizar `servicio` en Reservas y subtipos pedagógicos en Formación. | Arquitectura + producto | Pendiente. |
| D-KH11-04/10 | Ledger en Formación; origen y operación únicos, no nulos y sujetos a control de concurrencia; compatibilidad explícita de eventos legacy. | Formación + Reservas | Pendiente; no cambia el índice actual. |
| D-KH11-06 | Readiness agrega habilitación, capacidad y políticas propias del servicio. | Producto + Formación | Pendiente. |
| D-KH11-11 | Agenda por persona prestadora con exclusión durable; capacidad individual uno para el MVP propuesto. Redis no es garantía única. | Reservas + Operaciones | Pendiente; escoger restricción o mecanismo equivalente probado. |
| D-KH11-12 | Reserva cubierta por derecho sin segundo cobro ni grant gratuito; valor económico separado de importe a cobrar. | Formación + Reservas | Pendiente. |
| D-KH11-13 | Separar adquisición, agenda, prestación y reembolso; resultado ambiguo conserva retención hasta conciliación. | Arquitectura + operaciones | Pendiente. |
| D-KH11-14 | Atribución por componente y prestación elegible; conservar liquidación mensual con ajustes trazables. | Producto + finanzas + Reservas | Pendiente; no define política contable. |
| N-01/N-04 | Remediar o mitigar con evidencia el inbox sin único físico y el fallback sin outbox durable; no vender hasta resolverlos. | Formación + Reservas | Pendiente; preflight de duplicados no sustituye constraint ni prueba de carrera. |

Estas recomendaciones detallan D-KH11-01–14 y no constituyen aprobación ni autorización de migración. El [diseño propuesto](05-diseno-detallado-propuesto.md) describe invariantes y pruebas.

## B. Decisiones DP-001–014

| Pendiente | Propuesta para resolver | Momento límite |
|---|---|---|
| DP-001 | Prestador identificado independientemente del recurso; exclusión durable para intervalos, zona y márgenes. | Aprobación técnica del diseño; prueba antes de agenda real. |
| DP-002 | Snapshot versionado previo al pago con componentes inmutables; persistencia receptora. | Diseño antes de 11.2; prueba antes de venta. |
| DP-003 | Ledger de Formación independiente, con vínculo opcional a `AccessGrant`; especificar cardinalidades físicas. | Diseño antes de 11.4. |
| DP-004 | Saga con operación persistente, consulta por correlación y resolución de ambigüedad; TTL es alarma, no prueba de fallo. | Diseño antes de 11.5; duración y escalamiento deben acordarse. |
| DP-005 | SKU e identidad operativa distintos; mapeo legacy con preflight y sin reasignación histórica. | Diseño antes de 11.2. |
| DP-006 | Valor por componente, total reconciliable, reparto y redondeo deterministas. | Reglas de descuentos/impuestos aprobadas antes de venta. |
| DP-007 | Proponer prestación efectiva como condición de elegibilidad, con ajustes y sin ignorar obligaciones. | Finanzas y operación aprueban política antes de liquidación real. |
| DP-008 | Calendario/video externo como adaptador, no fuente de verdad del derecho o agenda. | Proveedor y condiciones antes de publicar servicios que lo requieran. |
| DP-009 | Mantener parámetros explícitos, versionados y congelados por compra. | Producto y asesoría jurídica aprueban vigencia, cambios, devoluciones y disputas antes de venta. |
| DP-010 | Habilitación explícita por servicio/experto, vigencia y suspensión. | Criterios de cada subtipo antes de publicar. |
| DP-011 | Acceso al expediente por asignación y finalidad. | Privacidad decide acceso, consentimiento y plazos antes de datos reales. |
| DP-012 | Reutilizar curaduría existente y añadir objetivos, límites y metodología del servicio. | Aprobación editorial por servicio. |
| DP-013 | Reconocer adquisiciones anteriores sin duplicar cobros; fase 2 sin clonación de derechos. | Contrato antes de lanzar rutas que los compongan. |
| DP-014 | Diferir la generalización del ledger fuera de Formación; no duplicar saldos. | ADR posterior si se solicita ampliar a otros dominios. |

## C. Decisiones que no se pueden cerrar con evidencia técnica

1. **Oferta piloto y responsables:** servicio, marca, especialista, cobertura y responsable comercial; definir quién firma el gate.
2. **Vigencia y disponibilidad:** momento de inicio, duración, extensiones por indisponibilidad y tratamiento de unidades ya reservadas al vencimiento.
3. **Cambios y dinero:** anticipación para cancelar/reprogramar, no-show de usuario o experto, sustitución, reembolso total/parcial, disputas y asignación de descuentos/impuestos.
4. **Operación y cumplimiento:** competencias exigibles, privacidad y retención, proveedor de video, soporte y tiempos de respuesta, política contable y de liquidación.
5. **Riesgos del piloto existente:** horario de Café, aforo de Naturaleza, diferencia del catálogo y tratamiento de colisiones de origen/slug de Espacios Plus.

Las decisiones 2–4 bloquean la venta de servicios a los que apliquen. Para KH-11.1 sin venta pueden quedar pendientes si el alcance, los flags y el responsable del riesgo lo permiten y el gate de entrada es aprobado. La autorización de implementación y cualquier autorización de migraciones o publicación se registran por separado.
