# Idempotencia dual, deduplicación origin_dedup_key y registro en eventos_inbox

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [kh-outbox-core.mjs](file://src/lib/kh-outbox-core.mjs)
- [schema.json (evento-inbox)](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [schema.json (concesion-acceso)](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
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
Este documento explica el mecanismo de idempotencia dual aplicado a las integraciones con `app_reservas`. El objetivo es garantizar que un evento firmado HMAC no cree concesiones repetidas, que los reintentos sean seguros, que la identidad se resuelva por `subject_key`, que cada evento quede registrado en `evento-inbox` y que exista trazabilidad auditada desde la firma hasta la concesión final.

El sistema está compuesto por dos planos separados:
- BFF Astro 7 en SSR que expone los endpoints de integración.
- Strapi 5 sobre PostgreSQL que persiste `evento-inbox`, `concesion-acceso` y otros dominios.

La seguridad perimetral se basa en HMAC sobre un canonical request, con validación de timestamp y comparación segura de firmas. La idempotencia se apoya en dos niveles:
1. Validación criptográfica y rechazo de mensajes inválidos o fuera de ventana temporal.
2. Deduplicación basada en `origin_dedup_key` y registro único en `evento-inbox`.

## Estructura del proyecto
Los puntos de entrada para `app_reservas` son rutas Astro muy delgadas que delegan toda la lógica al manejador compartido. Esto mantiene los endpoints simples, predecibles y fáciles de auditar.

```mermaid
graph TB
A["Ruta access-grant.ts"] --> B["Manejador reservas-grant-handler.ts"]
C["Ruta enrollment.ts"] --> B
B --> D["Validación HMAC hmac.mjs"]
B --> E["Strapi concesiones-acceso/procesar-evento"]
E --> F["Tabla evento-inbox"]
E --> G["Tabla concesion-acceso"]
B --> H["Notificaciones y correo"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)

## Componentes principales
- **Rutas Astro**: exponen `POST /integrations/reservas/access-grant` y `POST /integrations/reservas/enrollment`. Ambas reciben la misma carga útil y delegan en el mismo manejador.
- **Manejador de webhook**: valida HMAC, parsea JSON, normaliza `origen`, llama a Strapi, envía correo de bienvenida cuando aplica y publica notificaciones internas.
- **HMAC**: construye mensaje canónico, verifica firma, valida timestamp y aplica skew temporal.
- **Outbox durable**: define identificador determinístico del evento, mapeo de tipos, política de reintento exponencial y clasificación de respuestas.
- **Modelos Strapi**:
  - `evento-inbox`: almacena payload resumido, origen, tipo, estado y relación con concesiones.
  - `concesion-acceso`: almacena `subject_key`, `origin_dedup_key`, estados, metadatos y relaciones con matrícula, recurso, oferta y edición.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Vista general de la arquitectura
El flujo sigue un patrón de puerta de entrada estrecha, validación estricta y procesamiento atómico en Strapi.

```mermaid
sequenceDiagram
participant Reservas as "app_reservas"
participant Astro as "Ruta Astro"
participant Handler as "reservas-grant-handler.ts"
participant HMAC as "hmac.mjs"
participant Strapi as "Strapi concesiones-acceso"
participant Inbox as "evento-inbox"
participant Grants as "concesion-acceso"
Reservas->>Astro : POST /integrations/reservas/*
Astro->>Handler : handleReservasGrantWebhook(request)
Handler->>HMAC : verifyCanonicalRequest()
HMAC-->>Handler : ok o motivo de fallo
alt Firma válida
Handler->>Strapi : procesar-evento(origen, payload)
Strapi->>Inbox : insertar o ignorar duplicado
Strapi->>Grants : crear o rechazar por origin_dedup_key
Strapi-->>Handler : resultado con duplicate, subjectKey, grantCodigo
Handler-->>Reservas : respuesta idempotente
else Firma inválida
Handler-->>Reservas : 401 unauthorized
end
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Análisis detallado de componentes

### Rutas Astro: acceso-grant.ts y enrollment.ts
Ambas rutas son adaptadores mínimos. Reciben la solicitud HTTP y devuelven directamente el resultado del manejador compartido. Esta capa no contiene lógica de negocio ni de seguridad; su responsabilidad es enrutar la petición firmada hacia el procesador central.

```mermaid
flowchart TD
Start(["POST recibido"]) --> RouteA["access-grant.ts"]
Start --> RouteB["enrollment.ts"]
RouteA --> Handler["handleReservasGrantWebhook(request)"]
RouteB --> Handler
Handler --> End(["Response JSON"])
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)

### Manejador de webhook: reservas-grant-handler.ts
Este componente implementa el contrato de entrada:
- Lee el cuerpo crudo como texto.
- Construye `pathAndQuery` incluyendo ruta y query string.
- Extrae `x-formacion-timestamp`/`x-timestamp` y `x-formacion-signature`/`x-signature`.
- Valida HMAC antes de cualquier operación de base de datos.
- Normaliza `origen` a `reservas`, `iwagranja` o `admin`.
- Llama a `concesiones-acceso/procesar-evento`.
- Envía correo de bienvenida solo si la concesión se activó realmente y no fue duplicada.
- Publica notificación interna según `enrollmentStatus`.
- Devuelve una respuesta idempotente con campos clave: `ok`, `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `reason`, `subjectKey`, `grantCodigo`, `matriculaCodigo`, `grants`.

```mermaid
flowchart TD
Entry(["handleReservasGrantWebhook"]) --> ReadBody["Leer rawBody y pathAndQuery"]
ReadBody --> Verify["verifyCanonicalRequest()"]
Verify --> Valid{"¿Firma válida?"}
Valid --> |No| Unauthorized["401 unauthorized"]
Valid --> |Yes| Parse["Parsear JSON"]
Parse --> ParseOk{"¿JSON válido?"}
ParseOk --> |No| BadRequest["400 invalid_json"]
ParseOk --> |Yes| CallStrapi["Strapi concesiones-acceso/procesar-evento"]
CallStrapi --> MailCheck{"¿Activación real<br/>y no duplicado?"}
MailCheck --> |Sí| SendMail["Enviar correo de bienvenida"]
MailCheck --> |No| SkipMail["Omitir correo"]
SendMail --> Notify{"¿Estado activo o revocado?"}
SkipMail --> Notify
Notify --> |Sí| Publish["Publicar notificación interna"]
Notify --> |No| ReturnResp["Devolver respuesta idempotente"]
Publish --> ReturnResp
Unauthorized --> ReturnResp
BadRequest --> ReturnResp
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Validación HMAC y skew temporal: hmac.mjs
La función `verifyCanonicalRequest` realiza:
- Verificación de presencia de `secret`, `timestampHeader` y `signatureHeader`.
- Validación numérica del timestamp.
- Comprobación de ventana temporal usando `DEFAULT_MAX_SKEW_SECONDS`.
- Construcción del mensaje canónico con `buildCanonicalMessage`.
- Comparación segura mediante `timingSafeEqual`.

Los motivos de rechazo incluyen `missing_credentials`, `invalid_timestamp`, `timestamp_expired` y `signature_mismatch`.

```mermaid
flowchart TD
Start(["verifyCanonicalRequest"]) --> CheckParams{"¿Secret, timestamp y signature presentes?"}
CheckParams --> |No| Missing["ok=false reason=missing_credentials"]
CheckParams --> |Yes| ValidateTs["Validar timestamp numérico positivo"]
ValidateTs --> TsOk{"¿Timestamp válido?"}
TsOk --> |No| InvalidTs["ok=false reason=invalid_timestamp"]
TsOk --> |Yes| Skew["Comparar |nowSec - tsNum| con maxSkewSeconds"]
Skew --> SkewOk{"¿Dentro de ventana?"}
SkewOk --> |No| Expired["ok=false reason=timestamp_expired"]
SkewOk --> |Yes| BuildMsg["buildCanonicalMessage()"]
BuildMsg --> Compute["Calcular expected signature"]
Compute --> Compare["timingSafeEqual(provided, expected)"]
Compare --> Match{"¿Coincide?"}
Match --> |Sí| Ok["ok=true"]
Match --> |No| Mismatch["ok=false reason=signature_mismatch"]
```

**Fuentes del diagrama**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Identidad por subject_key y deduplicación origin_dedup_key
La identidad del estudiante se resuelve mediante `subject_key`. Este campo es obligatorio en `concesion-acceso` y permite vincular concesiones a un sujeto estable, independiente de cambios de email o identificadores temporales.

La deduplicación se asegura por `origin_dedup_key`, que es:
- Obligatorio.
- Único a nivel de tabla.
- Generado por el emisor original (`app_reservas`) y debe ser estable para un mismo evento lógico.

Si un evento llega duplicado, la restricción única impide crear una segunda concesión idéntica. El modelo `evento-inbox` registra el evento con estado `ignorado_duplicado` cuando corresponde, preservando la evidencia sin alterar el estado efectivo.

```mermaid
erDiagram
EVENTO_INBOX {
string event_id PK
enum origen
string tipo_evento
string referencia
enum estado
json payload_resumen_json
datetime procesado_at
text error
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string origin_dedup_key UK
enum estado
datetime otorgado_at
datetime expira_at
datetime revocado_at
text motivo_revocacion
}
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "relacion inversa"
```

**Fuentes del diagrama**
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

**Fuentes de sección**
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Outbox durable y límites de reintento
El módulo outbox define:
- Retrasos exponenciales predefinidos.
- Número máximo automático de intentos.
- Lease temporal para coordinación.
- Identificador determinístico basado en `reference`, `transactionId`, `eventType` y `targetSlug`.
- Clasificación de respuestas en `retryable`, `review_required`, `accepted` e `integration_error`.

Esto permite que los eventos pendientes se reintenten de forma segura sin duplicar concesiones, siempre que `origin_dedup_key` permanezca inmutable.

```mermaid
flowchart TD
Event["Evento pendiente"] --> Classify["classifyOutboxDeliveryResponse()"]
Classify --> Accepted{"¿Accepted?"}
Accepted --> |Sí| Done["Completado"]
Accepted --> |No| Retryable{"¿Retryable?"}
Retryable --> |Sí| Schedule["computeNextRetryIso()"]
Schedule --> Requeue["Reencolar con delay exponencial"]
Retryable --> |No| Review{"¿Review required?"}
Review --> |Sí| Manual["Revisión manual"]
Review --> |No| IntegrationError["Error de integración"]
```

**Fuentes del diagrama**
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

**Fuentes de sección**
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

## Análisis de dependencias
Las dependencias críticas son:
- Las rutas Astro dependen exclusivamente del manejador compartido.
- El manejador depende de HMAC, Strapi, correo y notificaciones.
- Strapi gestiona la integridad de `evento-inbox` y `concesion-acceso`.
- El outbox coordina reintentos sin romper la idempotencia.

```mermaid
graph LR
Routes["Rutas Astro"] --> Handler["reservas-grant-handler.ts"]
Handler --> HMAC["hmac.mjs"]
Handler --> Strapi["Strapi concesiones-acceso"]
Handler --> Mail["Correo de bienvenida"]
Handler --> Notify["notificarEventoFormacion"]
Strapi --> Inbox["evento-inbox"]
Strapi --> Grants["concesion-acceso"]
Outbox["kh-outbox-core.mjs"] --> Handler
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

## Consideraciones de rendimiento
- La validación HMAC es O(1) respecto al tamaño del cuerpo y usa operaciones criptográficas eficientes.
- La verificación de firma emplea comparación segura para evitar ataques de tiempo.
- La deduplicación por `origin_dedup_key` aprovecha índices únicos en PostgreSQL, lo que hace la comprobación rápida y consistente bajo concurrencia.
- El outbox aplica reintentos exponenciales para reducir presión en dependencias externas.
- Los correos y notificaciones se ejecutan de forma asíncrona tras confirmar la operación principal, evitando bloquear la respuesta idempotente.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

### Errores comunes y códigos de respuesta
- **401 unauthorized**: falta `secret`, `timestamp` o `signature`, o la firma no coincide.
- **400 invalid_json**: el cuerpo no es JSON válido.
- **503 upstream_strapi_error**: error inesperado al llamar a Strapi.
- **429, 5xx, network error**: clasificados como `retryable` por el outbox.
- **400, 404, 409, 422**: clasificados como `review_required`.

### Ventana temporal permitida
El skew temporal por defecto es `DEFAULT_MAX_SKEW_SECONDS`, equivalente a 300 segundos. Si el timestamp excede esta ventana, la respuesta indica `timestamp_expired`.

### Investigar colisiones de origin_dedup_key
1. Buscar en `evento-inbox` por `event_id` y `payload_resumen_json`.
2. Verificar si existe una concesión con el mismo `origin_dedup_key`.
3. Confirmar que el estado sea `pendiente`, `activo`, `expirado`, `suspendido` o `revocado`.
4. Revisar `motivo_revocacion` y `revocado_at` si hay revocaciones.
5. Corregir la generación de `origin_dedup_key` en el emisor para garantizar estabilidad por evento lógico.

### Rollbacks seguros
- No revertir manualmente concesiones sin registrar el motivo en `motivo_revocacion`.
- Preferir flujos de revocación explícitos que actualicen `estado` a `revocado` y conserven la traza en `evento-inbox`.
- Usar transacciones en Strapi cuando se actualicen múltiples entidades relacionadas.

### Reconciliación posterior
- Comparar `event_id` de `evento-inbox` con registros externos.
- Verificar coherencia entre `subject_key`, `origin_dedup_key` y `codigo` de concesión.
- Ejecutar scripts de verificación por incremento KH como gate de salida contra staging.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [schema.json (evento-inbox):1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [schema.json (concesion-acceso):1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Conclusión
La idempotencia dual combina seguridad criptográfica y unicidad semántica. HMAC protege la integridad y autenticidad del canal, mientras que `origin_dedup_key` garantiza que un evento lógico no genere concesiones duplicadas. El registro en `evento-inbox` proporciona trazabilidad completa, y el outbox durable permite reintentos seguros sin romper la consistencia. Mantener `subject_key` estable y `origin_dedup_key` inmutable es esencial para auditoría, reconciliación y resolución de incidentes.

[Esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Ejemplo conceptual de payload firmado
Un cliente `app_reservas` debe enviar:
- Cabeceras: `x-formacion-timestamp`, `x-formacion-signature`.
- Cuerpo JSON con campos como `eventId`, `cliente.email`, `programaSlug`, `recursoSlug`, `edicionCodigo`, `reference`, `origenActivacion`.
- Firma calculada sobre el canonical message generado por `buildCanonicalMessage`.

El servidor responde con:
- `ok`, `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `reason`, `subjectKey`, `grantCodigo`, `matriculaCodigo`, `grants`.

[Este ejemplo describe el contrato sin reproducir secretos ni valores reales]

### Límites de rendimiento del outbox durable
- Retrasos predefinidos escalan rápidamente para proteger dependencias.
- El número máximo de intentos automáticos evita bucles infinitos.
- La clasificación de respuestas guía si se reintenta, se requiere revisión manual o se marca como error de integración.

[Esta sección ofrece orientación general y no analiza archivos específicos]