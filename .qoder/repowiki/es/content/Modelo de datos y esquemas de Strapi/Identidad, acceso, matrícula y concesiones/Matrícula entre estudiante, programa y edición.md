# Matrícula entre estudiante, programa y edición

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [matricula.ts](file://strapi/src/api/matricula/controllers/matricula.ts)
- [custom-matricula.ts](file://strapi/src/api/matricula/routes/custom-matricula.ts)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [manual.ts](file://src/pages/api/operacion/matriculas/manual.ts)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [VOCABULARIO-Y-ESTADOS.md](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

La matrícula es el vínculo temporal o permanente que une a un estudiante con un programa y, opcionalmente, con una edición o cohorte específica. Además de establecer acceso, registra el origen de la activación, las fechas relevantes, el estado actual y el progreso acumulado. El modelo no es solo un permiso: también es el eje alrededor del cual se agrupan los progresos por lección, las entregas prácticas, los certificados y las concesiones de acceso independientes.

El sistema tiene dos planos claramente separados:

- Un BFF Astro 7 en servidor (SSR) que sirve el portal y expone los endpoints de aula, integraciones y operación.
- Un Strapi 5 sobre PostgreSQL que almacena los content-types y ejecuta la lógica transaccional de matrícula.

La matrícula puede provenir de inscripción gratuita, pago mediante reservas, suscripción institucional, código de bono o activación manual desde operación. Cada origen termina normalizándose en un evento interno que activa o revoca la matrícula y, cuando corresponde, emite notificaciones y correos de bienvenida.

## Estructura del proyecto

La documentación se centra en tres capas:

| Capa | Responsabilidad | Archivos clave |
|---|---|---|
| Portal BFF Astro | Recibe solicitudes HTTP, valida entrada, firma HMAC cuando aplica y delega en Strapi | `src/pages/api/aula/inscribir-gratis.ts`, `src/pages/api/integrations/reservas/enrollment.ts`, `src/pages/api/operacion/matriculas/manual.ts` |
| Lógica de dominio BFF | Resuelve recursos, ofertas, ediciones, cupos, clientes de reservas y eventos de concesión | `src/lib/free-acquisition-handler.ts`, `src/lib/reservas-grant-handler.ts` |
| Modelo Strapi | Define matrícula, progreso por lección, edición de cohorte, estudiante y concesión de acceso | `strapi/src/api/matricula/**`, `strapi/src/api/progreso-leccion/**`, `strapi/src/api/edicion-cohorte/**`, `strapi/src/api/concesion-acceso/**` |

```mermaid
graph TB
Cliente["Cliente o sistema externo"] --> AulaGratis["Endpoint aula/inscribir-gratis"]
Cliente --> IntegracionReservas["Endpoint integrations/reservas/enrollment"]
Operador["Operador autorizado"] --> ManualMatricula["Endpoint operacion/matriculas/manual"]
AulaGratis --> HandlerGratis["Manejador de adquisición gratuita"]
IntegracionReservas --> HandlerReservas["Manejador de webhook de reservas"]
ManualMatricula --> AccionManual["Acción administrativa de matrícula"]
HandlerGratis --> StrapiEventos["Strapi: concesiones-acceso/procesar-evento"]
HandlerReservas --> StrapiEventos
AccionManual --> StrapiEventos
StrapiEventos --> ControladorMatricula["Controlador matricula.activarDesdeEvento"]
ControladorMatricula --> BaseDatos["PostgreSQL vía Strapi"]
```

**Fuentes del diagrama**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [manual.ts:8-81](file://src/pages/api/operacion/matriculas/manual.ts#L8-L81)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)
- [matricula.ts:32-284](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L284)

**Fuentes de sección**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)

## Componentes principales

### Modelo de matrícula

La matrícula vincula:

- Estudiante.
- Programa.
- Edición o cohorte, opcional.
- Estado de aprendizaje.
- Origen de activación.
- Progreso acumulado.
- Relaciones con progreso por lección, entregas, certificado y concesiones de acceso.

Los campos más importantes son:

| Campo | Tipo | Significado operativo |
|---|---|---|
| `codigo` | string único | Identificador legible de matrícula. |
| `estudiante` | relación manyToOne | Persona inscrita. |
| `programa` | relación manyToOne | Programa educativo al que pertenece la matrícula. |
| `edicion` | relación manyToOne | Cohorte o edición específica; puede ser nulo para recursos sin edición obligatoria. |
| `estado` | enumeración | `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada`, `en_revision`. |
| `origen_activacion` | enumeración | `gratis`, `pago_reservas`, `suscripcion_iwagranja`, `codigo_bono`, `beca_admin`. |
| `referencia_externa` | string | Código de reserva, bono u otro identificador del sistema externo. |
| `progreso_pct` | entero 0 a 100 | Porcentaje acumulado de la matrícula. |
| `asistencia_confirmada_at` | datetime | Marca temporal de asistencia confirmada. |
| `completada_at` | datetime | Marca temporal de finalización. |
| `qr_token` | string único | Token asociado a QR de asistencia o verificación. |
| `metadata` | json | Campo extensible para datos adicionales. |
| `progresos` | relación oneToMany | Registros de progreso por lección. |
| `entregas` | relación oneToMany | Entregas prácticas vinculadas a la matrícula. |
| `certificado` | relación oneToOne | Certificado emitido, si existe. |
| `concesiones` | relación oneToMany | Derechos de acceso independientes asociados a la matrícula. |

**Fuentes de sección**
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

### Relación con progreso por lección

Cada registro de progreso pertenece a una matrícula y a una lección. El estado del progreso indica si la lección no ha iniciado, está en progreso o está completada. Los campos de checklist, puntaje de quiz, tiempo y fecha de completado son específicos del avance por lección, no de la matrícula completa.

Esto significa que:

- La matrícula puede estar `expirada` o `revocada`.
- El progreso por lección puede seguir existiendo como evidencia histórica.
- El acceso al aula depende del estado vigente de la concesión y de la política de versión, no únicamente de la existencia de un registro de progreso.

**Fuentes de sección**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)

### Relación con edición de cohorte

La edición define fechas, cupo máximo, instructor, ubicación o URL, modalidad, tipo de evento y estado comercial. Cuando una matrícula apunta a una edición, esa referencia permite:

- Validar cupos antes de inscribir.
- Vincular asistencia y QR.
- Diferenciar matrículas del mismo programa pero de cohortes distintas.
- Evaluar disponibilidad según el estado de la edición.

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

### Relación con concesión de acceso

La concesión de acceso es el derecho efectivo e independiente de acceso. Puede existir sin matrícula, pero una matrícula puede estar respaldada por múltiples concesiones. Los estados canónicos de concesión son:

| Estado Strapi | Estado API | Autoriza descarga privada | Autoriza aula |
|---|---|---|---|
| `pendiente` | `pending` | No | No |
| `activo` | `active` | Sí | Sí |
| `expirado` | `expired` | No | No |
| `suspendido` | `suspended` | No | No |
| `revocado` | `revoked` | No | No |

La concesión congela información crítica como `subject_key`, `version_inicial`, `version_scope`, `licencia_snapshot`, `otorgado_at` y `expira_at`. Eso hace que la reutilización de `subject_key` sea delicada: no debe interpretarse como identidad única de estudiante ni como permiso eterno.

**Fuentes de sección**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [VOCABULARIO-Y-ESTADOS.md:57-83](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md#L57-L83)

## Vista general de la arquitectura

```mermaid
erDiagram
ESTUDIANTE ||--o{ MATRICULA : "tiene"
PROGRAMA ||--o{ MATRICULA : "recibe"
EDICION_COHORTE ||--o{ MATRICULA : "contiene"
MATRICULA ||--o{ PROGRESO_LECCION : "genera"
MATRICULA ||--o{ ENTREGA_PRACTICA : "agrupa"
MATRICULA ||--o| CERTIFICADO : "puede emitir"
MATRICULA ||--o{ CONCESION_ACCESO : "respalda"
CONCESION_ACCESO }o--|| ESTUDIANTE : "pertenece_a"
CONCESION_ACCESO }o--|| RECURSO_CONOCIMIENTO : "cubre"
CONCESION_ACCESO }o--|| OFERTA_COMERCIAL : "deriva_de"
CONCESION_ACCESO }o--|| VERSION_RECURSO : "congela"
CONCESION_ACCESO }o--|| EDICION_COHORTE : "puede_apuntar_a"
```

**Fuentes del diagrama**
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Análisis detallado de componentes

### Endpoint `api/aula/inscribir-gratis.ts`

Este endpoint es la puerta pública para inscripciones gratuitas. Su responsabilidad principal es delegar en el manejador de adquisición gratuita.

#### Flujo general

```mermaid
sequenceDiagram
participant Navegador as "Navegador del estudiante"
participant AulaApi as "api/aula/inscribir-gratis"
participant GratisHandler as "handleFreeAcquisition"
participant Reservas as "Servicio de reservas"
participant Strapi as "Strapi : concesiones-acceso/procesar-evento"
participant Correo as "Correo de bienvenida"
Navegador->>AulaApi : POST con recursoSlug, programaSlug, email, nombre
AulaApi->>GratisHandler : Delegar solicitud
GratisHandler->>GratisHandler : Validar JSON, email y nombre
GratisHandler->>GratisHandler : Cargar bundle y oferta gratuita
GratisHandler->>GratisHandler : Validar edición abierta y cupos
GratisHandler->>Reservas : Asegurar cliente y reservar franja si aplica
GratisHandler->>Strapi : Procesar evento grant.activated
Strapi-->>GratisHandler : Resultado con matrícula o revisión
GratisHandler->>Correo : Enviar enlace mágico y correo de bienvenida
GratisHandler-->>Navegador : Respuesta con matrícula, QR o verificación requerida
```

**Fuentes del diagrama**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

#### Parámetros esperados

| Parámetro | Tipo esperado | Comportamiento |
|---|---|---|
| `recursoSlug` | string | Obligatorio si no se envía `programaSlug`. |
| `programaSlug` | string | Obligatorio si no se envía `recursoSlug`. |
| `offerCode` | string | Código de oferta; si no se envía, se prefiere oferta gratuita. |
| `edicionCodigo` | string | Código de edición; debe estar abierto o en curso. |
| `disponibilidadId` | string | Franja reservada; opcional. |
| `email` | string | Se normaliza a minúsculas y se valida formato. |
| `nombre` | string | Mínimo dos caracteres. |
| `telefono` | string | Opcional. |

#### Estados válidos y respuestas

| Condición | Código | Mensaje operativo |
|---|---|---|
| JSON inválido | 400 | Error de parseo. |
| Falta `recursoSlug` y `programaSlug` | 400 | Al menos uno es obligatorio. |
| Nombre menor a dos caracteres | 400 | Error de validación de nombre. |
| Email inválido | 400 | Error de validación de correo. |
| Recurso no encontrado | 404 | Recurso no disponible. |
| Oferta requiere pago | 409 | Debe iniciar checkout. |
| Recurso no cumple condiciones de publicación | 409 | Bloqueadores visibles. |
| Preventa deshabilitada | 409 | No admitido en V1. |
| Edición no abierta | 409 | Sin edición válida. |
| Cupo lleno | 409 | Sin cupos activos. |
| Revisión requerida | 409 | Verificación manual o de identidad. |
| Éxito con sesión activa | 200 | Devuelve matrícula, QR y enlaces. |
| Éxito sin sesión | 200 | Indica verificación requerida y envía correo. |

#### Idempotencia

La idempotencia real no reside en este endpoint, sino en el proceso interno de Strapi. El endpoint construye un `eventId` con email, recurso, oferta y edición, y luego delega en `concesiones-acceso/procesar-evento`. Si el mismo evento ya fue procesado, el controlador de matrícula devuelve duplicado sin crear otra matrícula.

#### Errores esperados

- Entrada inválida.
- Recurso no publicado o no disponible.
- Oferta no gratuita.
- Edición cerrada o llena.
- Servicio de reservas no disponible.
- Evento ya procesado.
- Revisión manual.
- Error interno del servicio.

**Fuentes de sección**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Endpoint `api/integrations/reservas/enrollment.ts`

Este endpoint recibe webhooks firmados desde el sistema de reservas. Su función es verificar la firma HMAC, normalizar el origen y delegar en el mismo proceso interno de concesión y matrícula.

#### Flujo de autenticación y procesamiento

```mermaid
flowchart TD
Inicio["Recibir webhook de reservas"] --> LeerCabeceras["Leer timestamp y firma"]
LeerCabeceras --> VerificarHMAC{"Firma válida?"}
VerificarHMAC --> |No| Rechazar["401 unauthorized"]
VerificarHMAC --> |Sí| ParsearJSON["Parsear cuerpo"]
ParsearJSON --> ValidarJSON{"JSON válido?"}
ValidarJSON --> |No| Invalido["400 invalid_json"]
ValidarJSON --> |Sí| NormalizarOrigen["Normalizar origen"]
NormalizarOrigen --> ProcesarEvento["Strapi: concesiones-acceso/procesar-evento"]
ProcesarEvento --> EmitirCorreo{"Éxito, no duplicado y matrícula activa?"}
EmitirCorreo --> |Sí| EnviarBienvenida["Enviar enlace mágico y correo"]
EmitirCorreo --> |No| SaltarCorreo["No enviar correo"]
EnviarBienvenida --> Notificar["Notificar evento de matrícula"]
SaltarCorreo --> Notificar
Notificar --> Respuesta["Respuesta con estado de matrícula"]
```

**Fuentes del diagrama**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)

#### Parámetros esperados

El webhook espera un cuerpo JSON con al menos:

| Campo | Propósito |
|---|---|
| `eventId` | Clave de deduplicación del evento. |
| `eventType` | Tipo de evento de concesión. |
| `origen` | Origen del evento; se normaliza a `reservas` si no es explícito. |
| `cliente.email` | Correo del estudiante. |
| `cliente.nombre` | Nombre del estudiante. |
| `programaSlug` o `recursoSlug` | Identificador del programa o recurso. |
| `oferta` u `offerCode` | Código de oferta. |
| `edicionCodigo` | Código de edición, si aplica. |
| `reference` | Referencia externa, como código de reserva. |

#### Estados válidos y respuestas

| Condición | Código | Comportamiento |
|---|---|---|
| Firma HMAC inválida | 401 | Rechazo inmediato. |
| JSON inválido | 400 | Error de parseo. |
| Upstream de Strapi fallido | 503 | Error genérico de integración. |
| Evento duplicado | 200 | Devuelve duplicado sin nueva matrícula. |
| Evento fuera de orden ignorado | 200 | No altera estado. |
| Revisión requerida | 200 | Indica necesidad de intervención. |
| Matrícula activa | 200 | Envía correo y notifica. |
| Matricula revocada | 200 | Emite evento de revocación. |

#### Idempotencia

La idempotencia depende de:

1. La firma HMAC.
2. El `eventId`.
3. El campo `origin_dedup_key` de la concesión.
4. El chequeo de duplicado dentro del controlador de matrícula.

Si el webhook se repite, el sistema debe devolver un resultado estable sin duplicar matrículas ni concesiones.

#### Errores esperados

- Cabecera de firma faltante o inválida.
- Cuerpo no JSON.
- Evento desconocido.
- Programa no encontrado.
- Concesión ya existente.
- Servicio upstream caído.

**Fuentes de sección**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)

### Endpoint `api/operacion/matriculas/manual.ts`

Este endpoint es administrativo. Requiere sesión de administrador válida y permite activar una matrícula manualmente usando un origen `beca_admin`.

#### Flujo administrativo

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant ManualApi as "operacion/matriculas/manual"
participant Auth as "Validación de sesión admin"
participant Strapi as "Strapi : matriculas/activar-desde-evento"
participant Notificacion as "Notificar evento formación"
participant Correo as "Correo de bienvenida"
Operador->>ManualApi : POST con email, nombre, programaSlug, edicionCodigo
ManualApi->>Auth : Validar cookie de sesión
Auth-->>ManualApi : Sesión válida o 401
ManualApi->>ManualApi : Parsear y validar cuerpo
ManualApi->>Strapi : Activar matrícula con origen beca_admin
Strapi-->>ManualApi : Resultado con matrícula activa
ManualApi->>Notificacion : Emitir matricula.activada
ManualApi->>Correo : Enviar enlace mágico y QR
ManualApi-->>Operador : Respuesta administrativa
```

**Fuentes del diagrama**
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [matricula.ts:32-284](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L284)

#### Parámetros esperados

| Parámetro | Tipo | Obligatorio | Observación |
|---|---|---|---|
| `email` | string | Sí | Se normaliza a minúsculas. |
| `nombre` | string | No | Valor por defecto `Estudiante`. |
| `programaSlug` | string | Sí | Programa publicado. |
| `edicionCodigo` | string | No | Edición publicada, opcional. |
| `enviarCorreo` | boolean | No | Por defecto `true`. |

#### Estados válidos y respuestas

| Condición | Código | Mensaje |
|---|---|---|
| Sesión inválida | 401 | Unauthorized. |
| JSON inválido | 400 | JSON inválido. |
| Faltan `email` o `programaSlug` | 400 | Campos requeridos. |
| Error interno | 500 | Error creando matrícula manual. |
| Éxito | 200 | Resultado del proceso interno. |

#### Idempotencia

El endpoint genera un `eventId` artificial con marca de tiempo, email y slug. La verdadera protección contra duplicados está en Strapi, donde el controlador detecta eventos repetidos y devuelve duplicado sin crear otra matrícula.

#### Errores esperados

- Autenticación fallida.
- Cuerpo mal formado.
- Campos faltantes.
- Programa no encontrado.
- Error del servicio de matrícula.
- Fallo silencioso en notificación o correo.

**Fuentes de sección**
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)

### Controlador `matricula.activarDesdeEvento`

Este controlador es el núcleo transaccional. Realiza:

- Deduplicación por `event_id`.
- Búsqueda de programa por `documentId` o `slug`.
- Búsqueda de edición por `documentId` o `codigo`.
- Upsert de estudiante por email.
- Búsqueda de matrícula existente por estudiante, programa y edición.
- Transición de estado según `eventType`.
- Registro en evento-inbox.
- Generación de códigos y tokens QR.

```mermaid
flowchart TD
Entrada["Recibir evento"] --> ValidarCampos["Validar eventId, eventType y email"]
ValidarCampos --> Duplicado{"Ya existe event_id?"}
Duplicado --> |Sí| DevolverDuplicado["Devolver duplicado y estado previo"]
Duplicado --> |No| BuscarPrograma["Buscar programa publicado"]
BuscarPrograma --> ProgramaOk{"Programa encontrado?"}
ProgramaOk --> |No| CrearRevision["Crear evento-inbox en revisión"]
ProgramaOk --> |Sí| BuscarEdicion["Buscar edición publicada"]
BuscarEdicion --> UpsertEstudiante["Upsert estudiante por email"]
UpsertEstudiante --> BuscarMatricula["Buscar matrícula existente"]
BuscarMatricula --> TipoEvento{"Tipo de evento"}
TipoEvento --> |paid| ActivarOReactivar["Crear o reactivar matrícula activa"]
TipoEvento --> |refunded o cancelled| RevocarORevisar["Revocar o poner en revisión"]
TipoEvento --> |otro| CrearRevisionDesconocido["Crear evento-inbox en revisión"]
ActivarOReactivar --> RegistrarInbox["Registrar evento-inbox procesado"]
RevocarORevisar --> RegistrarInbox
RegistrarInbox --> Respuesta["Devolver matrícula, QR y estado"]
```

**Fuentes del diagrama**
- [matricula.ts:32-284](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L284)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)

#### Reglas de transición de estado

| Evento | Matrícula existente | Nueva matrícula | Comentario |
|---|---|---|---|
| `enrollment.paid` | No | Se crea con estado `activa`. |
| `enrollment.paid` | Sí y no completada | Se actualiza a `activa`. |
| `enrollment.refunded` o `enrollment.cancelled` | Sí y sin certificado | Estado `revocada`. |
| `enrollment.refunded` o `enrollment.cancelled` | Sí y con certificado | Estado `en_revision`. |
| Evento desconocido | No aplica | Se registra en revisión. |

**Fuentes de sección**
- [matricula.ts:32-284](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L284)

### Interacción con `[programa]/[leccion]`

El aula se resuelve por ruta `[programa]/[leccion]`. La matrícula no autoriza directamente el aula; lo hace a través de:

1. La matrícula activa.
2. La concesión de acceso activa.
3. La política de versión congelada.
4. La vigencia temporal.
5. El estado de la edición, cuando aplica.

Por eso, un estudiante puede tener progreso guardado aunque su matrícula haya expirado. El progreso histórico persiste, pero el acceso al aula puede denegarse si la concesión ya no autoriza.

**Fuentes de sección**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [VOCABULARIO-Y-ESTADOS.md:57-83](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md#L57-L83)

## Análisis de dependencias

```mermaid
graph LR
InscribirGratis["api/aula/inscribir-gratis"] --> FreeHandler["free-acquisition-handler"]
EnrollmentReservas["api/integrations/reservas/enrollment"] --> ReservasHandler["reservas-grant-handler"]
ManualMatricula["api/operacion/matriculas/manual"] --> StrapiAction["strapiAction"]
FreeHandler --> StrapiAction
ReservasHandler --> StrapiAction
StrapiAction --> CustomRoute["custom-matricula"]
CustomRoute --> Controller["matricula.controller"]
Controller --> SchemaMatricula["matricula.schema"]
Controller --> SchemaProgreso["progreso-leccion.schema"]
Controller --> SchemaEdicion["edicion-cohorte.schema"]
Controller --> SchemaConcesion["concesion-acceso.schema"]
```

**Fuentes del diagrama**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [manual.ts:1-82](file://src/pages/api/operacion/matriculas/manual.ts#L1-L82)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)
- [matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)

**Fuentes de sección**
- [free-acquisition-handler.ts:1-330](file://src/lib/free-acquisition-handler.ts#L1-L330)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)

## Consideraciones de rendimiento

- Las consultas de cupos pueden cargar hasta 500 concesiones activas por edición. En escenarios con muchas ediciones concurrentes, esta carga debe monitorearse.
- El endpoint gratuito llama al servicio de reservas con un timeout de diez segundos. Las llamadas lentas deben observarse para evitar bloqueos en SSR.
- El controlador de matrícula opera dentro de una transacción de base de datos. Las operaciones costosas deben mantenerse dentro de ese límite.
- Los correos y notificaciones se ejecutan de forma asíncrona y con manejo silencioso de errores. No deben usarse como camino crítico para garantizar la matrícula.
- La evaluación de versiones usa comparación semántica, no comparación lexicográfica. Esto evita comparaciones incorrectas y reduce errores lógicos.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

### Problema: matrícula duplicada tras reintento

**Causa probable:** El mismo `eventId` o `origin_dedup_key` se reenvía.

**Comportamiento esperado:** El controlador devuelve duplicado sin crear otra matrícula.

**Acción recomendada:** Reutilizar el `matriculaCodigo` devuelto previamente y no generar nuevos IDs externos idénticos.

**Fuentes de sección**
- [matricula.ts:63-79](file://strapi/src/api/matricula/controllers/matricula.ts#L63-L79)
- [matricula.ts:271-282](file://strapi/src/api/matricula/controllers/matricula.ts#L271-L282)

### Problema: sincronización con reservas falla por firma HMAC

**Causa probable:** Falta o invalidez de cabeceras `x-formacion-timestamp` y `x-formacion-signature`.

**Comportamiento esperado:** 401 unauthorized.

**Acción recomendada:** Verificar secreto, método, ruta con consulta y cuerpo crudo antes de firmar.

**Fuentes de sección**
- [reservas-grant-handler.ts:14-30](file://src/lib/reservas-grant-handler.ts#L14-L30)

### Problema: matrícula expirada pero progreso persistente

**Causa probable:** El progreso por lección es un registro histórico vinculado a la matrícula, mientras que el acceso depende de la concesión activa.

**Comportamiento esperado:** El registro de progreso permanece, pero el aula puede negarse si la concesión está expirada, suspendida o revocada.

**Acción recomendada:** Mostrar historial de progreso como evidencia, pero evaluar acceso por concesión vigente y política de versión.

**Fuentes de sección**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [VOCABULARIO-Y-ESTADOS.md:57-83](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md#L57-L83)

### Problema: reutilización incorrecta de `subject_key`

**Causa probable:** Tratar `subject_key` como identificador único de estudiante o como permiso eterno.

**Comportamiento esperado:** Riesgo de colisiones, permisos cruzados o interpretación errónea de versiones.

**Acción recomendada:** Usar `subject_key` como parte del contexto de concesión, no como clave primaria de estudiante. Combinarlo con `estudiante`, `recurso`, `oferta`, `version_inicial` y `origin_dedup_key`.

**Fuentes de sección**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [VOCABULARIO-Y-ESTADOS.md:57-83](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md#L57-L83)

### Problema: edición llena tras intento de inscripción gratuita

**Causa probable:** El conteo de concesiones activas alcanzó `cupo_maximo`.

**Comportamiento esperado:** 409 con código `edition_full`.

**Acción recomendada:** Actualizar el estado de la edición, liberar cupos cuando corresponda y evitar reintentos inmediatos sin cambio de edición.

**Fuentes de sección**
- [free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)

### Problema: correo de bienvenida fallido tras matrícula exitosa

**Causa probable:** Servicio de correo caído o datos incompletos.

**Comportamiento esperado:** La matrícula puede crearse correctamente mientras el correo falla de forma silenciosa.

**Acción recomendada:** Monitorear logs y permitir reenvío manual desde operación sin recrear la matrícula.

**Fuentes de sección**
- [free-acquisition-handler.ts:298-315](file://src/lib/free-acquisition-handler.ts#L298-L315)
- [reservas-grant-handler.ts:67-83](file://src/lib/reservas-grant-handler.ts#L67-L83)

## Conclusión

La matrícula es el vínculo central entre estudiante, programa y edición, pero no es el único mecanismo de autorización. La concesión de acceso congela la política de versión, la vigencia y el origen del derecho. El progreso por lección es histórico y puede sobrevivir a la expiración de la matrícula. Los tres endpoints documentados comparten un patrón común: validar entrada, delegar en un evento interno, proteger contra duplicados y emitir notificaciones sin bloquear el flujo principal.

Para mantener consistencia operativa, se recomienda:

- Nunca tratar `subject_key` como identidad absoluta.
- Depender de `eventId` y `origin_dedup_key` para idempotencia.
- Separar acceso del aula del historial de progreso.
- Validar edición, cupo y oferta antes de intentar activar matrícula.
- Registrar siempre el motivo de revisión cuando el programa, la edición o el evento no sean reconocidos.

## Apéndices

### Resumen rápido de orígenes de matrícula

| Origen | Endpoint o proceso | Estado inicial típico | Comentario |
|---|---|---|---|
| Inscripción gratuita | `api/aula/inscribir-gratis.ts` | Activa tras éxito | Requiere recurso o programa y oferta gratuita. |
| Pago por reservas | `api/integrations/reservas/enrollment.ts` | Activa o revocada | Depende de webhook firmado. |
| Licencia institucional | Proceso interno o integración | Activa | Usa `suscripcion_iwagranja` u otros orígenes internos. |
| Matrícula manual | `api/operacion/matriculas/manual.ts` | Activa | Uso administrativo con `beca_admin`. |

[Esta sección resume conceptos ya analizados y no añade nuevas implementaciones específicas.]