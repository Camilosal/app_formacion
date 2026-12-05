# KH-11 — Acompañamiento especializado y transferencia del conocimiento aplicado

## 0. Control documental

| Campo | Valor |
|---|---|
| Identificador | KH-11 |
| Versión | 0.2.0 |
| Fecha | 2026-12-05 |
| Estado | Plan propuesto; implementación no autorizada |
| Proyecto | Iwagé Conocimiento / Hub de Formación |
| Fase | Fase 1 — Consolidación de unidades autónomas de conocimiento |
| ADR rector | ADR-009 v0.2.0 |
| Diagnóstico | KH-11.0 — Informe consolidado de reconciliación v0.2.0 |
| Aplicaciones | `app_formacion` y `app_reservas` (GitHub `Portal-Reservas`) |
| Gate actual | GO condicionado exclusivamente para diseño detallado en staging |
| Ubicación sugerida | `docs/kh-11/README.md` o `docs/kh-11/PLAN-MAESTRO-KH-11.md` según convención aprobada |

## 1. Propósito, resultado y límites

Habilitar una capacidad transversal para adquirir, programar, prestar y evaluar acompañamientos especializados, tanto autónomos como incluidos en otros recursos o adquiridos posteriormente. Se pretende facilitar la transferencia de conocimiento a la práctica, sin convertir la asistencia en evidencia automática de competencia ni confundir un paquete comercial con una ruta pedagógica.

El resultado de KH-11 será un recorrido funcional y auditable de principio a fin: descubrimiento de servicio, oferta, compra, confirmación de pago, derechos independientes, reserva contra derecho, prestación, acuerdos, aplicación, seguimiento y liquidación. Se preservan la identidad y los derechos existentes y se evita duplicar motores comerciales, identidades, agendas y pagos.

### 1.1. Primera liberación

**Incluye:** acompañamiento individual virtual, especialistas curados, compra autónoma, recurso con sesiones incluidas, paquetes y complementos posteriores; compra sin matrícula ficticia, saldo, reserva prepagada, cancelación/reprogramación, inasistencia, registro de prestación y acuerdos, trazabilidad, liquidación, devolución y seguridad. La política de cada servicio deberá ser explícita y aprobada antes de venta.

**Diferido:** marketplace sin curaduría, grupos/campo avanzados, suscripciones periódicas, matching algorítmico, grabación/transcripción automática, agentes autónomos sustitutos de profesionales, orquestador de rutas, generalización del ledger a otros proyectos, precios dinámicos, pagos en sitio y preventa de acompañamiento pagado. El modelo conceptual puede anticipar modalidades posteriores, pero su activación comercial permanece bloqueada.

### 1.2. Actores

| Actor | Responsabilidad |
|---|---|
| Usuario/beneficiario | Compra, consulta derechos, agenda, participa, aplica y aporta evidencia voluntaria. |
| Productor/autor | Define conocimiento, alcance y atribución de su recurso. |
| Especialista habilitado | Presta servicio dentro de competencias y asignación; documenta acuerdos. |
| Aliado comercial | Responsable de prestación o liquidación según convenio. |
| Curador técnico/editorial | Valida metodología, requisitos, alcance y publicación. |
| Operador comercial/financiero | Reconciliación, devolución y liquidación según permisos. |
| Responsable de proyecto | Aprueba decisiones, gates, alcance y liberación. |

No se asume que productor, aliado y prestador sean la misma persona. Identidad estable del usuario mediante `subject_key`; no autorizar por correo no verificado ni mera pertenencia a marca.

## 2. Línea base y decisiones que gobiernan el desarrollo

| Aplicación | Commit inspeccionado (no necesariamente desplegado) |
|---|---|
| Formación | [`176b7f327b0906fd0a9d72d39b9876f53d987b95`](https://github.com/Camilosal/app_formacion/tree/176b7f327b0906fd0a9d72d39b9876f53d987b95) |
| Reservas | [`663a82d453acd92f88fde7f4ae9ace4a480b5ad7`](https://github.com/Camilosal/Portal-Reservas/tree/663a82d453acd92f88fde7f4ae9ace4a480b5ad7) |

La matriz H-01–H-15 y la evidencia detallada se encuentran en el informe KH-11.0 v0.2. No se han realizado pruebas nuevas. El agente deberá comprobar diferencias de servidor y ramas antes de implementar, proteger trabajo no versionado y registrar ambas revisiones efectivas.

| ID | Decisión propuesta |
|---|---|
| D-KH11-01 | Separar identidad del recurso, SKU comercial y servicio operativo reservable; evitar colisiones de sincronización. |
| D-KH11-02 | Congelar un snapshot de adquisición antes del pago y validar su total y componentes. |
| D-KH11-03 | Desacoplar modalidad, formato, agendamiento, momento de reserva y cobertura económica. |
| D-KH11-04 | Crear derechos consumibles independientes; relación con AccessGrant opcional. |
| D-KH11-05 | Separar acciones de acceso a contenido y compra/uso de acompañamientos. |
| D-KH11-06 | Extender release readiness con criterios de capacidad y prestación. |
| D-KH11-07 | Reutilizar `servicio` en Reservas; conservar subtipos pedagógicos en Formación. |
| D-KH11-08 | Distinguir cantidad comercial, participantes y unidades de servicio. |
| D-KH11-09 | Persistir y autenticar bilateralmente el snapshot comercial, incluida su identidad y versión. |
| D-KH11-10 | Extender idempotencia con línea comercial, componente, beneficiario y operación. |
| D-KH11-11 | Incorporar prestador operativo y agenda transversal, con exclusión transaccional de solapamientos. |
| D-KH11-12 | Introducir cobertura por derecho previamente adquirido, sin segundo cobro. |
| D-KH11-13 | Separar eventos de adquisición, agenda y prestación; revocar únicamente derechos afectados. |
| D-KH11-14 | Atribuir valor económico por componente y prestación elegible; conservar liquidación mensual. |

## 3. Arquitectura y propiedad de datos

| Capacidad | Fuente de verdad | Responsabilidad de la otra aplicación |
|---|---|---|
| Identidad comercial y SSO | Reservas | Formación conserva `subject_key` y sus vínculos estables. |
| Recurso, versión, metodología y gobernanza | Formación | Reservas mantiene representación comercial/operativa mínima. |
| Perfil público y habilitación pedagógica | Formación | Reservas vincula al prestador operativo autorizado. |
| Composición y publicación de oferta | Formación | Reservas sincroniza SKU y valida condiciones para compra. |
| Orden, pago y snapshot de adquisición | Reservas | Formación conserva referencia y proyección de derechos. |
| AccessGrant y ledger de acompañamiento | Formación | Reservas consulta/verifica retenciones; no replica un saldo editable. |
| Prestador, disponibilidad y reserva | Reservas | Formación referencia la reserva y refleja su estado operativo. |
| Acuerdos, evidencia y evaluación | Formación | Reservas recibe solo datos mínimos necesarios para prestación/liquidación. |
| Devolución, atribución económica, liquidación | Reservas | Formación aplica eventos autorizados sobre derechos afectados. |

Los calendarios, videoconferencia y notificaciones son auxiliares, no autoridades del saldo ni de la reserva. La eventual generalización del ledger de servicios a otros proyectos se evaluará en un ADR posterior. En KH-11, Formación mantiene su propiedad sin doble escritura.

### 3.1. Invariantes de negocio y seguridad

- SKU, recurso y servicio operativo son identidades separadas; unicidad y mapeo legacy verificables.
- El snapshot se autentica entre servidores y persiste antes del pago. El precio publicado mutable no redefine una compra válida.
- Solo un pago confirmado o beneficio explícitamente autorizado otorga derechos; total y componentes reconciliados en moneda y unidades monetarias enteras.
- AccessGrant y derecho consumible son independientes; vínculo opcional. Ninguna sesión requiere una matrícula artificial.
- Cada derecho tiene una fuente de verdad en Formación; transacciones y restricciones de DB garantizan saldo no negativo, idempotencia y consumo único.
- Reservas es autoridad del horario y prestador. Una misma persona no puede tener dos intervalos activos incompatibles, incluso entre marcas o servicios.
- Un encuentro prepagado no genera segundo cobro ni se clasifica comercialmente como gratuito; retención autorizada y correlación obligatorias.
- Resultado ambiguo no autoriza liberar una retención; primero se reconcilia con Reservas. Reprogramar conserva una unidad.
- Cancelar/consumir un encuentro no revoca acceso digital independiente. Los ajustes son compensatorios, sin borrar historia.
- Liquidar prestaciones elegibles con atribución congelada y sin doble imputación del ingreso; tratar devoluciones mediante registros auditables.
- Acceso a expediente y evidencias por asignación y autorización explícita; no por marca únicamente. No enviar notas privadas al RAG.
- Feature flags y rollback detienen nuevas ventas sin abandonar obligaciones adquiridas.

### 3.2. Entregables físicos candidatos

Formación: extensiones de recurso/version/oferta y nuevas capacidades de habilitación, derecho, movimientos y expediente. Reservas: extensión de recurso-reservable, orden/líneas, reserva, disponibilidad, eventos y liquidación; identidad operativa de prestador. El diseño detallado decidirá colecciones/componentes, índices, cardinalidad y migración: no se ejecutarán migraciones a partir de nombres conceptuales.

## 4. Secuencia, dependencias y priorización

La numeración adopta la secuencia reconciliada del ADR-009 v0.2.0, **no** la numeración inicial v0.1.0. No modificar el roadmap oficial hasta aprobación.

```mermaid
flowchart TD
 G[KH-11.0 - Gate de diseño e implementación] --> B1[11.1 Taxonomía]
 B1 --> B2[11.2 Comercio y snapshots]
 B1 --> B3[11.3 Especialistas]
 B2 --> B4[11.4 Derechos]
 B3 --> B5[11.5 Agenda prepagada]
 B4 --> B5
 B2 --> B6[11.6 Catálogo y checkout]
 B5 --> B6
 B5 --> B7[11.7 Mi Acompañamiento]
 B6 --> B7
 B5 --> B8[11.8 Prestación y expediente]
 B2 --> B9[11.9 Liquidación y devoluciones]
 B5 --> B9
 B8 --> B9
 B6 --> B10[11.10 Aceptación y piloto]
 B7 --> B10
 B8 --> B10
 B9 --> B10
 B10 --> B11[11.11 Extensibilidad hacia rutas]
```

Las dependencias representan condiciones de cierre, no necesariamente un orden serial de diseño. Seguridad, contabilidad, compatibilidad, contratos y pruebas se trabajan desde el primer bloque. P0 = obligatorio para MVP pagado; P1 = extensibilidad o mejora diferida. No se asignan estimaciones de tiempo sin inspeccionar capacidad del equipo y servidor.

## 5. Backlog detallado y órdenes de trabajo

Cada tarea se considera pendiente salvo evidencia de ejecución explícita. Un bloque no se cierra por publicar documentación ni por tener tests sin ejecutarlos. Los IDs siguientes son propuestos y estables para trazabilidad.

### KH-11.0 — Reconciliación y gate de entrada

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | Ninguna | Ambos sistemas / responsable |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.0.01 — Congelar líneas base y reconciliar cambios locales | Registrar git SHA, estado del árbol, versión de imagen, entorno, DB e índices reales; preservar trabajo no versionado. | Inventario de entorno y diferencias, sin secretos. |
| KH-11.0.02 — Cerrar diseño y aprobación | Reconciliar ADR, contratos, esquema físico, RACI, políticas y alcance; aprobar renumeración. | ADR firmado/aprobado y registro de decisiones pendientes con responsables. |
| KH-11.0.03 — Revalidar piloto anterior | Verificar compra/activación/revocación, check-in, horario Café, aforo Naturaleza, trazabilidad de imagen y regresiones relevantes. | Acta con resultados y tratamiento de bloqueantes. |
| KH-11.0.04 — Preparar staging y rollback | Confirmar backups, datos sintéticos, configuración de pasarela de prueba, feature flags, restauración y responsables. | Gate de entrada explícitamente aprobado. |

**Entregable:** Informe bilateral ya elaborado; los cuatro trabajos operativos y de aprobación están pendientes.

**Pruebas vinculadas:** REG-01, REG-02 (línea base y plan).

**Gate de bloque:** No iniciar migraciones ni código estructural hasta GO de implementación.

### KH-11.1 — Taxonomía, recurso y gobernanza

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.0 aprobado | Formación con contrato de Reservas |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.1.01 — Inventariar consumidores del enum | Localizar schemas, constantes, validadores, catálogo, serializers, Studio, filtros, búsqueda e índices que usan tipo_recurso. | Matriz de superficies y compatibilidad. |
| KH-11.1.02 — Extender definición canónica | Incorporar acompanamiento, subtipos, objetivos, alcance, metodología, límites, duración, formatos y modalidad; desacoplar modo de agenda. | Esquema/validadores versionados; recursos legacy sin cambios. |
| KH-11.1.03 — Extender gobernanza editorial | Curaduría y readiness específico: versión, especialista habilitado, política, capacidad y sincronización; no exigir PDF o cohorte ficticia. | Pruebas de no publicación y servicio elegible. |
| KH-11.1.04 — Crear fixtures y catálogo mínimo | Servicio autónomo, incluido y adicional con identidad compartida; prueba de relaciones semánticas. | Fixtures sintéticos y documentación Studio. |

**Entregable:** Modelo canónico y guardrails de publicación; sin ventas activas.

**Pruebas vinculadas:** COM-05, REG-01.

**Gate de bloque:** El tipo nuevo existe de forma aditiva y no se publica sin capacidad validada.

### KH-11.2 — Identidad comercial, ofertas, checkout y snapshots

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.1 | Ambos sistemas |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.2.01 — Mapeo SKU y servicio | Definir claves inmutables por oferta y mapeo a servicio; detectar colisiones de origen/slug y diseñar backfill sin reasignar historia. | Inventario y prueba de sincronización de dos ofertas con distintos precios. |
| KH-11.2.02 — Componentes y cantidades | Componentes tipados con IDs, cantidad comercial, participantes y unidades de prestación; asignación de precios/descuentos y redondeos. | Especificación y tests de suma de líneas en COP. |
| KH-11.2.03 — Snapshot antes de pagar | Formación genera quote/snapshot autenticado; Reservas lo valida y persiste en orden/línea antes de iniciar Wompi. No aceptar importe declarado por cliente. | Contrato versionado, persistencia y pruebas de manipulación/expiración/cambio de precio. |
| KH-11.2.04 — Outbox por adquisición | Emitir líneas/componentes desde snapshot persistido, conservar HMAC, compatibilidad legacy e idempotencia por línea/componente. | Prueba de dos líneas de mismo recurso; revisión de monto cero y eventos repetidos. |
| KH-11.2.05 — Conciliación y errores | Rechazar discrepancias y registrar revisión; asegurar que recuperación parcial no duplica derechos. Mantener venta legacy; flags desactivados para nuevo modelo. | Evidencia de contrato bilateral y reintentos. |

**Entregable:** Compra comercial auditable e inmutable, sin agendamiento nuevo.

**Pruebas vinculadas:** COM-01–05, SEG-02, RES-01.

**Gate de bloque:** Importes y snapshots se verifican de extremo a extremo; H-01/H-02/H-08/H-09/H-10/H-11 mitigados.

### KH-11.3 — Especialistas, habilitaciones e identidad operativa

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.1 | Ambos sistemas |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.3.01 — Reconciliar productor–aliado–prestador | Usar SSO y perfiles existentes; definir vínculo estable a persona real y múltiples servicios/marcas sin duplicar cuenta. | Modelo, reglas de identidad y casos de organización con varios especialistas. |
| KH-11.3.02 — Habilitación por servicio | Crear relación de autorización, estado, competencias, credenciales, modalidades y vigencia; aplicar suspensión. | Pruebas de habilitación/retiro y criterios de curaduría. |
| KH-11.3.03 — Autorización granular | Mapear roles operativos y editoriales; acceso a expediente por asignación, no por afiliación. | Matriz de permisos, pruebas negativas, auditoría. |
| KH-11.3.04 — Preparar capacidad | Definir contrato de agenda por prestador, zona horaria, disponibilidad, buffers y sustitución. | Identidad operativa estable y prueba de calendario compartido en diseño. |

**Entregable:** Especialistas curados y vinculados sin identidad paralela.

**Pruebas vinculadas:** AGE-01, SEG-01, SEG-02.

**Gate de bloque:** No se permite asignar especialista no habilitado ni acceso transversal no autorizado.

### KH-11.4 — Derechos consumibles y ledger

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.2 | Formación, integración con Reservas |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.4.01 — Persistencia de derecho y movimientos | Crear esquema aditivo, clave de origen y operation_id único, proyección de saldo transaccional; vínculo opcional a AccessGrant. | Migración ensayada, constraints y pruebas reales de DB. |
| KH-11.4.02 — Activación por adquisición | Validar identidad, snapshot, estado de pago y componentes; otorgar exactamente cantidades; soportar replay y recuperación. | Tests de compra independiente/incluida y duplicados. |
| KH-11.4.03 — Máquina de estados | Otorgar, retener, confirmar, liberar, consumir, penalizar, expirar, revocar, restituir; append-only y compensaciones autorizadas. | Tabla de transiciones y pruebas de límites/vigencia. |
| KH-11.4.04 — Control de concurrencia | Bloquear fila o actualizar condicionalmente en DB; operaciones atómicas, idempotentes y auditadas. | Prueba paralela sobre última unidad sin saldo negativo. |
| KH-11.4.05 — Consulta y conciliación | Saldo por derecho y adquisición, no solo agregado; expiración y estado ambiguo, alertas, revisión operativa. | Endpoint autenticado y reconciliación reproducible. |

**Entregable:** Ledger robusto, sin depender de Redis como garantía única.

**Pruebas vinculadas:** DER-01–03, REV-01–02, SEG-02, RES-01.

**Gate de bloque:** Saldo y movimientos consistentes ante concurrencia, reinicio y reintentos.

### KH-11.5 — Agenda transversal, Saga y reservas prepagadas

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.3 y 11.4 | Ambos sistemas |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.5.01 — Disponibilidad por prestador | Extender agenda y exclusión de intervalos activos por persona, incluso diferentes SKU y marcas. Validar UTC/zona y límites. | Pruebas concurrencia de DB, buffers y distintos prestadores. |
| KH-11.5.02 — Contrato privado de reserva prepagada | Validar retención, sujeto, servicio, prestador y slot; importe adicional cero y valor económico atribuido separado. | Prueba sin pago nuevo, sin grant gratuito y rechazo de token falso. |
| KH-11.5.03 — Saga y reconciliación | Correlación estable, operaciones idempotentes, TTL, consulta de resultado, compensaciones; no liberar si existe confirmación ambigua. | Pruebas de timeout antes/después de confirmación y caída de servicios. |
| KH-11.5.04 — Cancelación y reprogramación | Separar adquisición de agenda; preservar unidad, política congelada y garantizar liberación segura; gestionar fallo al cambiar franja. | Pruebas de cancelación normal/tardía, especialista, no-show y reprogramación. |
| KH-11.5.05 — Estado operativo y prestación | Emitir eventos ordenados/versionados de agenda y prestación; consumir únicamente transición elegible; revisión de eventos fuera de orden. | Prueba end-to-end de encuentro y correlación. |

**Entregable:** Agenda operativa interoperable, no solapada y sin segundo cobro.

**Pruebas vinculadas:** AGE-01–05, DER-02, REV-01, SEG-02, RES-01.

**Gate de bloque:** No pérdida o duplicación de unidad ni franja al fallar comunicaciones.

### KH-11.6 — Catálogo, ficha y adquisición visible

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.2 y 11.5 | Formación |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.6.01 — Descubrimiento | Extender filtros, presentación, fichas, subtipo, duración, alcance, especialistas y disponibilidad; no mostrar oferta no elegible. | Pruebas de catálogo y URLs legacy. |
| KH-11.6.02 — Opciones de compra | Mostrar autónoma, incluida y complementaria con importes totales, sesiones y condiciones; selección explícita. | Pruebas de variante y compra por offerCode sin precio de cliente. |
| KH-11.6.03 — Usuario con acceso previo | Separar CTA de biblioteca y compra de acompañamiento; no vender de nuevo acceso ya adquirido sin consentimiento. | Prueba de guía poseída y sesiones agotadas. |
| KH-11.6.04 — Estados y accesibilidad | Error, pendiente, revisión, activación, agenda no disponible; interfaz móvil/teclado y mensajes comprensibles. | Evidencia UI y estados de error. |

**Entregable:** Adquisición clara y voluntaria, con backend como autoridad.

**Pruebas vinculadas:** COM-01, COM-05, REV-01, REG-01.

**Gate de bloque:** Las opciones no crean derechos adicionales ni ocultan condiciones.

### KH-11.7 — Mi Acompañamiento

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.5 y 11.6 | Formación |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.7.01 — Vista de derechos | Consultar disponibles, retenidas, agendadas, consumidas, vigencia e historial agrupado sin mezclar adquisiciones. | Pruebas ACL y consistencia con ledger. |
| KH-11.7.02 — Agenda y gestión | Seleccionar especialista, franja, confirmar, cancelar y reprogramar; mostrar estado en revisión cuando ambiguo. | Recorrido UI y pruebas de errores/reintentos. |
| KH-11.7.03 — Historial y adquisición adicional | Mostrar sesiones, acuerdos compartidos y complementos, preservar licencia independiente. | Prueba de compra posterior e historial completo. |
| KH-11.7.04 — Acceso al encuentro | Mostrar enlace de reunión solo a participantes autorizados en momento apropiado; notificaciones sin datos sensibles. | Pruebas de enlaces, revocación y accesibilidad. |

**Entregable:** Usuario puede gestionar derechos y encuentros desde Mi Aprendizaje.

**Pruebas vinculadas:** AGE-02–05, DER-03, REV-01, SEG-01.

**Gate de bloque:** No existe operación en UI que eluda permisos o estado de backend.

### KH-11.8 — Studio, prestación y expediente pedagógico

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.5 | Formación y portal de aliados |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.8.01 — Agenda del especialista | Reutilizar portal/Studio, asignaciones y próximos encuentros; respetar rol y ámbito. | Pruebas de especialista asignado y no asignado. |
| KH-11.8.02 — Expediente y preparación | Objetivo, contexto, recursos previos, evidencias autorizadas y alcance de intervención. | Expediente referenciado por reserva/correlación, sin duplicar agenda. |
| KH-11.8.03 — Cierre y aplicación | Registrar acuerdos, próximos pasos, resultados, seguimiento y referencia opcional a proyecto/hito; no emitir competencia por asistencia. | Prueba de cierre y evidencia autorizada. |
| KH-11.8.04 — Confidencialidad | Separar notas administrativas, compartidas y restringidas; no indexar RAG privado, no grabar por defecto. | Pruebas de acceso, retención, auditoría y protección de archivos. |

**Entregable:** Prestación documentable y orientada a transferencia, no solo venta.

**Pruebas vinculadas:** PED-01, SEG-01–02, REV-01.

**Gate de bloque:** Asistencia, consumo y competencia se distinguen; evidencia protegida.

### KH-11.9 — Liquidaciones, devoluciones y atribución económica

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 transversal | 11.2, 11.5 y 11.8 para cierre | Reservas / finanzas / Formación |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.9.01 — Atribución congelada | Definir asignación de importes por componente, autor, aliado y prestador; comisión y descuentos con redondeo. | Ejemplos reconciliados y políticas aprobadas. |
| KH-11.9.02 — Prestación liquidable | Extender liquidación mensual con partidas de prestación elegible e ID único; evitar doble liquidación de compra y sesión. | Prueba de paquete parcialmente utilizado y liquidación repetida. |
| KH-11.9.03 — Devolución total/parcial | Determinar capacidad real de pasarela y procedimiento autorizado; no simular void parcial. Afectar líneas/unidades correctas, preservar historia. | Pruebas de reembolso completo, parcial y ajuste posterior a liquidación. |
| KH-11.9.04 — Excepciones | Cancelación tardía, inasistencia, sustitución, expiración y disputas; conciliar pagos y obligaciones. | Políticas comerciales/jurídicas aprobadas y casos de auditoría. |
| KH-11.9.05 — Controles operativos | Separación de permisos, referencias, conciliación y revisión de partidas; no exposición de expediente al financiero. | Reporte de liquidaciones, errores y reconciliación. |

**Entregable:** Obligaciones económicas y liquidación verificables.

**Pruebas vinculadas:** LIQ-01–02, REV-01–02, COM-04, SEG-01.

**Gate de bloque:** No liquidar sesiones pendientes como realizadas; devolución parcial tiene mecanismo real aprobado.

### KH-11.10 — Aceptación integral, seguridad y piloto

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P0 | 11.1–11.9 | Ambos sistemas / QA / responsable |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.10.01 — Ejecutar regresión | Pruebas existentes de grants, Wompi, agenda, liquidaciones y SSO; revisar piloto anterior. | Resultados completos con SHA y entorno. |
| KH-11.10.02 — Ejecutar pruebas nuevas | Unitarias, contratos, integración, concurrencia DB, E2E en sandbox, fallos distribuidos, seguridad e interfaz. | Matriz de 23 IDs con evidencias y defectos. |
| KH-11.10.03 — Migración y rollback | Ensayar backups, despliegue aditivo, compatibilidad, flags, restauración y tratamiento de obligaciones activas. | Acta de ensayo y monitoreo. |
| KH-11.10.04 — Piloto controlado | Especialistas verificados, ofertas limitadas, supervisión y soporte; validar escenarios reales autorizados sin confundir sandbox con producción. | Plan/acta de piloto y métricas. |
| KH-11.10.05 — Gate de liberación | Revisión P0, políticas, seguridad, operación, finanzas y aceptación; autorización expresa separada. | GO/NO-GO documentado; no activar por defecto. |

**Entregable:** Evidencia integral y aceptación del piloto, no despliegue automático.

**Pruebas vinculadas:** Todos los IDs de aceptación.

**Gate de bloque:** Cero P0 abiertos; riesgos residuales aprobados y rollback seguro.

### KH-11.11 — Extensibilidad hacia rutas de conocimiento aplicado

| Prioridad | Dependencias de cierre | Responsabilidad propuesta |
|---|---|---|
| P1 | 11.10 | Formación / arquitectura |

| Tarea | Trabajo | Evidencia de aceptación |
|---|---|---|
| KH-11.11.01 — Contrato de composición | Referenciar recursos, acompañamientos y derechos sin clonarlos, separar composición comercial de ruta pedagógica. | Contrato de extensión versionado. |
| KH-11.11.02 — Reconocer derechos previos | Reglas conceptuales de compatibilidad, vigencia, licencias y recomendaciones sin doble cobro. | Escenarios de reconocimiento y restricciones. |
| KH-11.11.03 — Integrar hitos y evaluación | Relacionar sesiones con objetivos, proyectos, hitos y evidencia sin equiparar progreso al consumo. | Diseño de enlace con Misiones Vivas. |
| KH-11.11.04 — Registrar deuda futura | Evaluar generalización a otros proyectos en ADR independiente cuando exista necesidad real; no mover ledger ahora. | Registro de decisiones diferidas. |

**Entregable:** Contrato de extensión hacia fase 2, sin implementar orquestador.

**Pruebas vinculadas:** PED-01, REG-01 (compatibilidad); escenarios de extensión.

**Gate de bloque:** Fase 1 conserva autonomía y composición futura.

## 6. Contratos técnicos mínimos del diseño detallado

Los nombres son conceptuales, no endpoints desplegados. Reutilizar contratos vigentes y versionar extensiones. Implementar solo luego de aprobación de entrada.

Se mantienen SSO, `subject_key`, HMAC-SHA256 canónico (según contratos vigentes), inbox/outbox durable y reintentos. Se incorporarán versiones explícitas y compatibilidad aditiva; los nombres de operaciones nuevos son propuestas, no endpoints disponibles.

| Operación | Autoridad / estrategia |
|---|---|
| Sincronizar oferta y servicio | Formación → Reservas; extender `/api/admin/recursos/sync` con identidades separadas. |
| Crear orden | Formación → Reservas; extender `/api/ordenes` con snapshot autenticado y líneas estables. |
| Verificar pago y emitir adquisición | Reservas; reutilizar webhook Wompi y outbox. |
| Activar acceso y derechos | Formación; ampliar `access-grant` con versión compatible o contrato especializado. |
| Consultar saldo | Formación; endpoint autenticado por beneficiario. |
| Consultar agenda | Formación → Reservas; extender disponibilidad por prestador. |
| Crear reserva prepagada | Formación → Reservas; contrato privado autenticado, idempotente y verificable. |
| Consultar estado por correlación | Formación → Reservas; contrato privado para reconciliación. |
| Cancelar/reprogramar | Operación coordinada; Reservas autoridad de agenda, Formación autoridad del derecho. |
| Notificar realización/inasistencia | Reservas → Formación; eventos de prestación. |
| Resolver unidad | Formación → Reservas; evento de consumo/penalización/liberación para conciliación y liquidación. |
| Devolver y ajustar liquidación | Reservas → Formación cuando afecte derechos; ajustes auditables. |

#### Identidad e idempotencia

No se reemplaza sin migración el esquema legacy de deduplicación. Para KH-11, la identidad de adquisición debe incorporar referencia estable de orden, línea, componente, beneficiario y tipo de derecho; las unidades tienen identidad o asignación inequívoca. Los eventos de operación incorporan identidad de agregado, operación, versión y correlación. Un reintento de la misma operación produce la misma identidad; dos líneas del mismo recurso no deben colisionar. Las restricciones UNIQUE y las transacciones se comprueban en base de datos.

#### Familias de eventos propuestas

- Adquisición: confirmación de pago, activación, revocación y expiración de derechos.
- Agenda: retención solicitada, reserva confirmada, cancelada, reprogramada, reconciliada.
- Prestación: completada, inasistencia, resolución del derecho (consumo/penalización/liberación/restitución).
- Económica: devolución confirmada, ajuste, prestación liquidable y corrección de liquidación.
- Pedagógica interna: retroalimentación registrada, acuerdos y evidencias asociadas. No se envían notas privadas por el bus comercial.

Ejemplo de evento conceptual:

```json
{
  "schemaVersion": "1.0",
  "eventId": "EVT-AC-001",
  "eventType": "accompaniment.booking.confirmed",
  "producer": "app_reservas",
  "occurredAt": "2026-12-05T15:00:00Z",
  "correlationId": "COR-001",
  "aggregateId": "RSV-001",
  "aggregateVersion": 1,
  "subjectKey": "SUB-EXAMPLE",
  "payload": {
    "orderCode": "ORD-001",
    "lineCode": "LIN-001",
    "componentCode": "MENTORIA-IMPLEMENTACION",
    "entitlementCode": "DER-BC-001",
    "holdCode": "HOLD-001",
    "bookingCode": "RSV-001",
    "providerCode": "PRV-001",
    "serviceCode": "srv-mentoria-biocorral",
    "status": "confirmed"
  }
}
```

Los consumidores validan versión, firma, esquema, identidad, estado, permisos, relación de origen, monotonía y semántica del evento. Se distingue entrega HTTP exitosa de aplicación efectiva: discrepancias y revisiones requieren seguimiento, no se confunden con activación completada. El diseño detallado establece taxonomía de errores, retención, reintentos, dead-letter/revisión y mecanismos de replay.

### 6.1. Matriz de transición y fallos

| Escenario | Formación | Reservas | Garantía |
|---|---|---|---|
| Pago aprobado | Otorga derechos por componentes una vez | Registra pago y snapshot, emite evento durable | Idempotencia, total conciliado |
| Última unidad disputada | Una retención transaccional gana | Solo recibe solicitud válida | Saldo no negativo |
| Slot ocupado por otra solicitud | Libera retención tras rechazo definitivo | Rechaza intervalo solapado | Sin cobro ni consumo |
| Timeout remoto | Mantiene retención en revisión | Consulta por correlación devuelve estado | No liberar si resultado incierto |
| Reprogramación | Conserva unidad retenida/agendada | Transfiere franja atómica o compensada | No duplicar reserva |
| Encuentro completado | Consume unidad y registra expediente | Notifica prestación elegible | Un consumo, una partida económica |
| Cancelación | Libera, restituye o penaliza según contrato | Cancela slot y notifica motivo | No revocar compra independiente |
| Devolución | Revoca solo unidades autorizadas, conserva historia | Ejecuta ajuste real y notifica | Trazabilidad económica y comercial |

## 7. Modelo pedagógico, curaduría y privacidad

El acompañamiento facilita el aprendizaje y la aplicación, no sustituye la autonomía del usuario, la experimentación ni la responsabilidad profesional. Su ciclo mínimo es contextualización, preparación, interacción, cierre con acuerdos, aplicación autónoma y seguimiento.

El expediente registra identificador, referencia a reserva, beneficiario, especialista, recurso y versión, objetivo, contexto, preparación, fecha/duración, resultado, recomendaciones, acuerdos, acciones, evidencias autorizadas y proyecto/hito opcional. Puede reutilizar proyectos y entregas prácticas cuando sus ACL y semántica lo permitan. El seguimiento permite revisar obstáculos y adaptar acciones sin obligar a comprar sesiones adicionales.

Se distinguen asistencia, participación, comprensión, aplicación, resultado y competencia demostrada. La sesión consumida no equivale a competencia ni habilita automáticamente un certificado; una evaluación exige criterios y evidencias apropiados.

**Hipótesis experimental:** el acompañamiento contextualizado asociado a recursos instrumentales puede mejorar la transferencia a la práctica y la resolución de obstáculos frente al uso exclusivamente autónomo. Es una hipótesis a evaluar, no una garantía de eficacia. El diseño pedagógico recogerá referencias primarias y prácticas reconocidas por subtipo, criterios de alcance y calidad, y método de validación.

Indicadores iniciales: tiempo hasta primera franja disponible, realización, pertinencia, acciones ejecutadas, evidencia de transferencia, autonomía, seguimiento voluntario a 30/60/90 días, costo y margen de prestación. Se registrarán contexto, sesgos de selección, limitaciones y evidencia de evaluación; se evitará presentar comparaciones observacionales como prueba causal.

Cada acompañamiento piloto deberá tener ficha con objetivo, límites, destinatario, metodología, fuentes verificables, credenciales exigibles, preparación, entregables, evaluación y condiciones comerciales. No declarar métodos como validados por Iwagé sin evidencia. La referencia a ICF es voluntaria y no implica certificación. Los servicios regulados requieren validación específica.

### 7.1. Indicadores del piloto

| Indicador | Definición operativa | Frecuencia propuesta |
|---|---|---|
| Tiempo a primer slot | Mediana y percentil 90 desde activación hasta primer horario compatible disponible | Semanal |
| Tasa de realización | Encuentros completados / confirmados con fecha ya transcurrida | Semanal |
| Aplicación | Acciones realizadas / acciones acordadas y elegibles para seguimiento | 30/60/90 días, voluntario |
| Transferencia | Evidencias contextualizadas revisadas, con criterios explícitos | Por encuentro o hito |
| Autonomía | Capacidad de continuar sin apoyo, mediante instrumento definido y/o demostración | Cierre y seguimiento |
| Obligaciones pendientes | Unidades vigentes no consumidas y valor atribuido pendiente | Diario operativo |
| Incidencias | Duplicados, discrepancias, tiempos de reconciliación, no-show y reclamaciones | Semanal |
| Sostenibilidad | Costos de prestación y margen por servicio según política contable | Mensual |

Hipótesis piloto: el acompañamiento contextualizado puede mejorar la aplicación frente al recurso autónomo. No afirmar causalidad sin diseño evaluativo apropiado; definir grupo comparador cuando sea viable, controlar sesgos de selección, consentimiento y datos mínimos. No exigir divulgación de información privada para usar el servicio.

## 8. Plan de pruebas y trazabilidad de aceptación

| ID | Criterio verificable |
|---|---|
| COM-01 | Ofertas del mismo recurso conservan SKU, precio y componentes independientes al sincronizar. |
| COM-02 | Cambio de precio publicado no altera una orden pendiente válidamente creada. |
| COM-03 | Dos líneas del mismo recurso no colisionan en outbox ni activación. |
| COM-04 | Totales, moneda, descuentos, impuestos y asignación por componente se reconcilian; importe inválido se rechaza. |
| COM-05 | Compra autónoma, incluida, posterior e independiente; solo confirmación autorizada activa derechos pagados. |
| DER-01 | Duplicados, reintentos y replay no conceden unidades adicionales. |
| DER-02 | Dos solicitudes simultáneas sobre última unidad no producen saldo negativo. |
| DER-03 | Vigencia, suspensión, expiración y compras independientes se mantienen; correcciones compensatorias. |
| AGE-01 | Un especialista no puede atender dos servicios simultáneos, incluso entre marcas; diferentes especialistas sí pueden. |
| AGE-02 | Agendar prepagado no genera segundo pago ni derecho gratuito. |
| AGE-03 | Timeout tras confirmación no libera indebidamente la unidad; reconciliación por correlación. |
| AGE-04 | Reprogramación conserva una unidad y no deja reservas duplicadas; compensación si falla. |
| AGE-05 | Cancelación, inasistencia y prestación aplican políticas; liberación segura de franja. |
| REV-01 | Cancelar o consumir encuentro no revoca acceso independiente a guía/curso. |
| REV-02 | Devolución parcial afecta solo unidades y líneas autorizadas; conserva historia. |
| LIQ-01 | Sesiones pendientes no se liquidan como realizadas ni duplican ingreso. |
| LIQ-02 | Autor, aliado y prestador reciben atribución correcta; comisiones y ajustes trazables. |
| SEG-01 | Usuario y especialista solo consultan datos autorizados; pruebas de IDOR y aislamiento multimarca. |
| SEG-02 | Retención falsa, evento no autenticado o acceso a evidencia privada se rechazan. |
| PED-01 | Objetivos, acuerdos, acciones y evidencias registrables; asistencia no certifica competencia. |
| RES-01 | Reinicio, caída de comunicación, eventos fuera de orden y agotamiento de reintentos se recuperan o escalan con auditoría. |
| REG-01 | Compras, matrículas, cursos, talleres, reservas, pagos, licencias y devoluciones existentes mantienen funcionamiento. |
| REG-02 | Rollback y feature flags detienen nuevas ventas sin perder derechos, reservas ni obligaciones pendientes. |

Cada prueba debe registrar commit de ambos sistemas, versión de imagen, configuración de staging no sensible, datos de prueba, resultado esperado/obtenido, evidencia y responsable. No marcar como superada una prueba solo por existencia de código o test versionado. Se exige ejecución de pruebas unitarias, integración, concurrencia real en DB, contrato, seguridad, regresión y recorrido end-to-end con pasarela de pruebas.

### 8.1. Procedimiento de ejecución

Registrar por caso: identificador, ambos SHA, imágenes, configuración no sensible, datos sintéticos, precondiciones, pasos, esperado, observado, estado PASS/FAIL/BLOCKED, artefacto de evidencia, defecto asociado, responsable y fecha. Las pruebas de concurrencia deben ejecutarse contra DB real de staging con varias solicitudes simultáneas y verificar filas/constraints, no solo mocks. Las pruebas de Wompi deben distinguir sandbox de transacciones reales autorizadas.

Los 23 IDs del ADR son el mínimo, no un límite. Ninguno se marca como pasado por la auditoría documental. Ejecutar también pruebas de componentes/UI, contract tests, seguridad, resiliencia, migración y regresión. Reutilizar suites existentes identificadas en el informe bilateral, añadir casos específicos de snapshot, colisiones, ledger y agenda.

### 8.2. Criterios de aceptación globales

- Todos los criterios P0 aprobados con evidencia bilateral y defectos críticos/altos corregidos o bloqueando liberación.
- Conciliación de importes, unidades, reservas, prestaciones y liquidaciones sin divergencias no explicadas.
- Políticas de privacidad, términos, cancelación, devolución, vigencia, sustitución y liquidación aprobadas; mecanismo de devolución verificado.
- No regresión en cursos, talleres, órdenes, pagos, matrículas, licencias, SSO y APIs existentes.
- Recuperación/rollback ensayados sin pérdida de obligaciones y trazabilidad de la versión realmente desplegada.

## 9. Estrategia de migración, rollout y operación

1. Inventariar esquema, índices, datos, colisiones de SKU, estados y versiones efectivas. No alterar producción para investigar sin autorización.
2. Diseñar cambios aditivos y migraciones reproducibles, con preflight, backup probado, backfill idempotente y validación posterior. No reconstruir snapshots legacy como si fueran originales.
3. Incorporar contratos versionados y compatibilidad durante transición; conservar referencias y firmas. Desplegar consumidores compatibles antes de emitir formatos nuevos cuando corresponda.
4. Mantener flags independientes para catálogo/publicación, checkout, activación de derechos, agenda y liquidación. Flags cerrados por defecto para ventas nuevas; rutas de prestación/reconciliación siguen operativas para obligaciones existentes.
5. Ejecutar pruebas de staging, fallos, reconciliación, restauración y regresión. No marcar gate por el mero éxito de un build.
6. Aprobar piloto limitado: especialistas validados, capacidad real, ofertas controladas, soporte y procedimientos de cancelación, sustitución y devolución.
7. Producción solo con autorización separada, monitoreo y rollback compatible. Si se detienen ventas, no eliminar sesiones pagadas, historial, saldos o liquidaciones pendientes.

### 9.1. Observabilidad mínima

Métricas: outbox pending/review/exhausted, edad de eventos, retenciones ambiguas, reconciliación pendiente, inconsistencias de saldo, colisiones de agenda, órdenes sin snapshot, pagos sin derechos, derechos sin pago autorizado, prestaciones sin partida elegible y liquidaciones duplicadas. Alertas con responsables, correlación y contexto mínimo sin secretos ni notas pedagógicas. Auditoría de cambios de políticas, roles, estados y compensaciones. Definir umbrales con capacidad de operación real.

## 10. Gates, control documental y entregables

| Gate | Condición | Estado actual |
|---|---|---|
| G0 — Reconciliación documental | Código bilateral, matriz H-01–15, decisiones D-01–14, informe y ADR revisado | Documentado, propuestas pendientes de aprobación |
| G1 — Entrada a implementación | ADR aprobado, entorno efectivo y piloto anterior reconciliados, contratos y diseño físico, responsables, staging, migración y rollback | Pendiente; no autorizado |
| G2 — Fundamentos comerciales y técnicos | 11.1–11.5 con evidencia de consistencia, seguridad y derechos | Pendiente |
| G3 — Experiencia y prestación | 11.6–11.9, liquidación/devolución y políticas aprobadas | Pendiente |
| G4 — Piloto/liberación | 11.10, todos los P0, autorización expresa independiente | Pendiente |
| G5 — Extensibilidad | 11.11, contrato de fase 2 sin implementación del orquestador | Pendiente |

### 10.1. Documentos derivados

```text
docs/
  kh-00/adr/ADR-009-acompanamiento-especializado-y-transferencia-conocimiento-aplicado.md
  kh-11/
    README.md                                  # este plan, si se aprueba ubicación
    01-informe-reconciliacion-arquitectonica.md   # informe KH-11.0 v0.2
    02-modelo-dominio-y-arquitectura-to-be.md
    03-especificacion-funcional-acompanamiento.md
    04-modelo-pedagogico-y-metodologico.md
    05-modelo-comercial-y-liquidaciones.md
    06-contratos-api-y-eventos.md
    07-experiencia-usuario-y-especialistas.md
    08-gobernanza-seguridad-y-privacidad.md
    09-marco-normativo-y-referencias.md
    10-estrategia-migracion-rollback-y-pruebas.md
    BACKLOG-KH-11-DETALLADO.md
    GATE-ENTRADA-KH11.md
    GATE-KH-11-EVIDENCIAS.md
    CHANGELOG.md
```

Esta distribución es propuesta; los dos documentos consolidados pueden actuar como base para derivar los archivos detallados durante el diseño. No se crean archivos ficticios ni se afirma que existan en el repo. Cada PR incluirá tareas afectadas, decisión ADR, cambios en contratos/esquemas, resultados, riesgos, migración, rollback y referencias de evidencia.

## 11. Decisiones pendientes y bloqueantes

| ID | Resultado de reconciliación / pendiente |
|---|---|
| DP-001 | Agenda por prestador propuesta; esquema de exclusión y DB efectiva por validar. |
| DP-002 | Componentes tipados y snapshots; persistencia final y migración por definir. |
| DP-003 | Ledger independiente y expediente; cardinalidad e invariantes físicos por aprobar. |
| DP-004 | Saga propuesta; TTL, reconciliación, estados y operaciones detalladas pendientes. |
| DP-005 | SKU separado de servicio; mapeo legacy y unicidad bilateral pendientes. |
| DP-006 | Atribución económica por componente; reglas de distribución y descuentos pendientes. |
| DP-007 | Prestación efectiva como criterio propuesto; política contable y de liquidación pendiente. |
| DP-008 | Videoconferencia/calendario y condiciones de acceso pendientes de selección. |
| DP-009 | Vigencia, cancelación, no-show, sustitución, reprogramación, devolución y disputas pendientes de aprobación. |
| DP-010 | Habilitación explícita; criterios profesionales por subtipo pendientes de revisión. |
| DP-011 | Acceso por asignación; retención y régimen de notas confidenciales pendientes. |
| DP-012 | Gobierno editorial reutilizado; metodología y referencias de cada servicio pendientes de curaduría. |
| DP-013 | Reconocer adquisiciones anteriores en rutas; contrato pedagógico y comercial detallado en fase 2. |
| DP-014 | Posible generalización de derechos consumibles a Reservas para otros proyectos; diferida, sin duplicar ledger. |

La fase 2 deberá poder referenciar acompañamientos sin clonarlos, incluir múltiples recursos y servicios de marcas autorizadas, reconocer licencias/derechos ya adquiridos según vigencia y condiciones, recomendar complementos sin cobrar nuevamente por lo que se posee, asociar encuentros con objetivos/hitos/evidencias y evaluar aplicación sin equiparar progreso al número de sesiones consumidas. El dominio puede evolucionar a otros servicios del ecosistema, pero no se ejecuta esa ampliación en KH-11.

El responsable del proyecto asignará responsables nominales, fechas y decisión final. Para G1 se deben cerrar las decisiones que afectan esquema físico, contratos, integridad, seguridad y alcance de implementación; las de operación comercial deben quedar resueltas y aprobadas antes de G4. Si alguna política resulta necesaria para diseñar el ledger o atribución, se cierra antes del bloque correspondiente, no al final.

## 12. Instrucción de ejecución para el agente

Trabaja por bloques, respetando gates y dependencias. Antes de tocar código, lee ADR-009 v0.2, este plan, el informe bilateral y ADR/contratos vigentes. Comprueba los commits y cambios locales reales de ambas aplicaciones, registra evidencias y detente ante contradicciones que afecten invariantes o autorización. No modificar producción ni hacer migraciones sin autorización; no alterar datos legacy, credenciales o trabajo no versionado. Usa cambios aditivos, pruebas unitarias y bilaterales, contratos versionados y revisión de seguridad desde el primer bloque.

Para cerrar un bloque entrega: resumen de cambios, tareas completadas/pendientes, commits, archivos, pruebas ejecutadas con resultados, riesgos, deuda, evidencia, rollback y recomendación GO/NO-GO al siguiente bloque. No declarar implementado lo que solo está diseñado. No iniciar bloque siguiente automáticamente si depende de una decisión no aprobada o de un gate sin evidencia.

**Orden inmediata:** completar KH-11.0.01–04; no comenzar 11.1 hasta que el responsable apruebe G1. El agente puede elaborar diseño detallado no destructivo en staging bajo GO condicionado.

## 13. Referencias e historial

- ADR-009 v0.2.0 — Acompañamiento especializado y transferencia del conocimiento aplicado.
- KH-11.0 — Informe consolidado de reconciliación v0.2.0, matriz H-01–H-15 y fuentes ancladas a commits.
- ADR-001 a ADR-008, `docs/kh-00/CONTRATOS-API-VIGENTES.md`, modelo de Misiones Vivas, y seguimiento de puesta en marcha 2026-12-04.
- Las referencias normativas y metodológicas iniciales del ADR requieren verificación oficial y revisión profesional antes de comercialización; este plan no declara conformidad jurídica.

| Versión | Fecha | Cambio |
|---|---|---|
| 0.2.0 | 2026-12-05 | Plan consolidado, numeración alineada a ADR v0.2, tareas, dependencias, gates y aceptación bilateral. |

**Estado final:** propuesto. **Implementación:** no autorizada. **Cambios en repositorios:** ninguno.
