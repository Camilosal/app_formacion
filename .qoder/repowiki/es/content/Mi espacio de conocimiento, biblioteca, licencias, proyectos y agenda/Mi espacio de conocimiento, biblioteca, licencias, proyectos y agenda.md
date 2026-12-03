# Mi espacio de conocimiento, biblioteca, licencias, proyectos y agenda

<cite>
**Archivos referenciados en este documento**
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [kh-collections-core.mjs](file://src/lib/kh-collections-core.mjs)
- [colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts)
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts)
- [kh-events-core.mjs](file://src/lib/kh-events-core.mjs)
- [agenda-[codigo].ics.ts](file://src/pages/api/agenda/[codigo].ics.ts)
- [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
- [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts)
- [mi-biblioteca.ts](file://src/pages/api/mi-biblioteca.ts)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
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

Este espacio de conocimiento centraliza cuatro áreas operativas:

- **Mi biblioteca consolidada**: unifica concesiones, matrícula, edición, versiones y activos descargables en una lista personal ordenada por recurso.
- **Colecciones personales**: permite crear colecciones no vinculadas a acceso, con `favoritos` reservado y validación estricta de propiedad.
- **Licencias institucionales**: gestiona convenios, códigos de canje, cupos, coordinación y emisión de concesiones por paquete.
- **Proyectos personales y hitos**: registra proyectos, ventanas de seguimiento 30/60/90, hitos, transferencias y recomendaciones LTEM.
- **Agenda y telemetría xAPI**: construye calendario `.ics`, eventos temporales y registros pedagógicos sin exponer datos personales sensibles.

El sistema se ejecuta como dos entornos separados: un BFF Astro 7 en servidor y Strapi 5 sobre PostgreSQL. Las rutas expuestas aquí son endpoints del BFF que autentican al estudiante mediante sesión y consultan Strapi.

## Estructura del proyecto

Las rutas relevantes viven bajo `src/pages/api`:

| Ruta | Propósito | Autenticación | Respuesta principal |
|---|---|---|---|
| `GET /api/mi-biblioteca` | Consolidar biblioteca personal | Sesión portal obligatoria | `{ ok, subjectKey, items, grantsCount, agenda }` |
| `GET /api/mi-biblioteca/colecciones` | Leer colecciones y favoritos | Sesión portal obligatoria | `{ ok, subjectKey, favoritesSlug, colecciones, favoriteSlugs, savedResourceSlugs }` |
| `POST /api/mi-biblioteca/colecciones` | Favoritos, crear, añadir o eliminar colección | Sesión portal obligatoria | Resultado según `action` |
| `GET /api/mi-aprendizaje/proyectos` | Leer proyectos, LTEM y recomendaciones | Sesión portal obligatoria | `{ ok, subjectKey, proyectos, ltemDashboard, recomendaciones }` |
| `POST /api/mi-aprendizaje/proyectos` | Crear, actualizar, hito, check-in o borrar proyecto | Sesión portal obligatoria | Proyecto serializado o código de hito |
| `GET /api/mi-aprendizaje/licencias` | Ver convenios asignados y coordinados | Sesión portal obligatoria | `{ ok, asignadas, coordinadas }` |
| `POST /api/mi-aprendizaje/licencias` | Canjear, coordinar asiento o evidencia de cohorte | Sesión portal obligatoria | Convenio, cupos o resumen |
| `GET /api/mi-aprendizaje/telemetria` | Lectura solo de telemetría pedagógica | Sesión portal obligatoria | `{ ok, readOnly, available, reason, cached, summaries }` |
| `GET /api/agenda/[codigo].ics` | Descargar invitación `.ics` | Sesión portal obligatoria | Archivo `text/calendar` o error JSON |

```mermaid
graph TB
Cliente["Cliente navegador"] --> BFF["BFF Astro SSR"]
BFF --> Biblioteca["/api/mi-biblioteca"]
BFF --> Colecciones["/api/mi-biblioteca/colecciones"]
BFF --> Proyectos["/api/mi-aprendizaje/proyectos"]
BFF --> Licencias["/api/mi-aprendizaje/licencias"]
BFF --> Telemetria["/api/mi-aprendizaje/telemetria"]
BFF --> AgendaICS["/api/agenda/:codigo.ics"]
Biblioteca --> Strapi[("Strapi PostgreSQL")]
Colecciones --> Strapi
Proyectos --> Strapi
Licencias --> Strapi
AgendaICS --> Strapi
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)
- [proyectos.ts:46-382](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L382)
- [licencias.ts:21-327](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L327)
- [agenda-[codigo].ics.ts:8-113](file://src/pages/api/agenda/[codigo].ics.ts#L8-L113)

**Fuentes de la sección**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [licencias.ts:1-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L328)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [agenda-[codigo].ics.ts:1-114](file://src/pages/api/agenda/[codigo].ics.ts#L1-L114)

## Componentes principales

### Biblioteca consolidada

La ruta `/api/mi-biblioteca` valida la sesión y delega toda la consolidación a `loadPersonalLibraryByIdentity`. La función resuelve al estudiante por `documentId`, `subject_key` o email; si no encuentra identidad válida, devuelve una respuesta vacía con `grantsCount: 0`.

Cada concesión se agrupa por `recurso.documentId`. Para cada recurso se calcula:

- Presentación y categoría.
- Portada canónica.
- Estado vigente.
- Orígenes múltiples de acceso.
- Edición asociada.
- Matrícula, QR y asistencia confirmada.
- Versiones accesibles según `version_scope`.
- Última versión publicada y disponibilidad de actualización.

La respuesta final incluye `subjectKey`, `items`, `grantsCount` y `agenda`, esta última generada por `buildPersonalAgendaEntries`.

#### Contrato de entrada y salida

| Elemento | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `subjectKey` | `string \| null` | No | Identificador canónico del estudiante. |
| `estudianteDocumentId` | `string \| null` | No | Documento interno del estudiante. |
| `email` | `string \| null` | No | Email usado como último recurso de búsqueda. |
| `subjectKey` (respuesta) | `string \| null` | Sí | Clave canónica resuelta. |
| `items` | `array` | Sí | Recursos consolidados por concesión. |
| `grantsCount` | `number` | Sí | Número total de concesiones consultadas. |
| `agenda` | `array` | Sí | Entradas cronológicas derivadas de recursos, matrículas y reservas. |

#### Ejemplo de consulta filtrada por `subject_key`

```http
GET /api/mi-biblioteca
Cookie: formacion_op_session=<token>
```

Respuesta esperada:

```json
{
  "ok": true,
  "subjectKey": "sk-estudiante-ejemplo",
  "items": [],
  "grantsCount": 0,
  "agenda": []
}
```

Si el estudiante no tiene identidad resoluble, la respuesta mantiene `ok: true` pero con `subjectKey: null`, `items: []` y `grantsCount: 0`.

**Fuentes de la sección**
- [mi-biblioteca.ts:5-27](file://src/pages/api/mi-biblioteca.ts#L5-L27)
- [mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

### Colecciones personales

`kh-collections-core.mjs` define reglas para nombres, slugs y propiedad. El slug `favoritos` está reservado y no puede usarse como nombre personalizado. `serializeUserCollection` reduce los recursos guardados a campos mínimos de lectura.

La ruta `/api/mi-biblioteca/colecciones` soporta:

| Acción | Parámetros clave | Comportamiento |
|---|---|---|
| `toggle_favorite` | `recursoSlug` | Añade o quita el recurso de la colección favorita. |
| `create_collection` | `nombre`, `descripcion` | Crea colección privada con slug único por `subject_key`. |
| `add_resource` | `collectionDocumentId`, `recursoSlug` | Añade recurso a colección propia. |
| `remove_resource` | `collectionDocumentId`, `recursoSlug` | Elimina recurso de colección propia. |
| `delete_collection` | `collectionDocumentId` | Elimina colección, salvo `favoritos`. |

Todas las operaciones verifican que la colección pertenezca al `subject_key` actual.

```mermaid
flowchart TD
Inicio["POST /api/mi-biblioteca/colecciones"] --> Auth{"Sesión válida"}
Auth --> |No| ErrorAuth["401 auth_required"]
Auth --> |Sí| Accion{"Acción solicitada"}
Accion --> Toggle["toggle_favorite"]
Accion --> Crear["create_collection"]
Accion --> Añadir["add_resource"]
Accion --> Eliminar["remove_resource"]
Accion --> Borrar["delete_collection"]
Toggle --> Favorito["Actualizar colección favoritos"]
Crear --> ValidarNombre["Validar nombre y slug"]
ValidarNombre --> Duplicado{"Ya existe?"}
Duplicado --> |Sí| ErrorDuplicado["409 duplicate_collection"]
Duplicado --> |No| Guardar["Crear colección"]
Añadir --> Propiedad{"Colección es propia?"}
Propiedad --> |No| ErrorForbidden["403 forbidden"]
Propiedad --> |Sí| ActualizarRecursos["Añadir o quitar recurso"]
Borrar --> Protegido{"Es favoritos?"}
Protegido --> |Sí| ErrorFavoritos["400 cannot_delete_favorites"]
Protegido --> |No| EliminarColeccion["Eliminar colección"]
```

**Fuentes del diagrama**
- [colecciones.ts:123-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L123-L267)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

**Fuentes de la sección**
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)
- [colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)

### Licencias institucionales

`kh-licencias-core.mjs` implementa:

- Normalización y hash de códigos de canje.
- Evaluación de vigencia, cupo y asiento activo.
- Identificación de coordinadores autorizados.
- Construcción de payload de concesión institucional.
- Resumen de progreso institucional.

La ruta `/api/mi-aprendizaje/licencias` expone:

| Acción | Parámetros clave | Resultado |
|---|---|---|
| `redeem` | `codigo` | Canjea convenio, activa cupo y emite concesiones por paquete. |
| `cohort_evidence` | `licenciaCodigo` | Devuelve evidencias por cohorte, solo coordinador autorizado. |
| `assign_seat` | `licenciaCodigo`, `email`, `nombre` | Asigna asiento y emite concesiones. |
| `revoke_seat` | `licenciaCodigo`, `email` | Revoca asiento y emite revocación por recurso. |

El flujo de canje verifica hash, vigencia, cupo, idempotencia y luego invoca `strapiAction('concesiones-acceso/procesar-evento', 'POST', {...})` con `eventType: 'grant.activated'`.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Licencias as "POST /api/mi-aprendizaje/licencias"
participant Core as "kh-licencias-core.mjs"
participant Strapi as "Strapi concesiones-acceso"
participant XAPI as "Registro xAPI"
Estudiante->>Licencias : POST redeem con codigo
Licencias->>Core : normalizeRedemptionCode + hashRedemptionCode
Licencias->>Strapi : Buscar licencia por codigo_redencion_hash
Strapi-->>Licencias : Licencia con recursos y ediciones
Licencias->>Core : evaluateInstitutionalSeatAvailability
Core-->>Licencias : Cupo, asiento y estado
Licencias->>Strapi : procesar-evento grant.activated
Strapi-->>Licencias : grantCodigo y subjectKey
Licencias->>Strapi : Actualizar asientos_json y cupos_usados
Licencias->>XAPI : Emitir evento accessed
Licencias-->>Estudiante : organizacion, recursos, cuposUsados
```

**Fuentes del diagrama**
- [licencias.ts:108-194](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L194)
- [kh-licencias-core.mjs:20-200](file://src/lib/kh-licencias-core.mjs#L20-L200)

**Fuentes de la sección**
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [licencias.ts:21-327](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L327)

### Proyectos personales y hitos

`kh-projects-core.mjs` define estados, dominios, hitos, horarios de seguimiento y dashboard LTEM. La ruta `/api/mi-aprendizaje/proyectos` soporta:

| Acción | Parámetros clave | Comportamiento |
|---|---|---|
| `create_project` | `titulo`, `dominio`, `seguimientoPreset`, `hitos` | Crea proyecto, hitos iniciales y evento `attempted`. |
| `update_project` | `proyectoDocumentId`, campos opcionales | Actualiza proyecto; emite `completed` al completar. |
| `add_milestone` | `proyectoDocumentId`, `titulo`, `orden` | Crea hito con código `HIT-año-sufijo`. |
| `update_milestone` | `hitoDocumentId`, campos opcionales | Actualiza hito; emite `completed` al completar. |
| `record_followup` | `proyectoDocumentId`, `dia`, `clasificacionTransferencia`, `evidenciaTexto` | Registra transferencia 30/60/90. |
| `delete_project` | `proyectoDocumentId` | Borra proyecto sin entregas aprobadas. |

La serialización incluye `ventanasSeguimiento`, `seguimientoChecks`, `progresoHitos` y recomendaciones derivadas del grafo de relaciones.

```mermaid
classDiagram
class Proyecto {
+string documentId
+string codigo
+string subjectKey
+string titulo
+string dominio
+string estado
+string fechaInicio
+array seguimientoDias
+array hitos
+object impacto
+boolean consentimientoPortafolio
+computeProjectProgress()
+evaluateFollowupWindows()
}
class Hito {
+string documentId
+string codigo
+string titulo
+string estado
+number orden
+number diaObjetivo
+string completadoAt
+string appOrigen
+string externalRef
+string notasAvance
}
class SeguimientoCheck {
+number dia
+string clasificacionTransferencia
+string evidenciaTexto
+string obstaculoObservado
+boolean usoAyudasQr
+boolean soportePares
+string registradoAt
}
Proyecto "1" --> "*" Hito : contiene
Proyecto "1" --> "*" SeguimientoCheck : registra
```

**Fuentes del diagrama**
- [kh-projects-core.mjs:37-356](file://src/lib/kh-projects-core.mjs#L37-L356)

**Fuentes de la sección**
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [proyectos.ts:46-382](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L382)

### Agenda y exportación `.ics`

`kh-events-core.mjs` clasifica recursos de evento, valida sesiones, configura disponibilidad de slots y construye entradas de agenda personal. La ruta `/api/agenda/[codigo].ics` busca primero por concesión y luego por matrícula, verifica que el solicitante sea el propietario y genera un archivo RFC 5545.

Los campos más importantes de una entrada de agenda consolidada son:

| Campo | Origen | Uso |
|---|---|---|
| `id` | Concesión, matrícula o reserva | Deduplicación temporal. |
| `temporalEstado` | Fecha inicio/fin y estado | `por_programar`, `proximo`, `en_curso`, `finalizado`, `cancelado`. |
| `edicion` | Concesión o matrícula | Título, modalidad, ubicación, sesiones. |
| `qrToken` | Concesión o matrícula | Check-in presencial. |
| `icsUrl` | Código de concesión o matrícula | Enlace a `/api/agenda/<codigo>.ics`. |
| `reserva` | Reservas externas | Slot horario confirmado. |

```mermaid
flowchart TD
Request["GET /api/agenda/:codigo.ics"] --> Auth{"Sesión válida"}
Auth --> |No| Unauthorized["401 Unauthorized"]
Auth --> |Sí| BuscarConcesion["Buscar concesion por codigo"]
BuscarConcesion --> Encontrado{"¿Encontrado?"}
Encontrado --> |No| BuscarMatricula["Buscar matricula por codigo"]
Encontrado --> |Sí| Owner{"Propietario coincide?"}
BuscarMatricula --> MatriculaEncontrada{"¿Encontrada?"}
MatriculaEncontrada --> |No| NotFound["404 Registro no encontrado"]
MatriculaEncontrada --> |Sí| Owner
Owner --> |No| Forbidden["403 Forbidden"]
Owner --> |Sí| GenerarICS["Generar archivo ICS"]
GenerarICS --> Download["Descarga text/calendar"]
```

**Fuentes del diagrama**
- [agenda-[codigo].ics.ts:8-113](file://src/pages/api/agenda/[codigo].ics.ts#L8-L113)
- [kh-events-core.mjs:427-638](file://src/lib/kh-events-core.mjs#L427-L638)

**Fuentes de la sección**
- [kh-events-core.mjs:1-639](file://src/lib/kh-events-core.mjs#L1-L639)
- [agenda-[codigo].ics.ts:1-114](file://src/pages/api/agenda/[codigo].ics.ts#L1-L114)

### Telemetría xAPI

`kh-xapi-core.mjs` define verbos permitidos, tipos de objeto, canales y sanitización de datos personales. `sanitizeXapiTelemetryPayload` elimina claves sospechosas de PII y limita arrays a 30 elementos antes de profundizar hasta profundidad 5.

`buildLearningEventRecord` valida:

- `actorSubjectKey` obligatorio.
- Verbo permitido.
- `objectType` permitido.
- `objectId` obligatorio.
- Canal válido.

La ruta `/api/mi-aprendizaje/telemetria` es de solo lectura y devuelve disponibilidad, razón, caché y resúmenes obtenidos desde la capa de aprendizaje histórico.

| Campo | Tipo | Descripción |
|---|---|---|
| `verb` | string | Verbo xAPI permitido. |
| `objectType` | string | Tipo de actividad educativa. |
| `channel` | string | Canal de origen del evento. |
| `result_json` | object | Resultado sanitizado. |
| `context_json` | object | Contexto sanitizado. |
| `occurred_at` | string | ISO 8601 del evento. |

**Fuentes de la sección**
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)

## Vista general de la arquitectura

```mermaid
graph TB
subgraph "BFF Astro SSR"
MiBiblioteca["/api/mi-biblioteca"]
ColeccionesAPI["/api/mi-biblioteca/colecciones"]
ProyectosAPI["/api/mi-aprendizaje/proyectos"]
LicenciasAPI["/api/mi-aprendizaje/licencias"]
TelemetriaAPI["/api/mi-aprendizaje/telemetria"]
AgendaAPI["/api/agenda/:codigo.ics"]
end
subgraph "Capa de dominio"
Loader["mi-biblioteca-loader.ts"]
Collections["kh-collections-core.mjs"]
LicenciasCore["kh-licencias-core.mjs"]
ProjectsCore["kh-projects-core.mjs"]
EventsCore["kh-events-core.mjs"]
XAPICore["kh-xapi-core.mjs"]
GrantCore["kh-grant-core.mjs"]
DomainCore["kh-domain-core.mjs"]
end
subgraph "Almacenamiento"
Strapi[("Strapi PostgreSQL")]
end
MiBiblioteca --> Loader
Loader --> GrantCore
Loader --> DomainCore
Loader --> EventsCore
ColeccionesAPI --> Collections
ProyectosAPI --> ProjectsCore
ProyectosAPI --> XAPICore
LicenciasAPI --> LicenciasCore
LicenciasAPI --> XAPICore
TelemetriaAPI --> XAPICore
AgendaAPI --> EventsCore
Loader --> Strapi
ColeccionesAPI --> Strapi
ProyectosAPI --> Strapi
LicenciasAPI --> Strapi
AgendaAPI --> Strapi
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-events-core.mjs:1-639](file://src/lib/kh-events-core.mjs#L1-L639)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

## Análisis detallado por componente

### mi-biblioteca-loader.ts como consolidador de concesiones

Esta función es el núcleo de la vista Mi biblioteca. Su flujo es:

1. Resolver estudiante por `documentId`, `subject_key` o email.
2. Consultar concesiones agrupadas por recurso.
3. Calcular acceso vigente y orígenes múltiples.
4. Resolver edición y matrícula.
5. Evaluar versiones accesibles con `evaluateVersionAccess`.
6. Obtener activos descargables por `asset_key`.
7. Comparar versión pública más reciente con versión accesible más reciente.
8. Construir agenda personal.

```mermaid
flowchart TD
Entrada["loadPersonalLibraryByIdentity(input)"] --> Identidad{"Resuelve estudiante"}
Identidad --> |No| Vacio["Retorna items vacíos y grantsCount 0"]
Identidad --> |Sí| Grants["Consultar concesiones"]
Grants --> Agrupar["Agrupar por recurso.documentId"]
Agrupar --> Origenes["Calcular accesoVigente y origenes"]
Origenes --> Edicion["Resolver edicion y matricula"]
Edicion --> Versiones["Evaluar versiones accesibles"]
Versiones --> Activos["Obtener activos por asset_key"]
Activos --> Publica{"Última versión publicada > accesible?"}
Publica --> |Sí| Actualizacion["Marcar actualizacionDisponible"]
Publica --> |No| SinActualizacion["Sin actualización visible"]
Actualizacion --> Agenda["buildPersonalAgendaEntries"]
SinActualizacion --> Agenda
Agenda --> Salida["items, subjectKey, grantsCount, agenda"]
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

**Fuentes de la sección**
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

### kh-collections-core.mjs como validador de colecciones

Las funciones clave son:

| Función | Responsabilidad |
|---|---|
| `normalizeCollectionName` | Limpia espacios y normaliza nombre. |
| `slugifyCollectionName` | Genera slug seguro limitado a 64 caracteres. |
| `validateCollectionName` | Valida longitud y protege `favoritos`. |
| `validateCollectionOwnership` | Compara `subject_key` con sesión. |
| `serializeUserCollection` | Reduce colección a campos de lectura. |

**Fuentes de la sección**
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

### kh-licencias-core.mjs como motor de convenios

Las funciones más relevantes son:

| Función | Responsabilidad |
|---|---|
| `generateInstitutionalRedemptionCode` | Genera código institucional legible. |
| `hashRedemptionCode` | Almacena hash SHA-256 del código. |
| `normalizeInstitutionalSeats` | Normaliza asientos JSON. |
| `evaluateInstitutionalSeatAvailability` | Valida vigencia, cupo e idempotencia. |
| `isInstitutionalCoordinator` | Autoriza coordinación por `subject_key` o email. |
| `buildInstitutionalGrantPayload` | Prepara payload institucional con deduplicación. |
| `summarizeInstitutionalProgress` | Resume cupos, progreso y certificados. |

**Fuentes de la sección**
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)

### kh-projects-core.mjs como modelo de proyectos y hitos

Las funciones críticas incluyen:

| Función | Responsabilidad |
|---|---|
| `generateProjectCode` | Código `PRY-año-sufijo`. |
| `generateMilestoneCode` | Código `HIT-año-sufijo`. |
| `validateProjectInput` | Valida título, descripción, dominio, estado y fechas. |
| `validateMilestoneInput` | Valida hito, estado, orden y día objetivo. |
| `validateFollowupCheckInput` | Valida día, clasificación y evidencia mínima. |
| `evaluateFollowupWindows` | Calcula futuro, próximo, vencido o completado. |
| `computeProjectProgress` | Porcentaje de hitos completados. |
| `serializeUserProject` | Serializa proyecto con hitos y ventanas. |
| `buildLtemDashboardSummary` | Dashboard LTEM separado por niveles pedagógicos. |
| `buildNextStepRecommendations` | Máximo tres próximos pasos controlados. |

**Fuentes de la sección**
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)

### kh-events-core.mjs como motor de agenda

Las responsabilidades son:

- Clasificar recurso como taller, evento o actividad.
- Determinar si requiere slot de reservas.
- Validar sesiones de agenda.
- Normalizar configuración de disponibilidad.
- Construir payload de edición de recurso.
- Derivar configuración de slots desde edición.
- Calcular capacidad compartida entre matrícula y reservas.
- Generar archivo `.ics`.
- Unificar agenda personal por concesión, matrícula y reserva.

**Fuentes de la sección**
- [kh-events-core.mjs:1-639](file://src/lib/kh-events-core.mjs#L1-L639)

### kh-xapi-core.mjs como registro de eventos de aprendizaje

Las responsabilidades son:

- Definir verbos, objetos y canales permitidos.
- Sanitizar payloads evitando PII.
- Validar y construir registro xAPI.
- Generar vista de statement compatible con LRS.

**Fuentes de la sección**
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)

### kh-grant-core.mjs y kh-domain-core.mjs como base de acceso

`kh-grant-core.mjs` evalúa transiciones de concesión, estado vigente, revocación, expiración, acceso a activos privados y autorización operatoria. `kh-domain-core.mjs` implementa semver, alcance de versión, deduplicación por origen y evaluación de versión accesible.

```mermaid
flowchart TD
Acceso["evaluateVersionAccess"] --> EstadoGrant{"Grant activo?"}
EstadoGrant --> |No| Denegado["grant_inactive"]
EstadoGrant --> |Sí| Expira{"Expira_at pasado?"}
Expira --> |Sí| Expirado["grant_expired"]
Expira --> |No| Scope{"version_scope"}
Scope --> All["all_versions"]
Scope --> Fixed["fixed_version"]
Scope --> Minor["minor_updates"]
All --> Permitido["allowed"]
Fixed --> Coincide{"semver igual?"}
Coincide --> |Sí| Permitido
Coincide --> |No| Denegado
Minor --> Mayor{"Misma mayor y >= inicial?"}
Mayor --> |Sí| Permitido
Mayor --> |No| Denegado
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [kh-grant-core.mjs:218-282](file://src/lib/kh-grant-core.mjs#L218-L282)

**Fuentes de la sección**
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

## Análisis de dependencias

```mermaid
graph LR
MiBiblioteca["mi-biblioteca.ts"] --> Loader["mi-biblioteca-loader.ts"]
Loader --> Domain["kh-domain-core.mjs"]
Loader --> Grant["kh-grant-core.mjs"]
Loader --> Events["kh-events-core.mjs"]
Colecciones["colecciones.ts"] --> Collections["kh-collections-core.mjs"]
Proyectos["proyectos.ts"] --> Projects["kh-projects-core.mjs"]
Proyectos --> XAPI["kh-xapi-core.mjs"]
Licencias["licencias.ts"] --> LicenciasCore["kh-licencias-core.mjs"]
Licencias --> XAPI
Agenda["agenda-[codigo].ics.ts"] --> Events
Telemetria["telemetria.ts"] --> XAPI
```

**Fuentes del diagrama**
- [mi-biblioteca.ts:1-28](file://src/pages/api/mi-biblioteca.ts#L1-L28)
- [mi-biblioteca-loader.ts:1-6](file://src/lib/mi-biblioteca-loader.ts#L1-L6)
- [colecciones.ts:1-11](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L11)
- [proyectos.ts:1-16](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L16)
- [licencias.ts:1-12](file://src/pages/api/mi-aprendizaje/licencias.ts#L1-L12)
- [agenda-[codigo].ics.ts:1-4](file://src/pages/api/agenda/[codigo].ics.ts#L1-L4)
- [telemetria.ts:1-3](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L3)

**Fuentes de la sección**
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-events-core.mjs:1-639](file://src/lib/kh-events-core.mjs#L1-L639)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)

## Consideraciones de rendimiento

- **Paginación explícita**: `mi-biblioteca-loader.ts` usa `pageSize: 100` para concesiones y `pageSize: 25` para activos. Esto evita cargas masivas, pero debe monitorearse cuando un estudiante tenga muchas concesiones.
- **Agrupación por recurso**: El uso de `Map` por `recurso.documentId` reduce duplicados de UI, aunque las concesiones originales siguen contando en `grantsCount`.
- **Evaluación de versiones**: Cada versión accesible hace una llamada adicional a `activos-conocimiento`. Si un recurso tiene muchas versiones publicadas, esto incrementa latencia.
- **Deduplicación de agenda**: `buildPersonalAgendaEntries` usa `seenKeys` para evitar entradas repetidas por recurso, edición o matrícula.
- **Sanitización xAPI**: `sanitizeXapiTelemetryPayload` corta arrays a 30 elementos y limita profundidad a 5 para proteger CPU contra payloads maliciosos.
- **Recomendaciones limitadas**: `MAX_NEXT_STEP_RECOMMENDATIONS` fija máximo tres sugerencias para evitar árboles abrumadores.
- **Headers de caché**: Los endpoints usan `private, no-store` o `no-store`, lo cual impide caché compartido entre usuarios.

Recomendaciones adicionales:

- Monitorear el número promedio de concesiones por estudiante.
- Agregar métricas de latencia por concesión, versión y activo.
- Considerar paginación opcional en `/api/mi-biblioteca` si el catálogo personal crece mucho.
- Revisar índices de Strapi para `subject_key`, `codigo`, `documentId` y `slug`.

## Guía de resolución de problemas

| Síntoma | Causa probable | Resolución |
|---|---|---|
| `auth_required` | Cookie de sesión ausente o inválida | Iniciar sesión en el portal antes de llamar a cualquier endpoint. |
| `identity_unavailable` | No se pudo resolver `subject_key` | Verificar que el estudiante tenga `subject_key` en Strapi. |
| `duplicate_collection` | Slug ya existe para ese `subject_key` | Cambiar el nombre de la colección. |
| `forbidden` | Intento de modificar colección ajena | Usar solo colecciones propias. |
| `cannot_delete_favorites` | Se intenta eliminar `favoritos` | Eliminar recursos individuales en su lugar. |
| `institutional_license_inactive` | Convenio pausado, expirado o revocado | Coordinador debe reactivar o renovar el convenio. |
| `institutional_quota_exceeded` | Cupo lleno | Coordinador debe ampliar cupo o revocar asiento inactivo. |
| `invalid_institutional_code` | Hash no encontrado | Verificar `codigo_redencion_hash` en `licencias-institucionales`. |
| `grant_denied` | Concesión inactiva, expirada o fuera de scope | Revisar `estado`, `expira_at` y `version_scope`. |
| `version_draft` | Versión en borrador | Solo operadores autorizados pueden previsualizar. |
| `Unauthorized` en `.ics` | Solicitante no es propietario | Confirmar que `subject_key` o `estudianteDocumentId` coinciden. |
| `Forbidden` en `.ics` | Propietario diferente | Verificar relación entre sesión y registro. |
| `Error cargando biblioteca personal` | Excepción interna | Revisar logs del BFF y respuestas de Strapi. |

**Fuentes de la sección**
- [mi-biblioteca.ts:12-27](file://src/pages/api/mi-biblioteca.ts#L12-L27)
- [colecciones.ts:86-267](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L267)
- [licencias.ts:108-327](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L327)
- [agenda-[codigo].ics.ts:8-113](file://src/pages/api/agenda/[codigo].ics.ts#L8-L113)
- [kh-grant-core.mjs:218-424](file://src/lib/kh-grant-core.mjs#L218-L424)

## Conclusión

El espacio de conocimiento combina cuatro capas claras:

1. **Rutas BFF** que autentican y reciben acciones.
2. **Núcleo de dominio** que valida, consolida y calcula estados.
3. **Persistencia en Strapi** que almacena concesiones, colecciones, licencias, proyectos, hitos, eventos y activos.
4. **Telemetría xAPI** que registra aprendizaje sin exponer datos personales sensibles.

La biblioteca consolidada depende críticamente de concesiones vigentes y alcances de versión. Las colecciones son organización personal y no conceden acceso. Las licencias institucionales requieren coordinación, cupo y hash correcto. Los proyectos registran hitos y transferencia práctica. La agenda unifica concesión, matrícula y reserva. La telemetría xAPI debe recibir únicamente identificadores canónicos y payloads sanitizados.

## Apéndices

### Contratos resumidos

| Endpoint | Método | Cuerpo | Respuesta exitosa |
|---|---|---|---|
| `/api/mi-biblioteca` | GET | Ninguno | `{ ok, subjectKey, items, grantsCount, agenda }` |
| `/api/mi-biblioteca/colecciones` | GET | Ninguno | `{ ok, subjectKey, favoritesSlug, colecciones, favoriteSlugs, savedResourceSlugs }` |
| `/api/mi-biblioteca/colecciones` | POST | `action` + parámetros | Resultado según acción |
| `/api/mi-aprendizaje/proyectos` | GET | Ninguno | `{ ok, subjectKey, proyectos, ltemDashboard, recomendaciones }` |
| `/api/mi-aprendizaje/proyectos` | POST | `action` + parámetros | Proyecto o hito serializado |
| `/api/mi-aprendizaje/licencias` | GET | Ninguno | `{ ok, asignadas, coordinadas }` |
| `/api/mi-aprendizaje/licencias` | POST | `action` + parámetros | Convenio, cupos o resumen |
| `/api/mi-aprendizaje/telemetria` | GET | Ninguno | `{ ok, readOnly, available, reason, cached, summaries }` |
| `/api/agenda/[codigo].ics` | GET | Ninguno | Archivo `.ics` o JSON de error |

### Privacidad de datos personales

- El campo `actor_subject_key` es el identificador pedagógico aceptado.
- Campos como `email`, `correo`, `telefono`, `documento`, `password`, `token`, `secret` y `hash` se eliminan del resultado y contexto xAPI.
- Los activos privados no tienen URL pública directa; se acceden por `asset_key` tras validar concesión.
- La agenda `.ics` exige coincidencia de propietario.
- Las licencias institucionales almacenan hash del código, no el texto plano.

### Sincronización con concesiones

- El canje institucional invoca `procesar-evento` con `grant.activated`.
- La revocación coordina `grant.revoked` por recurso.
- `evaluateGrantTransition` protege contra activaciones fuera de orden.
- `isGrantCurrentlyActive` determina visibilidad inmediata.
- `evaluateVersionAccess` aplica `fixed_version`, `minor_updates`, `all_versions` y `time_boxed`.