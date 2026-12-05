# 05 — Diseño detallado propuesto para el GO de implementación

**Estado:** propuesta técnica para revisión; no aprobada ni implementada. **Corte:** 2026-12-05, Colombia. Complementa, sin sustituir, [ADR-009 v0.2.0](../kh-00/adr/ADR-009-ADR-009-acompanamiento-especializado-y-transferencia-conocimiento-aplicado.md), [plan KH-11](KH-11-Plan-maestro-y-backlog-v0.2.0.md) y [decisiones para aprobación](06-decisiones-para-aprobacion.md). Cualquier ruta, tabla, flag o mensaje descrito como nuevo es un contrato candidato, no una capacidad actual.

## 1. Alcance y autoridades

| Dominio | Fuente de verdad propuesta | Exclusiones |
|---|---|---|
| Recurso, versión, oferta, curaduría y experto autorizado | Formación | No duplicar identidad ni crear otra aplicación. |
| Cotización autenticada | Formación genera y firma; Reservas valida y conserva copia inmutable antes del pago | No confiar en precios del navegador ni reconstruir una compra desde oferta mutable. |
| Orden, pago, verificación de pasarela, eventos de pago | Reservas | No considerar pagada una orden por la mera redirección del cliente. |
| Derecho, unidades y movimientos | Formación, en transacción local | `AccessGrant` sigue siendo el acceso a contenido; agendar no concede otro grant. |
| Agenda, disponibilidad y reserva | Reservas, en transacción local | Un servicio o SKU no es la identidad de la persona prestadora. |
| Atribución, reembolso y liquidación | Reservas conserva trazabilidad de la adquisición/prestación; reglas comerciales y contables aprobadas por sus responsables | Una reserva futura confirmada no prueba por sí sola una prestación realizada. |

El primer bloque implementable KH-11.1 trata taxonomía y gobierno con venta apagada. El producto objetivo mantiene las configuraciones autónoma, incluida y adicional del ADR; los detalles del primer piloto pagado no quedan decididos automáticamente por este documento.

## 2. Identidades y contrato comercial

Se proponen identificadores estables, no nulos y con ámbito explícito: `recurso_id`, `version_id`, `sku_id` con `sku_revision`, `servicio_id`, `prestador_id`, `orden_id`, `linea_id`, `componente_id`, `beneficiario_subject_key`, `derecho_id`, `unidad_id` o asignación inequívoca, `operacion_id` y `event_id`. Una nueva compra produce otra orden/línea; el reintento de la misma operación conserva su identidad. Las referencias legacy se preservan y su mapeo se valida antes de usarlo; no se reescribe historia.

**Cotización v1 propuesta:** Formación genera en servidor `schema_version`, `snapshot_id`, emisor/destino, `issued_at`, vencimiento de cotización, `sku_id/revision`, recurso/versión, lista de líneas y componentes con sus IDs, beneficiarios, cantidades comerciales, participantes, unidades, duraciones y condiciones; moneda, importes por componente, descuentos, impuestos y total; referencias versionadas a políticas y atribución. El mecanismo exacto de serialización canónica, clave/rotación y firma se fija con vectores de prueba bilaterales antes de implementarlo. El snapshot contiene solo los datos necesarios y su acceso se controla; un identificador seudónimo sigue requiriendo protección.

Reservas autentica emisor y destinatario, verifica integridad y plazo, obtiene la oferta autorizada, comprueba SKU y elegibilidad, calcula de nuevo las sumas con enteros de unidad monetaria menor y persiste el snapshot y la orden **antes** de iniciar el pago. Rechaza importe, moneda, componentes o política no coincidentes; el redondeo y reparto de descuentos/impuestos deben ser deterministas y aprobados. Una misma clave de idempotencia con el mismo cuerpo devuelve el resultado previo; la misma clave con otro cuerpo devuelve conflicto. La moneda inicial COP es una propuesta del ADR, no una decisión fiscal ni una tarifa aprobada.

Tras confirmación verificable del pago frente al pago registrado, Reservas emite eventos por línea/componente desde el snapshot persistido. El consumo admite importes cero solo cuando una regla autorizada los justifique; no sustituye el importe cero por el total de la orden. La fuente de verdad no es la metadata mutable de un recurso. Compatibilidad, traducción y retirada de eventos legacy se acuerdan con ambos sistemas.

## 3. Derechos: consistencia local

- **Derecho:** clave de origen candidata `(origen, orden_id, linea_id, componente_id, beneficiario_subject_key, tipo_derecho)` con columnas obligatorias y restricción de unicidad; cantidad concedida positiva, versión y referencia a condiciones congeladas. Las adquisiciones ajenas a una orden usan una identidad de origen explícita y autorizada.
- **Movimientos:** historial append-only de otorgar, retener, comprometer, liberar, consumir, penalizar, expirar, revocar y ajustar. Una clave `(derecho_id, operacion_id)` no nula es única; repetir cuerpo idéntico devuelve resultado, repetir clave con contenido diferente produce conflicto y revisión. Las correcciones son compensaciones, nunca borrado de historia.
- **Transacción:** insertar movimiento, comprobar estado/vigencia y actualizar la proyección o fila de saldo de manera atómica en PostgreSQL, mediante bloqueo de fila o actualización condicional probada. La suma de disponibles, retenidas, comprometidas y terminales concilia con unidades otorgadas y ajustes; no se admite saldo negativo. Redis puede reducir contención, pero no garantiza por sí solo la integridad.
- **Compatibilidad:** un derecho de acompañamiento es independiente de acceso/matrícula. Consumirlo o cancelar una sesión no revoca por defecto contenido ya adquirido. Los contratos y migraciones físicas requieren revisión posterior y pruebas con datos sintéticos.

## 4. Reserva prepagada y recuperación de incertidumbre

```mermaid
sequenceDiagram
  participant F as Formación / derechos
  participant R as Reservas / agenda
  F->>F: Retener unidad en transacción local (operacion_id)
  F->>R: Crear reserva prepagada autenticada (misma correlación)
  R->>R: Excluir solapamiento por prestador y persistir resultado
  R-->>F: Confirmada, rechazada o resultado desconocido
  F->>F: Comprometer si confirmó; liberar solo si rechazo definitivo
  F->>R: Si hay timeout, consultar estado por operacion_id
  R-->>F: Resultado durable o ausencia definitivamente cerrada
```

1. Formación valida beneficiario, derecho activo, servicio y una unidad disponible; registra retención y operación en una sola transacción.
2. Reservas valida llamada, audiencia, retención, sujeto, servicio, prestador habilitado, franja y correlación. El importe a cobrar ahora es cero, con valor económico atribuido separado; no crea nuevo pago ni otro `AccessGrant`.
3. Reservas hace atómica la reserva con una garantía durable de no solapamiento por prestador y franja, aun entre distintos servicios o marcas. La opción propuesta es `EXCLUDE` sobre intervalos activos y prestador, o mecanismo transaccional equivalente demostrado; `btree_gist` no está instalado y su uso requiere autorización. La capacidad individual simultánea uno es la propuesta MVP del ADR.
4. Si Reserva confirma, Formación compromete la unidad de forma idempotente. Si hay rechazo definitivo y se demuestra que no puede existir una reserva tardía, libera. Un timeout o vencimiento de retención **no** prueban fracaso: la unidad queda indisponible y en conciliación hasta consultar el resultado durable y descartar commits tardíos. El contrato debe incluir un cierre/tombstone o barrera equivalente que impida crear después de declarar ausencia definitiva.
5. Reprogramar conserva una unidad; la sustitución de franja debe asegurar que un fallo no pierda ambas ni cause doble ocupación. La estrategia exacta de retención de franjas y el límite operativo de conciliación requieren prueba y aprobación. Alertar y escalar operaciones ambiguas; no cerrar a ciegas por TTL.

El formato de mensajes propuesto incluye `schema_version`, `event_id`, `operation_id`, `aggregate_id`, versión monotónica, correlación, causación, emisor, audiencia y fecha. HMAC/timestamp y autorización por servicio se aplican además de la idempotencia; la política de firma, rotación y replay debe probarse. No se exponen credenciales ni datos personales en logs.

## 5. Cancelación, devolución y liquidación

La cancelación de agenda, la revocación de un derecho y el reembolso son operaciones distintas. Se congela la política aprobada en cada adquisición. Una cancelación no revoca automáticamente el contenido. Reembolsos y ajustes se imputan a las líneas/componentes/unidades autorizadas, conservando tanto la prestación efectivamente realizada como el historial financiero. Ante una devolución pendiente o ambigua, se mantiene estado de revisión auditable; no se declara dinero devuelto hasta confirmación o procedimiento alternativo aprobado y conciliado.

La propuesta para liquidar una prestación requiere evidencia de una transición elegible de servicio, atribución al prestador y asignación económica congelada por componente. Distribución de descuentos, impuestos, comisiones, tratamiento de anticipos y política de no-show requieren aprobación comercial y contable; la existencia de `void` de Wompi no prueba soporte de reembolso parcial. Ninguna regla monetaria se activa con este documento.

## 6. Seguridad, publicación y compatibilidad

- Resolver identidad por sujeto estable y relación verificada entre sistemas; la compatibilidad legacy que usa correo requiere transición controlada, no unión por conveniencia.
- Recurso publicable solo con versión, especialista habilitado, modalidad, capacidad y políticas aplicables. La habilitación y el acceso al expediente se comprueban en servidor para cada operación.
- Datos mínimos, autorización por asignación, auditoría sin secretos y política de retención/consentimiento pendiente de validación.
- Los flags propuestos permanecen apagados por defecto; apagar nuevas compras no debe impedir leer o cumplir obligaciones adquiridas. Cualquier esquema futuro es aditivo y requiere aprobación y ensayo; no se altera código ni base productiva durante esta etapa.

## 7. Matriz de aceptación del diseño

| Caso sintético mínimo | Resultado exigido antes de venta real |
|---|---|
| Dos líneas del mismo recurso, distinto componente | Derechos distintos, evento distinto y suma exacta; reintento no duplica. |
| Cambio de precio posterior a la cotización aceptada | Se conserva la adquisición congelada y se valida su vigencia. |
| Dos solicitudes por última unidad | Solo una retención exitosa; saldo no negativo. |
| Dos servicios para el mismo prestador y franja | Solo una reserva activa; el otro intento recibe conflicto. |
| Timeout antes/después de confirmar reserva | Estado ambiguo recuperable por operación; no liberar ni duplicar por suposición. |
| Reprogramación y cancelación | Una sola unidad y ninguna pérdida de capacidad; aplicar solo política aprobada. |
| Devolución parcial | Ajustar unidades y valor afectados; preservar prestaciones, pagos y contenido ajenos. |
| Evento duplicado/fuera de orden; fallo de enqueue | Entrega durable o revisión, sin pérdida ni reactivación indebida. |
| Fallo y rollback | Conservar y conciliar obligaciones ya creadas, sin restauración destructiva de producción. |

## 8. Reglas concretas para KH-11.1: publicación y agenda

Estas reglas desarrollan el alcance aprobado para staging; las capacidades de especialistas, compra y agenda operativa de las fases posteriores aún no se consideran implementadas.

1. `acompanamiento` conserva una identidad de recurso y versión en Formación. Su subtipo expresa la metodología; modalidad y necesidad de reserva son dimensiones distintas. Una sesión virtual sincrónica puede requerir franja, y una revisión asíncrona puede no requerirla. No inferir agendamiento solo de presencialidad.
2. Una ficha incompleta puede permanecer en borrador, pero el servidor no debe declararla adquirible ni sincronizarla como activa. Antes de publicar o permitir compra debe existir versión vigente, responsable y especialista habilitado para el servicio, modalidad, capacidad o mecanismo de coordinación y condiciones aplicables. Hasta que las fases posteriores aporten evidencia verificable de esas capacidades, el bloqueo es por defecto.
3. Una cita individual por especialista requiere una identidad de prestador y una garantía transaccional de no solapamiento entre servicios. Redis o un calendario externo pueden ser auxiliares, pero no son la fuente de verdad. Zona horaria, intervalos y márgenes deben quedar explícitos; los casos grupales y capacidad distinta de uno se difieren hasta contar con su modelo.
4. Publicación, adquisición, reserva y prestación son estados distintos. Apagar la adquisición no puede revocar contenido o compromisos anteriores. No se activa venta real durante KH-11.1.
5. La implementación se acepta con pruebas sintéticas de ausencia de especialista/capacidad, elegibilidad del caso completo cuando sus dependencias existan, modalidad virtual con agenda, modalidad sin agenda, preservación de los tipos actuales y control de publicación tanto en el servidor como en la sincronización. No confundir un dato de ejemplo con una habilitación profesional real.

La identidad de eventos nueva debe distinguir línea, componente y beneficiario sin cambiar la identidad de reintentos legacy. El helper v2 preparado en Reservas es solamente una pieza del contrato: faltan su integración de extremo a extremo, persistencia y recuperación durable cuando falla el outbox, y las pruebas de pagos y reintentos antes de habilitar compras del nuevo modelo.
