# Núcleos de dominio, loaders y capa src/lib

<cite>
**Archivos referenciados en este documento**
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-domain-core.d.mts](file://src/lib/kh-domain-core.d.mts)
- [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [strapi.ts](file://src/lib/strapi.ts)
- [auth.ts](file://src/lib/auth.ts)
- [hmac.mjs](file://src/lib/hmac.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [redis.ts](file://src/lib/redis.ts)
- [notificar-core.mjs](file://src/lib/notificar-core.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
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

La capa `src/lib` es el núcleo operativo del BFF Astro. No es una simple colección de utilidades: define los catálogos de dominio, las reglas de acceso, los loaders que ensamblan datos desde Strapi y los adaptadores hacia servicios externos como Reservas, Redis y correo electrónico.

El punto más importante para entender esta capa es su convención canónica:

- Los núcleos de dominio son módulos ESM con extensión `.mjs`.
- Cada `.mjs` tiene un archivo `.d.mts` escrito a mano.
- Hay archivos `.ts` de glue que importan los núcleos `.mjs` y orquestan llamadas a Strapi, Redis o APIs externas.
- **No existe un paso de compilación TypeScript sobre los `.mjs`.** El archivo `.d.mts` es el contrato de tipos; si cambia la implementación `.mjs`, debe actualizarse manualmente el `.d.mts` correspondiente.

Este patrón explica por qué aparecen 33 pares `*.mjs` / `*.d.mts` y 20 archivos `.ts` de glue en `src/lib`. También explica por qué errores comunes como “el tipo no se resuelve” o “cambios en el runtime no afectan al tipado” ocurren cuando alguien modifica solo uno de los dos lados.

El sistema tiene dos entornos separados:

1. BFF Astro 7 en SSR con adaptador `@astrojs/node`.
2. Strapi 5 sobre PostgreSQL.

Ambos están detrás de nginx, pero no deben documentarse como una sola aplicación. Node `>= 26` es un requisito declarado en `package.json` y debe tratarse como dato normativo.

## Estructura del proyecto

La capa `src/lib` organiza el código por responsabilidad, no por capa técnica pura:

| Grupo | Responsabilidad | Ejemplos |
|---|---|---|
| Núcleo de dominio | Catálogos, semver, DAG, estados editoriales, disponibilidad comercial, evaluación de versiones y preparación de lanzamiento | `kh-domain-core.mjs`, `kh-domain-core.d.mts` |
| Loaders | Ensamblar recursos, catálogos, proyectos y biblioteca personal desde Strapi | `kh-catalog-loader.ts`, `kh-resource-loader.ts`, `kh-projects-loader.ts`, `mi-biblioteca-loader.ts` |
| Cliente Strapi | HTTP tipado hacia Strapi con timeouts, query builder y respuestas listas | `strapi.ts` |
| Autenticación de operador | Sesión bcrypt + Redis, cookie `formacion_op_session`, roles editoriales derivados de gobernanza | `auth.ts`, `redis.ts` |
| Firma canónica | HMAC sobre mensaje canónico con skew temporal | `hmac.mjs` |
| Políticas de acceso | Descargas privadas y evidencias | `downloads-acl.mjs`, `evidencias-acl.mjs`, `private-storage.mjs` |
| Notificaciones y webhooks | Construcción y envío de eventos firmados | `notificar-core.mjs` |
| Integración con Reservas | Sincronización, concesiones y handlers | `reservas-sync.ts`, `reservas-grant-handler.ts` |

```mermaid
graph TB
subgraph "Capa src/lib"
Domain["kh-domain-core.mjs<br/>núcleo de dominio"]
CatalogLoader["kh-catalog-loader.ts"]
ResourceLoader["kh-resource-loader.ts"]
ProjectsLoader["kh-projects-loader.ts"]
LibraryLoader["mi-biblioteca-loader.ts"]
StrapiClient["strapi.ts"]
OperatorAuth["auth.ts"]
Hmac["hmac.mjs"]
DownloadsAcl["downloads-acl.mjs"]
EvidenciasAcl["evidencias-acl.mjs"]
PrivateStorage["private-storage.mjs"]
RedisClient["redis.ts"]
NotifyCore["notificar-core.mjs"]
ReservasSync["reservas-sync.ts"]
ReservasGrant["reservas-grant-handler.ts"]
end
CatalogLoader --> Domain
CatalogLoader --> StrapiClient
ResourceLoader --> Domain
ResourceLoader --> StrapiClient
ProjectsLoader --> StrapiClient
ProjectsLoader --> LibraryLoader
LibraryLoader --> Domain
LibraryLoader --> StrapiClient
ReservasSync --> Domain
ReservasSync --> ResourceLoader
ReservasSync --> StrapiClient
ReservasGrant --> Hmac
ReservasGrant --> StrapiClient
OperatorAuth --> RedisClient
OperatorAuth --> Domain
NotifyCore --> Hmac
EvidenciasAcl --> PrivateStorage
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-domain-core.d.mts:1-56](file://src/lib/kh-domain-core.d.mts#L1-L56)

## Componentes principales

### Núcleo de dominio compartido: kh-domain-core.mjs

`kh-domain-core.mjs` es el catálogo central del dominio. No depende de Strapi ni de Redis; depende únicamente de `node:crypto`. Esto lo hace apto para pruebas unitarias y reutilizable tanto desde rutas API como desde operaciones editoriales.

#### Catálogos de tipos

| Catálogo | Propósito |
|---|---|
| `RESOURCE_TYPES` | Tipos de recurso de conocimiento |
| `DELIVERY_MODALITIES` | Modalidades de entrega |
| `MATURITY_LEVELS` | Niveles de madurez editorial |
| `EDITORIAL_STATES` | Estados editoriales |
| `COMMERCIAL_AVAILABILITIES` | disponibilidades comerciales |
| `VERSION_SCOPES` | Alcances de versión |
| `BASE_VERSION_SCOPES` | Alcances base sin `time_boxed` |
| `RELATION_TYPES` | Tipos de relación entre recursos |
| `DAG_RELATION_TYPES` | Relaciones que forman DAG |
| `MOMENTOS_NECESIDAD` | Valores permitidos para metadatos pedagógicos |
| `CONTEXTOS_USO` | Contextos de uso permitidos |
| `MODALIDADES_AYUDA_INMEDIATA` | Ayuda inmediata permitida |

#### Funciones clave

| Función | Comportamiento |
|---|---|
| `parseSemver` | Parsea `major.minor.patch`; devuelve `null` si no coincide |
| `compareSemver` | Compara dos versiones semver; devuelve `-1`, `0`, `1` o `null` |
| `defaultVersionScopeForResourceType` | Asigna `fixed_version` a planos y kits técnicos; resto usa `minor_updates` |
| `computeOriginDedupKey` | Genera SHA-256 canónico de origen, referencia, oferta, sujeto y recurso |
| `evaluateVersionAccess` | Evalúa grant, estado de versión, expiración y scope de versión |
| `validateRelationGraph` | Valida campos, duplicados, auto-referencia y ciclos en relaciones DAG |
| `evaluateReleaseReadiness` | Calcula bloqueadores y estado visible de disponibilidad |
| `validatePedagogicalMetadata` | Rechaza campos VAK prohibidos y valida catálogos pedagógicos |

```mermaid
flowchart TD
Start(["evaluateVersionAccess"]) --> CheckGrant{"grant existe y activo?"}
CheckGrant --> |No| DenyInactive["allowed=false<br/>grant_inactive"]
CheckGrant --> |Sí| CheckDraft{"versión borrador?"}
CheckDraft --> |Sí| DenyDraft["allowed=false<br/>version_draft"]
CheckDraft --> |No| CheckExpiry{"expira_at vencido?"}
CheckExpiry --> |Sí| DenyExpired["allowed=false<br/>grant_expired"]
CheckExpiry --> |No| ResolveScope["resolver version_scope"]
ResolveScope --> TimeBoxedCheck{"time_boxed sin expira_at?"}
TimeBoxedCheck --> |Sí| DenyTimeBoxed["allowed=false<br/>time_boxed_missing_expiry"]
TimeBoxedCheck --> |No| AllVersions{"scope all_versions?"}
AllVersions --> |Sí| AllowAll["allowed=true<br/>all_versions"]
AllVersions --> |No| SemverParse["parse target e inicial"]
SemverParse --> InvalidSemver{"semver válido?"}
InvalidSemver --> |No| DenySemver["allowed=false<br/>invalid_semver"]
InvalidSemver --> |Sí| FixedOrMinor{"scope fixed o minor_updates?"}
FixedOrMinor --> |Fixed| FixedCheck["comparar igual"]
FixedOrMinor --> |Minor| MinorCheck["mismo major y mayor o igual"]
FixedCheck --> ReturnFixed["devolver resultado fixed"]
MinorCheck --> ReturnMinor["devolver resultado minor"]
DenyInactive --> End(["Fin"])
DenyDraft --> End
DenyExpired --> End
DenyTimeBoxed --> End
AllowAll --> End
DenySemver --> End
ReturnFixed --> End
ReturnMinor --> End
```

**Fuentes del diagrama**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-domain-core.d.mts:1-56](file://src/lib/kh-domain-core.d.mts#L1-L56)

### Loader de catálogo público: kh-catalog-loader.ts

Este loader construye el catálogo público del portal. Hace seis llamadas paralelas a Strapi y luego agrupa versiones, ofertas, ediciones y relaciones por recurso.

Puntos importantes:

- Filtra recursos por estado editorial `publicado` o `en_actualizacion`.
- Filtra marcas aliadas mediante `isPartnerBrandPublic`.
- Usa `projectPublicResource` para proyectar la vista pública.
- Usa `buildCatalogFacets` para generar facetas.
- `loadPublicResourceDetail` soporta preview de borrador cuando `allowDraft` está habilitado.

```mermaid
sequenceDiagram
participant Ruta as "Ruta API o página SSR"
participant CatalogLoader as "kh-catalog-loader.ts"
participant Strapi as "strapi.ts"
participant Core as "kh-domain-core.mjs"
participant Aliados as "kh-aliados-core.mjs"
participant CatalogCore as "kh-catalog-core.mjs"
Ruta->>CatalogLoader : loadPublicCatalog()
CatalogLoader->>Strapi : recursos-conocimiento
CatalogLoader->>Strapi : versiones-recurso
CatalogLoader->>Strapi : ofertas-comerciales
CatalogLoader->>Strapi : ediciones-cohortes
CatalogLoader->>Strapi : relaciones-recurso
CatalogLoader->>Strapi : marcas-origen
Strapi-->>CatalogLoader : datos crudos
CatalogLoader->>Aliados : isPartnerBrandPublic()
CatalogLoader->>CatalogCore : projectPublicResource()
CatalogLoader->>CatalogCore : buildCatalogFacets()
CatalogLoader-->>Ruta : items, facets, marcas
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)

**Fuentes de sección**
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)

### Loader de recurso de conocimiento: kh-resource-loader.ts

`kh-resource-loader.ts` resuelve un paquete mínimo de recurso: recurso, versiones, versión vigente, activos, ofertas, ediciones y programa.

También expone:

- `selectOfferForRequest`: selecciona oferta por código, edición o preferencia gratuita.
- `evaluateBundleReadiness`: envuelve `evaluateReleaseReadiness` con el bundle cargado.

```mermaid
flowchart TD
Input(["input: slug, documentId o programaSlug"]) --> FindRecurso["buscar recurso por documentId, slug o programa"]
FindRecurso --> Found{"recurso encontrado?"}
Found --> |No| NullReturn["return null"]
Found --> |Sí| ParallelLoad["cargar versiones, ofertas y ediciones en paralelo"]
ParallelLoad --> VersionVigente["seleccionar versión vigente"]
VersionVigente --> ProgramDetail["cargar detalle de programa si aplica"]
ProgramDetail --> Bundle["construir LoadedResourceBundle"]
Bundle --> SelectOffer["selectOfferForRequest"]
SelectOffer --> Readiness["evaluateBundleReadiness"]
Readiness --> Output(["bundle listo para ruta o sync"])
```

**Fuentes del diagrama**
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [kh-resource-loader.ts:123-164](file://src/lib/kh-resource-loader.ts#L123-L164)

**Fuentes de sección**
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)

### Carga de proyectos estudiantiles: kh-projects-loader.ts

Este loader resuelve identidad estudiantil y construye el espacio de trabajo del estudiante: proyectos, entregas propias, matrículas, resumen LTEM, recomendaciones, ítems de biblioteca personal y eventos XAPI.

La resolución de identidad sigue este orden:

1. `estudianteDocumentId`.
2. `subjectKey`.
3. `email`.

Si no hay identidad válida, devuelve un workspace vacío con dashboard vacío y sin recomendaciones.

**Fuentes de sección**
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)

### Biblioteca personal: mi-biblioteca-loader.ts

`mi-biblioteca-loader.ts` carga concesiones de acceso, agrupa por recurso, evalúa accesibilidad por versión y construye la presentación de la biblioteca personal.

Puntos críticos:

- Agrupa concesiones por `documentId` del recurso.
- Marca `accesoVigente` según `isGrantCurrentlyActive`.
- Usa `evaluateVersionAccess` por versión antes de cargar activos.
- Solo expone `asset_key`, nunca `ruta_privada`.
- Calcula `actualizacionDisponible` comparando última versión publicada con última versión accesible.

```mermaid
sequenceDiagram
participant Caller as "Caller"
participant Library as "mi-biblioteca-loader.ts"
participant Strapi as "strapi.ts"
participant Domain as "kh-domain-core.mjs"
participant GrantCore as "kh-grant-core.mjs"
Caller->>Library : loadPersonalLibraryByIdentity()
Library->>Strapi : estudiantes
Library->>Strapi : concesiones-acceso
Library->>GrantCore : isGrantCurrentlyActive()
Library->>Domain : evaluateVersionAccess()
Library->>Strapi : activos-conocimiento (solo versiones accesibles)
Library-->>Caller : subjectKey, items, agenda
```

**Fuentes del diagrama**
- [mi-biblioteca-loader.ts:8-61](file://src/lib/mi-biblioteca-loader.ts#L8-L61)
- [mi-biblioteca-loader.ts:187-262](file://src/lib/mi-biblioteca-loader.ts#L187-L262)

**Fuentes de sección**
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)

### Cliente Strapi tipado: strapi.ts

`strapi.ts` es el único cliente HTTP directo hacia Strapi desde esta capa.

Características relevantes:

- `STRAPI_URL` y `STRAPI_TOKEN` provienen de variables de entorno.
- `buildHeaders` añade `Authorization: Bearer` cuando hay token.
- `buildStrapiQuery` serializa filtros, populate y pagination.
- `strapiFetch` y `strapiFetchOne` lanzan errores con contexto HTTP.
- `strapiCreate`, `strapiUpdate`, `strapiDelete` siguen el mismo patrón.
- `strapiAction` permite acciones arbitrarias con parseo tolerante.
- `strapiUploadFile` maneja `FormData` y extrae ID del primer archivo.

Los timeouts son explícitos:

| Método | Timeout |
|---|---|
| `strapiHealth` | 3 segundos |
| `strapiFetch` | 10 segundos |
| `strapiFetchOne` | 10 segundos |
| `strapiCreate` | 10 segundos |
| `strapiUpdate` | 10 segundos |
| `strapiDelete` | 10 segundos |
| `strapiAction` | 15 segundos |
| `strapiUploadFile` | 25 segundos |

**Fuentes de sección**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)

### Sesión de operador: auth.ts

`auth.ts` implementa la sesión de operador, no la sesión de estudiante.

La convención es clara:

- Cookie: `formacion_op_session`.
- Algoritmo: bcrypt contra hash plano o texto plano configurado.
- Persistencia: Redis con prefijo `REDIS_KEY_PREFIX`.
- Roles base: `superadmin`, `revisor`, `operador`.
- Roles editoriales derivados de `kh-governance-core.mjs`.

Las funciones principales son:

| Función | Propósito |
|---|---|
| `verifyOperatorCredentials` | Verifica usuario y contraseña |
| `createAdminSession` | Crea sesión en Redis |
| `getAdminSession` | Lee sesión desde Redis |
| `validateAdminSession` | Valida sesión |
| `destroyAdminSession` | Elimina sesión |
| `getAdminSessionToken` | Extrae token de `Cookie` |
| `adminSessionCookie` | Construye cookie segura |
| `clearAdminCookie` | Limpia cookie |

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

### Firma canónica: hmac.mjs

`hmac.mjs` es la firma canónica usada por integraciones seguras.

El mensaje canónico es:

`timestamp.METHOD.pathAndQuery.sha256(rawBody)`

Funciones principales:

| Función | Uso |
|---|---|
| `sha256Hex` | Hash SHA-256 hexadecimal |
| `buildCanonicalMessage` | Construye mensaje canónico |
| `signCanonicalRequest` | Firma solicitud entrante o saliente |
| `verifyCanonicalRequest` | Verifica firma con skew temporal |
| `signSsoPayload` | Firma payload SSO en base64url |
| `verifySsoPayload` | Verifica SSO, expiración y claims |
| `sanitizeRedirectPath` | Sanitiza redirección |

El skew máximo por defecto es `DEFAULT_MAX_SKEW_SECONDS = 300`.

**Fuentes de sección**
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)

### Políticas de acceso: downloads-acl.mjs y evidencias-acl.mjs

`downloads-acl.mjs` es una política mínima basada en matrícula:

- Si `requiereMatricula` es falso, permite.
- Si matrícula está activa o completada, permite.

`evidencias-acl.mjs` es más compleja:

- Soporta sesión de portal y sesión de operador.
- Para portal, compara `documentId` o `subject_key`.
- Para operador, exige `canReviewEvidencias`.
- `superadmin` siempre puede revisar.
- Operadores escopados validan `marcas` o `programas`.
- Devuelve `status` numérico junto con `allowed` y `reason`.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Almacenamiento privado: private-storage.mjs

Los archivos privados viven fuera de `strapi/public/uploads/`. La ruta base por defecto es `PRIVATE_FILES_DIR`, normalmente `strapi/private-files/`.

Características de seguridad:

- `resolvePrivateFilePath` rechaza rutas absolutas, backslashes, nulos, `.` y `..`.
- `readPrivateFileSafe` verifica `realpath` y tipo de archivo.
- `writePrivateResourceFile` escribe en `recursos/<slug>/<semver>`.
- `writePrivateEvidenciaFile` escribe en `evidencias/<subjectKey>/<entregaId>`.
- Los nombres de archivo se sanitizan y se añade UUID único.
- Se calcula SHA-256 del buffer.

**Importante:** No existen URLs públicas directas a contenido privado. Solo endpoints del BFF con ACL pueden servirlo.

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

### Redis: redis.ts

`redis.ts` gestiona conexión perezosa y degradación silenciosa:

- Si falla cinco intentos, marca `connectionFailed` y devuelve `null`.
- `cacheGet` y `cacheSet` ignoran fallos de escritura.
- `cacheInvalidatePattern` usa `scanStream` con prefijo global.
- Prefijo por defecto: `frm:`.

Esto protege al BFF de caídas de Redis durante SSR.

**Fuentes de sección**
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)

### Notificaciones: notificar-core.mjs

`notificar-core.mjs` construye payloads webhook y los envía con firma opcional.

- `buildFormacionWebhookRequest` genera `x-formacion-signature` cuando hay `secret`.
- `dispatchFormacionWebhook` usa timeout de 6 segundos.
- Retorna `{ dispatched, status, reason }` para observabilidad.

**Fuentes de sección**
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)

### Sincronización con Reservas: reservas-sync.ts

`reservas-sync.ts` traduce recursos, ofertas y ediciones de Formación al modelo de Reservas.

Flujo principal:

1. Validar `RESERVAS_SYNC_TOKEN`.
2. Calcular `evaluateReleaseReadiness`.
3. Resolver `reservas_recurso_slug`.
4. Mapear modalidad a `taller` o `producto`.
5. Construir payload con metadata rica.
6. Llamar `/api/admin/recursos/sync`.
7. Actualizar `sincronizado_reservas_at` en Strapi.

`syncAllFormacionToReservas` recorre recursos publicados y reporta `synced`, `skipped` y `errors`.

**Fuentes de sección**
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)

### Handler de concesión de Reservas: reservas-grant-handler.ts

`reservas-grant-handler.ts` procesa webhooks de Reservas.

Pasos:

1. Leer cuerpo raw.
2. Verificar firma HMAC.
3. Parsear JSON.
4. Llamar `concesiones-acceso/procesar-evento`.
5. Enviar correo de bienvenida si la matriculación queda activa.
6. Disparar evento `matricula.activada` o `matricula.revocada`.

```mermaid
sequenceDiagram
participant Reservas as "Servicio Reservas"
participant Handler as "reservas-grant-handler.ts"
participant Hmac as "hmac.mjs"
participant Strapi as "strapi.ts"
participant Mail as "correo.ts"
participant Notify as "notificar-core.mjs"
Reservas->>Handler : POST /integrations/reservas/access-grant
Handler->>Hmac : verifyCanonicalRequest()
Hmac-->>Handler : ok o reason
alt firma inválida
Handler-->>Reservas : 401 unauthorized
else firma válida
Handler->>Strapi : concesiones-acceso/procesar-evento
Strapi-->>Handler : result
Handler->>Mail : sendEnrollmentWelcomeEmail()
Handler->>Notify : notificarEventoFormacion()
Handler-->>Reservas : respuesta con enrollmentStatus
end
```

**Fuentes del diagrama**
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Fuentes de sección**
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Vista general de la arquitectura

```mermaid
graph TB
Client["Cliente o navegador"]
Astro["BFF Astro 7<br/>SSR @astrojs/node"]
Lib["src/lib"]
Strapi["Strapi 5<br/>PostgreSQL"]
Redis["Redis"]
Reservas["Servicio Reservas"]
Storage["strapi/private-files"]
Client --> Astro
Astro --> Lib
Lib --> Strapi
Lib --> Redis
Lib --> Reservas
Lib --> Storage
```

**Fuentes del diagrama**
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Análisis detallado por componente

### Convención canonical: .mjs, .d.mts y .ts de glue

La regla práctica es:

| Archivo | Rol | ¿Compila TypeScript? |
|---|---|---|
| `*.mjs` | Implementación ESM del núcleo de dominio | No |
| `*.d.mts` | Contrato de tipos escrito a mano | Sí, para consumidores TS |
| `*.ts` | Glue que importa `.mjs` y llama a Strapi, Redis o APIs externas | Sí |

Si cambias `kh-domain-core.mjs`, debes actualizar `kh-domain-core.d.mts` manualmente. Si solo cambias el `.d.mts` sin tocar el `.mjs`, el tipado será correcto pero el runtime fallará.

**Fuentes de sección**
- [kh-domain-core.mjs:1-317](file://src/lib/kh-domain-core.mjs#L1-L317)
- [kh-domain-core.d.mts:1-56](file://src/lib/kh-domain-core.d.mts#L1-L56)

### Importaciones reales desde rutas API

Las rutas API importan directamente desde `src/lib`. Por ejemplo:

- Rutas de recursos públicos usan loaders y `strapi.ts`.
- Rutas de integración de reservas usan `reservas-grant-handler.ts`.
- Rutas operativas usan `auth.ts` y `redis.ts`.
- Rutas de descarga usan `downloads-acl.mjs` y `private-storage.mjs`.
- Rutas de evidencias usan `evidencias-acl.mjs`.

Un patrón típico es:

1. La ruta recibe la petición.
2. Aplica autenticación o ACL.
3. Usa un loader para construir el paquete de datos.
4. Usa `kh-domain-core.mjs` para reglas de dominio.
5. Devuelve respuesta JSON o archivo.

**Fuentes de sección**
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

### Errores comunes al crear un nuevo núcleo

| Error | Causa | Solución |
|---|---|---|
| El import `.mjs` no tiene tipos | Falta `.d.mts` | Crear archivo `.d.mts` con `export declare` |
| El runtime falla pero el tipado pasa | `.d.mts` desactualizado | Actualizar ambos archivos juntos |
| Relación DAG crea ciclo | `validateRelationGraph` no fue llamado | Llamar antes de persistir |
| Versión no accesible | `evaluateVersionAccess` rechaza scope o expiración | Revisar `version_scope`, `version_inicial` y `expira_at` |
| Recurso no aparece en catálogo | Estado editorial o marca no pública | Verificar `estado_editorial` y `isPartnerBrandPublic` |
| Descarga privada 403 | Ruta no empieza con `recursos/` o no pasó ACL | Usar `private-storage.mjs` y endpoint BFF |
| Sesión de operador no persiste | Redis no disponible | Verificar `REDIS_URL` y `REDIS_KEY_PREFIX` |
| Webhook rechazado | Firma o timestamp inválido | Revisar `verifyCanonicalRequest` y skew |

**Fuentes de sección**
- [kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [auth.ts:130-193](file://src/lib/auth.ts#L130-L193)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Análisis de dependencias

```mermaid
graph LR
Domain["kh-domain-core.mjs"]
CatalogLoader["kh-catalog-loader.ts"]
ResourceLoader["kh-resource-loader.ts"]
ProjectsLoader["kh-projects-loader.ts"]
LibraryLoader["mi-biblioteca-loader.ts"]
Strapi["strapi.ts"]
Auth["auth.ts"]
Hmac["hmac.mjs"]
DownloadsAcl["downloads-acl.mjs"]
EvidenciasAcl["evidencias-acl.mjs"]
PrivateStorage["private-storage.mjs"]
Redis["redis.ts"]
Notify["notificar-core.mjs"]
ReservasSync["reservas-sync.ts"]
ReservasGrant["reservas-grant-handler.ts"]
CatalogLoader --> Domain
CatalogLoader --> Strapi
ResourceLoader --> Domain
ResourceLoader --> Strapi
ProjectsLoader --> Strapi
ProjectsLoader --> LibraryLoader
LibraryLoader --> Domain
LibraryLoader --> Strapi
ReservasSync --> Domain
ReservasSync --> ResourceLoader
ReservasSync --> Strapi
ReservasGrant --> Hmac
ReservasGrant --> Strapi
Auth --> Redis
Auth --> Domain
Notify --> Hmac
EvidenciasAcl --> PrivateStorage
```

**Fuentes del diagrama**
- [kh-catalog-loader.ts:1-301](file://src/lib/kh-catalog-loader.ts#L1-L301)
- [kh-resource-loader.ts:1-164](file://src/lib/kh-resource-loader.ts#L1-L164)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [mi-biblioteca-loader.ts:1-262](file://src/lib/mi-biblioteca-loader.ts#L1-L262)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [hmac.mjs:1-132](file://src/lib/hmac.mjs#L1-L132)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [notificar-core.mjs:1-74](file://src/lib/notificar-core.mjs#L1-L74)
- [reservas-sync.ts:1-335](file://src/lib/reservas-sync.ts#L1-L335)
- [reservas-grant-handler.ts:1-127](file://src/lib/reservas-grant-handler.ts#L1-L127)

## Consideraciones de rendimiento

### SSR bajo Node 26

Node `>= 26` es un requisito declarado. Bajo ese entorno, las siguientes prácticas son especialmente relevantes:

1. **Evita imports circulares entre loaders.** Los loaders hacen muchas llamadas paralelas a Strapi; un ciclo podría retrasar la resolución de módulos durante SSR.
2. **Prefiere `Promise.all` sobre llamadas encadenadas.** `kh-catalog-loader.ts` y `kh-resource-loader.ts` ya aplican este patrón.
3. **Mantén timeouts explícitos.** `strapi.ts` ya los define; no elimines `AbortSignal.timeout`.
4. **Degradación silenciosa de Redis.** `redis.ts` vuelve a `null` tras cinco intentos; no hagas suposiciones fuertes sobre Redis en SSR crítico.
5. **No caches grandes objetos sin TTL.** `cacheSet` acepta `ttlSeconds`; úsalo para evitar memoria acumulada en procesos largos.
6. **Serializa solo lo necesario.** Los loaders proyectan vistas públicas; evita propagar campos internos como `_rawGrants` o `_versions` a la respuesta final.
7. **Timeouts de webhooks cortos.** `notificar-core.mjs` usa 6 segundos; no aumentes ese valor sin necesidad.
8. **Timeouts de sincronización moderados.** `reservas-sync.ts` usa 8 a 15 segundos; considera batch si el volumen crece.

### Recomendaciones específicas por módulo

| Módulo | Recomendación |
|---|---|
| `kh-catalog-loader.ts` | Mantener pageSize razonable; agrupar por Map reduce iteraciones O(n) |
| `kh-resource-loader.ts` | Preferir `documentId` cuando se conoce; evita búsqueda por slug repetida |
| `mi-biblioteca-loader.ts` | Limitar concesiones paginadas; evaluar versión antes de cargar activos |
| `strapi.ts` | Reutilizar headers; no reconstruir token por llamada |
| `auth.ts` | No recrear `getConfiguredOperators` por petición crítica |
| `redis.ts` | Usar `cacheInvalidatePattern` con prefijo controlado |
| `private-storage.mjs` | Validar ruta antes de leer; `realpath` es caro |
| `reservas-sync.ts` | Procesar en lotes y reportar errores individuales |

[Esta sección ofrece orientación general y no analiza líneas específicas de código]

## Guía de solución de problemas

### Problema: recurso no aparece en catálogo público

Causas probables:

- `estado_editorial` no es `publicado` ni `en_actualizacion`.
- La marca no es pública según `isPartnerBrandPublic`.
- No hay versión vigente o oferta comercial válida.

Verifica primero el estado editorial y la marca, luego la versión vigente y la oferta.

**Fuentes de sección**
- [kh-catalog-loader.ts:82-124](file://src/lib/kh-catalog-loader.ts#L82-L124)

### Problema: versión no accesible por grant

Causas probables:

- Grant inactivo.
- Versión en borrador.
- Expiración vencida.
- Scope `fixed_version` no coincide.
- Scope `minor_updates` fuera de rango.
- `time_boxed` sin `expira_at`.

Usa `evaluateVersionAccess` y revisa el campo `reason`.

**Fuentes de sección**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Problema: relación DAG crea ciclo

`validateRelationGraph` detecta ciclos usando BFS sobre aristas del mismo tipo. Si falla con `cycle_detected`, revisa el grafo existente antes de insertar.

**Fuentes de sección**
- [kh-domain-core.mjs:161-213](file://src/lib/kh-domain-core.mjs#L161-L213)

### Problema: descarga privada devuelve 403

Causas probables:

- Ruta absoluta o con `..`.
- Archivo simbólico.
- Archivo fuera de `baseDir`.
- ACL no aprobó la solicitud.

Revisa `resolvePrivateFilePath` y la política de ACL correspondiente.

**Fuentes de sección**
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)

### Problema: webhook de Reservas rechazado

Causas probables:

- Falta `x-formacion-timestamp` o `x-formacion-signature`.
- Timestamp fuera de skew.
- Firma no coincide.
- Cuerpo no es JSON válido.

Usa `verifyCanonicalRequest` y registra `reason`.

**Fuentes de sección**
- [reservas-grant-handler.ts:17-37](file://src/lib/reservas-grant-handler.ts#L17-L37)
- [hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Problema: sesión de operador no persiste

Causas probables:

- `REDIS_URL` incorrecta.
- Redis no responde.
- `REDIS_KEY_PREFIX` inconsistente entre procesos.
- Token ausente en cookie.

Revisa `redis.ts` y `auth.ts`.

**Fuentes de sección**
- [redis.ts:1-84](file://src/lib/redis.ts#L1-L84)
- [auth.ts:130-193](file://src/lib/auth.ts#L130-L193)

## Conclusión

La capa `src/lib` del BFF Astro se apoya en tres pilares:

1. **Dominio explícito.** `kh-domain-core.mjs` define catálogos, semver, DAG y reglas de acceso sin depender de infraestructura.
2. **Loaders responsables.** Cada loader ensambla un conjunto coherente de datos desde Strapi y aplica reglas de dominio antes de exponer resultados.
3. **Contrato manual.** Los archivos `.d.mts` son el contrato real de tipos; no hay compilación sobre `.mjs`, por lo que la consistencia entre implementación y declaración es responsabilidad del desarrollador.

Las decisiones de diseño más importantes son:

- No mezclar sesión de operador con sesión de estudiante.
- Firmar integraciones con HMAC canónico.
- Guardar evidencia y recursos privados fuera de `public/uploads`.
- Servir contenido privado exclusivamente por endpoints del BFF con ACL.
- Degradar Redis silenciosamente para proteger SSR.
- Mantener timeouts explícitos en todas las llamadas externas.

Para mantener esta capa saludable, trata cada nuevo núcleo como un par `.mjs` / `.d.mts`, valida con `kh-domain-core.mjs` antes de persistir, y prueba loaders con datos mínimos de Strapi.

[Esta sección resume hallazgos sin analizar archivos específicos]