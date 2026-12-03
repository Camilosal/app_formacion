# BFF Astro 7: presentación, rutas API y núcleos de dominio

<cite>
**Archivos referenciados en este documento**
- [astro.config.mjs](file://astro.config.mjs)
- [package.json](file://package.json)
- [Dockerfile](file://Dockerfile)
- [nginx.conf](file://nginx.conf)
- [src/pages/api/health.ts](file://src/pages/api/health.ts)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [src/lib/kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [src/lib/mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/lib/strapi.ts](file://src/lib/strapi.ts)
- [src/lib/redis.ts](file://src/lib/redis.ts)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/pages/api/public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts)
- [src/pages/api/internal/cache-invalidate.ts](file://src/pages/api/internal/cache-invalidate.ts)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/aula/asistente.ts](file://src/pages/api/aula/asistente.ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de problemas](#guía-de-resolución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe el backend-for-frontend basado en Astro 7 que sirve el portal `formacion.iwage.co`. El servicio no es una aplicación estática: orquesta autenticación de operadores y estudiantes, reglas de negocio editorial, generación de certificados PDF, colas y eventos, gobernanza, acceso a Strapi y almacenamiento privado, mientras Strapi define contenido y persiste datos.

El ciclo de vida comienza con un contenedor Node >= 26 que ejecuta `node ./dist/server/entry.mjs` bajo Nginx. La configuración de Astro produce un servidor SSR con adaptador `@astrojs/node` en modo `standalone`, React como integración y Tailwind CSS mediante Vite. Las páginas `.astro` renderizan vistas y las rutas dentro de `src/pages/api` resuelven contratos internos, públicos, operativos, de aula e integraciones.

Los núcleos de dominio viven en `src/lib` como pares ESM `.mjs` más sus declaraciones manuales `.d.mts`, acompañados de archivos TypeScript de glue. No hay compilación de TypeScript sobre los archivos `.mjs`, por lo que su contrato se mantiene manualmente sincronizado.

## Estructura del proyecto

El repositorio separa claramente dos entornos de ejecución:

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Portal BFF | SSR, rutas API, autenticación, reglas editoriales, ACL, RAG, firmas HMAC | `src/pages`, `src/lib` |
| Contenido | Content types, controladores, servicios y administración | `strapi/src`, `strapi/config` |
| Entradas | Configuración de construcción y entorno | `astro.config.mjs`, `package.json` |
| Infraestructura | Imagen Node, Nginx, cabeceras de seguridad y health check | `Dockerfile`, `nginx.conf` |
| Gobierno | Gates KH-01 a KH-09, roadmap y contratos vigentes | `docs/kh-00`, `docs/kh-ped-01` |

```mermaid
graph TB
Cliente["Cliente web"] --> Nginx["Nginx puerto 80"]
Nginx --> AstroSSR["Astro SSR<br/>Node 26 puerto interno 4328"]
AstroSSR --> Strapi["Strapi 5 PostgreSQL"]
AstroSSR --> Redis["Redis"]
AstroSSR --> Qdrant["Qdrant"]
AstroSSR --> Email["Correo"]
Nginx --> StrapiAdmin["Panel Strapi /admin"]
```

**Fuentes del diagrama**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

La construcción sigue estos pasos:

1. `npm install --legacy-peer-deps` en la etapa de construcción.
2. `npm run build` compila Astro y genera `dist/server/entry.mjs`.
3. `npm prune --omit=dev` elimina dependencias de desarrollo.
4. La imagen de producción copia `dist`, `node_modules`, `package.json` y `public`.
5. Nginx escucha el puerto 80 y hace proxy al proceso Astro en `127.0.0.1:4328`.
6. El health check de Docker llama a `/api/health`.

**Fuentes de sección**
- [Dockerfile:1-57](file://Dockerfile#L1-L57)
- [package.json:1-40](file://package.json#L1-L40)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Componentes principales

### Configuración de Astro

`astro.config.mjs` declara sitio, salida `server`, adaptador `@astrojs/node` en modo `standalone`, integración React, Tailwind CSS vía Vite y desactivación temporal de `checkOrigin`. Esto convierte el proyecto en un servidor SSR, no en una aplicación estática.

| Propiedad | Valor | Impacto |
|---|---|---|
| `site` | Variable `APP_URL` o `https://formacion.iwage.co` | Base para URLs canónicas y redirecciones |
| `output` | `server` | Genera `dist/server` para SSR |
| `adapter` | `@astrojs/node` modo `standalone` | Proceso Node autocontenido |
| `integrations` | React | Soporte para componentes React |
| `vite.plugins` | Tailwind CSS v4 | Compilación de estilos sin archivo de configuración tradicional |
| `security.checkOrigin` | `false` | Permite pruebas locales y proxies sin bloqueo inmediato |

**Fuentes de sección**
- [astro.config.mjs:1-18](file://astro.config.mjs#L1-L18)

### Ciclo de vida del proceso Node >= 26

El requisito normativo es `engines.node >= 26.0.0`. El script `start` ejecuta `node ./dist/server/entry.mjs`. El `Dockerfile` inicia ese proceso en segundo plano antes de lanzar Nginx en primer plano.

```mermaid
sequenceDiagram
participant Docker as "Contenedor"
participant Start as "start.sh"
participant Node as "Astro entry.mjs"
participant Nginx as "Nginx"
participant Health as "/api/health"
Docker->>Start : Ejecutar CMD
Start->>Start : Crear directorios privados
Start->>Node : Iniciar node ./dist/server/entry.mjs
Node-->>Start : Servidor listo en puerto 4328
Start->>Nginx : Lanzar nginx -g daemon off
Docker->>Health : HEALTHCHECK cada 30 segundos
Health->>Node : GET /api/health
Node-->>Health : 200 o 503 según Strapi y Redis
```

**Fuentes del diagrama**
- [Dockerfile:38-56](file://Dockerfile#L38-L56)
- [package.json:6-12](file://package.json#L6-L12)
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)

**Fuentes de sección**
- [package.json:36-38](file://package.json#L36-L38)
- [Dockerfile:1-57](file://Dockerfile#L1-L57)

### Health check

La ruta `/api/health` verifica Strapi y Redis en paralelo. Si Strapi responde correctamente, devuelve `200`; si falla, devuelve `503`. Redis degrada silenciosamente porque puede ser opcional para operaciones secundarias.

| Campo | Significado |
|---|---|
| `ok` | Estado combinado; depende principalmente de Strapi |
| `service` | Identificador `app_formacion` |
| `strapi` | Resultado de `_health` |
| `redis` | Resultado de `PING` |
| `timestamp` | Instante ISO de la respuesta |

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/lib/strapi.ts:57-64](file://src/lib/strapi.ts#L57-L64)
- [src/lib/redis.ts:36-45](file://src/lib/redis.ts#L36-L45)

## Vista general de la arquitectura

El BFF actúa como fachada operativa. Las páginas `.astro` representan la experiencia del usuario, mientras `src/pages/api` expone contratos técnicos. Los loaders centralizan consultas a Strapi, la selección de versiones vigentes, ofertas comerciales, ediciones y activos. Los núcleos `.mjs` contienen lógica reutilizable sin dependencia directa de Astro.

```mermaid
graph TB
subgraph "Capa de presentación"
Pages[".astro pages"]
ApiRoutes["Rutas API"]
end
subgraph "Capa de carga"
CatalogLoader["kh-catalog-loader.ts"]
ResourceLoader["kh-resource-loader.ts"]
ProjectsLoader["kh-projects-loader.ts"]
LibraryLoader["mi-biblioteca-loader.ts"]
end
subgraph "Capa de dominio"
DomainCore["kh-domain-core.mjs"]
Governance["kh-governance-core.mjs"]
DownloadsAcl["downloads-acl.mjs"]
EvidenciasAcl["evidencias-acl.mjs"]
Hmac["hmac.mjs"]
end
subgraph "Servicios externos"
Strapi["Strapi 5"]
Redis["Redis"]
Qdrant["Qdrant"]
Email["Correo"]
end
Pages --> ApiRoutes
ApiRoutes --> CatalogLoader
ApiRoutes --> ResourceLoader
ApiRoutes --> ProjectsLoader
ApiRoutes --> LibraryLoader
CatalogLoader --> DomainCore
ResourceLoader --> DomainCore
ProjectsLoader --> LibraryLoader
LibraryLoader --> DomainCore
ApiRoutes --> Strapi
ApiRoutes --> Redis
ApiRoutes --> Qdrant
ApiRoutes --> Email
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [src/lib/mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

## Análisis detallado de componentes

### Núcleo de dominio compartido

`kh-domain-core.mjs` define tipos de recurso, modalidades de entrega, niveles de madurez, estados editoriales, disponibilidades comerciales, alcances de versión, tipos de relación y funciones críticas como `compareSemver`, `evaluateVersionAccess`, `validateRelationGraph` y `evaluateReleaseReadiness`.

| Función | Responsabilidad | Complejidad típica |
|---|---|---|
| `parseSemver` | Parsea semver y normaliza campos | Constante |
| `compareSemver` | Compara versiones mayor, menor y parche | Constante |
| `computeOriginDedupKey` | Genera clave SHA-256 para deduplicación | Lineal respecto a campos concatenados |
| `evaluateVersionAccess` | Valida alcance de versión según concesión | Constante |
| `validateRelationGraph` | Detecta ciclos y duplicados en grafos DAG | Lineal respecto a aristas existentes |
| `evaluateReleaseReadiness` | Evalúa bloqueadores editoriales y comerciales | Lineal respecto a activos y ediciones |

```mermaid
flowchart TD
Inicio["evaluateVersionAccess"] --> ValidarGrant{"Grant activo?"}
ValidarGrant --> |No| RechazarInactivo["allowed = false<br/>grant_inactive"]
ValidarGrant --> |Sí| ValidarEstado{"Versión borrador?"}
ValidarEstado --> |Sí| RechazarBorrador["allowed = false<br/>version_draft"]
ValidarEstado --> |No| ValidarExpiración{"Expira antes de ahora?"}
ValidarExpiración --> |Sí| RechazarExpirado["allowed = false<br/>grant_expired"]
ValidarExpiración --> |No| CalcularAlcance["Calcular effective_scope"]
CalcularAlcance --> AlcanceTodos{"all_versions?"}
AlcanceTodos --> |Sí| PermitirTodos["allowed = true<br/>all_versions"]
AlcanceTodos --> |No| CompararSemver["Comparar target vs version_inicial"]
CompararSemver --> Fijo{"fixed_version?"}
Fijo --> |Sí| ResultadoFijo["Coincide exactamente"]
Fijo --> |No| Menor{"minor_updates?"}
Menor --> |Sí| ResultadoMenor["Mismo major y mayor o igual"]
Menor --> |No| ResultadoNoSoportado["unsupported_scope"]
```

**Fuentes del diagrama**
- [src/lib/kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [src/lib/kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)

### Convención canonical de `src/lib`

La convicción técnica es clara:

- Cada núcleo de dominio tiene un archivo `.mjs` cargado como módulo ESM.
- Cada núcleo tiene un archivo `.d.mts` escrito a mano que declara su interfaz pública.
- Los archivos `.ts` de glue importan el `.mjs` y añaden tipado, validación o contexto de ruta.
- No existe un paso de compilación de TypeScript sobre los `.mjs`.
- El cambio de firma debe actualizarse tanto en el código como en el archivo `.d.mts`.

| Archivo | Rol | Observación crítica |
|---|---|---|
| `kh-domain-core.mjs` | Lógica de dominio compartida | Importado por loaders y rutas API |
| `kh-catalog-loader.ts` | Carga catálogo público | Orquesta múltiples recursos de Strapi |
| `kh-resource-loader.ts` | Paquete de recurso único | Resuelve recurso, versiones, ofertas y ediciones |
| `kh-projects-loader.ts` | Espacio de trabajo del estudiante | Resuelve identidad, proyectos, entregas y recomendaciones |
| `mi-biblioteca-loader.ts` | Biblioteca personal | Agrupa concesiones, versiones accesibles y agenda |
| `auth.ts` | Sesión de operador | bcrypt, Redis, roles editoriales derivados |
| `strapi.ts` | Cliente HTTP a Strapi | Token, timeouts, errores formateados |
| `redis.ts` | Cache y sesiones | Degradación silenciosa |
| `hmac.mjs` | Firmas canónicas | Control de skew temporal |
| `downloads-acl.mjs` | ACL de descargas | Requiere matrícula activa o completada |
| `evidencias-acl.mjs` | ACL de evidencias | Dueño, revisor con ámbito o denegación |

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [src/lib/mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Loader de catálogo público

`loadPublicCatalog` realiza seis llamadas paralelas a Strapi: recursos, versiones, ofertas, ediciones, relaciones y marcas. Luego agrupa resultados por `documentId`, filtra marcas aliadas públicas, aplica estado editorial y proyecta el recurso final usando `projectPublicResource`.

`loadPublicResourceDetail` busca primero la versión publicada; si no cumple visibilidad y se permite preview, intenta el borrador. Construye relaciones entrantes y salientes, selecciona la versión vigente, calcula activos detallados y resuelve portada desde programa cuando falta.

```mermaid
flowchart TD
Entrada["loadPublicResourceDetail(slug)"] --> LimpiarSlug["Limpiar slug"]
LimpiarSlug --> BuscarPublicado["Buscar recurso publicado"]
BuscarPublicado --> Visibilidad{"Marca y estado editorial públicos?"}
Visibilidad --> |Sí| CargarDetalle["Cargar versiones, ofertas, ediciones, relaciones y programa"]
Visibilidad --> |No| PermitirPreview{"allowDraft permitido?"}
PermitirPreview --> |No| DevolverNull["Devolver null"]
PermitirPreview --> |Sí| BuscarBorrador["Intentar recurso en borrador"]
BuscarBorrador --> CargarDetalle
CargarDetalle --> VersionVigente["Seleccionar versión vigente"]
VersionVigente --> Activos["Proyectar activos detallados"]
Activos --> Portada["Resolver portada desde programa si falta"]
Portada --> Salida["Recurso, rawRecurso, programa, modulos, activosDetalle, isDraftPreview"]
```

**Fuentes del diagrama**
- [src/lib/kh-catalog-loader.ts:127-300](file://src/lib/kh-catalog-loader.ts#L127-L300)

**Fuentes de sección**
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

### Loader de paquete de recurso

`loadKnowledgeResourceBundle` acepta tres formas de entrada: `recursoDocumentId`, `recursoSlug` o `programaSlug`. Una vez localizado el recurso, carga versiones, ofertas y ediciones en paralelo. `selectOfferForRequest` prioriza código explícito, código de edición, preferencia gratuita y disponibilidad comercial. `evaluateBundleReadiness` delega en `evaluateReleaseReadiness`.

**Fuentes de sección**
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

### Loader de espacio de trabajo del estudiante

`resolveStudentIdentity` resuelve al estudiante por `documentId`, `subject_key` o email. `loadUserProjectsWorkspace` combina proyectos, matrículas, biblioteca personal, catálogo, relaciones y eventos XAPI para construir dashboard, entregas propias, recomendaciones y eventos.

**Fuentes de sección**
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)

### Loader de biblioteca personal

`loadPersonalLibraryByIdentity` resuelve al estudiante, obtiene concesiones, agrupa por recurso, evalúa vigencia, construye metadatos de edición y matrícula, resuelve versiones accesibles y marca actualizaciones disponibles. Solo expone `asset_key`, nunca rutas físicas privadas.

**Fuentes de sección**
- [src/lib/mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

### Integración con Strapi

`strapi.ts` centraliza URL, token, construcción de query params, salud, lectura única, listado, creación, actualización, eliminación, acciones arbitrarias y subida de archivos. Todos los tiempos de espera están acotados para evitar bloqueos prolongados bajo SSR.

| Método | Uso principal | Tiempo de espera |
|---|---|---|
| `strapiFetch` | Listado paginado | 10 segundos |
| `strapiFetchOne` | Documento por ID | 10 segundos |
| `strapiCreate` | Crear registro | 10 segundos |
| `strapiUpdate` | Actualizar registro | 10 segundos |
| `strapiDelete` | Eliminar registro | 10 segundos |
| `strapiAction` | Acción personalizada | 15 segundos |
| `strapiUploadFile` | Subir archivo | 25 segundos |
| `strapiHealth` | Verificar servicio | 3 segundos |

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Autenticación de operador

La sesión de operador usa `bcrypt`, Redis y cookie `formacion_op_session`. Los roles base son `superadmin`, `revisor` y `operador`. Los roles editoriales se derivan mediante `kh-governance-core.mjs`. La sesión incluye marcas y programas permitidos, además de permiso explícito para revisar evidencias.

**Fuentes de sección**
- [src/lib/auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Firma HMAC de integraciones

`hmac.mjs` implementa mensajes canónicos, firma SHA-256, verificación con `timingSafeEqual`, control de skew temporal y soporte SSO con payload base64url, expiración corta y validación estricta de reclamaciones.

**Fuentes de sección**
- [src/lib/hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Rutas API públicas

La ruta pública de recursos valida origen CORS, requiere slug, carga detalle público y omite `downloadUrl` en la respuesta JSON. Los activos privados solo se exponen mediante `/api/assets/[assetKey]/download`.

**Fuentes de sección**
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)

### Rutas internas

`/api/internal/cache-invalidate` exige un token comparado con `timingSafeEqual` contra `FORMACION_CACHE_SECRET` e invalida claves que coincidan con `public:*`.

**Fuentes de sección**
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)

### Rutas operativas

`/api/operacion/login` valida credenciales, crea sesión en Redis, establece cookie y devuelve rol. Otras rutas operativas usan `auth.ts` y `kh-governance-core.mjs` para restringir acceso por rol, marca o programa.

**Fuentes de sección**
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/lib/auth.ts:104-128](file://src/lib/auth.ts#L104-L128)

### Rutas de aula

`/api/aula/asistente` requiere sesión de estudiante, valida longitud de consulta, restringe modos permitidos, carga biblioteca personal, filtra fragmentos autorizados por Qdrant, registra telemetría opcional y emite evento XAPI.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Aula as "api/aula/asistente.ts"
participant Biblioteca as "mi-biblioteca-loader.ts"
participant Qdrant as "Qdrant"
participant XAPI as "kh-xapi.ts"
Estudiante->>Aula : POST con query, mode, leccionSlug
Aula->>Aula : Validar sesión y modo
Aula->>Biblioteca : loadPersonalLibraryByIdentity
Biblioteca-->>Aula : library.items
Aula->>Qdrant : searchAuthorizedQdrantChunks
Qdrant-->>Aula : hits filtrados por concesiones
Aula->>XAPI : emitLearningEvent
XAPI-->>Aula : resultado asíncrono
Aula-->>Estudiante : respuesta pedagógica
```

**Fuentes del diagrama**
- [src/pages/api/aula/asistente.ts:23-134](file://src/pages/api/aula/asistente.ts#L23-L134)
- [src/lib/mi-biblioteca-loader.ts:8-43](file://src/lib/mi-biblioteca-loader.ts#L8-L43)

**Fuentes de sección**
- [src/pages/api/aula/asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

### Integraciones

Las rutas de `src/pages/api/integrations` reciben cargas firmadas por HMAC, verifican timestamp, firma y reclamaciones, y realizan operaciones como reservas, ecosistema, compromiso y eventos de práctica. Nunca confíes únicamente en la firma; valida siempre el cuerpo canónico y el skew temporal.

**Fuentes de sección**
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/hmac.mjs:58-122](file://src/lib/hmac.mjs#L58-L122)

### Almacenamiento privado y ACL

Los archivos privados residen en `strapi/private-files/` y no tienen URLs públicas directas. `downloads-acl.mjs` exige matrícula activa o completada cuando `requiereMatricula` es verdadero. `evidencias-acl.mjs` permite acceso al dueño, a un revisor con permiso explícito y ámbito por marca o programa, y deniega con códigos claros.

**Fuentes de sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

## Análisis de dependencias

```mermaid
graph LR
Health["api/health.ts"] --> StrapiLib["lib/strapi.ts"]
Health --> RedisLib["lib/redis.ts"]
PublicSlug["api/public/recursos/[slug].ts"] --> CatalogLoader["lib/kh-catalog-loader.ts"]
CatalogLoader --> DomainCore["lib/kh-domain-core.mjs"]
CatalogLoader --> StrapiLib
ResourceLoader["lib/kh-resource-loader.ts"] --> DomainCore
ResourceLoader --> StrapiLib
ProjectsLoader["lib/kh-projects-loader.ts"] --> LibraryLoader["lib/mi-biblioteca-loader.ts"]
ProjectsLoader --> DomainCore
LibraryLoader --> DomainCore
LibraryLoader --> StrapiLib
OperacionLogin["api/operacion/login.ts"] --> AuthLib["lib/auth.ts"]
AuthLib --> Governance["lib/kh-governance-core.mjs"]
AuthLib --> RedisLib
AulaAsistente["api/aula/asistente.ts"] --> LibraryLoader
AulaAsistente --> RAG["lib/kh-rag-core.mjs"]
AulaAsistente --> Qdrant["lib/kh-rag-qdrant.ts"]
InternalCache["api/internal/cache-invalidate.ts"] --> RedisLib
```

**Fuentes del diagrama**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/lib/kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [src/lib/kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [src/lib/kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [src/lib/mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/aula/asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)

Las dependencias muestran un patrón claro: las rutas son frágiles si dependen directamente de Strapi sin loaders; los loaders son estables si delegan reglas en `kh-domain-core.mjs`; y Redis debe degradarse silenciosamente para no romper SSR.

**Fuentes de sección**
- [src/lib/strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [src/lib/redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

## Consideraciones de rendimiento

Optimiza SSR bajo Node 26 siguiendo estas reglas:

1. Agrupa llamadas a Strapi con `Promise.all` cuando sean independientes.
2. Usa pagination explícita y campos mínimos necesarios.
3. Evita cargar todo el grafo de relaciones en rutas sensibles.
4. Mantén timeouts cortos en `strapi.ts` para fallar rápido.
5. Usa Redis para caché de lectura y cache invalidation por patrón.
6. No expongas `downloadUrl` en respuestas JSON públicas.
7. Limita tamaño de cuerpo con `client_max_body_size` en Nginx.
8. Aplica rate limiting a endpoints críticos como magic link.
9. Reutiliza `compareSemver` y `evaluateVersionAccess` en lugar de reimplementar lógica de versión.
10. Mide latencia real de Qdrant y HA telemetry como dependencias opcionales.

Nginx ya aplica gzip, límites generales y específicos, y encabezados de seguridad. El health check evita caché y usa `no-store`.

[Esta sección ofrece orientación general y no analiza un archivo específico]

## Guía de resolución de problemas

| Síntoma | Causa probable | Acción |
|---|---|---|
| Health check devuelve `503` | Strapi no responde | Verificar `STRAPI_URL` y conectividad |
| Health check devuelve `200` pero Redis falla | Redis degradado | Confirmar que Redis es opcional para operaciones secundarias |
| Ruta pública devuelve `404` | Slug vacío o recurso no publicado | Validar slug y estado editorial |
| Ruta interna devuelve `401` | Token inválido o ausente | Verificar `FORMACION_CACHE_SECRET` |
| Login operativo devuelve `401` | Credenciales incorrectas | Revisar `OPERADORES_JSON_B64` o variables de administrador |
| Aula devuelve `403` | Sin concesiones activas | Revisar AccessGrant y `subject_key` |
| Descarga privada rechazada | Matrícula inactiva | Verificar `matriculaEstado` |
| Evidencia rechazada | Operador fuera de ámbito | Revisar `marcas` y `programas` |
| Integración firma rechazada | Skew temporal o firma incorrecta | Ajustar reloj y verificar mensaje canónico |

**Fuentes de sección**
- [src/pages/api/health.ts:1-25](file://src/pages/api/health.ts#L1-L25)
- [src/pages/api/internal/cache-invalidate.ts:1-28](file://src/pages/api/internal/cache-invalidate.ts#L1-L28)
- [src/pages/api/operacion/login.ts:1-34](file://src/pages/api/operacion/login.ts#L1-L34)
- [src/pages/api/aula/asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Conclusión

El BFF Astro 7 es el punto de orquestación del portal `formacion.iwage.co`. Astro genera un servidor SSR bajo Node >= 26, Nginx enruta tráfico seguro y limita velocidad, y las rutas API aplican autenticación, gobernanza, reglas editoriales, ACL y firmas HMAC. Los loaders centralizan la complejidad de Strapi, y `kh-domain-core.mjs` concentra la verdad de negocio. Strapi define contenido y persiste datos; el BFF decide qué se muestra, quién accede y cómo se transforma esa información en experiencias pedagógicas seguras.

Al añadir nuevas rutas, respeta la separación entre páginas `.astro` y rutas API, delega reglas en los núcleos `.mjs`, mantiene los archivos `.d.mts` sincronizados, protege secretos con HMAC, valida identidades y matriculas, y mide rendimiento con health checks, timeouts y caché selectivo.

[Esta sección resume hallazgos sin analizar archivos específicos]