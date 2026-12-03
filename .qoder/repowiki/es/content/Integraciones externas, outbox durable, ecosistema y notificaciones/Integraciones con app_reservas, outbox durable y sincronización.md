# Integraciones con app_reservas, outbox durable y sincronización

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [kh-outbox-core.mjs](file://src/lib/kh-outbox-core.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [lifecycles.ts](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [verify-kh08-staging.mjs](file://scripts/verify-kh08-staging.mjs)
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

Este documento describe la integración entre `app_formacion` y `app_reservas`, centrada en los puntos de entrada HMAC firmados, el procesador de concesiones, el outbox durable basado en Strapi, la sincronización programática de recursos y las consultas consolidadas por `subject_key`. El objetivo es explicar cómo se concede acceso por `subject_key`, cómo se inscribe al estudiante, cómo se consolidan las concesiones en la biblioteca personal y cómo se listan los cursos activos, manteniendo idempotencia, deduplicación, reintentos exponenciales y reconciliación contra reservas.

El sistema opera en dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. La autenticación de estudiante y la sesión de operador son planos distintos que no deben mezclarse. Las integraciones externas se firman con HMAC sobre un canonical request definido en `src/lib/hmac.mjs`, con control de skew temporal y sanitización de redirección antes de procesar cualquier payload.

## Estructura del proyecto

La integración se apoya en tres capas:

- Capa de exposición HTTP: rutas Astro bajo `src/pages/api/integrations/reservas/`.
- Capa de lógica de integración: módulos bajo `src/lib/` que validan firmas, construyen payloads, consumen APIs de reservas y escriben en Strapi.
- Capa de persistencia y dominio: content-types y controladores de Strapi que aplican reglas de idempotencia, deduplicación y estados de concesión.

```mermaid
graph TB
Reservas["app_reservas"] --> |POST firmado| AccessGrant["Ruta access-grant.ts"]
Reservas --> |POST firmado| Enrollment["Ruta enrollment.ts"]
Reservas --> |GET firmado| MiBiblioteca["Ruta mi-biblioteca.ts"]
Reservas --> |GET firmado| MisCursos["Ruta mis-cursos.ts"]
AccessGrant --> Handler["reservas-grant-handler.ts"]
Enrollment --> Handler
Handler --> StrapiProcesar["Strapi concesiones-acceso/procesar-evento"]
StrapiProcesar --> Outbox["Outbox durable (Strapi)"]
Outbox --> Consumidor["Consumidor programático"]
Consumidor --> StrapiProcesar
MiBiblioteca --> Loader["mi-biblioteca-loader.ts"]
MisCursos --> StrapiFetch["Consultas Strapi"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

## Componentes principales

### Punto de entrada principal para conceder acceso por subject_key

La ruta `access-grant.ts` expone un endpoint POST que delega inmediatamente en `handleReservasGrantWebhook`. Este manejador:

1. Lee el cuerpo crudo.
2. Construye `pathAndQuery` a partir de `pathname` y `search`.
3. Valida firma HMAC usando `verifyCanonicalRequest` con `x-formacion-timestamp` o `x-timestamp`, y `x-formacion-signature` o `x-signature`.
4. Parsea JSON; si falla, responde `400 invalid_json`.
5. Llama a `strapiAction('concesiones-acceso/procesar-evento', 'POST', payload)` normalizando `origen` a `reservas` salvo cuando sea `iwagranja` o `admin`.
6. Envía correo de bienvenida solo cuando la concesión está activa, no es duplicado, no fue ignorado por desorden temporal y no requiere revisión manual.
7. Publica evento `matricula.activada` o `matricula.revocada` según `enrollmentStatus`.
8. Responde con campos operativos como `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `subjectKey`, `grantCodigo` y `matriculaCodigo`.

```mermaid
sequenceDiagram
participant Cliente as "app_reservas"
participant Ruta as "access-grant.ts"
participant Handler as "reservas-grant-handler.ts"
participant HMAC as "hmac.mjs"
participant Strapi as "Strapi concesiones-acceso"
Cliente->>Ruta : POST /api/integrations/reservas/access-grant
Ruta->>Handler : handleReservasGrantWebhook(request)
Handler->>HMAC : verifyCanonicalRequest(timestamp, signature, method, pathAndQuery, rawBody)
HMAC-->>Handler : ok o reason
alt Firma válida
Handler->>Strapi : POST concesiones-acceso/procesar-evento
Strapi-->>Handler : resultado con enrollmentStatus, grantCodes, matriculaCode
Handler-->>Cliente : {ok, duplicate, ignoredOutOfOrder, reviewRequired, subjectKey, codes}
else Firma inválida
Handler-->>Cliente : {ok : false, error : reason}, 401
end
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Inscripciones mediante enrollment.ts

La ruta `enrollment.ts` es un adaptador idéntico a `access-grant.ts`: expone POST y delega en `handleReservasGrantWebhook`. Esto permite que `app_reservas` use una ruta específica para inscripciones mientras comparte toda la validación HMAC, construcción de canonical request, mapeo de origen y respuesta operativa.

**Fuentes de sección**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Consolidación de concesiones en mi-biblioteca.ts

La ruta `mi-biblioteca.ts` expone GET firmado y consoliona las concesiones del estudiante por `subject_key` o email válido. Su flujo es:

1. Validar firma HMAC con `rawBody` vacío porque es GET.
2. Exigir `subjectKey` o un `email` válido.
3. Llamar a `loadPersonalLibraryByIdentity`.
4. Devolver `{ok:true,...library}` o error `500`.

`loadPersonalLibraryByIdentity` resuelve primero al estudiante por `documentId`, `subject_key` o email, luego carga concesiones agrupadas por recurso, evalúa vigencia, ediciones, matrícula, QR, asistencia, versiones accesibles y agenda personal.

```mermaid
flowchart TD
Inicio["GET /api/integrations/reservas/mi-biblioteca"] --> Firmar["Verificar firma HMAC"]
Firmar --> Ok{"¿Firma válida?"}
Ok --> |No| Error401["{ok:false,error}, 401"]
Ok --> |Sí| Parametros["Extraer subjectKey y email"]
Parametros --> Validar{"subjectKey o email válido"}
Validar --> |No| Error400["{ok:false,error:'subjectKey o email válido requerido'}, 400"]
Validar --> |Sí| Cargar["loadPersonalLibraryByIdentity"]
Cargar --> Resultado["{ok:true,subjectKey,items,grantsCount,agenda}"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)

**Fuentes de sección**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

### Listado de cursos activos en mis-cursos.ts

La ruta `mis-cursos.ts` expone GET firmado y devuelve matrícula activa, progreso, edición, certificado y recomendados. Su flujo es:

1. Validar firma HMAC.
2. Exigir email válido.
3. Consultar estudiante y programas publicados en paralelo.
4. Si existe estudiante, cargar matrículas con programa, módulo, lecciones, edición y certificado.
5. Mapear cada matrícula a un objeto de curso con categoría, portada, primera lección y metadatos.
6. Incluir hasta 12 recomendados.

**Fuentes de sección**
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

### Canonical request y firma HMAC

`hmac.mjs` define el canonical request como `timestamp.METHOD.pathAndQuery.sha256(rawBody)`. Sus responsabilidades clave son:

- `buildCanonicalMessage` concatena timestamp, método mayúscula, pathAndQuery y SHA-256 hex del cuerpo.
- `signCanonicalRequest` genera timestamp numérico, mensaje canónico y firma HMAC-SHA256.
- `verifyCanonicalRequest` valida credenciales, timestamp finito, skew ±300 segundos, longitud de firma y comparación segura con `timingSafeEqual`.
- `sanitizeRedirectPath` rechaza rutas relativas peligrosas, dobles barras y backslashes, devolviendo `/mi-aprendizaje` como fallback.
- `verifySsoPayload` aplica validación adicional de `exp`, longitud mínima de nonce, formato de email y sanitización de claims.

```mermaid
flowchart TD
Entrada["verifyCanonicalRequest(secret, timestampHeader, signatureHeader, method, pathAndQuery, rawBody)"] --> Credenciales{"secret, timestamp y signature presentes"}
Credenciales --> |No| Fallo1["{ok:false,reason:'missing_credentials'}"]
Credenciales --> |Sí| Tiempo{"timestamp numérico positivo"}
Tiempo --> |No| Fallo2["{ok:false,reason:'invalid_timestamp'}"]
Tiempo --> |Sí| Skew{"|nowSec - tsNum| ≤ 300 s"}
Skew --> |No| Fallo3["{ok:false,reason:'timestamp_expired'}"]
Skew --> |Sí| Esperado["Calcular expected = HMAC-SHA256(canonical)"]
Esperado --> Longitud{"longitud proporcionada == longitud esperada"}
Longitud --> |No| Fallo4["{ok:false,reason:'signature_mismatch'}"]
Longitud --> |Sí| Seguro{"timingSafeEqual(provided, expected)"}
Seguro --> |No| Fallo5["{ok:false,reason:'signature_mismatch'}"]
Seguro --> |Sí| Aceptado["{ok:true}"]
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Outbox durable basado en Strapi

`kh-outbox-core.mjs` define la semántica del outbox durable:

- `computeFormacionOutboxEventId` produce un identificador estable a partir de `reference`, `transactionId`, `eventType` y `targetSlug`.
- `mapFormacionEventType` normaliza eventos de pago, activación, reembolso, cancelación, revocación y expiración hacia `grant.activated`, `grant.revoked` o `grant.expired`.
- `computeNextRetryIso` calcula el siguiente intento usando retrasos exponenciales predefinidos.
- `classifyOutboxDeliveryResponse` clasifica respuestas en `accepted`, `retryable`, `review_required` o `integration_error`.
- `buildFormacionAccessGrantPayload` construye el payload firmado y normalizado para concesiones desde reservas.

Los valores notables son:

| Concepto | Valor o comportamiento |
|---|---|
| Retrasos de reintento | `[30_000, 120_000, 600_000, 1_800_000, 7_200_000, 86_400_000]` milisegundos |
| Intentos automáticos máximos | longitud de la lista más uno |
| Lease | `90_000` milisegundos |
| Clasificación retryable | errores de red, `429`, `≥500`, `status === 0` |
| Clasificación review_required | `400`, `404`, `409`, `422`, `body.reviewRequired` |
| Payload de concesión | incluye `eventId`, `eventType`, `occurredAt`, `origenActivacion`, `reference`, `recursos`, `cliente` |

**Fuentes de sección**
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

### Consumidor programático reservas-sync.ts

`reservas-sync.ts` implementa el consumidor programático y la sincronización bidireccional de recursos:

- `buildReservasPortalUrls` construye URLs de aprendizaje, login y registro con parámetros seguros.
- `ensureClienteEnReservas` asegura cliente en reservas mediante `X-Sync-Token` y timeout de 8 segundos.
- `syncRecursoToReservas` evalúa disponibilidad, traduce modalidad, resuelve slug, aliado, comisión, precio, moneda, metadata y publica en `/api/admin/recursos/sync`.
- `syncProgramaToReservas` carga bundle, selecciona oferta y evalúa readiness antes de sincronizar.
- `syncAllFormacionToReservas` itera recursos publicados, agrupa por edición, registra éxito, omisiones y errores.

```mermaid
flowchart TD
Inicio["syncAllFormacionToReservas()"] --> Cargar["strapiFetch recursos-conocimiento published"]
Cargar --> Iterar["Iterar recurso"]
Iterar --> Bundle["loadKnowledgeResourceBundle"]
Bundle --> Oferta["selectOfferForRequest(bundle)"]
Oferta --> Readiness["evaluateBundleReadiness(bundle, oferta)"]
Readiness --> Sync["syncRecursoToReservas(recurso, oferta, readiness, edicion)"]
Sync --> Respuesta{"HTTP ok y json.ok"}
Respuesta --> |Sí| Actualizar["strapiUpdate ediciones-cohortes sincronizado_reservas_at"]
Respuesta --> |No| Lanzar["throw Error HTTP status"]
Actualizar --> Reporte["acumular synced, skipped, errors"]
Lanzar --> Reporte
Reporte --> Fin["{ok, synced, skipped, errors}"]
```

**Fuentes del diagrama**
- [reservas-sync.ts:134-335](file://src/lib/reservas-sync.ts#L134-L335)

**Fuentes de sección**
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

### Procesador con idempotencia dual y deduplicación por origin_dedup_key

El procesador real reside en Strapi. `reservas-grant-handler.ts` envía el evento a `concesiones-acceso/procesar-evento`, y el controlador de Strapi aplica:

- Cálculo de `origin_dedup_key` a partir de `origenActivacion`, `referenciaExterna`, `ofertaCodigo`, `subjectKey` y `recursoId`.
- Búsqueda previa por `origin_dedup_key`.
- Activación que crea matrícula si falta, actualiza estado pendiente a activo, completa datos faltantes y emite concesión única.
- Revocación o expiración que busca por `subject_key`, `recurso` y `referencia_externa`, y crea tombstone preventivo cuando no hay concesión activa pero sí revocación tardía.
- Ciclo de vida que exige `origin_dedup_key` y `subject_key`, valida `version_inicial` como semver, fuerza `expira_at` en `time_boxed` y prohíbe reactivar directamente una concesión ya revocada.

```mermaid
flowchart TD
Evento["procesar-evento(origenActivacion, reference, subjectKey, recurso)"] --> Dedup["computeOriginDedupKey"]
Dedup --> Buscar["buscar por origin_dedup_key"]
Buscar --> Activo{"¿Es activación?"}
Activo --> |Sí| Matricula{"¿Matrícula existente?"}
Matricula --> |No| CrearMat["crear matrícula activa"]
Matricula --> |Sí| ActualizarMat["actualizar estado si no completada ni activa"]
CrearMat --> Concesion{"¿Concesión existente?"}
ActualizarMat --> Concesion
Concesion --> |No| CrearGrant["crear concesión con origin_dedup_key"]
Concesion --> |Sí| Completar["completar datos faltantes"]
Activo --> |No| Revocar["revocar o expirar por referencia o origen"]
Revocar --> Tombstone{"¿Sin concesión activa?"}
Tombstone --> |Sí| Tomb["crear tombstone revocado"]
Tombstone --> |No| Aplicar["actualizar concesiones encontradas"]
```

**Fuentes del diagrama**
- [concesion-acceso.ts:480-730](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L480-L730)
- [lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [concesion-acceso.ts:480-730](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L480-L730)
- [lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "app_reservas"
RAPI["API de reservas"]
end
subgraph "BFF Astro formacion"
Routes["Rutas integrations/reservas"]
HMAC["hmac.mjs"]
Handler["reservas-grant-handler.ts"]
Outbox["kh-outbox-core.mjs"]
Sync["reservas-sync.ts"]
Library["mi-biblioteca-loader.ts"]
end
subgraph "Strapi 5 PostgreSQL"
Procesar["concesiones-acceso/procesar-evento"]
OutboxTable["Tabla outbox durable"]
Grants["concesion-acceso"]
Matriculas["matricula"]
Estudiantes["estudiante"]
end
RAPI --> Routes
Routes --> HMAC
Routes --> Handler
Handler --> Procesar
Procesar --> Grants
Procesar --> Matriculas
Outbox --> OutboxTable
Sync --> RAPI
Library --> Estudiantes
Library --> Grants
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [concesion-acceso.ts:480-730](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L480-L730)

## Análisis detallado de componentes

### Esquema de mensaje del webhook de concesión

El payload esperado por `reservas-grant-handler.ts` debe contener al menos:

| Campo | Tipo | Obligatorio | Observación |
|---|---|---|---|
| `eventId` | string | Sí | Se propaga a eventos internos y respuestas. |
| `eventType` | string | Sí | Se normaliza a `grant.activated`, `grant.revoked` o `grant.expired`. |
| `occurredAt` | ISO string | No | Marca temporal del evento original. |
| `origenActivacion` | string | No | Por defecto `pago_reservas`. |
| `reference` | string | Recomendado | Parte del `origin_dedup_key`. |
| `offerCode` | string | No | Normalizado y presente solo si existe. |
| `amountInCents` | number | No | Redondeado y presente solo si es finito y mayor que cero. |
| `currency` | string | No | Mayúsculas, por defecto `COP`. |
| `recursos` | array | No | Cada elemento puede tener `recursoSlug`, `recursoDocumentId`, `programaSlug`, `programaDocumentId`, `edicionCodigo`, `edicionDocumentId`, `offerCode`. |
| `cliente.email` | string | Sí | Minúsculas y trim. |
| `cliente.nombre` | string | No | Fallback a `Estudiante Hub` o parte local del email. |
| `cliente.reservasUserId` | string | No | Trim si existe. |
| `cliente.reservasClienteId` | string | No | Puede provenir de `documentId`. |
| `cliente.iwagranjaUserId` | string | No | Trim si existe. |

**Fuentes de sección**
- [kh-outbox-core.mjs:111-157](file://src/lib/kh-outbox-core.mjs#L111-L157)
- [reservas-grant-handler.ts:32-43](file://src/lib/reservas-grant-handler.ts#L32-L43)

### Estados del outbox y clasificación de respuestas

El outbox usa tres estados conceptuales derivados de la clasificación:

| Estado conceptual | Condición | Acción recomendada |
|---|---|---|
| Aceptado | `ok === true` y sin `reviewRequired` | Marcar entregado. |
| Reintentable | error de red, `429`, `≥500`, `status === 0` | Reintentar con delay exponencial. |
| Revisión requerida | `400`, `404`, `409`, `422`, `body.reviewRequired` | Alertar operación, no reintentar automáticamente. |
| Error de integración | otro código | Registrar y escalar sin reintento ciego. |

**Fuentes de sección**
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)

### Reintentos exponenciales

Los intentos siguen la secuencia fija definida en `OUTBOX_RETRY_DELAYS_MS`. Si el servicio responde con `Retry-After`, el valor se compara con el delay base y se toma el mayor. Cuando los intentos superan `OUTBOX_MAX_AUTOMATIC_ATTEMPTS`, `computeNextRetryIso` devuelve `null`, lo que indica dead-lettering o intervención manual.

**Fuentes de sección**
- [kh-outbox-core.mjs:3-50](file://src/lib/kh-outbox-core.mjs#L3-L50)

### Dead-lettering

El dead-lettering no está codificado como cola separada en este archivo, pero su semántica queda clara:

- Cuando `currentAttempts >= OUTBOX_MAX_AUTOMATIC_ATTEMPTS`, el próximo intento es `null`.
- Los mensajes clasificados como `review_required` no deberían reintentarse automáticamente.
- La operación debe registrar el mensaje fallido, su clasificación, estado HTTP, error truncado a 160 caracteres y hora de último intento para reconciliación posterior.

**Fuentes de sección**
- [kh-outbox-core.mjs:39-50](file://src/lib/kh-outbox-core.mjs#L39-L50)
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)

### Reconciliación contra reservas

La reconciliación debe compararse contra tres fuentes:

1. Eventos originales de `app_reservas` con `eventId` y `reference`.
2. Concesiones creadas con `origin_dedup_key`.
3. Matrículas asociadas a estudiante, programa y edición.

Si un evento llega tarde, el controlador de Strapi puede marcar `outOfOrderIgnored` cuando intenta activar una concesión ya revocada, o crear un tombstone preventivo para revocaciones fuera de orden.

**Fuentes de sección**
- [concesion-acceso.ts:507-517](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L517)
- [concesion-acceso.ts:670-730](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L730)

### Errores HTTP estándar

| Código | Significado | Ejemplo de causa |
|---|---|---|
| `401` | Firma HMAC inválida o credenciales faltantes | `missing_credentials`, `invalid_timestamp`, `timestamp_expired`, `signature_mismatch`. |
| `400` | JSON inválido o parámetro obligatorio ausente | `invalid_json`, `subjectKey o email válido requerido`, `email inválido`. |
| `409` | Conflicto por deduplicación | `origin_dedup_key` ya registrado. |
| `422` | Validación de dominio rechazada | `origin_dedup_key` obligatorio o `subject_key` obligatorio. |
| `500` | Error interno inesperado | Fallo al consultar Strapi o construir biblioteca personal. |
| `503` | Error upstream de Strapi | `upstream_strapi_error`. |

**Fuentes de sección**
- [reservas-grant-handler.ts:28-37](file://src/lib/reservas-grant-handler.ts#L28-L37)
- [reservas-grant-handler.ts:110-125](file://src/lib/reservas-grant-handler.ts#L110-L125)
- [mi-biblioteca.ts:25-43](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L25-L43)
- [mis-cursos.ts:26-33](file://src/pages/api/integrations/reservas/mis-cursos.ts#L26-L33)

### Eventos duplicados

La duplicación se detecta en varios niveles:

- HMAC: mismo `timestamp`, `method`, `pathAndQuery` y `rawBody` producen misma firma.
- Outbox: `computeFormacionOutboxEventId` es determinista para `reference`, `transactionId`, `eventType` y `targetSlug`.
- Strapi: `origin_dedup_key` impide creación duplicada de concesión.
- Manejador: responde `duplicate: true` cuando el procesador indica duplicado.

**Fuentes de sección**
- [kh-outbox-core.mjs:7-21](file://src/lib/kh-outbox-core.mjs#L7-L21)
- [concesion-acceso.ts:491-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L491-L505)
- [reservas-grant-handler.ts:110-121](file://src/lib/reservas-grant-handler.ts#L110-L121)

### Desorden temporal

El desorden temporal se maneja así:

- `verifyCanonicalRequest` rechaza timestamps fuera de ±300 segundos.
- El controlador marca `outOfOrderIgnored` cuando un evento de activación llega después de una revocación.
- Para revocaciones tardías sin concesión activa, se crea un tombstone preventivo con `motivo_revocacion` derivado del evento.

**Fuentes de sección**
- [hmac.mjs:40-43](file://src/lib/hmac.mjs#L40-L43)
- [concesion-acceso.ts:507-517](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L517)
- [concesion-acceso.ts:701-730](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L701-L730)

### Fallos de red y pérdida de mensajes

Los fallos de red se clasifican como `retryable`. La pérdida de mensajes se mitiga con:

- Cuerpo crudo incluido en el canonical request.
- Identificador estable del outbox.
- `origin_dedup_key` único en Strapi.
- Reintentos exponenciales con límite explícito.
- Dead-lettering implícito cuando `computeNextRetryIso` devuelve `null`.
- Reconciliación periódica contra `eventId`, `reference` y `origin_dedup_key`.

**Fuentes de sección**
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)
- [kh-outbox-core.mjs:39-50](file://src/lib/kh-outbox-core.mjs#L39-L50)

### Latencia del consumidor

Las latencias relevantes son:

- Timeout de `ensureClienteEnReservas`: 8 segundos.
- Timeout de `syncRecursoToReservas`: 15 segundos.
- Lease del outbox: 90 segundos.
- Skew HMAC: 300 segundos.
- Reintentos: desde 30 segundos hasta 86 400 segundos.

**Fuentes de sección**
- [reservas-sync.ts:52-79](file://src/lib/reservas-sync.ts#L52-L79)
- [reservas-sync.ts:220-233](file://src/lib/reservas-sync.ts#L220-L233)
- [kh-outbox-core.mjs:3-5](file://src/lib/kh-outbox-core.mjs#L3-L5)
- [hmac.mjs:3](file://src/lib/hmac.mjs#L3)

### Monitoreo de colas

Para monitorear el outbox durable, se recomienda observar:

- Cantidad de mensajes pendientes.
- Mensajes en reintento por clase `retryable`.
- Mensajes en revisión por clase `review_required`.
- Mensajes muertos por `computeNextRetryIso === null`.
- Tiempo promedio hasta aceptación.
- Tasa de duplicados reportada por `duplicate`.
- Tasa de eventos ignorados por desorden temporal reportada por `ignoredOutOfOrder`.
- Errores HTTP por rango: `4xx`, `5xx`, `network`.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Análisis de dependencias

```mermaid
graph LR
Hmac["hmac.mjs"] --> GrantHandler["reservas-grant-handler.ts"]
GrantHandler --> StrapiAction["strapiAction"]
GrantHandler --> PortalAuth["portal-auth"]
GrantHandler --> Correo["correo"]
GrantHandler --> Notificar["notificar"]
Outbox["kh-outbox-core.mjs"] --> GrantHandler
Sync["reservas-sync.ts"] --> Domain["kh-domain-core.mjs"]
Sync --> Events["kh-events-core.mjs"]
Sync --> ResourceLoader["kh-resource-loader"]
Sync --> Strapi["strapi.ts"]
Library["mi-biblioteca-loader.ts"] --> Catalog["kh-catalog-core.mjs"]
Library --> Domain
Library --> Events
Library --> GrantCore["kh-grant-core.mjs"]
Library --> Strapi
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

## Consideraciones de rendimiento

- Evitar repetir firmas HMAC idénticas para evitar trabajo innecesario en el consumidor.
- Agrupar lecturas de biblioteca personal por `subject_key` cuando sea posible.
- Usar `Promise.all` para consultas independientes, como en `mis-cursos.ts`.
- Limitar paginaciones: 1 estudiante, 12 programas, 50 matrículas, 100 concesiones, 25 activos por versión.
- Truncar errores a 160 caracteres para reducir tamaño de registros del outbox.
- Mantener timeouts cortos en llamadas externas a reservas para no bloquear el ciclo de solicitud.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

### Firma HMAC rechazada

Verifique:

- `x-formacion-timestamp` o `x-timestamp` coincide con el servidor dentro de ±300 segundos.
- `x-formacion-signature` o `x-signature` corresponde a `sha256` del canonical request.
- `pathAndQuery` incluye pathname y search exactos.
- `rawBody` es idéntico al enviado.
- `FORMACION_RESERVAS_HMAC_SECRET` está configurado y sin espacios extra.

**Fuentes de sección**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)

### Duplicación de concesión

Si la respuesta incluye `duplicate: true`, significa que `origin_dedup_key` ya generó una concesión. No repita el envío; verifique `grantCodigo`, `matriculaCodigo` y `subjectKey`.

**Fuentes de sección**
- [reservas-grant-handler.ts:110-121](file://src/lib/reservas-grant-handler.ts#L110-L121)
- [concesion-acceso.ts:491-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L491-L505)

### Evento fuera de orden

Si aparece `ignoredOutOfOrder: true`, el evento llegó después de una revocación. El sistema registró el comportamiento sin revertir el estado final. Use reconciliación contra `reference` y `subject_key`.

**Fuentes de sección**
- [reservas-grant-handler.ts:58-66](file://src/lib/reservas-grant-handler.ts#L58-L66)
- [concesion-acceso.ts:507-517](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L517)

### Revisión requerida

Si `reviewRequired: true`, el mensaje no debe reintentarse automáticamente. Verifique `reason`, `status` y `errorCode` del cuerpo de respuesta.

**Fuentes de sección**
- [kh-outbox-core.mjs:67-74](file://src/lib/kh-outbox-core.mjs#L67-L74)

### Email o subjectKey inválidos

`mi-biblioteca.ts` exige `subjectKey` o email válido. `mis-cursos.ts` exige email válido. Ambos responden `400` con mensaje claro.

**Fuentes de sección**
- [mi-biblioteca.ts:29-33](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L29-L33)
- [mis-cursos.ts:30-33](file://src/pages/api/integrations/reservas/mis-cursos.ts#L30-L33)

### Upstream Strapi caído

El manejador responde `503 upstream_strapi_error` cuando ocurre una excepción no capturada tras llamar a `strapiAction`. Registre traza y reinicie reintento exponencial desde el outbox.

**Fuentes de sección**
- [reservas-grant-handler.ts:122-125](file://src/lib/reservas-grant-handler.ts#L122-L125)

## Conclusión

La integración entre `app_formacion` y `app_reservas` se basa en cuatro pilares: firma HMAC estricta, canonical request determinista, outbox durable con reintentos exponenciales y deduplicación por `origin_dedup_key`. Los endpoints expuestos cubren concesión, inscripción, consolidación de biblioteca y listado de cursos activos. El controlador de Strapi garantiza idempotencia dual, protección contra desorden temporal y creación de tombstones preventivos. Para operaciones confiables, combine verificación de firma, identificación estable por `eventId` y `reference`, límites de reintento, dead-lettering manual y reconciliación periódica contra reservas.

[Esta sección resume sin analizar archivos específicos.]

## Apéndices

### Ejemplos reales de payloads firmados, respuestas exitosas y casos de error

#### Payload firmado de práctica desde IwaGranja

El script `scripts/verify-kh08-staging.mjs` construye un payload de práctica con `eventId`, `origen`, `externalPracticeRef`, `proyectoCodigo`, `recursoSlug`, `programaSlug`, `leccionSlug`, `evidenciaTexto` y `cliente`. Luego firma con `signCanonicalRequest` y envía a `/api/integrations/ecosistema/practice-event`.

- Firma inválida devuelve `401`.
- Firma válida devuelve `200` con `duplicate: false` y `linkedHitoDocId`.
- Reenvío idéntico devuelve `200` con `duplicate: true`.

**Fuentes de sección**
- [verify-kh08-staging.mjs:394-454](file://scripts/verify-kh08-staging.mjs#L394-L454)

#### Webhook HMAC adicional desde Espacios Plus

El mismo script firma un segundo payload con `STAGING_RESERVAS_HMAC_SECRET` y verifica `duplicate: false` y `linkedHitoDocId`. Esto demuestra que el mecanismo HMAC y la idempotencia funcionan para múltiples orígenes externos.

**Fuentes de sección**
- [verify-kh08-staging.mjs:456-484](file://scripts/verify-kh08-staging.mjs#L456-L484)

#### Respuesta exitosa de access-grant

Una respuesta exitosa típica incluye:

| Campo | Significado |
|---|---|
| `ok` | Indica que el webhook fue aceptado. |
| `enrollmentStatus` | `active` o `revoked`. |
| `duplicate` | Verdadero si el evento ya fue procesado. |
| `ignoredOutOfOrder` | Verdadero si el evento llegó después de revocación. |
| `reviewRequired` | Verdadero si requiere intervención manual. |
| `subjectKey` | Identificador canónico del estudiante. |
| `grantCodigo` | Código de la concesión creada o reutilizada. |
| `matriculaCodigo` | Código de matrícula asociada. |

**Fuentes de sección**
- [reservas-grant-handler.ts:110-121](file://src/lib/reservas-grant-handler.ts#L110-L121)

#### Caso de error por firma inválida

Cuando `verifyCanonicalRequest` falla, la respuesta es:

```json
{
  "ok": false,
  "error": "signature_mismatch"
}
```

con estado `401`.

**Fuentes de sección**
- [reservas-grant-handler.ts:28-30](file://src/lib/reservas-grant-handler.ts#L28-L30)
- [hmac.mjs:31-55](file://src/lib/hmac.mjs#L31-L55)

### Cómo verificar cada integración desde scripts/verify-khNN-staging.mjs

Los scripts `scripts/verify-khNN-staging.mjs` son verificadores de evidencia por incremento KH-01 a KH-09 contra staging. No son pruebas unitarias. Deben usarse como gate de salida antes de promover cambios.

Puntos clave:

- Cargan variables desde `STAGING_ENV_FILE`.
- Autentican operador y crean sesiones de estudiante mediante SSO firmado.
- Ejecutan flujos reales contra el BFF y Strapi.
- Capturan screenshots con Chromium para evidencia visual.
- Imprimen resumen JSON con checks aprobados.

Para verificar la integración de reservas:

1. Configure `STAGING_APP_URL`, `STAGING_STRAPI_URL`, `STAGING_STRAPI_TOKEN` y secretos HMAC.
2. Ejecute el script correspondiente al incremento KH-08 u otro según necesidad.
3. Revise el JSON de resumen y los screenshots generados.
4. No confunda el output del script con `npm test`; este último ejecuta pruebas unitarias locales bajo `tests/*.test.mjs`.

**Fuentes de sección**
- [verify-kh08-staging.mjs:1-551](file://scripts/verify-kh08-staging.mjs#L1-L551)