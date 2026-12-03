# Portafolio, proyectos personales y hitos acumulativos

<cite>
**Archivos referenciados en este documento**
- [proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts)
- [colecciones.ts](file://src/pages/api/mi-biblioteca/colecciones.ts)
- [kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [kh-collections-core.mjs](file://src/lib/kh-collections-core.mjs)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [schema.json de proyecto-usuario](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [schema.json de hito-proyecto](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json)
- [schema.json de coleccion-usuario](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json)
- [proyectos.astro](file://src/pages/mi-aprendizaje/proyectos.astro)
- [portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe el modelo de portafolio personal del sistema de formación: cómo un estudiante crea y edita su `proyecto-usuario`, cómo los `hito-proyecto` registran evidencia acumulativa de aplicación real, cómo las colecciones de usuario consolidan recursos adquiridos, licencias institucionales, eventos y hitos en `Mi espacio de conocimiento`, y cómo se exponen las operaciones CRUD mediante `/api/mi-aprendizaje/proyectos` y `/api/mi-biblioteca/colecciones`.

El sistema opera como dos entornos separados: un BFF Astro 7 que sirve el portal y una instancia Strapi 5 sobre PostgreSQL. Los archivos privados no tienen URL pública directa; solo son accesibles a través de endpoints del BFF con control de acceso. Las identidades de estudiante y las sesiones de portal se resuelven antes de autorizar cualquier operación sobre proyectos, hitos o colecciones.

## Estructura del proyecto

La funcionalidad analizada reside principalmente en tres capas:

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Modelo de dominio | Estados, validaciones, serialización, reglas LTEM y recomendaciones | `src/lib/kh-projects-core.mjs` y `src/lib/kh-collections-core.mjs` |
| Controladores API | Autenticación, titularidad, llamadas a Strapi y respuestas JSON | `src/pages/api/mi-aprendizaje/proyectos.ts` y `src/pages/api/mi-biblioteca/colecciones.ts` |
| Persistencia Strapi | Content-types `proyecto-usuario`, `hito-proyecto` y `coleccion-usuario` | `strapi/src/api/*/content-types/*/schema.json` |
| Interfaz de usuario | Formularios, tablero LTEM, gestión de hitos y privacidad | `src/pages/mi-aprendizaje/proyectos.astro` y `src/pages/portafolio/index.astro` |

```mermaid
graph TB
Usuario["Estudiante"] --> PortalAstro["Portal Astro SSR"]
PortalAstro --> ApiProyectos["API /mi-aprendizaje/proyectos"]
PortalAstro --> ApiColecciones["API /mi-biblioteca/colecciones"]
ApiProyectos --> CoreProyectos["kh-projects-core.mjs"]
ApiColecciones --> CoreColecciones["kh-collections-core.mjs"]
CoreProyectos --> StrapiProyectos["Strapi proyectos-usuario"]
CoreProyectos --> StrapiHitos["Strapi hitos-proyecto"]
CoreColecciones --> StrapiColecciones["Strapi colecciones-usuario"]
StrapiProyectos --> BaseDatos["PostgreSQL"]
StrapiHitos --> BaseDatos
StrapiColecciones --> BaseDatos
```

**Fuentes del diagrama**
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

**Fuentes de sección**
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [proyecto-usuario schema.json:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [hito-proyecto schema.json:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)
- [coleccion-usuario schema.json:1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)

## Componentes principales

### Proyecto de usuario

`proyecto-usuario` es el contenedor editable por el estudiante. Representa un proyecto aplicado vinculado a un recurso, matrícula, hitos y entregas prácticas. El código genera un código único `PRY-YYYY-SUFFIX`, valida título, descripción, dominio, estado, fecha de inicio, ventana de seguimiento e impacto, y expone estados `borrador`, `activo`, `en_pausa`, `completado` y `archivado`.

Las relaciones más relevantes son:

| Relación | Dirección | Propósito |
|---|---|---|
| `estudiante` | Muchos a uno | Titular del proyecto |
| `recurso` | Muchos a uno | Recurso base del catálogo |
| `matricula` | Muchos a uno | Programa institucional asociado |
| `hitos` | Uno a muchos | Hitos acumulativos del proyecto |
| `entregas` | Uno a muchos | Evidencias prácticas vinculadas |

**Fuentes de sección**
- [proyecto-usuario schema.json:1-101](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L1-L101)
- [kh-projects-core.mjs:37-141](file://src/lib/kh-projects-core.mjs#L37-L141)
- [kh-projects-core.mjs:296-356](file://src/lib/kh-projects-core.mjs#L296-L356)

### Hito de proyecto

`hito-proyecto` es la evidencia acumulativa dentro de un proyecto. Cada hito tiene código único `HIT-YYYY-SUFFIX`, orden, estado `pendiente`, `en_progreso` o `completado`, día objetivo, origen de aplicación, referencia externa y notas de avance. Cuando el estado cambia a `completado`, se registra automáticamente la marca temporal de completado.

Los hitos alimentan el progreso del proyecto y las ventanas de transferencia a 30, 60 y 90 días.

**Fuentes de sección**
- [hito-proyecto schema.json:1-84](file://strapi/src/api/hito-proyecto/content-types/hito-proyecto/schema.json#L1-L84)
- [kh-projects-core.mjs:143-192](file://src/lib/kh-projects-core.mjs#L143-L192)
- [kh-projects-core.mjs:286-294](file://src/lib/kh-projects-core.mjs#L286-L294)

### Colección de usuario

`coleccion-usuario` agrupa recursos adquiridos por el estudiante. Incluye nombre, slug, descripción, campo `es_favoritos`, `subject_key`, orden y relación muchos a muchos con `recurso-conocimiento`. La colección `favoritos` se crea automáticamente si no existe y no puede eliminarse.

**Fuentes de sección**
- [coleccion-usuario schema.json:1-49](file://strapi/src/api/coleccion-usuario/content-types/coleccion-usuario/schema.json#L1-L49)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)

## Vista general de la arquitectura

El flujo comienza con la sesión del portal. Si no hay sesión válida, la respuesta es `401 auth_required`. Después, la identidad del estudiante se resuelve mediante `subject_key` y `estudianteDocumentId`. Las operaciones posteriores verifican titularidad antes de modificar datos.

```mermaid
sequenceDiagram
participant Navegador as "Navegador"
participant Astro as "BFF Astro"
participant API as "Controlador API"
participant Dominio as "Core de dominio"
participant Strapi as "Strapi"
participant BD as "PostgreSQL"
Navegador->>Astro : Petición GET o POST
Astro->>API : Sesión y cuerpo JSON
API->>API : getPortalSession()
API->>API : resolveStudentIdentity()
API->>Dominio : validateProjectInput() o validateCollectionName()
Dominio-->>API : Objeto validado o error
API->>Strapi : strapiCreate / strapiUpdate / strapiFetch
Strapi->>BD : Consulta o escritura
BD-->>Strapi : Datos persistentes
Strapi-->>API : Respuesta Strapi
API-->>Navegador : JSON ok, error o estado HTTP
```

**Fuentes del diagrama**
- [proyectos.ts:46-95](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L95)
- [proyectos.ts:97-187](file://src/pages/api/mi-aprendizaje/proyectos.ts#L97-L187)
- [colecciones.ts:86-121](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L121)
- [colecciones.ts:123-201](file://src/pages/api/mi-biblioteca/colecciones.ts#L123-L201)

## Análisis detallado por componente

### Operaciones de `/api/mi-aprendizaje/proyectos`

El endpoint acepta `GET` para cargar el espacio de aprendizaje y `POST` para acciones internas. Las acciones soportadas son:

| Acción | Método | Validación principal | Estado de éxito | Errores comunes |
|---|---|---|---|---|
| Cargar proyectos | `GET` | Sesión válida | `200` | `401 auth_required` |
| Crear proyecto | `POST` | `create_project` | `200` | `400`, `404`, `403` |
| Actualizar proyecto | `POST` | `update_project` | `200` | `400`, `403` |
| Agregar hito | `POST` | `add_milestone` | `200` | `400`, `404` |
| Actualizar hito | `POST` | `update_milestone` | `200` | `400`, `404` |
| Registrar seguimiento | `POST` | `record_followup` | `200` | `400` |
| Eliminar proyecto | `POST` | `delete_project` | `200` | `409`, `403` |

#### Flujo de creación de proyecto

```mermaid
flowchart TD
Inicio["POST /api/mi-aprendizaje/proyectos<br/>action=create_project"] --> Sesion["Validar sesión del portal"]
Sesion --> Identidad["Resolver identidad del estudiante"]
Identidad --> Input["validateProjectInput()"]
Input --> InputOk{"¿Entrada válida?"}
InputOk --> |No| Error400["Respuesta 400 con error de validación"]
InputOk --> |Si| Recurso["Buscar recurso publicado por slug o documentId"]
Recurso --> Matricula["Validar matrícula si se envía"]
Matricula --> Crear["strapiCreate('proyectos-usuario')"]
Crear --> HitosIniciales["Crear hitos iniciales con validateMilestoneInput()"]
HitosIniciales --> Evento["emitLearningEvent('attempted')"]
Evento --> Respuesta["Devolver proyecto serializado"]
```

**Fuentes del diagrama**
- [proyectos.ts:72-187](file://src/pages/api/mi-aprendizaje/proyectos.ts#L72-L187)
- [kh-projects-core.mjs:77-141](file://src/lib/kh-projects-core.mjs#L77-L141)
- [kh-projects-core.mjs:143-192](file://src/lib/kh-projects-core.mjs#L143-L192)

#### Asociación de hitos

Un hito puede agregarse al crear el proyecto o después mediante `add_milestone`. Al actualizarlo con `update_milestone`, el sistema verifica que el `hitoDocumentId` pertenezca al proyecto cargado. Si el hito no está presente en la lista local del proyecto, devuelve `404` indicando que el hito no pertenece a ese proyecto.

Cuando un hito pasa a `completado`, se emite un evento xAPI con verbo `completed` y tipo `hito-proyecto`.

**Fuentes de sección**
- [proyectos.ts:243-309](file://src/pages/api/mi-aprendizaje/proyectos.ts#L243-L309)
- [kh-projects-core.mjs:143-192](file://src/lib/kh-projects-core.mjs#L143-L192)

#### Filtrado por programa

El listado completo se obtiene mediante `loadUserProjectsWorkspace`, que carga proyectos, dashboard LTEM, recomendaciones y elementos de biblioteca. El filtrado por programa se realiza desde el lado del cliente o desde el workspace; el endpoint expone `subjectKey`, `proyectos`, `ltemDashboard` y `recomendaciones`.

La página `mi-aprendizaje/proyectos.astro` renderiza el formulario de creación, el listado de proyectos activos, los hitos, las ventanas de seguimiento y los controles de privacidad.

**Fuentes de sección**
- [proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)
- [proyectos.astro:1-479](file://src/pages/mi-aprendizaje/proyectos.astro#L1-L479)

#### Eliminación y protección de evidencias aprobadas

La eliminación de un proyecto requiere que no existan entregas aprobadas. Si hay entregas con `estado_revision === 'aprobada'`, la operación devuelve `409` y sugiere archivar el proyecto en su lugar. Antes de eliminar el proyecto, también se intentan eliminar sus hitos asociados.

**Fuentes de sección**
- [proyectos.ts:356-376](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L376)

### Operaciones de `/api/mi-biblioteca/colecciones`

El endpoint expone `GET` para listar colecciones y `POST` para acciones internas. Las acciones soportadas son:

| Acción | Método | Validación principal | Estado de éxito | Errores comunes |
|---|---|---|---|---|
| Listar colecciones | `GET` | Sesión válida | `200` | `401` |
| Alternar favorito | `POST` | `toggle_favorite` | `200` | `400`, `404` |
| Crear colección | `POST` | `create_collection` | `200` | `400`, `409` |
| Agregar recurso | `POST` | `add_resource` | `200` | `400`, `403`, `404` |
| Quitar recurso | `POST` | `remove_resource` | `200` | `400`, `403`, `404` |
| Eliminar colección | `POST` | `delete_collection` | `200` | `400`, `403`, `404` |

#### Flujo de creación de colección

```mermaid
flowchart TD
Inicio["POST /api/mi-biblioteca/colecciones<br/>action=create_collection"] --> Sesion["Validar sesión del portal"]
Sesion --> Identidad["resolveSessionIdentity()"]
Identidad --> Nombre["validateCollectionName(nombre)"]
Nombre --> NombreOk{"¿Nombre válido?"}
NombreOk --> |No| Error400["Respuesta 400 invalid_collection_name"]
NombreOk --> |Si| Duplicado["Buscar slug existente"]
Duplicado --> DuplicadoOk{"¿Ya existe?"}
DuplicadoOk --> |Si| Error409["Respuesta 409 duplicate_collection"]
DuplicadoOk --> |No| Crear["strapiCreate('colecciones-usuario')"]
Crear --> Listar["fetchUserCollections(subjectKey)"]
Listar --> Respuesta["Devolver colecciones actualizadas"]
```

**Fuentes del diagrama**
- [colecciones.ts:173-201](file://src/pages/api/mi-biblioteca/colecciones.ts#L173-L201)
- [kh-collections-core.mjs:19-29](file://src/lib/kh-collections-core.mjs#L19-L29)

#### Validación de titularidad

Las operaciones `add_resource`, `remove_resource` y `delete_collection` aplican `validateCollectionOwnership(collection, subjectKey)`. Si el `subject_key` de la colección no coincide con el sujeto autenticado, la respuesta es `403 forbidden`.

La colección `favoritos` no puede eliminarse. Su slug es `favoritos` y su nombre reservado es `Favoritos`.

**Fuentes de sección**
- [colecciones.ts:204-260](file://src/pages/api/mi-biblioteca/colecciones.ts#L204-L260)
- [kh-collections-core.mjs:31-34](file://src/lib/kh-collections-core.mjs#L31-L34)

#### Consolidación de recursos, licencias, eventos y hitos

Las colecciones consolidan recursos adquiridos mediante la relación muchos a muchos con `recurso-conocimiento`. El endpoint `GET` devuelve:

- `subjectKey`
- `favoritesSlug`
- `colecciones`
- `favoriteSlugs`
- `savedResourceSlugs`

Las licencias institucionales, eventos y hitos se consolidan en el espacio de aprendizaje a través del workspace de proyectos y del dashboard LTEM. El portafolio abierto muestra únicamente evidencias aprobadas con consentimiento público.

**Fuentes de sección**
- [colecciones.ts:41-49](file://src/pages/api/mi-biblioteca/colecciones.ts#L41-L49)
- [colecciones.ts:86-121](file://src/pages/api/mi-biblioteca/colecciones.ts#L86-L121)
- [kh-projects-core.mjs:362-452](file://src/lib/kh-projects-core.mjs#L362-L452)

### Privacidad y exportación del portafolio

El portafolio público se construye desde `entregas-practicas` con `estado_revision === 'aprobada'` y privacidad `compartible_anonimizada` o `publicable_autorizada`. La función `projectPublicPortfolioCard` filtra campos sensibles y construye una tarjeta visible sin exponer correo electrónico ni datos internos.

Los niveles de privacidad son:

| Nivel | Significado | Archivo público | Autor visible |
|---|---|---|---|
| `privada_titular` | Solo titular y revisores autorizados | No | No aplica |
| `compartible_anonimizada` | Portafolio anónimo | No | Aprendiz del Hub (anónimo) |
| `publicable_autorizada` | Portafolio con atribución | Sí, vía endpoint ACL | Alias público o primer nombre |

La revocación inmediata vuelve a ocultar la entrega del portafolio público.

**Fuentes de sección**
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)
- [portafolio/index.astro:1-102](file://src/pages/portafolio/index.astro#L1-L102)

## Análisis de dependencias

```mermaid
classDiagram
class ProyectosApi {
+GET(request)
+POST(request)
-fetchOwnedProject(documentId, subjectKey)
}
class ColeccionesApi {
+GET(request)
+POST(request)
-resolveSessionIdentity(session)
-fetchUserCollections(subjectKey)
}
class KhProjectsCore {
+validateProjectInput(input)
+validateMilestoneInput(input)
+validateFollowupCheckInput(input, allowedDays)
+serializeUserProject(proyecto, now)
+buildLtemDashboardSummary(data)
+buildNextStepRecommendations(data)
}
class KhCollectionsCore {
+validateCollectionName(rawName)
+validateCollectionOwnership(collection, subjectKey)
+serializeUserCollection(collection)
}
class KhPortfolioCore {
+validatePortfolioConsentUpdate(data)
+isEntregaPublicPortfolioEligible(entrega)
+projectPublicPortfolioCard(entrega)
}
ProyectosApi --> KhProjectsCore : "usa"
ColeccionesApi --> KhCollectionsCore : "usa"
PortafolioAstro --> KhPortfolioCore : "usa"
```

**Fuentes del diagrama**
- [proyectos.ts:1-383](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L383)
- [colecciones.ts:1-268](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L268)
- [kh-projects-core.mjs:1-577](file://src/lib/kh-projects-core.mjs#L1-L577)
- [kh-collections-core.mjs:1-56](file://src/lib/kh-collections-core.mjs#L1-L56)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)

Las dependencias directas incluyen:

- `portal-auth` para sesión y token.
- `strapi` para `strapiCreate`, `strapiUpdate`, `strapiDelete`, `strapiFetch` y `strapiFetchOne`.
- `kh-xapi` para emitir eventos de aprendizaje.
- `kh-projects-loader` para resolver identidad y workspace.
- `kh-collections-core` para nombres, slugs y titularidad de colecciones.
- `kh-portfolio-core` para privacidad, consentimiento y tarjetas públicas.

**Fuentes de sección**
- [proyectos.ts:1-16](file://src/pages/api/mi-aprendizaje/proyectos.ts#L1-L16)
- [colecciones.ts:1-11](file://src/pages/api/mi-biblioteca/colecciones.ts#L1-L11)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación limitada a 50 elementos en colecciones y 1 elemento cuando se busca un recurso por slug o documentId.
- La serialización de proyectos ordena los hitos por `orden` antes de devolverlos.
- Las ventanas de seguimiento se calculan por día y limitan los chequeos a un mapa interno para evitar búsquedas lineales repetidas.
- Las recomendaciones siguientes están acotadas a un máximo configurable, con valor predeterminado de tres elementos.
- Las respuestas API establecen `Cache-Control: private, no-store` para evitar caché compartido entre usuarios.

[No se requieren fuentes porque esta sección ofrece orientación general]

## Guía de solución de problemas

### Error por identidad incorrecta

Si `resolveStudentIdentity` no encuentra `subjectKey` o `estudianteDocumentId`, la API responde con `404` y mensaje `No se encontró identidad verificada del estudiante.` En colecciones, si no se resuelve `subjectKey`, la respuesta es `400 identity_unavailable`.

**Fuentes de sección**
- [proyectos.ts:88-95](file://src/pages/api/mi-aprendizaje/proyectos.ts#L88-L95)
- [colecciones.ts:141-145](file://src/pages/api/mi-biblioteca/colecciones.ts#L141-L145)

### Error por hito huérfano

Al actualizar un hito, el controlador busca el `hitoDocumentId` dentro de `proyecto.hitos`. Si no lo encuentra, devuelve `404` con mensaje `El hito no pertenece a este proyecto.` Esto protege contra modificaciones cruzadas entre proyectos.

**Fuentes de sección**
- [proyectos.ts:266-274](file://src/pages/api/mi-aprendizaje/proyectos.ts#L266-L274)

### Error por titularidad incorrecta

`validateProjectOwnership` compara `proyecto.subject_key` con el `subjectKey` de la sesión. Si no coinciden, la respuesta es `403` con mensaje `No tienes permiso para consultar o modificar este proyecto.`

En colecciones, `validateCollectionOwnership` aplica la misma regla sobre `collection.subject_key`.

**Fuentes de sección**
- [proyectos.ts:28-44](file://src/pages/api/mi-aprendizaje/proyectos.ts#L28-L44)
- [kh-projects-core.mjs:71-75](file://src/lib/kh-projects-core.mjs#L71-L75)
- [colecciones.ts:218-219](file://src/pages/api/mi-biblioteca/colecciones.ts#L218-L219)
- [kh-collections-core.mjs:31-34](file://src/lib/kh-collections-core.mjs#L31-L34)

### Error por duplicado de colección

Si ya existe una colección con el mismo slug normalizado, la respuesta es `409 duplicate_collection`.

**Fuentes de sección**
- [colecciones.ts:179-188](file://src/pages/api/mi-biblioteca/colecciones.ts#L179-L188)

### Error por eliminación de proyecto con evidencias aprobadas

Si el proyecto tiene entregas con `estado_revision === 'aprobada'`, la respuesta es `409` y el mensaje indica que no se puede eliminar el proyecto; se recomienda archivarlo.

**Fuentes de sección**
- [proyectos.ts:356-368](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L368)

### Pruebas unitarias relacionadas

Las pruebas cubren validación de proyectos, hitos, ventanas de seguimiento, dashboard LTEM, recomendaciones, privacidad revocable, revisión entre pares y limpieza de PII en eventos xAPI.

**Fuentes de sección**
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:29-117](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L29-L117)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:119-237](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L119-L237)

## Conclusión

El portafolio personal se basa en tres ejes:

1. `proyecto-usuario` como contenedor editable por el estudiante, con dominio, estado, ventana de seguimiento e impacto.
2. `hito-proyecto` como evidencia acumulativa vinculada al proyecto, con orden, estado, día objetivo y origen de aplicación.
3. `coleccion-usuario` como agrupación privada de recursos, con favoritos protegidos y titularidad basada en `subject_key`.

Las APIs exponen operaciones claras con validación estricta, verificación de identidad y protección contra hitos huérfanos o titularidad incorrecta. El portafolio público respeta consentimiento revocable y nunca expone archivos privados directamente. El modelo está diseñado para escalar sin mezclar participación teórica con desempeño observable ni transferencia real.

[No se requieren fuentes porque esta sección resume sin analizar archivos específicos]

## Apéndices

### Ejemplo conceptual de creación de proyecto

```mermaid
flowchart LR
Formulario["Formulario mi-aprendizaje/proyectos.astro"] --> Payload["action=create_project<br/>titulo, dominio, seguimientoPreset, recursoSlug, descripcion, hitos"]
Payload --> API["POST /api/mi-aprendizaje/proyectos"]
API --> Validacion["validateProjectInput()"]
Validacion --> Persistencia["strapiCreate('proyectos-usuario')"]
Persistencia --> Hitos["strapiCreate('hitos-proyecto')"]
Hitos --> Evento["emitLearningEvent('attempted')"]
Evento --> Respuesta["proyecto serializado"]
```

**Fuentes del diagrama**
- [proyectos.astro:372-400](file://src/pages/mi-aprendizaje/proyectos.astro#L372-L400)
- [proyectos.ts:97-187](file://src/pages/api/mi-aprendizaje/proyectos.ts#L97-L187)

### Ejemplo conceptual de asociación de hitos

```mermaid
flowchart LR
UI["Selector de estado del hito"] --> API["POST /api/mi-aprendizaje/proyectos<br/>action=update_milestone"]
API --> Busqueda["Buscar hitoDocumentId en proyecto.hitos"]
Busqueda --> Validacion["validateMilestoneInput()"]
Validacion --> Actualizacion["strapiUpdate('hitos-proyecto')"]
Actualizacion --> Evento["emitLearningEvent('completed') si estado=completado"]
Evento --> Respuesta["proyecto reloaded"]
```

**Fuentes del diagrama**
- [proyectos.astro:422-437](file://src/pages/mi-aprendizaje/proyectos.astro#L422-L437)
- [proyectos.ts:266-309](file://src/pages/api/mi-aprendizaje/proyectos.ts#L266-L309)

### Ejemplo conceptual de filtrado por programa

El endpoint `GET /api/mi-aprendizaje/proyectos` devuelve `subjectKey`, `proyectos`, `ltemDashboard` y `recomendaciones`. El filtrado por programa puede realizarse desde el workspace cargado por `loadUserProjectsWorkspace` o desde la interfaz que consume estos campos.

**Fuentes de sección**
- [proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)

### Resumen de errores por identidad o hito huérfano

| Escenario | Código | Mensaje esperado | Origen |
|---|---|---|---|
| Sin sesión | `401` | `auth_required` | `proyectos.ts`, `colecciones.ts` |
| Identidad no resoluble | `404` | `No se encontró identidad verificada del estudiante.` | `proyectos.ts` |
| Identidad sin subject_key | `400` | `identity_unavailable` | `colecciones.ts` |
| Hito no pertenece al proyecto | `404` | `El hito no pertenece a este proyecto.` | `proyectos.ts` |
| Titularidad incorrecta | `403` | `No tienes permiso para consultar o modificar este proyecto.` | `proyectos.ts` |
| Colección ajena | `403` | `forbidden` | `colecciones.ts` |
| Colección duplicada | `409` | `duplicate_collection` | `colecciones.ts` |
| Proyecto con evidencias aprobadas | `409` | `No se puede eliminar un proyecto con evidencias ya aprobadas; puedes archivarlo en su lugar.` | `proyectos.ts` |

**Fuentes de sección**
- [proyectos.ts:28-44](file://src/pages/api/mi-aprendizaje/proyectos.ts#L28-L44)
- [proyectos.ts:88-95](file://src/pages/api/mi-aprendizaje/proyectos.ts#L88-L95)
- [proyectos.ts:266-274](file://src/pages/api/mi-aprendizaje/proyectos.ts#L266-L274)
- [proyectos.ts:356-368](file://src/pages/api/mi-aprendizaje/proyectos.ts#L356-L368)
- [colecciones.ts:141-145](file://src/pages/api/mi-biblioteca/colecciones.ts#L141-L145)
- [colecciones.ts:179-188](file://src/pages/api/mi-biblioteca/colecciones.ts#L179-L188)
- [colecciones.ts:218-219](file://src/pages/api/mi-biblioteca/colecciones.ts#L218-L219)