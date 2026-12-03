# Eventos de aprendizaje, telemetría XAPI y cola inbox durable

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
- [evento-aprendizaje.ts](file://strapi/src/api/evento-aprendizaje/services/evento-aprendizaje.ts)
- [schema.json](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
- [evento-inbox.ts](file://strapi/src/api/evento-inbox/services/evento-inbox.ts)
- [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts)
- [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts)
- [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [kh-outbox-core.mjs](file://src/lib/kh-outbox-core.mjs)
- [kh-ha.ts](file://src/lib/kh-ha.ts)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la telemetría](#estructura-del-proyecto-relacionada-con-la-telemetría)
3. [Componentes centrales](#componentes-centrales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los componentes](#análisis-detallado-de-los-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el sistema registra la actividad pedagógica mediante un registro XAPI orientado a estudiante, recurso y entrega, y cómo gestiona eventos entrantes desde integraciones externas mediante una cola durable tipo inbox. El objetivo es que tanto desarrolladores como responsables pedagógicos entiendan:

- Qué es `evento-aprendizaje` y qué información conserva.
- Qué es `evento-inbox`, por qué es idempotente y cómo se procesa.
- Cómo funcionan `POST /api/mi-aprendizaje/telemetria` y `GET /api/mi-aprendizaje/eventos`.
- Cómo se protegen los datos sensibles.
- Cómo se manejan duplicados, firmas inválidas y errores de integración.

El sistema opera en dos planos separados:

- Un BFF Astro 7 en servidor (SSR) que expone las rutas API de `mi-aprendizaje`.
- Un Strapi 5 sobre PostgreSQL que almacena los content-types `evento-aprendizaje` y `evento-inbox`.

No deben interpretarse como una única aplicación monolítica.

## Estructura del proyecto relacionada con la telemetría

La telemetría y los eventos durables se apoyan en tres capas:

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Rutas del BFF Astro | Autenticación de estudiante, validación, sanitización y respuesta JSON | `src/pages/api/mi-aprendizaje/*` |
| Núcleos de dominio | Construcción de registros XAPI, firma HMAC, colas outbox/inbox y carga de identidad | `src/lib/*.mjs` y `src/lib/*.ts` |
| Almacenamiento Strapi | Content-types append-only para eventos de aprendizaje y eventos entrantes | `strapi/src/api/evento-*` |

```mermaid
graph TB
Navegador["Navegador o cliente externo"] --> Bff["BFF Astro<br/>rutas mi-aprendizaje"]
Bff --> Auth["PortalAuth<br/>sesión Redis"]
Bff --> Xapi["kh-xapi-core<br/>sanitización y construcción"]
Bff --> Strapi["Strapi<br/>PostgreSQL"]
Strapi --> EventoAprendizaje["Content-type evento-aprendizaje"]
Strapi --> EventoInbox["Content-type evento-inbox"]
IntegracionExterna["Integración externa<br/>Reservas o IwaGranja"] --> Bff
IntegracionExterna --> Firma["HMAC canonical request"]
```

**Fuentes del diagrama**
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

**Fuentes de la sección**
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

## Componentes centrales

### Registro `evento-aprendizaje`

`evento-aprendizaje` es un registro append-only diseñado como estructura XAPI-ready. Cada fila representa un Actor-Verbo-Objeto con Resultado y Contexto vinculado a un `subject_key` sin requerir un Learning Record Store separado.

Campos clave:

| Campo | Tipo | Propósito |
|---|---|---|
| `event_id` | string único | Identificador idempotente del evento. |
| `occurred_at` | datetime | Momento real del evento pedagógico. |
| `actor_subject_key` | string | Identificador canónico del estudiante. |
| `verb` | enumeración | Actividad registrada, como acceso, intento, completado, entrega o emisión. |
| `object_type` | enumeración | Tipo de recurso pedagógico o certificación. |
| `object_id` | string | Identificador del objeto afectado. |
| `object_slug` | string opcional | Slug legible del recurso. |
| `version_semver` | string opcional | Versión del recurso o proceso. |
| `marca_slug` | string opcional | Marca de origen. |
| `channel` | enumeración | Canal donde ocurrió el evento. |
| `result_json` | json opcional | Resultado estructurado y sanitizado. |
| `context_json` | json opcional | Contexto adicional no sensible. |
| `estudiante` | relación | Relación con `estudiante`. |
| `recurso` | relación | Relación con `recurso-conocimiento`. |
| `proyecto` | relación | Relación con `proyecto-usuario`. |

Los verbos están limitados a actividades pedagógicas reales: acceso, intento, completado, diagnóstico, error registrado, entrega de evidencia, revisión entre pares, verificación de campo, transferencia de seguimiento y obtención de credencial. Los tipos de objeto incluyen recursos, lecciones, programas, proyectos, hitos, entregas, ediciones y certificados.

**Fuentes de la sección**
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [kh-xapi-core.mjs:3-47](file://src/lib/kh-xapi-core.mjs#L3-L47)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)

### Cola durable `evento-inbox`

`evento-inbox` es una tabla durable de eventos firmados recibidos desde integraciones externas. Su propósito es garantizar idempotencia, trazabilidad y reintento controlado antes de aplicar cambios en concesiones, matriculas u otros estados del negocio.

Campos clave:

| Campo | Tipo | Propósito |
|---|---|---|
| `event_id` | string único | Idempotencia global del evento entrante. |
| `origen` | enumeración | Origen: reservas, iwagranja o admin. |
| `tipo_evento` | string | Tipo normalizado del evento. |
| `referencia` | string opcional | Referencia externa vinculada al evento. |
| `estado` | enumeración | Estado de procesamiento. |
| `payload_resumen_json` | json opcional | Resumen del payload recibido. |
| `procesado_at` | datetime opcional | Momento en que se procesó. |
| `error` | texto opcional | Mensaje de error si falla el procesamiento. |
| `concesiones` | relación oneToMany | Relaciones con concesiones creadas o actualizadas. |

Los estados permiten distinguir entre éxito, duplicado ignorado, orden fuera de secuencia ignorado, necesidad de revisión manual y fallo técnico.

**Fuentes de la sección**
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)
- [kh-outbox-core.mjs:23-37](file://src/lib/kh-outbox-core.mjs#L23-L37)
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)

### Ruta `GET /api/mi-aprendizaje/eventos`

Esta ruta devuelve una vista limpia de eventos XAPI asociados al estudiante autenticado. No expone datos crudos de Strapi; aplica identidad, filtrado por verbo, paginación y previsualización XAPI.

Comportamiento principal:

1. Extrae el token de sesión desde la cookie.
2. Valida la sesión del portal.
3. Resuelve la identidad del estudiante por `subjectKey`, `documentId` o correo.
4. Filtra `evento-aprendizaje` por `actor_subject_key`.
5. Aplica filtro opcional por verbo.
6. Ordena por `occurred_at` descendente.
7. Limita a 100 registros por página.
8. Convierte cada registro en una previsualización XAPI segura.
9. Devuelve `ok`, `subjectKey`, `total` y `statements`.

Si no hay identidad válida, devuelve un resultado vacío pero exitoso para no revelar ausencia de usuario.

**Fuentes de la sección**
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [kh-xapi-core.mjs:132-174](file://src/lib/kh-xapi-core.mjs#L132-L174)

### Ruta `GET /api/mi-aprendizaje/telemetria`

Esta ruta expone telemetría de Home Assistant en modo solo lectura. No escribe datos pedagógicos ni envía eventos XAPI.

Comportamiento principal:

1. Valida la sesión del portal.
2. Llama a `fetchReadOnlyHaTelemetry`.
3. Si no está configurado, devuelve `available: false` y `reason: not_configured`.
4. Si hay caché disponible, responde con `cached: true`.
5. Si Home Assistant responde correctamente, agrega estados permitidos.
6. Si falla, devuelve motivo de caída sin exponer detalles internos.

**Fuentes de la sección**
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [kh-ha.ts:26-87](file://src/lib/kh-ha.ts#L26-L87)

### Sanitización y privacidad

El núcleo XAPI incluye un filtro estricto contra datos personales sensibles. Las claves prohibidas incluyen correo, teléfono, documento, contraseña, token, secreto y hash. El filtro recorre objetos anidados hasta cinco niveles, limita arrays a treinta elementos y elimina campos sospechosos antes de persistir o devolver resultados.

Esto protege tanto `result_json` como `context_json` de exposición accidental.

**Fuentes de la sección**
- [kh-xapi-core.mjs:49-85](file://src/lib/kh-xapi-core.mjs#L49-L85)
- [kh-xapi-core.mjs:126-128](file://src/lib/kh-xapi-core.mjs#L126-L128)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Bff as "BFF Astro"
participant Auth as "PortalAuth"
participant Xapi as "kh-xapi-core"
participant Strapi as "Strapi"
participant DB as "PostgreSQL"
Estudiante->>Bff : GET /api/mi-aprendizaje/eventos
Bff->>Auth : Validar cookie y sesión
Auth-->>Bff : Sesión o null
Bff->>Bff : Resolver identidad del estudiante
Bff->>Strapi : Consultar eventos-aprendizaje
Strapi->>DB : Leer evento-aprendizaje
DB-->>Strapi : Registros
Strapi-->>Bff : Datos crudos
Bff->>Xapi : Convertir a previsualización XAPI
Xapi-->>Bff : Statements limpios
Bff-->>Estudiante : Respuesta JSON privada
```

**Fuentes del diagrama**
- [eventos.ts:7-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L52)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [kh-xapi-core.mjs:132-174](file://src/lib/kh-xapi-core.mjs#L132-L174)

## Análisis detallado de los componentes

### Flujo outbox hacia inbox

El sistema usa un patrón outbox/inbox para integrar servicios externos de forma fiable. El flujo sigue estos pasos:

1. Un evento interno genera un identificador determinista basado en referencia, transacción, tipo y destino.
2. El tipo de evento puede ser normalizado para agrupar activación, revocación o expiración.
3. La clasificación de respuesta decide si el evento debe reintentarse, revisarse manualmente o fallar.
4. Los reintentos usan retardos crecientes.
5. El inbox registra el evento firmado antes de aplicar cambios críticos.
6. El estado final indica si fue aceptado, duplicado, fuera de orden, requiere revisión o falló.

```mermaid
flowchart TD
Inicio["Evento interno o webhook"] --> Id["Calcular event_id determinista"]
Id --> Normalizar["Normalizar tipo de evento"]
Normalizar --> Enviar["Enviar al servicio externo"]
Enviar --> Respuesta{"Respuesta exitosa"}
Respuesta --> |Sí| Aceptado["Clasificar como aceptado"]
Respuesta --> |No| Clasificar["Clasificar según código HTTP o error de red"]
Clasificar --> Reintentable{"¿Reintentable?"}
Reintentable --> |Sí| Retraso["Aplicar retraso exponencial"]
Retraso --> Enviar
Reintentable --> |No| Revision["Marcar como revisión"]
Aceptado --> Inbox["Registrar en evento-inbox"]
Revision --> Inbox
Inbox --> Estado["Actualizar estado final"]
```

**Fuentes del diagrama**
- [kh-outbox-core.mjs:7-21](file://src/lib/kh-outbox-core.mjs#L7-L21)
- [kh-outbox-core.mjs:23-37](file://src/lib/kh-outbox-core.mjs#L23-L37)
- [kh-outbox-core.mjs:39-50](file://src/lib/kh-outbox-core.mjs#L39-L50)
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

### Modelo de datos XAPI

```mermaid
classDiagram
class EventoAprendizaje {
+string event_id
+datetime occurred_at
+string actor_subject_key
+string verb
+string object_type
+string object_id
+string object_slug
+string version_semver
+string marca_slug
+string channel
+json result_json
+json context_json
+relacion estudiante
+relacion recurso
+relacion proyecto
}
class Estudiante {
+string documentId
+string subject_key
+string email
}
class RecursoConocimiento {
+string documentId
+string slug
}
class ProyectoUsuario {
+string documentId
+string subject_key
}
class PrevisualizacionXapi {
+string id
+string timestamp
+object actor
+object verb
+object object
+object result
+object context
}
EventoAprendizaje --> Estudiante : "vincula"
EventoAprendizaje --> RecursoConocimiento : "vincula"
EventoAprendizaje --> ProyectoUsuario : "vincula"
PrevisualizacionXapi --> EventoAprendizaje : "se construye desde"
```

**Fuentes del diagrama**
- [schema.json:13-103](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L13-L103)
- [kh-xapi-core.mjs:132-174](file://src/lib/kh-xapi-core.mjs#L132-L174)

### Ejemplo conceptual de mensaje XAPI

Un mensaje XAPI generado por el sistema describe quién realizó qué acción sobre qué recurso, cuándo ocurrió y en qué canal. No debe contener contraseñas, documentos, tokens ni correos directos en campos sensibles.

Ejemplo conceptual:

| Campo | Valor conceptual |
|---|---|
| `id` | Identificador único del evento. |
| `timestamp` | Fecha ISO del evento. |
| `actor.name` | `subject_key` del estudiante. |
| `verb.id` | URL canónica del verbo XAPI. |
| `verb.display.es-CO` | Texto legible en español. |
| `object.id` | Actividad vinculada al recurso o entrega. |
| `context.channel` | Canal como `aula_web` o `portal_web`. |
| `context.platform` | Plataforma educativa. |
| `result` | Resultado limpio y no sensible. |

Este ejemplo es conceptual y no reproduce contenido real del repositorio.

### Política de retención y limpieza

El esquema no define políticas automáticas de retención ni eliminación temporal. Por lo tanto:

- `evento-aprendizaje` debe tratarse como historial pedagógico append-only.
- `evento-inbox` debe conservarse mientras sea necesario para auditoría, reconciliación y reintento.
- La limpieza debe implementarse como tarea administrativa o migración planificada, no como borrado automático implícito.
- Los eventos marcados como `procesado` pueden archivarse o resumirse, pero no eliminarse sin política explícita.
- Los eventos `fallido` o `revision` requieren supervisión humana antes de cualquier eliminación.

**Fuentes de la sección**
- [schema.json:1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)
- [schema.json:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

### Errores comunes

| Error | Causa probable | Acción recomendada |
|---|---|---|
| Evento duplicado | Reenvío del mismo `event_id` | El índice único impide inserción duplicada; marcar como `ignorado_duplicado`. |
| Firma inválida | HMAC incorrecto, cuerpo modificado o cabecera faltante | Rechazar inmediatamente y registrar `signature_mismatch`. |
| Timestamp expirado | Diferencia mayor a la tolerancia configurada | Rechazar con `timestamp_expired`. |
| Payload con PII | Campos como correo, documento o contraseña | Eliminar campos prohibidos durante sanitización. |
| Verbo no permitido | Valor fuera del vocabulario XAPI | Rechazar con mensaje claro. |
| `objectType` no permitido | Tipo fuera de recursos, lecciones, programas, entregas o certificados | Rechazar con mensaje claro. |
| Fallo de red | Servicio externo caído | Clasificar como `retryable` y aplicar reintento exponencial. |
| Código 400, 404, 409 o 422 | Error de integración no recuperable automáticamente | Marcar como `review_required`. |
| Sesión inválida | Cookie ausente o expirada | Devolver `auth_required`. |
| Telemetría no disponible | Variables de Home Assistant no configuradas | Devolver `not_configured` sin exponer secretos. |

**Fuentes de la sección**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)
- [eventos.ts:14-50](file://src/pages/api/mi-aprendizaje/eventos.ts#L14-L50)
- [telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)

## Análisis de dependencias

Las rutas dependen de la autenticación del portal, la resolución de identidad del estudiante, la sanitización XAPI y la capa Strapi. Los núcleos de dominio son módulos ESM `.mjs` con sus declaraciones TypeScript escritas a mano. No existe un paso de compilación sobre esos archivos.

```mermaid
graph LR
Eventos["Ruta eventos.ts"] --> PortalAuth["portal-auth.ts"]
Eventos --> ProjectsLoader["kh-projects-loader.ts"]
Eventos --> Xapi["kh-xapi-core.mjs"]
Eventos --> StrapiLib["strapi.ts"]
Telemetria["Ruta telemetria.ts"] --> PortalAuth
Telemetria --> Ha["kh-ha.ts"]
Ha --> Redis["redis.ts"]
Xapi --> Crypto["node:crypto"]
Hmac["hmac.mjs"] --> Crypto
Outbox["kh-outbox-core.mjs"] --> Crypto
```

**Fuentes del diagrama**
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

**Fuentes de la sección**
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

## Consideraciones de rendimiento

- `GET /api/mi-aprendizaje/eventos` limita la paginación a 100 registros y ordena por fecha descendente. Esto reduce el costo de consulta y evita respuestas grandes innecesarias.
- `GET /api/mi-aprendizaje/telemetria` aplica caché de resumen de Home Assistant durante 120 segundos.
- La llamada a Home Assistant tiene un tiempo de espera corto para evitar bloquear la respuesta del portal.
- La sanitización XAPI limita la profundidad a cinco niveles y los arrays a treinta elementos para proteger el rendimiento ante payloads maliciosos.
- Los reintentos del outbox usan retardos crecientes para evitar saturar servicios externos.
- Las sesiones del portal viven en Redis con expiración configurable, evitando consultas repetitivas a la base de datos.

**Fuentes de la sección**
- [eventos.ts:30-37](file://src/pages/api/mi-aprendizaje/eventos.ts#L30-L37)
- [kh-ha.ts:8-9](file://src/lib/kh-ha.ts#L8-L9)
- [kh-ha.ts:48-55](file://src/lib/kh-ha.ts#L48-L55)
- [kh-ha.ts:76-77](file://src/lib/kh-ha.ts#L76-L77)
- [kh-xapi-core.mjs:62-85](file://src/lib/kh-xapi-core.mjs#L62-L85)
- [kh-outbox-core.mjs:3-5](file://src/lib/kh-outbox-core.mjs#L3-L5)
- [portal-auth.ts:10-13](file://src/lib/portal-auth.ts#L10-L13)

## Guía de solución de problemas

### Problema: evento duplicado

**Síntoma:** Intento de insertar un `event_id` ya existente.

**Causa:** Reenvío del mismo evento desde el cliente o reintento del sistema.

**Solución:**

1. Mantener `event_id` como columna única.
2. Registrar `evento-inbox` con estado `ignorado_duplicado`.
3. No repetir la operación de negocio asociada.
4. Conservar el registro original para auditoría.

**Fuentes de la sección**
- [schema.json:14-18](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L14-L18)
- [schema.json:31-35](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L31-L35)

### Problema: firma HMAC inválida

**Síntoma:** `signature_mismatch`, `missing_credentials`, `invalid_timestamp` o `timestamp_expired`.

**Causa:** Cabeceras faltantes, cuerpo modificado, reloj desincronizado o secreto incorrecto.

**Solución:**

1. Verificar que el canonical message incluya timestamp, método, pathAndQuery y hash del cuerpo.
2. Validar que la diferencia horaria esté dentro de la tolerancia.
3. Usar comparación segura de firmas.
4. No exponer el secreto en logs ni respuestas.

**Fuentes de la sección**
- [hmac.mjs:10-18](file://src/lib/hmac.mjs#L10-L18)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Problema: datos sensibles en telemetría

**Síntoma:** Correo, documento, teléfono, contraseña o token aparecen en `result_json` o `context_json`.

**Causa:** Payload enviado sin sanitización o campo con nombre similar a uno prohibido.

**Solución:**

1. Aplicar `sanitizeXapiTelemetryPayload` antes de persistir.
2. Bloquear claves exactas y variantes sospechosas.
3. Limitar profundidad y tamaño.
4. Revisar los orígenes del payload antes de confiar en él.

**Fuentes de la sección**
- [kh-xapi-core.mjs:49-85](file://src/lib/kh-xapi-core.mjs#L49-L85)
- [kh-xapi-core.mjs:126-128](file://src/lib/kh-xapi-core.mjs#L126-L128)

### Problema: telemetría no disponible

**Síntoma:** `available: false` y `reason: not_configured` o `ha_unreachable_fallback`.

**Causa:** Variables de Home Assistant no configuradas o servicio inalcanzable.

**Solución:**

1. Configurar `HOME_ASSISTANT_URL` y `HOME_ASSISTANT_TOKEN`.
2. Verificar la allowlist de entidades.
3. Mantener respuesta solo lectura.
4. No exponer errores internos al cliente.

**Fuentes de la sección**
- [kh-ha.ts:26-37](file://src/lib/kh-ha.ts#L26-L37)
- [kh-ha.ts:57-85](file://src/lib/kh-ha.ts#L57-L85)

### Problema: latencia alta en `GET /api/mi-aprendizaje/eventos`

**Síntoma:** Tiempo de respuesta superior al esperado.

**Causa posible:** Consulta grande, falta de índices en `actor_subject_key` y `occurred_at`, o Strapi lento.

**Solución:**

1. Mantener paginación en 100 registros.
2. Indexar `actor_subject_key` y `occurred_at`.
3. Evitar filtros adicionales no necesarios.
4. Monitorear latencia de Strapi y PostgreSQL.

**Fuentes de la sección**
- [eventos.ts:30-37](file://src/pages/api/mi-aprendizaje/eventos.ts#L30-L37)

## Conclusión

El sistema separa claramente la escritura pedagógica de la integración externa:

- `evento-aprendizaje` registra actividad educativa como un registro XAPI-safe, centrado en estudiante, recurso y contexto.
- `evento-inbox` garantiza idempotencia, firma y reintento controlado para eventos entrantes.
- `GET /api/mi-aprendizaje/eventos` expone una vista limpia, autenticada y limitada del progreso del estudiante.
- `GET /api/mi-aprendizaje/telemetria` expone métricas externas en modo solo lectura con caché y degradación segura.
- La sanitización protege datos sensibles antes de persistir o devolver resultados.
- Los errores más frecuentes provienen de duplicados, firmas inválidas, timestamps expirados y payloads con información personal.

Para operaciones futuras, se recomienda definir una política explícita de retención, agregar índices adecuados en Strapi y PostgreSQL, y mantener los mensajes de error claros sin exponer secretos ni detalles internos.