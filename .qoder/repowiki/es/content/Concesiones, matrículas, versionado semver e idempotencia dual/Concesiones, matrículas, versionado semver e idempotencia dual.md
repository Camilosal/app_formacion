# Concesiones, matrículas, versionado semver e idempotencia dual

<cite>
**Archivos referenciados en este documento**
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [concesion-acceso/schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [concesion-acceso/lifecycles.ts](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [concesion-acceso/controllers/concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [concesion-acceso/routes/custom-concesion-acceso.ts](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts)
- [matricula/schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [matricula/controllers/matricula.ts](file://strapi/src/api/matricula/controllers/matricula.ts)
- [matricula/routes/custom-matricula.ts](file://strapi/src/api/matricula/routes/custom-matricula.ts)
- [kh-lifecycles.ts](file://strapi/src/utils/kh-lifecycles.ts)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md)
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guia-de-resolucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe cómo el sistema gestiona concesiones de acceso, matrículas académicas, políticas de versión semver e idempotencia dual entre `app_reservas` y `app_formacion`. El objetivo es explicar que:

- La identidad estable se delega a `subject_key`, no al correo electrónico.
- Una concesión puede existir sin matrícula, pero una matrícula puede estar respaldada por varias concesiones.
- Las políticas `fixed_version`, `minor_updates`, `all_versions` y `time_boxed` congelan condiciones comerciales y definen alcance de versiones.
- Cada concesión es un snapshot inmutable con deduplicación por `origin_dedup_key`.
- Los puntos de entrada firmados son `access-grant.ts` y `enrollment.ts`, ambos protegidos por HMAC y encaminados al controlador transaccional de concesiones o a la ruta personalizada de matrícula.

El sistema opera como dos despliegues separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL. No deben documentarse como una única aplicación.

## Estructura del proyecto

La integración comienza en el BFF Astro 7 y termina en Strapi. Los archivos clave son:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| BFF Astro 7 | `src/pages/api/integrations/reservas/access-grant.ts` | Recibe webhook firmado y delega al manejador de concesiones. |
| BFF Astro 7 | `src/pages/api/integrations/reservas/enrollment.ts` | Recibe webhook firmado y delega al mismo manejador de concesiones. |
| BFF Astro 7 | `src/lib/reservas-grant-handler.ts` | Verifica HMAC, parsea cuerpo, llama a Strapi y envía correo de bienvenida cuando corresponde. |
| BFF Astro 7 | `src/lib/hmac.mjs` | Construye mensaje canónico, firma y verifica firmas con tolerancia temporal. |
| Strapi | `strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts` | Controlador transaccional que resuelve identidad, recursos, ofertas, versiones, concesiones y matrículas. |
| Strapi | `strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json` | Modelo de concesión con campos de versión, deduplicación y estado. |
| Strapi | `strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts` | Validación de `subject_key`, `origin_dedup_key`, semver y reglas de revocación. |
| Strapi | `strapi/src/api/matricula/controllers/matricula.ts` | Activación directa de matrícula desde evento, con inbox y reutilización de estudiante. |
| Strapi | `strapi/src/api/matricula/content-types/matricula/schema.json` | Modelo de matrícula con relación N:1 opcional hacia concesiones. |

```mermaid
graph TB
Reservas["app_reservas"]
BFFAccess["BFF access-grant.ts"]
BFEnrollment["BFF enrollment.ts"]
Handler["reservas-grant-handler.ts"]
Hmac["hmac.mjs"]
StrapiGrant["Strapi concesion-acceso.controller.procesarEvento"]
StrapiMatricula["Strapi matricula.controller.activarDesdeEvento"]
DB[("PostgreSQL")]
Reservas --> BFFAccess
Reservas --> BFEnrollment
BFFAccess --> Handler
BFEnrollment --> Handler
Handler --> Hmac
Handler --> StrapiGrant
Handler --> StrapiMatricula
StrapiGrant --> DB
StrapiMatricula --> DB
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [concesion-acceso/controllers/concesion-acceso.ts:81-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L800)
- [matricula/controllers/matricula.ts:32-285](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L285)

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

## Componentes principales

### Punto de entrada firmado `access-grant.ts`

Este archivo expone un endpoint POST que recibe un webhook de `app_reservas`. No implementa lógica de negocio; su responsabilidad es invocar `handleReservasGrantWebhook(request)`. Esto mantiene el contrato claro: el BFF valida transporte y delega procesamiento a la capa de dominio.

**Fuentes de sección**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)

### Punto de entrada firmado `enrollment.ts`

Aunque su nombre sugiere inscripción académica, la implementación actual también delega en `handleReservasGrantWebhook(request)`. Por tanto, para concesiones y enlaces de matrícula, el flujo compartido sigue siendo el mismo. Si se requiere un flujo exclusivo de matrícula, debe usarse la ruta personalizada `POST /matriculas/activar-desde-evento` expuesta por Strapi.

**Fuentes de sección**
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)

### Manejador `reservas-grant-handler.ts`

El manejador realiza:

1. Lectura del cuerpo raw.
2. Construcción de `pathAndQuery`.
3. Obtención del secreto HMAC desde `FORMACION_RESERVAS_HMAC_SECRET`.
4. Verificación HMAC mediante `verifyCanonicalRequest`.
5. Parseo JSON.
6. Llamada a `strapiAction('concesiones-acceso/procesar-evento', 'POST', payload)`.
7. Envío opcional de correo de bienvenida si la concesión está activa y no es duplicada ni fuera de orden.
8. Publicación de evento de notificación cuando el estado de matrícula cambia a `active` o `revoked`.
9. Respuesta idempotente con campos `ok`, `duplicate`, `ignoredOutOfOrder`, `reviewRequired`, `subjectKey`, `grantCodigo`, `grants` y `matriculaCodigo`.

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Verificación HMAC

`hmac.mjs` define:

- `sha256Hex(rawBody)`
- `buildCanonicalMessage({ timestamp, method, pathAndQuery, rawBody })`
- `signCanonicalRequest(...)`
- `verifyCanonicalRequest({...})` con comprobación de credenciales faltantes, marca temporal inválida, skew temporal y comparación segura mediante `timingSafeEqual`.
- `signSsoPayload` y `verifySsoPayload` para SSO.
- `sanitizeRedirectPath` para validación de redirecciones.

Los encabezados aceptados son `x-formacion-timestamp`/`x-timestamp` y `x-formacion-signature`/`x-signature`.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Controlador de concesiones `concesion-acceso.ts`

Es el núcleo del modelo. Sus responsabilidades incluyen:

- Normalizar `eventId`, `eventType`, `origen`, `reference` y `occurredAt`.
- Detectar activación, revocación o expiración según tipo de evento.
- Registrar evento en `evento-inbox` antes de procesarlo.
- Resolver identidad mediante prioridad: `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id`, luego email.
- Rechazar fusión silenciosa ante conflictos de identidad.
- Crear estudiante si no existe.
- Exigir `subject_key` en estudiante.
- Resolver recurso, programa, edición y oferta.
- Validar elegibilidad IwaGranja y consistencia de pago cuando aplica.
- Seleccionar versión vigente publicada.
- Calcular `origin_dedup_key` con SHA-256 sobre origen, referencia, oferta, `subject_key` y recurso.
- Reutilizar concesión existente por `origin_dedup_key`.
- Crear o actualizar matrícula cuando hay programa.
- Aplicar política de versión y ventana temporal.
- Generar QR token cuando la edición o modalidad lo requieren.
- Marcar edición como llena si alcanza cupo máximo.
- Actualizar estado de matrícula tras revocación o expiración.
- Usar tombstone preventivo contra eventos tardíos fuera de orden.

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:1-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L1-L800)

### Ciclo de vida de concesión `lifecycles.ts`

Las validaciones críticas son:

- `origin_dedup_key` es obligatorio para garantizar idempotencia dual.
- `subject_key` es obligatorio.
- `version_inicial` debe coincidir con formato semver si se proporciona.
- `time_boxed` exige `expira_at`.
- Si `version_scope` es `time_boxed` y no se provee `version_scope_base`, se asigna `minor_updates`.
- No se permite reactivar directamente una concesión ya revocada.

**Fuentes de sección**
- [concesion-acceso/lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)

### Modelo de concesión `concesion-acceso/schema.json`

Campos relevantes:

| Campo | Tipo | Significado |
|---|---|---|
| `codigo` | string único | Identificador legible humano. |
| `subject_key` | string | Identidad estable delegada. |
| `estudiante` | manyToOne | Relación al estudiante. |
| `recurso` | manyToOne | Recurso de conocimiento concedido. |
| `oferta` | manyToOne | Oferta comercial asociada. |
| `version_inicial_ref` | manyToOne | Versión congelada al adquirir. |
| `matricula` | manyToOne opcional | Matrícula académica vinculada. |
| `edicion` | manyToOne | Cohorte o edición. |
| `qr_token` | string único | Token opcional para asistencia presencial o híbrida. |
| `estado` | enumeración | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado`. |
| `origen_activacion` | enumeración | Origen comercial o administrativo. |
| `referencia_externa` | string | Referencia del sistema externo. |
| `origin_dedup_key` | string único | Clave de deduplicación efectiva. |
| `oferta_codigo` | string | Código de oferta congelado. |
| `version_inicial` | string | Versión semver congelada. |
| `version_scope` | enumeración | `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| `version_scope_base` | enumeración | Alcance base cuando `time_boxed` está activo. |
| `licencia_snapshot` | string | Licencia congelada. |
| `otorgado_at` | datetime | Momento de otorgamiento. |
| `expira_at` | datetime | Ventana temporal. |
| `revocado_at` | datetime | Marca de revocación. |
| `motivo_revocacion` | text | Razón auditada. |
| `condiciones_comerciales_json` | json | Condiciones congeladas. |

**Fuentes de sección**
- [concesion-acceso/schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Modelo de matrícula `matricula/schema.json`

Campos relevantes:

| Campo | Tipo | Significado |
|---|---|---|
| `codigo` | string único | Identificador legible humano. |
| `estudiante` | manyToOne | Estudiante titular. |
| `programa` | manyToOne | Programa académico. |
| `edicion` | manyToOne | Cohorte opcional. |
| `estado` | enumeración | `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada`, `en_revision`. |
| `origen_activacion` | enumeración | Origen de inscripción. |
| `referencia_externa` | string | Referencia externa. |
| `progreso_pct` | integer | Progreso acumulado. |
| `asistencia_confirmada_at` | datetime | Asistencia confirmada. |
| `completada_at` | datetime | Finalización. |
| `qr_token` | string único | Token opcional. |
| `metadata` | json | Metadatos libres. |
| `progresos` | oneToMany | Progreso por lección. |
| `entregas` | oneToMany | Entregas prácticas. |
| `certificado` | oneToOne | Certificado vinculado. |
| `concesiones` | oneToMany | Múltiples concesiones independientes. |

**Fuentes de sección**
- [matricula/schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

### Controlador de matrícula `matricula.ts`

`activarDesdeEvento` implementa:

- Validación de `eventId`, `eventType` y `cliente.email`.
- Normalización de `origenActivacion`.
- Duplicado por `event_id` en `evento-inbox`.
- Resolución de programa por `documentId` o `slug`.
- Resolución de edición por `documentId` o `codigo`.
- Upsert de estudiante por email.
- Búsqueda o creación de matrícula por `(estudiante, programa, edicion)`.
- Transición a `revocada` o `en_revision` según reembolso o cancelación.
- Transición a `activa` por pago.
- Registro en `evento-inbox`.
- Respuesta idempotente con `matriculaCodigo`, `programaSlug`, `programaTitulo` y `qrToken`.

**Fuentes de sección**
- [matricula/controllers/matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Reservas as "app_reservas"
participant BFF as "BFF access-grant.ts"
participant Handler as "reservas-grant-handler.ts"
participant Hmac as "hmac.mjs"
participant Strapi as "concesion-acceso.controller.procesarEvento"
participant Inbox as "evento-inbox"
participant Grants as "concesion-acceso"
participant Matricula as "matricula"
Reservas->>BFF : POST webhook firmado
BFF->>Handler : handleReservasGrantWebhook(request)
Handler->>Hmac : verifyCanonicalRequest(...)
Hmac-->>Handler : ok o motivo de rechazo
Handler->>Strapi : POST concesiones-acceso/procesar-evento
Strapi->>Inbox : registrar event_id
Strapi->>Grants : crear o reutilizar por origin_dedup_key
Strapi->>Matricula : crear o actualizar si hay programa
Strapi-->>Handler : resultado transaccional
Handler-->>BFF : respuesta idempotente
BFF-->>Reservas : 200 con ok, duplicate, subjectKey, grantCodigo, matriculaCodigo
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [concesion-acceso/controllers/concesion-acceso.ts:81-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L800)
- [matricula/controllers/matricula.ts:32-285](file://strapi/src/api/matricula/controllers/matricula.ts#L32-L285)

## Análisis detallado por componente

### Identidad estable por `subject_key`

La identidad no se deriva únicamente del correo. El controlador prioriza identificadores externos y rechaza fusiones automáticas cuando hay conflicto. El estudiante debe tener `subject_key`; si falta, el proceso falla antes de crear concesiones.

```mermaid
flowchart TD
Inicio["Inicio de procesarEvento"]
Busqueda["Buscar por reservas_user_id, reservas_cliente_id, iwagranja_user_id y email"]
Conflict{"¿Múltiples estudiantes o ID externo inconsistente?"}
Revision["Marcar evento-inbox como revision"]
EstudianteExistente{"¿Estudiante encontrado?"}
CrearEstudiante["Crear estudiante con identidades externas"]
SubjectKey{"¿Estudiante tiene subject_key?"}
ErrorSubject["Fallar operación sin subject_key"]
Continuar["Continuar con resolución de recurso y oferta"]
Inicio --> Busqueda
Busqueda --> Conflict
Conflict --> |Sí| Revision
Conflict --> |No| EstudianteExistente
EstudianteExistente --> |No| CrearEstudiante
EstudianteExistente --> |Sí| SubjectKey
CrearEstudiante --> SubjectKey
SubjectKey --> |No| ErrorSubject
SubjectKey --> |Sí| Continuar
```

**Fuentes del diagrama**
- [concesion-acceso/controllers/concesion-acceso.ts:182-273](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L273)

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:182-273](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L273)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:1-60](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L1-L60)

### Cardinalidad N:1 opcional entre concesión y matrícula

Una concesión puede existir sin matrícula. Una matrícula puede tener múltiples concesiones. La relación es `manyToOne` desde concesión hacia matrícula y `oneToMany` desde matrícula hacia concesiones.

```mermaid
erDiagram
ESTUDIANTE {
string subject_key PK
string email
string reservas_user_id
string reservas_cliente_id
string iwagranja_user_id
}
CONCESION_ACCESO {
string codigo UK
string subject_key FK
string origin_dedup_key UK
string version_scope
string version_scope_base
string version_inicial
datetime otorgado_at
datetime expira_at
enum estado
}
MATRICULA {
string codigo UK
string estudiante FK
string programa FK
string edicion FK
enum estado
int progreso_pct
}
RECURSO_CONOCIMIENTO {
string slug
string tipo_recurso
string licencia_tipo
}
VERSION_RECURSO {
string documentId PK
string semver
boolean es_vigente
enum estado
}
EVENTO_INBOX {
string event_id UK
enum estado
json payload_resumen_json
}
ESTUDIANTE ||--o{ CONCESION_ACCESO : "tiene"
ESTUDIANTE ||--o{ MATRICULA : "inscrito_en"
CONCESION_ACCESO }o--|| MATRICULA : "vincula_optimamente"
CONCESION_ACCESO }o--|| RECURSO_CONOCIMIENTO : "accede_a"
CONCESION_ACCESO }o--|| VERSION_RECURSO : "congela_version_inicial"
EVENTO_INBOX ||--o{ CONCESION_ACCESO : "audita_origen"
```

**Fuentes del diagrama**
- [concesion-acceso/schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [matricula/schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

**Fuentes de sección**
- [concesion-acceso/schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [matricula/schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:22-34](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L22-L34)

### Políticas de versión semver

Las políticas se congelan en la concesión:

| Política | Comportamiento |
|---|---|
| `fixed_version` | Acceso solo a la versión adquirida. |
| `minor_updates` | Acceso a la versión adquirida y versiones posteriores dentro de la misma versión mayor. |
| `all_versions` | Acceso a todas las versiones publicadas mientras la concesión esté vigente. |
| `time_boxed` | Acceso durante ventana temporal explícita; requiere `expira_at` y `version_scope_base`. |

El ciclo de vida valida semver y obliga a `expira_at` cuando `version_scope` es `time_boxed`. El controlador selecciona versión vigente publicada y congela `version_inicial`, `version_scope`, `version_scope_base`, `licencia_snapshot` y condiciones comerciales.

**Fuentes de sección**
- [concesion-acceso/lifecycles.ts:28-46](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L28-L46)
- [concesion-acceso/controllers/concesion-acceso.ts:479-625](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L479-L625)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:36-41](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L36-L41)

### Snapshot inmutable y deduplicación `origin_dedup_key`

La clave de deduplicación se calcula como SHA-256 de:

- `origen_activacion`
- `referencia_externa`
- `oferta_codigo`
- `subject_key`
- `recurso_id`

Esto impide duplicación lógica incluso ante reintentos de webhook. Además, `event_id` en `evento-inbox` garantiza idempotencia de transporte.

```mermaid
flowchart TD
Entrada["Entrada de evento"]
InboxCheck{"¿event_id ya registrado?"}
Duplicate["Responder duplicado sin efecto secundario"]
Dedup["Calcular origin_dedup_key"]
GrantCheck{"¿Concesión por origin_dedup_key?"}
CreateGrant["Crear concesión con snapshot congelado"]
UpdateGrant["Actualizar concesión pendiente o completar vínculos"]
Tombstone["Tombstone preventivo contra evento tardío fuera de orden"]
Entrada --> InboxCheck
InboxCheck --> |Sí| Duplicate
InboxCheck --> |No| Dedup
Dedup --> GrantCheck
GrantCheck --> |No| CreateGrant
GrantCheck --> |Sí| UpdateGrant
UpdateGrant --> Tombstone
```

**Fuentes del diagrama**
- [concesion-acceso/controllers/concesion-acceso.ts:129-154](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L129-L154)
- [concesion-acceso/controllers/concesion-acceso.ts:491-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L491-L505)
- [concesion-acceso/controllers/concesion-acceso.ts:701-732](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L701-L732)

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:32-47](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L32-L47)
- [concesion-acceso/controllers/concesion-acceso.ts:129-154](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L129-L154)
- [concesion-acceso/controllers/concesion-acceso.ts:491-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L491-L505)
- [ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md:43-47](file://docs/kh-00/adr/ADR-002-identidad-concesiones-multiples-versiones-e-idempotencia.md#L43-L47)

### Enlace de matrícula cuando corresponde

Cuando el recurso pertenece a un programa, el controlador busca o crea matrícula por `(estudiante, programa, edicion)`. Si la matrícula ya existe y no está completada, se actualiza a activa. Al revocar o expirar concesiones, el controlador recalcula el estado de matrícula según otras concesiones activas y certificado.

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:519-561](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L519-L561)
- [concesion-acceso/controllers/concesion-acceso.ts:763-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L763-L798)
- [matricula/controllers/matricula.ts:165-218](file://strapi/src/api/matricula/controllers/matricula.ts#L165-L218)

### Rutas personalizadas

| Ruta | Método | Controlador | Propósito |
|---|---|---|---|
| `/concesiones-acceso/procesar-evento` | POST | `concesion-acceso.procesarEvento` | Procesamiento transaccional de concesiones. |
| `/matriculas/activar-desde-evento` | POST | `matricula.activarDesdeEvento` | Activación directa de matrícula desde evento. |

**Fuentes de sección**
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [custom-matricula.ts:1-10](file://strapi/src/api/matricula/routes/custom-matricula.ts#L1-L10)

### Ejemplo de evento entrante

Un evento típico incluye:

| Campo | Descripción |
|---|---|
| `eventId` | Identificador único de evento. |
| `eventType` | `grant.activated`, `grant.revoked`, `grant.expired`, `enrollment.paid`, `enrollment.refunded`, `enrollment.cancelled`. |
| `origen` | `reservas`, `iwagranja` o `admin`. |
| `reference` | Referencia externa. |
| `occurredAt` | Marca temporal del evento. |
| `cliente.email` | Correo normalizado. |
| `cliente.nombre` | Nombre legible. |
| `cliente.reservasUserId` | Identificador externo prioritario. |
| `cliente.reservasClienteId` | Identificador externo alternativo. |
| `cliente.iwagranjaUserId` | Identificador externo de suscripción. |
| `origenActivacion` | Origen comercial permitido. |
| `recursos[]` | Lista de recursos, programas o ediciones. |
| `offerCode` | Código de oferta global o por ítem. |
| `amountInCents`, `montoCop`, `currency` | Campos opcionales para validación de pago. |
| `slot` o `reservaSlot` | Reserva opcional para actividades presenciales. |
| `expiraAt` | Ventana temporal para `time_boxed`. |

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:82-128](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L128)
- [concesion-acceso/controllers/concesion-acceso.ts:275-288](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L275-L288)
- [concesion-acceso/controllers/concesion-acceso.ts:452-477](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L452-L477)

### Respuestas idempotentes

El manejador devuelve:

| Campo | Significado |
|---|---|
| `ok` | Indica éxito del webhook. |
| `duplicate` | Evento ya procesado. |
| `ignoredOutOfOrder` | Evento tardío ignorado por máquina de estados. |
| `reviewRequired` | Requiere revisión humana. |
| `reason` | Motivo de revisión o conflicto. |
| `subjectKey` | Identidad estable. |
| `grantCodigo` | Código de concesión. |
| `grants` | Lista de concesiones resultantes. |
| `matriculaCodigo` | Código de matrícula cuando corresponde. |

**Fuentes de sección**
- [reservas-grant-handler.ts:110-121](file://src/lib/reservas-grant-handler.ts#L110-L121)
- [concesion-acceso/controllers/concesion-acceso.ts:130-154](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L130-L154)

### Registros de `evento-inbox`

Cada evento se registra con:

- `event_id`
- `origen`
- `tipo_evento`
- `referencia`
- `estado`: `procesado`, `revision`, `ignorado_fuera_de_orden`
- `payload_resumen_json`
- `procesado_at`
- `error` cuando aplica

Los casos de revisión incluyen evento desconocido, conflicto de identidad, recurso no encontrado, oferta incompatible, suscripción IwaGranja no incluida y discrepancia de monto o moneda.

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:129-180](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L129-L180)
- [concesion-acceso/controllers/concesion-acceso.ts:220-242](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L220-L242)
- [concesion-acceso/controllers/concesion-acceso.ts:367-371](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L367-L371)
- [concesion-acceso/controllers/concesion-acceso.ts:439-477](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L439-L477)
- [matricula/controllers/matricula.ts:100-126](file://strapi/src/api/matricula/controllers/matricula.ts#L100-L126)

### Conflictos de versión

Si `version_inicial` no cumple semver, el ciclo de vida rechaza la operación. Si `version_scope` es `time_boxed` sin `expira_at`, también se rechaza. Si `version_scope` es `time_boxed` sin `version_scope_base`, se asigna `minor_updates`. El controlador selecciona versión vigente publicada y congela `version_inicial`.

**Fuentes de sección**
- [concesion-acceso/lifecycles.ts:28-46](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L28-L46)
- [concesion-acceso/controllers/concesion-acceso.ts:479-489](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L479-L489)
- [concesion-acceso/controllers/concesion-acceso.ts:575-584](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L575-L584)

### Concesiones duplicadas

La duplicación se previene por dos capas:

1. `event_id` único en `evento-inbox`.
2. `origin_dedup_key` único en `concesiones_acceso`.

Si ya existe concesión por `origin_dedup_key`, el controlador reutiliza o actualiza campos pendientes sin crear registro duplicado.

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:129-154](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L129-L154)
- [concesion-acceso/controllers/concesion-acceso.ts:491-505](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L491-L505)
- [concesion-acceso/controllers/concesion-acceso.ts:575-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L575-L637)

### Rollbacks y transacciones

El procesamiento ocurre dentro de `strapi.db.transaction`. Si una operación falla, los cambios no se consolidan. Las violaciones únicas detectadas por código `23505` se manejan como duplicados en el controlador de matrícula.

**Fuentes de sección**
- [concesion-acceso/controllers/concesion-acceso.ts:129-130](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L129-L130)
- [matricula/controllers/matricula.ts:63-64](file://strapi/src/api/matricula/controllers/matricula.ts#L63-L64)
- [matricula/controllers/matricula.ts:20-30](file://strapi/src/api/matricula/controllers/matricula.ts#L20-L30)
- [matricula/controllers/matricula.ts:273-282](file://strapi/src/api/matricula/controllers/matricula.ts#L273-L282)

### Auditoría de cambios

La auditoría se apoya en:

- `evento-inbox` como registro durable de origen.
- `condiciones_comerciales_json` congelando precio, moneda, licencia y contexto de edición.
- `otorgado_at`, `expira_at`, `revocado_at` y `motivo_revocacion`.
- `referencia_externa` y `oferta_codigo`.
- `qr_token` para asistencia presencial o híbrida.
- Estado de matrícula derivado de concesiones activas y certificado.

**Fuentes de sección**
- [concesion-acceso/schema.json:116-134](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L116-L134)
- [concesion-acceso/controllers/concesion-acceso.ts:607-624](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L607-L624)
- [concesion-acceso/controllers/concesion-acceso.ts:734-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L734-L798)

## Análisis de dependencias

```mermaid
graph LR
AccessGrant["access-grant.ts"]
Enrollment["enrollment.ts"]
Handler["reservas-grant-handler.ts"]
Hmac["hmac.mjs"]
GrantController["concesion-acceso.controller"]
GrantLifecycle["concesion-acceso.lifecycles"]
GrantSchema["concesion-acceso.schema"]
MatriculaController["matricula.controller"]
MatriculaSchema["matricula.schema"]
KhLifecycles["kh-lifecycles.ts"]
AccessGrant --> Handler
Enrollment --> Handler
Handler --> Hmac
Handler --> GrantController
GrantController --> GrantLifecycle
GrantController --> GrantSchema
GrantController --> MatriculaController
GrantController --> MatriculaSchema
GrantLifecycle --> KhLifecycles
```

**Fuentes del diagrama**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [concesion-acceso/controllers/concesion-acceso.ts:1-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L1-L800)
- [concesion-acceso/lifecycles.ts:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)
- [matricula/controllers/matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)
- [kh-lifecycles.ts:1-138](file://strapi/src/utils/kh-lifecycles.ts#L1-L138)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)
- [concesion-acceso/controllers/concesion-acceso.ts:1-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L1-L800)
- [matricula/controllers/matricula.ts:1-285](file://strapi/src/api/matricula/controllers/matricula.ts#L1-L285)

## Consideraciones de rendimiento

- Evitar búsquedas innecesarias resolviendo primero por `documentId` y luego por `slug`.
- Limitar resultados con `limit` en consultas de recursos, versiones, ofertas y ediciones.
- Agrupar consultas paralelas cuando sea posible, como la búsqueda múltiple de estudiante.
- Usar `origin_dedup_key` para evitar reescrituras costosas.
- Mantener `evento-inbox` pequeño mediante limpieza periódica de registros procesados.
- No exponer contenido privado por URL pública; usar endpoints con ACL.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `401 unauthorized` | HMAC inválido, timestamp expirado o credenciales faltantes. | Verificar `x-formacion-timestamp`, `x-formacion-signature` y `FORMACION_RESERVAS_HMAC_SECRET`. |
| `400 invalid_json` | Cuerpo no válido. | Enviar JSON válido con `eventId`, `eventType` y `cliente.email`. |
| `503 upstream_strapi_error` | Fallo en Strapi. | Reintentar con backoff y revisar logs del BFF. |
| `reviewRequired: true` | Evento desconocido, conflicto de identidad, recurso u oferta no encontrados, suscripción IwaGranja no incluida o discrepancia de pago. | Revisar `evento-inbox.payload_resumen_json.error`. |
| `duplicate: true` | `event_id` ya procesado. | Tratar como respuesta idempotente exitosa. |
| `ignoredOutOfOrder: true` | Evento tardío tras revocación. | No reactivar concesión; auditar origen. |
| `Estudiante sin subject_key asignado` | Estudiante creado sin `subject_key`. | Asegurar asignación antes de crear concesiones. |
| `version_inicial inválida` | Formato no semver. | Corregir versión a `MAJOR.MINOR.PATCH`. |
| `Una concesión time_boxed exige expira_at` | Falta ventana temporal. | Proveer `expira_at` o permitir cálculo por vigencia de oferta. |
| `No se permite reactivar directamente una concesión ya revocada` | Intento de reactivación prohibida. | Seguir flujo de nueva adquisición o revisión operativa. |

**Fuentes de sección**
- [reservas-grant-handler.ts:19-37](file://src/lib/reservas-grant-handler.ts#L19-L37)
- [reservas-grant-handler.ts:122-125](file://src/lib/reservas-grant-handler.ts#L122-L125)
- [concesion-acceso/lifecycles.ts:12-50](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L12-L50)
- [concesion-acceso/controllers/concesion-acceso.ts:110-114](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L110-L114)
- [concesion-acceso/controllers/concesion-acceso.ts:270-273](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L270-L273)

## Conclusión

El sistema separa claramente identidad, concesiones y matrícula. La identidad estable reside en `subject_key`. La concesión es un derecho independiente con snapshot inmutable y deduplicación fuerte. La matrícula es un registro académico que puede estar respaldado por varias concesiones. Las políticas de versión congelan condiciones comerciales y definen alcance semver. Los webhooks firmados garantizan autenticidad, y `evento-inbox` más `origin_dedup_key` garantizan idempotencia dual. Los conflictos de identidad, versiones y pagos se escalan a revisión en lugar de ejecutarse silenciosamente.

## Apéndices

### Contratos mínimos esperados

| Contrato | Detalle |
|---|---|
| Webhook de concesión | `POST /api/integrations/reservas/access-grant` firmado por HMAC. |
| Webhook de inscripción | `POST /api/integrations/reservas/enrollment` firmado por HMAC. |
| Ruta interna de concesión | `POST /concesiones-acceso/procesar-evento`. |
| Ruta interna de matrícula | `POST /matriculas/activar-desde-evento`. |
| Autenticación HMAC | `x-formacion-timestamp` y `x-formacion-signature`. |
| Identidad | `subject_key` inmutable; correo no es llave única. |
| Deduplicación | `event_id` y `origin_dedup_key`. |
| Versionado | `fixed_version`, `minor_updates`, `all_versions`, `time_boxed`. |
| Auditoría | `evento-inbox`, `condiciones_comerciales_json`, marcas temporales y motivos. |

[Esta sección resume contratos sin analizar fragmentos de código adicionales.]