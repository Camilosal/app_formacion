# Activos privados, subida y descarga segura

<cite>
**Archivos referenciados en este documento**
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [bloqueIndex.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [subir-imagen.ts](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts)
- [subir-recurso.ts](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts)
- [nginx.conf](file://nginx.conf)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
- [private-storage.test.mjs](file://tests/private-storage.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con activos privados](#estructura-del-proyecto-relacionada-con-activos-privados)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento explica cómo el sistema gestiona activos privados asociados a recursos, lecciones y bloques. El objetivo es que un editor pueda subir archivos protegidos desde operaciones editoriales, que esos archivos se guarden fuera de rutas públicas y que cualquier descarga pase por el BFF Astro antes de llegar al almacenamiento físico.

El sistema está compuesto por dos entornos separados:

- Un BFF Astro 7 en servidor de estado sólido (SSR) que sirve el portal `formacion.iwage.co`.
- Un Strapi 5 sobre PostgreSQL que gestiona contenido editorial y metadatos.

Ambos están detrás de un proxy `nginx.conf`, pero **no forman una única aplicación**. Los activos privados no son públicos; su acceso debe validarse mediante sesiones de estudiante o de operador y mediante concesiones de acceso.

Los principios clave son:

- `strapi/private-files/` y `/app/private-files/recursos/` no son accesibles directamente por URL pública.
- Todo acceso a binarios privados pasa por los endpoints del BFF.
- La subida editorial valida tipo, tamaño, extensión y nombre.
- La descarga verifica identidad, matrícula o concesión vigente, versión permitida e integridad del archivo.
- Nginx bloquea las rutas privadas como capa perimetral; el BFF añade ACL lógica y no lo reemplaza.

## Estructura del proyecto relacionada con activos privados

La gestión de activos privados involucra tres capas:

| Capa | Responsable | Ubicación principal |
|---|---|---|
| Entrada editorial | Endpoints de operación editorial | `src/pages/api/operacion/cursos/lecciones/subir-imagen.ts` y `src/pages/api/operacion/cursos/lecciones/subir-recurso.ts` |
| Almacenamiento seguro | Utilidad de lectura y escritura privada | `src/lib/private-storage.mjs` |
| Descarga controlada | Endpoints de descarga del BFF | `src/pages/api/assets/[assetKey]/download.ts` y `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` |
| Autorización | ACL de descargas y núcleo de concesiones | `src/lib/downloads-acl.mjs` y `src/lib/kh-grant-core.mjs` |
| Perímetro de red | Bloqueo de rutas sensibles | `nginx.conf` |
| Decisión histórica | ADR sobre almacenamiento privado y descarga segura | `docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md` |

```mermaid
graph TB
Editor["Editor editorial"] --> SubirImagen["subir-imagen.ts"]
Editor --> SubirRecurso["subir-recurso.ts"]
SubirRecurso --> PrivateStorage["private-storage.mjs"]
PrivateStorage --> FileSystem["strapi/private-files<br/>o /app/private-files"]
Estudiante["Estudiante autenticado"] --> DownloadAsset["GET /api/assets/[assetKey]/download"]
Estudiante --> DownloadBlock["GET /api/descargas/[leccionId]/[bloqueIndex]"]
DownloadAsset --> PrivateStorage
DownloadBlock --> PrivateStorage
DownloadAsset --> GrantCore["kh-grant-core.mjs"]
DownloadBlock --> DownloadsAcl["downloads-acl.mjs"]
Nginx["nginx.conf"] --> DownloadAsset
Nginx --> DownloadBlock
Nginx --> BlockPrivate["Bloquear /private-files y /app/private-files"]
```

**Fuentes del diagrama**
- [subir-imagen.ts:28-62](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L28-L62)
- [subir-recurso.ts:35-93](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L93)
- [private-storage.mjs:5-169](file://src/lib/private-storage.mjs#L5-L169)
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)

**Fuentes de sección**
- [subir-imagen.ts:1-63](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L1-L63)
- [subir-recurso.ts:1-94](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L1-L94)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L1-L18)

## Componentes principales

### private-storage.mjs

Es la capa de almacenamiento seguro. Define el directorio base privado, detecta tipos MIME por extensión, sanitiza nombres y segmentos, resuelve rutas relativas dentro del directorio permitido y lee archivos binarios sin exponer el sistema de archivos.

Sus responsabilidades más relevantes para esta documentación son:

- `DEFAULT_PRIVATE_DIR`: directorio base configurable mediante variable de entorno.
- `sanitizeFilename`: elimina caracteres peligrosos y limita la longitud del nombre final.
- `resolvePrivateFilePath`: rechaza rutas absolutas, backslashes, nulos, `..`, enlaces simbólicos y archivos fuera del directorio base.
- `readPrivateFileSafe`: devuelve un objeto con `ok`, `buffer`, `filename`, `mimeType` y `sizeBytes`, o un error con código `403` o `404`.
- `writePrivateResourceFile`: escribe un recurso bajo `recursos/<slug>/<semver>/<uuid>-<nombre-sanitizado>`.
- `writePrivateEvidenciaFile`: escribe evidencias bajo `evidencias/<subjectKey>/<entregaId>/<uuid>-<nombre-sanitizado>`.

Las pruebas unitarias verifican escritura, lectura, cálculo SHA-256, detección MIME y bloqueo de path traversal, symlinks y archivos fuera del directorio.

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

### downloads-acl.mjs

Es una función pequeña pero crítica. Decide si un recurso descargable puede entregarse según el campo `requiere_matricula` y el estado de matrícula.

Regla central:

- Si `requiere_matricula` es falso, permite el acceso.
- Si requiere matrícula, solo permite estados `activa` o `completada`.

Esta función complementa la evaluación más compleja realizada por `kh-grant-core.mjs`, que incluye concesiones vigentes, versiones y semver.

**Fuentes de sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### kh-grant-core.mjs

Contiene la lógica de concesiones y decisiones de dominio relacionadas con identidades, suscripciones y transiciones de estado. Para activos privados, el endpoint de descarga usa `evaluateAssetDownloadAccess` y `canOperatorAccessRecurso`.

En este contexto, el núcleo aporta:

- Evaluación de acceso basada en activo, versión, recurso, sesión de estudiante, operador, concesiones y marca del programa.
- Protección contra revocación, expiración y suspensión de concesiones.
- Comparación de versiones cuando el recurso migra al modelo KH-02+.

No se reproduce aquí el algoritmo completo, porque su contrato público ya está documentado por los endpoints que lo consumen.

**Fuentes de sección**
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)

### subir-imagen.ts

Endpoint editorial para subir imágenes asociadas a lecciones. Requiere sesión de administrador válida.

Validaciones:

- Token de sesión de administrador.
- Formulario multipart.
- Campo `imagen` o `file`.
- Tamaño máximo de 8 MB.
- Tipos MIME permitidos: JPEG, PNG, WEBP, GIF, AVIF.
- Extensión coherente con el tipo.

El archivo se envía a Strapi mediante `strapiUploadFile`. Este endpoint no escribe directamente en `strapi/private-files`; está diseñado para imágenes editoriales que pueden ir al almacenamiento público de Strapi.

**Fuentes de sección**
- [subir-imagen.ts:1-63](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L1-L63)

### subir-recurso.ts

Endpoint editorial para subir recursos privados. Requiere sesión de administrador válida.

Validaciones:

- Token de sesión de administrador.
- Formulario multipart.
- Campo `archivo`.
- Tamaño máximo de 15 MB.
- Extensiones permitidas: PDF, DXF, ZIP, XLSX, CSV, DOCX, TXT, imágenes y audio.
- Campos opcionales `recursoSlug` y `semver`, con valores por defecto seguros.

Almacenamiento:

- Usa `writePrivateResourceFile`.
- Guarda el archivo bajo `recursos/<slug>/<semver>/<uuid>-<nombre-sanitizado>`.
- Calcula SHA-256.
- Detecta MIME por extensión.
- Devuelve `ruta_privada`, `name`, `sizeBytes`, `sha256` y `mimeType`.

Este archivo debe registrarse en `activo-conocimiento` con `asset_key`, `ruta_privada`, `sha256`, `mime_type` y `nombre_archivo` para que los endpoints de descarga puedan validar y servir el activo.

**Fuentes de sección**
- [subir-recurso.ts:1-94](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L1-L94)
- [private-storage.mjs:137-152](file://src/lib/private-storage.mjs#L137-L152)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Editor as "Editor"
participant Operacion as "Operación editorial"
participant PrivateStorage as "private-storage.mjs"
participant Strapi as "Strapi"
participant Activo as "Activo de conocimiento"
participant Estudiante as "Estudiante"
participant Bff as "BFF Astro"
participant Nginx as "Nginx"
Editor->>Operacion : "POST subir-recurso.ts"
Operacion->>PrivateStorage : "writePrivateResourceFile"
PrivateStorage-->>Operacion : "ruta_privada, sha256, mimeType"
Operacion->>Strapi : "Registrar activo-conocimiento"
Strapi->>Activo : "Guardar asset_key y ruta privada"
Estudiante->>Nginx : "GET /api/assets/[assetKey]/download"
Nginx->>Bff : "Proxy al endpoint"
Bff->>Bff : "Validar assetKey y sesión"
Bff->>Strapi : "Consultar activo y concesiones"
Bff->>PrivateStorage : "readPrivateFileSafe"
PrivateStorage-->>Bff : "Buffer y meta"
Bff->>Bff : "Verificar SHA-256 y cabeceras"
Bff-->>Estudiante : "Archivo protegido"
```

**Fuentes del diagrama**
- [subir-recurso.ts:35-93](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L93)
- [private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)

## Análisis detallado por componente

### GET /api/assets/[assetKey]/download

Este endpoint es la ruta canónica para descargar un activo privado asociado a un recurso.

#### Flujo general

1. Limpia y valida `assetKey`. Solo acepta caracteres alfanuméricos, puntos, guiones bajos y guiones medios.
2. Obtiene simultáneamente:
   - Sesión de portal estudiante.
   - Sesión de administrador operador.
   - Activo de conocimiento por `asset_key`, con versión, recurso, marca y programa.
3. Busca concesiones de acceso vinculadas al recurso y a la identidad del estudiante cuando hay sesión.
4. Llama a `evaluateAssetDownloadAccess` con activo, versión, recurso, sesión, operador, marcas y concesiones.
5. Si no hay permiso, responde JSON con código de error específico.
6. Lee el archivo desde `DEFAULT_PRIVATE_DIR` usando `readPrivateFileSafe`.
7. Compara el SHA-256 calculado con el valor registrado en `activo.sha256`.
8. Construye un nombre de archivo estable mediante `sanitizeFilename`.
9. Responde con el buffer, tipo MIME, cabeceras de seguridad y `ETag` basado en SHA-256.

#### Parámetros

| Elemento | Origen | Validación | Comportamiento |
|---|---|---|---|
| `assetKey` | Ruta `[assetKey]` | Regex alfanumérico, puntos, guiones bajos y guiones medios | Si falla, respuesta `400 invalid_asset_key` |
| Cookie | Cabecera `cookie` | Tokens de sesión de portal y operador | Se usan para identificar estudiante u operador |
| Metadatos del activo | Strapi `activos-conocimiento` | Filtro por `asset_key` | Debe existir; si no, respuesta `404 asset_not_found` |

#### Autenticación y autorización

- Si hay sesión de operador, se evalúa si puede acceder al recurso por marca.
- Si hay sesión de estudiante, se consultan concesiones de acceso por `documentId` del recurso y por identidad del estudiante.
- `evaluateAssetDownloadAccess` decide si la versión está autorizada y si la concesión sigue vigente.

#### Respuestas

| Código | Significado | Código interno |
|---|---|---|
| `400` | `assetKey` inválido | `invalid_asset_key` |
| `404` | Activo no encontrado | `asset_not_found` |
| `401` | Autenticación requerida | Mensaje explícito |
| `403` | Concesión no vigente o no autorizada | Mensaje explícito |
| `404` | Archivo privado no disponible | `private_file_unavailable` |
| `500` | Fallo de integridad SHA-256 | `integrity_mismatch` |
| `500` | Error inesperado | `internal_error` |

#### Cabeceras de seguridad

Las respuestas exitosas incluyen:

- `Content-Type` derivado del activo, del archivo o del detector MIME.
- `Content-Disposition: attachment` con nombre sanitizado.
- `Cache-Control: private, no-store`.
- `X-Content-Type-Options: nosniff`.
- `ETag` basado en SHA-256.

```mermaid
flowchart TD
Inicio["Entrada GET /api/assets/[assetKey]/download"] --> ValidarKey["Validar assetKey"]
ValidarKey --> KeyOk{"¿Clave válida?"}
KeyOk --> |No| Error400["Responder 400 invalid_asset_key"]
KeyOk --> |Sí| CargarSesiones["Cargar sesión de portal y operador"]
CargarSesiones --> CargarActivo["Consultar activo-conocimiento por asset_key"]
CargarActivo --> ActivoOk{"¿Activo existe?"}
ActivoOk --> |No| Error404["Responder 404 asset_not_found"]
ActivoOk --> |Sí| ConsultarGrants["Consultar concesiones de acceso"]
ConsultarGrants --> EvaluarAcceso["evaluateAssetDownloadAccess"]
EvaluarAcceso --> AccesoOk{"¿Acceso permitido?"}
AccesoOk --> |No| ErrorAcceso["Responder 401 o 403 según código"]
AccesoOk --> |Sí| LeerArchivo["readPrivateFileSafe"]
LeerArchivo --> ArchivoOk{"¿Archivo disponible?"}
ArchivoOk --> |No| ErrorArchivo["Responder 404 o 500 private_file_unavailable"]
ArchivoOk --> VerificarSha["Calcular SHA-256 y comparar"]
VerificarSha --> ShaOk{"¿Coincide?"}
ShaOk --> |No| ErrorIntegridad["Responder 500 integrity_mismatch"]
ShaOk --> |Sí| Servir["Responder archivo con cabeceras seguras"]
```

**Fuentes del diagrama**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)

**Fuentes de sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)

### GET /api/descargas/[leccionId]/[bloqueIndex]

Este endpoint sirve descargas ligadas a una lección y un índice de bloque. Soporta dos caminos:

1. Bloque migrado con `activo_key`.
2. Bloque legacy con `requiere_matricula`, `ruta_privada` o `archivo.url`.

#### Parámetros

| Elemento | Origen | Validación | Comportamiento |
|---|---|---|---|
| `leccionId` | Ruta | String no vacío | Consulta lección publicada; si el operador tiene sesión, también intenta borrador |
| `bloqueIndex` | Ruta | Número entero no negativo | Si falla, respuesta `400` |
| Cookie | Cabecera `cookie` | Tokens de sesión | Identifica estudiante u operador |

#### Bloque migrado con `activo_key`

Si el bloque contiene un `activo_key` válido:

1. Busca el activo por `asset_key`.
2. Si no existe, responde `404`.
3. Carga versión, recurso y concesiones.
4. Llama a `evaluateAssetDownloadAccess`.
5. Si no hay permiso, responde `401` o `403`.
6. Lee el archivo privado.
7. Compara SHA-256.
8. Sirve el archivo con cabeceras de seguridad.

#### Bloque legacy

Si no hay `activo_key`, el flujo depende de `requiere_matricula`:

- Si `requiere_matricula` es falso, permite el acceso sin matrícula.
- Si requiere matrícula y hay sesión de operador, considera la matrícula activa.
- Si requiere matrícula y hay sesión de estudiante:
  - Si el programa tiene `recurso_conocimiento.documentId`, primero valida concesiones activas.
  - Si no hay concesión activa, consulta matrículas por estudiante y programa.
  - Considera estados `activa` o `completada`.
- Finalmente aplica `canAccessResource`.

#### Archivos del bloque

El endpoint soporta tres orígenes:

| Origen | Condición | Comportamiento |
|---|---|---|
| `bloque.ruta_privada` | Ruta relativa válida | Lectura segura desde almacenamiento privado |
| `bloque.archivo.url` | URL externa | Proxy hacia Strapi con token opcional |
| Ninguno | Caso por defecto | Respuesta `404` indicando ausencia de archivo |

#### Comparación semver y versión_scope

Cuando el bloque apunta a un activo migrado, la decisión de versión no se hace manualmente en este archivo. El endpoint delega en `evaluateAssetDownloadAccess`, que recibe `isMigratedResource: true`. Esa función consume la lógica de dominio incluida en `kh-grant-core.mjs`, que a su vez importa `evaluateVersionAccess` desde `kh-domain-core.mjs`.

Esto significa que la comparación semver según `version_scope` ocurre en el núcleo de dominio, no en el endpoint. El endpoint actúa como puerta de entrada segura que valida identidad, matrícula, concesión y archivo antes de entregar el binario.

```mermaid
flowchart TD
Entrada["GET /api/descargas/[leccionId]/[bloqueIndex]"] --> Parametros["Validar leccionId y bloqueIndex"]
Parametros --> CargarLeccion["Consultar lección publicada o borrador por operador"]
CargarLeccion --> EncontrarBloque["Buscar bloque por índice"]
EncontrarBloque --> TipoBloque{"¿Es recurso-descargable?"}
TipoBloque --> |No| NoEncontrado["Responder 404 recurso descargable no encontrado"]
TipoBloque --> |Sí| TieneActivo{"¿Tiene activo_key?"}
TieneActivo --> |Sí| Migrado["Cargar activo, versión, recurso y concesiones"]
Migrado --> EvaluarMigrado["evaluateAssetDownloadAccess"]
EvaluarMigrado --> PermisoMigrado{"¿Permiso?"}
PermisoMigrado --> |No| DenegadoMigrado["Responder 401 o 403"]
PermisoMigrado --> |Sí| ServirMigrado["Servir archivo privado con SHA-256"]
TieneActivo --> |No| Legacy["Evaluar requiere_matricula"]
Legacy --> Operatoro{"¿Operador?"}
Operatoro --> |Sí| MatriculaActiva["Considerar matrícula activa"]
Operatoro --> |No| Estudiante{"¿Sesión de estudiante?"}
Estudiante --> |No| SinSesion["Responder 401 autenticación requerida"]
Estudiante --> |Sí| GrantsLegacy["Validar concesión activa o matrícula"]
GrantsLegacy --> CanAccess["canAccessResource"]
CanAccess --> Puede{"¿Matrícula activa o completada?"}
Puede --> |No| DenegadoLegacy["Responder 403 sin matrícula"]
Puede --> |Sí| ServirLegacy["Servir ruta_privada o archivo externo"]
```

**Fuentes del diagrama**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)

**Fuentes de sección**
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### private-storage.mjs como capa de lectura segura

`private-storage.mjs` protege el sistema de archivos contra ataques comunes:

- Rechaza rutas absolutas.
- Rechaza backslashes.
- Rechaza caracteres nulos.
- Rechaza `.` y `..`.
- Verifica que el archivo real esté dentro del directorio base después de resolver enlaces simbólicos.
- Rechaza enlaces simbólicos.
- Limita la longitud de nombres sanitizados.
- Calcula SHA-256 durante la escritura.
- Detecta MIME por extensión conocida.

Esto hace que `readPrivateFileSafe` sea la única forma segura de leer binarios privados desde los endpoints del BFF.

```mermaid
classDiagram
class PrivateStorage {
+DEFAULT_PRIVATE_DIR
+detectMimeType(filename) string
+sanitizeSegment(value, fallback) string
+sanitizeFilename(filename, fallback) string
+resolvePrivateFilePath(baseDir, relativePath) object
+readPrivateFileSafe(baseDir, relativePath) object
+writePrivateResourceFile(options) object
+writePrivateEvidenciaFile(options) object
}
class WriteResult {
+rutaPrivada string
+targetPath string
+filename string
+sizeBytes number
+sha256 string
+mimeType string
}
class ReadResult {
+ok boolean
+status number
+buffer Buffer
+filename string
+mimeType string
+sizeBytes number
}
PrivateStorage --> WriteResult : "devuelve"
PrivateStorage --> ReadResult : "devuelve"
```

**Fuentes del diagrama**
- [private-storage.mjs:5-169](file://src/lib/private-storage.mjs#L5-L169)

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

### nginx.conf como capa perimetral

`nginx.conf` declara que las rutas privadas no deben servirse directamente:

- `/uploads/privado` devuelve `403`.
- `/private-files` devuelve `403`.
- `/app/private-files` devuelve `403`.

Esto cumple la decisión histórica del ADR-003: los binarios privados viven fuera de `public/uploads` y solo se exponen mediante el BFF.

Sin embargo, este bloqueo perimetral no sustituye la ACL lógica. Nginx impide el acceso directo, pero el BFF debe seguir validando:

- Sesión de estudiante u operador.
- Matrícula activa o completada.
- Concesión vigente.
- Versión autorizada.
- Integridad del archivo.

```mermaid
graph LR
Cliente["Cliente"] --> Nginx["nginx.conf"]
Nginx --> Bloqueo["Bloquear /private-files y /app/private-files"]
Nginx --> Bff["BFF Astro"]
Bff --> Acl["ACL por matrícula, concesión y versión"]
Acl --> Storage["Almacenamiento privado"]
```

**Fuentes del diagrama**
- [nginx.conf:50-70](file://nginx.conf#L50-L70)

**Fuentes de sección**
- [nginx.conf:1-138](file://nginx.conf#L1-L138)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L1-L18)

### Ejemplo de flujo desde editor hasta estudiante

#### Subida editorial

1. El editor abre el panel editorial y selecciona un recurso descargable.
2. El formulario llama a `POST /api/operacion/cursos/lecciones/subir-recurso.ts`.
3. El endpoint valida sesión de administrador, formato, tamaño y extensión.
4. `writePrivateResourceFile` guarda el archivo bajo `recursos/<slug>/<semver>/<uuid>-<nombre-sanitizado>`.
5. El endpoint devuelve `ruta_privada`, `sha256`, `mimeType` y `sizeBytes`.
6. El flujo editorial registra ese activo en `activo-conocimiento` con `asset_key` y metadatos.

#### Descarga de estudiante

1. El estudiante inicia sesión en el portal.
2. El portal construye `GET /api/assets/[assetKey]/download`.
3. Nginx enruta la petición al BFF.
4. El BFF valida `assetKey`, carga la sesión, el activo y las concesiones.
5. `evaluateAssetDownloadAccess` confirma que la versión está autorizada y la concesión no está revocada ni expirada.
6. `readPrivateFileSafe` recupera el archivo sin permitir path traversal.
7. El BFF compara SHA-256.
8. El BFF devuelve el archivo con `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag`.

#### Descarga de bloque protegido

1. El estudiante accede a `GET /api/descargas/[leccionId]/[bloqueIndex]`.
2. El BFF valida parámetros y busca el bloque.
3. Si el bloque tiene `activo_key`, se aplica la misma lógica de activo migrado.
4. Si es legacy, se verifica `requiere_matricula`.
5. Si requiere matrícula, se comprueba concesión activa o matrícula `activa`/`completada`.
6. Si todo está autorizado, se sirve el archivo privado o se hace proxy al origen externo.

## Análisis de dependencias

```mermaid
graph TB
SubirImagen["subir-imagen.ts"] --> Auth["lib/auth"]
SubirImagen --> Strapi["lib/strapi"]
SubirRecurso["subir-recurso.ts"] --> Auth
SubirRecurso --> PrivateStorage["lib/private-storage.mjs"]
DownloadAsset["assets download.ts"] --> Auth
DownloadAsset --> PortalAuth["lib/portal-auth"]
DownloadAsset --> GrantCore["lib/kh-grant-core.mjs"]
DownloadAsset --> PrivateStorage
DownloadAsset --> Strapi
DownloadBlock["descargas bloqueIndex.ts"] --> Auth
DownloadBlock --> PortalAuth
DownloadBlock --> DownloadsAcl["lib/downloads-acl.mjs"]
DownloadBlock --> GrantCore
DownloadBlock --> PrivateStorage
DownloadBlock --> Strapi
PrivateStorage --> FileSystem["Sistema de archivos"]
Nginx["nginx.conf"] --> DownloadAsset
Nginx --> DownloadBlock
```

**Fuentes del diagrama**
- [subir-imagen.ts:1-63](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L1-L63)
- [subir-recurso.ts:1-94](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L1-L94)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)

Las dependencias más importantes son:

- `private-storage.mjs` es compartida por subida y descarga.
- `kh-grant-core.mjs` centraliza la evaluación de concesiones y versiones.
- `downloads-acl.mjs` ofrece una regla simple de matrícula para el flujo legacy.
- `nginx.conf` cierra el perímetro, pero no implementa la política de negocio.

**Fuentes de sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)
- [nginx.conf:50-70](file://nginx.conf#L50-L70)

## Consideraciones de rendimiento

- Las lecturas de archivos privados se hacen en memoria como buffer. Esto evita streams complejos, pero implica que archivos grandes consumen RAM proporcional a su tamaño.
- El límite de subida editorial es de 15 MB para recursos y 8 MB para imágenes.
- Nginx limita el cuerpo de la petición general a 15 MB y el admin a 100 MB.
- El endpoint de descarga calcula SHA-256 sobre el buffer completo antes de responder.
- `Cache-Control: private, no-store` evita caché compartido.
- `ETag` permite al cliente revalidar sin descargar nuevamente cuando el contenido no cambia.
- Las consultas a Strapi se limitan con `pagination.pageSize` para evitar cargas masivas innecesarias.

Recomendaciones generales:

- Mantener los límites de tamaño alineados con el uso real de los recursos.
- Evitar subir archivos muy grandes por el endpoint editorial.
- Usar `asset_key` estable para recursos críticos.
- Registrar siempre `sha256` en `activo-conocimiento`.
- Revisar logs cuando aparezcan errores de integridad.

## Guía de solución de problemas

### assetKey inválido

**Síntoma:** respuesta `400 invalid_asset_key`.

**Causa probable:** `assetKey` contiene caracteres no permitidos o está vacío.

**Solución:** verificar que el `asset_key` registrado en `activo-conocimiento` use solo letras, números, puntos, guiones bajos y guiones medios.

### Versión no autorizada

**Síntoma:** respuesta `403` con mensaje sobre concesión no vigente.

**Causa probable:** la versión del activo no coincide con `version_scope`, o la concesión fue revocada, suspendida o expirada.

**Solución:** revisar la concesión del estudiante, el estado de la matrícula y la configuración de versión del recurso.

### Sesión expirada

**Síntoma:** respuesta `401` indicando autenticación requerida.

**Causa probable:** la cookie de sesión de portal o de operador expiró.

**Solución:** volver a autenticar en el portal o en el panel editorial.

### Permisos insuficientes

**Síntoma:** respuesta `403` por matrícula o concesión.

**Causa probable:** la matrícula no es `activa` ni `completada`, o la concesión no cubre el recurso.

**Solución:** verificar matrícula, concesión activa y acceso por marca cuando opera un operador.

### Archivo corrupto o SHA-256 diferente

**Síntoma:** respuesta `500 integrity_mismatch`.

**Causa probable:** el archivo en disco cambió después de calcular `sha256`, o el registro de `activo.sha256` no coincide con el contenido actual.

**Solución:** recalcular SHA-256, corregir el archivo o actualizar el registro del activo.

### Archivo no disponible

**Síntoma:** respuesta `404 private_file_unavailable` o `404 archivo no disponible`.

**Causa probable:** `ruta_privada` apunta a un archivo inexistente o fuera del directorio permitido.

**Solución:** verificar que `writePrivateResourceFile` haya escrito correctamente y que `activo.ruta_privada` coincida con la ruta registrada.

### Path traversal o symlink rechazado

**Síntoma:** respuesta `403 ruta inválida`.

**Causa probable:** intento de acceder a rutas absolutas, `..`, backslashes, nulos o enlaces simbólicos.

**Solución:** usar únicamente rutas relativas válidas generadas por `writePrivateResourceFile` o `writePrivateEvidenciaFile`.

**Fuentes de sección**
- [download.ts:21-133](file://src/pages/api/assets/[assetKey]/download.ts#L21-L133)
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

## Conclusión

La gestión de activos privados combina tres capas defensivas:

1. **Perímetro de red:** `nginx.conf` bloquea `/private-files` y `/app/private-files`.
2. **Capa de almacenamiento seguro:** `private-storage.mjs` valida rutas, sanitiza nombres, calcula SHA-256 y niega path traversal y symlinks.
3. **Capa de autorización:** los endpoints del BFF validan sesión, matrícula, concesión, versión y metadatos antes de servir el archivo.

Los endpoints editoriales aseguran qué entra al almacenamiento privado. Los endpoints de descarga aseguran quién sale con él. El ADR-003 establece claramente que los binarios privados no deben vivir en `public/uploads` y que las descargas deben pasar por el BFF con protección contra enumeración, compartición directa y revocación inmediata.

Esta capa complementa el bloqueo perimetral de Nginx y no lo reemplaza. La seguridad completa depende de mantener ambos lados alineados: rutas cerradas en el proxy y políticas estrictas en el BFF.