# Descargas seguras de activos privados y ACL

<cite>
**Archivos referenciados en este documento**
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [bloqueIndex.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [nginx.conf](file://nginx.conf)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [nginx-config.test.mjs](file://tests/nginx-config.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relevante para descargas privadas](#estructura-del-proyecto-relevante-para-descargas-privadas)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de los endpoints](#análisis-detallado-de-los-endpoints)
6. [Políticas de acceso y transporte privado](#políticas-de-acceso-y-transporte-privado)
7. [Protección perimetral con nginx](#protección-perimetral-con-nginx)
8. [Modelo de datos y versiones](#modelo-de-datos-y-versiones)
9. [Análisis de dependencias](#análisis-de-dependencias)
10. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
11. [Guía de solución de problemas](#guía-de-solución-de-problemas)
12. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el sistema expone archivos privados de evidencias y recursos sin crear URLs públicas directas. Los binarios se guardan bajo `strapi/private-files/`, fuera de `strapi/public/uploads/`, y solo pueden leerse mediante rutas controladas por el BFF Astro:

- `GET /api/assets/[assetKey]/download`
- `GET /api/descargas/[leccionId]/[bloqueIndex]`

El flujo exige sesión, concesión activa o matrícula legacy válida, lectura segura desde almacenamiento privado, verificación de integridad SHA-256 y cabeceras que impiden caché público. Nginx bloquea explícitamente las rutas internas de Strapi y el directorio privado para que una configuración errónea no convierta un archivo privado en un recurso público.

La decisión técnica está respaldada por el ADR sobre almacenamiento privado y descarga segura, que prohíbe guardar entregables privados en `/public/uploads` y obliga a servir descargas exclusivamente por el BFF con validación de `AccessGrant` o matrícula legacy.

**Fuentes de sección**
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L1-L18)

## Estructura del proyecto relevante para descargas privadas

Las descargas privadas cruzan tres capas separadas:

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Perímetro web | Bloquea rutas sensibles y enruta al BFF | `nginx.conf` |
| BFF Astro | Valida sesión, concesiones, matrícula y versión | `src/pages/api/assets/[assetKey]/download.ts` y `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` |
| Almacenamiento privado | Resuelve ruta, valida sandbox y lee buffer | `src/lib/private-storage.mjs` |
| Políticas de dominio | Concesiones, identidad, matrícula y semver | `src/lib/kh-grant-core.mjs` y `src/lib/downloads-acl.mjs` |
| Base de datos | Activo, versión, recurso, programa, matrícula y concesiones | Strapi sobre PostgreSQL |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> Nginx["Nginx"]
Nginx --> BFF["BFF Astro SSR"]
BFF --> Strapi["Strapi API"]
BFF --> Storage["Almacenamiento privado"]
Strapi --> BD["PostgreSQL"]
Storage --> FS["Sistema de archivos strapi/private-files"]
Nginx -.-> Bloqueo["Bloqueo de rutas privadas"]
BFF -.-> ACL["ACL y concesiones"]
```

**Fuentes de diagrama**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Componentes principales

### Endpoint de activo por clave

`GET /api/assets/[assetKey]/download` es la ruta canónica para activos migrados KH-02+. Recibe una `assetKey` alfanumérica limpia, resuelve el activo, su versión y su recurso, evalúa la concesión y devuelve el archivo desde `strapi/private-files/`.

Características clave:

- Rechaza `assetKey` vacía o con caracteres inválidos.
- Carga en paralelo la sesión portal, la sesión de operador y el activo desde Strapi.
- Si hay sesión portal, carga hasta 50 concesiones asociadas al recurso y al sujeto o estudiante.
- Llama a `evaluateAssetDownloadAccess` con `isMigratedResource: true`.
- Compara SHA-256 contra `activo.sha256`.
- Devuelve `Content-Disposition: attachment`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag` con el hash.

**Fuentes de sección**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)

### Endpoint de lección y bloque

`GET /api/descargas/[leccionId]/[bloqueIndex]` atiende dos caminos:

1. **Camino moderno:** si el bloque tiene `activo_key`, busca el activo y delega toda la autorización a `evaluateAssetDownloadAccess`.
2. **Camino legacy:** si el bloque requiere matrícula, verifica sesión, revisa concesiones activas primero y luego consulta matrícula legacy.

También soporta `bloque.ruta_privada` y `bloque.archivo.url`, pero ambos caminos aplican sanitización, cabeceras privadas y protección contra caché público.

**Fuentes de sección**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

### Política mínima de descarga

`canAccessResource` implementa la regla más simple para el camino legacy: si el recurso requiere matrícula, solo permite estados `activa` o `completada`.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:1-14](file://tests/downloads-acl.test.mjs#L1-L14)

### Transporte seguro desde almacenamiento privado

`private-storage.mjs` define:

- `DEFAULT_PRIVATE_DIR`, derivado de `PRIVATE_FILES_DIR` o `/app/private-files`.
- `resolvePrivateFilePath`, que rechaza rutas absolutas, backslashes, nulos, segmentos `.` o `..`, enlaces simbólicos y cualquier salida del directorio base.
- `readPrivateFileSafe`, que usa `realpath` antes y después de la resolución, verifica `lstat`, evita symlinks y devuelve buffer, MIME y tamaño.
- `sanitizeFilename` y `detectMimeType` para nombres seguros y tipos por extensión.
- `writePrivateResourceFile` y `writePrivateEvidenciaFile` para escritura ordenada por slug, semver o sujeto.

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [private-storage.test.mjs:1-69](file://tests/private-storage.test.mjs#L1-L69)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Nginx as "Nginx"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant Storage as "private-storage.mjs"
participant FS as "strapi/private-files"
Cliente->>Nginx : "GET /api/assets/[assetKey]/download"
Nginx->>BFF : "Proxy a Astro SSR"
BFF->>BFF : "Validar assetKey y sesiones"
BFF->>Strapi : "Consultar activo, versión y recurso"
Strapi-->>BFF : "Activo con metadata"
BFF->>Strapi : "Consultar concesiones si hay sesión"
Strapi-->>BFF : "Concesiones"
BFF->>BFF : "evaluateAssetDownloadAccess"
BFF->>Storage : "readPrivateFileSafe(ruta_privada)"
Storage->>FS : "Leer archivo dentro del sandbox"
FS-->>Storage : "Buffer"
Storage-->>BFF : "Buffer, MIME y nombre"
BFF->>BFF : "Verificar SHA-256 y generar ETag"
BFF-->>Cliente : "Descarga privada con Cache-Control : private, no-store"
```

**Fuentes de diagrama**
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

## Análisis detallado de los endpoints

### GET /api/assets/[assetKey]/download

#### Flujo de autorización

```mermaid
flowchart TD
Inicio["Entrada con assetKey"] --> ValidarClave["Validar formato alfanumérico limpio"]
ValidarClave --> ClaveOk{"¿Clave válida?"}
ClaveOk --> |No| Error400["400 invalid_asset_key"]
ClaveOk --> |Sí| Consultar["Cargar sesión portal, sesión operador y activo"]
Consultar --> ActivoOk{"¿Activo encontrado?"}
ActivoOk --> |No| Error404["404 asset_not_found"]
ActivoOk --> |Sí| CargarGrants["Cargar concesiones si hay recurso y sesión"]
CargarGrants --> Evaluar["evaluateAssetDownloadAccess"]
Evaluar --> Permitido{"¿Acceso permitido?"}
Permitido --> |No| Denegado["401, 403 o 404 según código"]
Permitido --> |Sí| LeerArchivo["readPrivateFileSafe"]
LeerArchivo --> ArchivoOk{"¿Archivo disponible?"}
ArchivoOk --> |No| ErrorArchivo["404 o 500 private_file_unavailable"]
ArchivoOk --> |Sí| Hash["Calcular SHA-256"]
Hash --> Coincide{"¿Coincide con activo.sha256?"}
Coincide --> |No| Integridad["500 integrity_mismatch"]
Coincide --> |Sí| Descargar["200 con ETag y cabeceras privadas"]
```

**Fuentes de diagrama**
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)

#### Respuestas esperadas

| Situación | Código | Cuerpo o comportamiento |
|---|---:|---|
| `assetKey` vacío o con caracteres inválidos | 400 | `{ ok: false, error: "assetKey inválido", code: "invalid_asset_key" }` |
| Activo no encontrado en Strapi | 404 | `{ ok: false, error: "Activo no encontrado", code: "asset_not_found" }` |
| Sesión o concesión insuficiente | 401, 403 o 404 | Mensaje adaptado al estado; código por defecto `access_denied` |
| Archivo privado ausente o inaccesible | 404 o 500 | `{ ok: false, error: "No se pudo recuperar el archivo solicitado.", code: "private_file_unavailable" }` |
| SHA-256 diferente | 500 | `{ ok: false, error: "Fallo de verificación de integridad del archivo.", code: "integrity_mismatch" }` |
| Éxito | 200 | Buffer binario con `Content-Disposition: attachment`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag` |

**Fuentes de sección**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)

### GET /api/descargas/[leccionId]/[bloqueIndex]

#### Flujo híbrido moderno y legacy

```mermaid
flowchart TD
Entrada["leccionId + bloqueIndex"] --> Parametros{"¿Parámetros válidos?"}
Parametros --> |No| ErrorParametro["400 Parámetros inválidos"]
Parametros --> |Sí| BuscarLeccion["Buscar lección publicada o borrador si es operador"]
BuscarLeccion --> BloqueOk{"¿Bloque existe y es recurso-descargable?"}
BloqueOk --> |No| NoEncontrado["404 Recurso descargable no encontrado"]
BloqueOk --> |Sí| TieneActivo{"¿Bloque.activo_key presente?"}
TieneActivo --> |Sí| RutaModerna["Ruta moderna: validar activo y evaluateAssetDownloadAccess"]
TieneActivo --> |No| RequiereMatricula{"¿requiere_matricula?"}
RequiereMatricula --> |No| SinMatricula["Permitir sin matrícula"]
RequiereMatricula --> |Sí| EsOperador{"¿Es operador?"}
EsOperador --> |Sí| MatriculaActivada["matriculaEstado = activa"]
EsOperador --> |No| NecesitaSesion{"¿Hay sesión portal?"}
NecesitaSesion --> |No| Autenticacion["401 Autenticación requerida"]
NecesitaSesion --> |Sí| GrantsPrimero["Revisar concesiones activas primero"]
GrantsPrimero --> GrantsOk{"¿Concesión activa?"}
GrantsOk --> |No| Revocada["403 concesión revocada o expirada"]
GrantsOk --> |Sí| MatriculaActivada
MatriculaActivada --> CanAccess{"canAccessResource"}
SinMatricula --> CanAccess
CanAccess --> |No| SinMatriculaError["403 No tienes matrícula activa"]
CanAccess --> |Sí| Servir["Servir ruta_privada o archivo externo"]
```

**Fuentes de diagrama**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

#### Reglas importantes

- El índice posicional `bloqueIndex` debe ser entero no negativo.
- La búsqueda intenta primero `status: 'published'`; si falla y el usuario es operador, intenta `draft`.
- El camino moderno delega toda evaluación a `evaluateAssetDownloadAccess`.
- El camino legacy nunca permite que una matrícula legacy anule una concesión revocada o expirada.
- Las respuestas de error usan mensajes simples y `Cache-Control: private, no-store`.

**Fuentes de sección**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

## Políticas de acceso y transporte privado

### Evaluación de concesiones

`evaluateAssetDownloadAccess` recibe activo, versión, recurso, sesión, indicador de operador, permiso editorial por marca y lista de concesiones. En ambos endpoints se pasa `isMigratedResource: true`, lo que indica que el activo pertenece al modelo KH-02+ y debe evaluarse con reglas estrictas de AccessGrant.

Los errores devueltos incluyen:

- `allowed: false`
- `status`: 401, 403 o 404
- `code`: por ejemplo `access_denied`

**Fuentes de sección**
- [download.ts:75-96](file://src/pages/api/assets/[assetKey]/download.ts#L75-L96)
- [bloqueIndex.ts:80-95](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L80-L95)
- [kh-grant-core.mjs:214-260](file://src/lib/kh-grant-core.mjs#L214-L260)

### Matrícula legacy

El endpoint de lección aplica esta prioridad:

1. Operador → matrícula considerada activa.
2. Sesión portal → revisar concesiones activas primero.
3. Si no hay concesión activa → consultar matrícula por `estudiante` y `programa`.
4. `canAccessResource` acepta solo `activa` o `completada`.

**Fuentes de sección**
- [bloqueIndex.ts:117-173](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L117-L173)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

### Sanitización y sandbox de archivos

`private-storage.mjs` protege contra:

- Rutas absolutas.
- Backslashes.
- Caracteres nulos.
- Segmentos `.` o `..`.
- Enlaces simbólicos.
- Archivos fuera del directorio base tras resolver `realpath`.
- Directorios o archivos inexistentes.

```mermaid
flowchart TD
Entrada["ruta_privada"] --> Normalizar["Normalizar y limpiar"]
Normalizar --> Bloqueos{"¿Contiene path traversal, absoluto, null o ..?"}
Bloqueos --> |Sí| Rechazar["403 Ruta inválida"]
Bloqueos --> |No| Resolver["Resolver targetPath"]
Resolver --> VerificarBase{"¿targetPath sigue dentro de baseDir?"}
VerificarBase --> |No| Rechazar
VerificarBase --> |Sí| Stat["lstat del destino"]
Stat --> Existe{"¿Existe y es archivo regular?"}
Existe --> |No| NoEncontrado["404 Archivo privado no encontrado"]
Existe --> |Sí| Realpath["realpath final"]
Realpath --> Dentro{"¿Dentro de baseReal?"}
Dentro --> |No| Rechazar
Dentro --> |Sí| Leer["fs.readFile"]
Leer --> Ok["ok: true, buffer, mimeType, filename"]
```

**Fuentes de diagrama**
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Fuentes de sección**
- [private-storage.mjs:28-110](file://src/lib/private-storage.mjs#L28-L110)
- [private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

## Protección perimetral con nginx

Nginx actúa como primera barrera antes de que el BFF procese la solicitud. Las reglas relevantes son:

| Ruta | Acción | Motivo |
|---|---|---|
| `/users-permissions/*`, `/content-type-builder/*` | 403 | Bloqueo administrativo sensible |
| `/uploads/privado` | 403 | Evita exposición directa de subcarpetas privadas |
| `/private-files` | 403 | Bloquea acceso directo al almacenamiento privado |
| `/app/private-files` | 403 | Bloquea la ruta interna usada por el contenedor |
| `/admin` | Proxy a Strapi sin duplicar `security-headers.conf` | Panel administrado por Strapi |
| `/uploads` | Proxy a Strapi con caché público | Solo contenido público intencional |

Esta capa es obligatoria porque incluso si el BFF fallara, una configuración incorrecta no debería convertir `strapi/private-files/` en un recurso público.

**Fuentes de sección**
- [nginx.conf:42-70](file://nginx.conf#L42-L70)
- [nginx.conf:102-136](file://nginx.conf#L102-L136)
- [nginx-config.test.mjs:9-27](file://tests/nginx-config.test.mjs#L9-L27)

## Modelo de datos y versiones

Las descargas dependen de varios registros de Strapi:

| Registro | Rol en la descarga |
|---|---|
| `activos-conocimiento` | Contiene `asset_key`, `ruta_privada`, `nombre_archivo`, `mime_type`, `sha256` y relación con versión |
| `version-recurso` | Vincula activo con recurso y metadatos de versión |
| `recurso-conocimiento` | Contiene `documentId`, marca y programa de aprendizaje |
| `concesiones-acceso` | Autoriza descarga por recurso, sujeto o estudiante |
| `matriculas` | Fallback legacy por estudiante y programa |
| `lecciones` | Fuente del bloque descargable y su posición |

### Comparación semver según `version_scope`

La comparación de versiones no ocurre directamente en los endpoints de descarga; estos pasan activo, versión y recurso a `evaluateAssetDownloadAccess`. Esa función depende de `evaluateVersionAccess` importado desde `kh-domain-core.mjs`, que es donde reside la lógica real de semver y `version_scope`. Por tanto:

- El endpoint valida que exista un activo válido.
- El endpoint valida que haya sesión o permiso de operador cuando corresponde.
- La decisión de qué versión del recurso puede descargar el estudiante se delega a la función de dominio.

Esto mantiene los endpoints pequeños y centraliza la política de versiones en el núcleo de dominio.

**Fuentes de sección**
- [download.ts:31-43](file://src/pages/api/assets/[assetKey]/download.ts#L31-L43)
- [download.ts:75-84](file://src/pages/api/assets/[assetKey]/download.ts#L75-L84)
- [bloqueIndex.ts:54-89](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L54-L89)
- [kh-grant-core.mjs:1](file://src/lib/kh-grant-core.mjs#L1)

## Análisis de dependencias

```mermaid
graph LR
Download["assets/[assetKey]/download.ts"] --> PrivateStorage["private-storage.mjs"]
Download --> GrantCore["kh-grant-core.mjs"]
Download --> PortalAuth["portal-auth"]
Download --> Auth["auth"]
Download --> Strapi["strapi"]
Bloque["descargas/[leccionId]/[bloqueIndex].ts"] --> PrivateStorage
Bloque --> DownloadsAcl["downloads-acl.mjs"]
Bloque --> GrantCore
Bloque --> PortalAuth
Bloque --> Auth
Bloque --> Strapi
PrivateStorage --> FS["node:fs"]
PrivateStorage --> Crypto["node:crypto"]
PrivateStorage --> Path["node:path"]
Nginx["nginx.conf"] --> BFF["BFF Astro"]
Nginx -.-> StrapiDirect["Strapi uploads públicos"]
```

**Fuentes de diagrama**
- [download.ts:1-9](file://src/pages/api/assets/[assetKey]/download.ts#L1-L9)
- [bloqueIndex.ts:1-12](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L12)
- [private-storage.mjs:1-3](file://src/lib/private-storage.mjs#L1-L3)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

**Fuentes de sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)

## Consideraciones de rendimiento

- Ambos endpoints cargan en paralelo sesiones y metadatos cuando es posible, reduciendo latencia inicial.
- La lectura de archivo se hace con `fs.readFile` sobre un buffer ya resuelto por `realpath`, evitando lecturas adicionales.
- El `ETag` se calcula con SHA-256 del buffer leído; esto añade CPU pero garantiza integridad y revalidación segura.
- `Cache-Control: private, no-store` impide que CDNs o proxies cacheen contenido vinculado a identidad.
- El endpoint de lección limita concesiones a 50 registros por petición.
- El endpoint de activo limita la búsqueda de activo a un registro con `pageSize: 1`.

Optimizaciones recomendadas sin romper seguridad:

- Mantener `pageSize` pequeño y evitar `populate: '*'` en producción para activos críticos.
- Registrar métricas de fallos por código: `invalid_asset_key`, `asset_not_found`, `access_denied`, `private_file_unavailable`, `integrity_mismatch`.
- Monitorear coincidencias SHA-256 fallidas, ya que indican corrupción o manipulación del archivo.
- No exponer mensajes internos con rutas reales ni nombres de archivo crudos en logs sensibles.

[No se añaden fuentes específicas porque esta sección resume comportamientos ya documentados arriba]

## Guía de solución de problemas

### Problema: permisos denegados al leer archivos privados

**Síntomas:** respuesta 403 o mensaje “Ruta inválida”.

**Causas probables:**

- `ruta_privada` contiene `\`, `/` absoluto, nulo o segmento `..`.
- El archivo fue movido fuera del directorio base.
- El archivo es un enlace simbólico.
- El usuario del proceso no tiene permiso de lectura sobre el archivo o directorio.

**Acciones:**

1. Verifica que `PRIVATE_FILES_DIR` apunte a `/app/private-files` o al volumen correcto.
2. Confirma que el archivo exista exactamente en `ruta_privada`.
3. Revisa permisos Unix: directorio `0o750` y archivo `0o640` según la escritura.
4. No uses rutas relativas ni nombres de archivo con espacios o caracteres especiales sin pasar por `sanitizeFilename`.

**Fuentes de sección**
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [private-storage.test.mjs:44-63](file://tests/private-storage.test.mjs#L44-L63)

### Problema: clave de activo inválida

**Síntomas:** 400 con `invalid_asset_key`.

**Causas:**

- `assetKey` vacío.
- Caracteres permitidos restringidos a alfanuméricos, punto, guion bajo y guion medio.

**Acciones:**

- Usa el `asset_key` exacto almacenado en `activos-conocimiento`.
- No incluyas rutas, extensiones ni espacios.
- Genera claves deterministas durante migración para facilitar auditoría.

**Fuentes de sección**
- [download.ts:21-24](file://src/pages/api/assets/[assetKey]/download.ts#L21-L24)

### Problema: versión desactualizada o sin concesión

**Síntomas:** 401, 403 o 404 con mensaje relacionado con acceso.

**Causas:**

- Concesión revocada, expirada o suspendida.
- Matrícula legacy inexistente, pendiente o no activa.
- Versión del recurso no elegible según `version_scope`.

**Acciones:**

1. Consulta `concesiones-acceso` por `recurso.documentId` y `subject_key` o `estudiante.documentId`.
2. Verifica `estado === 'activo'` y `expira_at` futuro.
3. Si usas matrícula legacy, confirma `estado === 'activa'` o `'completada'`.
4. Revisa la política de versión en `evaluateVersionAccess` dentro del núcleo de dominio.

**Fuentes de sección**
- [download.ts:58-96](file://src/pages/api/assets/[assetKey]/download.ts#L58-L96)
- [bloqueIndex.ts:67-173](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L67-L173)
- [kh-grant-core.mjs:214-260](file://src/lib/kh-grant-core.mjs#L214-L260)

### Problema: fallo de integridad SHA-256

**Síntomas:** 500 con `integrity_mismatch`.

**Causas:**

- El archivo en disco cambió después de registrar `activo.sha256`.
- Migración incompleta.
- Corrupción de almacenamiento.

**Acciones:**

1. Recalcula SHA-256 del archivo actual.
2. Actualiza `activo.sha256` con el valor nuevo.
3. No ignores el error; es una señal de posible manipulación o corrupción.

**Fuentes de sección**
- [download.ts:107-111](file://src/pages/api/assets/[assetKey]/download.ts#L107-L111)
- [bloqueIndex.ts:100-103](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L100-L103)

### Problema: fuga accidental de rutas internas

**Síntomas:** Un cliente puede acceder a `/private-files`, `/app/private-files` o `/uploads/privado`.

**Causas:**

- Nginx no bloquea esas rutas.
- Se agregó un proxy genérico antes de los bloques específicos.
- Se sirvió contenido desde Strapi sin token o sin ACL.

**Acciones:**

1. Confirma que `nginx.conf` tenga `return 403` para `/private-files` y `/app/private-files`.
2. Confirma que `/uploads/privado` esté bloqueado.
3. Ejecuta la prueba de configuración de Nginx.
4. Nunca exponga `ruta_privada` como URL pública.

**Fuentes de sección**
- [nginx.conf:50-70](file://nginx.conf#L50-L70)
- [nginx-config.test.mjs:9-27](file://tests/nginx-config.test.mjs#L9-L27)

## Conclusión

Las descargas seguras de activos privados dependen de tres capas complementarias:

1. **Nginx** bloquea rutas internas y evita que el almacenamiento privado sea accesible directamente.
2. **El BFF** valida identidad, concesión, matrícula legacy, versión y archivo antes de devolver bytes.
3. **`private-storage.mjs`** garantiza que la lectura ocurra dentro de un sandbox verificable y con MIME y nombre seguros.

El resultado es un sistema donde no existen URLs públicas directas a evidencias ni recursos protegidos, donde la revocación de una concesión produce rechazo inmediato y donde cada descarga incluye `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag` basado en SHA-256. Cualquier cambio en la ruta, el directorio, la versión o la concesión debe pasar por estas validaciones y por las pruebas existentes para no reintroducir fugas.

[No se añaden fuentes específicas porque esta sección resume conclusiones basadas en los análisis anteriores]