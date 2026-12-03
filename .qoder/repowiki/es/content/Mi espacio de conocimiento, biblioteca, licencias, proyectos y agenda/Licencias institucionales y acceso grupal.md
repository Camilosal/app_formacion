# Licencias institucionales y acceso grupal

<cite>
**Archivos referenciados en este documento**
- [licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [licencia-institucional.ts](file://strapi/src/api/licencia-institucional/controllers/licencia-institucional.ts)
- [licencia-institucional-service.ts](file://strapi/src/api/licencia-institucional/services/licencia-institucional.ts)
- [licencia-institucional-routes.ts](file://strapi/src/api/licencia-institucional/routes/licencia-institucional.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con licencias](#estructura-del-proyecto-relacionada-con-licencias)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de errores](#guía-de-resolución-de-errorres)
9. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo funciona el modelo de **licencia institucional** dentro del sistema de formación, cómo se expone desde `mi-aprendizaje/licencias.ts`, cómo Strapi almacena el content-type `licencia-institucional` y cómo esa licencia puede generar concesiones grupales, matrículas derivadas y accesos a recursos según la política de versión.

El flujo central es:

1. El estudiante o coordinador interactúa con la página `/mi-aprendizaje/licencias`.
2. La página llama al endpoint `/api/mi-aprendizaje/licencias`.
3. El endpoint valida la sesión del portal, consulta Strapi y aplica reglas de dominio en `kh-licencias-core.mjs`.
4. Si hay cupo disponible, se activa una concesión mediante `concesiones-acceso/procesar-evento`.
5. Se actualiza `asientos_json` y `cupos_usados` en la licencia institucional.
6. Los recursos vinculados quedan disponibles para el estudiante según `version_scope` y `release_readiness`.

No se trata de un único servicio monolítico. Hay dos entornos separados:

- BFF Astro 7 en SSR que sirve el portal.
- Strapi 5 sobre PostgreSQL que gestiona los content-types.

Ambos están detrás de nginx y comparten datos a través de las rutas REST de Strapi y los módulos de dominio en `src/lib`.

## Estructura del proyecto relacionada con licencias

La funcionalidad se distribuye entre tres capas:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Página de usuario | [licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro) | Muestra convenios activos, formulario de canje y panel de coordinador. |
| Endpoint BFF | [licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts) | Valida sesión, filtra por institución, canjea códigos, asigna y revoca asientos. |
| Núcleo de dominio | [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs) | Normaliza asientos, evalúa disponibilidad, calcula resumen y construye payload de concesión. |
| Modelo Strapi | [schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json) | Define campos, estados, relaciones y metadatos de la licencia. |
| Controlador Strapi | [licencia-institucional.ts](file://strapi/src/api/licencia-institucional/controllers/licencia-institucional.ts) | Delegado al controlador base de Strapi. |
| Servicio Strapi | [licencia-institucional-service.ts](file://strapi/src/api/licencia-institucional/services/licencia-institucional.ts) | Delegado al servicio base de Strapi. |
| Rutas Strapi | [licencia-institucional-routes.ts](file://strapi/src/api/licencia-institucional/routes/licencia-institucional.ts) | Delegado al router base de Strapi. |

```mermaid
graph TB
Usuario["Estudiante o coordinador"]
Pagina["licencias.astro"]
Api["/api/mi-aprendizaje/licencias"]
Dominio["kh-licencias-core.mjs"]
StrapiLicencia["Strapi: licencia-institucional"]
Concesiones["Strapi: concesiones-acceso"]
DominioGrants["kh-grant-core.mjs"]
DominioVersiones["kh-domain-core.mjs"]
Usuario --> Pagina
Pagina --> Api
Api --> Dominio
Api --> StrapiLicencia
Api --> Concesiones
Dominio --> DominioGrants
Dominio --> DominioVersiones
```

**Fuentes del diagrama**
- [licencias.astro:1-60](file://src/pages/mi-aprendizaje/licencias.astro#L1-L60)
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [kh-licencias-core.mjs:44-155](file://src/lib/kh-licencias-core.mjs#L44-L155)
- [schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

**Fuentes de sección**
- [licencias.astro:1-60](file://src/pages/mi-aprendizaje/licencias.astro#L1-L60)
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

## Componentes principales

### Endpoint `mi-aprendizaje/licencias.ts`

El archivo expone dos métodos HTTP:

- `GET`: devuelve licencias asignadas al estudiante y licencias donde actúa como coordinador.
- `POST`: procesa acciones `redeem`, `cohort_evidence`, `assign_seat` y `revoke_seat`.

#### Comportamiento GET

La respuesta incluye:

- `ok`.
- `asignadas`: lista de licencias donde existe un asiento activo vinculado al `subjectKey` o al correo del estudiante.
- `coordinadas`: lista de licencias donde el estudiante cumple `isInstitutionalCoordinator`.

Cada elemento de `asignadas` contiene:

| Campo | Origen | Significado |
|---|---|---|
| `codigo` | Licencia | Identificador único del convenio. |
| `organizacion_nombre` | Licencia | Institución o entidad titular. |
| `estado` | Licencia | Estado vigente de la licencia. |
| `vigencia_hasta` | Licencia | Fecha opcional de expiración. |
| `recursos` | Relación | Lista de recursos vinculados. |
| `via` | Asiento | `codigo` o `directo`. |
| `assignedAt` | Asiento | Momento de asignación. |

La relación con `subject_key` ocurre en dos puntos:

1. Al filtrar asientos activos por `s.subjectKey === cleanSubj`.
2. Al propagar `grantRes?.subjectKey || session.subjectKey` al actualizar el asiento.

Esto permite que una misma licencia institucional sirva a varios estudiantes si tienen diferentes `subjectKey`, pero también permite reutilizar un asiento cuando coinciden por correo o por `subjectKey`.

#### Comportamiento POST acción `redeem`

El flujo es:

1. Normaliza el código institucional.
2. Busca la licencia por `codigo_redencion_hash`.
3. Evalúa disponibilidad con `evaluateInstitutionalSeatAvailability`.
4. Si ya existe un asiento activo, responde idempotente.
5. Construye el payload de recursos con `versionScope: 'all_versions'` y `licencia: 'institucional'`.
6. Llama a `concesiones-acceso/procesar-evento`.
7. Actualiza `asientos_json` y `cupos_usados`.
8. Emite un evento de aprendizaje vía `emitLearningEvent`.

#### Comportamiento POST acción `assign_seat`

Es similar a `redeem`, pero:

- Requiere ser coordinador autorizado.
- Usa `via: 'directo'`.
- Puede recibir nombre explícito.
- Devuelve `cupoMaximo` y `cuposUsados`.

#### Comportamiento POST acción `revoke_seat`

Para cada recurso vinculado, envía un evento `grant.revoked` y marca el asiento como `revocado`.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Pagina as "licencias.astro"
participant Api as "/api/mi-aprendizaje/licencias"
participant Dominio as "kh-licencias-core.mjs"
participant Strapi as "Strapi"
participant Grants as "concesiones-acceso"
Estudiante->>Pagina : Abre /mi-aprendizaje/licencias
Pagina->>Api : GET
Api->>Strapi : Consulta licencias, matriculas, certificados
Strapi-->>Api : Datos crudos
Api->>Dominio : normalizeInstitutionalSeats()
Api->>Dominio : isInstitutionalCoordinator()
Api->>Api : Filtra por subjectKey y email
Api-->>Pagina : { ok, asignadas, coordinadas }
Estudiante->>Api : POST action=redeem
Api->>Dominio : evaluateInstitutionalSeatAvailability()
Dominio-->>Api : Disponibilidad e idempotencia
Api->>Grants : grant.activated
Grants-->>Api : grantCodigo y subjectKey
Api->>Strapi : Actualiza asientos_json y cupos_usados
Api-->>Estudiante : Recursos habilitados
```

**Fuentes del diagrama**
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [licencias.ts:93-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L93-L195)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

**Fuentes de sección**
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [licencias.ts:93-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L93-L195)
- [licencias.ts:197-327](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L327)

### Núcleo de dominio `kh-licencias-core.mjs`

Este módulo concentra la lógica de negocio de licencias institucionales.

Funciones clave:

| Función | Propósito |
|---|---|
| `normalizeRedemptionCode` | Limpia y normaliza el código institucional. |
| `generateInstitutionalRedemptionCode` | Genera códigos con prefijo `INST`. |
| `hashRedemptionCode` | Crea SHA-256 con prefijo `inst-v1:`. |
| `normalizeInstitutionalSeats` | Normaliza `asientos_json` a estructura uniforme. |
| `evaluateInstitutionalSeatAvailability` | Valida estado, vigencia, duplicidad y cupo máximo. |
| `isInstitutionalCoordinator` | Autoriza a superadmin, revisor o coordinadores declarados. |
| `buildInstitutionalGrantPayload` | Construye payload con `versionScope: all_versions` y `licenciaSnapshot: institucional`. |
| `summarizeInstitutionalProgress` | Calcula métricas agregadas para el coordinador. |

Los estados permitidos son:

- `activa`
- `pausada`
- `expirada`
- `revocada`

Los tipos de entidad permitidos son:

- `educativa`
- `sena_gremio`
- `empresa`
- `colectivo_rural`

**Fuentes de sección**
- [kh-licencias-core.mjs:1-43](file://src/lib/kh-licencias-core.mjs#L1-L43)
- [kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [kh-licencias-core.mjs:144-200](file://src/lib/kh-licencias-core.mjs#L144-L200)
- [kh-licencias-core.mjs:202-242](file://src/lib/kh-licencias-core.mjs#L202-L242)

### Content-type `licencia-institucional` de Strapi

El schema define un contrato claro entre Strapi y el BFF.

Campos obligatorios:

| Campo | Tipo | Obligatorio | Observación |
|---|---|---:|---|
| `codigo` | string | Sí | Único. |
| `organizacion_nombre` | string | Sí | Institución titular. |
| `cupo_maximo` | integer | Sí | Mínimo 1, valor por defecto 10. |

Campos importantes:

| Campo | Tipo | Uso |
|---|---|---|
| `organizacion_nit_o_ref` | string | Referencia fiscal o externa. |
| `tipo_entidad` | enumeración | Clasificación institucional. |
| `codigo_redencion_hash` | string | Hash del código de canje. |
| `codigo_cola` | string | Código opcional de cola. |
| `cupos_usados` | integer | Contador de asientos activos. |
| `recursos` | manyToMany | Recursos habilitados por la licencia. |
| `ediciones` | manyToMany | Cohortes asociadas. |
| `vigencia_desde` | datetime | Inicio opcional de vigencia. |
| `vigencia_hasta` | datetime | Fin opcional de vigencia. |
| `coordinadores_subject_keys_json` | json | Lista de coordinadores autorizados. |
| `asientos_json` | json | Matriz N:1 de beneficiarios. |
| `metadata_json` | json | Metadatos extensibles. |
| `estado` | enumeración | `activa`, `pausada`, `expirada`, `revocada`. |

El ciclo de vida no usa `draftAndPublish`; el estado se controla por el campo `estado` y por las validaciones temporales en `evaluateInstitutionalSeatAvailability`.

```mermaid
classDiagram
class LicenciaInstitucional {
+string codigo
+string organizacion_nombre
+string organizacion_nit_o_ref
+enumeration tipo_entidad
+string codigo_redencion_hash
+string codigo_cola
+integer cupo_maximo
+integer cupos_usados
+datetime vigencia_desde
+datetime vigencia_hasta
+json coordinadores_subject_keys_json
+json asientos_json
+json metadata_json
+enumeration estado
+manyToMany recursos
+manyToMany ediciones
}
class RecursoConocimiento {
+string slug
+string titulo
}
class EdicionCohorte {
+string codigo
+string titulo
}
LicenciaInstitucional ||--o{ RecursoConocimiento : "vincula"
LicenciaInstitucional ||--o{ EdicionCohorte : "asocia cohortes"
```

**Fuentes del diagrama**
- [schema.json:13-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L79)

**Fuentes de sección**
- [schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

### Integración con concesiones y versiones

Una licencia institucional genera concesiones mediante el evento `grant.activated`. El payload incluye:

- `eventType: grant.activated`
- `origenActivacion: paquete`
- `reference: INST-{codigo}`
- `licencia: institucional`
- `expiraAt: vigencia_hasta`
- `versionScope: all_versions`
- `licenciaSnapshot: institucional`

La evaluación de acceso a versiones se hace en `kh-domain-core.mjs`, donde `evaluateVersionAccess` aplica:

- Verifica que la concesión esté activa.
- Respeta `expira_at`.
- Aplica `time_boxed` usando `version_scope_base` cuando corresponde.
- Permite `all_versions` sin restricción semántica.
- Aplica `fixed_version` o `minor_updates` comparando semver.

La prevención de preventa en V1 está implementada en `validateIncomingPaymentConsistency` y en `evaluateReleaseReadiness`, ambas en `kh-domain-core.mjs` y `kh-grant-core.mjs`.

```mermaid
flowchart TD
Inicio["Solicitud de acceso a recurso"]
ValidarEstado{"Concesión activa?"}
Expiracion{"Expira_at vencido?"}
Scope{"version_scope"}
TimeBoxed{"time_boxed?"}
AllVersions{"all_versions?"}
FixedVersion{"fixed_version?"}
MinorUpdates{"minor_updates?"}
Permitir["Acceso permitido"]
Denegar["Acceso denegado"]
Inicio --> ValidarEstado
ValidarEstado --> |No| Denegar
ValidarEstado --> |Sí| Expiracion
Expiracion --> |Sí| Denegar
Expiracion --> |No| Scope
Scope --> |time_boxed| TimeBoxed
TimeBoxed --> |Sin expira_at| Denegar
TimeBoxed --> |Con expira_at| AllVersions
Scope --> |all_versions| AllVersions
AllVersions --> |Sí| Permitir
AllVersions --> |No| FixedVersion
FixedVersion --> |Coincide| Permitir
FixedVersion --> |No coincide| Denegar
FixedVersion --> |No| MinorUpdates
MinorUpdates --> |Misma mayor y >= inicial| Permitir
MinorUpdates --> |Fuera de alcance| Denegar
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-grant-core.mjs:218-282](file://src/lib/kh-grant-core.mjs#L218-L282)

**Fuentes de sección**
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-grant-core.mjs:218-282](file://src/lib/kh-grant-core.mjs#L218-L282)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph PortalAstro["BFF Astro 7"]
PaginaLicencias["licencias.astro"]
ApiLicencias["/api/mi-aprendizaje/licencias"]
CoreLicencias["kh-licencias-core.mjs"]
CoreDomain["kh-domain-core.mjs"]
CoreGrants["kh-grant-core.mjs"]
end
subgraph Strapi["Strapi 5 sobre PostgreSQL"]
ContentType["licencia-institucional"]
RelationRecursos["relación muchos a muchos con recurso-conocimiento"]
RelationEdiciones["relación muchos a muchos con edicion-cohorte"]
Concesiones["concesiones-acceso"]
end
PaginaLicencias --> ApiLicencias
ApiLicencias --> CoreLicencias
CoreLicencias --> CoreDomain
CoreLicencias --> CoreGrants
ApiLicencias --> ContentType
ApiLicencias --> Concesiones
ContentType --> RelationRecursos
ContentType --> RelationEdiciones
```

**Fuentes del diagrama**
- [licencias.astro:1-60](file://src/pages/mi-aprendizaje/licencias.astro#L1-L60)
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [kh-licencias-core.mjs:1-43](file://src/lib/kh-licencias-core.mjs#L1-L43)
- [schema.json:49-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L49-L79)

## Análisis detallado por componente

### Flujo de solicitud GET filtrada por institución, estado vigente o vencida

El endpoint `GET` no recibe filtros directos por `institution` ni por `estado` en la URL. En su lugar, aplica lógica interna:

1. Trae hasta 100 licencias ordenadas por `createdAt:desc`.
2. Trae hasta 250 matriculas.
3. Trae hasta 250 certificados.
4. Para cada licencia, normaliza `asientos_json`.
5. Busca un asiento activo cuyo `subjectKey` coincida con `session.subjectKey` o cuyo `email` coincida con `session.email`.
6. Si el estudiante es coordinador, agrega la licencia a `coordinadas`.

Por tanto, el filtro real es por identidad del estudiante y por estado interno del asiento, no por parámetros de query.

Si necesitas filtrar por institución o por estado, debes hacerlo desde Strapi antes de llegar al BFF, o bien ampliar el endpoint para aceptar parámetros adicionales.

#### Ejemplo conceptual de solicitud GET

```text
GET /api/mi-aprendizaje/licencias
Cookie: formacion_portal_session=...
```

Respuesta esperada:

```json
{
  "ok": true,
  "asignadas": [
    {
      "codigo": "INST-XXXX-XXXX-XXXX",
      "organizacion_nombre": "Universidad Ejemplo",
      "estado": "activa",
      "vigencia_hasta": "2026-12-31T23:59:59Z",
      "recursos": [
        {"slug": "curso-introduccion", "titulo": "Curso de introducción"}
      ],
      "via": "codigo",
      "assignedAt": "2026-01-15T10:00:00Z"
    }
  ],
  "coordinadas": []
}
```

#### Ejemplo conceptual de respuesta con recursos habilitados

Cuando el estudiante canjea un código exitosamente, la respuesta incluye:

```json
{
  "ok": true,
  "idempotent": false,
  "organizacion": "Universidad Ejemplo",
  "recursos": [
    {"slug": "curso-introduccion", "titulo": "Curso de introducción"}
  ],
  "cuposUsados": 1,
  "cupoMaximo": 10
}
```

**Fuentes de sección**
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [licencias.ts:93-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L93-L195)

### Ciclo de vida de una licencia institucional

El ciclo de vida se compone de:

| Fase | Condición | Comportamiento |
|---|---|---|
| Creación | `codigo` único y `cupo_maximo >= 1` | Estado inicial `activa`. |
| Vigencia activa | `estado === activa` y fecha actual dentro de `vigencia_desde` y `vigencia_hasta` | Permite canje y asignación. |
| Preinicio | `vigencia_desde` futura | Rechaza con `institutional_not_started`. |
| Expirada | `vigencia_hasta` pasada | Rechaza con `institutional_expired`. |
| Pausada | `estado === pausada` | Rechaza con `institutional_license_inactive`. |
| Revocada | `estado === revocada` | Rechaza con `institutional_license_inactive`. |
| Cupo lleno | `activeSeats.length >= cupo_maximo` | Rechaza con `institutional_quota_exceeded`. |
| Duplicado | Asiento activo por `subjectKey` o `email` | Responde `idempotent: true`. |

```mermaid
stateDiagram-v2
[*] --> Activa
Activa --> Pausada : "pausar"
Activa --> Expirada : "venció vigencia_hasta"
Activa --> Revocada : "revocar"
Pausada --> Activa : "reactivar"
Expirada --> Activa : "renovar vigencia"
Revocada --> Activa : "restaurar"
Pausada --> Expirada : "venció vigencia_hasta"
Pausada --> Revocada : "revocar"
Expirada --> Revocada : "revocar"
```

**Fuentes del diagrama**
- [schema.json:74-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L74-L78)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

**Fuentes de sección**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [schema.json:74-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L74-L78)

### Generación de concesiones N:1, snapshots inmutables y matrículas derivadas

#### Concesiones N:1

Una sola licencia institucional puede generar múltiples concesiones porque:

- `asientos_json` es un array.
- Cada asiento activo puede tener diferente `email` o `subjectKey`.
- Cada canje o asignación directa emite un evento `grant.activated`.
- El payload incluye `reference: INST-{codigo}`, pero el `eventId` incluye timestamp y destino, lo que permite idempotencia por identidad y recurso.

#### Snapshots inmutables

El campo `licenciaSnapshot: 'institucional'` indica que la concesión proviene de una licencia institucional. Esto permite auditar que el acceso no cambió por una adquisición individual posterior sin revisar el historial completo.

#### Matrículas derivadas

`computeMatriculaStatusAfterGrantChange` recalcula el estado de la matrícula tras revocación o expiración:

- Si queda otra concesión activa, mantiene `activa` o `completada`.
- Si hay certificado, pasa a `en_revision`.
- Si no queda concesión válida ni certificado, pasa a `revocada`.

Esto protege progreso, evidencias y certificados existentes.

```mermaid
flowchart TD
Cambio["Revocación o expiración de concesión"]
OtraValida{"¿Otra concesión activa?"}
Certificado{"¿Certificado emitido?"}
MantenerActiva["Matrícula activa o completada"]
Revisar["Matrícula en revisión"]
Revocar["Matrícula revocada"]
Cambio --> OtraValida
OtraValida --> |Sí| MantenerActiva
OtraValida --> |No| Certificado
Certificado --> |Sí| Revisar
Certificado --> |No| Revocar
```

**Fuentes del diagrama**
- [kh-grant-core.mjs:284-308](file://src/lib/kh-grant-core.mjs#L284-L308)

**Fuentes de sección**
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)
- [kh-grant-core.mjs:284-308](file://src/lib/kh-grant-core.mjs#L284-L308)

### Políticas `time_boxed` y `all_versions`

#### `all_versions`

Las licencias institucionales usan `versionScope: 'all_versions'`. Eso significa que, mientras la concesión esté activa y dentro de `expira_at`, el estudiante puede acceder a versiones futuras del mismo recurso, siempre que la versión tenga `release_readiness` válido.

#### `time_boxed`

`time_boxed` requiere:

- `version_scope_base`.
- `expira_at`.

Si falta `expira_at`, `evaluateVersionAccess` rechaza con `time_boxed_missing_expiry`.

#### `release_readiness`

`evaluateReleaseReadiness` bloquea publicación comercial si:

- El recurso no está publicado.
- No tiene licencia definida.
- No hay versión vigente publicada.
- No hay oferta comercial.
- La oferta está en `preventa`.
- Falta `version_scope`.
- Faltan activos privados obligatorios.
- Faltan ediciones abiertas para talleres, eventos o actividades.

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)

### Sincronización con reservas, auditoría de uso, renovación automática y conflictos

#### Sincronización con reservas

El sistema de reservas no se invoca directamente desde `licencias.ts`. La integración se realiza mediante:

- Eventos de aprendizaje emitidos por `emitLearningEvent`.
- Campos `subjectKey` y `email` propagados a concesiones.
- Métodos de identidad en `resolveIdentityCandidate`, que priorizan `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id` y `email`.

#### Auditoría de uso

La auditoría se apoya en:

- `eventId` único por canje o asignación.
- `reference: INST-{codigo}`.
- `metadata.licencia_tipo`, `licencia_codigo`, `organizacion`, `via_asignacion`.
- `emitLearningEvent` con `channel: 'licencia_institucional'`.
- Historial de `asientos_json` con `assignedAt` y `revokedAt`.

#### Renovación automática

El código no implementa renovación automática explícita. La renovación depende de:

- Actualizar `vigencia_hasta` en Strapi.
- Cambiar `estado` a `activa`.
- Revalidar `evaluateInstitutionalSeatAvailability`.

#### Resolución de conflictos entre licencia institucional y adquisición individual

`computeMatriculaStatusAfterGrantChange` resuelve el conflicto principal: si una concesión institucional expira o se revoca, la matrícula solo cambia si no queda otra concesión válida. Si el estudiante adquirió individualmente otro acceso válido, la matrícula permanece activa o completada.

`resolveIdentityCandidate` detecta conflictos de identidad antes de fusionar registros, evitando fusionar estudiantes con identificadores inconsistentes.

**Fuentes de sección**
- [licencias.ts:174-185](file://src/pages/api/mi-aprendizaje/licencias.ts#L174-L185)
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)
- [kh-grant-core.mjs:19-101](file://src/lib/kh-grant-core.mjs#L19-L101)
- [kh-grant-core.mjs:284-308](file://src/lib/kh-grant-core.mjs#L284-L308)

## Análisis de dependencias

```mermaid
graph LR
LicenciasAPI["licencias.ts"]
LicenciasCore["kh-licencias-core.mjs"]
DomainCore["kh-domain-core.mjs"]
GrantCore["kh-grant-core.mjs"]
Schema["schema.json"]
Controller["licencia-institucional.ts"]
Service["licencia-institucional-service.ts"]
Routes["licencia-institucional-routes.ts"]
LicenciasAPI --> LicenciasCore
LicenciasCore --> DomainCore
LicenciasCore --> GrantCore
LicenciasAPI --> Schema
Controller --> Schema
Service --> Schema
Routes --> Schema
```

**Fuentes del diagrama**
- [licencias.ts:1-12](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L12)
- [kh-licencias-core.mjs:1-3](file://src/lib/kh-licencias-core.mjs#L1-L3)
- [schema.json:1-12](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L12)

**Fuentes de sección**
- [licencias.ts:1-12](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L12)
- [kh-licencias-core.mjs:1-3](file://src/lib/kh-licencias-core.mjs#L1-L3)
- [schema.json:1-12](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L12)

## Consideraciones de rendimiento

El endpoint `GET` carga tres colecciones grandes en paralelo:

- Licencias con `pageSize: 100`.
- Matriculas con `pageSize: 250`.
- Certificados con `pageSize: 250`.

Recomendaciones:

1. Limitar la consulta inicial a licencias activas o relevantes para el estudiante.
2. Paginar matriculas y certificados si crecen más allá de 250 registros.
3. Indexar `codigo`, `codigo_redencion_hash`, `estado`, `vigencia_desde` y `vigencia_hasta` en Strapi.
4. Evitar cargar `populate: ['recursos', 'ediciones']` en rutas públicas si no se necesitan.
5. Usar `no-store` en respuestas JSON para evitar caché de licencias personales.
6. Monitorear el tamaño de `asientos_json`, ya que crece linealmente con los beneficiarios activos.

[Esta sección ofrece orientación general y no analiza líneas específicas de un archivo.]

## Guía de resolución de errores

| Error | Código o razón | Causa probable | Solución |
|---|---|---|---|
| Licencia expirada | `institutional_expired` | `vigencia_hasta` anterior a la fecha actual. | Renovar `vigencia_hasta` y mantener `estado: activa`. |
| Convenio no iniciado | `institutional_not_started` | `vigencia_desde` futura. | Ajustar `vigencia_desde` o esperar la fecha de inicio. |
| Licencia inactiva | `institutional_license_inactive` | `estado` es `pausada`, `expirada` o `revocada`. | Reactivar o restaurar la licencia. |
| Cupo excedido | `institutional_quota_exceeded` | `activeSeats.length >= cupo_maximo`. | Ampliar `cupo_maximo` o revocar asientos inactivos. |
| Código institucional no encontrado | `invalid_institutional_code` | `codigo_redencion_hash` no coincide. | Verificar hash y código original. |
| Sin recursos vinculados | `409` | `lic.recursos` vacío. | Vincular al menos un recurso al convenio. |
| Coordinador no autorizado | `coordinator_forbidden` | El estudiante no está en `coordinadores_subject_keys_json`. | Agregar `subjectKey` o correo del coordinador. |
| Concesión duplicada | `idempotent: true` | Ya existe asiento activo por `subjectKey` o `email`. | Reutilizar la concesión existente. |
| Institución no reconocida | `license_not_found` | Licencia no encontrada por hash o código. | Verificar existencia y estado en Strapi. |
| `subject_key` sin vinculación | `missing_recurso_slug` o `grant_denied` | El recurso no está vinculado o la concesión no cubre la versión. | Vincular recurso y verificar `version_scope`. |
| Preventa en V1 | `presale_disabled_v1` | Oferta comercial con `disponibilidad_comercial: preventa`. | Cambiar a `disponible` o deshabilitar preventa. |

**Fuentes de sección**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [licencias.ts:107-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L107-L195)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [kh-grant-core.mjs:146-206](file://src/lib/kh-grant-core.mjs#L146-L206)

## Conclusión

El modelo de licencia institucional combina tres capas claras:

- Un content-type de Strapi que declara el contrato de datos.
- Un núcleo de dominio que valida vigencia, cupo, coordinación e idempotencia.
- Un endpoint BFF que conecta la experiencia del estudiante con concesiones y recursos.

La licencia institucional actúa como origen grupal de acceso. Desde ella se generan concesiones individuales, se preservan matrículas derivadas y se aplican políticas de versión. El campo `versionScope: all_versions` amplía el alcance temporal de la licencia, mientras que `release_readiness` protege la calidad y disponibilidad comercial del recurso.

Los errores más frecuentes provienen de vigencia mal configurada, cupo agotado, hash incorrecto, ausencia de recursos vinculados o intentos de usar preventa en V1. La solución habitual es ajustar Strapi, validar el código institucional y confirmar que la concesión resultante tenga `expira_at`, `version_scope` y `release_readiness` coherentes.

[Esta sección resume hallazgos sin analizar archivos específicos.]