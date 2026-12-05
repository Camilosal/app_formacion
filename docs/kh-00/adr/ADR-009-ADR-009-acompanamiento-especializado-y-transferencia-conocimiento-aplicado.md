# ADR-009 — Acompañamiento especializado y transferencia del conocimiento aplicado

## 0. Identificación y control documental

| Metadato | Valor |
|---|---|
| Identificador | ADR-009 |
| Versión | 0.2.0 |
| Fecha | 2026-12-05 |
| Estado | Propuesto — pendiente de aprobación |
| Proyecto | Iwagé Conocimiento / Hub de Formación |
| Bloque asociado | KH-11 |
| Fase estratégica | Fase 1 — Consolidación de unidades de conocimiento |
| Sistemas | `app_formacion` y `app_reservas` (repositorio `Portal-Reservas`) |
| Alcance | Ecosistema multimarca y red de aliados |
| Decisión de entrada | GO condicionado exclusivamente para diseño detallado en staging |
| Sustituye | Propuesta ADR-009 v0.1.0, una vez aprobada esta revisión |
| Evidencia de base | KH-11.0 v0.1.0 y reconciliación bilateral KH-11.0-R |
| Responsable de aprobación | Responsable del proyecto — pendiente |

**Naturaleza del documento.** Este ADR registra decisiones arquitectónicas propuestas. No constituye un contrato API implementado, un esquema físico aprobado, una política comercial definitiva ni autorización de desarrollo o despliegue. Los nombres nuevos de entidades, campos y eventos son conceptuales hasta su reconciliación detallada. Se mantienen las decisiones de los ADR-001 a ADR-008 y los contratos vigentes salvo modificación explícita aprobada.

## 1. Contexto y problema

Iwagé Conocimiento integra la producción, organización, distribución, adquisición, aplicación y validación del conocimiento, orientadas a necesidades reales de personas, organizaciones, comunidades y territorios. Su arquitectura distingue recursos canónicos, versiones, ofertas, concesiones, productores, relaciones semánticas, proyectos y evidencias. Reservas aporta identidad comercial, pagos, disponibilidad y operación de aliados.

La adquisición de un recurso no garantiza su apropiación ni aplicación efectiva. Los usuarios pueden requerir ayuda para interpretar, contextualizar, decidir, implementar, solucionar obstáculos o validar resultados. El Hub debe ofrecer acompañamiento humano especializado sin reducir esta capacidad a cursos, talleres colectivos o coaching genérico.

El acompañamiento exige distinguir el acceso a contenido, el derecho a una prestación futura, la reserva de capacidad humana, la realización del encuentro y los resultados de aplicación. Estos conceptos tienen ciclos de vida y obligaciones diferentes.

### 1.1. Fases estratégicas

- **Fase 1:** consolidar cada tipo de recurso como unidad autónoma, con identidad, gobernanza, metodología, comercialización y operación propias. Incorporar acompañamientos autónomos, incluidos y adicionales.
- **Fase 2:** articular recursos conceptuales, instrumentales (incluidos formatos y plantillas), formativos, experimentales, talleres, encuentros, acompañamientos, proyectos, hitos y evidencias en rutas de conocimiento aplicado y Misiones Vivas.

KH-11 pertenece a la fase 1. Debe habilitar composición futura, pero no implementar todavía un orquestador completo de rutas. La composición comercial de una oferta no equivale a la composición pedagógica de una ruta.

## 2. Evidencia de reconciliación AS-IS

### 2.1. Líneas base

| Sistema | Revisión de código versionado |
|---|---|
| Formación | [`176b7f327b0906fd0a9d72d39b9876f53d987b95`](https://github.com/Camilosal/app_formacion/tree/176b7f327b0906fd0a9d72d39b9876f53d987b95) |
| Reservas | [`663a82d453acd92f88fde7f4ae9ace4a480b5ad7`](https://github.com/Camilosal/Portal-Reservas/tree/663a82d453acd92f88fde7f4ae9ace4a480b5ad7) |

La inspección estática bilateral eliminó el bloqueo de acceso al repositorio de Reservas. No se inspeccionaron cambios locales del servidor, datos reales, restricciones efectivamente desplegadas ni se ejecutaron nuevas pruebas. La evidencia del piloto anterior se toma del informe del 4 de diciembre de 2026, no de una nueva ejecución.

### 2.2. Hallazgos y consecuencias

| Hallazgo | Evidencia y consecuencia |
|---|---|
| H-01/H-08 — Colisión comercial | Formación resuelve el slug de Reservas por edición, oferta o recurso; Reservas actualiza por `origen + origen_slug`. Se confirma la posibilidad estructural de sobrescritura si dos ofertas comparten esa clave; no se reprodujo sobre datos reales. |
| H-02 — Validación de paquetes | Formación recibe `recursos[]`, pero la validación inspeccionada de monto y moneda se limita a `rawItems.length === 1` y consulta la oferta vigente. Debe validar el total y los componentes contra una adquisición congelada. |
| H-03 — Acoplamiento de modalidad y agenda | `classifyEventBookingMode()` excluye ciertas modalidades virtuales del slot. Un acompañamiento virtual puede requerir reserva de tiempo. |
| H-04 — Derecho consumible | AccessGrant representa acceso, no saldo de prestaciones. Se requiere una capacidad independiente. |
| H-05 — Compra posterior | `ResourceAccessPanel.astro` selecciona la oferta principal y sustituye el CTA de adquisición por acciones de acceso cuando el usuario ya posee el recurso. Los complementos necesitan acciones independientes. |
| H-06 — Readiness | Los criterios actuales no comprueban la capacidad real de prestación de servicios especializados. |
| H-07 — Tipo servicio existente | Reservas admite `servicio`, `slot_horario`, `inmediato` y otros modelos. Se reutiliza su motor comercial sin crear un tipo específico de coaching. |
| H-09 — Órdenes con múltiples ítems | `/api/ordenes` acepta varios recursos, calcula importes y crea líneas/reservas asociadas. No distingue plenamente participantes, cantidades comerciales y derechos consumibles. |
| H-10 — Snapshot no persistido | Formación envía `formacion_snapshot`, pero no se encontró tratamiento de dicho campo en los endpoints receptores inspeccionados. Reservas persiste importes y metadatos parciales; el outbox reconstruye objetivos a partir del recurso mutable. |
| H-11 — Granularidad de eventos | Wompi se valida frente al pago registrado y el webhook envía eventos por reserva. El identificador del evento usa referencia, transacción, tipo y recurso objetivo; puede colisionar entre líneas del mismo recurso. |
| H-12 — Agenda por recurso | La disponibilidad y los bloqueos se vinculan al recurso o franja, no a una persona transversal. No se encontró una garantía de exclusión de solapamientos por especialista. |
| H-13 — Cobertura prepagada | `tipo_reserva` admite `pagada`, `gratuita` y `bajo_consulta`; no representa una prestación cubierta por un derecho previamente adquirido. |
| H-14 — Cancelación y revocación | Existen cancelaciones, estados de inasistencia y anulación Wompi; ciertos cambios de reserva emiten revocaciones de acceso. No se encontró un mecanismo de devolución parcial por unidades no prestadas. |
| H-15 — Liquidaciones | El cálculo existente combina órdenes digitales y reservas, con comisión por recurso/aliado; considera confirmadas y completadas. No discrimina suficientemente venta anticipada, prestación efectiva y prestador real. |

Las referencias reproducibles de código se incluyen en el apartado 26. No se interpreta ausencia de un mecanismo en los archivos inspeccionados como prueba absoluta de su inexistencia en otro entorno o rama.

## 3. Objetivos y criterios de decisión

1. Facilitar apropiación, transferencia y aplicación contextualizada del conocimiento.
2. Permitir adquisiciones autónomas, incluidas y adicionales sin duplicar recursos ni identidades.
3. Garantizar integridad de derechos, agenda, pagos, devoluciones y atribución económica.
4. Reutilizar la red de aliados y la infraestructura actual de ambos sistemas.
5. Mantener aislamiento multimarca, privacidad, trazabilidad y gobernanza técnica.
6. Permitir evolución hacia rutas y servicios de otros proyectos sin anticipar su implementación.
7. Preservar la retrocompatibilidad de recursos, órdenes, matrículas, concesiones y reservas existentes.

## 4. Decisión arquitectónica central

Se adopta como **propuesta** un modelo híbrido integrado. El acompañamiento se representa como:

- Un recurso canónico autónomo de conocimiento aplicado.
- Un componente de oferta comercial reutilizable.
- Un derecho consumible a prestaciones futuras, cuando corresponda.
- Un servicio operativo reservable, separado de la identidad comercial de la oferta.
- Una interacción pedagógica o técnica con resultados y evidencias contextualizados.

No se crea una aplicación independiente de coaching, un nuevo sistema de identidad, una nueva pasarela de pago ni un motor paralelo de reservas o liquidaciones.

### 4.1. Registro de decisiones reconciliadas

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

### 4.2. Principios invariantes

Autonomía; componibilidad; identidad estable mediante `subject_key`; separación de derechos; inmutabilidad de condiciones contratadas; interoperabilidad; orientación a resultados; autonomía del usuario; gobernanza multimarca; privacidad por diseño; evolución incremental; retrocompatibilidad y consistencia auditable. Las proyecciones de interfaz, Redis, calendarios externos y metadatos comerciales mutables no sustituyen las fuentes de verdad persistentes.

## 5. Taxonomía y definición del recurso

Se propone agregar `acompanamiento` a la enumeración `tipo_recurso` de `recurso-conocimiento`. No se sustituye la taxonomía existente ni se trata el término coaching como sinónimo de toda prestación humana.

| Subtipo | Finalidad |
|---|---|
| `coaching` | Reflexión, objetivos, autonomía y toma de decisiones. |
| `mentoria` | Transferencia de experiencia y orientación contextual. |
| `asesoria_tecnica` | Orientación para necesidades técnicas específicas. |
| `tutoria` | Comprensión y desarrollo de competencias. |
| `revision_experta` | Revisión de documentos, diseños, planes o entregables. |
| `clinica_casos` | Análisis colectivo de situaciones reales. |
| `acompanamiento_campo` | Orientación de implementación en contextos físicos. |
| `facilitacion` | Procesos colaborativos, comunitarios o participativos. |

La clasificación no confiere credenciales profesionales ni autoriza actividades reguladas. Los límites metodológicos y requisitos de habilitación se determinan por subtipo.

### 5.1. Dimensiones independientes

| Dimensión | Valores conceptuales |
|---|---|
| Modalidad | Virtual sincrónica, presencial en sede, presencial en campo, híbrida, revisión asíncrona. |
| Participación | Individual, grupal, equipo, familiar, comunitaria, institucional. |
| Agendamiento | No requerido, fecha fija, disponibilidad, coordinación previa. |
| Momento de reserva | Antes de la compra, después de la compra. |
| Cobertura | Pago directo, derecho preadquirido, gratuito autorizado, beneficio institucional. |
| Patrón de prestación | Encuentro único, paquete, periódico, condicionado a hitos. |

La tabla describe el dominio objetivo; no amplía por sí sola el MVP. Los modos actuales de cursos y eventos deben conservar su comportamiento por defecto.

### 5.2. Metadatos mínimos canónicos

- Identidad, marca, subtipo, título, resumen, actores, nivel, contextos, momentos de necesidad, competencias y procedencia.
- Problema, objetivos, resultados esperados, metodología, límites, requisitos previos, recursos relacionados, criterios de cierre y referencias verificables.
- Duración, modalidades, formato, capacidad, especialistas habilitados, preparación, materiales, entregables, logística y seguimiento.
- Responsable técnico/editorial, validación, versión vigente, requisitos profesionales, fecha de revisión y condiciones de suspensión.

El alcance metodológico y condiciones pedagógicas se versionan mediante el modelo vigente. La versión de la prestación contratada debe conservarse en el snapshot incluso si se retira una versión del catálogo.

## 6. Contextos delimitados y fuentes de verdad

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

## 7. Identidad, especialistas y red de aliados

Se reutilizan `perfil-productor`, la identidad comercial de `aliado`, los roles existentes, SSO y ámbitos multimarca. No se crean cuentas paralelas. Se distinguen:

- **Productor:** identidad pública y atribución del conocimiento.
- **Especialista habilitado:** relación verificable entre persona, acompañamiento, ámbito y competencias.
- **Prestador operativo:** persona física que ocupa capacidad de agenda en Reservas, vinculada a la identidad existente y a uno o varios servicios autorizados.
- **Aliado comercial:** persona u organización responsable de la prestación o liquidación; puede gestionar varios especialistas.

Los roles funcionales (autor, instructor, mentor, coach, asesor, tutor, revisor, facilitador, maestro de campo) no implican por sí solos autorización de acceso a expedientes ni habilitación profesional.

La habilitación registra recurso/versión o alcance autorizado, especialista, marca, competencias, credenciales cuando procedan, modalidades, estado, vigencia y relación operativa. Se propone una identidad estable de prestador compartida entre servicios y marcas, sin duplicar agendas por SKU.

La suspensión bloquea nuevas asignaciones. Los encuentros ya contratados se resuelven mediante sustitución autorizada, reprogramación, restitución o devolución, sin borrar historia ni desconocer obligaciones.

## 8. Modelo conceptual y extensiones físicas candidatas

La materialización física se confirma en el diseño detallado. Se priorizan migraciones aditivas y restricciones verificables.

### 8.1. Formación

| Entidad/capacidad | Intervención |
|---|---|
| `recurso-conocimiento`, `version-recurso` | Extender tipo, estructura metodológica y validaciones. |
| `oferta-comercial` | Incorporar componentes tipados y versión/revisión comercial. Puede iniciarse con estructura validada sin colección independiente si conserva IDs y snapshots. |
| `relacion-recurso` | Reutilizar relaciones semánticas, sin confundirlas con componentes comerciales. |
| `concesion-acceso` | Mantener semántica de acceso y versionamiento. |
| `perfil-productor`, `marca-origen`, `estudiante` | Reutilizar identidades y gobernanza. |
| `habilitacion-especialista` | Nueva colección candidata para autorización especialista–servicio. |
| `derecho-acompanamiento` | Nueva colección candidata para derechos adquiridos. |
| `movimiento-acompanamiento` | Nueva colección candidata para libro de movimientos y retenciones. |
| `encuentro-acompanamiento` | Nueva colección candidata para expediente pedagógico referenciado a reserva. |
| `edicion-cohorte` | Reutilizar en futuros encuentros colectivos o de fecha fija cuando sea semánticamente apropiado. |
| `proyecto-usuario`, `hito-proyecto`, `entrega-practica`, `evento-aprendizaje` | Reutilizar cuando su semántica y ACL resulten compatibles. |
| `evento-inbox` | Ampliar contratos y tratamiento idempotente. |

### 8.2. Reservas

| Entidad/capacidad | Intervención |
|---|---|
| `recurso-reservable` | Distinguir SKU de compra y servicio operativo; reutilizar tipo `servicio` para prestación. |
| `aliado` | Reutilizar entidad comercial. |
| `prestador-servicio` | Nueva identidad operativa candidata; asociación estable con identidad, servicios y aliados autorizados. |
| `disponibilidad` | Extender o asociar a agenda por prestador. |
| `orden` y líneas | Persistir snapshot completo, identidad estable por línea y asignación económica. |
| `reserva` | Extender cobertura económica, correlación, prestador, intervalo y estado operativo. |
| `pago`, `pago-evento` | Reutilizar pago y outbox; granularidad de componentes, referencias y eventos. |
| `liquidacion-aliado` | Incorporar prestaciones y ajustes elegibles con trazabilidad. |

No se duplica la reserva operativa en `encuentro-acompanamiento`: este registra exclusivamente el contexto pedagógico y referencia externa. Tampoco se duplica el ledger en Reservas.

## 9. Identidad comercial, ofertas y checkout

### 9.1. Tres identidades distintas

| Concepto | Ejemplo ilustrativo |
|---|---|
| Recurso canónico | `guia-biocorral` |
| SKU de oferta | `frm-guia-biocorral-3-mentorias` |
| Servicio operativo | `srv-mentoria-biocorral` |

Dos ofertas que difieran en precio, cantidad, vigencia o condiciones deben conservar identificadores comerciales inequívocos; pueden compartir un mismo servicio y agenda. La sincronización por `origen + origen_slug` no debe sobrescribir otra oferta ni modificar una orden creada. La transición desde los slugs legacy requiere inventario y mapeo explícito; no se cambian URLs públicas de recursos.

### 9.2. Configuraciones de venta

- Recurso autónomo sin acompañamiento.
- Recurso con uno o más encuentros incluidos.
- Complemento voluntario durante la compra.
- Complemento posterior a la adquisición.
- Contratación independiente de una sesión o paquete.
- Beneficio institucional o licencia, y futuro componente de ruta.

La primera liberación admite las adquisiciones autónomas, incluidas y adicionales, con ofertas preconfiguradas; un carrito dinámico de complementos y convenios avanzados pueden diferirse sin perder semántica del dominio.

### 9.3. Componentes tipados y cantidades

Tipos iniciales: `acceso_recurso` y `derecho_acompanamiento`. Cada componente posee ID estable, recurso/versión, cantidad, condiciones y asignación económica. Se distinguen cantidad comercial, participantes y unidades de servicio. La compra de tres encuentros individuales no equivale a reservar una franja para tres personas.

```yaml
oferta:
  codigo: BC-GUIA-ACOMPANADA
  revision: 1
  sku: frm-guia-biocorral-3-mentorias
  moneda: COP
  precio_total_cop: 195000
  componentes:
    - codigo: ACCESO-GUIA
      tipo: acceso_recurso
      recurso_slug: guia-biocorral
      cantidad_comercial: 1
      version_scope: minor_updates
      valor_asignado_cop: 30000
    - codigo: MENTORIA-IMPLEMENTACION
      tipo: derecho_acompanamiento
      recurso_slug: mentoria-biocorral
      servicio_operativo: srv-mentoria-biocorral
      cantidad_comercial: 1
      unidades_servicio: 3
      participantes_por_encuentro: 1
      duracion_minutos: 45
      vigencia_dias: 90
      valor_asignado_cop: 165000
  condiciones:
    agendamiento: posterior_a_compra
    transferible: false
    politica_cancelacion_ref: pendiente_de_aprobacion
```

Ejemplo ficticio; precio, vigencia, modalidad de descuento y políticas no aprobados. No se usarán estos valores para comercialización real.

## 10. Snapshot comercial y seguridad del pago

El checkout actual resuelve en backend precio, versión y oferta y envía `formacion_snapshot`, pero el receptor inspeccionado no lo persiste. KH-11 debe cerrar esta brecha antes de habilitar paquetes pagados.

### 10.1. Contrato de adquisición

1. Formación resuelve oferta, revisión, disponibilidad, componentes y condiciones en servidor. Se genera un snapshot/quote con ID estable, vigencia previa al pago, esquema versionado y mecanismo de integridad autenticado.
2. Reservas valida origen, autenticidad, SKU, importe, moneda, líneas y elegibilidad; no confía en valores declarados por el navegador. Persiste la adquisición antes de crear el pago.
3. El snapshot incluye orden, líneas, componentes, cantidad comercial, participantes, unidades, versiones, licencia, vigencia de derechos, asignación de valores, descuentos, impuestos aplicables, reglas de cancelación y devolución, atribución económica y política de comisión.
4. Wompi se verifica contra el pago registrado y el total persistido; la suma de líneas y componentes debe reconciliar exactamente con el total en la moneda y unidad monetaria definida. Para el MVP se propone COP; se utilizan enteros en unidad menor para operaciones financieras y redondeos deterministas.
5. El outbox emite los derechos de la adquisición congelada, no reconstruye las condiciones a partir de la oferta publicada posteriormente. Un cambio de precio entre orden y confirmación no invalida una adquisición legítima dentro de sus condiciones.
6. Formación valida referencias y consistencia del snapshot; discrepancias quedan en revisión, sin otorgar derechos ambiguos. Se definen compatibilidad de mensajes legacy y estrategia de reintento/activación parcial recuperable con trazabilidad.

La firma HMAC de mensajes no reemplaza validación de autorización, montos, identidad, estado de pago ni unicidad. No se habilita preventa, pago en sitio o activación sin pago confirmado para acompañamientos pagados del MVP. Beneficios gratuitos/institucionales requerirán un origen de otorgamiento autorizado y auditable, no una simulación de pago.

### 10.2. Condiciones comerciales obligatorias

Cantidad y duración, modalidad, vigencia y su inicio, disponibilidad, horizonte de reserva, cancelación, reprogramación, inasistencia, sustitución, devolución, entregables, gastos adicionales y tratamiento de expiración. Las condiciones adquiridas se congelan y se exhiben antes de pagar. No se activa venta real mientras las políticas no estén aprobadas.

## 11. Derechos consumibles y contabilidad de unidades

**AccessGrant** conserva el acceso a contenido y sus reglas de versión/licencia. **AccompanimentEntitlement** representa la obligación de prestar una cantidad de servicios. Su vínculo a AccessGrant y matrícula es opcional. El origen comercial es obligatorio para compras, y otros orígenes deben autorizarse explícitamente.

### 11.1. Atributos mínimos del derecho

`codigo`, `subject_key`, origen de otorgamiento, orden/línea/componente, referencia de pago cuando corresponda, recurso de acompañamiento y versión, recurso contexto opcional, concesión opcional, oferta/revisión, cantidad otorgada, unidad de servicio, duración y condiciones snapshot, fecha de activación, expiración, estado, clave de idempotencia y revisión de concurrencia.

Estados conceptuales: `pendiente`, `activo`, `agotado`, `expirado`, `suspendido`, `revocado`. El estado agregado no sustituye la situación de unidades individuales ni elimina encuentros históricos.

### 11.2. Ledger

| Movimiento | Transición conceptual |
|---|---|
| Otorgamiento | Genera unidades disponibles desde origen autorizado. |
| Retención | Disponible → retenida, con correlación y vencimiento. |
| Confirmación de reserva | Retenida → comprometida/agendada; no disminuye otra vez el saldo. |
| Liberación | Retenida/comprometida → disponible si corresponde a política y conciliación. |
| Consumo | Comprometida → consumida por prestación validada. |
| Penalización | Comprometida → penalizada, según política autorizada. |
| Expiración | Unidades elegibles no usadas → expiradas. |
| Revocación | Unidades afectadas → revocadas, según devolución y estado. |
| Restitución/ajuste | Movimiento compensatorio autorizado, referenciado al original. |

El saldo es una proyección derivada de movimientos o una proyección materializada mantenida dentro de la misma transacción. Los registros históricos son append-only; una corrección no borra un consumo. La restitución puede reactivar una unidad o conceder otra según política, sin duplicar el valor original.

Por derecho, las unidades otorgadas más ajustes netos se reconcilian con unidades disponibles, retenidas, comprometidas y terminales (consumidas, penalizadas, expiradas o revocadas), sin doble contabilización. No se admiten saldos negativos, consumos dobles ni retenciones simultáneas de una misma unidad. Se utilizarán transacciones PostgreSQL, unicidad de operaciones y control de concurrencia; Redis es auxiliar. Se verifica el esquema real y las migraciones antes de afirmar que estas garantías están implementadas.

### 11.3. Invariantes de negocio

- Un pago/evento repetido no aumenta derechos; compras independientes conservan su historia.
- Consumir o expirar un acompañamiento no revoca el acceso al recurso principal.
- Una unidad no respalda dos reservas activas. Una reserva no se consume dos veces.
- Reprogramar conserva la unidad comprometida y evita doble ocupación definitiva.
- Revocaciones y devoluciones afectan solo líneas, componentes o unidades autorizadas.
- Cambios posteriores del catálogo no alteran la obligación adquirida.
- La expiración de unidades ya comprometidas, extensiones por falta de disponibilidad y orden de consumo entre derechos con condiciones diferentes se fijan mediante políticas explícitas antes del piloto; no se decide silenciosamente a favor de la plataforma.

## 12. Agenda transversal y prestación prepagada

Reservas es autoridad de la agenda y de la capacidad operativa. La disponibilidad se vinculará a la identidad del prestador físico, además de los recursos ofrecidos; la capacidad de una persona se comparte entre servicios y marcas. Para el MVP individual, la capacidad simultánea por prestador es uno.

El motor deberá contemplar intervalos de inicio y fin, duración, márgenes de preparación o desplazamiento cuando procedan, excepciones, bloqueos, zona horaria, horizonte de reserva y habilitación. Se almacenarán instantes inequívocos y se presentarán en la zona del usuario; `America/Bogota` es la referencia operativa inicial. Se propone una restricción PostgreSQL de exclusión de intervalos activos por prestador o un mecanismo transaccional equivalente probado bajo concurrencia. Los locks actuales por recurso/franja no bastan para esta garantía.

La reserva prepagada debe separar importe a cobrar ahora (cero) y valor económico de la prestación (puede ser positivo). No se clasificará como gratuita ni se activará otro pago o AccessGrant por agendar.

```yaml
cobertura_economica:
  tipo: derecho_previamente_adquirido
  derecho_codigo: DER-BC-001
  retencion_codigo: HOLD-001
  orden_origen: ORD-001
  linea_origen: LIN-001
  componente_origen: MENTORIA-IMPLEMENTACION
  importe_a_cobrar_cop: 0
  valor_atribuido_cop: 55000
  correlacion: COR-001
```

Valores y nombres ilustrativos. La evidencia de cobertura procede de una retención válida emitida por Formación mediante un contrato autenticado entre servicios. Nunca se acepta una declaración del cliente como prueba de derecho adquirido. El contrato verifica beneficiario, servicio, prestador autorizado, vigencia, cantidad, correlación y estado de la retención.

### 12.1. Flujo principal

```mermaid
sequenceDiagram
    actor U as Usuario
    participant F as Formación
    participant R as Reservas
    participant W as Wompi
    U->>F: Seleccionar oferta
    F->>R: Crear orden y snapshot autenticado
    R->>W: Crear pago
    W-->>R: Confirmación verificada
    R-->>F: Evento de adquisición por outbox
    F->>F: Activar acceso y derechos idempotentemente
    U->>F: Consultar y elegir encuentro
    F->>R: Consultar agenda del prestador
    R-->>F: Franjas disponibles
    F->>F: Retener unidad transaccionalmente
    F->>R: Crear reserva prepagada con correlación
    R->>R: Verificar retención y excluir solapamientos
    R-->>F: Reserva confirmada
    F->>F: Comprometer unidad y vincular expediente
    R-->>F: Prestación completada o incidencia
    F->>F: Consumir, penalizar o restituir según política
    F-->>R: Confirmación de resolución del derecho
    R->>R: Registrar prestación elegible para liquidación
    U->>F: Revisar acuerdos y aplicar conocimiento
```

### 12.2. Consistencia distribuida y compensaciones

Se adopta una Saga con persistencia local, inbox/outbox durables, correlación y compensaciones, no una transacción global ficticia.

| Situación | Resolución esperada |
|---|---|
| Falla antes de crear reserva | Liberar retención cuando se pruebe que no existe reserva válida. |
| Timeout con resultado desconocido | Mantener estado pendiente de reconciliación, consultar por correlación; no liberar automáticamente. |
| Reserva confirmada, respuesta perdida | Recuperar reserva existente y confirmar compromiso de la unidad sin duplicarla. |
| Retención expirada sin reserva | Liberar solo tras verificar ausencia o cancelación definitiva en Reservas. |
| Retención expirada y reserva existente | Reconciliar y conservar obligación; resolver excepcionalmente con compensación auditada. |
| Dos intentos para última unidad/franja | Admitir solo uno; el perdedor recibe conflicto recuperable. |
| Reprogramación | Mantener una unidad; confirmar nueva franja y sustituir anterior con procedimiento seguro y compensaciones. |
| Evento fuera de orden | Aplicar versión/transición autorizada; eventos obsoletos no revierten estados terminales. |
| Caída o reinicio de servicios | Recuperar pendientes desde almacenamiento durable y ejecutar reconciliación. |

Las operaciones con resultado ambiguo no deben quedarse indefinidamente sin atención: se definen límites operativos, alertas, cola de revisión y resolución manual auditada. No se habilitarán reservas offline sin un procedimiento que preserve estos invariantes.

## 13. Cancelación, reprogramación, inasistencia y devoluciones

Se separan los ciclos de adquisición, agenda y prestación. Los eventos legacy de cancelación/reembolso que revocan AccessGrant no se reutilizan indistintamente para una cancelación de encuentro prepagado. Toda transición exige autorización, trazabilidad y correlación con la política congelada.

| Evento | Derecho | Pago y prestación |
|---|---|---|
| Cancelación oportuna del usuario | Liberación según política | No equivale automáticamente a devolución monetaria. |
| Cancelación tardía | Liberación o penalización según política | Compensación si está autorizada. |
| Cancelación del especialista | Restitución/reprogramación | No se considera servicio realizado. |
| Reprogramación | Conserva compromiso sobre una unidad | Sin cobro adicional injustificado. |
| Inasistencia | Penalización o liberación según política | Liquidación solo si existe regla aprobada. |
| Encuentro realizado | Consumo idempotente | Prestación evaluable para liquidación. |
| Devolución parcial | Revoca/ajusta unidades identificadas | Ajuste monetario de líneas afectadas; conserva historia. |
| Devolución total | Revoca derechos afectados según resolución | Compensación financiera con trazabilidad. |

La anulación Wompi existente no constituye por sí sola capacidad de devolución parcial. Antes de la venta de paquetes se define un procedimiento de devolución parcial soportado por la pasarela o proceso alternativo lícito y auditado, con conciliación de dinero y unidades. No se simulará una devolución parcial anulando toda la transacción ni se borrarán prestaciones realizadas. Se establece gestión de disputas y de devoluciones sobre unidades retenidas, agendadas o ya prestadas; la resolución financiera y jurídica determina el ajuste, no un decremento automático indiscriminado.

## 14. Atribución económica y liquidación

Se preserva el motor de liquidaciones mensuales de Reservas y se introduce una dimensión de líneas económicas por componente y prestación. El autor del recurso, el aliado comercial, el prestador físico y el Hub pueden ser actores distintos. Las comisiones y bases pactadas se conservan en snapshots; no se recalculan ventas anteriores con la tasa comercial vigente.

La compra anticipada crea una obligación de prestación futura; el encuentro agendado compromete capacidad, pero no se considera prestación realizada. Se propone que la sesión efectivamente realizada y validada sea elegible para liquidación, con reglas explícitas para cancelaciones, inasistencias, restituciones y disputas. La mera condición `confirmada` no habilita por sí sola liquidación de una sesión prepagada.

Cada línea liquidable debe referenciar orden, línea/componente, prestación, prestador, beneficiario económico (aliado u otro sujeto autorizado), valor asignado, moneda, tasa/base de comisión, estado, ajustes y período. La unicidad evita liquidar dos veces una prestación; las liquidaciones pagadas no se reescriben: se utilizan ajustes en un período posterior, según política. No se cuenta como nuevo ingreso el valor atribuido a una reserva ya pagada.

Ejemplo ilustrativo: guía COP 35.000 + tres sesiones de COP 60.000 = COP 215.000 adquiridos. Si una sesión se realiza y la comisión pactada fuese 15%, el valor de esa prestación sería COP 60.000, la comisión COP 9.000 y el neto COP 51.000 antes de impuestos y otros ajustes. Las dos restantes representan prestaciones pendientes por COP 120.000. No es una política contable, fiscal ni comercial aprobada.

Antes del piloto se decide y documenta asignación de descuentos y redondeos, remuneración por preparación/seguimiento, atribución entre actores, comisiones, gastos, impuestos, compensaciones, tratamiento de expiraciones, devoluciones y momento de liquidación. Se diferencian liquidación operativa, reconocimiento contable e ingreso tributario.

## 15. Contratos bilaterales y versionamiento de eventos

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

### 15.1. Identidad e idempotencia

No se reemplaza sin migración el esquema legacy de deduplicación. Para KH-11, la identidad de adquisición debe incorporar referencia estable de orden, línea, componente, beneficiario y tipo de derecho; las unidades tienen identidad o asignación inequívoca. Los eventos de operación incorporan identidad de agregado, operación, versión y correlación. Un reintento de la misma operación produce la misma identidad; dos líneas del mismo recurso no deben colisionar. Las restricciones UNIQUE y las transacciones se comprueban en base de datos.

### 15.2. Familias de eventos propuestas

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

## 16. Modelo pedagógico y aplicación del conocimiento

El acompañamiento facilita el aprendizaje y la aplicación, no sustituye la autonomía del usuario, la experimentación ni la responsabilidad profesional. Su ciclo mínimo es contextualización, preparación, interacción, cierre con acuerdos, aplicación autónoma y seguimiento.

El expediente registra identificador, referencia a reserva, beneficiario, especialista, recurso y versión, objetivo, contexto, preparación, fecha/duración, resultado, recomendaciones, acuerdos, acciones, evidencias autorizadas y proyecto/hito opcional. Puede reutilizar proyectos y entregas prácticas cuando sus ACL y semántica lo permitan. El seguimiento permite revisar obstáculos y adaptar acciones sin obligar a comprar sesiones adicionales.

Se distinguen asistencia, participación, comprensión, aplicación, resultado y competencia demostrada. La sesión consumida no equivale a competencia ni habilita automáticamente un certificado; una evaluación exige criterios y evidencias apropiados.

**Hipótesis experimental:** el acompañamiento contextualizado asociado a recursos instrumentales puede mejorar la transferencia a la práctica y la resolución de obstáculos frente al uso exclusivamente autónomo. Es una hipótesis a evaluar, no una garantía de eficacia. El diseño pedagógico recogerá referencias primarias y prácticas reconocidas por subtipo, criterios de alcance y calidad, y método de validación.

Indicadores iniciales: tiempo hasta primera franja disponible, realización, pertinencia, acciones ejecutadas, evidencia de transferencia, autonomía, seguimiento voluntario a 30/60/90 días, costo y margen de prestación. Se registrarán contexto, sesgos de selección, limitaciones y evidencia de evaluación; se evitará presentar comparaciones observacionales como prueba causal.

## 17. Experiencia de usuario y especialista

**Catálogo público:** búsqueda por necesidad, tema, especialidad, subtipo, modalidad y marca. Las fichas muestran alcance, metodología, especialista(s), duración, cantidad, vigencia, condiciones, precio total y qué se incluye. Las alternativas de acompañamiento se muestran sin impedir adquisición autónoma; los extras son opt-in.

**Ficha de recurso:** separar acceso/licencia/descarga de la compra de acompañamiento. Un usuario con AccessGrant activo puede contratar nuevas sesiones. El panel de acceso no debe ocultar CTA de servicios por poseer el contenido.

**Mi Acompañamiento:** sección dentro de Mi Aprendizaje, integrada con agenda, biblioteca y proyectos. Presenta saldo por adquisición y vigencia, unidades comprometidas, consumidas, próximas sesiones, historial, reprogramación/cancelación, acceso virtual autorizado, acuerdos, acciones y adquisición adicional. Los estados pendientes de conciliación se muestran sin prometer disponibilidad que no esté confirmada.

**Especialista:** reutilizar Studio y portal de aliados; el acceso se concede por habilitación, asignación y ámbito. Puede consultar agenda, objetivos autorizados, materiales, encuentros, acuerdos y seguimiento. Reservas conserva gestión financiera y liquidaciones. Las notificaciones no exponen contenido confidencial.

## 18. Elegibilidad y gobernanza de publicación

Se extiende `release_readiness` con reglas específicas de servicio y componentes, manteniendo las reglas legacy de cursos, descargables y eventos. Para publicar y habilitar una oferta pagada de acompañamiento se requiere al menos:

- Recurso y versión metodológica publicados y aprobados, alcance y límites definidos.
- Oferta disponible con componentes tipados, SKU no ambiguo, snapshot y condiciones comerciales validados.
- Al menos un especialista habilitado y prestador operativo vinculado, con servicio/agenda configurados.
- Capacidad real de prestación dentro de las condiciones ofertadas, incluyendo estrategia de control de ventas si no existe capacidad suficiente.
- Contratos de pago, agenda y derechos operativos y conciliables.
- Políticas de datos, cancelación, devolución, inasistencia y liquidación aprobadas.
- Gate del piloto y feature flag habilitados por responsable autorizado.

La disponibilidad de una franja concreta no es garantía de disponibilidad futura: se informa antes de comprar y se controla la obligación pendiente. Si un servicio se suspende, se bloquean nuevas ventas, sin desatender derechos ya adquiridos. Los recursos existentes mantienen su elegibilidad original; el cambio no debe ocultar fichas o activar servicios en masa.

## 19. Seguridad, privacidad, ética y normativa

Se preservan las reglas de aislamiento multimarca, autorización server-side, identidad estable y evidencia privada de ADR-001 a ADR-008. La pertenencia a una marca o rol de aliado no autoriza acceso a todos los expedientes. Se exige asignación vigente, propósito y autorización granular; la evidencia puede compartirse por tiempo y alcance limitados.

| Información | Beneficiario | Especialista asignado | Operador comercial |
|---|---|---|---|
| Reserva y datos operativos | Propios | Necesarios para prestar | Según rol |
| Saldo de derechos | Propio | Solo cobertura necesaria | Según rol |
| Objetivos/acuerdos compartidos | Propios | Asignación vigente | No, salvo base y finalidad específica |
| Evidencias | Propias y autorizadas | Solo las autorizadas | No por defecto |
| Historial completo | Propio | No por defecto | No por defecto |
| Notas privadas | Según régimen y política aprobada | Restringidas | No |
| Pago/liquidación | Propios | Propios o ámbito autorizado | Según rol |

Controles: mínimo privilegio, verificación de propiedad de cada objeto, auditoría de cambios sensibles, protección de activos privados, segregación de notas, minimización de payloads, retención proporcional, mecanismos para derechos del titular, manejo de incidentes y revocación de autorizaciones futuras. No se graban encuentros automáticamente ni se incorporan notas confidenciales a RAG o entrenamiento de IA por defecto. Una grabación futura requerirá evaluación específica y consentimiento separado cuando proceda. Casos públicos únicamente con autorización y tratamiento adecuado de datos identificables.

### 19.1. Referencias normativas y metodológicas iniciales

- Colombia, Ley 1581 de 2012 y reglamentación aplicable: protección de datos personales.
- Colombia, Ley 1480 de 2011 y Ley 2439 de 2024: protección al consumidor y comercio electrónico, información, retracto, reversión/devolución cuando procedan.
- Requisitos de ejercicio profesional según materia (p. ej., servicios técnicos regulados): verificación específica por subtipo.
- International Coaching Federation, Código de Ética: referencia voluntaria para coaching, acuerdos, límites, conflictos y confidencialidad; no implica certificación de Iwagé.
- Modelo interno de Misiones Vivas, competencias y evaluación; literatura sobre transferencia de aprendizaje y apoyo contextual.

Estas referencias provienen de KH-11.0 y no constituyen una revisión jurídica o bibliográfica exhaustiva ni una declaración de conformidad. Antes de venta real, se documentarán fuentes oficiales vigentes, alcance, obligaciones por actor, bases de tratamiento, términos y políticas; se obtendrá validación jurídica y metodológica según corresponda. No se aprueban cláusulas de no devolución absolutas ni servicios profesionales para los que no exista habilitación exigible.

## 20. Alternativas consideradas

| Alternativa | Evaluación | Decisión propuesta |
|---|---|---|
| Representar todo como taller/evento | Reutiliza ediciones, pero confunde asistencia colectiva con prestación personalizada y saldo. | Rechazar como modelo general; reutilizar para casos apropiados. |
| Atributo de otro recurso | Rápido, pero duplica servicios y limita identidad, versionamiento y venta autónoma. | Rechazar como modelo exclusivo. |
| Aplicación independiente | Duplica identidad, comercio, agenda y gobernanza; fragmenta experiencia. | Rechazar. |
| Ledger genérico en Reservas desde el inicio | Potencial reutilización multisectorial; amplía alcance y migraciones antes de validar KH-11. | Diferir evaluación a ADR posterior; conservar ledger en Formación. |
| Modelo híbrido integrado | Reutiliza infraestructura y permite composición; exige contratos, concurrencia y conciliación. | Adoptar como propuesta. |

## 21. Consecuencias y riesgos

Beneficios: ampliación de la transferencia de conocimiento, nuevas formas de adquisición, participación económica de especialistas, trazabilidad de obligaciones, preparación de rutas y menor duplicación de sistemas.

Costos: coordinación distribuida, capacidad humana limitada, complejidad de snapshots, derechos y liquidaciones, atención a disputas y nuevas exigencias de seguridad/curaduría.

| Riesgo | Prioridad | Mitigación obligatoria |
|---|---|---|
| Colisión de SKU o activación con precio incorrecto | P0 | Identidades inequívocas, snapshot y reconciliación de montos. |
| Doble consumo o doble reserva | P0 | Transacciones, unicidad, exclusión de intervalos y pruebas concurrentes. |
| Pérdida/duplicación de eventos | P0 | Inbox/outbox durables, correlación, deduplicación, reconciliación. |
| Venta sin capacidad o suspensión | P0 | Readiness, límites de venta, manejo de derechos pendientes. |
| Fuga de información | P0 | ACL por asignación, aislamiento multimarca y minimización. |
| Devolución o liquidación incorrecta | P0 | Atribución por unidad, política aprobada, compensaciones. |
| Regresiones y migraciones | P0 | Staging, feature flags, migraciones aditivas y pruebas legacy. |
| Dependencia de videoconferencia | P1 | Contrato desacoplado, acceso autorizado y alternativa operativa. |
| Complejidad prematura de rutas/servicios externos | P1 | Limitar MVP; extensibilidad sin implementación anticipada. |

## 22. Alcance de primera liberación y no objetivos

**Incluido:** acompañamientos individuales virtuales; catálogo y versión; especialistas curados; adquisición autónoma, incluida y posterior; paquetes preconfigurados; snapshots persistentes; derechos y ledger; agenda transversal; agendamiento posterior sin segundo cobro; cancelación/reprogramación/inasistencia; consumo y acuerdos básicos; historial; liquidación por prestación y procedimiento de devolución autorizado; privacidad, auditoría y reconciliación.

**Diferido:** marketplace abierto; suscripciones recurrentes; grupos y equipos avanzados; visitas de campo operativas; selección algorítmica; tarifas dinámicas; carrito de personalización complejo; revisión asíncrona avanzada; grabación/transcripción automática; agentes IA como sustitutos autónomos; orquestador completo de rutas y Misiones Vivas; derechos condicionados automáticamente a hitos; generalización del ledger a otros proyectos.

La taxonomía puede representar modalidades diferidas, pero no permite venderlas hasta que exista capacidad operativa aprobada. El alcance individual virtual y COP son decisiones de MVP propuestas, no restricciones permanentes del modelo.

## 23. Plan de implementación — KH-11 (secuencia propuesta)

Se conserva la denominación KH-11.0/0-R para reconciliación. La siguiente secuencia ajusta la numeración provisional del ADR v0.1.0 y solo se incorpora al roadmap tras aprobación.

| Bloque | Entregable y dependencias |
|---|---|
| KH-11.0 / 0-R | Auditoría bilateral, ADR revisado, inventario real pendiente y gate de entrada. |
| KH-11.1 | Taxonomía, definición canónica, versionamiento, gobierno y contratos de extensión. Depende de aprobación de entrada. |
| KH-11.2 | Identidad comercial, componentes y snapshots; resolver brechas H-01/H-02/H-08/H-10/H-11. |
| KH-11.3 | Especialistas y habilitaciones, productor–aliado–prestador, permisos y competencias. |
| KH-11.4 | Derechos y ledger, activación/revocación, idempotencia, saldo y concurrencia. Depende de 11.2. |
| KH-11.5 | Agenda transversal, cobertura prepagada, Saga, compensación y reprogramación. Depende de 11.3 y 11.4. |
| KH-11.6 | Catálogo, fichas, ofertas y checkout visible. Depende de fundamentos comerciales y operativos. |
| KH-11.7 | Mi Acompañamiento: saldo, agenda, historial y compra adicional. |
| KH-11.8 | Studio/portal y expediente: preparación, prestación, acuerdos y evidencias. |
| KH-11.9 | Liquidaciones, devoluciones y atribución económica. Diseño y controles transversales desde 11.2. |
| KH-11.10 | Pruebas bilaterales, seguridad, regresión y piloto controlado. Pruebas continuas desde cada bloque. |
| KH-11.11 | Contratos de extensibilidad para rutas/Misiones Vivas y reconocimiento de derechos previos. |

Seguridad, auditoría, migración y liquidación no se dejan para el último bloque. Cada entrega documenta cambios, pruebas, compatibilidad y evidencias. No se presume autorización automática para iniciar 11.1.

### 23.1. Documentación derivada

Se propone `docs/kh-11/` con `README.md`, inventario AS-IS, modelo TO-BE, especificación funcional, modelo pedagógico, modelo comercial, contratos API/eventos, experiencia de usuario y especialista, gobernanza/seguridad, marco normativo, migración/rollback/pruebas, `BACKLOG-KH-11-DETALLADO.md`, `GATE-ENTRADA-KH11.md`, `GATE-KH-11-EVIDENCIAS.md` y `CHANGELOG.md`. Los nombres se reconcilian con la convención real del repositorio.

## 24. Gates de entrada, implementación y liberación

### 24.1. Estado al 5 de diciembre de 2026

**GO condicionado exclusivamente para diseño detallado en staging.** La revisión directa de ambos repositorios, análisis de comercio, disponibilidad, pagos/outbox y liquidaciones están documentados. Las decisiones y contratos de este ADR permanecen propuestos. No se autorizan cambios estructurales, migraciones o despliegues sin aprobación y evidencia de entrada.

- [x] Código versionado de ambos repositorios identificado y revisado estáticamente.
- [x] Brechas P0 y decisiones propuestas registradas.
- [x] Modelo conceptual y secuencia de trabajo propuestos.
- [ ] Inventario de estado efectivo del servidor, commits, imágenes, cambios locales y restricciones DB; proteger trabajo no versionado.
- [ ] Reconciliar contratos detallados y esquema físico; revisar diferencias contra esta línea base.
- [ ] Aprobar ADR-009 v0.2.0 y responsables de ambos sistemas; decidir numeración del roadmap.
- [ ] Aprobar políticas de prestación, cancelación, expiración, devolución, privacidad y liquidación; establecer responsables y fechas de cierre.
- [ ] Revalidar piloto anterior conforme al informe del 4 de diciembre: compra–activación–revocación, cupo/check-in, horas y aforo, trazabilidad de despliegue; resolver bloqueantes relevantes.
- [ ] Preparar staging, feature flags, migración aditiva, rollback y datos de prueba sin secretos.

### 24.2. Pruebas mínimas de aceptación (no ejecutadas en esta auditoría)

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

### 24.3. Migración y liberación

Aplicar cambios aditivos, inventariar identificadores legacy y dependencias, migrar/backfill de forma verificable cuando corresponda, mantener versión antigua de eventos durante transición y definir rollback. No sobrescribir snapshots históricos ni reconstruirlos como si fueran originales; identificar registros legacy incompletos y su tratamiento. Feature flags separan publicación, checkout, activación y agenda; deshabilitar ventas nuevas no debe impedir prestar obligaciones existentes. Ensayar recuperación y conciliación antes de activar un piloto pequeño con especialistas validados. Producción requiere gate de liberación independiente y autorización expresa.

## 25. Decisiones pendientes y extensibilidad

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

## 26. Fuentes arquitectónicas y evidencia reproducible

### 26.1. Formación — commit `176b7f327b0906fd0a9d72d39b9876f53d987b95`

- [Repositorio y árbol](https://github.com/Camilosal/app_formacion/tree/176b7f327b0906fd0a9d72d39b9876f53d987b95).
- [Sincronización e identidad comercial, líneas 93–132](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/src/lib/reservas-sync.ts#L93-L132) y [payload de sincronización, líneas 198–262](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/src/lib/reservas-sync.ts#L198-L262).
- [Checkout, snapshot y órdenes, líneas 220–250](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/src/pages/api/checkout/iniciar.ts#L220-L250).
- [Controlador de concesiones: lista de recursos](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L275-L307) y [validación de monto, líneas 452–477](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L452-L477).
- [Clasificación de agendamiento](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/src/lib/kh-events-core.mjs#L107-L138).
- [Release readiness](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/src/lib/kh-domain-core.mjs#L226-L290).
- [Panel de acceso y oferta principal](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/src/components/recurso/ResourceAccessPanel.astro#L12-L41).
- [Contratos API vigentes](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/docs/kh-00/CONTRATOS-API-VIGENTES.md).
- [Modelo de Misiones Vivas](https://github.com/Camilosal/app_formacion/blob/main/docs/kh-ped-01/03-modelo-misiones-vivas.md).
- [Seguimiento de puesta en marcha, 2026-12-04](https://github.com/Camilosal/app_formacion/blob/176b7f327b0906fd0a9d72d39b9876f53d987b95/docs/SEGUIMIENTO-PUESTA-EN-MARCHA-2026-12-04.md).
- Plan Maestro, White Paper Maestro, roadmap, vocabulario y estados, ADR-001 a ADR-008 y documentos pedagógicos KH-PED-01: referencias internas de continuidad; contrastar sus versiones vigentes al incorporar el ADR.

### 26.2. Reservas — commit `663a82d453acd92f88fde7f4ae9ace4a480b5ad7`

- [Repositorio y árbol](https://github.com/Camilosal/Portal-Reservas/tree/663a82d453acd92f88fde7f4ae9ace4a480b5ad7).
- [Esquema de recurso reservable](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/strapi/src/api/recurso-reservable/content-types/recurso-reservable/schema.json) y [esquema de reserva](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/strapi/src/api/reserva/content-types/reserva/schema.json).
- [Sincronización por origen y slug](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/admin/recursos/sync.ts#L14-L111).
- [Creación de órdenes y persistencia de líneas](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/ordenes/index.ts#L443-L499).
- [Creación de reservas: campos receptores](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/reservas/index.ts#L20-L36) y [estados y pago](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/reservas/index.ts#L283-L380).
- [Webhook Wompi: importes y dispatch por línea](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/pagos/webhook.ts#L277-L318).
- [Constructor de eventos para Formación](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/lib/formacion-outbox-core.mjs#L85-L126).
- [Motor de disponibilidad](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/lib/disponibilidad.ts) y [calendario de aliados](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/portal/recursos/%5Bid%5D/calendario.ts).
- [Cambios administrativos de estado](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/admin/reservas/%5Bid%5D/estado.ts), [cancelación del cliente](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/portal/reservas/%5Bcodigo%5D/cancelar.ts) y [reembolso de pago](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/admin/pagos/%5Bid%5D/reembolsar.ts).
- [Cálculo de liquidaciones](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/lib/liquidaciones-core.mjs) y [generación administrativa](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/admin/liquidaciones/index.ts#L45-L108).
- [Roles de aliados](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/lib/roles-aliado.mjs) y [SSO Formación](https://github.com/Camilosal/Portal-Reservas/blob/663a82d453acd92f88fde7f4ae9ace4a480b5ad7/src/pages/api/portal/sso-formacion.ts).
- Pruebas existentes identificadas, no ejecutadas en esta revisión: `tests/kh06-shared-availability.test.mjs`, `tests/kh09-aliados-liquidaciones.test.mjs`, `tests/formacion-outbox-kh03.test.mjs`, pruebas de concurrencia e idempotencia de pagos. En Formación: `tests/kh03-domain-and-outbox.test.mjs`, `tests/kh06-events-agenda-checkin.test.mjs`.

## 27. Declaración de decisión y aprobación

Iwagé Conocimiento propone incorporar el acompañamiento especializado como capacidad transversal para transformar conocimiento adquirido en conocimiento aplicado, reutilizando Formación y Portal-Reservas. El modelo separa recurso, oferta, servicio, identidad de prestador, acceso, derecho consumible, agenda, prestación y atribución económica. Garantiza composibilidad futura mediante identidades estables, contratos explícitos, trazabilidad y control de concurrencia, sin adelantar la fase 2.

**Estado:** propuesto, pendiente de aprobación. **Gate:** GO condicionado para diseño detallado en staging; no autoriza implementación estructural ni producción. **Siguiente entregable:** documentación de entrada y especificación bilateral detallada, verificación de entorno efectivo y aprobación de políticas y ADR antes de KH-11.1.

| Aprobación requerida | Estado |
|---|---|
| Responsable de proyecto | Pendiente |
| Responsables técnicos de Formación y Reservas | Pendiente |
| Responsables pedagógico, comercial y de privacidad | Pendiente, según alcance |
| Validación jurídica/contable aplicable a venta real | Pendiente |

## 28. Historial de versiones

| Versión | Fecha | Descripción |
|---|---|---|
| 0.1.0 | 2026-12-05 | Propuesta inicial del modelo híbrido de acompañamiento especializado. |
| 0.2.0 | 2026-12-05 | Consolidación de KH-11.0 y KH-11.0-R tras revisión bilateral; D-KH11-01 a D-KH11-14, SKU/servicio, snapshot, ledger independiente, prestador y agenda transversal, cobertura prepagada, Saga, devoluciones, liquidación por prestación, backlog, riesgos y gates. |
