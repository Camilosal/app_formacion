# Integraciones externas: reservas, ecosistema, outbox durable y notificaciones

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [iwagranja-commitment.ts](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts)
- [practice-event.ts](file://src/pages/api/integrations/ecosistema/practice-event.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [notificar-core.mjs](file://src/lib/notificar-core.mjs)
- [notificar.ts](file://src/lib/notificar.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [hmac.test.mjs](file://tests/hmac.test.mjs)
- [notificar-core.test.mjs](file://tests/notificar-core.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por ruta](#análisis-detallado-por-ruta)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe las rutas API reservadas para integraciones externas que conectan servicios como `app_reservas`, el ecosistema IwaGranja/Espacios Plus e integraciones n8n con el BFF Astro 7 de Formación. El objetivo es documentar contratos HTTP, autenticación HMAC canónica, idempotencia dual, resolución de identidad, creación de concesiones o matrícula, tabla `eventos_inbox` y envío de eventos a colas durables mediante `notificar-core.mjs`.

El sistema tiene dos planos separados:

- **BFF Astro 7**: servidor SSR que expone las rutas bajo `src/pages/api/...`.
- **Strapi 5 sobre PostgreSQL**: almacena entidades como `estudiantes`, `matriculas`, `concesiones-acceso`, `proyectos-usuario`, `hitos-proyecto`, `entregas-practicas` y `evento-inbox`.

La seguridad se basa en HMAC-SHA256 sobre un mensaje canónico, con tolerancia temporal de ±300 segundos. La idempotencia combina claves temporales (`x-formacion-timestamp`) con claves de deduplicación explícitas (`origin_dedup_key`, `external_practice_ref`, `event_id`).

## Estructura del proyecto

Las rutas analizadas viven en dos grupos:

| Grupo | Ruta base | Propósito |
|---|---|---|
| Reservas | `/api/integrations/reservas/*` | Webhooks de concesión, matrícula y consultas de biblioteca y cursos. |
| Ecosistema | `/api/integrations/ecosistema/*` | Compromisos IwaGranja y eventos prácticos verificados desde aplicaciones externas. |

```mermaid
graph TB
Cliente["Servicio externo<br/>Reservas / IwaGranja / Espacios Plus"] --> BFF["BFF Astro 7<br/>Rutas API"]
BFF --> HMAC["Verificación HMAC<br/>hmac.mjs"]
BFF --> Strapi["Strapi 5<br/>PostgreSQL"]
BFF --> Notificar["Notificaciones<br/>notificar-core.mjs"]
Strapi --> EventosInbox["Tabla evento-inbox"]
Notificar --> N8N["Cola externa<br/>n8n webhook"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

## Componentes principales

### Autenticación HMAC canónica

La firma canónica usa el formato:

`timestamp.METHOD.pathAndQuery.sha256(rawBody)`

Los parámetros críticos son:

| Parámetro | Origen | Comportamiento |
|---|---|---|
| `secret` | Variable de entorno específica por integración | Clave HMAC compartida. |
| `timestamp` | Cabecera `x-formacion-timestamp` o `x-timestamp` | Segundos Unix; ventana ±300 s. |
| `method` | Método HTTP real | Se normaliza a mayúsculas. |
| `pathAndQuery` | `pathname + search` | Incluye consulta completa. |
| `rawBody` | Cuerpo literal antes de parsear | Para GET vacío; para POST el texto JSON exacto. |
| `signature` | Cabecera `x-formacion-signature` o `x-signature` | SHA256 hexadecimal opcionalmente prefijado con `sha256=`. |

Si falta credencial, marca `missing_credentials`. Si el timestamp no es numérico positivo, marca `invalid_timestamp`. Si la diferencia supera ±300 s, marca `timestamp_expired`. Si la longitud o el valor no coinciden, marca `signature_mismatch`.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)

### Idempotencia dual

El sistema aplica dos niveles de protección:

1. **Idempotencia temporal**: el timestamp debe estar dentro de la ventana aceptada.
2. **Deduplicación por clave estable**: `event_id`, `external_practice_ref`, `origin_dedup_key`, `iwagranja-accept-*`, `iwagranja-revoke-*` y `iwagranja-evidence-*`.

Esto protege contra reintentos de red, reenvíos de cola y duplicados sin bloquear operaciones legítimas con claves distintas.

**Fuentes de sección**
- [iwagranja-commitment.ts:36-59](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L36-L59)
- [practice-event.ts:64-76](file://src/pages/api/integrations/ecosistema/practice-event.ts#L64-L76)

### Tabla `eventos_inbox`

La entidad `evento-inbox` actúa como registro durable de eventos entrantes:

| Campo | Tipo | Observación |
|---|---|---|
| `event_id` | string único | Clave principal de idempotencia. |
| `origen` | enumeración | `reservas`, `iwagranja`, `admin`. |
| `tipo_evento` | string | Identificador semántico del evento. |
| `referencia` | string | Referencia externa vinculada. |
| `estado` | enumeración | `procesado`, `ignorado_duplicado`, `ignorado_fuera_de_orden`, `revision`, `fallido`. |
| `payload_resumen_json` | json | Resumen observable sin exponer secretos. |
| `procesado_at` | datetime | Marca de tiempo de procesamiento. |
| `error` | text | Mensaje cuando falla el procesamiento. |
| `concesiones` | relación | Uno a muchos con `concesion-acceso`. |

**Fuentes de sección**
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Externo as "Servicio externo"
participant Rutas as "Rutas API Astro"
participant HMAC as "hmac.mjs"
participant Strapi as "Strapi 5"
participant Inbox as "evento-inbox"
participant Notificar as "notificar-core.mjs"
Externo->>Rutas : "POST con cabeceras HMAC"
Rutas->>HMAC : "verifyCanonicalRequest"
HMAC-->>Rutas : "ok o razón de fallo"
alt Firma válida
Rutas->>Strapi : "Consultar o crear entidad"
Strapi->>Inbox : "Registrar evento durable"
Rutas->>Notificar : "Enviar evento a n8n"
Notificar-->>Rutas : "dispatched o reason"
Rutas-->>Externo : "Respuesta firmada verificable"
else Firma inválida
Rutas-->>Externo : "401 con motivo"
end
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [practice-event.ts:36-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L284)
- [iwagranja-commitment.ts:61-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L61-L149)
- [notificar-core.mjs:3-74](file://src/lib/notificar-core.mjs#L3-L74)

## Análisis detallado por ruta

### Rutas de reservas

#### `POST /api/integrations/reservas/access-grant`

Esta ruta es un adaptador mínimo que delega todo el flujo al controlador interno.

| Aspecto | Detalle |
|---|---|
| Método | `POST` |
| Autenticación | HMAC canónico con `FORMACION_RESERVAS_HMAC_SECRET`. |
| Cabeceras esperadas | `x-formacion-timestamp`, `x-formacion-signature`, cuerpo JSON firmado. |
| Cuerpo esperado | Objeto con campos de cliente, programa, recurso, edición y metadatos de origen. |
| Respuesta exitosa | `ok`, `enrollmentStatus`, `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `subjectKey`, `grantCodigo`, `grants`, `matriculaCodigo`. |
| Códigos habituales | `401` firma rechazada, `400` JSON inválido, `503` error upstream de Strapi. |

El flujo interno:

1. Verifica firma HMAC.
2. Parsea cuerpo JSON.
3. Llama a `strapiAction('concesiones-acceso/procesar-evento', 'POST', payload)`.
4. Normaliza `origen` a `reservas`, `iwagranja` o `admin`.
5. Envía correo de bienvenida si la concesión está activa y no es duplicado.
6. Publica evento `matricula.activada` o `matricula.revocada` hacia n8n.

```mermaid
flowchart TD
Inicio["Entrada POST access-grant"] --> Firma["Verificar HMAC canónico"]
Firma --> FirmaOk{"¿Firma válida?"}
FirmaOk --> |No| Error401["401 firma rechazada"]
FirmaOk --> |Sí| Parse["Parsear JSON"]
Parse --> ParseOk{"¿JSON válido?"}
ParseOk --> |No| Error400["400 invalid_json"]
ParseOk --> |Sí| Accion["strapiAction concesiones-acceso/procesar-evento"]
Accion --> Correo["Correo de bienvenida si activo"]
Accion --> Notificar["Publicar matricula.activada o matricula.revocada"]
Correo --> Respuesta["Respuesta ok con estado de matrícula"]
Notificar --> Respuesta
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

#### `POST /api/integrations/reservas/enrollment`

Es idéntica a `access-grant` en comportamiento: ambos apuntan a `handleReservasGrantWebhook`. Esto permite compatibilidad con clientes antiguos que aún envían `enrollment` mientras el contrato canónico es `access-grant`.

**Fuentes de sección**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

#### `GET /api/integrations/reservas/mi-biblioteca`

Consulta la biblioteca personal usando identidad explícita.

| Aspecto | Detalle |
|---|---|
| Método | `GET` |
| Autenticación | HMAC canónico con `FORMACION_RESERVAS_HMAC_SECRET`. |
| Parámetros | `subjectKey` o `email` (obligatorio uno). |
| Validación | `email` debe coincidir con expresión regular básica. |
| Respuesta exitosa | `ok`, `subjectKey`, `items`, `grantsCount`, `agenda`. |
| Códigos habituales | `401` firma rechazada, `400` parámetro faltante o email inválido, `500` error de consulta. |

La resolución sigue este orden:

1. `estudianteDocumentId` si se proporciona.
2. `subjectKey`.
3. `email` insensible a mayúsculas.

Si no hay estudiante, devuelve una biblioteca vacía con `subjectKey` nulo.

**Fuentes de sección**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)

#### `GET /api/integrations/reservas/mis-cursos`

Devuelve matrícula activa más recomendados.

| Aspecto | Detalle |
|---|---|
| Método | `GET` |
| Autenticación | HMAC canónico con `FORMACION_RESERVAS_HMAC_SECRET`. |
| Parámetros | `email` obligatorio. |
| Respuesta exitosa | `ok`, `matriculas`, `recomendados`. |
| Códigos habituales | `401` firma rechazada, `400` email inválido, `500` error de consulta. |

Cada matrícula incluye código, estado, progreso, QR, asistencia, programa con categoría y portada, edición opcional y certificado opcional. Los recomendados están limitados a 12 programas publicados.

**Fuentes de sección**
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

### Rutas del ecosistema

#### `POST /api/integrations/ecosistema/iwagranja-commitment`

Maneja compromisos de IwaGranja con acciones `status`, `accept`, `preview`, `share` y `revoke`.

| Aspecto | Detalle |
|---|---|
| Método | `POST` |
| Autenticación | HMAC canónico con `IWAGRANJA_PROJECT_HMAC_SECRET`. |
| Cuerpo esperado | `action`, `userId`, `farmId`, `projectId`, `commitmentId`, `version`, `evidence`. |
| Respuesta exitosa | `commitments`, `accepted`, `revoked`, `confirmed`, `evidenceId`, `confirmationId`. |
| Códigos habituales | `401` solicitud inválida, `400` JSON inválido o acción inválida, `409` compromiso cambiado, revocado o evidencia no corresponde, `503` error de verificación. |

La lógica verifica:

1. Firma HMAC.
2. UUID de `userId` y `farmId`.
3. Acción permitida.
4. Proyectos activos con matrícula activa y edición en estado permitido.
5. Versión derivada de hito mediante digest de título, versión y actividades.
6. Consentimiento único por `(userId, farmId, projectId, commitmentId, version)`.

```mermaid
flowchart TD
Entrada["POST iwagranja-commitment"] --> Firma["Verificar HMAC IWAGRANJA_PROJECT_HMAC_SECRET"]
Firma --> Validar{"¿UUID y acción válidos?"}
Validar --> |No| Error400["400 acción inválida"]
Validar --> |Sí| Buscar["Buscar proyectos-usuario activos"]
Buscar --> Elegible{"¿Matrícula activa y edición válida?"}
Elegible --> |No| SinCompromiso["Sin compromisos elegibles"]
Elegible --> |Sí| Version["Calcular versión del hito"]
Version --> Accion{"¿Acción?"}
Accion --> |status| Status["Retornar accepted y revoked"]
Accion --> |accept| Aceptar["Guardar iwagranja-accept-consent"]
Accion --> |revoke| Revocar["Validar aceptación previa y guardar iwagranja-revoke-consent"]
Accion --> |preview| Preview["Validar evidencia y retornar preview"]
Accion --> |share| Compartir["Guardar iwagranja-evidence-id"]
Aceptar --> RespuestaOK["200 confirmado"]
Revocar --> RespuestaOK
Preview --> RespuestaOK
Compartir --> RespuestaOK
```

**Fuentes del diagrama**
- [iwagranja-commitment.ts:61-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L61-L149)

**Fuentes de sección**
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)

#### `POST /api/integrations/ecosistema/practice-event`

Procesa prácticas verificadas desde IwaGranja o Espacios Plus.

| Aspecto | Detalle |
|---|---|
| Método | `POST` |
| Autenticación | HMAC canónico con secreto dinámico según `origen`. |
| Cuerpo esperado | Evento normalizado por `normalizeExternalPracticeEvent`. |
| Respuesta exitosa | `ok`, `duplicate`, `eventId`, `subjectKey`, `linkedProyectoDocId`, `linkedHitoDocId`, `linkedEntregaDocId`. |
| Códigos habituales | `400` JSON inválido o validación fallida, `401` firma HMAC inválida, `422` identidad no resuelta, `500` error de procesamiento. |

La resolución de secreto es:

| `origen` | Orden de variables |
|---|---|
| `iwagranja_app` | `FORMACION_IWAGRANJA_SSO_SECRET`, luego `FORMACION_ECOSISTEMA_HMAC_SECRET`. |
| `espacios_plus` | `FORMACION_ESPACIOS_HMAC_SECRET`, luego `FORMACION_RESERVAS_HMAC_SECRET`, luego `FORMACION_ECOSISTEMA_HMAC_SECRET`. |

El flujo crítico es:

1. Parsear JSON.
2. Normalizar evento.
3. Verificar firma HMAC.
4. Comprobar `event_id` en `eventos-inbox`.
5. Resolver identidad con `resolveStudentIdentity`.
6. Crear estudiante con `upsertEstudiante` si no existe.
7. Vincular o crear proyecto personal.
8. Completar o crear hito.
9. Vincular entrega práctica si hay matrícula activa en programa y lección.
10. Registrar evento durable en `eventos-inbox`.
11. Emitir evento xAPI `verified_field_check`.

```mermaid
sequenceDiagram
participant Ecosistema as "IwaGranja / Espacios Plus"
participant Route as "practice-event.ts"
participant HMAC as "hmac.mjs"
participant Identity as "resolveStudentIdentity"
participant Strapi as "Strapi 5"
participant Inbox as "evento-inbox"
participant XAPI as "emitLearningEvent"
Ecosistema->>Route : "POST evento práctico"
Route->>HMAC : "verifyCanonicalRequest"
HMAC-->>Route : "ok o razón"
Route->>Strapi : "Buscar event_id en eventos-inbox"
Strapi-->>Route : "duplicado o nuevo"
Route->>Identity : "Resolver subjectKey y estudiante"
Identity-->>Route : "identidad estable"
Route->>Strapi : "Crear o actualizar proyecto, hito, entrega"
Route->>Inbox : "Registrar evento durable"
Route->>XAPI : "Emitir verified_field_check"
Route-->>Ecosistema : "ok, eventId, enlaces"
```

**Fuentes del diagrama**
- [practice-event.ts:36-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L284)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)

### Sincronización con reservas

`reservas-sync.ts` no es una ruta pública, pero es parte esencial del contrato entre Formación y Reservas:

| Función | Responsabilidad |
|---|---|
| `buildReservasPortalUrls` | Construye URLs de aprendizaje, login y registro. |
| `ensureClienteEnReservas` | Asegura cliente en Reservas con `X-Sync-Token`. |
| `syncRecursoToReservas` | Sincroniza recurso u oferta con disponibilidad, precio y metadatos. |
| `syncProgramaToReservas` | Resuelve bundle y sincroniza programa. |
| `syncAllFormacionToReservas` | Recorre recursos publicados y reporta `synced`, `skipped`, `errors`. |

Las llamadas usan `RESERVAS_API_URL`, `RESERVAS_PUBLIC_URL`, `APP_URL` y `RESERVAS_SYNC_TOKEN`. Las respuestas HTTP no exitosas lanzan errores con contexto de slug.

**Fuentes de sección**
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

### Envío de eventos a n8n

`notificar-core.mjs` construye y envía webhooks firmados:

| Aspecto | Detalle |
|---|---|
| Payload | `schemaVersion`, `service`, `eventId`, `eventType`, `timestamp`, `data`. |
| Cabeceras | `Content-Type`, `Idempotency-Key`, `x-formacion-event`, `x-formacion-timestamp`, `x-formacion-signature`. |
| Timeout | 6000 ms. |
| Resultado | `{ dispatched, status?, skipped?, reason? }`. |

`notificar.ts` expone `notificarEventoFormacion` con tipos restringidos:

- `matricula.activada`
- `matricula.revocada`
- `asistencia.confirmada`
- `programa.completado`
- `certificado.emitido`
- `entrega.enviada`
- `entrega.revisada`

El webhook se omite silenciosamente si `N8N_FORMACION_WEBHOOK_URL` está vacío.

**Fuentes de sección**
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)
- [notificar-core.test.mjs:18-61](file://tests/notificar-core.test.mjs#L18-L61)

## Análisis de dependencias

```mermaid
graph LR
AccessGrant["access-grant.ts"] --> Handler["reservas-grant-handler.ts"]
Enrollment["enrollment.ts"] --> Handler
MiBiblioteca["mi-biblioteca.ts"] --> HMAC["hmac.mjs"]
MiBiblioteca --> Loader["mi-biblioteca-loader.ts"]
MisCursos["mis-cursos.ts"] --> HMAC
PracticeEvent["practice-event.ts"] --> HMAC
PracticeEvent --> Projects["kh-projects-core.mjs"]
PracticeEvent --> Ecosystem["kh-ecosistema-core.mjs"]
PracticeEvent --> XAPI["kh-xapi.ts"]
Commitment["iwagranja-commitment.ts"] --> HMAC
Commitment --> Strapi["lib/strapi"]
Handler --> Notificar["notificar.ts"]
Notificar --> NotificarCore["notificar-core.mjs"]
NotificarCore --> HMAC
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

## Consideraciones de rendimiento

- **Evitar lecturas anidadas innecesarias**: `mis-cursos.ts` ya paraleliza estudiante y programas con `Promise.all`. Reutilizar ese patrón reduce latencia.
- **Limitar paginación**: `mi-biblioteca-loader.ts` usa `pageSize: 100` en concesiones y `pageSize: 25` en activos. Mantener límites evita respuestas grandes.
- **Usar índices únicos**: `event_id` en `evento-inbox` garantiza idempotencia rápida sin escaneo completo.
- **Timeouts explícitos**: `reservas-sync.ts` usa `AbortSignal.timeout(8000)` y `15000`; `notificar-core.mjs` usa `6000`. Configurar timeouts coherentes evita hilos zombis.
- **Colas durables**: preferir reintentos con `Idempotency-Key` sobre reintentos ciegas.
- **Observabilidad mínima**: registrar `eventId`, `subjectKey`, `origen`, `tipo_evento`, `estado` y `procesado_at` desde `evento-inbox`.
- **No cachear respuestas sensibles**: todas las rutas incluyen `Cache-Control: no-store` o `private, no-store`.

[No se añaden fuentes porque esta sección ofrece orientación general basada en patrones observados]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| `401 signature_mismatch` | `rawBody` diferente al firmar, método incorrecto o `pathAndQuery` sin query. | Firmar exactamente el cuerpo textual recibido y usar `pathname + search`. |
| `401 timestamp_expired` | Diferencia mayor a ±300 s. | Sincronizar reloj del servicio externo y verificar zona horaria. |
| `401 missing_credentials` | Falta `x-formacion-timestamp` o `x-formacion-signature`. | Incluir ambas cabeceras obligatorias. |
| `400 JSON inválido` | Cuerpo no es JSON válido. | Enviar JSON UTF-8 sin BOM. |
| `400 subjectKey o email requerido` | Falta identificador en `mi-biblioteca`. | Enviar `subjectKey` o `email` válido. |
| `400 email inválido` | Email no coincide con expresión regular. | Usar email lowercase sin espacios. |
| `409 compromiso o vinculación cambió` | `projectId`, `commitmentId` o `version` no coinciden. | Consultar `status` primero y reenviar versión actual. |
| `409 consentimiento revocado` | Ya existe `iwagranja-revoke-*`. | No reintentar `accept` después de `revoke`. |
| `409 evidencia no corresponde` | `activity` no está en hito o `confirmedAt` inválido. | Validar actividad y fecha ISO antes de enviar. |
| `422 identidad no resuelta` | No se pudo crear ni resolver estudiante. | Verificar `email`, `subjectKey` y permisos de escritura. |
| `503 upstream_strapi_error` | Strapi respondió mal o cayó. | Reintentar con `Idempotency-Key` y revisar logs de Strapi. |
| `webhook_not_configured` | `N8N_FORMACION_WEBHOOK_URL` vacío. | Configurar variable de entorno antes de activar notificaciones. |

**Fuentes de sección**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [mi-biblioteca.ts:25-43](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L25-L43)
- [mis-cursos.ts:25-33](file://src/pages/api/integrations/reservas/mis-cursos.ts#L25-L33)
- [iwagranja-commitment.ts:64-79](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L64-L79)
- [iwagranja-commitment.ts:113-147](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L113-L147)
- [practice-event.ts:39-62](file://src/pages/api/integrations/ecosistema/practice-event.ts#L39-L62)
- [practice-event.ts:97-99](file://src/pages/api/integrations/ecosistema/practice-event.ts#L97-L99)
- [reservas-grant-handler.ts:122-125](file://src/lib/reservas-grant-handler.ts#L122-L125)
- [notificar-core.mjs:47-72](file://src/lib/notificar-core.mjs#L47-L72)

## Conclusión

Las rutas de reservas y ecosistema comparten un contrato claro: HMAC canónico, ventana ±300 s, idempotencia dual y respuesta determinista. `access-grant` y `enrollment` delegan en `reservas-grant-handler.ts`, que orquesta concesión, matrícula, correo y notificación a n8n. `mi-biblioteca` y `mis-cursos` exponen lectura segura mediante `subjectKey` o `email`. `iwagranja-commitment` protege compromisos con versiones derivadas y estados explícitos. `practice-event` resuelve identidad, vincula proyecto, hito y entrega, y registra todo en `evento-inbox` antes de emitir xAPI.

Para producción, priorizar:

- Firmas exactas sobre cuerpo crudo.
- `event_id` único y estable.
- `Idempotency-Key` en webhooks salientes.
- Timeouts visibles y reintentos seguros.
- Registros mínimos en `evento-inbox` para auditoría.

[No se añaden fuentes porque esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Ejemplo conceptual de solicitud firmada

Un cliente debe calcular:

1. `timestamp` en segundos Unix.
2. `pathAndQuery` como `pathname + search`.
3. `rawBody` como texto JSON exacto.
4. `canonical = timestamp.METHOD.pathAndQuery.sha256(rawBody)`.
5. `signature = HMAC-SHA256(secret, canonical)`.
6. Cabeceras:
   - `x-formacion-timestamp: <timestamp>`
   - `x-formacion-signature: <signature>`
   - `Content-Type: application/json`
   - Cuerpo: JSON firmado.

El receptor ejecuta `verifyCanonicalRequest` con los mismos valores. Si `ok` es falso, responde `401` con `reason`.

**Fuentes de sección**
- [hmac.mjs:10-19](file://src/lib/hmac.mjs#L10-L19)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [hmac.test.mjs:11-57](file://tests/hmac.test.mjs#L11-L57)

### Ejemplo conceptual de respuesta de práctica verificada

Una respuesta exitosa puede contener:

| Campo | Significado |
|---|---|
| `ok` | Indica éxito local. |
| `duplicate` | Verdadero si `event_id` ya existía. |
| `eventId` | Clave estable del evento. |
| `subjectKey` | Identidad estable del estudiante. |
| `linkedProyectoDocId` | Proyecto personal vinculado. |
| `linkedHitoDocId` | Hito completado o creado. |
| `linkedEntregaDocId` | Entrega práctica vinculada. |

**Fuentes de sección**
- [practice-event.ts:271-279](file://src/pages/api/integrations/ecosistema/practice-event.ts#L271-L279)

### Flujo de resolución de `subject_key`

```mermaid
flowchart TD
Input["subjectKey, email o estudianteDocumentId"] --> Lookup["Buscar estudiante en Strapi"]
Lookup --> Found{"¿Estudiante encontrado?"}
Found --> |Sí| UseSubject["Usar subject_key existente"]
Found --> |No| Create["upsertEstudiante con email y metadatos externos"]
Create --> Resolve["resolveStudentIdentity por documentId o email"]
Resolve --> Subject["subject_key estable"]
UseSubject --> Subject
Subject --> Output["subject_key usable para concesiones y proyectos"]
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)
- [practice-event.ts:78-99](file://src/pages/api/integrations/ecosistema/practice-event.ts#L78-L99)