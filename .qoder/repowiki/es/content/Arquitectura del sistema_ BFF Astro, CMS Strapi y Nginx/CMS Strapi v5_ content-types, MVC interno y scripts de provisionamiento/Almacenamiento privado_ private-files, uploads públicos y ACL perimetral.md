# Almacenamiento privado: private-files, uploads públicos y ACL perimetral

<cite>
**Archivos referenciados en este documento**
- [nginx.conf](file://nginx.conf)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [auth.ts](file://src/lib/auth.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [bloque-descarga.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [evidencia-api.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [portafolio-evidencia-api.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [upload-activo.ts](file://src/pages/api/operacion/recursos/activos/upload.ts)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
- [private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [nginx-config.test.mjs](file://tests/nginx-config.test.mjs)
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

Este documento explica cómo el sistema protege los archivos privados de formación. El almacenamiento privado reside en `strapi/private-files/`, fuera del directorio público `strapi/public/uploads/`. No existen URLs públicas directas a ese contenido; todo acceso se realiza mediante endpoints del BFF Astro que aplican políticas de sesión, matrícula, titularidad y roles editoriales antes de leer un archivo binario del sistema de archivos.

El flujo de protección tiene tres capas:

1. **Perímetro nginx**: bloquea rutas sensibles como `/uploads/privado` y `/private-files` antes de que la solicitud llegue a Astro o Strapi.
2. **BFF Astro**: valida sesiones de estudiante u operador, consulta Strapi, aplica ACL y lee archivos desde el directorio privado.
3. **Capa privada de almacenamiento**: sanitiza rutas, evita path traversal y enlaces simbólicos, calcula SHA-256 y devuelve solo bytes autorizados.

Los dos planos de autenticación son independientes: la sesión de operador (`formacion_op_session`) y la sesión de estudiante (`formacion_session`). Ambos se resuelven desde Redis y se combinan con datos de Strapi para decidir si un archivo debe descargarse.

## Estructura del proyecto

La protección de archivos privados involucra principalmente:

| Capa | Responsable | Archivo clave |
|---|---|---|
| Perímetro web | nginx | [nginx.conf](file://nginx.conf) |
| Políticas de descarga pública | BFF | [downloads-acl.mjs](file://src/lib/downloads-acl.mjs) |
| Políticas de evidencia | BFF | [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs) |
| Lectura segura de archivos | Utilidad | [private-storage.mjs](file://src/lib/private-storage.mjs) |
| Sesión de operador | Autenticación interna | [auth.ts](file://src/lib/auth.ts) |
| Sesión de estudiante | Autenticación portal | [portal-auth.ts](file://src/lib/portal-auth.ts) |
| Concesiones y recursos | Núcleo de concesiones | [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs) |
| Descarga de activos | Endpoint BFF | [download.ts](file://src/pages/api/assets/[assetKey]/download.ts) |
| Descarga de bloques | Endpoint BFF | [bloque-descarga.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts) |
| Lectura de evidencia | Endpoint BFF | [evidencia-api.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts) |
| Evidencia pública de portafolio | Endpoint BFF | [portafolio-evidencia-api.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts) |
| Subida de activo privado | Endpoint operativo | [upload-activo.ts](file://src/pages/api/operacion/recursos/activos/upload.ts) |

```mermaid
graph TB
Nginx["Nginx<br/>nginx.conf"] --> Astro["BFF Astro SSR<br/>Astro 7"]
Nginx --> Strapi["Strapi 5<br/>PostgreSQL"]
Astro --> PrivateFS["Sistema de archivos<br/>strapi/private-files"]
Astro --> Strapi
Strapi --> PrivateFS
```

**Fuentes del diagrama**
- [nginx.conf:42-109](file://nginx.conf#L42-L109)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Componentes principales

### Bloqueo perimetral en nginx

nginx actúa como primera barrera. Las rutas administrativas sensibles de Strapi devuelven `403`. Las rutas privadas también devuelven `403` antes de llegar al backend:

- `/uploads/privado`
- `/private-files`
- `/app/private-files`

Las rutas públicas de Strapi bajo `/uploads` sí se proxyean a Strapi, pero no incluyen las subrutas privadas. Esto garantiza que el almacenamiento privado nunca sea accesible como recurso estático directo.

```mermaid
flowchart TD
Request["Solicitud HTTP"] --> CheckPrivado{"¿Ruta /uploads/privado,<br/>/private-files o /app/private-files?"}
CheckPrivado --> |Sí| Deny403["Devolver 403<br/>sin tocar Astro ni Strapi"]
CheckPrivado --> |No| CheckAdmin{"¿Ruta administrativa sensible?"}
CheckAdmin --> |Sí| Deny403
CheckAdmin --> |No| ProxyAstro["Proxy a Astro SSR"]
ProxyAstro --> Endpoints["Endpoints protegidos del BFF"]
Endpoints --> PrivateStorage["readPrivateFileSafe"]
PrivateStorage --> FileOK{"Archivo dentro del<br/>directorio privado?"}
FileOK --> |No| Deny403
FileOK --> |Sí| ReturnBytes["Devolver bytes firmados<br/>por política de acceso"]
```

**Fuentes del diagrama**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Fuentes de sección**
- [nginx.conf:42-109](file://nginx.conf#L42-L109)
- [nginx-config.test.mjs:9-27](file://tests/nginx-config.test.mjs#L9-L27)

### Política de descargas públicas

`canAccessResource` es una política mínima para recursos descargables asociados a lecciones. Si el recurso requiere matrícula, solo se permite cuando el estado es `activa` o `completada`. Los operadores se consideran con matrícula activa para permitir revisión sin depender exclusivamente de una matrícula de estudiante.

```mermaid
flowchart TD
Start["Entrada a canAccessResource"] --> Require{"requiereMatricula?"}
Require --> |No| Allow["Autorizar"]
Require --> |Sí| State{"matriculaEstado"}
State --> |activa| Allow
State --> |completada| Allow
State --> |otro valor| Deny["Denegar"]
```

**Fuentes del diagrama**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

### Política de evidencias

`canAccessEvidencia` es más estricta porque maneja entregables personales. Evalúa:

1. Existencia de la entrega.
2. Sesión de estudiante u operador.
3. Titularidad estudiantil mediante `documentId` o `subject_key`.
4. Permiso explícito `canReviewEvidencias` en la sesión de operador.
5. Rol `superadmin`.
6. Alcance por marca o programa editorial.

```mermaid
flowchart TD
Start["Entrada a canAccessEvidencia"] --> HasEntrega{"Existe entrega?"}
HasEntrega --> |No| NotFound["404 not_found"]
HasEntrega --> |Sí| HasSession{"Sesión de estudiante u operador?"}
HasSession --> |No| Unauth["401 unauthenticated"]
HasSession --> |Sí| IsOwner{"Estudiante titular?"}
IsOwner --> |Sí| OwnerOk["200 owner"]
IsOwner --> |No| IsOperator{"Operador autorizado?"}
IsOperator --> |Sin permiso| OpDenied["403 operator_without_review_permission"]
IsOperator --> |Superadmin| SuperOk["200 superadmin_reviewer"]
IsOperator --> |Marcas o programas coincidentes| ScopedOk["200 scoped_reviewer"]
IsOperator --> |Fuera de alcance| OutOfScope["403 operator_out_of_scope"]
IsOwner --> |Otro estudiante| NotOwner["403 not_owner"]
```

**Fuentes del diagrama**
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [evidencias-acl.test.mjs:17-84](file://tests/evidencias-acl.test.mjs#L17-L84)

### Almacenamiento privado seguro

`private-storage.mjs` centraliza la seguridad del sistema de archivos:

- `DEFAULT_PRIVATE_DIR` proviene de `PRIVATE_FILES_DIR` o `/app/private-files`.
- `sanitizeSegment` limpia identificadores de sujeto, marcas y programas.
- `sanitizeFilename` normaliza nombres de archivo.
- `resolvePrivateFilePath` rechaza rutas absolutas, backslashes, null bytes, segmentos `.` y `..`, y cualquier destino fuera del directorio base.
- `readPrivateFileSafe` verifica `lstat`, descarta enlaces simbólicos, resuelve la ruta real y lee el buffer.
- `writePrivateResourceFile` escribe activos bajo `recursos/<slug>/<semver>`.
- `writePrivateEvidenciaFile` escribe evidencias bajo `evidencias/<subjectKey>/<entregaId>`.

```mermaid
classDiagram
class PrivateStorage {
+DEFAULT_PRIVATE_DIR
+sanitizeSegment(value, fallback) string
+sanitizeFilename(filename, fallback) string
+resolvePrivateFilePath(baseDir, relativePath) object
+readPrivateFileSafe(baseDir, relativePath) Promise~object~
+writePrivateResourceFile(params) Promise~object~
+writePrivateEvidenciaFile(params) Promise~object~
}
class UploadEndpoint {
+POST(request) Response
}
class DownloadEndpoint {
+GET(request) Response
}
UploadEndpoint --> PrivateStorage : "escribe ruta privada"
DownloadEndpoint --> PrivateStorage : "lee ruta privada"
```

**Fuentes del diagrama**
- [private-storage.mjs:49-169](file://src/lib/private-storage.mjs#L49-L169)
- [upload-activo.ts:110-134](file://src/pages/api/operacion/recursos/activos/upload.ts#L110-L134)
- [download.ts:98-128](file://src/pages/api/assets/[assetKey]/download.ts#L98-L128)

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

## Vista general de la arquitectura

El sistema no expone archivos privados directamente. La secuencia típica es:

1. nginx recibe la solicitud.
2. nginx bloquea rutas privadas y administrativas.
3. nginx enruta el resto a Astro.
4. Astro resuelve sesión de estudiante y/o operador.
5. Astro consulta Strapi para obtener metadatos del recurso o entrega.
6. Astro aplica la política ACL correspondiente.
7. Astro lee el archivo desde `strapi/private-files` mediante `readPrivateFileSafe`.
8. Astro devuelve bytes con cabeceras `private, no-store` y `X-Content-Type-Options: nosniff`.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx"
participant Astro as "BFF Astro"
participant Strapi as "Strapi"
participant FS as "strapi/private-files"
Cliente->>Nginx : GET /api/assets/{assetKey}/download
Nginx->>Nginx : Verificar bloqueo perimetral
Nginx->>Astro : Proxy a Astro SSR
Astro->>Astro : Resolver sesiones
Astro->>Strapi : Consultar activo y concesiones
Strapi-->>Astro : Metadatos del activo
Astro->>Astro : Aplicar evaluateAssetDownloadAccess
Astro->>FS : readPrivateFileSafe(ruta_privada)
FS-->>Astro : Buffer + SHA-256
Astro-->>Cliente : Bytes protegidos
```

**Fuentes del diagrama**
- [nginx.conf:42-136](file://nginx.conf#L42-L136)
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

## Análisis detallado por componente

### Endpoint de descarga de activos

`/api/assets/[assetKey]/download` es el punto principal para descargar activos vinculados a versiones de recursos de conocimiento.

Valida:

- Formato de `assetKey`.
- Sesión de estudiante y operador.
- Activo en Strapi.
- Acceso editorial del operador.
- Concesiones de acceso.
- Integridad SHA-256 del archivo.
- Nombre de archivo sanitizado.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "assets/[assetKey]/download"
participant Auth as "portal-auth / auth"
participant Strapi as "Strapi"
participant Grant as "kh-grant-core"
participant Storage as "private-storage"
Cliente->>Astro : GET /api/assets/{assetKey}/download
Astro->>Auth : getPortalSession + getAdminSession
Astro->>Strapi : Buscar activo-conocimiento
Strapi-->>Astro : Activo + versión + recurso
Astro->>Grant : evaluateAssetDownloadAccess
Grant-->>Astro : allowed + status
Astro->>Storage : readPrivateFileSafe(ruta_privada)
Storage-->>Astro : Buffer + sha256
Astro-->>Cliente : Respuesta binaria protegida
```

**Fuentes del diagrama**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

**Fuentes de sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

### Endpoint de descarga de bloques de lección

`/api/descargas/[leccionId]/[bloqueIndex]` soporta dos modelos:

1. Modelo KH-02+ con `activo_key`: delega validación estricta a `evaluateAssetDownloadAccess`.
2. Modelo legacy con `ruta_privada` o `archivo.url`: usa `canAccessResource` y matrícula.

Para el modelo legacy, el endpoint aplica un fallback por concesión de acceso antes de consultar matrículas, pero nunca permite que una concesión revocada o expirada eluda la protección.

```mermaid
flowchart TD
Start["GET /descargas/{leccionId}/{bloqueIndex}"] --> Params{"Parámetros válidos?"}
Params --> |No| Error400["400 parámetros inválidos"]
Params --> |Sí| LoadLeccion["Cargar lección publicada o draft"]
LoadLeccion --> BlockType{"Bloque con activo_key?"}
BlockType --> |Sí| StrictGrant["evaluateAssetDownloadAccess"]
BlockType --> |No| LegacyCheck{"requiere_matricula?"}
LegacyCheck --> |No| ReadLegacy["Leer ruta o proxy Strapi"]
LegacyCheck --> |Sí| SessionCheck{"Sesión requerida?"}
SessionCheck --> |No| Error401["401 autenticación requerida"]
SessionCheck --> |Sí| GrantFallback{"Concesión vigente?"}
GrantFallback --> |Sí| MatriculaActiva["matriculaEstado = activa"]
GrantFallback --> |No| QueryMatricula["Consultar matrícula"]
QueryMatricula --> CanAccess{"canAccessResource?"}
CanAccess --> |Sí| ReadLegacy
CanAccess --> |No| Error403["403 sin matrícula activa"]
StrictGrant --> ReadLegacy
ReadLegacy --> Return["Devolver archivo protegido"]
```

**Fuentes del diagrama**
- [bloque-descarga.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [bloque-descarga.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)

### Endpoint de lectura de evidencia privada

`/api/evidencias/[entregaId]/archivo` protege entregables personales. Requiere sesión de estudiante u operador y aplica `canAccessEvidencia`.

Si la evidencia tiene `archivo_privado_ruta`, se lee desde el sistema de archivos privado. Si solo tiene `archivo.url`, se hace un proxy hacia Strapi con token opcional.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "evidencias/[entregaId]/archivo"
participant Auth as "portal-auth / auth"
participant Strapi as "Strapi"
participant ACL as "evidencias-acl"
participant Storage as "private-storage"
Cliente->>Astro : GET /api/evidencias/{entregaId}/archivo
Astro->>Auth : Resolver sesiones
Astro->>Strapi : Cargar entrega-practica
Strapi-->>Astro : Entrega + matricula + archivo
Astro->>ACL : canAccessEvidencia(entrega, sesiones)
ACL-->>Astro : allowed + status
Astro->>Storage : readPrivateFileSafe(ruta_privada)
Storage-->>Astro : Buffer protegido
Astro-->>Cliente : Respuesta binaria
```

**Fuentes del diagrama**
- [evidencia-api.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

**Fuentes de sección**
- [evidencia-api.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

### Endpoint de evidencia pública de portafolio

`/api/portafolio/evidencias/[entregaId]/archivo` es diferente porque puede exponer evidencia públicamente, pero solo cuando `isEntregaFilePubliclyAuthorized` lo permite. Este endpoint usa `inline` en lugar de `attachment` y siempre aplica `Cache-Control: no-store`.

```mermaid
flowchart TD
Start["GET /portafolio/evidencias/{entregaId}/archivo"] --> Exists{"Entrega encontrada?"}
Exists --> |No| NotFound["404 evidencia no encontrada"]
Exists --> |Sí| PublicCheck{"¿Autorizada públicamente?"}
PublicCheck --> |No| Forbidden["403 evidencia privada o consentimiento revocado"]
PublicCheck --> |Sí| HasPrivate{"¿archivo_privado_ruta?"}
HasPrivate --> |Sí| ReadPrivate["readPrivateFileSafe"]
HasPrivate --> |No| HasUrl{"¿archivo.url?"}
HasUrl --> |Sí| ProxyStrapi["Proxy a Strapi"]
HasUrl --> |No| NoFile["404 sin archivo adjunto"]
ReadPrivate --> Return["Respuesta inline protegida"]
ProxyStrapi --> Return
```

**Fuentes del diagrama**
- [portafolio-evidencia-api.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

**Fuentes de sección**
- [portafolio-evidencia-api.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)

### Subida de activo privado

`/api/operacion/recursos/activos/upload` es un endpoint operativo. Requiere operador con capacidad `MANAGE_VERSIONS_ASSETS`, valida extensión, tamaño máximo de 15 MB, visibilidad y rol de entregable.

El archivo se escribe en `strapi/private-files` mediante `writePrivateResourceFile`, se registra SHA-256, MIME y tamaño, y luego se crea el registro de `activos-conocimiento`. La respuesta incluye `downloadUrl` apuntando al endpoint protegido, no al archivo crudo.

```mermaid
flowchart TD
Start["POST /api/operacion/recursos/activos/upload"] --> Auth{"Operador autorizado?"}
Auth --> |No| OpError["Error de operación"]
Auth --> |Sí| FormData{"FormData válido?"}
FormData --> |No| BadRequest["400 multipart/form-data requerido"]
FormData --> |Sí| Size{"Tamaño <= 15 MB?"}
Size --> |No| TooLarge["400 supera límite permitido"]
Size --> |Sí| Ext{"Extensión permitida?"}
Ext --> |No| BadExt["400 extensión no permitida"]
Ext --> |Sí| Bundle{"Recurso publicado o draft?"}
Bundle --> |No| NotFound["404 recurso no encontrado"]
Bundle --> |Sí| Capability{"Capacidad editorial válida?"}
Capability --> |No| ScopeError["Error de ámbito editorial"]
Capability --> |Sí| Write["writePrivateResourceFile"]
Write --> Create["Crear activo-conocimiento"]
Create --> Audit["Registrar auditoría de gobernanza"]
Audit --> Success["Devolver downloadUrl protegido"]
```

**Fuentes del diagrama**
- [upload-activo.ts:33-171](file://src/pages/api/operacion/recursos/activos/upload.ts#L33-L171)
- [private-storage.mjs:137-151](file://src/lib/private-storage.mjs#L137-L151)

**Fuentes de sección**
- [upload-activo.ts:1-172](file://src/pages/api/operacion/recursos/activos/upload.ts#L1-L172)

### Sesiones de estudiante y operador

Las sesiones no viajan como credenciales planas. El BFF extrae tokens de cookies y los resuelve desde Redis:

- `getPortalSessionToken` y `createPortalSession` gestionan `formacion_session`.
- `getAdminSessionToken` y `createAdminSession` gestionan `formacion_op_session`.
- `verifyOperatorCredentials` compara bcrypt o contraseña plana según configuración.
- `getPortalSession` y `getAdminSession` devuelven `null` si Redis no está disponible o el token expira.

```mermaid
classDiagram
class PortalAuth {
+getPortalSessionToken(cookieHeader) string
+createPortalSession(session) string
+getPortalSession(token) PortalSession
+destroyPortalSession(token) void
}
class AdminAuth {
+getAdminSessionToken(cookieHeader) string
+createAdminSession(operator) string
+getAdminSession(token) OperatorSession
+verifyOperatorCredentials(user, pass) OperatorSession
+destroyAdminSession(token) void
}
class Redis {
+set(key, value, EX) Promise
+get(key) Promise
+del(key) Promise
}
PortalAuth --> Redis : "almacena sesión de estudiante"
AdminAuth --> Redis : "almacena sesión de operador"
```

**Fuentes del diagrama**
- [portal-auth.ts:35-145](file://src/lib/portal-auth.ts#L35-L145)
- [auth.ts:104-208](file://src/lib/auth.ts#L104-L208)

**Fuentes de sección**
- [portal-auth.ts:1-220](file://src/lib/portal-auth.ts#L1-L220)
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)

## Análisis de dependencias

Los endpoints dependen de capas claramente separadas:

- nginx depende únicamente de su configuración y de los upstreams definidos.
- Los endpoints del BFF dependen de `private-storage.mjs`, `auth.ts`, `portal-auth.ts`, `strapiFetch` y, cuando corresponde, `kh-grant-core.mjs`.
- `private-storage.mjs` depende de `node:crypto`, `node:fs/promises` y `node:path`.
- `evidencias-acl.mjs` depende de `sanitizeSegment` de `private-storage.mjs`.
- `downloads-acl.mjs` es autónomo y solo evalúa matrícula.

```mermaid
graph LR
Nginx["nginx.conf"] --> Astro["BFF Astro"]
Astro --> PrivateStorage["private-storage.mjs"]
Astro --> DownloadsACL["downloads-acl.mjs"]
Astro --> EvidenciasACL["evidencias-acl.mjs"]
Astro --> PortalAuth["portal-auth.ts"]
Astro --> AdminAuth["auth.ts"]
Astro --> GrantCore["kh-grant-core.mjs"]
PrivateStorage --> Crypto["node:crypto"]
PrivateStorage --> FS["node:fs/promises"]
PrivateStorage --> Path["node:path"]
```

**Fuentes del diagrama**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Consideraciones de rendimiento

Para archivos binarios grandes, estas prácticas reducen riesgos y mejoran el comportamiento del sistema:

| Recomendación | Razón |
|---|---|
| Mantener `Cache-Control: private, no-store` en respuestas protegidas | Evita cachés intermedias y CDNs compartidos. |
| Usar `X-Content-Type-Options: nosniff` | Impide interpretación errónea del tipo MIME. |
| Validar tamaño antes de escribir | El endpoint de subida limita a 15 MB; ajusta según infraestructura. |
| Calcular SHA-256 solo después de validar acceso | Reduce trabajo innecesario para solicitudes denegadas. |
| Preferir lectura directa del buffer sobre streaming temporal | Simplifica verificación de integridad en activos críticos. |
| Limitar `client_max_body_size` por ubicación | nginx ya configura límites distintos para `/admin` y `/`. |
| No exponer rutas privadas en proxies estáticos | nginx ya devuelve `403` antes de Astro o Strapi. |
| Revisar permisos de directorio `0o750` y archivos `0o640` | Minimiza exposición accidental del sistema de archivos. |
| Monitorear errores de `readPrivateFileSafe` | Diferencia entre `404` y `403` ayuda a detectar path traversal o archivos faltantes. |
| Separar entornos de staging y producción | Cada despliegue debe tener su propio `PRIVATE_FILES_DIR`, Redis y token de Strapi. |

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `403` inmediato desde nginx | Solicitud apunta a `/uploads/privado`, `/private-files` o `/app/private-files` | Usar el endpoint BFF correspondiente. |
| `401` en evidencias | Falta sesión de estudiante u operador | Iniciar sesión como estudiante o operador. |
| `403 not_owner` | Otro estudiante intenta acceder | Verificar `documentId` o `subject_key`. |
| `403 operator_without_review_permission` | Operador sin `canReviewEvidencias` | Configurar permiso editorial adecuado. |
| `403 operator_out_of_scope` | Operador fuera de marca o programa | Ajustar `marcas` o `programas`. |
| `404 asset_not_found` | `assetKey` inexistente | Verificar registro en `activos-conocimiento`. |
| `integrity_mismatch` | SHA-256 del archivo no coincide | Reemplazar archivo o corregir metadatos. |
| `private_file_unavailable` | Ruta privada no existe o no es archivo regular | Verificar `ruta_privada` y permisos. |
| `path traversal` rechazado | Ruta absoluta, `..`, `\`, null byte o symlink | Corregir origen de la ruta; nunca confiar en cliente. |
| Redis no disponible | Servicio Redis caído | Sesiones devuelven `null`; revisar disponibilidad. |
| Token expirado | TTL de sesión vencido | Renovar sesión de estudiante u operador. |

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [download.ts:107-131](file://src/pages/api/assets/[assetKey]/download.ts#L107-L131)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [auth.ts:147-181](file://src/lib/auth.ts#L147-L181)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)

## Conclusión

El almacenamiento privado de Strapi se protege mediante tres capas complementarias:

1. nginx bloquea rutas sensibles antes de que Astro o Strapi procesen la solicitud.
2. El BFF Astro aplica políticas de sesión, matrícula, titularidad y roles editoriales.
3. `private-storage.mjs` garantiza que solo archivos dentro del directorio privado se lean, calcula SHA-256 y niega path traversal o enlaces simbólicos.

Los endpoints documentados son la única superficie de salida para archivos privados:

- `/api/assets/[assetKey]/download`
- `/api/descargas/[leccionId]/[bloqueIndex]`
- `/api/evidencias/[entregaId]/archivo`
- `/api/portafolio/evidencias/[entregaId]/archivo`

No existen URLs públicas directas a `strapi/private-files/`. Cualquier cambio futuro debe preservar esta regla, mantener las políticas ACL existentes y seguir usando Redis, Strapi y el sistema de archivos privado como capas separadas.