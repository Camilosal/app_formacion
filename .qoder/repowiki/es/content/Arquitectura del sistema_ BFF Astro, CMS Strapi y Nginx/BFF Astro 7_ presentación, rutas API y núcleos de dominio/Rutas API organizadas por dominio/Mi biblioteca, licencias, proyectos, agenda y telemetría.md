# Mi biblioteca, licencias, proyectos, agenda y telemetría

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/mi-biblioteca.ts](file://src/pages/api/mi-biblioteca.ts)
- [src/lib/mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [src/pages/api/mi-biblioteca/colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts)
- [src/lib/kh-collections-core.mjs](file://src/lib/kh-collections-core.mjs)
- [src/pages/api/mi-aprendizaje/eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts)
- [src/lib/kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
- [src/pages/api/mi-aprendizaje/licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [src/lib/kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [src/pages/api/mi-aprendizaje/proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts)
- [src/lib/kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [src/pages/api/mi-aprendizaje/telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts)
- [src/lib/kh-ha.ts](file://src/lib/kh-ha.ts)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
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

## Introducción

Este documento describe las rutas API del espacio personal del estudiante que consolidan su biblioteca, colecciones, licencias institucionales, proyectos personales, hitos, agenda, eventos xAPI y telemetría pedagógica. Las rutas se implementan como endpoints Astro dentro de `src/pages/api` y consumen Strapi mediante helpers centralizados en `src/lib/strapi.ts`. La autenticación del estudiante se resuelve desde la sesión del portal; la identidad final puede resolverse con `subjectKey`, `estudianteDocumentId` o `email`.

El sistema tiene dos planos separados: el BFF Astro 7 en SSR y Strapi 5 sobre PostgreSQL. Los archivos privados no tienen URL pública directa; solo se exponen por los endpoints del BFF con control de acceso.

## Estructura del proyecto

Las rutas analizadas siguen esta organización:

| Ruta | Método principal | Propósito |
|---|---:|---|
| `/api/mi-biblioteca` | GET | Devuelve la biblioteca consolidada del estudiante. |
| `/api/mi-biblioteca/colecciones` | GET, POST | Lista y gestiona colecciones y favoritos. |
| `/api/mi-aprendizaje/eventos` | GET | Lista trazas xAPI filtrables por verbo. |
| `/api/mi-aprendizaje/licencias` | GET, POST | Consulta licencias, canjea códigos y administra asientos. |
| `/api/mi-aprendizaje/proyectos` | GET, POST | Gestiona proyectos personales, hitos y seguimiento. |
| `/api/mi-aprendizaje/telemetria` | GET | Lee resumen de telemetría Home Assistant sin escribir datos. |
| `/api/mi-aprendizaje/evidencias/consentimiento` | POST | Actualiza privacidad y consentimiento de una entrega. |

```mermaid
graph TB
Cliente["Cliente o portal"] --> Biblioteca["GET /api/mi-biblioteca"]
Cliente --> Colecciones["GET /api/mi-biblioteca/colecciones<br/>POST /api/mi-biblioteca/colecciones"]
Cliente --> Eventos["GET /api/mi-aprendizaje/eventos"]
Cliente --> Licencias["GET /api/mi-aprendizaje/licencias<br/>POST /api/mi-aprendizaje/licencias"]
Cliente --> Proyectos["GET /api/mi-aprendizaje/proyectos<br/>POST /api/mi-aprendizaje/proyectos"]
Cliente --> Telemetria["GET /api/mi-aprendizaje/telemetria"]
Cliente --> Consentimiento["POST /api/mi-aprendizaje/evidencias/consentimiento"]
Biblioteca --> Loader["mi-biblioteca-loader.ts"]
Colecciones --> CoreColecciones["kh-collections-core.mjs"]
Eventos --> XapiCore["kh-xapi-core.mjs"]
Licencias --> CoreLicencias["kh-licencias-core.mjs"]
Proyectos --> LoaderProyectos["kh-projects-loader.ts"]
Telemetria --> HaTelemetry["kh-ha.ts"]
Loader --> Strapi["strapi.ts"]
CoreColecciones --> Strapi
XapiCore --> Strapi
CoreLicencias --> Strapi
LoaderProyectos --> Strapi
HaTelemetry --> Redis["Redis"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [src/lib/mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [src/pages/api/mi-biblioteca/colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [src/lib/kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)
- [src/pages/api/mi-aprendizaje/eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [src/lib/kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [src/pages/api/mi-aprendizaje/licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [src/pages/api/mi-aprendizaje/proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [src/pages/api/mi-aprendizaje/telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [src/lib/kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

**Fuentes de sección**
- [src/pages/api/mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

## Componentes principales

### Autenticación y sesión del estudiante

Todas las rutas requieren una sesión válida del portal. El token se extrae del encabezado `Cookie` y se valida con `getPortalSessionToken` y `getPortalSession`. Si no hay sesión, la mayoría de las rutas devuelven un error `auth_required` con estado `401`.

La identidad del estudiante puede resolverse con tres fuentes ordenadas:

1. `estudianteDocumentId`.
2. `subjectKey`.
3. `email`.

Cuando falta `subjectKey`, varias rutas consultan `estudiantes` en Strapi para completar la identidad antes de operar.

**Fuentes de sección**
- [src/pages/api/mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [src/pages/api/mi-biblioteca/colecciones.ts:20-39](file://src/pages/api/mi-biblioteca/colecciones.ts#L20-L39)
- [src/lib/kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)

### Consistencia de respuestas JSON

Cada endpoint define una función local `json` que devuelve un objeto con `ok`, campos específicos del dominio y, cuando aplica, `error` y `code`. Los encabezados incluyen `Content-Type: application/json` y `Cache-Control: private, no-store` o `no-store`, porque los datos dependen de la sesión del estudiante.

**Fuentes de sección**
- [src/pages/api/mi-biblioteca.ts:6-10](file://src/pages/api/mi-biblioteca.ts#L6-L10)
- [src/pages/api/mi-biblioteca/colecciones.ts:13-18](file://src/pages/api/mi-biblioteca/colecciones.ts#L13-L18)
- [src/pages/api/mi-aprendizaje/licencias.ts:14-19](file://src/pages/api/mi-aprendizaje/licencias.ts#L14-L19)
- [src/pages/api/mi-aprendizaje/proyectos.ts:18-26](file://src/pages/api/mi-aprendizaje/proyectos.ts#L18-L26)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Portal as "Portal del estudiante"
participant Astro as "Ruta API Astro"
participant Auth as "portal-auth"
participant Domain as "Core de dominio"
participant Strapi as "Strapi"
participant Xapi as "Eventos xAPI"
Portal->>Astro : Petición con cookie de sesión
Astro->>Auth : getPortalSession(token)
Auth-->>Astro : Sesión o null
Astro->>Domain : Resolver identidad y cargar datos
Domain->>Strapi : Consultar concesiones, colecciones, proyectos, licencias
Strapi-->>Domain : Datos normalizados
Domain-->>Astro : Payload listo para el cliente
Astro-->>Portal : Respuesta JSON con ok, datos y errores estructurados
```

**Fuentes del diagrama**
- [src/pages/api/mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [src/lib/mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)
- [src/lib/strapi.ts:66-97](file://src/lib/strapi.ts#L66-L97)

## Análisis detallado por ruta

### RUTA: `/api/mi-biblioteca`

#### Comportamiento esperado

| Aspecto | Detalle |
|---|---|
| Método | `GET` |
| Autenticación | Cookie de sesión del portal. |
| Parámetros | Ninguno. La identidad viene de la sesión. |
| Cuerpo | No aplica. |
| Éxito | Estado `200` con `{ ok: true, subjectKey?, items[], grantsCount?, agenda? }`. |
| Error común | `401 auth_required` si no hay sesión. |
| Error interno | `500` con mensaje derivado del error lanzado por el loader. |

#### Flujo de consolidación

La ruta llama a `loadPersonalLibraryByIdentity`. Este loader:

1. Busca al estudiante por `documentId`, `subject_key` o `email`.
2. Si no encuentra estudiante, devuelve `subjectKey: null`, `items: []` y `grantsCount: 0`.
3. Consulta `concesiones-acceso` agrupando por recurso.
4. Marca `accesoVigente` según `isGrantCurrentlyActive`.
5. Construye `origenes` con metadatos de cada concesión.
6. Resuelve ediciones, matrícula, QR y asistencia.
7. Filtra versiones accesibles por semver y `evaluateVersionAccess`.
8. Carga activos descargables por `asset_key`.
9. Calcula `ultimaVersionPublicada` y `actualizacionDisponible`.
10. Devuelve `agenda` construida desde `buildPersonalAgendaEntries`.

```mermaid
flowchart TD
Inicio["GET /api/mi-biblioteca"] --> Sesion{"¿Sesión válida?"}
Sesion --> |No| Error401["Devolver 401 auth_required"]
Sesion --> |Sí| BuscarEstudiante["Buscar estudiante por documentId, subjectKey o email"]
BuscarEstudiante --> TieneEstudiante{"¿Estudiante encontrado?"}
TieneEstudiante --> |No| Vacio["Devolver subjectKey null, items vacíos, grantsCount cero"]
TieneEstudiante --> |Sí| Concesiones["Consultar concesiones-acceso"]
Concesiones Agrupar["Agrupar por recurso y marcar acceso vigente"]
Agrupar --> Versiones["Evaluar versiones accesibles por semver"]
Versiones --> Activos["Consultar activos-conocimiento por asset_key"]
Activos --> Agenda["Construir agenda personal"]
Agenda --> Respuesta["Devolver items, agenda y conteo de concesiones"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [src/lib/mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

#### Ejemplo real de solicitud

```http
GET /api/mi-biblioteca HTTP/1.1
Host: formacion.iwage.co
Cookie: formacion_op_session=...
Accept: application/json
```

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "subjectKey": "s-abc-123",
  "items": [
    {
      "recursoDocumentId": "doc-recurso-1",
      "recursoSlug": "programa-ciudadania-digital",
      "titulo": "Programa Ciudadanía Digital",
      "presentacion": "programa",
      "accesoVigente": true,
      "ultimaVersionPublicada": "2.1.0",
      "actualizacionDisponible": false,
      "versionesAccesibles": [
        {
          "semver": "2.1.0",
          "estado": "publicada",
          "activos": [
            {
              "assetKey": "a1b2c3d4",
              "titulo": "Material de apoyo",
              "formato": "pdf",
              "downloadUrl": "/api/assets/a1b2c3d4/download"
            }
          ]
        }
      ],
      "origenes": [
        {
          "grantCodigo": "GRANT-001",
          "activoVigente": true,
          "origenActivacion": "paquete",
          "otorgadoAt": "2025-01-10T12:00:00Z"
        }
      ]
    }
  ],
  "grantsCount": 1,
  "agenda": []
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `Autenticación requerida` |
| `500` | Fallo interno | `Error cargando biblioteca personal` |

**Fuentes de sección**
- [src/pages/api/mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [src/lib/mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

### RUTA: `/api/mi-biblioteca/colecciones`

#### Métodos y acciones

| Método | Acción | Campos requeridos | Estado de éxito | Estados de error comunes |
|---|---|---|---|---|
| `GET` | Listar colecciones | Ninguno | `200` | `401 auth_required` |
| `POST` | `toggle_favorite` | `action`, `recursoSlug` | `200` | `400`, `404 not_found` |
| `POST` | `create_collection` | `action`, `nombre` | `200` | `400 invalid_collection_name`, `409 duplicate_collection` |
| `POST` | `add_resource` | `action`, `collectionDocumentId`, `recursoSlug` | `200` | `400`, `404 not_found`, `403 forbidden` |
| `POST` | `remove_resource` | `action`, `collectionDocumentId`, `recursoSlug` | `200` | `400`, `404 not_found`, `403 forbidden` |
| `POST` | `delete_collection` | `action`, `collectionDocumentId` | `200` | `400 cannot_delete_favorites`, `404 not_found`, `403 forbidden` |

#### Validaciones clave

- El nombre de colección debe tener entre 2 y 60 caracteres.
- El slug `favoritos` está reservado.
- `validateCollectionOwnership` exige que `subject_key` coincida con la sesión.
- La colección Favoritos no puede eliminarse.
- `toggle_favorite` busca un recurso publicado por `slug`.

#### Flujo de creación y gestión

```mermaid
flowchart TD
Post["POST /api/mi-biblioteca/colecciones"] --> Accion{"¿Action válida?"}
Accion --> |No| Error400["Devolver acción no soportada"]
Accion --> |Sí| Toggle{"¿toggle_favorite?"}
Toggle --> |Sí| Recurso{"¿Recurso publicado?"}
Recurso --> |No| NotFound["404 not_found"]
Recurso --> |Sí| Favoritos["Crear o usar colección favoritos"]
Favoritos --> Actualizar["Actualizar recursos de la colección"]
Actualizar --> RespuestaOk["Devolver colecciones actualizadas"]
Toggle --> |No| Crear{"¿create_collection?"}
Crear --> |Sí| Nombre{"¿Nombre válido?"}
Nombre --> |No| InvalidName["400 invalid_collection_name"]
Nombre --> |Sí| Duplicado{"¿Colección duplicada?"}
Duplicado --> |Sí| Duplicate["409 duplicate_collection"]
Duplicado --> |No| Guardar["Guardar colección"]
Guardar --> RespuestaOk
Crear --> |No| Gestionar{"¿add_resource o remove_resource?"}
Gestionar --> |Sí| Propiedad{"¿Colección existe y es propiedad?"}
Propiedad --> |No| Forbidden["403 forbidden"]
Propiedad --> |Sí| Modificar["Agregar o quitar recurso"]
Modificar --> RespuestaOk
Gestionar --> |No| Eliminar{"¿delete_collection?"}
Eliminar --> |Sí| Protegida{"¿Es Favoritos?"}
Protegida --> |Sí| CannotDelete["400 cannot_delete_favorites"]
Protegida --> |No| Borrar["Eliminar colección"]
Borrar --> RespuestaOk
```

**Fuentes del diagrama**
- [src/pages/api/mi-biblioteca/colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)
- [src/lib/kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

#### Ejemplo real de solicitud para crear colección

```http
POST /api/mi-biblioteca/colecciones HTTP/1.1
Host: formacion.iwage.co
Cookie: formacion_op_session=...
Content-Type: application/json

{
  "action": "create_collection",
  "nombre": "Recursos de diseño UX",
  "descripcion": "Materiales de referencia para el sprint de prototipado."
}
```

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "action": "create_collection",
  "createdDocumentId": "doc-coleccion-1",
  "colecciones": [
    {
      "documentId": "doc-coleccion-1",
      "nombre": "Recursos de diseño UX",
      "slug": "recursos-de-diseno-ux",
      "descripcion": "Materiales de referencia para el sprint de prototipado.",
      "esFavoritos": false,
      "orden": 10,
      "recursos": []
    }
  ]
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `Autenticación requerida` |
| `400` | JSON inválido o campo faltante | `JSON inválido`, `action requerida`, `collectionDocumentId y recursoSlug son requeridos` |
| `400` | Nombre inválido | `invalid_collection_name` |
| `409` | Nombre equivalente ya existe | `duplicate_collection` |
| `404` | Colección o recurso no encontrado | `not_found` |
| `403` | Colección no pertenece al usuario | `forbidden` |
| `400` | Intentar eliminar Favoritos | `cannot_delete_favorites` |

**Fuentes de sección**
- [src/pages/api/mi-biblioteca/colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)
- [src/lib/kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

### RUTA: `/api/mi-aprendizaje/eventos`

#### Comportamiento esperado

| Aspecto | Detalle |
|---|---|
| Método | `GET` |
| Autenticación | Cookie de sesión del portal. |
| Parámetros | `verb` opcional para filtrar por verbo xAPI. |
| Cuerpo | No aplica. |
| Éxito | Estado `200` con `subjectKey`, `total` y `statements`. |
| Error común | `401 auth_required`. |
| Error interno | `500` con mensaje relacionado con trazas xAPI. |

#### Conversión a vista xAPI

La ruta obtiene `eventos-aprendizaje` por `actor_subject_key`, aplica filtro opcional por `verb`, ordena por `occurred_at:desc` y limita a 100 registros. Cada registro se convierte con `toXapiStatementPreview`, que construye verbos, objetos y contexto compatibles con la convención xAPI.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Evento as "GET /api/mi-aprendizaje/eventos"
participant Identidad as "resolveStudentIdentity"
participant Strapi as "Strapi"
participant Xapi as "toXapiStatementPreview"
Cliente->>Evento : GET ?verb=attempted
Evento->>Identidad : Resolver identidad
Identidad-->>Evento : subjectKey
Evento->>Strapi : Obtener eventos-aprendizaje
Strapi-->>Evento : Lista de eventos
Evento->>Xapi : Convertir cada evento
Xapi-->>Evento : Statement preview
Evento-->>Cliente : statements, total, subjectKey
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [src/lib/kh-xapi-core.mjs:132-173](file://src/lib/kh-xapi-core.mjs#L132-L173)

#### Ejemplo real de solicitud

```http
GET /api/mi-aprendizaje/eventos?verb=completed HTTP/1.1
Host: formacion.iwage.co
Cookie: formacion_op_session=...
Accept: application/json
```

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "subjectKey": "s-abc-123",
  "total": 2,
  "statements": [
    {
      "id": "evt-1",
      "timestamp": "2025-06-01T09:15:00Z",
      "actor": {
        "objectType": "Agent",
        "account": {
          "homePage": "https://formacion.iwage.co",
          "name": "s-abc-123"
        }
      },
      "verb": {
        "id": "https://formacion.iwage.co/xapi/verbs/completed",
        "display": {
          "es-CO": "completó"
        }
      },
      "object": {
        "objectType": "Activity",
        "id": "https://formacion.iwage.co/xapi/activities/hito-proyecto/hito-xyz",
        "definition": {
          "type": "https://formacion.iwage.co/xapi/activity-types/hito-proyecto",
          "name": {
            "es-CO": "hito-xyz"
          }
        }
      },
      "context": {
        "platform": "Iwagé Conocimiento",
        "channel": "portal_web"
      }
    }
  ]
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `Autenticación requerida` |
| `500` | Fallo al consultar trazas | `Error consultando trazas xAPI` |

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [src/lib/kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)

### RUTA: `/api/mi-aprendizaje/licencias`

#### Métodos y acciones

| Método | Acción | Campos requeridos | Estado de éxito | Estados de error comunes |
|---|---|---|---|---|
| `GET` | Listar licencias asignadas y coordinadas | Ninguno | `200` | `401` |
| `POST` | `redeem` | `codigo` | `200` | `400`, `404 invalid_institutional_code`, `409` |
| `POST` | `cohort_evidence` | `licenciaCodigo` | `200` | `403`, `404` |
| `POST` | `assign_seat` | `licenciaCodigo`, `email`, `nombre` | `200` | `400`, `403`, `404` |
| `POST` | `revoke_seat` | `licenciaCodigo`, `email` | `200` | `400`, `403`, `404` |

#### Lógica de canje institucional

1. Normaliza y valida el código.
2. Busca licencia por `codigo_redencion_hash`.
3. Evalúa disponibilidad de asiento con `evaluateInstitutionalSeatAvailability`.
4. Si ya existe, responde `idempotent: true`.
5. Construye payload de recursos y activa concesión vía `concesiones-acceso/procesar-evento`.
6. Actualiza `asientos_json` y `cupos_usados`.
7. Emite evento xAPI `accessed` con contexto de licencia institucional.

```mermaid
flowchart TD
Redeem["POST action=redeem"] --> Validar["Validar codigo"]
Validar --> Encontrar{"¿Licencia encontrada?"}
Encontrar --> |No| CodeNotFound["404 invalid_institutional_code"]
Encontrar --> |Sí| Disponibilidad["evaluateInstitutionalSeatAvailability"]
Disponibilidad --> Idempotente{"¿Ya activo?"}
Idempotente --> |Sí| IdempotenteResp["200 idempotent=true"]
Idempotente --> |No| Recursos{"¿Recursos vinculados?"}
Recursos --> |No| SinRecursos["409 sin recursos"]
Recursos --> |Sí| Activar["Procesar concesión grant.activated"]
Activar --> Actualizar["Actualizar asientos y cupos"]
Actualizar --> Emitir["Emitir evento xAPI accessed"]
Emitir --> Respuesta["200 con organizacion, recursos y cuposUsados"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/licencias.ts:93-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L93-L195)
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

#### Ejemplo real de solicitud para canjear código

```http
POST /api/mi-aprendizaje/licencias HTTP/1.1
Host: formacion.iwage.co
Cookie: formacion_op_session=...
Content-Type: application/json

{
  "action": "redeem",
  "codigo": "INST-AB12-CD34-EF56"
}
```

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "idempotent": false,
  "organizacion": "Universidad Ejemplo",
  "recursos": [
    {
      "slug": "programa-ciudadania-digital",
      "titulo": "Programa Ciudadanía Digital"
    }
  ],
  "cuposUsados": 12,
  "cupoMaximo": 50
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `No autorizado` |
| `400` | Código corto o JSON inválido | `Ingresa un código institucional válido.` |
| `404` | Código no encontrado | `invalid_institutional_code` |
| `409` | Convenio inactivo, expirado o sin recursos | `institutional_license_inactive`, `institutional_expired`, `sin recursos` |
| `403` | Coordinador no autorizado | `coordinator_forbidden` |

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/licencias.ts:21-327](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L327)
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

### RUTA: `/api/mi-aprendizaje/proyectos`

#### Métodos y acciones

| Método | Acción | Campos requeridos | Estado de éxito | Estados de error comunes |
|---|---|---|---|---|
| `GET` | Leer workspace | Ninguno | `200` | `401` |
| `POST` | `create_project` | `titulo`, `dominio`, `seguimiento_dias_json`, `hitos` opcionales | `200` | `400`, `404`, `403` |
| `POST` | `update_project` | `proyectoDocumentId`, campos opcionales | `200` | `400`, `404`, `403` |
| `POST` | `add_milestone` | `proyectoDocumentId`, `titulo` u objeto completo | `200` | `400`, `404`, `403` |
| `POST` | `update_milestone` | `proyectoDocumentId`, `hitoDocumentId`, campos opcionales | `200` | `400`, `404`, `403` |
| `POST` | `record_followup` | `proyectoDocumentId`, `dia`, `clasificacionTransferencia` | `200` | `400`, `404`, `403` |
| `POST` | `delete_project` | `proyectoDocumentId` | `200` | `409`, `404`, `403` |

#### Workspace y carga paralela

`GET` usa `loadUserProjectsWorkspace`, que resuelve identidad y ejecuta consultas paralelas a:

- `proyectos-usuario`.
- `matriculas`.
- `loadPersonalLibraryByIdentity`.
- `recursos-conocimiento`.
- `relaciones-recurso`.
- `eventos-aprendizaje`.

Esto reduce latencia comparado con llamadas secuenciales.

#### Validaciones y seguridad

- `validateProjectInput` valida título, dominio, estado, fechas y seguimiento.
- `validateProjectOwnership` verifica `subject_key`.
- `fetchOwnedProject` devuelve `404` o `403` antes de modificar.
- `delete_project` impide borrar proyectos con entregas aprobadas.
- Al completar proyecto o hito, se emite evento xAPI `completed`.

```mermaid
flowchart TD
Get["GET /api/mi-aprendizaje/proyectos"] --> Workspace["loadUserProjectsWorkspace"]
Workspace --> QueryAll["Consultar proyectos, matrículas, biblioteca, catálogo, relaciones y xAPI"]
QueryAll --> Dashboard["Calcular ltemDashboard y recomendaciones"]
Dashboard --> RespuestaGet["Devolver proyectos, dashboard y presets"]
PostCreate["POST action=create_project"] --> Validate["validateProjectInput"]
Validate --> Valido{"¿Entrada válida?"}
Valido --> |No| Error400["400 error de validación"]
Valido --> |Sí| Proyecto["Crear proyecto y hitos iniciales"]
Proyecto --> Emitir["emitLearningEvent attempted"]
Emitir --> RespuestaPost["Devolver proyecto serializado"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)
- [src/pages/api/mi-aprendizaje/proyectos.ts:72-188](file://src/pages/api/mi-aprendizaje/proyectos.ts#L72-L188)
- [src/lib/kh-projects-loader.ts:57-169](file://src/lib/kh-projects-loader.ts#L57-L169)

#### Ejemplo real de solicitud para crear proyecto

```http
POST /api/mi-aprendizaje/proyectos HTTP/1.1
Host: formacion.iwage.co
Cookie: formacion_op_session=...
Content-Type: application/json

{
  "action": "create_project",
  "titulo": "Prototipo de aplicación de salud comunitaria",
  "descripcion": "Primer avance del proyecto del programa Ciudadanía Digital.",
  "dominio": "salud_comunitaria",
  "fechaInicio": "2025-06-01",
  "seguimiento_dias_json": [30, 60, 90],
  "hitos": ["Definir alcance", "Diseñar prototipo", "Validar con usuarios"]
}
```

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "proyecto": {
    "documentId": "doc-proyecto-1",
    "codigo": "PROY-ABC-001",
    "titulo": "Prototipo de aplicación de salud comunitaria",
    "dominio": "salud_comunitaria",
    "estado": "abierto",
    "hitos": [
      {
        "documentId": "doc-hito-1",
        "codigo": "HITO-ABC-001",
        "titulo": "Definir alcance",
        "orden": 1,
        "estado": "pendiente"
      }
    ]
  }
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `Autenticación requerida` |
| `400` | Entrada inválida | `error de validación` |
| `404` | Proyecto, hito o recurso no encontrado | `Proyecto no encontrado`, `El hito no pertenece a este proyecto` |
| `403` | Matrícula o proyecto no pertenece al usuario | `No tienes permiso para consultar o modificar este proyecto` |
| `409` | Proyecto con evidencias aprobadas | `No se puede eliminar un proyecto con evidencias ya aprobadas` |

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/proyectos.ts:46-382](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L382)
- [src/lib/kh-projects-loader.ts:57-169](file://src/lib/kh-projects-loader.ts#L57-L169)

### RUTA: `/api/mi-aprendizaje/telemetria`

#### Comportamiento esperado

| Aspecto | Detalle |
|---|---|
| Método | `GET` |
| Autenticación | Cookie de sesión del portal. |
| Parámetros | Ninguno. |
| Cuerpo | No aplica. |
| Éxito | Estado `200` con `readOnly: true`, `available`, `reason`, `cached` y `summaries`. |
| Error común | `401` con mensaje indicando que debe iniciar sesión. |

#### Lectura segura y con caché

La ruta llama a `fetchReadOnlyHaTelemetry`, que:

1. Valida `HOME_ASSISTANT_URL` y `HOME_ASSISTANT_TOKEN`.
2. Revisa caché en Redis bajo `kh09:ha:telemetry_summary:v1`.
3. Llama a `GET /api/states` de Home Assistant con token.
4. Filtra y agrega estados permitidos por `HOME_ASSISTANT_ENTITY_ALLOWLIST`.
5. Devuelve `readOnly: true` incluso cuando falla la conexión externa.

```mermaid
flowchart TD
Request["GET /api/mi-aprendizaje/telemetria"] --> Session{"¿Sesión válida?"}
Session --> |No| Unauthorized["401 Inicia sesión para consultar telemetría pedagógica."]
Session --> |Sí| Cache{"¿Hay resultado en caché?"}
Cache --> |Sí| ReturnCached["Devolver summaries cached"]
Cache --> |No| HA["GET /api/states de Home Assistant"]
HA --> Ok{"¿Respuesta OK?"}
Ok --> |No| Fallback["available=false, reason ha_http_status"]
Ok --> |Sí| Aggregate["filterAndAggregateHaStates"]
Aggregate --> Save["Guardar en Redis por 120 segundos"]
Save --> ReturnFresh["Devolver summaries frescos"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)
- [src/lib/kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "readOnly": true,
  "available": true,
  "reason": "ok",
  "cached": false,
  "summaries": [
    {
      "entityId": "sensor.temperatura_salon",
      "label": "Temperatura salón",
      "value": 24,
      "unit": "°C",
      "updatedAt": "2025-06-01T10:00:00Z",
      "aggregated": false
    }
  ]
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `Inicia sesión para consultar telemetría pedagógica.` |
| `200` | Home Assistant no configurado | `available: false`, `reason: not_configured` |
| `200` | Home Assistant caído | `available: false`, `reason: ha_unreachable_fallback` |

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [src/lib/kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

### RUTA: `/api/mi-aprendizaje/evidencias/consentimiento`

#### Comportamiento esperado

| Aspecto | Detalle |
|---|---|
| Método | `POST` |
| Autenticación | Cookie de sesión del portal. |
| Cuerpo | `entregaDocumentId`, `privacidad`, `autorAliasPublico` opcional. |
| Éxito | Estado `200` con `entregaDocumentId`, `action` y campos actualizados. |
| Error común | `401 auth_required`, `400 campos faltantes`, `403 identidad no verificada`. |

#### Flujo de consentimiento

1. Valida cuerpo JSON.
2. Resuelve identidad del estudiante.
3. Obtiene la entrega con matrícula, programa y proyecto.
4. Aplica `validatePortfolioConsentUpdate`.
5. Actualiza `entregas-practicas`.
6. Emite evento xAPI `accessed` con `consentAction` y `privacidad`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Consentimiento as "POST /api/mi-aprendizaje/evidencias/consentimiento"
participant Identidad as "resolveStudentIdentity"
participant Strapi as "Strapi"
participant Xapi as "emitLearningEvent"
Cliente->>Consentimiento : {entregaDocumentId, privacidad, autorAliasPublico}
Consentimiento->>Identidad : Verificar identidad
Identidad-->>Consentimiento : subjectKey
Consentimiento->>Strapi : Obtener entrega-practicas
Strapi-->>Consentimiento : Entrega con matrícula y proyecto
Consentimiento->>Consentimiento : validatePortfolioConsentUpdate
Consentimiento->>Strapi : Actualizar privacidad y consentimiento
Consentimiento->>Xapi : Emitir evento accessed
Consentimiento-->>Cliente : ok, action, patch
```

**Fuentes del diagrama**
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)

#### Ejemplo real de solicitud

```http
POST /api/mi-aprendizaje/evidencias/consentimiento HTTP/1.1
Host: formacion.iwage.co
Cookie: formacion_op_session=...
Content-Type: application/json

{
  "entregaDocumentId": "doc-entrega-1",
  "privacidad": "publico_con_alias",
  "autorAliasPublico": "estudiante-ux-01"
}
```

#### Ejemplo real de respuesta exitosa

```json
{
  "ok": true,
  "entregaDocumentId": "doc-entrega-1",
  "action": "update",
  "privacidad": "publico_con_alias",
  "autorAliasPublico": "estudiante-ux-01"
}
```

#### Errores habituales

| Código | Condición | Mensaje típico |
|---|---|---|
| `401` | Sin sesión | `Autenticación requerida` |
| `400` | JSON inválido o campos faltantes | `JSON inválido`, `entregaDocumentId y privacidad son requeridos.` |
| `403` | Identidad no verificada | `No se pudo verificar la identidad del estudiante.` |
| `500` | Error interno | `Error actualizando consentimiento de evidencia` |

**Fuentes de sección**
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:1-87](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L1-L87)

## Análisis de dependencias

Las rutas dependen de capas claras:

1. **Capa de entrada**: rutas Astro.
2. **Capa de sesión**: `portal-auth`.
3. **Capa de dominio**: cores `.mjs` y loaders `.ts`.
4. **Capa de datos**: `strapi.ts` contra Strapi.
5. **Capa de telemetría**: `kh-xapi-core.mjs`, `kh-ha.ts` y Redis.

```mermaid
graph LR
Rutas["Rutas API"] --> Sesión["portal-auth"]
Rutas --> Dominio["cores y loaders"]
Dominio --> Strapi["strapi.ts"]
Dominio --> Xapi["kh-xapi-core.mjs"]
Dominio --> Licencias["kh-licencias-core.mjs"]
Dominio --> Colecciones["kh-collections-core.mjs"]
Dominio --> Proyectos["kh-projects-loader.ts"]
Dominio --> Biblioteca["mi-biblioteca-loader.ts"]
Telemetria["kh-ha.ts"] --> Redis["Redis"]
```

**Fuentes del diagrama**
- [src/pages/api/mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [src/lib/mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [src/lib/kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [src/lib/kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [src/lib/kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

**Fuentes de sección**
- [src/lib/strapi.ts:66-177](file://src/lib/strapi.ts#L66-L177)
- [src/lib/kh-projects-loader.ts:78-117](file://src/lib/kh-projects-loader.ts#L78-L117)

## Consideraciones de rendimiento

### Consolidar concesiones

`mi-biblioteca-loader.ts` ya consolida concesiones por `recurso.documentId`. Esto evita múltiples lecturas por origen comercial, matrícula o licencia. Recomendaciones adicionales:

- Mantener el filtro por `subject_key` cuando esté disponible.
- Evitar repetir `strapiFetch('concesiones-acceso')` en otras rutas cuando `loadPersonalLibraryByIdentity` ya está disponible.
- Usar `populate` selectivo para reducir payloads grandes.
- Limitar `pageSize` a lo necesario; la ruta de biblioteca usa `100`, colecciones `50` y proyectos `50`.

### Reducir lecturas a Strapi

- `loadUserProjectsWorkspace` ya hace consultas paralelas con `Promise.all`.
- `licencias.ts` usa `Promise.all` para licencias, matrículas y certificados.
- `mi-biblioteca-loader.ts` consulta activos por versión dentro del bucle; si un recurso tiene muchas versiones, considerar paginar o limitar activos por `activo: true`.
- `telemetria.ts` reutiliza caché de Redis por 120 segundos.
- `colecciones.ts` vuelve a cargar todas las colecciones después de cada escritura para devolver estado consistente.

### Control de errores y timeouts

Los helpers de Strapi aplican `AbortSignal.timeout(10_000)` o `15_000`. Las rutas envuelven operaciones en `try/catch` y devuelven mensajes genéricos en producción. Para diagnósticos, registrar el error original antes de devolver el mensaje al cliente.

### Seguridad y contenido privado

Los activos descargables usan `asset_key` y rutas internas `/api/assets/[assetKey]/download`. Nunca expongas rutas físicas ni URLs públicas directas a `strapi/private-files/`.

**Fuentes de sección**
- [src/lib/mi-biblioteca-loader.ts:48-229](file://src/lib/mi-biblioteca-loader.ts#L48-L229)
- [src/lib/kh-projects-loader.ts:78-117](file://src/lib/kh-projects-loader.ts#L78-L117)
- [src/pages/api/mi-aprendizaje/licencias.ts:27-41](file://src/pages/api/mi-aprendizaje/licencias.ts#L27-L41)
- [src/lib/kh-ha.ts:39-77](file://src/lib/kh-ha.ts#L39-L77)
- [src/lib/strapi.ts:73-164](file://src/lib/strapi.ts#L73-L164)

## Guía de solución de problemas

### Usuario no identificado

**Síntoma:** `subjectKey: null`, `items: []`, `grantsCount: 0`, o `identity_unavailable`.

**Causas probables:**

- Cookie ausente o expirada.
- Sesión válida pero sin `subjectKey`, `estudianteDocumentId` ni `email`.
- Estudiante no encontrado en Strapi.

**Solución:**

1. Verifica la cookie `formacion_op_session`.
2. Confirma que la sesión contiene al menos uno de los tres identificadores.
3. Comprueba que exista un estudiante por `documentId`, `subject_key` o `email`.

**Fuentes de sección**
- [src/pages/api/mi-biblioteca.ts:12-26](file://src/pages/api/mi-biblioteca.ts#L12-L26)
- [src/lib/mi-biblioteca-loader.ts:15-41](file://src/lib/mi-biblioteca-loader.ts#L15-L41)
- [src/pages/api/mi-biblioteca/colecciones.ts:20-39](file://src/pages/api/mi-biblioteca/colecciones.ts#L20-L39)

### Colección no encontrada

**Síntoma:** `404 not_found` en `add_resource`, `remove_resource` o `delete_collection`.

**Causas probables:**

- `collectionDocumentId` incorrecto.
- Colección eliminada previamente.
- Colección no pertenece al usuario.

**Solución:**

1. Usa `GET /api/mi-biblioteca/colecciones` para obtener `documentId`.
2. Verifica `subject_key` con la sesión.
3. No intentes eliminar la colección `favoritos`.

**Fuentes de sección**
- [src/pages/api/mi-biblioteca/colecciones.ts:204-260](file://src/pages/api/mi-biblioteca/colecciones.ts#L204-L260)

### Evento inválido o verbo no permitido

**Síntoma:** `verb` no aparece en la lista esperada o `objectType` no permitido.

**Causas probables:**

- Se envió un verbo personalizado.
- Se usó un tipo de objeto fuera de `XAPI_OBJECT_TYPES`.
- Falta `actorSubjectKey` u `objectId`.

**Solución:**

1. Usa verbos de `XAPI_VERBS`.
2. Usa tipos de `XAPI_OBJECT_TYPES`.
3. Incluye `actorSubjectKey` y `objectId`.

**Fuentes de sección**
- [src/lib/kh-xapi-core.mjs:3-38](file://src/lib/kh-xapi-core.mjs#L3-L38)
- [src/lib/kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)

### Licencia institucional bloqueada

**Síntoma:** `institutional_license_inactive`, `institutional_not_started`, `institutional_expired` o `institutional_quota_exceeded`.

**Solución:**

1. Verifica `estado`, `vigencia_desde` y `vigencia_hasta`.
2. Revisa `cupo_maximo` y `asientos_json`.
3. Si ya existe asiento, la respuesta debe ser `idempotent: true`.

**Fuentes de sección**
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [src/pages/api/mi-aprendizaje/licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)

### Telemetría no disponible

**Síntoma:** `available: false`, `reason: not_configured` o `ha_unreachable_fallback`.

**Solución:**

1. Configura `HOME_ASSISTANT_URL` y `HOME_ASSISTANT_TOKEN`.
2. Verifica `HOME_ASSISTANT_ENTITY_ALLOWLIST`.
3. Espera hasta 120 segundos para reintentar caché.

**Fuentes de sección**
- [src/lib/kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

## Conclusión

Las rutas analizadas forman un conjunto coherente del espacio personal del estudiante. `mi-biblioteca.ts` consoliona concesiones y construye la agenda; `colecciones.ts` gestiona favoritos y colecciones con validación estricta; `licencias.ts` canjea convenios y administra asientos; `proyectos.ts` orquesta proyectos, hitos y seguimiento; `eventos.ts` expone trazas xAPI legibles; `telemetria.ts` lee métricas externas de forma segura; y `consentimiento.ts` protege decisiones de privacidad de evidencias.

Para mantener estabilidad y rendimiento:

- Usa siempre la sesión del portal.
- Prioriza `subjectKey` cuando esté disponible.
- Reutiliza `loadPersonalLibraryByIdentity` y `loadUserProjectsWorkspace`.
- Respeta los verbos y tipos xAPI.
- No expongas archivos privados directamente.
- Aprovecha caché de Redis para telemetría.
- Devuelve errores estructurados con `ok`, `code` y `error`.