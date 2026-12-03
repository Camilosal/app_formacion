# Panel de operación editorial y administrativa

<cite>
**Archivos referenciados en este documento**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/operacion/logout.ts](file://src/pages/api/operacion/logout.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/lib/kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [src/pages/api/operacion/cursos/importar-md.ts](file://src/pages/api/operacion/cursos/importar-md.ts)
- [src/lib/curso-markdown-importer.mjs](file://src/lib/curso-markdown-importer.mjs)
- [src/pages/api/operacion/asistencia/checkin.ts](file://src/pages/api/operacion/asistencia/checkin.ts)
- [src/pages/api/operacion/sync-reservas.ts](file://src/pages/api/operacion/sync-reservas.ts)
- [src/lib/reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [src/pages/api/operacion/qdrant/indexar.ts](file://src/pages/api/operacion/qdrant/indexar.ts)
- [src/lib/kh-rag-qdrant.ts](file://src/lib/kh-rag-qdrant.ts)
- [src/pages/api/operacion/cursos/lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
- [src/pages/api/operacion/cursos/modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [src/pages/api/operacion/cursos/programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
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

## Introducción
Este documento describe el panel de operación editorial y administrativa del sistema de formación. El BFF Astro 7 en SSR gestiona sesiones de operador, operaciones CRUD de programas, módulos y lecciones, importación Markdown, asistencia, emisión por lote, indexación Qdrant y sincronización con reservas. La gobernanza editorial se apoya en `kh-governance-core.mjs`, que define roles editoriales, capacidades, estados de producción y auditoría. Los datos persisten en Strapi sobre PostgreSQL; los archivos privados no son públicos y solo se exponen mediante endpoints con control de acceso.

El sistema opera en dos entornos separados: un adaptador Node para Astro y un Strapi 5. No deben describirse como una sola aplicación. Las variables de entorno implicadas en autenticación, HMAC, reservas y Qdrant se citan por nombre sin revelar valores secretos.

## Estructura del proyecto
El panel de operación expone rutas bajo `src/pages/api/operacion/*` y páginas administrativas bajo `src/pages/operacion/*`. Los núcleos de dominio viven en `src/lib/*.mjs` con sus declaraciones `.d.mts`; las integraciones con Strapi, Redis, Qdrant y Reservas se realizan desde esas capas.

```mermaid
graph TB
subgraph "BFF Astro"
Login["Operación login<br/>src/pages/api/operacion/login.ts"]
Logout["Operación logout<br/>src/pages/api/operacion/logout.ts"]
CursosPrograma["CRUD programa<br/>src/pages/api/operacion/cursos/programa.ts"]
CursosModulos["CRUD módulos<br/>src/pages/api/operacion/cursos/modulos.ts"]
CursosLecciones["CRUD lecciones<br/>src/pages/api/operacion/cursos/lecciones.ts"]
ImportMD["Importar Markdown<br/>src/pages/api/operacion/cursos/importar-md.ts"]
Checkin["Check-in asistencia<br/>src/pages/api/operacion/asistencia/checkin.ts"]
SyncReservas["Sincronizar reservas<br/>src/pages/api/operacion/sync-reservas.ts"]
IndexarQdrant["Indexar conocimiento<br/>src/pages/api/operacion/qdrant/indexar.ts"]
end
subgraph "Núcleos"
Auth["auth.ts"]
Governance["kh-governance-core.mjs"]
Audit["kh-governance-audit.ts"]
Markdown["curso-markdown-importer.mjs"]
Reservas["reservas-sync.ts"]
Qdrant["kh-rag-qdrant.ts"]
end
subgraph "Servicios externos"
Strapi["Strapi / PostgreSQL"]
Redis["Redis"]
QdrantSvc["Qdrant"]
ReservasSvc["Reservas API"]
end
Login --> Auth
Logout --> Auth
Auth --> Governance
Auth --> Redis
CursosPrograma --> Strapi
CursosModulos --> Strapi
CursosLecciones --> Strapi
ImportMD --> Markdown
ImportMD --> Strapi
Checkin --> Strapi
SyncReservas --> Reservas
Reservas --> ReservasSvc
IndexarQdrant --> Qdrant
Qdrant --> QdrantSvc
Audit --> Strapi
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [src/pages/api/operacion/asistencia/checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)
- [src/lib/curso-markdown-importer.mjs:1-260](file://src/lib/curso-markdown-importer.mjs#L1-L260)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)

## Componentes principales
- Autenticación de operador: sesión bcrypt + Redis, cookie `formacion_op_session`, roles base y editoriales derivados de `kh-governance-core.mjs`.
- Gestión curricular: programas, módulos y lecciones con validación, ordenamiento y publicación en Strapi.
- Importación Markdown: parseo estructurado a módulos, lecciones y bloques; modo dry-run y creación en lote.
- Asistencia: listado de ediciones, consolidación matrícula/concesión, confirmación de asistencia, notificaciones y eventos XAPI.
- Sincronización con reservas: token de seguridad, mapeo de oferta, disponibilidad y metadatos, actualización de estado en Strapi.
- Indexación Qdrant: construcción de chunks vectorizados, filtro por marca y recurso, búsqueda autorizada.
- Gobernanza y auditoría: roles editoriales, capacidades, estados de producción y registro de acciones editoriales.

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [src/lib/curso-markdown-importer.mjs:1-260](file://src/lib/curso-markdown-importer.mjs#L1-L260)
- [src/pages/api/operacion/asistencia/checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Vista general de la arquitectura
El flujo de operación editorial comienza con la sesión de operador y continúa hacia los núcleos de dominio y los servicios externos.

```mermaid
sequenceDiagram
participant UI as "Panel Operación"
participant Login as "POST /api/operacion/login"
participant Auth as "lib/auth.ts"
participant Redis as "Redis"
participant Strapi as "Strapi"
participant Governance as "kh-governance-core.mjs"
UI->>Login : Credenciales usuario/contraseña
Login->>Auth : verifyOperatorCredentials()
Auth->>Governance : normalizeEditorialRoles()
Auth->>Redis : createAdminSession(token)
Redis-->>Auth : ok
Auth-->>Login : OperatorSession
Login-->>UI : Cookie formacion_op_session
UI->>Strapi : CRUD programas/módulos/lecciones
UI->>Governance : Validar capacidades editoriales
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)

## Análisis detallado por componente

### Autenticación y sesiones de operador
La sesión de operador usa bcrypt o contraseña plana según configuración, almacena el token en Redis con TTL de 24 horas y emite la cookie `formacion_op_session`. `verifyOperatorCredentials` valida credenciales y construye `OperatorSession` con rol base, roles editoriales normalizados, marcas, programas y permiso de revisión de evidencias. `createAdminSession` y `getAdminSession` gestionan el ciclo de vida de la sesión. `logout` destruye la sesión y limpia la cookie.

```mermaid
flowchart TD
Start(["Inicio login"]) --> Validate["Validar usuario y contraseña"]
Validate --> Valid{"Credenciales válidas?"}
Valid --> |No| Error401["Devolver Unauthorized"]
Valid --> |Sí| CreateSession["Crear sesión en Redis"]
CreateSession --> SetCookie["Establecer cookie formacion_op_session"]
SetCookie --> Ok(["Ok con role"])
Error401 --> End(["Fin"])
Ok --> End
```

**Fuentes del diagrama**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/operacion/logout.ts:1-20](file://src/pages/api/operacion/logout.ts#L1-L20)

### Gestión de programas, módulos y lecciones
Los endpoints de cursos soportan crear, actualizar, reordenar y eliminar recursos curriculares. Cada acción valida el payload, resuelve el siguiente orden cuando es necesario, verifica unicidad de slug entre draft y published y publica en Strapi.

- Programa: acepta JSON o multipart/form-data con portada; valida tamaño y MIME; calcula publishStatus; verifica dueño del slug.
- Módulo: crea/actualiza/reordena dentro de un programa; valida payload y orden descendente.
- Lección: crea/actualiza/reordena dentro de un módulo; valida payload y orden ascendente; resuelve slug único.

```mermaid
classDiagram
class ProgramaEndpoint {
+POST action
+validateAndBuildProgramaPayload()
+strapiCreate()
+strapiUpdate()
+strapiDelete()
}
class ModuloEndpoint {
+POST action
+validateAndBuildModuloPayload()
+computeReorderSwap()
+strapiCreate()
+strapiUpdate()
+strapiDelete()
}
class LeccionEndpoint {
+POST action
+validateAndBuildLeccionPayload()
+computeReorderSwap()
+findLeccionSlugOwner()
+strapiCreate()
+strapiUpdate()
+strapiDelete()
}
ProgramaEndpoint --> Strapi : "persistencia"
ModuloEndpoint --> Strapi : "persistencia"
LeccionEndpoint --> Strapi : "persistencia"
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)

### Importación Markdown de cursos
El endpoint `/api/operacion/cursos/importar-md` valida sesión, parsea el Markdown usando `parseCourseMarkdown`, soporta dry-run y crea módulos, lecciones y bloques en Strapi. El parser reconoce títulos de módulo y lección, duración, preview gratis, texto enriquecido, checklist, video externo, referencia externa y quiz.

```mermaid
flowchart TD
Start(["POST importar-md"]) --> Auth["Validar sesión admin"]
Auth --> Parse["parseCourseMarkdown(markdown, programaSlug)"]
Parse --> DryRun{"dryRun?"}
DryRun --> |Sí| ReturnStats["Retornar stats y modulos"]
DryRun --> |No| CreateMods["Crear módulos en Strapi"]
CreateMods --> CreateLessons["Crear lecciones y bloques"]
CreateLessons --> Done(["Resultado creado"])
ReturnStats --> Done
```

**Fuentes del diagrama**
- [src/pages/api/operacion/cursos/importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [src/lib/curso-markdown-importer.mjs:1-260](file://src/lib/curso-markdown-importer.mjs#L1-L260)

**Fuentes de sección**
- [src/pages/api/operacion/cursos/importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [src/lib/curso-markdown-importer.mjs:1-260](file://src/lib/curso-markdown-importer.mjs#L1-L260)

### Asistencia y check-in
El endpoint de asistencia lista ediciones, consolida asistentes desde concesiones y matrículas, y permite confirmar asistencia por QR o código. Si la matrícula está revocada/expirada/pendiente de pago, rechaza. Si es primera confirmación, actualiza el campo de asistencia, envía notificación y emite evento XAPI. También maneja check-in directo sobre concesión y propaga la confirmación a la matrícula asociada.

```mermaid
sequenceDiagram
participant UI as "Panel Operación"
participant Checkin as "POST /api/operacion/asistencia/checkin"
participant Strapi as "Strapi"
participant Notificar as "notificarEventoFormacion"
participant XAPI as "emitLearningEvent"
UI->>Checkin : qrToken o codigo
Checkin->>Strapi : Buscar matrícula o concesión
Strapi-->>Checkin : Registro encontrado
Checkin->>Strapi : Actualizar asistencia_confirmada_at
Checkin->>Notificar : Enviar asistencia.confirmada
Checkin->>XAPI : Emitir verified_field_check
Checkin-->>UI : ok, alreadyChecked, registro
```

**Fuentes del diagrama**
- [src/pages/api/operacion/asistencia/checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)

**Fuentes de sección**
- [src/pages/api/operacion/asistencia/checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)

### Sincronización con reservas
El endpoint `/api/operacion/sync-reservas` requiere sesión de administrador o token `x-sync-token` comparado con `RESERVAS_SYNC_TOKEN`. Llama a `syncAllFormacionToReservas`, que construye payloads para `RESERVAS_API`, aplica readiness, mapea modalidad, origen, comisión y disponibilidad, y actualiza `sincronizado_reservas_at` en ediciones.

```mermaid
flowchart TD
Start(["POST sync-reservas"]) --> Auth["Validar admin o x-sync-token"]
Auth --> Sync["syncAllFormacionToReservas()"]
Sync --> BuildPayload["Construir payload con readiness y metadata"]
BuildPayload --> CallReservas["POST /api/admin/recursos/sync"]
CallReservas --> UpdateStrapi["Actualizar ediciones-cohortes"]
UpdateStrapi --> Result(["ok, action, slotsGenerados"])
```

**Fuentes del diagrama**
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)

**Fuentes de sección**
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)

### Indexación Qdrant
El endpoint `/api/operacion/qdrant/indexar` valida operador, filtra recursos por documentId, slug o todos publicados, aplica scope de marca y llama a `upsertResourceChunksToQdrant`. Este núcleo construye chunks vectorizados, asegura colección, inserta puntos y devuelve resultados por recurso.

```mermaid
flowchart TD
Start(["POST qdrant/indexar"]) --> RequireOp["requireOperator()"]
RequireOp --> Filter["Filtrar recursos (documentId/slug/allPublished)"]
Filter --> Scope["operatorMatchesResourceBrand()"]
Scope --> Upsert["upsertResourceChunksToQdrant()"]
Upsert --> Ensure["ensureQdrantCollection()"]
Ensure --> Insert["PUT points?wait=true"]
Insert --> Report(["indexedResources, totalUpserted"])
```

**Fuentes del diagrama**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)

**Fuentes de sección**
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)

### Gobernanza editorial y auditoría
`kh-governance-core.mjs` define roles editoriales, capacidades y estados de producción. `kh-governance-audit.ts` carga bundles editables, registra auditorías en `registros-editoriales` y lista entradas filtrando por operador y marca. Los permisos editoriales determinan qué acciones puede realizar cada rol sobre recursos y versiones.

```mermaid
classDiagram
class GovernanceCore {
+EDITORIAL_ROLES
+GOVERNANCE_CAPABILITIES
+ROLE_CAPABILITIES_MATRIX
+PRODUCTION_STATES
}
class GovernanceAudit {
+loadEditableResourceBundle()
+recordGovernanceAudit()
+listGovernanceAudit()
}
GovernanceAudit --> GovernanceCore : "usa roles y capacidades"
GovernanceAudit --> Strapi : "registros-editoriales"
```

**Fuentes del diagrama**
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

**Fuentes de sección**
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Análisis de dependencias
Las operaciones dependen de:
- `auth.ts` para sesión y roles editoriales.
- `kh-governance-core.mjs` para roles, capacidades y estados.
- `strapi` para persistencia de programas, módulos, lecciones, registros editoriales, ediciones, concesiones y matrículas.
- `redis` para sesiones de operador.
- `reservas-sync.ts` para integración con Reservas.
- `kh-rag-qdrant.ts` para indexación y búsqueda vectorizada.

```mermaid
graph LR
Auth["auth.ts"] --> Governance["kh-governance-core.mjs"]
Auth --> Redis["Redis"]
Cursos["cursos/*.ts"] --> Strapi["Strapi"]
ImportMD["importar-md.ts"] --> Markdown["curso-markdown-importer.mjs"]
ImportMD --> Strapi
Checkin["checkin.ts"] --> Strapi
SyncReservas["sync-reservas.ts"] --> Reservas["reservas-sync.ts"]
Reservas --> ReservasSvc["Reservas API"]
IndexarQdrant["qdrant/indexar.ts"] --> Qdrant["kh-rag-qdrant.ts"]
Qdrant --> QdrantSvc["Qdrant"]
```

**Fuentes del diagrama**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/pages/api/operacion/cursos/programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [src/pages/api/operacion/cursos/modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [src/pages/api/operacion/cursos/lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [src/pages/api/operacion/cursos/importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [src/lib/curso-markdown-importer.mjs:1-260](file://src/lib/curso-markdown-importer.mjs#L1-L260)
- [src/pages/api/operacion/asistencia/checkin.ts:1-319](file://src/pages/api/operacion/asistencia/checkin.ts#L1-L319)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)

## Consideraciones de rendimiento
- Las operaciones de importación Markdown crean múltiples documentos en Strapi; usar dry-run primero reduce riesgo y permite validar estructura antes de escribir.
- El check-in actualiza Strapi, envía notificaciones y emite eventos XAPI; evitar llamadas duplicadas mediante `alreadyChecked`.
- La sincronización con reservas incluye timeouts y mapeo de disponibilidad; fallas parciales no bloquean el flujo completo si se manejan errores por recurso.
- La indexación Qdrant asegura colección e inserta puntos con `wait=true`; agrupar por recurso mejora trazabilidad y diagnóstico.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

- Errores de importación Markdown:
  - Verificar que el contenido no esté vacío y que los títulos de módulo y lección no estén vacíos.
  - Revisar mensajes de error devueltos por `parseCourseMarkdown` y usar dry-run para inspeccionar `stats` y `modulos`.
  - Confirmar que `programaDocumentId` exista en Strapi y que el slug generado no colisione con otro recurso.

- Índices Qdrant desactualizados:
  - Ejecutar `POST /api/operacion/qdrant/indexar` con `recursoDocumentId` o `recursoSlug` para un recurso específico, o con `allPublished` para todos.
  - Inspeccionar `results[].error` y verificar `ensureQdrantCollection()` y `upsertResourceChunksToQdrant()`.
  - Asegurar que `QDRANT_URL`, `QDRANT_COLLECTION` y `QDRANT_API_KEY` estén configurados correctamente.

- Sincronización fallida con reservas:
  - Validar que `RESERVAS_SYNC_TOKEN` coincida con `x-sync-token` o que exista sesión de administrador.
  - Comprobar `RESERVAS_API_URL` y `RESERVAS_PUBLIC_URL`; revisar errores HTTP y mensajes de `syncRecursoToReservas`.
  - Verificar que `recursoSlug` se resuelva y que `readiness.eligible` sea correcto; revisar `metadata` y campos de disponibilidad.

- Permisos editoriales insuficientes:
  - Confirmar que `OPERADORES_JSON_B64` o `OPERADORES_JSON` incluyan `editorialRole`/`editorialRoles` válidos.
  - Usar `normalizeEditorialRoles` y `deriveBaseRoleFromEditorialRoles` para calcular el rol efectivo.
  - Revisar `ROLE_CAPABILITIES_MATRIX` y `GOVERNANCE_CAPABILITIES` para la acción requerida.

- Auditoría editorial:
  - Usar `recordGovernanceAudit` para registrar cambios y `listGovernanceAudit` para consultar con filtros por recurso, marca y acción.
  - Verificar que `operatorMatchesResourceBrand` permita ver entradas según la sesión del operador.

**Fuentes de sección**
- [src/pages/api/operacion/cursos/importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [src/lib/curso-markdown-importer.mjs:1-260](file://src/lib/curso-markdown-importer.mjs#L1-L260)
- [src/pages/api/operacion/qdrant/indexar.ts:1-81](file://src/pages/api/operacion/qdrant/indexar.ts#L1-L81)
- [src/lib/kh-rag-qdrant.ts:1-234](file://src/lib/kh-rag-qdrant.ts#L1-L234)
- [src/pages/api/operacion/sync-reservas.ts:1-36](file://src/pages/api/operacion/sync-reservas.ts#L1-L36)
- [src/lib/reservas-sync.ts:1-260](file://src/lib/reservas-sync.ts#L1-L260)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/kh-governance-core.mjs:1-200](file://src/lib/kh-governance-core.mjs#L1-L200)
- [src/lib/kh-governance-audit.ts:1-87](file://src/lib/kh-governance-audit.ts#L1-L87)

## Conclusión
El panel de operación editorial y administrativa integra autenticación segura, gestión curricular robusta, importación estructurada, asistencia verificada, sincronización con reservas e indexación vectorizada. La gobernanza editorial centraliza roles, capacidades y auditoría, mientras que las integraciones externas están protegidas por tokens y límites temporales. Para operaciones críticas, usar dry-run, revisar errores específicos y mantener configuraciones de entorno correctas garantiza estabilidad y trazabilidad.

[Esta sección resume hallazgos sin analizar archivos específicos]