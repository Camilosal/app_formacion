# Agenda, eventos de aprendizaje y telemetría XAPI

<cite>
**Archivos referenciados en este documento**
- [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts)
- [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts)
- [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
- [kh-xapi.ts](file://src/lib/kh-xapi.ts)
- [strapi.ts](file://src/lib/strapi.ts)
- [schema.json de evento-aprendizaje](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
- [schema.json de evento-inbox](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [kh-ha.ts](file://src/lib/kh-ha.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la agenda y la telemetría](#estructura-del-proyecto-relacionada-con-la-agenda-y-la-telemetría)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento explica cómo el sistema registra, consulta y consume eventos de aprendizaje vinculados a un estudiante, programa, lección y tipo de actividad, y cómo esos datos alimentan la agenda del estudiante, el asistente de cohorte y la analítica pedagógica. El flujo se apoya en:

- Un punto de entrada para consultar trazas xAPI por `subject_key` y verbo opcional.
- Una función reutilizable que construye, valida y persiste registros de aprendizaje compatibles con xAPI 1.0.1.
- Los núcleos de construcción, sanitización y conversión a statement preview.
- Dos content-types de Strapi: `evento-aprendizaje`, donde se almacenan los eventos estructurados, y `evento-inbox`, donde se registran eventos entrantes idempotentes desde otros sistemas.
- Un endpoint de telemetría pedagógica que lee resúmenes de Home Assistant sin escribir estado.

El sistema está compuesto por dos entornos separados: un BFF Astro 7 en servidor y un Strapi 5 sobre PostgreSQL. No deben describirse como una sola aplicación.

## Estructura del proyecto relacionada con la agenda y la telemetría

La parte más relevante para esta documentación incluye:

| Archivo | Responsabilidad principal |
|---|---|
| [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts) | Endpoint GET que autentica al estudiante, resuelve su identidad y devuelve statements xAPI filtrados por `subject_key` y verbo. |
| [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts) | Endpoint GET que expone telemetría pedagógica de Home Assistant en modo solo lectura. |
| [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs) | Núcleo de verbos permitidos, tipos de objeto, canales, sanitización de PII, construcción del registro y conversión a vista de statement xAPI. |
| [kh-xapi.ts](file://src/lib/kh-xapi.ts) | Función pública `emitLearningEvent` que valida, construye y persiste el evento en Strapi. |
| [strapi.ts](file://src/lib/strapi.ts) | Cliente HTTP genérico hacia Strapi, incluido `strapiCreate` usado por `emitLearningEvent`. |
| [schema.json de evento-aprendizaje](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json) | Modelo append-only Actor-Verbo-Objeto-Resultado-Contexto vinculado a estudiante, recurso y proyecto. |
| [schema.json de evento-inbox](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json) | Modelo idempotente de eventos entrantes con estados como `procesado`, `ignorado_duplicado`, `fallido` y campo `error`. |
| [kh-ha.ts](file://src/lib/kh-ha.ts) | Lectura de métricas de Home Assistant con caché Redis, allowlist y respuesta degradada cuando no está disponible. |

```mermaid
graph TB
Estudiante["Estudiante<br/>sesión portal"] --> EventosApi["GET /mi-aprendizaje/eventos"]
EventosApi --> Identidad["Resolución de subject_key"]
Identidad --> StrapiGet["Strapi GET eventos-aprendizaje"]
StrapiGet --> Preview["toXapiStatementPreview"]
Preview --> RespuestaAgenda["Respuesta JSON con statements"]
Emisor["Código del aula o integración"] --> Emitir["emitLearningEvent"]
Emitir --> Validar["buildLearningEventRecord"]
Validar --> StrapiPost["Strapi POST eventos-aprendizaje"]
StrapiPost --> BaseDatos["PostgreSQL"]
TelemetriaApi["GET /mi-aprendizaje/telemetria"] --> HaTelemetry["fetchReadOnlyHaTelemetry"]
HaTelemetry --> Redis["Redis"]
HaTelemetry --> HomeAssistant["Home Assistant API states"]
```

**Fuentes del diagrama**
- [eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [kh-xapi-core.mjs:87-173](file://src/lib/kh-xapi-core.mjs#L87-L173)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)
- [strapi.ts:99-116](file://src/lib/strapi.ts#L99-L116)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

**Fuentes de sección**
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [schema.json de evento-aprendizaje:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json de evento-inbox:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

## Componentes principales

### Punto de consulta de eventos de aprendizaje

El endpoint `GET /mi-aprendizaje/eventos` es la puerta de entrada para construir la agenda del estudiante. Su comportamiento clave es:

1. Leer la sesión portal desde la cookie.
2. Rechazar la solicitud si no hay sesión válida.
3. Resolver la identidad del estudiante usando `subject_key`, `estudianteDocumentId` y `email`.
4. Si no existe identidad, devolver `subjectKey: null` y un arreglo vacío.
5. Consultar `eventos-aprendizaje` filtrando por `actor_subject_key` y, opcionalmente, por `verb`.
6. Ordenar por `occurred_at` descendente.
7. Limitar a 100 registros por página.
8. Convertir cada registro a un statement preview compatible con xAPI.
9. Devolver `ok`, `subjectKey`, `total` y `statements`.

El endpoint marca las respuestas como privadas y sin caché público.

**Fuentes de sección**
- [eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)

### Función de emisión de eventos

`emitLearningEvent` es la función pública recomendada para registrar actividades de aprendizaje. Recibe un objeto con campos opcionales y obligatorios, valida el actor, construye el registro interno y lo envía a Strapi.

Campos relevantes:

| Campo | Uso | Comportamiento |
|---|---|---|
| `actorSubjectKey` | Obligatorio para el resultado final | Si está vacío, la función devuelve `{ ok: false, skipped: true, error: 'missing_subject_key' }`. |
| `verb` | Obligatorio después de la validación interna | Debe estar en la lista de verbos permitidos. |
| `objectType` | Obligatorio después de la validación interna | Debe ser uno de los tipos definidos en el núcleo xAPI. |
| `objectId` | Obligatorio | Sin él, la construcción falla. |
| `eventId` u `event_id` | Idempotencia | Se usa como identificador único del evento; si falta, se genera un UUID. |
| `occurredAt` u `occurred_at` | Marca temporal | Si no es válido, se usa la hora actual. |
| `channel` | Canal de origen | Si no está permitido, se normaliza a `portal_web`. |
| `result` o `context` | Datos opcionales | Se sanitizan antes de persistir. |
| `estudianteDocumentId`, `recursoDocumentId`, `proyectoDocumentId` | Relaciones opcionales | Se convierten en relaciones de Strapi cuando están presentes. |

Si la persistencia falla, la función devuelve `{ ok: false, error: ... }` con un mensaje derivado del error original o un mensaje genérico.

**Fuentes de sección**
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)

### Núcleo de construcción y validación xAPI

`kh-xapi-core.mjs` contiene tres responsabilidades claras:

1. **Diccionarios permitidos**: verbos, tipos de objeto y canales.
2. **Sanitización**: elimina claves sospechosas de información personal identificable, limita arrays a 30 elementos y profundidad máxima de cinco niveles.
3. **Construcción y vista**: `buildLearningEventRecord` produce el registro interno y `toXapiStatementPreview` convierte ese registro en una estructura similar a un statement xAPI.

Los verbos incluyen acciones típicas del ciclo de aprendizaje, como acceder, intentar, completar, diagnosticar, entregar evidencia, evaluar entre pares, verificar práctica, registrar transferencia y obtener credencial. Los tipos de objeto cubren recursos, lecciones, programas, proyectos, hitos, entregas, ediciones de cohorte y certificados.

**Fuentes de sección**
- [kh-xapi-core.mjs:3-173](file://src/lib/kh-xapi-core.mjs#L3-L173)

### Content-type de evento de aprendizaje

El modelo `evento-aprendizaje` es un registro append-only sin borrado explícito. Sus restricciones más importantes son:

| Campo | Tipo | Restricción |
|---|---|---|
| `event_id` | string | Obligatorio y único. |
| `occurred_at` | datetime | Obligatorio. |
| `actor_subject_key` | string | Obligatorio. |
| `verb` | enumeración | Solo los verbos declarados. |
| `object_type` | enumeración | Solo los tipos declarados. |
| `object_id` | string | Obligatorio. |
| `object_slug` | string | Opcional. |
| `version_semver` | string | Opcional. |
| `marca_slug` | string | Opcional. |
| `channel` | enumeración | Valor predeterminado `portal_web`. |
| `result_json` | json | Opcional. |
| `context_json` | json | Opcional. |
| `estudiante` | relación | Muchos a uno con estudiante. |
| `recurso` | relación | Muchos a uno con recurso de conocimiento. |
| `proyecto` | relación | Muchos a uno con proyecto de usuario. |

La unicidad de `event_id` es la base técnica para la deduplicación a nivel de base de datos.

**Fuentes de sección**
- [schema.json de evento-aprendizaje:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)

### Content-type de evento inbox

El modelo `evento-inbox` registra eventos entrantes desde Reservas, IwaGranja o Admin. Es idempotente gracias a `event_id` único y expone un estado de procesamiento:

| Estado | Significado operativo |
|---|---|
| `procesado` | Evento aceptado y procesado. |
| `ignorado_duplicado` | Ya existía un evento con el mismo `event_id`. |
| `ignorado_fuera_de_orden` | El evento llegó fuera del orden esperado. |
| `revision` | Requiere intervención manual. |
| `fallido` | El procesamiento falló. |

El campo `error` permite almacenar el mensaje de fallo sin exponerlo necesariamente al cliente externo.

**Fuentes de sección**
- [schema.json de evento-inbox:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

### Telemetría pedagógica

El endpoint `GET /mi-aprendizaje/telemetria` requiere sesión portal y devuelve un resumen de telemetría de Home Assistant. La implementación:

- Verifica la sesión portal.
- Llama a `fetchReadOnlyHaTelemetry`.
- Devuelve `ok`, `readOnly`, `available`, `reason`, `cached` y `summaries`.

`fetchReadOnlyHaTelemetry` verifica configuración, intenta leer de Redis, hace una llamada GET a `/api/states` con token, aplica allowlist y agregación, y maneja errores devolviendo un estado degradado.

**Fuentes de sección**
- [telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Navegador as "Navegador del estudiante"
participant Bff as "BFF Astro<br/>GET /mi-aprendizaje/eventos"
participant Auth as "Portal session"
participant Loader as "resolveStudentIdentity"
participant Strapi as "Strapi<br/>eventos-aprendizaje"
participant Core as "kh-xapi-core.mjs"
participant DB as "PostgreSQL"
Navegador->>Bff : Solicitud GET con cookie
Bff->>Auth : getPortalSession
Auth-->>Bff : Sesión o nula
Bff->>Loader : subject_key, estudianteDocumentId, email
Loader-->>Bff : subject_key o nulo
Bff->>Strapi : GET filtros actor_subject_key y verb
Strapi->>DB : Consulta indexed por actor y fecha
DB-->>Strapi : Registros ordenados
Strapi-->>Bff : data[]
Bff->>Core : toXapiStatementPreview
Core-->>Bff : Statement preview
Bff-->>Navegador : { ok, subjectKey, total, statements }
```

**Fuentes del diagrama**
- [eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [kh-xapi-core.mjs:132-173](file://src/lib/kh-xapi-core.mjs#L132-L173)
- [strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)

```mermaid
flowchart TD
Inicio["emitLearningEvent(input)"] --> ValidarActor["Validar actorSubjectKey"]
ValidarActor --> ActorOk{"¿Actor presente?"}
ActorOk --> |No| ErrorActor["Retornar missing_subject_key"]
ActorOk --> |Sí| Construir["buildLearningEventRecord"]
Construir --> ValidarVerbos["Verificar verbo permitido"]
ValidarVerbos --> VerbosOk{"¿Verbo válido?"}
VerbosOk --> |No| ErrorVerbo["Retornar verbo no permitido"]
VerbosOk --> |Sí| ValidarObjeto["Verificar objectType y objectId"]
ValidarObjeto --> ObjetoOk{"¿Objeto válido?"}
ObjetoOk --> |No| ErrorObjeto["Retornar error de objeto"]
ObjetoOk --> |Sí| Persistir["strapiCreate eventos-aprendizaje"]
Persistir --> PersistioOk{"¿Éxito?"}
PersistioOk --> |Sí| Exito["Retornar eventId"]
PersistioOk --> |No| ErrorPersistencia["Retornar error de persistencia"]
```

**Fuentes del diagrama**
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)
- [strapi.ts:99-116](file://src/lib/strapi.ts#L99-L116)

## Análisis detallado por componente

### Consulta de agenda por estudiante y filtro de verbo

La agenda del estudiante se construye a partir de `eventos-aprendizaje`. El endpoint filtra por `actor_subject_key` y puede aplicar un filtro adicional por `verb`. La respuesta incluye un arreglo de statements convertidos por `toXapiStatementPreview`.

Para filtrar por cohorte o fecha, el endpoint actual no expone parámetros directos. La estrategia recomendada es:

1. Obtener los eventos del estudiante mediante `GET /mi-aprendizaje/eventos`.
2. Filtrar localmente por `context.channel`, `context.marca`, `context.versionSemver` o por metadatos adicionales presentes en `context_json`.
3. Si se necesita filtrar por cohorte o fecha desde el servidor, ampliar el endpoint para aceptar parámetros como `cohorte`, `programa`, `lección` o rangos de `occurred_at`, y propagarlos al filtro de Strapi.

El endpoint ya ordena por `occurred_at:desc` y limita a 100 registros. Para exportar progreso completo, se debe implementar paginación real o un endpoint dedicado de exportación.

**Fuentes de sección**
- [eventos.ts:19-47](file://src/pages/api/mi-aprendizaje/eventos.ts#L19-L47)
- [kh-xapi-core.mjs:132-173](file://src/lib/kh-xapi-core.mjs#L132-L173)

### Envío de statement xAPI

El envío sigue este patrón:

1. El código del aula o la integración llama a `emitLearningEvent`.
2. La función valida `actorSubjectKey`.
3. `buildLearningEventRecord` valida verbo, tipo de objeto, identificador y canal.
4. Los campos `result` y `context` se sanitizan.
5. Se genera o reutiliza `event_id`.
6. Se persiste en `eventos-aprendizaje` mediante `strapiCreate`.
7. Se devuelve el `eventId` o un error estructurado.

Un ejemplo conceptual de payload enviado a `emitLearningEvent` sería:

| Campo | Ejemplo conceptual |
|---|---|
| `actorSubjectKey` | Identificador único del estudiante. |
| `verb` | `completed`. |
| `objectType` | `leccion`. |
| `objectId` | Identificador de la lección. |
| `objectSlug` | Slug legible de la lección. |
| `channel` | `aula_web`. |
| `occurredAt` | Fecha ISO del evento real. |
| `context` | Cohorte, programa, lección, versión. |
| `result` | Resultado pedagógico limpio. |

**Fuentes de sección**
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)

### Exportación de progreso

La exportación de progreso debe basarse en `eventos-aprendizaje`. Las opciones recomendadas son:

- Endpoint de exportación con autenticación de operador.
- Filtros por `actor_subject_key`, `verb`, `object_type`, `object_id`, `occurred_at` y `channel`.
- Paginación controlada por el servidor.
- Sanitización previa a la descarga.
- Formato CSV, JSON o paquete ZIP según el consumo.
- Registro de auditoría de la exportación.

El endpoint actual de `eventos.ts` no es adecuado para exportación completa porque fija `pageSize: 100` y no expone filtros por cohorte, programa o lección.

**Fuentes de sección**
- [eventos.ts:30-40](file://src/pages/api/mi-aprendizaje/eventos.ts#L30-L40)
- [schema.json de evento-aprendizaje:13-87](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L13-L87)

### Cómo los eventos alimentan la agenda, el asistente y la analítica

| Consumidor | Fuente | Uso |
|---|---|---|
| Agenda del estudiante | `GET /mi-aprendizaje/eventos` | Muestra actividades recientes ordenadas por tiempo. |
| Asistente de cohorte | `eventos-aprendizaje` y `evento-inbox` | Detecta patrones de participación, duplicados y eventos fallidos. |
| Analítica pedagógica | `eventos-aprendizaje` y `GET /mi-aprendizaje/telemetria` | Cruza verbos, objetos y contexto con métricas externas. |

La telemetría pedagógica es solo lectura y puede provenir de caché Redis o de Home Assistant. Cuando no está configurada o no responde, el endpoint devuelve un estado degradado con `available: false` y un motivo descriptivo.

**Fuentes de sección**
- [telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

## Análisis de dependencias

```mermaid
graph LR
EventosApi["eventos.ts"] --> PortalAuth["portal-auth"]
EventosApi --> ProjectsLoader["kh-projects-loader"]
EventosApi --> XapiCore["kh-xapi-core.mjs"]
EventosApi --> StrapiClient["strapi.ts"]
Emitir["kh-xapi.ts"] --> XapiCore
Emitir --> StrapiClient
XapiCore --> Crypto["node:crypto randomUUID"]
TelemetriaApi["telemetria.ts"] --> PortalAuth
TelemetriaApi --> HaTelemetry["kh-ha.ts"]
HaTelemetry --> Redis["redis"]
HaTelemetry --> HomeAssistant["Home Assistant"]
```

**Fuentes del diagrama**
- [eventos.ts:1-5](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L5)
- [kh-xapi.ts:1-2](file://src/lib/kh-xapi.ts#L1-L2)
- [kh-xapi-core.mjs:1](file://src/lib/kh-xapi-core.mjs#L1)
- [telemetria.ts:1-3](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L3)
- [kh-ha.ts:1-6](file://src/lib/kh-ha.ts#L1-L6)

Las dependencias más sensibles son:

- Autenticación portal: cualquier cambio afecta tanto a `eventos.ts` como a `telemetria.ts`.
- Cliente Strapi: centraliza tokens, timeouts y errores HTTP.
- Núcleo xAPI: cualquier cambio en verbos, tipos o sanitización impacta todos los emisores.
- Home Assistant: la telemetría depende de variables de entorno y caché Redis.

**Fuentes de sección**
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)
- [strapi.ts:66-116](file://src/lib/strapi.ts#L66-L116)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

## Consideraciones de rendimiento

| Aspecto | Situación actual | Recomendación |
|---|---|---|
| Tamaño de payload | `sanitizeXapiTelemetryPayload` limita arrays a 30 elementos y profundidad a cinco niveles. | Mantener límites estrictos y evitar payloads grandes en `result` o `context`. |
| Rate limiting | No hay límite visible en `emitLearningEvent` ni en `strapiCreate`. | Implementar rate limiting por `actor_subject_key` o IP en el BFF o nginx. |
| Deduplicación | `event_id` es único en Strapi. | Generar `event_id` determinista por operación y cliente para garantizar idempotencia. |
| Skew temporal | `occurredAt` se valida y cae a hora actual si no es válido. | Usar hora del servidor para operaciones críticas y permitir `occurredAt` solo con firma y tolerancia. |
| Consulta de agenda | `pageSize: 100` fijo. | Implementar cursor o paginación real para exportación y dashboards. |
| Telemetría | Caché Redis con TTL de 120 segundos. | Mantener TTL bajo y agregar health check propio para Home Assistant. |
| Privacidad | Claves sospechosas de PII se eliminan. | Revisar periódicamente `FORBIDDEN_PII_KEYS` y auditar `context_json`. |

La idempotencia debe garantizarse en tres capas:

1. Generación o recepción de `event_id`.
2. Duplicado rechazado por la restricción única de `event_id` en Strapi.
3. Estado `ignorado_duplicado` en `evento-inbox` cuando un evento externo llega repetido.

**Fuentes de sección**
- [kh-xapi-core.mjs:49-85](file://src/lib/kh-xapi-core.mjs#L49-L85)
- [kh-xapi-core.mjs:111-128](file://src/lib/kh-xapi-core.mjs#L111-L128)
- [schema.json de evento-aprendizaje:14-18](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L14-L18)
- [schema.json de evento-inbox:14-35](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L14-L35)
- [kh-ha.ts:8-9](file://src/lib/kh-ha.ts#L8-L9)

## Guía de solución de problemas

### Statement inválido

**Síntoma:** `emitLearningEvent` devuelve `ok: false` sin persistir.

**Causas probables:**

- Verbo no permitido.
- Tipo de objeto no permitido.
- Falta `objectId`.
- `actorSubjectKey` vacío.

**Acciones:**

1. Verificar que `verb` esté en la lista permitida.
2. Verificar que `objectType` sea uno de los tipos soportados.
3. Asegurar que `objectId` esté presente.
4. Confirmar que `actorSubjectKey` provenga de la sesión portal o del emisor autorizado.

**Fuentes de sección**
- [kh-xapi-core.mjs:95-106](file://src/lib/kh-xapi-core.mjs#L95-L106)
- [kh-xapi.ts:21-32](file://src/lib/kh-xapi.ts#L21-L32)

### Actor desconocido

**Síntoma:** `GET /mi-aprendizaje/eventos` devuelve `subjectKey: null` y `statements: []`.

**Causas probables:**

- Sesión portal inválida.
- `resolveStudentIdentity` no encontró identidad.
- `subject_key` no registrado en el sistema de identidad.

**Acciones:**

1. Verificar la cookie de sesión.
2. Revisar la resolución de identidad.
3. Confirmar que el estudiante tenga un `subject_key` válido.

**Fuentes de sección**
- [eventos.ts:14-28](file://src/pages/api/mi-aprendizaje/eventos.ts#L14-L28)

### Evento duplicado

**Síntoma:** Strapi rechaza la inserción o `evento-inbox` queda como `ignorado_duplicado`.

**Causas probables:**

- El cliente reenvió el mismo evento.
- Retries sin `event_id` estable.
- Múltiples emisores generando IDs diferentes para la misma operación.

**Acciones:**

1. Usar `event_id` determinista por operación.
2. Registrar el intento en `evento-inbox` con estado claro.
3. Evitar regenerar ID en retry.

**Fuentes de sección**
- [schema.json de evento-aprendizaje:14-18](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L14-L18)
- [schema.json de evento-inbox:14-35](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L14-L35)

### Campo obligatorio faltante

**Síntoma:** Error de validación en Strapi o error de construcción en `buildLearningEventRecord`.

**Acciones:**

1. Revisar `event_id`, `occurred_at`, `actor_subject_key`, `verb`, `object_type` y `object_id`.
2. Normalizar nombres camelCase y snake_case antes de enviar.
3. Validar en el emisor antes de llamar a `emitLearningEvent`.

**Fuentes de sección**
- [schema.json de evento-aprendizaje:13-87](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L13-L87)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)

### Fallo al persistir en evento-inbox

**Síntoma:** Estado `fallido` o mensaje en `error`.

**Acciones:**

1. Revisar `origen`, `tipo_evento` y `referencia`.
2. Inspeccionar `payload_resumen_json` sin exponer secretos.
3. Corregir transformadores externos antes de reintentar.
4. Marcar como `revision` si requiere intervención humana.

**Fuentes de sección**
- [schema.json de evento-inbox:13-50](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L13-L50)

### Errores comunes resumidos

| Error | Origen técnico | Resolución rápida |
|---|---|---|
| Statement inválido | `buildLearningEventRecord` | Validar verbo, tipo y objeto antes de emitir. |
| Actor desconocido | `resolveStudentIdentity` | Revisar sesión y `subject_key`. |
| Evento duplicado | `event_id` único | Usar ID determinista y evitar regeneración. |
| Campo obligatorio faltante | Schema de Strapi | Completar campos requeridos. |
| Fallo al persistir en evento-inbox | Estado `fallido` | Revisar origen, tipo y payload. |

## Conclusión

El sistema de agenda, eventos de aprendizaje y telemetría combina un endpoint de consulta orientado al estudiante, un núcleo de construcción y validación xAPI, un almacenamiento append-only en Strapi y un canal idempotente para eventos entrantes. La agenda se alimenta de `eventos-aprendizaje`, el asistente de cohorte puede usar tanto `eventos-aprendizaje` como `evento-inbox`, y la analítica pedagógica cruza ambos con métricas de Home Assistant.

Las mejoras más urgentes son:

- Ampliar `GET /mi-aprendizaje/eventos` para filtrar por cohorte, programa, lección y rango de fechas.
- Implementar paginación real para exportación de progreso.
- Añadir rate limiting por actor o canal.
- Garantizar idempotencia determinista en todos los emisores.
- Mantener sanitización activa y auditar `context_json`.
- Documentar contratos de `evento-inbox` para integraciones externas.

## Apéndices

### Resumen de endpoints relacionados

| Endpoint | Método | Propósito | Seguridad |
|---|---|---|---|
| `/mi-aprendizaje/eventos` | GET | Consultar statements xAPI del estudiante | Sesión portal |
| `/mi-aprendizaje/telemetria` | GET | Leer resúmenes pedagógicos de Home Assistant | Sesión portal |
| `emitLearningEvent` | Función interna | Registrar evento de aprendizaje | Controlado por emisor autorizado |

### Campos mínimos para un statement válido

| Campo | Obligatorio | Observación |
|---|---:|---|
| `actorSubjectKey` | Sí | Identificador del agente. |
| `verb` | Sí | Debe estar permitido. |
| `objectType` | Sí | Debe estar permitido. |
| `objectId` | Sí | Identificador del objeto. |
| `event_id` | Recomendado | Determinista para idempotencia. |
| `occurredAt` | Recomendado | Marca temporal real del evento. |
| `channel` | No | Predeterminado `portal_web`. |
| `result` | No | Sanitizado antes de persistir. |
| `context` | No | Sanitizado antes de persistir. |