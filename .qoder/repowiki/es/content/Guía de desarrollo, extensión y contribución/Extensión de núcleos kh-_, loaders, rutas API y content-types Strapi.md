# Extensión de núcleos kh-*, loaders, rutas API y content-types Strapi

<cite>
**Archivos referenciados en este documento**
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [kh-catalog-core.d.mts](file://src/lib/kh-catalog-core.d.mts)
- [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [strapi.ts](file://src/lib/strapi.ts)
- [auth.ts](file://src/lib/auth.ts)
- [operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [index.ts (API operacion/recursos)](file://src/pages/api/operacion/recursos/index.ts)
- [schema.json recurso-conocimiento](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
- [lifecycles.ts recurso-conocimiento](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts)
- [schema.json version-recurso](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json)
- [lifecycles.ts version-recurso](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts)
- [schema.json concesion-acceso](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [lifecycles.ts concesion-acceso](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [schema.json evento-inbox](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json)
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

Este documento explica cómo extender el sistema de formación mediante cuatro mecanismos complementarios:

- Núcleos de dominio `kh-*` implementados como módulos ESM `.mjs` con declaraciones de tipos manuales `.d.mts`.
- Archivos loader TypeScript que consumen Strapi y proyectan datos hacia páginas y APIs.
- Rutas API bajo `src/pages/api`, protegidas por autenticación de operador y validación estricta.
- Content-types de Strapi con esquema, lifecycles, controller, route y service.

El sistema tiene dos entornos separados: un BFF Astro 7 en servidor y un Strapi 5 sobre PostgreSQL. No deben describirse como una única aplicación. Node 26 es un requisito declarado. Las pruebas se ejecutan con `npm test`, que invoca el runner nativo de Node sobre los archivos `.test.mjs`.

La convención central es clara: los núcleos `kh-*` no pasan por compilación TypeScript. El contrato público se define manualmente en el archivo `.d.mts` correspondiente. Los archivos `.ts` de glue importan el módulo `.mjs` y añaden tipado local, orquestación o integración con Strapi.

## Estructura del proyecto

```mermaid
graph TB
subgraph "BFF Astro"
Pages["Rutas API<br/>src/pages/api"]
Libs["Núcleos kh-*<br/>src/lib/*.mjs"]
Glue["Glue TypeScript<br/>src/lib/*.ts"]
StrapiClient["Cliente Strapi<br/>src/lib/strapi.ts"]
end
subgraph "Strapi 5"
Schema["Content-types<br/>strapi/src/api/*/content-types"]
Lifecycles["Lifecycles<br/>strapi/src/api/*/content-types/*/lifecycles.ts"]
Controllers["Controllers<br/>strapi/src/api/*/controllers"]
Services["Services<br/>strapi/src/api/*/services"]
end
Pages --> Glue
Glue --> Libs
Glue --> StrapiClient
StrapiClient --> Schema
Lifecycles --> Schema
Controllers --> Services
```

**Fuentes del diagrama**
- [index.ts (API operacion/recursos):1-30](file://src/pages/api/operacion/recursos/index.ts#L1-L30)
- [kh-catalog-loader.ts:1-10](file://src/lib/kh-catalog-loader.ts#L1-L10)
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)
- [schema.json recurso-conocimiento:1-15](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L15)

### Convención canonical de `src/lib`

| Elemento | Propósito | Ejemplo |
|---|---|---|
| Núcleo de dominio ESM | Lógica pura sin dependencia directa de Strapi ni de Astro | `kh-catalog-core.mjs` |
| Declaración de tipos manual | Contrato público para TypeScript | `kh-catalog-core.d.mts` |
| Loader TypeScript | Orquesta llamadas a Strapi y proyecta datos | `kh-catalog-loader.ts` |
| Cliente Strapi | HTTP tipado con token, timeouts y errores | `strapi.ts` |
| Autenticación de operador | Sesión Redis, roles editoriales y cookie | `auth.ts` |

Los 33 pares `.mjs` + `.d.mts` forman el núcleo inmutable. Los 20 archivos `.ts` de glue son capa de adaptación. No existe build de TypeScript sobre los `.mjs`.

**Fuentes de sección**
- [kh-catalog-core.mjs:1-10](file://src/lib/kh-catalog-core.mjs#L1-L10)
- [kh-catalog-core.d.mts:1-32](file://src/lib/kh-catalog-core.d.mts#L1-L32)
- [kh-catalog-loader.ts:1-10](file://src/lib/kh-catalog-loader.ts#L1-L10)

## Componentes principales

### Núcleo de catálogo `kh-catalog-core`

El núcleo expone etiquetas canónicas, clasificación de presentación, proyección pública de recursos, construcción de facetas y filtrado de catálogo.

```mermaid
classDiagram
class KhCatalogCore {
+RESOURCE_TYPE_LABELS
+DELIVERY_MODALITY_LABELS
+LICENSE_LABELS
+MATURITY_LABELS
+VERSION_SCOPE_LABELS
+GRANT_ORIGIN_LABELS
+AVAILABILITY_LABELS
+ACCESS_CONDITION_LABELS
+MOMENTO_LABELS
+CONTEXTO_LABELS
+AYUDA_LABELS
+classifyResourcePresentation(tipoRecurso) string
+projectPublicResource(input) Record
+buildCatalogFacets(items) Record
+filterPublicResources(items, query) Array
}
```

**Fuentes del diagrama**
- [kh-catalog-core.mjs:5-17](file://src/lib/kh-catalog-core.mjs#L5-L17)
- [kh-catalog-core.mjs:107-112](file://src/lib/kh-catalog-core.mjs#L107-L112)
- [kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [kh-catalog-core.mjs:371-404](file://src/lib/kh-catalog-core.mjs#L371-L404)
- [kh-catalog-core.mjs:409-452](file://src/lib/kh-catalog-core.mjs#L409-L452)

La función `projectPublicResource` transforma datos crudos de Strapi en un contrato público seguro. Filtra preventas, calcula disponibilidad visible, determina condición de acceso, construye ofertas mapeadas, ordena versiones semánticas y sanitiza activos.

`buildCatalogFacets` genera contadores estrictos desde datos existentes. No inventa clasificaciones vacías.

`filterPublicResources` aplica filtros por marca, categoría, tipo, modalidad, acceso, disponibilidad, momento, contexto, objetivo y ayuda. La búsqueda textual combina título, subtítulo, resumen, marca, categoría, tipo, objetivos y competencias.

**Fuentes de sección**
- [kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [kh-catalog-core.mjs:371-404](file://src/lib/kh-catalog-core.mjs#L371-L404)
- [kh-catalog-core.mjs:409-452](file://src/lib/kh-catalog-core.mjs#L409-L452)

### Loader de catálogo público `kh-catalog-loader`

El loader coordina seis consultas paralelas a Strapi: recursos de conocimiento, versiones, ofertas comerciales, ediciones cohortes, relaciones y marcas activas. Agrupa resultados por `documentId`, filtra marcas aliadas públicas y estados editoriales permitidos, selecciona versión vigente y proyecta cada recurso mediante `projectPublicResource`.

```mermaid
sequenceDiagram
participant Caller as "Página o API"
participant Loader as "kh-catalog-loader"
participant Strapi as "strapi.ts"
participant Core as "kh-catalog-core.mjs"
Caller->>Loader : loadPublicCatalog()
Loader->>Strapi : strapiFetch("recursos-conocimiento")
Loader->>Strapi : strapiFetch("versiones-recurso")
Loader->>Strapi : strapiFetch("ofertas-comerciales")
Loader->>Strapi : strapiFetch("ediciones-cohortes")
Loader->>Strapi : strapiFetch("relaciones-recurso")
Loader->>Strapi : strapiFetch("marcas-origen")
Strapi-->>Loader : datos agrupados
Loader->>Core : projectPublicResource(recurso, versiones, ofertas, ediciones)
Core-->>Loader : recurso proyectado
Loader->>Core : buildCatalogFacets(items)
Core-->>Loader : facetas
Loader-->>Caller : items, facets, marcas
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)

`loadPublicResourceDetail` resuelve un recurso por slug, permite vista previa de borrador cuando se solicita explícitamente, carga versiones, ofertas, ediciones, relaciones entrantes y salientes, programa asociado y activos detallados. Construye URLs de descarga seguras solo para almacenamiento privado.

**Fuentes de sección**
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)

### Loader de recursos editables `kh-resource-loader`

Este loader resuelve un paquete de recurso por `recursoDocumentId`, `recursoSlug` o `programaSlug`. Carga versiones, activos, ofertas y ediciones. `selectOfferForRequest` prioriza oferta por código, edición, gratuita o disponible. `evaluateBundleReadiness` delega en `evaluateReleaseReadiness` del núcleo de dominio.

```mermaid
flowchart TD
Start(["Entrada"]) --> Resolve["Resolver recurso por ID, slug o programa"]
Resolve --> Found{"¿Recurso encontrado?"}
Found --> |No| ReturnNull["Retornar null"]
Found --> |Sí| LoadVersions["Cargar versiones y activos"]
LoadVersions --> SelectOffer["Seleccionar oferta según parámetros"]
SelectOffer --> Evaluate["Evaluar estado de publicación"]
Evaluate --> Bundle["Devolver LoadedResourceBundle"]
ReturnNull --> End(["Fin"])
Bundle --> End
```

**Fuentes del diagrama**
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [kh-resource-loader.ts:123-164](file://src/lib/kh-resource-loader.ts#L123-L164)

**Fuentes de sección**
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [kh-resource-loader.ts:123-164](file://src/lib/kh-resource-loader.ts#L123-L164)

### Loader de proyectos de estudiante `kh-projects-loader`

Resuelve identidad estudiantil por `estudianteDocumentId`, `subjectKey` o email. Luego carga proyectos, matrículas, biblioteca personal, catálogo público, relaciones y eventos XAPI en paralelo. Proyecta entregables propios, progreso y recomendaciones.

**Fuentes de sección**
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [kh-projects-loader.ts:57-170](file://src/lib/kh-projects-loader.ts#L57-L170)

### Biblioteca personal `mi-biblioteca-loader`

Agrupa concesiones por recurso, evalúa vigencia, resuelve ediciones, matrículas, QR, asistencia confirmada y versiones accesibles. Calcula última versión publicada y alerta si hay actualización disponible. Nunca expone rutas físicas privadas; solo claves de activo y URL de descarga segura.

**Fuentes de sección**
- [mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)
- [mi-biblioteca-loader.ts:48-185](file://src/lib/mi-biblioteca-loader.ts#L48-L185)
- [mi-biblioteca-loader.ts:187-262](file://src/lib/mi-biblioteca-loader.ts#L187-L262)

### Cliente Strapi `strapi.ts`

Proporciona funciones tipadas para listar, obtener uno, crear, actualizar, eliminar, ejecutar acciones y subir archivos. Usa `STRAPI_URL` y `STRAPI_TOKEN`. Aplica timeout global y traduce respuestas no exitosas en errores legibles.

**Fuentes de sección**
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)
- [strapi.ts:66-80](file://src/lib/strapi.ts#L66-L80)
- [strapi.ts:99-116](file://src/lib/strapi.ts#L99-L116)
- [strapi.ts:155-177](file://src/lib/strapi.ts#L155-L177)
- [strapi.ts:179-213](file://src/lib/strapi.ts#L179-L213)

## Vista general de la arquitectura

```mermaid
graph TB
Client["Cliente web"]
Astro["BFF Astro SSR"]
OpAuth["Autenticación de operador<br/>auth.ts"]
CatalogLoader["kh-catalog-loader.ts"]
ResourceLoader["kh-resource-loader.ts"]
ProjectsLoader["kh-projects-loader.ts"]
LibraryLoader["mi-biblioteca-loader.ts"]
CatalogCore["kh-catalog-core.mjs"]
DomainCore["kh-domain-core.mjs"]
StrapiClient["strapi.ts"]
Strapi["Strapi 5"]
Client --> Astro
Astro --> OpAuth
Astro --> CatalogLoader
Astro --> ResourceLoader
Astro --> ProjectsLoader
Astro --> LibraryLoader
CatalogLoader --> CatalogCore
CatalogLoader --> StrapiClient
ResourceLoader --> StrapiClient
ProjectsLoader --> StrapiClient
LibraryLoader --> StrapiClient
CatalogCore --> DomainCore
StrapiClient --> Strapi
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:1-10](file://src/lib/kh-catalog-loader.ts#L1-L10)
- [kh-resource-loader.ts:1-3](file://src/lib/kh-resource-loader.ts#L1-L3)
- [kh-projects-loader.ts:1-9](file://src/lib/kh-projects-loader.ts#L1-L9)
- [mi-biblioteca-loader.ts:1-7](file://src/lib/mi-biblioteca-loader.ts#L1-L7)
- [strapi.ts:1-30](file://src/lib/strapi.ts#L1-L30)

## Análisis detallado por componente

### Cómo crear un nuevo núcleo `kh-*`

Paso 1. Crear `src/lib/kh-nuevo-nucleo.mjs`. Exportar funciones puras y constantes canónicas. Evitar dependencias directas de Strapi, Astro o bases de datos.

Paso 2. Crear `src/lib/kh-nuevo-nucleo.d.mts` con las mismas exportaciones. Escribir los tipos manualmente. Este archivo es la fuente de verdad para TypeScript.

Paso 3. Validar que el `.d.mts` refleje exactamente las firmas del `.mjs`. Un desajuste rompe la seguridad del contrato público.

Paso 4. Crear un archivo `.ts` de glue si se necesita orquestación, integración con Strapi o composición de múltiples núcleos.

Paso 5. Añadir prueba unitaria en `tests/kh-nuevo-nucleo.test.mjs`. Usar el runner nativo de Node.

Paso 6. Actualizar cualquier loader o ruta API que consuma el nuevo núcleo.

#### Patrón recomendado de exportación

| Nivel | Archivo | Responsabilidad |
|---|---|---|
| Núcleo puro | `kh-nuevo-nucleo.mjs` | Reglas de dominio, etiquetas, proyección, cálculo |
| Contrato | `kh-nuevo-nucleo.d.mts` | Tipos públicos escritos a mano |
| Adaptación | `kh-nuevo-nucleo.ts` | Integración con Strapi, composición, side effects controlados |
| Prueba | `tests/kh-nuevo-nucleo.test.mjs` | Casos de entrada, salida y error |

**Fuentes de sección**
- [kh-catalog-core.mjs:1-10](file://src/lib/kh-catalog-core.mjs#L1-L10)
- [kh-catalog-core.d.mts:1-32](file://src/lib/kh-catalog-core.d.mts#L1-L32)

### Patrón de loaders

Los loaders siguen un patrón consistente:

1. Resolver identidad o identificador único.
2. Realizar consultas paralelas a Strapi mediante `strapiFetch`.
3. Agrupar resultados por clave estable.
4. Filtrar por políticas públicas o de operador.
5. Proyectar mediante núcleos `kh-*`.
6. Devolver estructura plana y consumible por página o API.

```mermaid
flowchart TD
Input["Entrada con identificador"] --> Identity["Resolver identidad o documento"]
Identity --> Parallel["Consultas paralelas a Strapi"]
Parallel --> Group["Agrupar por documentId o subjectKey"]
Group --> Policy["Aplicar filtro editorial o de marca"]
Policy --> Project["Proyectar con núcleo kh-*"]
Project --> Output["Estructura plana para UI o API"]
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [kh-projects-loader.ts:57-170](file://src/lib/kh-projects-loader.ts#L57-L170)
- [mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)

**Fuentes de sección**
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [kh-projects-loader.ts:57-170](file://src/lib/kh-projects-loader.ts#L57-L170)
- [mi-biblioteca-loader.ts:8-41](file://src/lib/mi-biblioteca-loader.ts#L8-L41)

### Cómo añadir una ruta API bajo `src/pages/api`

Una ruta API debe seguir este flujo mínimo:

1. Importar `APIRoute` de Astro.
2. Llamar a `requireOperator(request)` antes de cualquier lógica de negocio.
3. Parsear y validar cuerpo o parámetros.
4. Consultar permisos editoriales mediante `kh-governance-core.mjs`.
5. Consumir núcleos `kh-*` para reglas de dominio.
6. Usar `strapiCreate`, `strapiUpdate` o `strapiFetch` para persistencia.
7. Registrar auditoría cuando corresponda.
8. Responder con `opJson`.

```mermaid
sequenceDiagram
participant Client as "Operador"
participant Route as "API operacion/recursos"
participant Auth as "requireOperator"
participant Governance as "kh-governance-core.mjs"
participant Loader as "kh-resource-loader.ts"
participant Strapi as "strapi.ts"
participant Audit as "kh-governance-audit"
Client->>Route : POST /api/operacion/recursos
Route->>Auth : requireOperator(request)
Auth-->>Route : session o error 401
Route->>Route : validar campos obligatorios
Route->>Governance : assertOperatorCapability(...)
Governance-->>Route : permiso concedido o 403
Route->>Loader : loadKnowledgeResourceBundle(...)
Loader->>Strapi : strapiFetchOne / strapiFetch
Strapi-->>Loader : datos crudos
Route->>Strapi : strapiCreate / strapiUpdate
Strapi-->>Route : recurso guardado
Route->>Audit : recordGovernanceAudit(...)
Route-->>Client : opJson({ ok : true, recurso })
```

**Fuentes del diagrama**
- [index.ts (API operacion/recursos):34-113](file://src/pages/api/operacion/recursos/index.ts#L34-L113)
- [index.ts (API operacion/recursos):115-322](file://src/pages/api/operacion/recursos/index.ts#L115-L322)

#### Validación de entrada

La ruta valida título, slug o `documentId`, tipo de recurso, modalidad de entrega, licencia, madurez técnica y estado editorial. También valida metadatos pedagógicos y escanea contenido prohibido.

#### Uso de núcleos `kh-*`

La ruta importa constantes y validadores de `kh-domain-core.mjs`, capacidades y escaneo de gobernanza de `kh-governance-core.mjs`, y carga de paquetes de recurso de `kh-resource-loader.ts`.

#### Respuestas estructuradas

Todas las respuestas usan `opJson`. Los errores incluyen mensaje legible y código cuando corresponde. Los éxitos incluyen recurso, prontitud y resultado de sincronización externa.

**Fuentes de sección**
- [index.ts (API operacion/recursos):34-113](file://src/pages/api/operacion/recursos/index.ts#L34-L113)
- [index.ts (API operacion/recursos):115-322](file://src/pages/api/operacion/recursos/index.ts#L115-L322)

### Cómo crear un content-type en Strapi

Un content-type completo requiere cinco elementos:

1. `schema.json` bajo `strapi/src/api/<nombre>/content-types/<nombre>/schema.json`.
2. `lifecycles.ts` para invariantes y validación antes de crear o actualizar.
3. `controller.ts` para lógica específica del endpoint.
4. `route.ts` para enrutar acciones personalizadas.
5. `service.ts` para lógica reutilizable dentro de Strapi.

#### Ejemplo real: recurso-conocimiento

El esquema define identidad canónica, taxonomía multidimensional, licenciamiento y procedencia. Incluye enumeraciones para tipo de recurso, modalidad de entrega, nivel, categoría, licencia, madurez, estado editorial y estado de producción. Contiene JSON libres para metadatos avanzados y relaciones con marca, programa, versiones, ofertas, concesiones, ediciones, relaciones, registros editoriales, productores y contribuciones.

Los lifecycles aplican `validatePedagogicalPayload` antes de crear y actualizar.

**Fuentes de sección**
- [schema.json recurso-conocimiento:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [lifecycles.ts recurso-conocimiento:1-11](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/lifecycles.ts#L1-L11)

#### Ejemplo real: version-recurso

El esquema modela versionado semántico inmutable con única versión vigente por recurso. Los lifecycles verifican formato semver, asociación al recurso, unicidad de versión por recurso y exclusividad de versión vigente.

```mermaid
stateDiagram-v2
[*] --> Borrador
Borrador --> Publicada : "semver válido y recurso asociado"
Publicada --> Archivada : "retiro planificado"
Publicada --> [*] : "desactivar vigencia"
Archivada --> [*] : "conservar historial"
```

**Fuentes del diagrama**
- [schema.json version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [lifecycles.ts version-recurso:10-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L10-L84)

**Fuentes de sección**
- [schema.json version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [lifecycles.ts version-recurso:10-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L10-L84)

#### Ejemplo real: concesion-acceso

El modelo representa un derecho efectivo e independiente de acceso con snapshot inmutable. Incluye deduplicación dual, sujeto, recurso, oferta, versión inicial, matrícula, edición, QR, asistencia, estado, origen de activación, referencia externa, alcance de versión, licencia snapshot y condiciones comerciales.

Los lifecycles exigen `origin_dedup_key` y `subject_key`, validan semver opcional, fuerzan `expira_at` para `time_boxed`, fijan `version_scope_base` por defecto y prohíben reactivar concesión revocada.

**Fuentes de sección**
- [schema.json concesion-acceso:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)
- [lifecycles.ts concesion-acceso:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)

#### Ejemplo real: evento-inbox

El registro idempotente captura eventos entrantes desde Reservas, IwaGranja o Admin. Incluye identificador único, origen, tipo de evento, referencia, estado de procesamiento, payload resumido, timestamp de procesamiento, error y relación con concesiones.

**Fuentes de sección**
- [schema.json evento-inbox:1-53](file://strapi/src/api/evento-inbox/content-types/evento-inbox/schema.json#L1-L53)

### Patrones de extensión

| Patrón | Cuándo usarlo | Ejemplo en el repositorio |
|---|---|---|
| Núcleo puro ESM | Reglas de dominio sin efectos secundarios | `kh-catalog-core.mjs` |
| Declaración manual `.d.mts` | Contrato público estable | `kh-catalog-core.d.mts` |
| Loader TypeScript | Orquestación y proyección | `kh-catalog-loader.ts` |
| Lifecycle de Strapi | Invariantes de base de datos | `version-recurso/lifecycles.ts` |
| Capability editorial | Restricción por rol y marca | `kh-governance-core.mjs` |
| Auditoría | Cambio crítico de ficha | `kh-governance-audit.ts` |
| Sincronización externa | Reservas u otros sistemas | `reservas-sync.ts` |

### Hooks en lifecycles

Los lifecycles son el lugar correcto para:

- Validar formato semver.
- Forzar asociación a recurso.
- Garantizar unicidad de versión.
- Excluir versiones vigentes duplicadas.
- Exigir campos obligatorios de concesión.
- Bloquear transacciones ilegales de estado.
- Aplicar validación pedagógica antes de persistir.

### Integración con el cliente tipado `strapiFetch`

Las rutas y loaders deben usar siempre `strapi.ts`. Esto centraliza:

- Token de autorización.
- Construcción de consulta.
- Timeouts.
- Traducción de errores HTTP.
- Tipado genérico.

Evita construir `fetch` directamente en cada ruta.

### Buenas prácticas de naming

- Usa nombres kebab-case para content-types de Strapi: `recurso-conocimiento`, `version-recurso`, `concesion-acceso`, `evento-inbox`.
- Usa camelCase para propiedades internas de JavaScript: `documentId`, `subjectKey`, `versionScope`.
- Usa nombres descriptivos para loaders: `kh-catalog-loader`, `kh-resource-loader`, `mi-biblioteca-loader`.
- Mantén coherencia entre el vocabulario del dominio y el código.
- No mezclar términos coloquiales con términos técnicos.

## Análisis de dependencias

```mermaid
graph LR
CatalogLoader["kh-catalog-loader.ts"] --> CatalogCore["kh-catalog-core.mjs"]
CatalogLoader --> Strapi["strapi.ts"]
CatalogLoader --> DomainCore["kh-domain-core.mjs"]
CatalogLoader --> Aliados["kh-aliados-core.mjs"]
ResourceLoader["kh-resource-loader.ts"] --> Strapi
ResourceLoader --> DomainCore
ProjectsLoader["kh-projects-loader.ts"] --> Strapi
ProjectsLoader --> ProjectsCore["kh-projects-core.mjs"]
ProjectsLoader --> LibraryLoader["mi-biblioteca-loader.ts"]
LibraryLoader --> Strapi
LibraryLoader --> CatalogCore
LibraryLoader --> DomainCore
LibraryLoader --> GrantCore["kh-grant-core.mjs"]
ApiRoute["API operacion/recursos"] --> Auth["auth.ts"]
ApiRoute --> Governance["kh-governance-core.mjs"]
ApiRoute --> ResourceLoader
ApiRoute --> Strapi
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:1-6](file://src/lib/kh-catalog-loader.ts#L1-L6)
- [kh-resource-loader.ts:1-3](file://src/lib/kh-resource-loader.ts#L1-L3)
- [kh-projects-loader.ts:1-9](file://src/lib/kh-projects-loader.ts#L1-L9)
- [mi-biblioteca-loader.ts:1-7](file://src/lib/mi-biblioteca-loader.ts#L1-L7)
- [index.ts (API operacion/recursos):1-25](file://src/pages/api/operacion/recursos/index.ts#L1-L25)

### Acoplamiento y cohesión

Los loaders tienen alta cohesión interna y acoplamiento controlado hacia `strapi.ts` y núcleos `kh-*`. Los núcleos puros no dependen de Strapi, lo que facilita pruebas y reutilización.

### Dependencias externas

- Strapi 5 vía HTTP.
- Redis para sesiones de operador.
- bcryptjs para hashes.
- nanoid para tokens.
- Entornos externos como Reservas.

### Posibles dependencias circulares

El diseño evita ciclos colocando la lógica de dominio en `.mjs` y la integración en `.ts`. Si aparece un ciclo, mover la regla compartida a un núcleo más pequeño y referenciarlo desde ambos lados.

**Fuentes de sección**
- [kh-catalog-loader.ts:1-6](file://src/lib/kh-catalog-loader.ts#L1-L6)
- [kh-resource-loader.ts:1-3](file://src/lib/kh-resource-loader.ts#L1-L3)
- [kh-projects-loader.ts:1-9](file://src/lib/kh-projects-loader.ts#L1-L9)
- [mi-biblioteca-loader.ts:1-7](file://src/lib/mi-biblioteca-loader.ts#L1-L7)

## Consideraciones de rendimiento

- Agrupar consultas independientes con `Promise.all`.
- Limitar `pageSize` en listas grandes.
- Preferir `strapiFetchOne` cuando se conoce el `documentId`.
- Filtrar en Strapi cuando sea posible.
- Evitar populate profundo innecesario.
- Ordenar resultados en Strapi para reducir postprocesamiento.
- Reutilizar bundles cargados cuando varias rutas consumen el mismo recurso.
- Mantener timeouts razonables para evitar bloqueos largos.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

### Tipos desincronizados entre `.mjs` y `.d.mts`

**Síntoma:** TypeScript reporta inconsistencias o el runtime devuelve estructuras diferentes a las esperadas.

**Causa:** El archivo `.d.mts` no refleja las exportaciones reales del `.mjs`.

**Solución:**
1. Comparar firma por firma.
2. Ajustar primero el `.mjs`.
3. Sincronizar el `.d.mts`.
4. Verificar con `npm test`.

**Fuentes de sección**
- [kh-catalog-core.mjs:169-366](file://src/lib/kh-catalog-core.mjs#L169-L366)
- [kh-catalog-core.d.mts:15-32](file://src/lib/kh-catalog-core.d.mts#L15-L32)

### Esquemas de Strapi no aplicados

**Síntoma:** Los campos nuevos no aparecen en el panel de administración o las relaciones fallan.

**Causa:** Modificación incompleta del `schema.json` o falta de regeneración del modelo.

**Solución:**
1. Editar únicamente `schema.json`.
2. Verificar singularName, pluralName y relations.
3. Reiniciar Strapi.
4. Confirmar que el campo existe en la colección.

**Fuentes de sección**
- [schema.json recurso-conocimiento:1-234](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L1-L234)
- [schema.json version-recurso:1-68](file://strapi/src/api/version-recurso/content-types/version-recurso/schema.json#L1-L68)
- [schema.json concesion-acceso:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Rutas API sin autorización de operador

**Síntoma:** Acceso público a endpoints operativos o error 401 inesperado.

**Causa:** Falta de llamada a `requireOperator` o configuración incorrecta de sesión.

**Solución:**
1. Llamar `requireOperator(request)` al inicio.
2. Retornar inmediatamente si `auth.ok` es falso.
3. Verificar `ADMIN_COOKIE_NAME`, `OPERADORES_JSON_B64` y Redis.
4. Comprobar roles editoriales con `kh-governance-core.mjs`.

**Fuentes de sección**
- [auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [auth.ts:130-193](file://src/lib/auth.ts#L130-L193)
- [index.ts (API operacion/recursos):34-36](file://src/pages/api/operacion/recursos/index.ts#L34-L36)
- [index.ts (API operacion/recursos):115-117](file://src/pages/api/operacion/recursos/index.ts#L115-L117)

### Versiones duplicadas o vigencia conflictiva

**Síntoma:** Error al publicar una nueva versión o al marcar otra como vigente.

**Causa:** Violación de invariantes en `version-recurso/lifecycles.ts`.

**Solución:**
1. Verificar formato semver.
2. Verificar unicidad por recurso.
3. Desactivar la versión vigente anterior.
4. Reintentar la operación.

**Fuentes de sección**
- [lifecycles.ts version-recurso:10-84](file://strapi/src/api/version-recurso/content-types/version-recurso/lifecycles.ts#L10-L84)

### Concesión sin deduplicación o reactivación prohibida

**Síntoma:** Error de validación al crear o actualizar una concesión.

**Causa:** Falta de `origin_dedup_key`, `subject_key` o intento de reactivar concesión revocada.

**Solución:**
1. Generar `origin_dedup_key` estable.
2. Incluir `subject_key`.
3. Para `time_boxed`, incluir `expira_at`.
4. No cambiar directamente de `revocado` a `activo`.

**Fuentes de sección**
- [lifecycles.ts concesion-acceso:1-61](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L1-L61)

### Descargas de archivos privados

**Síntoma:** Intento de acceder directamente a `strapi/private-files/`.

**Causa:** Confusión entre almacenamiento público y privado.

**Regla:** Los archivos privados no tienen URL pública directa. Solo se exponen mediante endpoints del BFF con ACL.

**Fuentes de sección**
- [kh-catalog-loader.ts:278-290](file://src/lib/kh-catalog-loader.ts#L278-L290)
- [mi-biblioteca-loader.ts:216-227](file://src/lib/mi-biblioteca-loader.ts#L216-L227)

## Conclusión

Extender este sistema requiere disciplina en tres capas:

1. Núcleos `kh-*` puros con contratos manuales `.d.mts`.
2. Loaders TypeScript que orquestan Strapi y proyectan datos seguros.
3. Rutas API con autenticación de operador, validación estricta y respuesta estructurada.
4. Content-types de Strapi con esquema, lifecycles, controller, route y service.

La separación entre BFF Astro y Strapi es normativa. La convención canonical de `src/lib` protege la estabilidad del dominio. Los lifecycles protegen la integridad de la base de datos. Las rutas operativas protegen el acceso mediante roles editoriales y auditoría.

Al seguir estos patrones, nuevas funcionalidades como un núcleo `kh-*`, un loader adicional, una ruta API o un content-type se integran sin romper el contrato existente.