# API de descargas seguras de activos privados

<cite>
**Archivos referenciados en este documento**
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [bloqueIndex.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con las descargas](#estructura-del-proyecto-relacionada-con-las-descargas)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura de autorización y descarga](#vista-general-de-la-arquitectura-de-autorización-y-descarga)
5. [Análisis detallado de los endpoints](#análisis-detallado-de-los-endpoints)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas de ACL](#guía-de-solución-de-problemas-de-acl)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe el comportamiento de seguridad, autorización y entrega de dos rutas de descarga del BFF Astro:

- `GET /api/assets/[assetKey]/download`
- `GET /api/descargas/[leccionId]/[bloqueIndex]`

Ambas rutas sirven archivos desde el almacenamiento privado de Strapi, pero no exponen una URL pública directa a `strapi/private-files/`. El acceso se decide mediante tres capas:

1. Sesión de estudiante o sesión de operador.
2. Política de visibilidad del activo: `publico`, `preview` o `solo_grant`.
3. Evaluación estricta de `AccessGrant` cuando corresponde, incluyendo vigencia, estado editorial de la versión y política semver `(version_inicial, version_scope, version_scope_base)` contra `ResourceVersion`.

El endpoint `/api/assets/[assetKey]/download` es el punto principal para activos migrados al modelo KH-02+. El endpoint `/api/descargas/[leccionId]/[bloqueIndex]` soporta tanto activos vinculados por `activo_key` como el fallback legacy por matrícula, siempre que ese fallback no anule un `AccessGrant` revocado, expirado o suspendido.

## Estructura del proyecto relacionada con las descargas

Las rutas viven bajo `src/pages/api/`, mientras que la lógica compartida está en `src/lib/`:

| Archivo | Responsabilidad |
|---|---|
| `src/pages/api/assets/[assetKey]/download.ts` | Descarga segura por `asset_key` con evaluación estricta de concesiones. |
| `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` | Descarga por lección y bloque, con soporte para `activo_key` y fallback legacy por matrícula. |
| `src/lib/downloads-acl.mjs` | Función mínima `canAccessResource` usada por el endpoint legacy. |
| `src/lib/kh-grant-core.mjs` | Evaluación de `AccessGrant`, transiciones, vigencia y decisión final de descarga. |
| `src/lib/kh-domain-core.mjs` | Comparación semver, alcances de versión y estados editoriales. |
| `src/lib/private-storage.mjs` | Resolución segura de ruta privada, detección MIME, sanitización y lectura sin escape de directorio. |
| `tests/downloads-acl.test.mjs` | Prueba unitaria del comportamiento de `canAccessResource`. |

```mermaid
graph TB
Cliente["Cliente o navegador"] --> BFF["BFF Astro<br/>Rutas API"]
BFF --> R1["assets/[assetKey]/download.ts"]
BFF --> R2["descargas/[leccionId]/[bloqueIndex].ts"]
R1 --> Grant["kh-grant-core.mjs"]
R2 --> Grant
R1 --> Domain["kh-domain-core.mjs"]
R2 --> Domain
R1 --> Storage["private-storage.mjs"]
R2 --> Storage
R1 --> Acl["downloads-acl.mjs"]
R2 --> Acl
Storage --> FS["Strapi private-files/<br/>recursos/"]
```

**Fuentes del diagrama**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [kh-grant-core.mjs:310-424](file://src/lib/kh-grant-core.mjs#L310-L424)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Componentes principales

### Ruta `GET /api/assets/[assetKey]/download`

Esta ruta es el mecanismo canónico para descargar un activo privado asociado a un recurso ya migrado. Su flujo es:

1. Validar `assetKey` con un patrón estricto.
2. Leer en paralelo la sesión de portal, la sesión de operador y el activo desde Strapi.
3. Cargar hasta 50 concesiones relacionadas con el recurso y, si existe, con la identidad del estudiante.
4. Llamar a `evaluateAssetDownloadAccess`.
5. Si hay acceso, leer el archivo desde `DEFAULT_PRIVATE_DIR` usando `readPrivateFileSafe`.
6. Calcular SHA-256 y compararlo con `activo.sha256`.
7. Responder con cabeceras privadas y `ETag` basado en el hash real.

La respuesta JSON de error usa `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`. La respuesta binaria también incluye `ETag` con el SHA-256 calculado.

**Fuentes de sección**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)

### Ruta `GET /api/descargas/[leccionId]/[bloqueIndex]`

Esta ruta tiene dos caminos claros:

- **Camino moderno:** si el bloque tiene `activo_key`, resuelve el activo y delega toda la autorización a `evaluateAssetDownloadAccess`.
- **Camino legacy:** si el bloque no apunta a un activo migrado, aplica `requiere_matricula`, verifica sesión, valida concesiones activas antes de permitir el fallback por matrícula y finalmente llama a `canAccessResource`.

También soporta:

- Lectura desde `bloque.ruta_privada`.
- Redirección transparente a un archivo externo de Strapi cuando `bloque.archivo.url` es una URL completa.
- Cabeceras de seguridad en respuestas exitosas y errores relacionados con archivos.

**Fuentes de sección**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

### Lógica de concesiones y versiones

`evaluateAssetDownloadAccess` implementa la regla 5.4: el fallback por matrícula legacy nunca puede eludir un `AccessGrant` revocado, expirado o suspendido. Antes de evaluar el legado, comprueba:

- Visibilidad `publico` o `preview`.
- Estado editorial `borrador`, `retirada` o `archivada` con motivo de retiro de seguridad.
- Sesión de operador autorizada por marca o programa.
- Sesión de estudiante obligatoria cuando no es operador.
- Concesiones activas evaluadas con `evaluateVersionAccess`.

Si el recurso ya está migrado o hay historial de concesiones, el fallback legacy queda prohibido.

**Fuentes de sección**
- [kh-grant-core.mjs:310-404](file://src/lib/kh-grant-core.mjs#L310-L404)

### Evaluación semver de versión

`evaluateVersionAccess` compara `targetSemver` contra `grant.version_inicial` según `grant.version_scope`, aplicando `grant.version_scope_base` cuando el alcance es `time_boxed`:

| Alcance | Comportamiento |
|---|---|
| `fixed_version` | Solo coincide exactamente con `version_inicial`. |
| `minor_updates` | Misma versión mayor y versión objetivo mayor o igual que `version_inicial`. |
| `all_versions` | Permite cualquier versión publicada. |
| `time_boxed` | Requiere `expira_at`; luego aplica `version_scope_base`. |

Los valores válidos están definidos en `kh-domain-core.mjs` junto con los estados editoriales y tipos de recurso.

**Fuentes de sección**
- [kh-domain-core.mjs:37-38](file://src/lib/kh-domain-core.mjs#L37-L38)
- [kh-domain-core.mjs:64-83](file://src/lib/kh-domain-core.mjs#L64-L83)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Almacenamiento privado seguro

`private-storage.mjs` protege la ruta base y evita escapes:

- Rechaza rutas absolutas, cadenas nulas, caracteres nulos, backslashes, segmentos vacíos, `.` y `..`.
- Verifica que el destino real pertenezca al directorio base resuelto.
- Rechaza enlaces simbólicos y objetos que no sean archivos regulares.
- Devuelve buffer, nombre sanitizado, tipo MIME detectado y tamaño.

La escritura organiza los recursos en `recursos/<recurso_slug>/<semver>` y las evidencias en `evidencias/<subject_key>/<entrega_id>`.

**Fuentes de sección**
- [private-storage.mjs:23-47](file://src/lib/private-storage.mjs#L23-L47)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)
- [private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)

## Vista general de la arquitectura de autorización y descarga

```mermaid
flowchart TD
Inicio["Solicitud GET"] --> Parametros["Validar assetKey o leccionId y bloqueIndex"]
Parametros --> Sesion["Leer sesiones de portal y operador"]
Sesion --> Modelo{"¿Bloque con activo_key?"}
Modelo --> |Sí| ActivoMigrado["Cargar activo por asset_key"]
Modelo --> |No| BloqueLegacy["Cargar lección y bloque"]
ActivoMigrado --> EvalGrant["evaluateAssetDownloadAccess"]
BloqueLegacy --> Matricula{"requiere_matricula?"}
Matricula --> |No| AccesoDirecto["Permitir acceso"]
Matricula --> |Sí| SessionCheck{"¿Sesión de estudiante?"}
SessionCheck --> |No| Error401["401 Autenticación requerida"]
SessionCheck --> |Sí| GrantsCheck["Verificar AccessGrant activo dentro de vigencia"]
GrantsCheck --> LegacyFallback{"¿Existe AccessGrant válido?"}
LegacyFallback --> |No| Denegado403["403 Concesión revocada o expirada"]
LegacyFallback --> |Sí| LegacyMatricula["Aplicar fallback legacy por matrícula"]
EvalGrant --> Archivos{"¿Archivo disponible?"}
LegacyMatricula --> Archivos
AccesoDirecto --> Archivos
Archivos --> |No| ErrorArchivo["404 o 500 según origen"]
Archivos --> |Sí| Hash["Calcular SHA-256 y comparar con sha256 del activo"]
Hash --> Respuesta["Respuesta stream con Cache-Control private,no-store,<br/>X-Content-Type-Options nosniff y ETag"]
```

**Fuentes del diagrama**
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)
- [bloqueIndex.ts:54-194](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L54-L194)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)
- [private-storage.mjs:76-109](file://src/lib/private-storage.mjs#L76-L109)

## Análisis detallado de los endpoints

### Endpoint `GET /api/assets/[assetKey]/download`

#### Contrato de entrada

| Elemento | Descripción |
|---|---|
| Método | `GET` |
| Ruta | `/api/assets/[assetKey]/download` |
| Parámetro | `assetKey`: cadena alfanumérica permitida por el patrón interno. |
| Cookies | `formacion_portal_session` y/o `formacion_op_session`. |
| Origen del archivo | `activo.ruta_privada` dentro de `DEFAULT_PRIVATE_DIR`. |

#### Flujo de autorización

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Download as "assets/[assetKey]/download.ts"
participant Portal as "Portal session"
participant Operator as "Operador session"
participant Strapi as "Strapi activos y concesiones"
participant Grant as "evaluateAssetDownloadAccess"
participant Storage as "readPrivateFileSafe"
Cliente->>Download : GET /api/assets/[assetKey]/download
Download->>Download : Validar assetKey
Download->>Portal : getPortalSession
Download->>Operator : getAdminSession
Download->>Strapi : Buscar activo por asset_key
Strapi-->>Download : activo + version + recurso
Download->>Strapi : Obtener concesiones del recurso
Strapi-->>Download : concesiones-acceso
Download->>Grant : evaluar activo, versión, sesión y concesiones
Grant-->>Download : allowed, status, code
alt Acceso denegado
Download-->>Cliente : JSON 401 o 403
else Acceso permitido
Download->>Storage : readPrivateFileSafe(ruta_privada)
Storage-->>Download : buffer, filename, mimeType
Download->>Download : calcular SHA-256 y validar integridad
Download-->>Cliente : Stream con cabeceras privadas y ETag
end
```

**Fuentes del diagrama**
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)
- [private-storage.mjs:76-109](file://src/lib/private-storage.mjs#L76-L109)

#### Respuestas

| Código | Condición | Detalle |
|---|---|---|
| `200` | Activo público, preview, operador autorizado o concesión válida | Stream binario con `Content-Disposition`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y `ETag` del SHA-256. |
| `400` | `assetKey` vacío o inválido | Código `invalid_asset_key`. |
| `401` | Falta sesión de estudiante y no aplica visibilidad pública ni preview | Mensaje indica autenticación requerida. |
| `403` | Concesión no válida, recurso retirado o operador sin permiso de marca | Código `access_denied`, `version_draft`, `version_withdrawn`, `operator_brand_forbidden` o `grant_denied`. |
| `404` | Activo no encontrado o archivo privado no disponible | Código `asset_not_found` o `private_file_unavailable`. |
| `500` | Fallo de integridad SHA-256 o error interno | Código `integrity_mismatch` o `internal_error`. |

#### Ejemplo de llamada

```text
GET /api/assets/kit-tecnico-carpinteria-v1/download
Cookie: formacion_portal_session=...
```

Si el activo tiene `visibilidad: publico`, la respuesta es inmediata. Si tiene `visibilidad: solo_grant`, debe existir una concesión activa cuyo `version_scope` permita la versión objetivo.

#### Ejemplo de error `401`

```json
{
  "ok": false,
  "error": "Autenticación requerida para descargar este activo.",
  "code": "auth_required"
}
```

#### Ejemplo de error `403`

```json
{
  "ok": false,
  "error": "No cuentas con una concesión vigente para esta versión del activo.",
  "code": "grant_denied"
}
```

**Fuentes de sección**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)

### Endpoint `GET /api/descargas/[leccionId]/[bloqueIndex]`

#### Contrato de entrada

| Elemento | Descripción |
|---|---|
| Método | `GET` |
| Ruta | `/api/descargas/[leccionId]/[bloqueIndex]` |
| Parámetros | `leccionId`: identificador de lección; `bloqueIndex`: índice entero no negativo. |
| Bloque esperado | `__component === 'leccion.recurso-descargable'`. |
| Origen moderno | `bloque.activo_key` → activo migrado. |
| Origen legacy | `bloque.ruta_privada` o `bloque.archivo.url`. |

#### Flujo de autorización legacy

```mermaid
flowchart TD
Entrada["Entrada con leccionId y bloqueIndex"] --> Validar["Validar parámetros"]
Validar --> Leccion["Cargar lección publicada"]
Leccion --> Operador{"¿Operador y no encontrada publicada?"}
Operador --> |Sí| Reintentar["Reintentar con estado draft"]
Operador --> |No| Bloque["Obtener bloque por índice"]
Reintentar --> Bloque
Bloque --> Componente{"¿recurso-descargable?"}
Componente --> |No| NoEncontrado["404 Recurso descargable no encontrado"]
Componente --> |Sí| ActivoKey{"¿bloque.activo_key presente?"}
ActivoKey --> |Sí| Moderno["Delegar a evaluateAssetDownloadAccess"]
ActivoKey --> |No| Requiere{"¿requiere_matricula?"}
Requiere --> |No| Permitir["Permitir acceso"]
Requiere --> |Sí| Sesion{"¿Sesión de estudiante?"}
Sesion --> |No| Error401["401 Autenticación requerida"]
Sesion --> |Sí| Grants{"¿Recurso migrado y hay concesiones?"}
Grants --> |Sí| Vigente{"¿Alguna concesión activa dentro de vigencia?"}
Vigente --> |No| Error403["403 Concesión revocada o expirada"]
Vigente --> |Sí| Legacy["matriculaEstado = activa"]
Grants --> |No| Matricula["Consultar matriculas"]
Legacy --> CanAccess["canAccessResource"]
Matricula --> CanAccess
CanAccess --> |No| Error403Legacy["403 Sin matrícula activa"]
CanAccess --> |Sí| Archivo["readPrivateFileSafe o proxy Strapi"]
Archivo --> Respuesta["Stream con cabeceras de seguridad"]
```

**Fuentes del diagrama**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

#### Respuestas

| Código | Condición | Detalle |
|---|---|---|
| `200` | Autorización aprobada y archivo disponible | Stream con `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` y, en el camino moderno, `ETag` del SHA-256. |
| `400` | `bloqueIndex` no es número entero o es negativo. |
| `401` | Se requiere sesión de estudiante y no existe. |
| `403` | Concesión revocada/expirada, `canAccessResource` rechaza o bloque no descargable. |
| `404` | Lección, bloque, programa, activo asociado o archivo no encontrado. |
| `500` | Error de integridad del archivo o error inesperado. |

#### Ejemplo de llamada moderna

```text
GET /api/descargas/leccion-carpinteria-basica/0
Cookie: formacion_portal_session=...
```

Si `bloque.activo_key` apunta a un activo con `visibilidad: solo_grant`, la autorización depende exclusivamente de `evaluateAssetDownloadAccess`.

#### Ejemplo de llamada legacy

```text
GET /api/descargas/leccion-carpinteria-basica/2
Cookie: formacion_portal_session=...
```

Si `bloque.requiere_matricula !== false`, el endpoint exige sesión y, cuando el recurso está migrado, primero valida que exista un `AccessGrant` activo dentro de su vigencia antes de aplicar el fallback por matrícula.

**Fuentes de sección**
- [bloqueIndex.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

### Tabla de políticas de versión

| Campo | Valor | Significado en descarga |
|---|---|---|
| `activo.visibilidad` | `publico` | Descarga inmediata sin necesidad de concesión. |
| `activo.visibilidad` | `preview` | Descarga inmediata sin necesidad de concesión. |
| `activo.visibilidad` | `solo_grant` | Requiere sesión y concesión activa según política semver. |
| `version.estado` | `borrador` | Solo operador autorizado por marca o programa. |
| `version.estado` | `retirada` | Denegado con código `version_withdrawn`. |
| `version.estado` | `archivada` | Denegado si tiene `motivo_retiro_seguridad` o `motivo_retiro`. |
| `grant.estado` | `activo` | Candidato a evaluación semver. |
| `grant.expira_at` | Fecha futura | Concesión vigente. |
| `grant.expira_at` | Fecha pasada o nula cuando aplica | Concesión expirada. |
| `grant.version_scope` | `fixed_version` | Coincide exactamente con `version_inicial`. |
| `grant.version_scope` | `minor_updates` | Misma versión mayor y mayor o igual que `version_inicial`. |
| `grant.version_scope` | `all_versions` | Todas las versiones publicadas. |
| `grant.version_scope` | `time_boxed` | Requiere `expira_at` y aplica `version_scope_base`. |
| `grant.version_scope_base` | `fixed_version`, `minor_updates`, `all_versions` | Alcance efectivo cuando `version_scope` es `time_boxed`. |
| `grant.version_inicial` | Semver `major.minor.patch` | Versión base contra la que se compara la versión objetivo. |

**Fuentes de sección**
- [kh-grant-core.mjs:334-404](file://src/lib/kh-grant-core.mjs#L334-L404)
- [kh-domain-core.mjs:37-38](file://src/lib/kh-domain-core.mjs#L37-L38)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Cabeceras de respuesta y seguridad

Las respuestas exitosas incluyen:

| Cabecera | Valor | Propósito |
|---|---|---|
| `Cache-Control` | `private, no-store` | Evita caché compartido y reutilización insegura. |
| `X-Content-Type-Options` | `nosniff` | Impide detección automática de MIME por el navegador. |
| `Content-Disposition` | `attachment; filename="..."` | Fuerza descarga con nombre sanitizado. |
| `Content-Type` | Tipo del activo, MIME del archivo o MIME detectado | Indica formato del contenido. |
| `ETag` | `"SHA-256"` | Permite validación condicional basada en el contenido real. |

Las respuestas de error también deben evitar caché compartido. En el endpoint moderno, el JSON de error establece explícitamente `Cache-Control: private, no-store` y `X-Content-Type-Options: nosniff`.

**Fuentes de sección**
- [download.ts:10-19](file://src/pages/api/assets/[assetKey]/download.ts#L10-L19)
- [download.ts:119-128](file://src/pages/api/assets/[assetKey]/download.ts#L119-L128)
- [bloqueIndex.ts:105-114](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L105-L114)
- [bloqueIndex.ts:186-194](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L186-L194)

## Análisis de dependencias

```mermaid
classDiagram
class AssetsDownloadRoute {
+GET(params, request) Response
-jsonErr(status, error, code) Response
}
class DescargasRoute {
+GET(params, request) Response
-STRAPI_URL string
-STRAPI_TOKEN string
}
class DownloadsAcl {
+canAccessResource(requiereMatricula, matriculaEstado) bool
}
class KhGrantCore {
+evaluateAssetDownloadAccess(params) object
+isGrantCurrentlyActive(grant, now) bool
+canOperatorAccessRecurso(operatorSession, recurso) bool
}
class KhDomainCore {
+evaluateVersionAccess(targetSemver, versionEstado, grant, now) object
+parseSemver(value) object
+compareSemver(a, b) number
}
class PrivateStorage {
+DEFAULT_PRIVATE_DIR string
+readPrivateFileSafe(baseDir, relativePath) object
+sanitizeFilename(filename, fallback) string
+detectMimeType(filename) string
}
AssetsDownloadRoute --> KhGrantCore : "evalúa acceso"
AssetsDownloadRoute --> PrivateStorage : "lee archivo privado"
DescargasRoute --> KhGrantCore : "delega acceso moderno"
DescargasRoute --> DownloadsAcl : "aplica fallback legacy"
DescargasRoute --> PrivateStorage : "lee archivo o hace proxy"
KhGrantCore --> KhDomainCore : "compara semver"
```

**Fuentes del diagrama**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloqueIndex.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [kh-grant-core.mjs:1-424](file://src/lib/kh-grant-core.mjs#L1-L424)
- [kh-domain-core.mjs:1-260](file://src/lib/kh-domain-core.mjs#L1-L260)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

### Acoplamiento y cohesión

- Las rutas son frágiles ante cambios en la estructura de `activo`, `version` y `recurso`, porque dependen de campos específicos cargados por `populate`.
- `kh-grant-core.mjs` concentra la lógica de negocio más sensible: visibilidad, estado editorial, vigencia y política semver.
- `private-storage.mjs` mantiene cohesión alta protegiendo la ruta base y evitando escapes.
- `downloads-acl.mjs` es mínima y solo aplica el criterio legacy de matrícula.

**Fuentes de sección**
- [download.ts:31-84](file://src/pages/api/assets/[assetKey]/download.ts#L31-L84)
- [bloqueIndex.ts:26-95](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L26-L95)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)

## Consideraciones de rendimiento

- La ruta moderna carga en paralelo la sesión de portal, la sesión de operador y el activo. Esto reduce latencia frente a llamadas secuenciales.
- Las concesiones se limitan a 50 registros por consulta. Si un recurso tiene muchas concesiones, esa página puede truncarse y afectar la precisión de la evaluación.
- El cálculo de SHA-256 ocurre sobre el buffer completo del archivo. Para archivos grandes, esto consume memoria proporcional al tamaño del archivo.
- La comparación de integridad impide servir un archivo modificado fuera del flujo controlado, pero añade CPU por cada descarga.
- El proxy a `bloque.archivo.url` transmite el cuerpo remoto directamente, lo cual puede ser eficiente, pero transfiere la responsabilidad de cabeceras y caché al upstream.

Optimizaciones recomendadas sin cambiar contratos:

- Mantener la carga paralela de sesiones y activo.
- Limitar el número de concesiones consultadas según el contexto.
- Evitar recalcular SHA-256 cuando el activo ya fue verificado recientemente en el mismo proceso, si el entorno permite memoria temporal controlada.
- Registrar métricas de `integrity_mismatch`, `grant_denied` y `private_file_unavailable` para detectar desviaciones operativas.

## Guía de solución de problemas de ACL

### Problema: `401 Autenticación requerida`

Causas probables:

- No hay cookie `formacion_portal_session`.
- El activo tiene `visibilidad: solo_grant` y no hay sesión válida.
- La sesión no contiene `subjectKey` ni `estudianteDocumentId`.

Acciones:

1. Verificar que la solicitud incluya la cookie de sesión de portal.
2. Confirmar que el activo no sea `publico` ni `preview`.
3. Revisar el campo `session.subjectKey` o `session.estudianteDocumentId`.

**Fuentes de sección**
- [download.ts:27-30](file://src/pages/api/assets/[assetKey]/download.ts#L27-L30)
- [download.ts:86-95](file://src/pages/api/assets/[assetKey]/download.ts#L86-L95)
- [kh-grant-core.mjs:357-359](file://src/lib/kh-grant-core.mjs#L357-L359)

### Problema: `403 No tienes matrícula activa` o `Tu concesión de acceso fue revocada o expiró`

Causas probables:

- `bloque.requiere_matricula` es verdadero.
- No hay matrícula activa o completada.
- El recurso está migrado y no hay `AccessGrant` activo dentro de vigencia.
- La concesión existe pero está `revocado`, `expirado` o fuera de `expira_at`.

Acciones:

1. Verificar `bloque.requiere_matricula`.
2. Consultar `matriculas` por estudiante y programa.
3. Consultar `concesiones-acceso` por recurso y sujeto.
4. Validar `grant.estado === 'activo'` y `grant.expira_at > ahora`.
5. Validar `grant.version_scope` contra `grant.version_inicial`.

**Fuentes de sección**
- [bloqueIndex.ts:117-173](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L117-L173)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Problema: `403 Version borrador o retirada`

Causas probables:

- `version.estado === 'borrador'` y el usuario no es operador autorizado.
- `version.estado === 'retirada'`.
- `version.estado === 'archivada'` con `motivo_retiro_seguridad` o `motivo_retiro`.

Acciones:

1. Inspeccionar `version.estado`.
2. Inspeccionar `version.motivo_retiro_seguridad` y `version.motivo_retiro`.
3. Confirmar rol de operador y permisos por marca o programa.

**Fuentes de sección**
- [kh-grant-core.mjs:334-344](file://src/lib/kh-grant-core.mjs#L334-L344)
- [kh-grant-core.mjs:406-423](file://src/lib/kh-grant-core.mjs#L406-L423)

### Problema: `403 grant_denied`

Causas probables:

- Todas las concesiones fallaron la evaluación semver.
- El recurso ya está migrado o hay historial de concesiones, por lo que el fallback legacy está prohibido.
- `version_scope` no coincide con `version_inicial`.

Acciones:

1. Imprimir `lastDeniedReason`.
2. Comparar `version.semver` con `grant.version_inicial`.
3. Verificar `grant.version_scope`.
4. Verificar `grant.version_scope_base` cuando `version_scope` es `time_boxed`.
5. Confirmar que `isMigratedResource` sea correcto.

**Fuentes de sección**
- [kh-grant-core.mjs:361-404](file://src/lib/kh-grant-core.mjs#L361-L404)
- [kh-domain-core.mjs:127-159](file://src/lib/kh-domain-core.mjs#L127-L159)

### Problema: `500 integrity_mismatch`

Causas probables:

- `activo.sha256` no coincide con el SHA-256 real del archivo leído.
- El archivo cambió después de subirlo.
- El almacenamiento privado fue manipulado fuera del flujo de subida.

Acciones:

1. Comparar `activo.sha256` con el hash real.
2. Verificar permisos de `DEFAULT_PRIVATE_DIR`.
3. Revisar logs de `[asset-download] SHA-256 mismatch`.
4. No restaurar manualmente archivos sin regenerar el hash esperado.

**Fuentes de sección**
- [download.ts:107-111](file://src/pages/api/assets/[assetKey]/download.ts#L107-L111)

### Problema: `404 private_file_unavailable`

Causas probables:

- `activo.ruta_privada` no existe.
- La ruta sale del directorio base.
- El archivo es un enlace simbólico o no es un archivo regular.

Acciones:

1. Verificar `activo.storage_driver === 'private_fs'`.
2. Verificar que `activo.ruta_privada` comience con `recursos/`.
3. Usar `resolvePrivateFilePath` y `readPrivateFileSafe` para diagnosticar el error exacto.

**Fuentes de sección**
- [download.ts:98-105](file://src/pages/api/assets/[assetKey]/download.ts#L98-L105)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)

### Problema: Fallback legacy no debería eludir concesión revocada

La regla 5.4 prohíbe que la matrícula legacy anule un `AccessGrant` revocado, expirado o suspendido. Cuando el recurso está migrado o hay historial de concesiones, el endpoint debe devolver `403` antes de aceptar la matrícula.

**Fuentes de sección**
- [bloqueIndex.ts:131-156](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L131-L156)
- [kh-grant-core.mjs:310-314](file://src/lib/kh-grant-core.mjs#L310-L314)
- [kh-grant-core.mjs:384-396](file://src/lib/kh-grant-core.mjs#L384-L396)

### Pruebas existentes

La prueba unitaria confirma que `canAccessResource` solo autoriza matrículas `activa` o `completada` cuando `requiereMatricula` es verdadero.

**Fuentes de sección**
- [downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

## Conclusión

Las dos rutas documentadas implementan un modelo de descarga seguro centrado en tres decisiones claras:

- `publico` y `preview` permiten descarga inmediata.
- `solo_grant` exige sesión y una concesión activa cuya política semver coincida con la versión objetivo.
- El fallback legacy por matrícula solo aplica cuando no hay concesión activa que lo impida.

El endpoint `/api/assets/[assetKey]/download` es el camino recomendado para activos migrados. El endpoint `/api/descargas/[leccionId]/[bloqueIndex]` conserva compatibilidad con bloques antiguos, pero refuerza la regla 5.4 para que una matrícula legacy nunca anule un `AccessGrant` revocado, expirado o suspendido. Ambas rutas protegen el almacenamiento privado, evitan caché compartido, fijan opciones anti-MIME-sniffing y exponen un `ETag` basado en el contenido real.