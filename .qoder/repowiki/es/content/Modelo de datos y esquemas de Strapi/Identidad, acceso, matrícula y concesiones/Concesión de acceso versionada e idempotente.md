# Concesión de acceso versionada e idempotente

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [concesion-acceso.ts (controlador Strapi)](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [custom-concesion-acceso.ts](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts)
- [lifecycles.ts (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [schema.json (evento-inbox)](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [notificar-core.mjs](file://src/lib/notificar-core.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe el registro `concesion-acceso`, un derecho efectivo, independiente y versionado que materializa el permiso para consumir un recurso o programa. El sistema separa claramente:

- La **matrícula**, que representa el vínculo entre estudiante, programa y edición.
- La **concesión de acceso**, que es el derecho granular a una versión concreta, con política de versiones, instantánea comercial y fechas válidas.
- El **evento inbox**, que garantiza idempotencia y trazabilidad de los eventos entrantes desde Reservas, IwaGranja o Admin.

El flujo comienza en el endpoint `api/integrations/reservas/access-grant.ts` del BFF Astro, pasa por el handler `handleReservasGrantWebhook`, firma HMAC, delega en Strapi mediante `/concesiones-acceso/procesar-evento`, aplica validación de ciclo de vida, resuelve identidad, calcula `origin_dedup_key`, crea o reutiliza concesiones y actualiza matrícula cuando corresponde. Las políticas de versión se evalúan con `evaluateVersionAccess` y `parseSemver`, y `release_readiness` impide activaciones prematuras.

## Estructura del proyecto

La implementación se distribuye entre dos planos independientes:

| Plano | Responsable | Archivos clave |
|---|---|---|
| BFF Astro | Recibe webhook firmado, valida HMAC, envía al backend y emite notificaciones | [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts), [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts), [hmac.mjs](file://src/lib/hmac.mjs) |
| Strapi | Modelo de dominio, controlador transaccional, validación de concesión y tabla evento-inbox | [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json), [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts), [lifecycles.ts](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts), [schema.json (evento-inbox)](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json) |

```mermaid
graph TB
Cliente["Cliente externo<br/>Reservas"] --> BFF["BFF Astro<br/>/api/integrations/reservas/access-grant"]
BFF --> Handler["Handler HMAC<br/>handleReservasGrantWebhook"]
Handler --> Strapi["Strapi<br/>POST /concesiones-acceso/procesar-evento"]
Strapi --> Modelo["Modelo concesion-acceso"]
Strapi --> Inbox["Tabla evento-inbox"]
Strapi --> Notificacion["Notificación formacion"]
Notificacion --> Externo["Sistema externo de eventos"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)

## Componentes principales

### Registro concesion-acceso

El modelo define un derecho N:1 opcional a matrícula, con campos críticos para auditoría, vigencia y política de versiones:

| Campo | Tipo | Propósito |
|---|---|---|
| `codigo` | string único | Identificador legible de la concesión. |
| `subject_key` | string obligatorio | Identidad canónica del estudiante; no debe fusionarse silenciosamente. |
| `estudiante` | relación manyToOne | Vínculo al estudiante. |
| `recurso` | relación manyToOne | Recurso o base del programa concedido. |
| `oferta` | relación manyToOne | Oferta comercial asociada. |
| `version_inicial_ref` | relación manyToOne | Versión vigente capturada como referencia inicial. |
| `matricula` | relación manyToOne opcional | Matrícula vinculada cuando hay programa. |
| `edicion` | relación manyToOne | Cohorte o edición específica. |
| `qr_token` | string único opcional | Token para asistencia presencial o híbrida. |
| `estado` | enumeración | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado`. |
| `origen_activacion` | enumeración | Origen comercial autorizado. |
| `referencia_externa` | string | Referencia del pago o reserva. |
| `origin_dedup_key` | string único obligatorio | Clave de deduplicación dual basada en origen, referencia, oferta, sujeto y recurso. |
| `oferta_codigo` | string | Código de oferta resuelto en backend. |
| `version_inicial` | string | Versión semver capturada en el momento de la concesión. |
| `version_scope` | enumeración | Política de versión: `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| `version_scope_base` | enumeración | Base para `time_boxed`: `fixed_version`, `minor_updates`, `all_versions`. |
| `licencia_snapshot` | string | Licencia tipo congelada en el momento de la concesión. |
| `otorgado_at` | datetime obligatorio | Instante de creación. |
| `expira_at` | datetime opcional | Fecha de expiración, obligatoria para `time_boxed`. |
| `revocado_at` | datetime opcional | Instante de revocación. |
| `motivo_revocacion` | text opcional | Razón auditada de revocación. |
| `condiciones_comerciales_json` | json | Precio, moneda, edición, slot y licencia congelada. |

**Fuentes de sección**
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Tabla evento-inbox

La tabla `evento-inbox` es el ancla de idempotencia y auditoría:

| Campo | Tipo | Propósito |
|---|---|---|
| `event_id` | string único | Identificador del evento entrante. |
| `origen` | enumeración | `reservas`, `iwagranja`, `admin`. |
| `tipo_evento` | string | Evento procesado. |
| `referencia` | string | Referencia externa. |
| `estado` | enumeración | `procesado`, `ignorado_duplicado`, `ignorado_fuera_de_orden`, `revision`, `fallido`. |
| `payload_resumen_json` | json | Resumen auditable del procesamiento. |
| `procesado_at` | datetime | Instante de procesamiento. |
| `error` | text | Motivo de revisión o fallo. |
| `concesiones` | oneToMany | Relación inversa a concesiones creadas. |

**Fuentes de sección**
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

## Vista general de la arquitectura

El flujo de concesión sigue un camino seguro y determinista:

```mermaid
sequenceDiagram
participant Cliente as "Cliente externo"
participant BFF as "BFF access-grant"
participant Handler as "handleReservasGrantWebhook"
participant HMAC as "verifyCanonicalRequest"
participant Strapi as "Strapi procesarEvento"
participant Modelo as "concesion-acceso"
participant Inbox as "evento-inbox"
participant Notif as "notificarEventoFormacion"
Cliente->>BFF : POST /api/integrations/reservas/access-grant
BFF->>Handler : request
Handler->>HMAC : verificar firma y skew temporal
HMAC-->>Handler : ok o motivo de rechazo
Handler->>Strapi : POST concesiones-acceso/procesar-evento
Strapi->>Inbox : buscar event_id
alt duplicado
Inbox-->>Strapi : registro previo
Strapi-->>Handler : resultado duplicado
else nuevo
Strapi->>Modelo : validar lifecycle
Strapi->>Modelo : crear o actualizar concesión
Strapi->>Inbox : registrar estado
Strapi-->>Handler : resultado final
end
Handler->>Notif : matricula.activada o matricula.revocada
Handler-->>Cliente : respuesta idempotente
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [concesion-acceso.ts:82-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L882)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

## Análisis detallado por componente

### Endpoint `api/integrations/reservas/access-grant.ts`

El punto de entrada es mínimo y delega toda la lógica al handler:

- Recibe una petición POST.
- Invoca `handleReservasGrantWebhook(request)`.
- Devuelve directamente la respuesta del handler.

Esto mantiene el BFF como adaptador limpio y centraliza la seguridad y el procesamiento en el módulo correspondiente.

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)

### Handler `handleReservasGrantWebhook`

El handler implementa las siguientes etapas:

1. Construir respuesta JSON con `Content-Type: application/json` y `Cache-Control: no-store`.
2. Leer cuerpo raw y construir `pathAndQuery`.
3. Obtener secreto desde `FORMACION_RESERVAS_HMAC_SECRET`.
4. Verificar firma HMAC con `verifyCanonicalRequest`.
5. Parsear JSON; si falla, devolver `invalid_json`.
6. Llamar a Strapi mediante `strapiAction('concesiones-acceso/procesar-evento', 'POST', payload)`.
7. Normalizar `origen` a `reservas`, `iwagranja` o `admin`.
8. Extraer email y nombre del cliente.
9. Determinar `targetSlug` desde programa, recurso o primer recurso.
10. Enviar correo de bienvenida si la concesión está activa, no es duplicado ni requiere revisión.
11. Emitir evento `matricula.activada` o `matricula.revocada` mediante `notificarEventoFormacion`.
12. Devolver respuesta con estados, códigos y metadatos.

```mermaid
flowchart TD
Inicio(["Entrada handleReservasGrantWebhook"]) --> Cuerpo["Leer cuerpo y path"]
Cuerpo --> Firma["Verificar HMAC"]
Firma --> FirmaOk{"Firma válida?"}
FirmaOk --> |No| Rechazo["401 unauthorized"]
FirmaOk --> |Sí| Parseo["Parsear JSON"]
Parseo --> ParseoOk{"JSON válido?"}
ParseoOk --> |No| Invalido["400 invalid_json"]
ParseoOk --> |Sí| Strapi["POST concesiones-acceso/procesar-evento"]
Strapi --> Email["Extraer email y nombre"]
Email --> Bienvenida{"Activa, no duplicada,<br/>sin revisión y con código?"}
Bienvenida --> |Sí| Correo["Enviar correo de bienvenida"]
Bienvenida --> |No| Notificar
Correo --> Notificar{"Estado activo o revocado?"}
Notificar --> |Sí| Evento["notificarEventoFormacion"]
Notificar --> |No| Respuesta
Evento --> Respuesta["Devolver respuesta idempotente"]
Rechazo --> Fin(["Fin"])
Invalido --> Fin
Respuesta --> Fin
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Validación HMAC y skew temporal

La verificación HMAC construye un mensaje canónico con timestamp, método, ruta más query y hash SHA-256 del cuerpo. Si la diferencia entre el timestamp del encabezado y el tiempo local supera `DEFAULT_MAX_SKEW_SECONDS`, se rechaza con `timestamp_expired`. La comparación de firmas usa `timingSafeEqual` para evitar fugas temporales.

```mermaid
flowchart TD
Entrada["verifyCanonicalRequest"] --> Credenciales{"secret, timestamp y signature presentes?"}
Credenciales --> |No| Falta["missing_credentials"]
Credenciales --> |Sí| Tiempo{"Timestamp numérico positivo?"}
Tiempo --> |No| Invalido["invalid_timestamp"]
Tiempo --> |Sí| Skew{"Diferencia dentro de maxSkewSeconds?"}
Skew --> |No| Expirado["timestamp_expired"]
Skew --> |Sí| Calcular["Calcular firma esperada"]
Calcular --> Comparar["Comparar con timingSafeEqual"]
Comparar --> Ok{"Coincide?"}
Ok --> |Sí| Aceptado["ok"]
Ok --> |No| Mismatch["signature_mismatch"]
```

**Fuentes del diagrama**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Controlador `procesarEvento`

El controlador Strapi implementa el núcleo del dominio:

- Normaliza `eventId`, `eventType`, `origen`, `reference` y `occurredAt`.
- Clasifica el evento como activación, revocación o expiración.
- Valida campos obligatorios.
- Normaliza `origenActivacion` a valores permitidos.
- Ejecuta todo dentro de una transacción.
- Busca `event_id` en `evento-inbox`; si existe, devuelve resultado duplicado.
- Resuelve identidad con prioridad estricta: `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id`, `email`.
- Detecta conflictos de identidad y marca `revision`.
- Crea o vincula estudiante.
- Resuelve recurso, programa, edición y oferta.
- Aplica reglas D-03 para suscripción IwaGranja.
- Valida monto y moneda para pagos entrantes.
- Calcula `origin_dedup_key` con SHA-256 sobre origen, referencia, oferta, `subject_key` y recurso.
- Reutiliza concesión existente o crea nueva con política de versión.
- Actualiza matrícula cuando corresponde.
- Maneja revocación, expiración y tombstone preventivo contra eventos fuera de orden.
- Recalcula estado de matrícula según otras concesiones activas.
- Registra `evento-inbox` y vincula concesiones resultantes.

```mermaid
flowchart TD
Inicio(["procesarEvento"]) --> ValidarCampos["Validar eventId, eventType, email"]
ValidarCampos --> Transaccion["Abrir transacción"]
Transaccion --> InboxBusqueda["Buscar evento-inbox por event_id"]
InboxBusqueda --> Duplicado{"Ya existe?"}
Duplicado --> |Sí| ResultadoDup["Devolver duplicado"]
Duplicado --> |No| Identidad["Resolver identidad estricta"]
Identidad --> Conflicto{"Conflicto de identidad?"}
Conflicto --> |Sí| Revision["Marcar revision"]
Conflicto --> |No| Estudiante["Crear o vincular estudiante"]
Estudiante --> Recursos["Resolver recurso, programa, edición y oferta"]
Recursos --> Reglas["Aplicar reglas IwaGranja y pago"]
Reglas --> Dedup["Calcular origin_dedup_key"]
Dedup --> Concesion{"Existe por dedup?"}
Concesion --> |Sí| Actualizar["Actualizar concesión pendiente o QR"]
Concesion --> |No| Crear["Crear concesión con version_scope"]
Actualizar --> Matricula["Actualizar matrícula si aplica"]
Crear --> Matricula
Matricula --> Revocacion{"Revocación o expiración?"}
Revocacion --> |Sí| Tombstone["Tombstone o actualizar estado"]
Revocacion --> |No| EstadoFinal["Calcular estado final"]
Tombstone --> EstadoFinal
EstadoFinal --> InboxRegistro["Registrar evento-inbox"]
InboxRegistro --> Vinculo["Vincular concesiones al evento"]
Vinculo --> Fin(["Devolver resultado"])
Revision --> Fin
ResultadoDup --> Fin
```

**Fuentes del diagrama**
- [concesion-acceso.ts:82-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L882)

**Fuentes de sección**
- [concesion-acceso.ts:82-882](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L882)

### Ciclo de vida y validación de concesión

El archivo `lifecycles.ts` aplica restricciones críticas antes de crear o actualizar una concesión:

- `origin_dedup_key` es obligatorio para garantizar idempotencia dual.
- `subject_key` es obligatorio.
- `version_inicial` debe coincidir con `SEMVER_REGEX`.
- `time_boxed` exige `expira_at`.
- `time_boxed` sin `version_scope_base` recibe `minor_updates` por defecto.
- No se permite reactivar directamente una concesión ya `revocado`.

```mermaid
flowchart TD
Inicio(["beforeCreate / beforeUpdate"]) --> Dedup{"origin_dedup_key presente?"}
Dedup --> |No| ErrorDedup["throwValidation"]
Dedup --> |Sí| Subject{"subject_key presente?"}
Subject --> |No| ErrorSubject["throwValidation"]
Subject --> |Sí| Semver{"version_inicial coincide con SEMVER_REGEX?"}
Semver --> |No| ErrorSemver["throwValidation"]
Semver --> |Sí| Scope{"version_scope time_boxed?"}
Scope --> |Sí| Expira{"expira_at presente?"}
Expira --> |No| ErrorExpira["throwValidation"]
Expira --> |Sí| Base{"version_scope_base presente?"}
Base --> |No| DefaultBase["Asignar minor_updates"]
Base --> |Sí| Estado{"estado anterior revocado y nuevo activo?"}
Estado --> |Sí| ErrorReactivar["throwValidation AJ-13"]
Estado --> |No| Permitir["Permitir operación"]
```

**Fuentes del diagrama**
- [lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)

**Fuentes de sección**
- [lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)

### Políticas de versión y evaluación de acceso

Las políticas de versión son:

| Política | Comportamiento |
|---|---|
| `fixed_version` | Acceso solo a la versión fija capturada. |
| `minor_updates` | Acceso a la versión fija y actualizaciones menores posteriores. |
| `all_versions` | Acceso a todas las versiones publicadas del recurso. |
| `time_boxed` | Acceso limitado por `expira_at`, con `version_scope_base` aplicable. |

La evaluación se realiza mediante `evaluateVersionAccess` y `parseSemver`, importados desde `kh-domain-core.mjs`. El módulo `kh-grant-core.mjs` importa `evaluateVersionAccess` y lo utiliza en `evaluateAssetDownloadAccess` para decidir si un activo privado puede descargarse según la versión objetivo, el estado de la versión y la concesión activa.

```mermaid
flowchart TD
Acceso(["evaluateAssetDownloadAccess"]) --> Activo{"Activo encontrado y descargable?"}
Activo --> |No| Denegado["404 o 403"]
Activo --> |Sí| Borrador{"Versión borrador?"}
Borrador --> |Sí| Operador{"Operador autorizado?"}
Operador --> |Sí| Preview["Preview operator"]
Operador --> |No| DenegadoBorrador["403 version_draft"]
Borrador --> |No| Retirada{"Versión retirada o archivada con retiro de seguridad?"}
Retirada --> |Sí| DenegadoRetiro["403 version_withdrawn"]
Retirada --> |No| Visibilidad{"Visibilidad público o preview?"}
Visibilidad --> |Sí| Permitido["200 permitido"]
Visibilidad --> |No| Sesión{"Sesión válida?"}
Sesión --> |No| AuthRequired["401 auth_required"]
Sesión --> |Sí| Concesiones["Iterar concesiones"]
Concesiones --> Evaluar["evaluateVersionAccess + parseSemver"]
Evaluar --> PermitidoEval{"Alguna concesión permite?"}
PermitidoEval --> |Sí| PermitidoConcesion["200 con grantCodigo"]
PermitidoEval --> |No| Fallback{"Recurso migrado o historial de concesiones?"}
Fallback --> |Sí| DenegadoConcesion["403 grant_denied"]
Fallback --> |No| Legacy{"Matrícula legacy activa o completada?"}
Legacy --> |Sí| LegacyPermitido["200 legacy_matricula_unmigrated"]
Legacy --> |No| DenegadoFinal["403 grant_denied"]
```

**Fuentes del diagrama**
- [kh-grant-core.mjs:310-404](file://src/lib/kh-grant-core.mjs#L310-L404)

**Fuentes de sección**
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)

### Idempotencia dual y deduplicación

La idempotencia dual combina dos niveles:

1. **Idempotencia por evento**: `evento-inbox.event_id` evita procesar el mismo evento dos veces.
2. **Idempotencia por concesión**: `origin_dedup_key` evita crear concesiones duplicadas para la misma combinación de origen, referencia, oferta, sujeto y recurso.

Si ocurre una violación única durante la creación, el controlador detecta el código `23505` y responde con `duplicate: true` en lugar de error.

**Fuentes de sección**
- [concesion-acceso.ts:54-64](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L54-L64)
- [concesion-acceso.ts:492-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L505)
- [concesion-acceso.ts:871-875](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L871-L875)

### Migración de concesiones legacy

El sistema respalda la transición desde matrículas legacy mediante:

- `evaluateAssetDownloadAccess` permite fallback legacy solo cuando el recurso aún no está migrado y no existe historial de concesiones.
- Una vez que existe cualquier concesión o el recurso está migrado, el fallback queda prohibido.
- Las concesiones modernas registran `version_inicial`, `version_scope`, `licencia_snapshot` y `condiciones_comerciales_json`, lo que hace innecesaria la dependencia exclusiva de la matrícula.

**Fuentes de sección**
- [kh-grant-core.mjs:384-404](file://src/lib/kh-grant-core.mjs#L384-L404)

### Problemas comunes

#### Comparar versiones semver incorrectamente

Si `version_inicial` no cumple `SEMVER_REGEX`, el ciclo de vida lanza `throwValidation`. Además, `evaluateVersionAccess` y `parseSemver` deben operar sobre versiones canónicas; comparar strings directamente puede producir resultados erróneos.

#### Eventos fuera de skew temporal

Si el timestamp del encabezado excede `DEFAULT_MAX_SKEW_SECONDS`, `verifyCanonicalRequest` devuelve `timestamp_expired`. Esto protege contra replay y desincronización de relojes.

#### Activación prematura por `release_readiness`

Si la versión objetivo está en estado de preparación o no publicada, la evaluación de acceso deniega la descarga hasta que la versión cumpla con su readiness.

**Fuentes de sección**
- [lifecycles.ts:28-33](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L28-L33)
- [hmac.mjs:40-43](file://src/lib/hmac.mjs#L40-L43)
- [kh-grant-core.mjs:334-344](file://src/lib/kh-grant-core.mjs#L334-L344)

## Análisis de dependencias

```mermaid
graph LR
AccessGrant["access-grant.ts"] --> Handler["reservas-grant-handler.ts"]
Handler --> HMAC["hmac.mjs"]
Handler --> Strapi["strapiAction"]
Strapi --> Controlador["concesion-acceso.ts"]
Controlador --> Lifecycle["lifecycles.ts"]
Controlador --> KhGrant["kh-grant-core.mjs"]
KhGrant --> Domain["kh-domain-core.mjs"]
Handler --> Notificar["notificar-core.mjs"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)

## Consideraciones de rendimiento

- El controlador ejecuta operaciones dentro de una sola transacción para mantener consistencia entre estudiante, concesión, matrícula y evento-inbox.
- Las búsquedas de identidad usan `Promise.all` para resolver múltiples identificadores en paralelo.
- La búsqueda de versiones limita a 10 registros ordenados por `createdAt:desc`.
- La deduplicación por `origin_dedup_key` evita escrituras redundantes.
- El correo de bienvenida y la notificación de evento se ejecutan de forma asíncrona y no bloquean la respuesta principal.
- El manejo de errores de unique violation convierte condiciones de carrera en respuestas idempotentes.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `401 unauthorized` | HMAC inválido o falta de credenciales | Verificar `FORMACION_RESERVAS_HMAC_SECRET`, encabezados `x-formacion-timestamp` y `x-formacion-signature`. |
| `400 invalid_json` | Cuerpo no parseable | Validar formato JSON antes de enviar. |
| `timestamp_expired` | Desfase mayor a `DEFAULT_MAX_SKEW_SECONDS` | Sincronizar reloj o ajustar skew. |
| `eventId, eventType y cliente.email son obligatorios` | Campos faltantes en payload | Completar campos requeridos. |
| `Estudiante sin subject_key asignado` | Estudiante sin identidad canónica | Asignar `subject_key` antes de procesar. |
| `origin_dedup_key es obligatorio` | Falta clave de deduplicación | Incluir `origin_dedup_key` en la creación. |
| `version_inicial inválida` | Formato no semver | Usar `MAJOR.MINOR.PATCH`. |
| `Una concesión time_boxed exige expira_at` | Falta fecha de expiración | Incluir `expira_at`. |
| `No se permite reactivar directamente una concesión ya revocada` | Intento de reactivación directa | Seguir flujo de revocación y nueva activación. |
| `payment_amount_or_currency_mismatch` | Monto o moneda inconsistente con oferta | Corregir `amountInCents`, `montoCop` o `currency`. |
| `iwagranja_subscription_not_included` | Recurso no incluido en suscripción | Configurar `IWAGRANJA_INCLUDED_SLUGS` o usar entitlement explícito. |
| `grant_denied` | Concesión no válida o recurso migrado | Verificar `version_scope`, `expira_at` y estado de la concesión. |

**Fuentes de sección**
- [reservas-grant-handler.ts:28-37](file://src/lib/reservas-grant-handler.ts#L28-L37)
- [hmac.mjs:31-56](file://src/lib/hmac.mjs#L31-L56)
- [concesion-acceso.ts:110-127](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L110-L127)
- [lifecycles.ts:12-51](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L12-L51)

## Conclusión

El registro `concesion-acceso` separa claramente identidad, derecho, versión, política comercial y vigencia. El endpoint de integración firma cada solicitud, el controlador Strapi aplica reglas estrictas de identidad y deduplicación, y el ciclo de vida protege contra errores de semver, expiración y reactivación indebida. Las políticas `fixed_version`, `minor_updates`, `all_versions` y `time_boxed` se evalúan con `evaluateVersionAccess` y `parseSemver`, mientras que `release_readiness` impide accesos prematuros. La idempotencia dual garantiza que tanto eventos como concesiones sean seguros ante reintentos y desórdenes temporales.

[Esta sección resume hallazgos sin analizar archivos específicos.]

## Apéndices

### Payload esperado por `app_reservas`

El payload debe incluir al menos:

| Campo | Obligatorio | Descripción |
|---|---|---|
| `eventId` | Sí | Identificador único del evento. |
| `eventType` | Sí | `grant.activated`, `grant.revoked`, `grant.expired`, `enrollment.paid`, `enrollment.refunded`, `enrollment.cancelled`. |
| `cliente.email` | Sí | Email canónico del estudiante. |
| `cliente.nombre` | No | Nombre legible. |
| `cliente.reservasUserId` | No | Identificador externo de Reservas. |
| `cliente.reservasClienteId` | No | Identificador externo de cliente Reservas. |
| `cliente.iwagranjaUserId` | No | Identificador externo de IwaGranja. |
| `origen` | No | `reservas`, `iwagranja`, `admin`. |
| `origenActivacion` | No | Origen comercial autorizado. |
| `reference` | No | Referencia externa. |
| `occurredAt` | No | Instante del evento. |
| `recursos` | No | Lista de recursos o programa y edición. |
| `offerCode` | No | Código de oferta global. |
| `amountInCents` | Condicional | Monto en centavos para pagos. |
| `montoCop` | Condicional | Monto en COP para pagos. |
| `currency` | Condicional | Moneda para pagos. |
| `expiraAt` | Condicional | Fecha de expiración para `time_boxed`. |

**Fuentes de sección**
- [reservas-grant-handler.ts:32-43](file://src/lib/reservas-grant-handler.ts#L32-L43)
- [concesion-acceso.ts:82-127](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L127)

### Respuesta exitosa

```json
{
  "ok": true,
  "enrollmentStatus": "active",
  "duplicate": false,
  "ignoredOutOfOrder": false,
  "reviewRequired": false,
  "reason": null,
  "subjectKey": "string_canonico",
  "grantCodigo": "CON-2026-HEX",
  "grants": [
    {
      "recursoSlug": "recurso-ejemplo",
      "grantCodigo": "CON-2026-HEX",
      "estado": "activo",
      "matriculaCodigo": "MAT-2026-HEX",
      "edicionCodigo": "EDICION-001",
      "qrToken": "QR-HEX"
    }
  ],
  "matriculaCodigo": "MAT-2026-HEX"
}
```

### Respuesta duplicada

```json
{
  "ok": true,
  "enrollmentStatus": "active",
  "duplicate": true,
  "ignoredOutOfOrder": false,
  "reviewRequired": false,
  "reason": null,
  "subjectKey": "string_canonico",
  "grantCodigo": "CON-2026-HEX",
  "grants": [],
  "matriculaCodigo": "MAT-2026-HEX"
}
```

### Migración de concesiones legacy

Durante la migración:

1. Mantener matrículas legacy existentes.
2. Generar concesiones modernas con `version_inicial`, `version_scope`, `licencia_snapshot` y `condiciones_comerciales_json`.
3. Enlazar concesión a matrícula cuando exista programa.
4. Prohibir fallback legacy una vez que exista historial de concesiones o el recurso esté migrado.
5. Registrar cada evento en `evento-inbox` para auditoría.

**Fuentes de sección**
- [kh-grant-core.mjs:384-404](file://src/lib/kh-grant-core.mjs#L384-L404)
- [concesion-acceso.ts:585-626](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L585-L626)