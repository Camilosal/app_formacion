# Integraciones externas, outbox durable, ecosistema y notificaciones

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [iwagranja-commitment.ts](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts)
- [practice-event.ts](file://src/pages/api/integrations/ecosistema/practice-event.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [kh-outbox-core.mjs](file://src/lib/kh-outbox-core.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [kh-ecosistema-core.mjs](file://src/lib/kh-ecosistema-core.mjs)
- [kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [kh-xapi.ts](file://src/lib/kh-xapi.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe cómo el BFF Astro 7 expone integraciones firmadas para reservas, cómo registra eventos duraderos, cómo consume mensajes y cómo procesa concesiones, compromisos y prácticas del ecosistema. El sistema opera con dos despliegues separados: un adaptador Node de Astro que sirve `formacion.iwage.co`, y Strapi 5 sobre PostgreSQL detrás de nginx. No deben tratarse como una única aplicación.

Las integraciones externas se protegen mediante HMAC sobre un canonical request definido en `hmac.mjs`. Los endpoints de reservas usan `FORMACION_RESERVAS_HMAC_SECRET` y los del ecosistema pueden usar secretos específicos o variables compartidas. Las colas durables se modelan con esquemas de outbox, reintentos escalonados, clasificación de respuestas y dead-lettering implícito cuando se agotan los intentos automáticos.

El objetivo es documentar:

- Los endpoints firmados `access-grant.ts`, `enrollment.ts`, `mi-biblioteca.ts` y `mis-cursos.ts`.
- Los endpoints del ecosistema `iwagranja-commitment.ts` y `practice-event.ts`.
- El canonical request HMAC.
- La cola durable basada en `kh-outbox-core.mjs`.
- El consumidor `reservas-sync.ts`.
- El procesador de concesiones `reservas-grant-handler.ts`.
- Mensajes de evento, esquemas, reintentos, dead-lettering y reconciliación.
- Fallos de red, eventos duplicados, skew temporal, orden de procesamiento y monitoreo de colas.

## Estructura del proyecto

La integración externa se organiza en tres capas visibles desde el código:

| Capa | Responsabilidad | Archivos clave |
| --- | --- | --- |
| Rutas Astro | Reciben solicitudes firmadas, validan firma, parsean cuerpo y delegan lógica | `src/pages/api/integrations/reservas/*`, `src/pages/api/integrations/ecosistema/*` |
| Núcleos ESM | Canonical request, normalización, generación de códigos, evaluación de acceso y construcción de payloads | `src/lib/hmac.mjs`, `src/lib/kh-ecosistema-core.mjs`, `src/lib/kh-projects-core.mjs`, `src/lib/kh-outbox-core.mjs` |
| Glue y persistencia | Llamadas a Strapi, XAPI, correo, sesiones y orquestación de flujos | `src/lib/reservas-grant-handler.ts`, `src/lib/reservas-sync.ts`, `src/lib/mi-biblioteca-loader.ts`, `src/lib/kh-xapi.ts`, `src/lib/portal-auth.ts` |

```mermaid
graph TB
Reservas["Servicio Reservas"] --> FirmasReservas["Rutas firmadas de reservas"]
Ecosistema["IwaGranja / Espacios Plus"] --> FirmasEcosistema["Rutas firmadas del ecosistema"]
FirmasReservas --> HMAC["Canonical request HMAC"]
FirmasEcosistema --> HMAC
FirmasReservas --> ProcesadorConcesiones["Procesador de concesiones"]
FirmasEcosistema --> Normalizador["Normalizador de práctica del ecosistema"]
ProcesadorConcesiones --> Strapi["Strapi"]
Normalizador --> Strapi
Normalizador --> XAPI["Eventos de aprendizaje"]
Outbox["Cola durable Outbox"] --> Consumidor["Consumidor de reservas"]
Consumidor --> Strapi
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)

## Componentes principales

### Endpoints firmados de reservas

Los endpoints de reservas son puntos de entrada ligeros que delegan toda la lógica al procesador de concesiones o a loaders internos.

| Endpoint | Método | Propósito | Firma | Respuesta principal |
| --- | --- | --- | --- | --- |
| `access-grant.ts` | POST | Recibe webhook de concesión y lo envía al procesador | `x-formacion-timestamp`, `x-formacion-signature` | Estado de matrícula, códigos, duplicados y revisión requerida |
| `enrollment.ts` | POST | Reutiliza el mismo webhook de concesión para inscripciones | Igual que `access-grant.ts` | Idéntico al procesador de concesiones |
| `mi-biblioteca.ts` | GET | Devuelve biblioteca personal por `subjectKey` o email | Misma cabecera HMAC | Lista agrupada de recursos, versiones accesibles y agenda |
| `mis-cursos.ts` | GET | Devuelve matrículas y recomendados por email | Misma cabecera HMAC | Matrículas compactadas y hasta doce programas recomendados |

Los encabezados aceptan variantes `x-formacion-*` o `x-*`, lo que permite compatibilidad con clientes antiguos sin romper la verificación HMAC.

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

### Endpoints del ecosistema

#### Compromiso IwaGranja

`iwagranja-commitment.ts` gestiona consentimiento, revocación y evidencia vinculada a hitos de proyecto personal. Usa un canonical request firmado con `IWAGRANJA_PROJECT_HMAC_SECRET` y valida UUIDs, acciones permitidas, versión del compromiso y evidencias.

Acciones soportadas:

| Acción | Comportamiento |
| --- | --- |
| `status` | Consulta compromisos elegibles y si están aceptados o revocados |
| `accept` | Registra aceptación idempotente |
| `preview` | Devuelve vista previa de evidencia sin persistir |
| `share` | Se trata como acción no válida según la validación actual |
| `revoke` | Revoca compromiso aceptado |

La idempotencia se logra mediante `eventos-inbox` y claves derivadas de usuario, granja, proyecto, hito y versión.

#### Evento de práctica del ecosistema

`practice-event.ts` normaliza eventos externos, verifica identidad, vincula proyectos, hitos, entregas y recursos, y emite un evento xAPI. La deduplicación usa `event_id` en `eventos-inbox` y un hash de deduplicación calculado por `kh-ecosistema-core.mjs`.

**Fuentes de sección**
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [kh-ecosistema-core.mjs:1-284](file://src/lib/kh-ecosistema-core.mjs#L1-L284)

### Canonical request HMAC

`hmac.mjs` define el mensaje canónico como:

`timestamp.MÉTODO.pathAndQuery.sha256(rawBody)`

La verificación incluye:

- Validación de parámetros obligatorios.
- Validación numérica del timestamp.
- Skew temporal máximo de 300 segundos por defecto.
- Comparación segura mediante `timingSafeEqual`.
- Soporte opcional para prefijo `sha256=` en la firma.

También implementa SSO firmado con TTL controlado, sanitización de redirecciones y utilidades SHA-256 reutilizadas por otros módulos.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Cola durable Outbox

`kh-outbox-core.mjs` define la semántica de entrega durable:

| Concepto | Valor o comportamiento |
| --- | --- |
| Retrasos de reintento | `[30s, 120s, 600s, 1800s, 7200s, 86400s]` |
| Intentos automáticos máximos | Número de retrasos más uno |
| Lease | 90 segundos |
| Identificador de evento | Prefijo `res_frm_` más SHA-256 de referencia, transacción, tipo y slug |
| Clasificación | `retryable`, `review_required`, `accepted`, `integration_error` |
| Payload de concesión | Campos normalizados, moneda COP, recursos proyectados y cliente estandarizado |

Los tipos de evento se normalizan: pagos y activaciones van a `grant.activated`, cancelaciones, reembolsos y revocaciones van a `grant.revoked`, y expiraciones van a `grant.expired`.

**Fuentes de sección**
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

### Consumidor de reservas

`reservas-sync.ts` sincroniza recursos, ofertas y ediciones con el servicio de reservas. Incluye:

- Construcción de URLs de portal.
- Aseguramiento de cliente en reservas.
- Mapeo de marca a origen.
- Conversión de modalidad a tipo de reserva.
- Sincronización de recurso con token de sincronización.
- Actualización de estado editorial según readiness.
- Sincronización masiva con resultados agrupados.

No debe confundirse con el consumidor de cola durable; este módulo es un puente de configuración y publicación hacia reservas, mientras que `kh-outbox-core.mjs` define la política de reintento y clasificación.

**Fuentes de sección**
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

### Procesador de concesiones

`reservas-grant-handler.ts` es el punto central donde llegan los webhooks de reservas. Realiza:

1. Verificación HMAC.
2. Parseo del JSON.
3. Envío al endpoint Strapi `concesiones-acceso/procesar-evento`.
4. Envío opcional de correo de bienvenida.
5. Notificación interna de matricula activada o revocada.
6. Respuesta consolidada con estados, códigos y metadatos.

Si el correo falla, el webhook sigue siendo exitoso respecto al procesamiento de concesión, pero se registra un aviso.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente externo"
participant Astro as "Ruta Astro"
participant HMAC as "Verificación HMAC"
participant Handler as "Procesador de concesiones"
participant Strapi as "Strapi"
participant Correo as "Correo"
participant Notificacion as "Notificación interna"
Cliente->>Astro : "POST access-grant o enrollment"
Astro->>HMAC : "Verificar timestamp y firma"
HMAC-->>Astro : "Resultado de autenticación"
Astro->>Handler : "Delegar webhook"
Handler->>Strapi : "procesar-evento"
Strapi-->>Handler : "Estado de matrícula y concesión"
alt "Matrícula activa y datos válidos"
Handler->>Correo : "Enviar correo de bienvenida"
end
alt "Estado activo o revocado"
Handler->>Notificacion : "Registrar matricula.activada o matricula.revocada"
end
Handler-->>Astro : "Respuesta consolidada"
Astro-->>Cliente : "JSON firmado"
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Análisis detallado por componente

### Endpoints de reservas

#### access-grant y enrollment

Ambos archivos son adaptadores mínimos. Reciben `request`, extraen cuerpo y URL, verifican firma y devuelven el resultado de `handleReservasGrantWebhook`. Esto mantiene las rutas inmutables ante cambios futuros en el procesador.

```mermaid
flowchart TD
Inicio["Solicitud entrante"] --> Firma["Verificar HMAC"]
Firma --> FirmaOk{"¿Firma válida?"}
FirmaOk --> |No| Rechazo["401 unauthorized"]
FirmaOk --> |Sí| Parseo["Parsear JSON"]
Parseo --> ParseoOk{"¿JSON válido?"}
ParseoOk --> |No| ErrorJson["400 invalid_json"]
ParseoOk --> |Sí| Procesar["strapiAction concesiones-acceso/procesar-evento"]
Procesar --> Resultado["Devolver estado, códigos y metadatos"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

#### mi-biblioteca

`mi-biblioteca.ts` acepta `subjectKey` o email, valida firma, carga la biblioteca personal y devuelve estructura agrupada por recurso. El loader resuelve concesiones, versiones accesibles, activos descargables y agenda personal.

```mermaid
flowchart TD
Request["GET /integrations/reservas/mi-biblioteca"] --> Auth["Verificar HMAC"]
Auth --> Params["Extraer subjectKey o email"]
Params --> Valid{"¿Parámetro válido?"}
Valid --> |No| BadRequest["400 con error descriptivo"]
Valid --> |Sí| Load["loadPersonalLibraryByIdentity"]
Load --> Group["Agrupar por recurso y evaluar acceso"]
Group --> Versions["Resolver versiones y activos"]
Versions --> Response["JSON ok, items, grantsCount y agenda"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

**Fuentes de sección**
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

#### mis-cursos

`mis-cursos.ts` valida firma y email, obtiene estudiante, matrículas y programas publicados, y construye respuesta compacta con categoría, portada, primera lección, edición y certificado cuando existen.

```mermaid
flowchart TD
Request["GET /integrations/reservas/mis-cursos"] --> Auth["Verificar HMAC"]
Auth --> Email["Validar email"]
Email --> Query["Consultar estudiante y programas"]
Query --> Matriculas["Consultar matrículas con populate"]
Matriculas --> Transform["Transformar a esquema compacto"]
Transform --> Recomendados["Recortar recomendados a 12"]
Recomendados --> Response["ok, matriculas, recomendados"]
```

**Fuentes del diagrama**
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

**Fuentes de sección**
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)

### Ecosistema

#### iwagranja-commitment

```mermaid
flowchart TD
Post["POST iwagranja-commitment"] --> Firma["Verificar HMAC con IWAGRANJA_PROJECT_HMAC_SECRET"]
Firma --> Body["Parsear JSON y validar UUIDs y acción"]
Body --> Eligible["Buscar proyectos activos y hitos configurados"]
Eligible --> Action{"Acción"}
Action --> |status| Status["Retornar compromiso y estado aceptado o revocado"]
Action --> |accept| Accept["Guardar evento iwagranja-accept"]
Action --> |revoke| Revoke["Guardar evento iwagranja-revoke"]
Action --> |preview| Preview["Retornar vista previa de evidencia"]
Action --> |evidence| Evidence["Guardar evento iwagranja-evidence"]
```

**Fuentes del diagrama**
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)

**Fuentes de sección**
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)

#### practice-event

```mermaid
flowchart TD
Post["POST practice-event"] --> Normalize["normalizeExternalPracticeEvent"]
Normalize --> Validate{"¿Evento válido?"}
Validate --> |No| BadRequest["400 con error de normalización"]
Validate --> |Sí| Sign["verifyCanonicalRequest"]
Sign --> Dedup["Buscar event_id en eventos-inbox"]
Dedup --> Dup{"¿Duplicado?"}
Dup --> |Sí| Duplicate["Responder duplicate true"]
Dup --> |No| Identity["Resolver identidad del estudiante"]
Identity --> Project["Vincular o crear proyecto y hito"]
Project --> Delivery["Vincular entrega-practica si aplica"]
Delivery --> Inbox["Persistir eventos-inbox idempotente"]
Inbox --> XAPI["emitLearningEvent verified_field_check"]
XAPI --> Success["Responder ok, eventId y enlaces"]
```

**Fuentes del diagrama**
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [kh-ecosistema-core.mjs:1-284](file://src/lib/kh-ecosistema-core.mjs#L1-L284)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)

**Fuentes de sección**
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [kh-ecosistema-core.mjs:1-284](file://src/lib/kh-ecosistema-core.mjs#L1-L284)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)

### Esquemas de mensajes

#### Webhook de concesión de reservas

| Campo | Tipo | Obligatorio | Observación |
| --- | --- | --- | --- |
| `eventId` | string | Sí | Identificador único del evento |
| `eventType` | string | Sí | Puede ser mapeado a `grant.activated` o `grant.revoked` |
| `occurredAt` | ISO string | No | Momento del evento |
| `origenActivacion` | string | No | Origen comercial o promocional |
| `reference` | string | No | Referencia externa |
| `offerCode` | string | No | Código de oferta |
| `amountInCents` | number | No | Monto entero positivo |
| `currency` | string | No | Mayúsculas, valor predeterminado `COP` |
| `recursos` | array | No | Proyecta recurso, programa, edición y oferta |
| `cliente.email` | string | Sí | Minúsculas y trim |
| `cliente.nombre` | string | No | Fallback a parte local del email |
| `cliente.reservasUserId` | string | No | Identificador de usuario de reservas |
| `cliente.reservasClienteId` | string | No | Identificador de cliente de reservas |
| `cliente.iwagranjaUserId` | string | No | Identificador de IwaGranja |

#### Práctica del ecosistema

| Campo | Tipo | Obligatorio | Observación |
| --- | --- | --- | --- |
| `eventId` | string | Sí | Mínimo seis caracteres |
| `origen` | string | Sí | `iwagranja_app` o `espacios_plus` |
| `externalPracticeRef` | string | Sí | Máximo 180 caracteres |
| `evidenciaTexto` | string | Sí | Mínimo cinco caracteres, máximo 2000 |
| `occurredAt` | ISO string | No | Fecha del evento |
| `proyectoCodigo` | string | Condición | Alternativa con `hitoCodigo` |
| `hitoCodigo` | string | Condición | Alternativa con `proyectoCodigo` |
| `programaSlug` | string | Condición | Requiere `leccionSlug` |
| `leccionSlug` | string | Condición | Requiere `programaSlug` |
| `recursoSlug` | string | Condición | Destino alternativo |
| `cliente.email` | string | Condición | O `subjectKey`, `iwagranjaUserId`, `reservasClienteId` |
| `metadata` | object | No | Metadatos adicionales |

**Fuentes de sección**
- [kh-outbox-core.mjs:111-157](file://src/lib/kh-outbox-core.mjs#L111-L157)
- [kh-ecosistema-core.mjs:51-133](file://src/lib/kh-ecosistema-core.mjs#L51-L133)

### Reintentos, dead-lettering y reconciliación

La cola durable utiliza retrasos exponenciales crecientes. Cuando se agotan los intentos automáticos, `computeNextRetryIso` devuelve `null`, lo que indica que el evento debe salir del flujo automático. Eso constituye el dead-lettering implícito: el registro queda pendiente de revisión manual o de un proceso de reconciliación.

La reconciliación debe cubrir:

| Escenario | Mecanismo recomendado |
| --- | --- |
| Evento duplicado | `event_id` en `eventos-inbox` y `computeFormacionOutboxEventId` |
| Orden incorrecto | `ignoredOutOfOrder` propagado por el procesador de concesiones |
| Revisión humana | `reviewRequired` y clasificación `review_required` |
| Fallo de red | Clasificación `retryable` y reintento escalonado |
| Error de integración | Clasificación `integration_error` y salida tras intentos máximos |
| Skew temporal | `DEFAULT_MAX_SKEW_SECONDS = 300` |

```mermaid
stateDiagram-v2
[*] --> Pendiente
Pendiente --> EnReintento : "falla retryable"
EnReintento --> Pendiente : "retraso exponencial"
EnReintento --> Aceptado : "respuesta aceptada"
EnReintento --> RevisionManual : "intentos agotados"
Pendiente --> Aceptado : "éxito inmediato"
Pendiente --> RevisionManual : "error no reintentable"
RevisionManual --> [*] : "reconciliación o dead-lettering"
Aceptado --> [*] : "completado"
```

**Fuentes del diagrama**
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

**Fuentes de sección**
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)

### Monitoreo de colas

Para monitorear la cola durable, se recomienda observar:

| Métrica | Dónde obtenerla | Interpretación |
| --- | --- | --- |
| Eventos pendientes | `eventos-inbox` con estado no procesado | Cola acumulada |
| Eventos en reintento | Registro de intentos y `next_retry_at` | Latencia creciente |
| Eventos en revisión | `reviewRequired` o clasificación `review_required` | Necesita intervención |
| Eventos muertos | `next_retry_at === null` | Dead-lettering alcanzado |
| Tasa de éxito | Respuestas clasificadas como `accepted` | Salud del canal |
| Tasa de reintento | Respuestas `retryable` | Estabilidad del destino |
| Errores de integración | Clasificación `integration_error` | Problema de contrato o dato |

## Análisis de dependencias

```mermaid
graph LR
AccessGrant["access-grant.ts"] --> GrantHandler["reservas-grant-handler.ts"]
Enrollment["enrollment.ts"] --> GrantHandler
MiBiblioteca["mi-biblioteca.ts"] --> HMAC["hmac.mjs"]
MiBiblioteca --> Loader["mi-biblioteca-loader.ts"]
MisCursos["mis-cursos.ts"] --> HMAC
PracticeEvent["practice-event.ts"] --> HMAC
PracticeEvent --> Ecosystem["kh-ecosistema-core.mjs"]
PracticeEvent --> ProjectsCore["kh-projects-core.mjs"]
PracticeEvent --> ProjectsLoader["kh-projects-loader.ts"]
PracticeEvent --> XAPI["kh-xapi.ts"]
PracticeEvent --> PortalAuth["portal-auth.ts"]
IwaCommitment["iwagranja-commitment.ts"] --> HMAC
Outbox["kh-outbox-core.mjs"] --> Sync["reservas-sync.ts"]
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [kh-ecosistema-core.mjs:1-284](file://src/lib/kh-ecosistema-core.mjs#L1-L284)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [mi-biblioteca.ts:1-45](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L1-L45)
- [mis-cursos.ts:1-153](file://src/pages/api/integrations/reservas/mis-cursos.ts#L1-L153)
- [iwagranja-commitment.ts:1-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L1-L149)
- [practice-event.ts:1-284](file://src/pages/api/integrations/ecosistema/practice-event.ts#L1-L284)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [kh-outbox-core.mjs:1-157](file://src/lib/kh-outbox-core.mjs#L1-L157)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [kh-ecosistema-core.mjs:1-284](file://src/lib/kh-ecosistema-core.mjs#L1-L284)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)

## Consideraciones de rendimiento

- **Peticiones paralelas**: `mis-cursos.ts` ejecuta consultas de estudiante y programas en paralelo para reducir latencia.
- **Paginación controlada**: Los endpoints limitan páginas a 1, 12, 50 o 100 registros según necesidad.
- **Trim y minificación de cadenas**: Los campos sensibles y descriptivos se recortan antes de persistir.
- **Hash determinista**: `computeFormacionOutboxEventId` y `sha256Hex` evitan colisiones por referencia canónica.
- **Timeouts explícitos**: `reservas-sync.ts` aplica timeouts de 8 y 15 segundos en llamadas a reservas.
- **Clasificación rápida**: `classifyOutboxDeliveryResponse` decide reintento o revisión sin bucles complejos.
- **Sin build TypeScript sobre `.mjs`**: Los núcleos ESM se consumen directamente; no hay paso de compilación adicional que afecte el runtime de integración.

## Guía de solución de problemas

| Síntoma | Causa probable | Acción |
| --- | --- | --- |
| `missing_credentials` | Falta secreto, timestamp o firma | Configurar `FORMACION_RESERVAS_HMAC_SECRET` o variable equivalente y verificar cabeceras |
| `invalid_timestamp` | Timestamp no numérico o negativo | Corregir reloj del cliente o ajustar `maxSkewSeconds` |
| `timestamp_expired` | Diferencia mayor a 300 segundos | Sincronizar relojes o ampliar skew con precaución |
| `signature_mismatch` | Cuerpo, método o path cambiaron después de firmar | Recomputar canonical request exactamente igual |
| `duplicate` | `event_id` ya existe en `eventos-inbox` | Confirmar idempotencia y no reenviar |
| `reviewRequired` | Contrato o dato requiere intervención | Inspeccionar payload y actualizar contrato si cambia |
| `retryable` | 429, 5xx o error de red | Permitir reintento exponencial |
| `integration_error` | Error no clasificado | Registrar estado, cuerpo truncado y revisar contrato |
| `identity_conflict` | Múltiples identidades apuntando al mismo email o ID externo | Resolver conflicto antes de continuar |
| `redis_unavailable` | Redis caído durante sesión o magic link | Revertir a modo degradado o registrar fallo crítico |
| `upstream_strapi_error` | Strapi no respondió correctamente | Reintentar con backoff y registrar traza |

**Fuentes de sección**
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [kh-outbox-core.mjs:52-109](file://src/lib/kh-outbox-core.mjs#L52-L109)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)

## Conclusión

El sistema separa claramente la superficie pública firmada, la lógica de negocio y la persistencia. Las rutas Astro actúan como puerta de entrada segura; `hmac.mjs` garantiza integridad y frescura; `kh-outbox-core.mjs` define la semántica durable; `reservas-sync.ts` publica configuración hacia reservas; y `reservas-grant-handler.ts` orquesta concesiones, correo y notificaciones internas. El ecosistema integra compromisos y prácticas mediante normalización, idempotencia, vinculación de proyectos y emisión de eventos de aprendizaje.

Para producción, se recomienda:

- Mantener skew temporal conservador.
- Monitorear colas por clasificación.
- Tratar `reviewRequired` como trabajo manual.
- Usar `event_id` como clave primaria de deduplicación.
- Revisar dead-lettered tras agotar intentos.
- Validar contratos antes de cambiar canonical request o esquemas.

## Apéndices

### Variables de entorno relevantes

| Variable | Uso | Entorno |
| --- | --- | --- |
| `FORMACION_RESERVAS_HMAC_SECRET` | Firma de endpoints de reservas | BFF Astro |
| `IWAGRANJA_PROJECT_HMAC_SECRET` | Firma de compromiso IwaGranja | BFF Astro |
| `FORMACION_IWAGRANJA_SSO_SECRET` | SSO firmado desde IwaGranja | BFF Astro |
| `FORMACION_ESPACIOS_HMAC_SECRET` | SSO firmado desde Espacios Plus | BFF Astro |
| `FORMACION_ECOSISTEMA_HMAC_SECRET` | Secret compartido del ecosistema | BFF Astro |
| `RESERVAS_API_URL` | Dirección del servicio de reservas | BFF Astro |
| `RESERVAS_PUBLIC_URL` | Dominio público de reservas | BFF Astro |
| `RESERVAS_SYNC_TOKEN` | Token de sincronización con reservas | BFF Astro |
| `APP_URL` | Dominio público del BFF | BFF Astro |
| `PORTAL_COOKIE_NAME` | Nombre de cookie de sesión | BFF Astro |

### Contratos y gobierno

Los acuerdos de integración, gates KH-01 a KH-09, ROADMAP y PLAN-MAESTRO son fuentes normativas. `CONTRATOS-API-VIGENTES.md` debe consultarse antes de modificar esquemas firmados. Los scripts `scripts/verify-khNN-staging.mjs` son herramientas de gate de salida contra staging, no pruebas unitarias.