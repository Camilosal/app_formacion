# API de biblioteca personal, colecciones y licencias

<cite>
**Archivos referenciados en este documento**
- [mi-biblioteca.ts](file://src/pages/api/mi-biblioteca.ts)
- [colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts)
- [licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts)
- [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts)
- [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [auth.ts](file://src/lib/auth.ts)
- [kh-collections-core.mjs](file://src/lib/kh-collections-core.mjs)
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
- [kh-ha.ts](file://src/lib/kh-ha.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#análisis-detallado-por-endpoint)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe los endpoints del BFF Astro que exponen el panel **Mi aprendizaje**:

- `GET /api/mi-biblioteca`
- `GET /api/mi-biblioteca/colecciones`
- `POST /api/mi-biblioteca/colecciones`
- `GET /api/mi-aprendizaje/licencias`
- `POST /api/mi-aprendizaje/licencias`
- `GET /api/mi-aprendizaje/proyectos`
- `POST /api/mi-aprendizaje/proyectos`
- `GET /api/mi-aprendizaje/eventos`
- `GET /api/mi-aprendizaje/telemetria`

El sistema tiene dos planos de autenticación separados:

- Sesión de operador con cookie `formacion_op_session`, roles `superadmin`, `revisor` y `operador`.
- Sesión de estudiante con cookie `formacion_session`, gestionada por `src/lib/portal-auth.ts`.

Los endpoints estudiados aquí usan la sesión de estudiante. La autenticación se valida contra Redis mediante `getPortalSession`, y la identidad se consolida por `subject_key`, que es la clave principal para agrupar concesiones, proyectos, hitos y trazas xAPI.

Las respuestas son JSON con encabezado `Content-Type: application/json` y políticas de caché privadas o sin almacenamiento público. Las respuestas exitosas suelen incluir un campo `ok: true`; las fallas incluyen `ok: false`, un mensaje de error y, cuando aplica, un código de error.

## Estructura del proyecto

Los controladores están organizados por área funcional dentro de `src/pages/api`:

| Ruta | Archivo | Responsabilidad |
|---|---|---|
| `/api/mi-biblioteca` | [mi-biblioteca.ts](file://src/pages/api/mi-biblioteca.ts) | Devuelve la biblioteca personal consolidada por recurso. |
| `/api/mi-biblioteca/colecciones` | [colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts) | Lista y gestiona colecciones de usuario, favoritos y recursos guardados. |
| `/api/mi-aprendizaje/licencias` | [licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts) | Consulta licencias institucionales asignadas y coordina cupos. |
| `/api/mi-aprendizaje/proyectos` | [proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts) | Gestiona proyectos personales, hitos, seguimiento y progreso. |
| `/api/mi-aprendizaje/eventos` | [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts) | Devuelve trazas xAPI filtrables por verbo. |
| `/api/mi-aprendizaje/telemetria` | [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts) | Expone telemetría de Home Assistant en modo solo lectura. |

```mermaid
graph TB
Cliente["Cliente del panel Mi aprendizaje"] --> Biblioteca["GET /api/mi-biblioteca"]
Cliente --> Colecciones["GET/POST /api/mi-biblioteca/colecciones"]
Cliente --> Licencias["GET/POST /api/mi-aprendizaje/licencias"]
Cliente --> Proyectos["GET/POST /api/mi-aprendizaje/proyectos"]
Cliente --> Eventos["GET /api/mi-aprendizaje/eventos"]
Cliente --> Telemetria["GET /api/mi-aprendizaje/telemetria"]
Biblioteca --> PortalAuth["portal-auth.ts"]
Colecciones --> PortalAuth
Licencias --> PortalAuth
Proyectos --> PortalAuth
Eventos --> PortalAuth
Telemetria --> PortalAuth
Biblioteca --> Loader["mi-biblioteca-loader.ts"]
Colecciones --> StrapiColecciones["Strapi colecciones-usuario"]
Licencias --> StrapiLicencias["Strapi licencias-institucionales"]
Proyectos --> StrapiProyectos["Strapi proyectos-usuario"]
Eventos --> StrapiEventos["Strapi eventos-aprendizaje"]
Telemetria --> HomeAssistant["Home Assistant"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)

**Fuentes de sección**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)

## Componentes principales

### Autenticación de portal

La sesión de estudiante se extrae de la cookie `formacion_session` y se resuelve desde Redis. Si no hay token o la sesión expiró, los endpoints devuelven `401` con `code: 'auth_required'` o mensajes equivalentes.

```mermaid
flowchart TD
Inicio["Petición al endpoint"] --> ExtraerCookie["Extraer formacion_session del header Cookie"]
ExtraerCookie --> ValidarToken{"¿Token presente?"}
ValidarToken --> |No| Error401["Devolver 401 con ok:false y code auth_required"]
ValidarToken --> |Sí| BuscarRedis["Buscar sesión en Redis"]
BuscarRedis --> SessionValida{"¿Sesión válida?"}
SessionValida --> |No| Error401
SessionValida --> |Sí| Continuar["Continuar con subjectKey, email y estudianteDocumentId"]
```

**Fuentes del diagrama**
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)
- [mi-biblioteca.ts:12-15](file://src/pages/api/mi-biblioteca.ts#L12-L15)

**Fuentes de sección**
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Consolidación por `subject_key`

La identidad del estudiante puede provenir directamente de la sesión o resolverse consultando el registro de estudiantes por `documentId`, `subject_key` o `email`. Cuando existe un `subject_key`, las concesiones, colecciones, proyectos y hitos se agrupan bajo esa identidad.

```mermaid
flowchart TD
Entrada["subjectKey, estudianteDocumentId o email"] --> ResolverEstudiante["Consultar registro de estudiante"]
ResolverEstudiante --> TieneSubjectKey{"¿subject_key disponible?"}
TieneSubjectKey --> |Sí| UsarSubjectKey["Usar subject_key como identidad consolidada"]
TieneSubjectKey --> |No| UsarEmail["Usar email como identificador temporal"]
UsarSubjectKey --> Agrupar["Agrupar concesiones, colecciones y proyectos"]
UsarEmail --> Advertencia["Tratar como identidad incompleta"]
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:8-43](file://src/lib/mi-biblioteca-loader.ts#L8-L43)
- [colecciones.ts:20-39](file://src/pages/api/mi-biblioteca/colecciones.ts#L20-L39)
- [proyectos.ts:88-95](file://src/pages/api/mi-aprendizaje/proyectos.ts#L88-L95)

**Fuentes de sección**
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [colecciones.ts:20-39](file://src/pages/api/mi-biblioteca/colecciones.ts#L20-L39)

### Agrupación por `KnowledgeResource`

`loadPersonalLibraryByIdentity` agrupa todas las concesiones por `recurso.documentId`. Cada entrada representa un recurso de conocimiento, no una concesión individual. Esto permite mostrar título, portada, categoría, matrícula, edición, QR, asistencia, versiones accesibles y orígenes consolidados.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:64-185](file://src/lib/mi-biblioteca-loader.ts#L64-L185)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Panel as "Panel Mi aprendizaje"
participant Astro as "Controlador Astro"
participant Auth as "portal-auth.ts"
participant Strapi as "Strapi"
participant Xapi as "Trazas xAPI"
participant HA as "Home Assistant"
Panel->>Astro : Petición GET /api/mi-biblioteca
Astro->>Auth : getPortalSession(cookie)
Auth-->>Astro : Sesión o null
Astro->>Strapi : Consultar estudiante y concesiones
Strapi-->>Astro : Datos crudos
Astro->>Astro : loadPersonalLibraryByIdentity()
Astro-->>Panel : Biblioteca agrupada por KnowledgeResource
Panel->>Astro : POST /api/mi-aprendizaje/proyectos
Astro->>Strapi : Crear proyecto y hitos
Astro->>Xapi : emitLearningEvent()
Panel->>Astro : GET /api/mi-aprendizaje/eventos
Astro->>Strapi : Consultar eventos-aprendizaje
Strapi-->>Astro : Registros xAPI
Astro-->>Panel : Declaraciones xAPI previsualizadas
Panel->>Astro : GET /api/mi-aprendizaje/telemetria
Astro->>HA : GET /api/states
HA-->>Astro : Estados agregados
Astro-->>Panel : Resumen de telemetría
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [proyectos.ts:72-187](file://src/pages/api/mi-aprendizaje/proyectos.ts#L72-L187)
- [eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)

## Análisis detallado por endpoint

### `GET /api/mi-biblioteca`

#### Propósito

Devuelve la biblioteca personal del estudiante consolidada por `KnowledgeResource`. Incluye acceso vigente, actualización disponible, versión publicada más reciente, versiones accesibles, matrícula, certificado, edición, QR, asistencia confirmada y agenda personal.

#### Autenticación

Requiere cookie `formacion_session`. Si falta o expira, devuelve `401` con `code: 'auth_required'`.

#### Parámetros

No recibe parámetros de consulta. La identidad proviene de la sesión.

#### Respuesta exitosa

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `subjectKey` | string \| null | Identidad consolidada. |
| `items` | array | Recursos agrupados por `KnowledgeResource`. |
| `grantsCount` | number | Número total de concesiones consultadas. |
| `agenda` | array | Entradas de agenda derivadas de la biblioteca. |

Cada elemento de `items` incluye:

| Campo | Tipo | Descripción |
|---|---|---|
| `recursoDocumentId` | string | Identificador del recurso. |
| `recursoSlug` | string | Slug canónico del recurso. |
| `titulo` | string | Título del recurso. |
| `presentacion` | string | Presentación clasificada por tipo de recurso. |
| `accesoVigente` | boolean | Acceso vigente según estado y fechas de la concesión. |
| `actualizacionDisponible` | boolean | Hay versión publicada superior a la versión accesible. |
| `ultimaVersionPublicada` | string \| null | Versión semver publicada más reciente. |
| `versionesAccesibles` | array | Versiones permitidas por la concesión. |
| `origenes` | array | Trazabilidad de cada origen de concesión. |
| `matricula` | object \| null | Matrícula, progreso y certificado. |
| `edicion` | object \| null | Edición o cohorte asociada. |
| `qrToken` | string \| null | Token QR asociado. |
| `asistenciaConfirmadaAt` | string \| null | Fecha de asistencia confirmada. |

#### Respuestas de error

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión válida | `Autenticación requerida` |
| `500` | Excepción interna | `Error cargando biblioteca personal` |

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "subjectKey": "estudiante-identidad-consolidada",
  "items": [
    {
      "recursoDocumentId": "doc-recurso",
      "recursoSlug": "programa-ejemplo",
      "titulo": "Programa ejemplo",
      "presentacion": "programa",
      "accesoVigente": true,
      "actualizacionDisponible": false,
      "ultimaVersionPublicada": "1.2.0",
      "versionesAccesibles": [
        {
          "semver": "1.2.0",
          "estado": "publicada",
          "activos": []
        }
      ],
      "origenes": [
        {
          "grantCodigo": "GRANT-0001",
          "estado": "activo",
          "activoVigente": true,
          "versionScope": "all_versions",
          "licenciaSnapshot": null,
          "otorgadoAt": "2025-01-10T12:00:00Z"
        }
      ],
      "matricula": {
        "codigo": "MAT-0001",
        "estado": "activo",
        "progresoPct": 60,
        "certificadoCodigo": null
      },
      "qrToken": "token-qr",
      "asistenciaConfirmadaAt": "2025-01-15T09:00:00Z"
    }
  ],
  "grantsCount": 1,
  "agenda": []
}
```

#### Limitaciones

- Si no se resuelve un estudiante, devuelve `subjectKey: null` y `items: []`.
- Los activos descargables exponen `asset_key` y una URL firmada; no hay rutas directas a archivos privados.
- La disponibilidad de versión depende de `evaluateVersionAccess` combinado con `version_scope`, `version_inicial`, `version_scope_base` y el estado de la versión.

**Fuentes de sección**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [mi-biblioteca-loader.ts:8-262](file://src/lib/mi-biblioteca-loader.ts#L8-L262)

### `GET /api/mi-biblioteca/colecciones`

#### Propósito

Lista las colecciones del usuario, la colección reservada `favoritos`, los slugs de recursos guardados y los slugs marcados como favoritos.

#### Autenticación

Requiere cookie `formacion_session`.

#### Respuesta exitosa

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `subjectKey` | string \| null | Identidad consolidada. |
| `favoritesSlug` | string | Slug reservado de la colección Favoritos. |
| `colecciones` | array | Colecciones del usuario. |
| `favoriteSlugs` | array | Slugs de recursos marcados como favoritos. |
| `savedResourceSlugs` | array | Slugs únicos de todos los recursos guardados. |

Si no hay `subject_key`, la respuesta es exitosa pero vacía.

#### Respuestas de error

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión válida | `Autenticación requerida` |
| `500` | Excepción interna | `Error consultando colecciones` |

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "subjectKey": "estudiante-identidad-consolidada",
  "favoritesSlug": "favoritos",
  "colecciones": [
    {
      "documentId": "col-fav",
      "nombre": "Favoritos",
      "slug": "favoritos",
      "descripcion": "Recursos guardados como favoritos para consultar luego.",
      "esFavoritos": true,
      "orden": 0,
      "recursos": [
        {
          "documentId": "doc-rec",
          "slug": "programa-ejemplo",
          "titulo": "Programa ejemplo",
          "tipoRecurso": "programa",
          "modalidadEntrega": "virtual"
        }
      ]
    }
  ],
  "favoriteSlugs": ["programa-ejemplo"],
  "savedResourceSlugs": ["programa-ejemplo"]
}
```

**Fuentes de sección**
- [colecciones.ts:86-121](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L121)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

### `POST /api/mi-biblioteca/colecciones`

#### Propósito

Gestiona colecciones mediante el campo `action`.

#### Acciones soportadas

| Acción | Campos requeridos | Comportamiento |
|---|---|---|
| `toggle_favorite` | `recursoSlug` | Agrega o quita un recurso publicado de la colección Favoritos. |
| `create_collection` | `nombre`, opcionalmente `descripcion` | Crea una colección propia validada por nombre y slug único. |
| `add_resource` | `collectionDocumentId`, `recursoSlug` | Agrega un recurso a una colección propia. |
| `remove_resource` | `collectionDocumentId`, `recursoSlug` | Quita un recurso de una colección propia. |
| `delete_collection` | `collectionDocumentId` | Elimina una colección propia, excepto Favoritos. |

#### Validaciones importantes

- El nombre de colección debe tener entre 2 y 60 caracteres.
- El slug `favoritos` está reservado.
- La propiedad se valida por `subject_key`.
- Solo se permiten recursos publicados.
- No se puede eliminar la colección Favoritos.

#### Respuestas de error comunes

| Código | Condición | Mensaje típico |
|---|---|---|
| `400` | JSON inválido o acción faltante | `JSON inválido` o `action requerida` |
| `400` | Nombre de colección inválido | `invalid_collection_name` |
| `409` | Colección duplicada | `duplicate_collection` |
| `403` | Colección ajena | `forbidden` |
| `404` | Recurso o colección no encontrado | `not_found` |
| `400` | Intento de eliminar Favoritos | `cannot_delete_favorites` |

#### Ejemplo de solicitud `toggle_favorite`

```json
{
  "action": "toggle_favorite",
  "recursoSlug": "programa-ejemplo"
}
```

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "action": "toggle_favorite",
  "favorited": true,
  "recursoSlug": "programa-ejemplo",
  "colecciones": []
}
```

**Fuentes de sección**
- [colecciones.ts:123-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L123-L268)
- [kh-collections-core.mjs:19-55](file://src/lib/kh-collections-core.mjs#L19-L55)

### `GET /api/mi-aprendizaje/licencias`

#### Propósito

Consulta licencias institucionales donde el estudiante tiene un asiento activo o es coordinador autorizado.

#### Respuesta exitosa

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `asignadas` | array | Licencias con asiento activo para el estudiante. |
| `coordinadas` | array | Licencias donde el estudiante actúa como coordinador. |

Cada licencia asignada incluye:

| Campo | Tipo | Descripción |
|---|---|---|
| `codigo` | string | Código institucional. |
| `organizacion_nombre` | string | Organización titular. |
| `estado` | string | Estado de la licencia. |
| `vigencia_hasta` | string \| null | Fecha de expiración. |
| `recursos` | array | Recursos vinculados. |
| `via` | string | Origen del asiento. |
| `assignedAt` | string \| null | Fecha de asignación. |

Cada licencia coordinada incluye resumen de progreso, matriculas activas, certificados emitidos, recursos y asientos activos.

#### Respuestas de error

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión válida | `No autorizado` |
| `500` | Excepción interna | `Error consultando licencias institucionales.` |

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "asignadas": [
    {
      "codigo": "INST-ABCD-1234-EFGH",
      "organizacion_nombre": "Institución Ejemplo",
      "estado": "activa",
      "vigencia_hasta": "2026-12-31T23:59:59Z",
      "recursos": [
        {
          "slug": "programa-ejemplo",
          "titulo": "Programa ejemplo"
        }
      ],
      "via": "codigo",
      "assignedAt": "2025-01-10T12:00:00Z"
    }
  ],
  "coordinadas": []
}
```

**Fuentes de sección**
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [kh-licencias-core.mjs:202-242](file://src/lib/kh-licencias-core.mjs#L202-L242)

### `POST /api/mi-aprendizaje/licencias`

#### Propósito

Procesa acciones relacionadas con licencias institucionales.

#### Acciones soportadas

| Acción | Campos requeridos | Comportamiento |
|---|---|---|
| `redeem` | `codigo` | Canjea un código institucional si hay cupo disponible. |
| `cohort_evidence` | `licenciaCodigo` | Resume evidencias por cohorte para coordinadores autorizados. |
| `assign_seat` | `licenciaCodigo`, `email`, `nombre` | Asigna un asiento directo a un correo. |
| `revoke_seat` | `licenciaCodigo`, `email` | Revoca un asiento activo. |

#### Flujo de canje

```mermaid
flowchart TD
Inicio["POST action=redeem"] --> ValidarJson["Validar cuerpo JSON"]
ValidarJson --> Normalizar["Normalizar código institucional"]
Normalizar --> BuscarLicencia["Buscar licencia por hash de código"]
BuscarLicencia --> Encontrada{"¿Licencia encontrada?"}
Encontrada --> |No| Error404["404 invalid_institutional_code"]
Encontrada --> |Sí| EvaluarCupo["Evaluar cupo y vigencia"]
EvaluarCupo --> Idempotente{"¿Ya asignado?"}
Idempotente --> |Sí| RespuestaIdempotente["200 ok:true idempotent:true"]
Idempotente --> |No| CrearConcesion["Crear concesión por recurso"]
CrearConcesion --> ActualizarAsiento["Actualizar asientos_json y cupos_usados"]
ActualizarAsiento --> EmitirEvento["emitLearningEvent accessed"]
EmitirEvento --> RespuestaCanje["200 ok:true con recursos y cupos"]
```

**Fuentes del diagrama**
- [licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

#### Respuestas de error comunes

| Código | Condición | Mensaje típico |
|---|---|---|
| `400` | JSON inválido | `JSON inválido` |
| `400` | Código demasiado corto | `Ingresa un código institucional válido.` |
| `404` | Código no encontrado | `invalid_institutional_code` |
| `409` | Cupo excedido o convenio inactivo | `institutional_quota_exceeded` u otros códigos internos |
| `403` | Coordinador no autorizado | `coordinator_forbidden` |
| `409` | Convenio sin recursos vinculados | `Este convenio no tiene recursos vinculados.` |

#### Ejemplo de solicitud `redeem`

```json
{
  "action": "redeem",
  "codigo": "INST-ABCD-1234-EFGH"
}
```

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "idempotent": false,
  "organizacion": "Institución Ejemplo",
  "recursos": [
    {
      "slug": "programa-ejemplo",
      "titulo": "Programa ejemplo"
    }
  ],
  "cuposUsados": 1,
  "cupoMaximo": 100
}
```

**Fuentes de sección**
- [licencias.ts:93-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L93-L328)
- [kh-licencias-core.mjs:20-200](file://src/lib/kh-licencias-core.mjs#L20-L200)

### `GET /api/mi-aprendizaje/proyectos`

#### Propósito

Devuelve el espacio de trabajo del estudiante con sus proyectos, recomendaciones, ltemDashboard y presets de seguimiento.

#### Respuesta exitosa

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `subjectKey` | string \| null | Identidad consolidada. |
| `proyectos` | array | Proyectos personales. |
| `ltemDashboard` | any | Información de dashboard. |
| `recomendaciones` | array | Recomendaciones de siguiente paso. |
| `seguimientoPresets` | object | Presets de calendario de seguimiento. |

#### Respuestas de error

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión válida | `Autenticación requerida` |
| `500` | Excepción interna | `Error consultando proyectos personales` |

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "subjectKey": "estudiante-identidad-consolidada",
  "proyectos": [],
  "ltemDashboard": {},
  "recomendaciones": [],
  "seguimientoPresets": {
    "estandar_30_60_90": [30, 60, 90],
    "ciclo_biologico_15_45_90": [15, 45, 90],
    "obra_mobiliario_30_60_120": [30, 60, 120]
  }
}
```

**Fuentes de sección**
- [proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)
- [kh-projects-core.mjs:29-35](file://src/lib/kh-projects-core.mjs#L29-L35)

### `POST /api/mi-aprendizaje/proyectos`

#### Propósito

Gestiona proyectos personales, hitos, seguimiento y progreso.

#### Acciones soportadas

| Acción | Campos relevantes | Comportamiento |
|---|---|---|
| `create_project` | `titulo`, `dominio`, `fechaInicio`, `hitos`, `recursoSlug`, `matriculaDocumentId` | Crea proyecto, hitos iniciales y emite evento xAPI. |
| `update_project` | `proyectoDocumentId`, campos opcionales | Actualiza proyecto y emite evento al completar. |
| `add_milestone` | `proyectoDocumentId`, `titulo`, `orden` | Añade un hito. |
| `update_milestone` | `proyectoDocumentId`, `hitoDocumentId`, campos opcionales | Actualiza hito y emite evento al completar. |
| `record_followup` | `proyectoDocumentId`, `dia`, `clasificacionTransferencia`, `evidenciaTexto` | Registra verificación de transferencia. |
| `delete_project` | `proyectoDocumentId` | Elimina proyecto si no tiene entregas aprobadas. |

#### Validaciones principales

- Título del proyecto: entre 3 y 140 caracteres.
- Descripción recortada a 2000 caracteres.
- Dominio restringido a valores permitidos.
- Fecha de inicio válida o fecha actual.
- Hitos con título entre 3 y 140 caracteres.
- Día de seguimiento entre 1 y 365.
- Evidencia mínima de 10 caracteres.
- Eliminación bloqueada si hay entregas aprobadas.

#### Ejemplo de creación de proyecto

```json
{
  "action": "create_project",
  "titulo": "Mi proyecto de café",
  "dominio": "cafe",
  "fechaInicio": "2025-01-15T00:00:00Z",
  "hitos": [
    "Plan inicial",
    "Implementación en campo"
  ]
}
```

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "proyecto": {
    "documentId": "pry-doc",
    "codigo": "PRY-2025-ABCDEF",
    "titulo": "Mi proyecto de café",
    "dominio": "cafe",
    "estado": "activo",
    "hitos": [
      {
        "codigo": "HIT-2025-1234",
        "titulo": "Plan inicial",
        "orden": 1,
        "estado": "pendiente"
      }
    ]
  }
}
```

#### Respuestas de error comunes

| Código | Condición | Mensaje típico |
|---|---|---|
| `400` | JSON inválido | `JSON inválido` |
| `400` | Título inválido | `El título del proyecto debe tener entre 3 y 140 caracteres.` |
| `404` | Identidad no verificada | `No se encontró identidad verificada del estudiante.` |
| `404` | Recurso no publicado | `El recurso vinculado no existe o no está publicado.` |
| `403` | Matrícula ajena | `La matrícula indicada no pertenece al usuario autenticado.` |
| `409` | Proyecto con entregas aprobadas | `No se puede eliminar un proyecto con evidencias ya aprobadas; puedes archivarlo en su lugar.` |

**Fuentes de sección**
- [proyectos.ts:72-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L72-L383)
- [kh-projects-core.mjs:77-320](file://src/lib/kh-projects-core.mjs#L77-L320)

### `GET /api/mi-aprendizaje/eventos`

#### Propósito

Devuelve declaraciones xAPI previsualizadas para el estudiante autenticado.

#### Filtro

| Parámetro | Tipo | Descripción |
|---|---|---|
| `verb` | string | Filtra por verbo xAPI permitido. |

#### Respuesta exitosa

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `subjectKey` | string \| null | Identidad consolidada. |
| `total` | number | Cantidad de declaraciones devueltas. |
| `statements` | array | Declaraciones xAPI previsualizadas. |

#### Ejemplo de respuesta exitosa

```json
{
  "ok": true,
  "subjectKey": "estudiante-identidad-consolidada",
  "total": 1,
  "statements": [
    {
      "id": "event-id",
      "timestamp": "2025-01-15T10:00:00Z",
      "actor": {
        "objectType": "Agent",
        "account": {
          "homePage": "https://formacion.iwage.co",
          "name": "estudiante-identidad-consolidada"
        }
      },
      "verb": {
        "id": "https://formacion.iwage.co/xapi/verbs/accessed",
        "display": {
          "es-CO": "accedió a"
        }
      },
      "object": {
        "objectType": "Activity",
        "id": "https://formacion.iwage.co/xapi/activities/recurso-conocimiento/programa-ejemplo",
        "definition": {
          "type": "https://formacion.iwage.co/xapi/activity-types/recurso-conocimiento",
          "name": {
            "es-CO": "programa-ejemplo"
          }
        }
      },
      "context": {
        "platform": "Iwage Conocimiento",
        "channel": "portal_web"
      }
    }
  ]
}
```

#### Respuestas de error

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión válida | `Autenticación requerida` |
| `500` | Excepción interna | `Error consultando trazas xAPI` |

**Fuentes de sección**
- [eventos.ts:7-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L52)
- [kh-xapi-core.mjs:132-174](file://src/lib/kh-xapi-core.mjs#L132-L174)

### `GET /api/mi-aprendizaje/telemetria`

#### Propósito

Expone telemetría pedagógica de Home Assistant en modo solo lectura.

#### Respuesta exitosa

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito. |
| `readOnly` | boolean | Siempre verdadero para este endpoint. |
| `available` | boolean | Si hay métricas blancas disponibles. |
| `reason` | string \| null | Motivo de disponibilidad. |
| `cached` | boolean | Si la respuesta vino de caché. |
| `summaries` | array | Métricas agregadas. |

#### Respuestas de error

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión válida | `Inicia sesión para consultar telemetría pedagógica.` |

#### Ejemplo de respuesta cuando Home Assistant no está configurado

```json
{
  "ok": true,
  "readOnly": true,
  "available": false,
  "reason": "not_configured",
  "cached": false,
  "summaries": []
}
```

**Fuentes de sección**
- [telemetria.ts:15-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L32)
- [kh-ha.ts:26-87](file://src/lib/kh-ha.ts#L26-L87)

## Análisis de dependencias

```mermaid
graph LR
MiBiblioteca["mi-biblioteca.ts"] --> PortalAuth["portal-auth.ts"]
MiBiblioteca --> Loader["mi-biblioteca-loader.ts"]
Colecciones["colecciones.ts"] --> PortalAuth
Colecciones --> CollectionsCore["kh-collections-core.mjs"]
Licencias["licencias.ts"] --> PortalAuth
Licencias --> LicenciasCore["kh-licencias-core.mjs"]
Licencias --> Xapi["kh-xapi-core.mjs"]
Proyectos["proyectos.ts"] --> PortalAuth
Proyectos --> ProjectsCore["kh-projects-core.mjs"]
Proyectos --> Xapi
Eventos["eventos.ts"] --> PortalAuth
Eventos --> Xapi
Telemetria["telemetria.ts"] --> PortalAuth
Telemetria --> Ha["kh-ha.ts"]
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)

**Fuentes de sección**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación explícita. Por ejemplo, colecciones usa `pageSize: 50`, licencias hasta `pageSize: 250`, y biblioteca personal hasta `pageSize: 100`.
- La biblioteca personal carga activos por versión con `pageSize: 25`.
- La telemetría de Home Assistant se cachea durante 120 segundos en Redis.
- Las sesiones de estudiante tienen TTL de siete días; las de operador, un día.
- Las peticiones a Home Assistant tienen un timeout de 3500 milisegundos.
- Las respuestas usan `Cache-Control: private, no-store` o `no-store` para evitar caché público.
- La consolidación por `KnowledgeResource` reduce múltiples concesiones a una sola tarjeta de recurso.

[No se requieren fuentes porque esta sección ofrece orientación general basada en comportamientos observados en los archivos analizados]

## Guía de solución de problemas

### Errores de sesión

| Síntoma | Revisar | Solución |
|---|---|---|
| `401` con `auth_required` | Cookie `formacion_session` | Iniciar sesión nuevamente. |
| `401` con `No autorizado` | Endpoint de licencias | Verificar sesión activa. |
| `identity_unavailable` | Resolución de identidad | Confirmar `subject_key` o resolver estudiante por email. |
| `redis_unavailable` | Servicio Redis | Verificar conexión a Redis antes de crear o leer sesiones. |

### Errores de licencias institucionales

| Código | Causa probable | Acción |
|---|---|---|
| `invalid_institutional_code` | Hash no encontrado | Verificar código institucional y su hash. |
| `institutional_license_inactive` | Convenio pausado, expirado o revocado | Revisar estado del convenio. |
| `institutional_not_started` | `vigencia_desde` futura | Esperar inicio de vigencia. |
| `institutional_expired` | `vigencia_hasta` pasada | Renovar convenio. |
| `institutional_quota_exceeded` | Cupo máximo alcanzado | Ampliar cupo o revocar asiento inactivo. |
| `coordinator_forbidden` | Usuario no es coordinador | Usar cuenta autorizada. |

### Errores de colecciones

| Código | Causa probable | Acción |
|---|---|---|
| `invalid_collection_name` | Nombre fuera de rango o reservado | Usar nombre entre 2 y 60 caracteres. |
| `duplicate_collection` | Slug equivalente existente | Cambiar nombre. |
| `forbidden` | Colección ajena | Usar colección propia. |
| `not_found` | Colección o recurso inexistente | Verificar identificadores. |
| `cannot_delete_favorites` | Intento de eliminar Favoritos | Eliminar recursos individuales. |

### Errores de proyectos

| Código | Causa probable | Acción |
|---|---|---|
| `JSON inválido` | Cuerpo malformed | Enviar JSON válido. |
| `No se encontró identidad verificada del estudiante.` | Falta `subject_key` o `estudianteDocumentId` | Completar identidad. |
| `La matrícula indicada no pertenece al usuario autenticado.` | Matrícula ajena | Usar matrícula propia. |
| `No se puede eliminar un proyecto con evidencias ya aprobadas` | Entregas aprobadas | Archivar en su lugar. |

### Problemas de telemetría

| Razón | Significado | Acción |
|---|---|---|
| `not_configured` | Variables `HOME_ASSISTANT_URL` o `HOME_ASSISTANT_TOKEN` faltan | Configurar variables de entorno. |
| `ha_http_...` | Error HTTP de Home Assistant | Verificar URL, token y estado del servicio. |
| `no_whitelisted_metrics` | No hay entidades en la lista blanca | Configurar `HOME_ASSISTANT_ENTITY_ALLOWLIST`. |
| `ha_unreachable_fallback` | Excepción o timeout | Reintentar o revisar red. |

**Fuentes de sección**
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [licencias.ts:108-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L328)
- [colecciones.ts:123-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L123-L268)
- [proyectos.ts:72-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L72-L383)
- [kh-ha.ts:26-87](file://src/lib/kh-ha.ts#L26-L87)

## Conclusión

Los endpoints documentados forman el núcleo del panel Mi aprendizaje:

- `GET /api/mi-biblioteca` consolida concesiones por `KnowledgeResource` y expone acceso vigente, versiones accesibles, matrícula, certificado, edición, QR, asistencia y agenda.
- `GET/POST /api/mi-biblioteca/colecciones` gestiona colecciones propias y la colección reservada `favoritos`, con validación estricta de propiedad por `subject_key`.
- `GET/POST /api/mi-aprendizaje/licencias` expone licencias institucionales asignadas y coordinadas, canjea códigos, verifica cupos y emite trazas xAPI.
- `GET/POST /api/mi-aprendizaje/proyectos` administra proyectos, hitos, seguimiento y progreso, con validaciones de dominio, estados y eliminación segura.
- `GET /api/mi-aprendizaje/eventos` devuelve trazas xAPI previsualizadas filtrables por verbo.
- `GET /api/mi-aprendizaje/telemetria` expone telemetría de Home Assistant en modo solo lectura con caché y fallback seguro.

La integración del panel debe respetar la cookie `formacion_session`, tratar respuestas con `ok: false` como errores de cliente, reintentar operaciones idempotentes como canjes y evitar asumir URLs públicas a contenido privado.

[No se requieren fuentes porque esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Matriz rápida de errores de sesión

| Endpoint | Código | Mensaje esperado |
|---|---|---|
| `GET /api/mi-biblioteca` | `401` | `Autenticación requerida` |
| `GET /api/mi-biblioteca/colecciones` | `401` | `Autenticación requerida` |
| `POST /api/mi-biblioteca/colecciones` | `401` | `Autenticación requerida` |
| `GET /api/mi-aprendizaje/licencias` | `401` | `No autorizado` |
| `POST /api/mi-aprendizaje/licencias` | `401` | `No autorizado` |
| `GET /api/mi-aprendizaje/proyectos` | `401` | `Autenticación requerida` |
| `POST /api/mi-aprendizaje/proyectos` | `401` | `Autenticación requerida` |
| `GET /api/mi-aprendizaje/eventos` | `401` | `Autenticación requerida` |
| `GET /api/mi-aprendizaje/telemetria` | `401` | `Inicia sesión para consultar telemetría pedagógica.` |

### Guía de integración del panel Mi aprendizaje

1. Iniciar sesión y obtener la cookie `formacion_session`.
2. Llamar `GET /api/mi-biblioteca` para cargar la biblioteca consolidada.
3. Llamar `GET /api/mi-biblioteca/colecciones` para renderizar colecciones y favoritos.
4. Usar `POST /api/mi-biblioteca/colecciones` con acciones validadas.
5. Llamar `GET /api/mi-aprendizaje/licencias` para mostrar licencias asignadas.
6. Usar `POST /api/mi-aprendizaje/licencias` con `action=redeem` para canjes idempotentes.
7. Llamar `GET /api/mi-aprendizaje/proyectos` para cargar el espacio de trabajo.
8. Usar `POST /api/mi-aprendizaje/proyectos` para crear, actualizar, registrar seguimiento y eliminar proyectos.
9. Llamar `GET /api/mi-aprendizaje/eventos` con filtro `verb` opcional.
10. Llamar `GET /api/mi-aprendizaje/telemetria` para métricas de Home Assistant.
11. Manejar `ok: false` con el campo `error` y, cuando exista, el campo `code`.
12. No almacenar tokens ni datos sensibles en logs ni en el frontend.
13. Respetar `Cache-Control: private, no-store` y no cachear respuestas de usuario.

[No se requieren fuentes porque esta sección proporciona instrucciones generales de integración basadas en los endpoints analizados]