# Integración access-grant y enrollment con app_reservas

<cite>
**Archivos Referenciados en Este Documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [custom-concesion-acceso.ts](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts)
- [CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
- [verify-kh03-staging.mjs](file://scripts/verify-kh03-staging.mjs)
- [verify-live-reservas-wompi-staging.mjs](file://scripts/verify-live-reservas-wompi-staging.mjs)
- [docker-compose.staging.yml](file://docker-compose.staging.yml)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto relevante para la integración](#estructura-del-proyecto-relevante-para-la-integración)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los endpoints](#análisis-detallado-de-los-endpoints)
6. [Firma HMAC canónica y variables de entorno](#firma-hmac-canónica-y-variables-de-entorno)
7. [Cuerpo del mensaje, concesión, matrícula, outbox y auditoría](#cuerpo-del-mensaje-concesión-matrícula-outbox-y-auditoría)
8. [Flujos esperados y casos límite](#flujos-esperados-y-casos-límite)
9. [Dependencias entre componentes](#dependencias-entre-componentes)
10. [Consideraciones de rendimiento y durabilidad](#consideraciones-de-rendimiento-y-durabilidad)
11. [Guía de depuración local y verificación en staging](#guía-de-depuración-local-y-verificación-en-staging)
12. [Errores comunes](#errores-comunes)
13. [Conclusiones y buenas prácticas](#conclusiones-y-buenas-prácticas)

## Introducción

Este documento describe la integración entre `app_reservas` y el BFF Astro 7 de formación para dos rutas idénticas desde el punto de vista del consumidor:

- `POST /api/integrations/reservas/access-grant`
- `POST /api/integrations/reservas/enrollment`

Ambas rutas son adaptadores mínimos que delegan todo el trabajo a `handleReservasGrantWebhook`, definido en `src/lib/reservas-grant-handler.ts`. El handler valida la firma HMAC canónica, transforma el cuerpo entrante, invoca al Strapi interno mediante `strapiAction('concesiones-acceso/procesar-evento', 'POST', ...)`, envía correo de bienvenida cuando corresponde, publica un evento de formación y devuelve una respuesta uniforme.

El contrato normativo está documentado en `docs/kh-00/CONTRATOS-API-VIGENTES.md`, que define la firma servicio-a-servicio, las reglas transaccionales de concesión y matrícula, la idempotencia dual y el comportamiento esperado ante eventos fuera de orden o revocaciones.

## Estructura del proyecto relevante para la integración

La integración se apoya en tres capas distintas:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Adaptador HTTP | `src/pages/api/integrations/reservas/access-grant.ts` | Expone `POST` y reenvía a `handleReservasGrantWebhook`. |
| Adaptador HTTP | `src/pages/api/integrations/reservas/enrollment.ts` | Alias funcionalmente idéntico al anterior. |
| Orquestador | `src/lib/reservas-grant-handler.ts` | Firma, parseo, concesión, matrícula, correo, evento y respuesta. |
| Criptografía | `src/lib/hmac.mjs` | `buildCanonicalMessage`, `signCanonicalRequest` y `verifyCanonicalRequest`. |
| Ruta Strapi interna | `strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts` | Mapea `/concesiones-acceso/procesar-evento` al controlador `procesarEvento`. |
| Contrato normativo | `docs/kh-00/CONTRATOS-API-VIGENTES.md` | Define autenticación HMAC, payload, reglas AJ-02, AJ-07, AJ-13 y respuestas. |
| Verificador KH-03 | `scripts/verify-kh03-staging.mjs` | Ejemplo real de firma canónica y envío POST firmado. |
| Verificador E2E reservas-Wompi | `scripts/verify-live-reservas-wompi-staging.mjs` | Prueba viva contra Wompi Sandbox, outbox, reintento y revocación. |
| Entorno staging | `docker-compose.staging.yml` | Variable `FORMACION_RESERVAS_HMAC_SECRET` y otros secretos de integración. |

```mermaid
graph TB
Reservas["app_reservas"]
AccessGrant["POST /api/integrations/reservas/access-grant"]
Enrollment["POST /api/integrations/reservas/enrollment"]
Handler["handleReservasGrantWebhook<br/>reservas-grant-handler.ts"]
Hmac["verifyCanonicalRequest<br/>hmac.mjs"]
Strapi["Strapi concesiones-acceso<br/>custom-concesion-acceso.ts"]
Email["Correo de bienvenida"]
Notificar["notificarEventoFormacion"]
Outbox["Outbox pago_eventos<br/>app_reservas"]
Reservas --> AccessGrant
Reservas --> Enrollment
AccessGrant --> Handler
Enrollment --> Handler
Handler --> Hmac
Handler --> Strapi
Handler --> Email
Handler --> Notificar
Outbox -. "reintentos y entrega" .-> Handler
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [CONTRATOS-API-VIGENTES.md:1-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L1-L98)

## Componentes principales

### Adaptador `access-grant.ts`

El archivo es un adaptador Astro muy pequeño. Exporta una función `POST` tipo `APIRoute` que recibe `{ request }` y devuelve directamente el resultado de `handleReservasGrantWebhook(request)`. No realiza validación adicional ni transformación de estado.

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)

### Adaptador `enrollment.ts`

El archivo es estructuralmente idéntico al anterior. Esto cumple el requisito de alias: ambos caminos terminan en el mismo orquestador, por lo que no debe haber diferencia observable en la lógica de negocio.

**Fuentes de sección**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)

### Orquestador `reservas-grant-handler.ts`

Este archivo concentra la lógica de integración. Sus responsabilidades son:

1. Leer el cuerpo como texto sin parsear.
2. Construir `pathAndQuery` a partir de `request.url`.
3. Leer `FORMACION_RESERVAS_HMAC_SECRET`.
4. Validar la firma HMAC canónica.
5. Parsear JSON.
6. Llamar a Strapi con `concesiones-acceso/procesar-evento`.
7. Normalizar `origen` a `iwagranja`, `admin` o `reservas`.
8. Extraer `email` y `nombre` del cliente.
9. Determinar `targetSlug` a partir de `programaSlug`, `recursoSlug` o `recursos[0].recursoSlug`.
10. Enviar correo de bienvenida si la concesión está activa y hay credenciales suficientes.
11. Publicar evento `matricula.activada` o `matricula.revocada`.
12. Devolver respuesta uniforme con campos derivados de `result`.

```mermaid
flowchart TD
Inicio["Entrada POST"] --> Cuerpo["Leer rawBody y pathAndQuery"]
Cuerpo --> Secret["Leer FORMACION_RESERVAS_HMAC_SECRET"]
Secret --> Firma{"Firma HMAC válida?"}
Firma --> |No| Rechazo401["401 unauthorized"]
Firma --> |Sí| Json{"JSON válido?"}
Json --> |No| Rechazo400["400 invalid_json"]
Json --> |Sí| Strapi["POST concesiones-acceso/procesar-evento"]
Strapi --> Resultado{"Resultado ok y activo?"}
Resultado --> |Sí| Correo["Enviar correo de bienvenida"]
Resultado --> |No| Evento{"Estado active o revoked?"}
Correo --> Evento
Evento --> |Sí| Notificar["Publicar matricula.activada o matricula.revocada"]
Evento --> |No| Respuesta["Respuesta uniforme"]
Notificar --> Respuesta
Respuesta --> Fin(["Fin"])
Rechazo401 --> Fin
Rechazo400 --> Fin
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

**Fuentes de sección**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)

## Vista general de la arquitectura

La integración no es parte de Strapi ni del portal público. Es un endpoint del BFF Astro 7 que actúa como puerta segura hacia el dominio de concesiones y matrículas de Strapi.

```mermaid
sequenceDiagram
participant AppReservas as "app_reservas"
participant Astro as "BFF Astro"
participant Handler as "reservas-grant-handler.ts"
participant Hmac as "hmac.mjs"
participant Strapi as "Strapi concesiones-acceso"
participant Mail as "Correo de bienvenida"
participant Notif as "notificarEventoFormacion"
AppReservas->>Astro : POST /api/integrations/reservas/access-grant
Astro->>Handler : handleReservasGrantWebhook(request)
Handler->>Hmac : verifyCanonicalRequest(secret, timestamp, signature, method, pathAndQuery, rawBody)
Hmac-->>Handler : ok o reason
Handler->>Strapi : POST concesiones-acceso/procesar-evento
Strapi-->>Handler : result con enrollmentStatus, grantCodigo, matriculaCodigo, etc.
Handler->>Mail : sendEnrollmentWelcomeEmail si activo y email disponible
Handler->>Notif : notificarEventoFormacion(matricula.activada o matricula.revocada)
Handler-->>AppReservas : { ok, enrollmentStatus, duplicate, ignoredOutOfOrder, reviewRequired, ... }
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)

## Análisis detallado de los endpoints

### Método HTTP y ruta

| Campo | Valor |
|---|---|
| Método | `POST` |
| Ruta | `/api/integrations/reservas/access-grant` |
| Ruta alternativa | `/api/integrations/reservas/enrollment` |
| Consumidor esperado | `app_reservas` |
| Formato de entrada | `application/json` |
| Formato de salida | `application/json` |
| Caché | `Cache-Control: no-store` |

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:8-12](file://src/lib/reservas-grant-handler.ts#L8-L12)

### Cabeceras requeridas

| Cabecera | Descripción | Comportamiento en el código |
|---|---|---|
| `Content-Type` | Debe ser `application/json`. | El adaptador no valida explícitamente esta cabecera; el parseo JSON falla con `invalid_json` si el cuerpo no es JSON válido. |
| `x-formacion-timestamp` | Marca de tiempo Unix en segundos. | Se usa primero. Si falta, se intenta `x-timestamp`. |
| `x-formacion-signature` | Firma HMAC-SHA256 canónica. | Se usa primero. Si falta, se intenta `x-signature`. |
| `Authorization` | No es usada por este endpoint. | La autenticación es por HMAC canónico, no por token bearer. |

Si faltan `timestamp` o `signature`, o si `FORMACION_RESERVAS_HMAC_SECRET` está vacío, la verificación devuelve `missing_credentials`.

**Fuentes de sección**
- [reservas-grant-handler.ts:14-30](file://src/lib/reservas-grant-handler.ts#L14-L30)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Firma HMAC canónica

La firma canónica se construye con la función `buildCanonicalMessage`, que concatena:

```
timestamp.METHOD.pathAndQuery.sha256(rawBody)
```

Los valores son:

| Elemento | Origen |
|---|---|
| `timestamp` | Cabecera `x-formacion-timestamp` o `x-timestamp`. |
| `METHOD` | `request.method`, convertido a mayúsculas. |
| `pathAndQuery` | `url.pathname + url.search`. |
| `rawBody` | Cuerpo original leído como texto antes de parsear JSON. |
| `sha256(rawBody)` | Hash hexadecimal SHA-256 del cuerpo UTF-8. |

La verificación incluye:

1. Chequeo de credenciales presentes.
2. Validación numérica positiva del timestamp.
3. Ventana temporal máxima de `±300s`.
4. Comparación constante de longitud.
5. Comparación constante de bytes con `timingSafeEqual`.
6. Eliminación opcional del prefijo `sha256=` antes de comparar.

**Fuentes de sección**
- [hmac.mjs:6-56](file://src/lib/hmac.mjs#L6-L56)
- [reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)

### Variables de entorno implicadas

| Variable | Uso | Ubicación relevante |
|---|---|---|
| `FORMACION_RESERVAS_HMAC_SECRET` | Secreto HMAC para verificar `app_reservas`. | Leído directamente en `reservas-grant-handler.ts`. |
| `STAGING_RESERVAS_HMAC_SECRET` | Inyecta `FORMACION_RESERVAS_HMAC_SECRET` en staging. | `docker-compose.staging.yml`. |
| `RESERVAS_API_URL` | Base URL para operaciones internas de reservas. | `docker-compose.staging.yml`. |
| `RESERVAS_PUBLIC_URL` | URL pública de reservas. | `docker-compose.staging.yml`. |
| `RESERVAS_SYNC_TOKEN` | Token para sincronización de catálogo. | `docker-compose.staging.yml`. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | Destino de correo de bienvenida. | `docker-compose.staging.yml`. |
| `STRAPIToken` y `STRAPI_URL` | Conexión interna a Strapi. | `docker-compose.staging.yml`. |

Nunca se deben exponer valores reales de secretos en logs, pruebas ni documentación pública.

**Fuentes de sección**
- [reservas-grant-handler.ts:17](file://src/lib/reservas-grant-handler.ts#L17)
- [docker-compose.staging.yml:111-142](file://docker-compose.staging.yml#L111-L142)

### Cuerpo del mensaje

El contrato normativo indica que el payload puede contener ofertas simples o paquetes multi-recurso. Los campos más relevantes consumidos por el handler son:

| Campo | Tipo esperado | Uso en el handler |
|---|---|---|
| `eventId` | Cadena | Usado como identificador base del evento de formación. |
| `eventType` | Cadena | Contexto del evento; el handler no decide el flujo por este campo. |
| `occurredAt` | Fecha ISO | Contexto del evento. |
| `origenActivacion` | Cadena | Se propaga como `origenActivacion` en el evento de formación. |
| `reference` | Cadena | Se propaga como `reference` en el evento de formación. |
| `offerCode` | Cadena | Parte del contexto contractual. |
| `recursos` | Array | Se usa `recursos[0]?.recursoSlug` como respaldo para `targetSlug`. |
| `cliente.email` | Cadena | Se normaliza a minúsculas y trim. |
| `cliente.nombre` | Cadena | Se usa como nombre del estudiante; si falta, se usa `'Estudiante'`. |
| `cliente.reservasUserId` | Cadena | Contexto de identidad externa. |
| `cliente.reservasClienteId` | Cadena | Contexto de identidad externa. |
| `cliente.iwagranjaUserId` | Cadena | Contexto de identidad externa. |
| `programaSlug` | Cadena | Prioridad principal para `targetSlug`. |
| `recursoSlug` | Cadena | Segunda prioridad para `targetSlug`. |

El handler también corrige `origen`: si el valor es `iwagranja` o `admin`, se conserva; de otro modo, se establece `reservas`.

**Fuentes de sección**
- [CONTRATOS-API-VIGENTES.md:40-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L40-L69)
- [reservas-grant-handler.ts:32-56](file://src/lib/reservas-grant-handler.ts#L32-L56)

### Respuesta esperada

La respuesta exitosa tiene forma uniforme:

| Campo | Tipo | Significado |
|---|---|---|
| `ok` | Boolean | Indica éxito del procesamiento. |
| `enrollmentStatus` | Cadena | Estado devuelto por Strapi; por defecto `active`. |
| `duplicate` | Boolean | Concesión ya existente. |
| `ignoredOutOfOrder` | Boolean | Evento ignorado por orden temporal o revocación previa. |
| `reviewRequired` | Boolean | Conflicto de identidad que requiere revisión manual. |
| `reason` | Cadena u nulo | Razón adicional del procesador. |
| `subjectKey` | Cadena u nulo | Identidad interna resuelta. |
| `grantCodigo` | Cadena u nulo | Código de concesión. |
| `grants` | Array | Lista de concesiones asociadas. |
| `matriculaCodigo` | Cadena u nulo | Código de matrícula cuando aplica. |

Las respuestas de error inmediatas son:

| Estado | Cuerpo | Causa |
|---|---|---|
| `401` | `{ ok: false, error: "unauthorized" }` | Fallo de firma HMAC o credenciales faltantes. |
| `400` | `{ ok: false, error: "invalid_json" }` | Cuerpo no parseable como JSON. |
| `503` | `{ ok: false, error: "upstream_strapi_error" }` | Excepción al llamar a Strapi. |

**Fuentes de sección**
- [reservas-grant-handler.ts:8-12](file://src/lib/reservas-grant-handler.ts#L8-L12)
- [reservas-grant-handler.ts:28-37](file://src/lib/reservas-grant-handler.ts#L28-L37)
- [reservas-grant-handler.ts:110-125](file://src/lib/reservas-grant-handler.ts#L110-L125)

## Cuerpo del mensaje, concesión, matrícula, outbox y auditoría

### Coordinación de concesión

El endpoint no implementa la lógica de concesión. Delega a Strapi mediante:

```
strapiAction('concesiones-acceso/procesar-evento', 'POST', bodyNormalizado)
```

La ruta Strapi expone `POST /concesiones-acceso/procesar-evento` y enruta al controlador `api::concesion-acceso.concesion-acceso.procesarEvento`.

Las reglas contractuales exigen:

- Resolución de identidad por `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` o `email`.
- Idempotencia dual con `eventos_inbox.event_id` único y `origin_dedup_key` protegido por restricción `UNIQUE`.
- Cardinalidad opcional `N:1` entre `concesion-acceso` y `matricula`.
- Snapshot inmutable de oferta, versión, licencia y condiciones comerciales.
- Manejo de eventos fuera de orden.
- Revocación parcial por `reference` u `origin_dedup_key`.

**Fuentes de sección**
- [reservas-grant-handler.ts:39-43](file://src/lib/reservas-grant-handler.ts#L39-L43)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [CONTRATOS-API-VIGENTES.md:63-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L63-L69)

### Coordinación de matrícula

La matrícula se resuelve dentro del controlador Strapi. El handler solo verifica que `result.enrollmentStatus === 'active'` y que exista al menos `grantCodigo` o `matriculaCodigo`. Cuando la matrícula está activa y no hay duplicado, evento fuera de orden ni revisión requerida, el handler considera que la operación comercial fue exitosa.

**Fuentes de sección**
- [reservas-grant-handler.ts:58-84](file://src/lib/reservas-grant-handler.ts#L58-L84)
- [CONTRATOS-API-VIGENTES.md:66-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L66-L69)

### Outbox y auditoría

El handler no escribe directamente en la tabla `pago_eventos`. Ese outbox vive en `app_reservas` y se encarga de entregar eventos hacia `/api/integrations/reservas/access-grant` con reintento, backoff y visibilidad operativa. El rol de este endpoint es recibir el evento entregado por el outbox y producir resultados locales: concesión, matrícula, correo y evento de formación.

El evento de formación publicado por el handler es:

- `matricula.activada` cuando `enrollmentStatus === 'active'`.
- `matricula.revocada` cuando `enrollmentStatus === 'revoked'`.

El ID del evento usa `body.eventId` o un valor generado con `Date.now()`.

**Fuentes de sección**
- [reservas-grant-handler.ts:86-108](file://src/lib/reservas-grant-handler.ts#L86-L108)
- [CONTRATOS-API-VIGENTES.md:94-97](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L94-L97)

### Auditoría de errores

El bloque `try/catch` final captura cualquier excepción inesperada y responde `503` con `upstream_strapi_error`. Además, registra un log con `[integrations/reservas/access-grant] Error:`. El envío de correo y el evento de formación están protegidos por bloques que registran advertencias o ignoran fallos sin propagarlos como error HTTP.

**Fuentes de sección**
- [reservas-grant-handler.ts:81-84](file://src/lib/reservas-grant-handler.ts#L81-L84)
- [reservas-grant-handler.ts:107-125](file://src/lib/reservas-grant-handler.ts#L107-L125)

## Flujos esperados y casos límite

### Flujo exitoso

1. `app_reservas` envía `POST` con cuerpo JSON y firma HMAC canónica válida.
2. El adaptador Astro llama a `handleReservasGrantWebhook`.
3. La firma se valida con ventana de ±300 segundos.
4. El cuerpo se parsea como JSON.
5. Strapi procesa la concesión y, si aplica, la matrícula.
6. Si la matrícula está activa y hay email, se envía correo de bienvenida.
7. Si el estado es `active` o `revoked`, se publica el evento de formación correspondiente.
8. Se devuelve `{ ok: true, enrollmentStatus, ... }`.

```mermaid
sequenceDiagram
participant Reservas as "app_reservas"
participant Astro as "BFF Astro"
participant Handler as "reservas-grant-handler.ts"
participant Strapi as "Strapi concesiones-acceso"
participant Mail as "Correo"
participant Formacion as "Evento de formación"
Reservas->>Astro : POST firmado
Astro->>Handler : handleReservasGrantWebhook
Handler->>Strapi : procesar-evento
Strapi-->>Handler : result.ok, enrollmentStatus, códigos
Handler->>Mail : bienvenida si activo
Handler->>Formacion : matricula.activada
Handler-->>Reservas : ok true
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:39-121](file://src/lib/reservas-grant-handler.ts#L39-L121)

### Falla de firma

Si la firma no coincide, el timestamp expira o faltan credenciales, el endpoint responde `401` con `{ ok: false, error: "unauthorized" }`. Las razones posibles incluyen:

- `missing_credentials`
- `invalid_timestamp`
- `timestamp_expired`
- `signature_mismatch`

**Fuentes de sección**
- [reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Reintentos

Los reintentos provienen principalmente del outbox de `app_reservas`. El script `verify-live-reservas-wompi-staging.mjs` simula una caída temporal del BFF, envía un webhook aprobado, verifica que el evento quede pendiente en `pago_eventos` y luego espera que el reintento automático o el reintento manual entregue el evento con `deliveryStatus = delivered`.

El endpoint en sí no implementa reintento; su responsabilidad es ser idempotente gracias a las restricciones de Strapi y a la lógica de `duplicate` e `ignoredOutOfOrder`.

**Fuentes de sección**
- [verify-live-reservas-wompi-staging.mjs:434-475](file://scripts/verify-live-reservas-wompi-staging.mjs#L434-L475)
- [CONTRATOS-API-VIGENTES.md:94-97](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L94-L97)

### Caso donde la concesión ya existe

Cuando Strapi detecta un duplicado, devuelve `duplicate = true`. El handler propaga ese campo y no envía correo de bienvenida ni evento de formación, porque la condición excluye `duplicate`.

**Fuentes de sección**
- [reservas-grant-handler.ts:58-84](file://src/lib/reservas-grant-handler.ts#L58-L84)
- [reservas-grant-handler.ts:110-121](file://src/lib/reservas-grant-handler.ts#L110-L121)

### Evento fuera de orden

Si llega un evento con `occurredAt` anterior o para una `origin_dedup_key` ya marcada como revocada, el contrato exige registrar `ignorado_fuera_de_orden` en `eventos_inbox` y no reactivar automáticamente. El handler propaga `ignoredOutOfOrder` en la respuesta.

**Fuentes de sección**
- [CONTRATOS-API-VIGENTES.md:68-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L68-L69)
- [reservas-grant-handler.ts:110-121](file://src/lib/reservas-grant-handler.ts#L110-L121)

### Conflicto de identidad y revisión requerida

Si el `email` existe pero los IDs externos entran en conflicto, el contrato exige registrar el evento en `eventos_inbox` con `estado = "revision"` y retornar `{ ok: true, reviewRequired: true }`. En este caso, el handler no envía correo ni evento de formación.

**Fuentes de sección**
- [CONTRATOS-API-VIGENTES.md:64](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L64)
- [reservas-grant-handler.ts:58-84](file://src/lib/reservas-grant-handler.ts#L58-L84)

## Dependencias entre componentes

```mermaid
classDiagram
class AccesoGrantRoute {
+POST(request) Response
}
class EnrollmentRoute {
+POST(request) Response
}
class ReservasGrantHandler {
-json(body, status) Response
+handleReservasGrantWebhook(request) Response
}
class HmacVerifier {
+verifyCanonicalRequest(params) object
+buildCanonicalMessage(params) string
+sha256Hex(rawBody) string
}
class StrapiConcesiones {
+POST(concesiones-acceso/procesar-evento) object
}
class CorreoBienvenida {
+sendEnrollmentWelcomeEmail(params) void
}
class NotificarEvento {
+notificarEventoFormacion(params) void
}
AccesoGrantRoute --> ReservasGrantHandler : "delega"
EnrollmentRoute --> ReservasGrantHandler : "delega"
ReservasGrantHandler --> HmacVerifier : "verifica firma"
ReservasGrantHandler --> StrapiConcesiones : "procesa concesión"
ReservasGrantHandler --> CorreoBienvenida : "envía bienvenida"
ReservasGrantHandler --> NotificarEvento : "publica evento"
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Consideraciones de rendimiento y durabilidad

- El endpoint lee el cuerpo completo como texto antes de validar la firma. Esto garantiza que el hash incluya exactamente el payload enviado.
- La firma HMAC es O(n) respecto al tamaño del cuerpo y usa comparación constante para evitar fugas temporales.
- El correo de bienvenida y el evento de formación son operaciones secundarias. Un fallo de correo no convierte un éxito comercial en error HTTP.
- El evento de formación se envía asíncronamente con `.catch(() => {})`, por lo que su fallo no afecta el estado HTTP.
- La respuesta incluye `Cache-Control: no-store`, evitando caché intermedio sobre resultados transaccionales.
- La durabilidad real del reintento reside en `app_reservas` y su tabla `pago_eventos`; este endpoint debe permanecer idempotente para permitir reintentos seguros.

[Esta sección ofrece orientación general basada en el código analizado y no analiza archivos adicionales.]

## Guía de depuración local y verificación en staging

### Depuración local

Para probar localmente:

1. Asegúrate de tener `FORMACION_RESERVAS_HMAC_SECRET` configurado.
2. Usa la misma variable en el emisor `app_reservas`.
3. Calcula el hash SHA-256 del cuerpo JSON exacto.
4. Construye el mensaje canónico con `timestamp.METHOD.pathAndQuery.sha256(rawBody)`.
5. Firma con HMAC-SHA256 usando el secreto compartido.
6. Envía `x-formacion-timestamp` y `x-formacion-signature`.
7. Observa el log `[integrations/reservas/access-grant] Error:` si ocurre una excepción upstream.

### Verificador de salida en staging

El script `scripts/verify-live-reservas-wompi-staging.mjs` es la herramienta de verificación viva recomendada para staging. Su propósito es probar la cadena completa:

- Sincronización real de recursos pagados.
- Checkout real con Wompi Sandbox.
- Transacción DECLINED.
- Transacción APPROVED.
- Caída temporal del BFF.
- Outbox pendiente.
- Reintento automático y manual.
- Reembolso y revocación D-04.
- Descarga binaria con `ETag` y `sha256`.
- Captura SMTP.

El script carga variables desde `FORMACION_STAGING_ENV` o `RESERVAS_STAGING_ENV`, valida claves públicas y privadas de Wompi, inicia sesión de operador, estudiante y administrador de reservas, y ejecuta una secuencia de pasos verificables.

**Advertencia importante:** el propio script declara que debe usarse exclusivamente en staging y nunca contra producción.

**Fuentes de sección**
- [verify-live-reservas-wompi-staging.mjs:1-8](file://scripts/verify-live-reservas-wompi-staging.mjs#L1-L8)
- [verify-live-reservas-wompi-staging.mjs:31-45](file://scripts/verify-live-reservas-wompi-staging.mjs#L31-L45)
- [verify-live-reservas-wompi-staging.mjs:434-561](file://scripts/verify-live-reservas-wompi-staging.mjs#L434-L561)

### Verificador KH-03 como ejemplo de firma

El script `scripts/verify-kh03-staging.mjs` contiene una implementación local de firma canónica idéntica a la usada por el sistema:

```
ts.METHOD.toUpperCase().pathAndQuery.sha256(rawBody)
```

Esto sirve como referencia práctica para construir clientes compatibles con `x-formacion-timestamp` y `x-formacion-signature`.

**Fuentes de sección**
- [verify-kh03-staging.mjs:70-92](file://scripts/verify-kh03-staging.mjs#L70-L92)

### Buenas prácticas para staging y producción

| Práctica | Justificación |
|---|---|
| Nunca ejecutar `verify-live-reservas-wompi-staging.mjs` en producción | El script interactúa con Wompi Sandbox y crea datos operativos. |
| Mantener `FORMACION_RESERVAS_HMAC_SECRET` separado por entorno | Evita que staging firme con el secreto de producción. |
| Validar `x-formacion-timestamp` dentro de ±300 segundos | Previene replay antiguo sin debilitar la seguridad. |
| Firmar sobre el cuerpo JSON exacto | Cualquier serialización diferente cambia el hash. |
| Tratar `duplicate` e `ignoredOutOfOrder` como estados válidos | Garantizan idempotencia y protección contra eventos fuera de orden. |
| No confiar en el frontend para ocultar opciones de pago | La elegibilidad y disponibilidad se evalúan en el backend. |
| Usar el outbox de `app_reservas` para entregas duraderas | Protege contra caídas temporales del BFF. |
| Registrar `reviewRequired` cuando hay conflicto de identidad | Permite corrección manual sin romper la transacción. |

[Esta sección resume buenas prácticas derivadas del código y los scripts verificados.]

## Errores comunes

| Síntoma | Causa probable | Acción |
|---|---|---|
| `401 unauthorized` | Falta `x-formacion-timestamp` o `x-formacion-signature`. | Configurar ambas cabeceras. |
| `401 unauthorized` | `FORMACION_RESERVAS_HMAC_SECRET` vacío. | Verificar variables de entorno. |
| `401 unauthorized` | Timestamp fuera de ±300 segundos. | Sincronizar reloj del emisor. |
| `401 unauthorized` | Firma calculada sobre JSON formateado distinto. | Firmar sobre el mismo cuerpo que se envía. |
| `400 invalid_json` | Cuerpo no es JSON válido. | Validar JSON antes de enviar. |
| `503 upstream_strapi_error` | Strapi lanzó una excepción. | Revisar logs y la ruta `/concesiones-acceso/procesar-evento`. |
| `duplicate = true` | Concesión ya existe. | Confirmar idempotencia y no reenviar como nuevo pago. |
| `ignoredOutOfOrder = true` | Evento anterior o revocación previa. | No reactivar automáticamente. |
| `reviewRequired = true` | Conflicto de identidad entre email e IDs externos. | Abrir revisión manual en `eventos_inbox`. |
| Sin correo de bienvenida | Fallo de SMTP o ausencia de email. | Verificar configuración SMTP y `cliente.email`. |
| Sin evento de formación | `enrollmentStatus` no es `active` ni `revoked`. | Verificar resultado de Strapi. |

**Fuentes de sección**
- [reservas-grant-handler.ts:28-37](file://src/lib/reservas-grant-handler.ts#L28-L37)
- [reservas-grant-handler.ts:58-125](file://src/lib/reservas-grant-handler.ts#L58-L125)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Conclusiones y buenas prácticas

Los endpoints `/api/integrations/reservas/access-grant` y `/api/integrations/reservas/enrollment` son puertas seguras y deliberadamente minimalistas. Su diseño separa claramente:

- **Seguridad:** firma HMAC canónica con ventana temporal.
- **Orquestación:** lectura de cuerpo, normalización y respuesta uniforme.
- **Dominio:** concesión y matrícula gestionadas por Strapi.
- **Comunicación secundaria:** correo de bienvenida y evento de formación.
- **Durabilidad:** reintento y recuperación manejados por el outbox de `app_reservas`.

Las mejores prácticas para operar esta integración son:

1. Firmar siempre sobre el cuerpo JSON exacto.
2. Usar `x-formacion-timestamp` y `x-formacion-signature`.
3. Mantener secretos separados por entorno.
4. Tratar `duplicate`, `ignoredOutOfOrder` y `reviewRequired` como resultados válidos.
5. Usar `verify-kh03-staging.mjs` como referencia de firma.
6. Usar `verify-live-reservas-wompi-staging.mjs` únicamente en staging.
7. Monitorear `pago_eventos` para reintentos y auditoría.
8. No asumir que un correo o evento secundario fallido implica fracaso comercial.

[Esta sección resume hallazgos sin analizar nuevos archivos.]