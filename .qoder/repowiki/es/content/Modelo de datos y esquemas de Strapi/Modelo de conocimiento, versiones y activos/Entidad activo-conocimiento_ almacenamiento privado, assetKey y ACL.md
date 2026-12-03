# Entidad activo-conocimiento: almacenamiento privado, assetKey y ACL

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
- [lifecycles.ts](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts)
- [activo-conocimiento.ts](file://strapi/src/api/activo-conocimiento/controllers/activo-conocimiento.ts)
- [activo-conocimiento-service.ts](file://strapi/src/api/activo-conocimiento/services/activo-conocimiento.ts)
- [activo-conocimiento-routes.ts](file://strapi/src/api/activo-conocimiento/routes/activo-conocimiento.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [bloque-descarga.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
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

La entidad `activo-conocimiento` modela un entregable binario protegido o una referencia externa vinculada a una versión de recurso. A diferencia de los archivos públicos de Strapi, estos activos no viven bajo `strapi/public/uploads/`, sino que se almacenan físicamente fuera del árbol público, normalmente en `strapi/private-files/`. El sistema expone el contenido únicamente mediante endpoints controlados del BFF Astro, donde se verifica identidad, concesiones y matrícula antes de servir el archivo.

El identificador estable para descargar un activo es `asset_key`. Este campo es único, obligatorio y debe usarse como clave canónica en lugar de rutas internas o nombres de archivo originales. La seguridad depende de tres capas:

1. Validación estricta de ruta y tipo de almacenamiento en Strapi.
2. Resolución segura del archivo desde `strapi/private-files/`.
3. Aplicación de políticas de acceso basadas en sesión, concesión y estado de matrícula.

No existen URLs públicas directas a los activos privados. Cualquier enlace visible en la interfaz debe apuntar a `/api/assets/[assetKey]/download` o al endpoint correspondiente de descarga de bloque, nunca a la ruta interna del sistema de archivos.

## Estructura del proyecto relacionada con activos privados

Los activos privados involucran dos planos separados:

| Plano | Responsable | Ubicación relevante |
|---|---|---|
| Modelo y metadatos | Strapi | `strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json` |
| Validación de entrada | Strapi lifecycles | `strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts` |
| Escritura física | BFF Astro | `src/lib/private-storage.mjs` |
| Lectura segura | BFF Astro | `src/lib/private-storage.mjs` |
| Política mínima de descarga | BFF Astro | `src/lib/downloads-acl.mjs` |
| Descarga canónica por `assetKey` | BFF Astro | `src/pages/api/assets/[assetKey]/download.ts` |
| Descarga por lección y bloque | BFF Astro | `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` |

```mermaid
graph TB
Strapi["Strapi<br/>activo-conocimiento"] --> Modelo["Metadatos del activo<br/>asset_key, mime_type, tamano_bytes, sha256"]
Modelo --> Almacenamiento["strapi/private-files/<br/>recursos o evidencias"]
Almacenamiento --> Lector["private-storage.mjs<br/>readPrivateFileSafe"]
Lector --> DescargaAsset["/api/assets/[assetKey]/download"]
Lector --> DescargaBloque["/api/descargas/[leccionId]/[bloqueIndex]"]
DescargaAsset --> Politica["evaluateAssetDownloadAccess"]
DescargaBloque --> Politica
Politica --> Concesion["concesiones-acceso"]
DescargaBloque --> Matricula["matriculas"]
Matricula --> Acl["downloads-acl.mjs"]
```

**Fuentes del diagrama**
- [schema.json:13-91](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L13-L91)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)
- [bloque-descarga.ts:54-114](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L54-L114)

**Fuentes de la sección**
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloque-descarga.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)

## Componentes principales

### Campo `asset_key`

`asset_key` es el identificador canónico del activo. Debe ser único, obligatorio y estable. No debe confundirse con:

- `ruta_privada`: ubicación interna dentro de `strapi/private-files/`.
- `nombre_archivo`: nombre original o nombre sugerido para la descarga.
- `titulo`: título legible asociado al activo.
- `version`: relación con `version-recurso`.

El endpoint `/api/assets/[assetKey]/download` valida que `asset_key` contenga solo caracteres seguros y rechaza valores vacíos o mal formados antes de consultar Strapi.

### Relación con versión o lección propietaria

El activo pertenece a una versión de recurso mediante la relación `version`. Esta relación permite vincular el mismo activo físico a versiones diferentes y aplicar políticas específicas por versión. Cuando un bloque de lección apunta directamente a un activo mediante `activo_key`, el endpoint de descarga resuelve primero el activo, luego su versión y finalmente el recurso propietario.

### Metadatos físicos

| Campo | Tipo | Uso principal |
|---|---|---|
| `asset_key` | string único | Identificador canónico de descarga |
| `version` | manyToOne | Propiedad sobre `version-recurso` |
| `titulo` | string | Título legible |
| `descripcion` | text | Descripción opcional |
| `formato` | enumeración | Clasificación pedagógica o técnica |
| `rol_entregable` | enumeración | Obligatorio, complementario o muestra preview |
| `visibilidad` | enumeración | publico, preview o solo_grant |
| `storage_driver` | enumeración | private_fs o external_url |
| `ruta_privada` | string | Ruta relativa dentro de `strapi/private-files/` |
| `url_externa` | string | Origen externo cuando `storage_driver = external_url` |
| `nombre_archivo` | string | Nombre sugerido para `Content-Disposition` |
| `mime_type` | string | MIME type preferente |
| `tamano_bytes` | biginteger | Tamaño registrado |
| `sha256` | string | Hash de integridad |
| `orden` | integer | Orden dentro de la versión |
| `activo` | boolean | Activo habilitado |

### Generación de claves y estructura de directorios

La escritura de recursos usa `writePrivateResourceFile`, que construye una ruta con la forma:

```
recursos/<recursoSlug>/<semver>/<uuid>-<nombreSanitizado>
```

La escritura de evidencias usa `writePrivateEvidenciaFile`, que construye:

```
evidencias/<subjectKey>/<entregaId>/<uuid>-<nombreSanitizado>
```

Las partes sanitizadas se limitan a segmentos alfanuméricos permitidos y se recortan para evitar rutas excesivamente largas. El nombre final incluye un UUID aleatorio para evitar colisiones sin exponer información sensible en la ruta pública.

### MIME type y tamaño

El MIME type se determina principalmente por extensión del archivo. Si el activo registra `mime_type`, ese valor tiene prioridad en la respuesta; si no, el sistema infiere el tipo desde el nombre del archivo. El tamaño real se calcula al leer el buffer desde el sistema de archivos.

### Ejemplo JSON representativo

Este ejemplo describe la estructura lógica de un activo privado. Los valores exactos dependen del contenido cargado y no deben copiarse literalmente en producción.

```json
{
  "asset_key": "guia-acabados-v1",
  "version": {
    "documentId": "version-recurso-document-id"
  },
  "titulo": "Guía de acabados barnizado",
  "descripcion": "Documento técnico de soporte para la práctica.",
  "formato": "pdf",
  "rol_entregable": "obligatorio",
  "visibilidad": "solo_grant",
  "storage_driver": "private_fs",
  "ruta_privada": "recursos/ep-guia-acabados-barnizado/1.0.0/a1b2c3d4-...-Guia_Acabados_V1_.pdf",
  "nombre_archivo": "Guia-Acabados-V1.pdf",
  "mime_type": "application/pdf",
  "tamano_bytes": 2458624,
  "sha256": "hexadecimal-de-64-caracteres",
  "orden": 1,
  "activo": true
}
```

**Fuentes de la sección**
- [schema.json:13-91](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L13-L91)
- [private-storage.mjs:112-169](file://src/lib/private-storage.mjs#L112-L169)
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant FS as "strapi/private-files"
participant Grants as "Concesiones"
Cliente->>BFF : GET /api/assets/[assetKey]/download
BFF->>BFF : Validar assetKey
BFF->>Strapi : Buscar activo por asset_key
Strapi-->>BFF : Activo + version + recurso
BFF->>Grants : Consultar concesiones
Grants-->>BFF : Lista de concesiones
BFF->>BFF : evaluateAssetDownloadAccess
alt Acceso permitido
BFF->>FS : readPrivateFileSafe(ruta_privada)
FS-->>BFF : Buffer, MIME, tamaño
BFF->>BFF : Verificar SHA-256
BFF-->>Cliente : Archivo con cabeceras privadas
else Acceso denegado
BFF-->>Cliente : Error JSON con código
end
```

**Fuentes del diagrama**
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)
- [private-storage.mjs:76-109](file://src/lib/private-storage.mjs#L76-L109)
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)

## Análisis detallado por componente

### Modelo activo-conocimiento en Strapi

El content-type define un activo como colección sin draft/publish. Esto refleja que el activo es un entregable concreto vinculado a una versión específica. Los campos más relevantes para seguridad son:

- `asset_key`: clave única usada por el endpoint de descarga.
- `storage_driver`: distingue entre almacenamiento privado y URL externa.
- `ruta_privada`: ruta relativa validada antes de escribirse.
- `visibilidad`: indica si el activo requiere concesión explícita.
- `mime_type` y `sha256`: metadatos usados para servir el archivo correctamente y verificar su integridad.

#### Validación de ciclo de vida

El lifecycle impide crear o actualizar activos con rutas privadas inseguras. También prohíbe usar `storage_driver = external_url` cuando `visibilidad = solo_grant`, porque una URL externa no puede garantizar el control privado requerido por esa política. Además, `url_externa` debe comenzar por `http://` o `https://`.

```mermaid
flowchart TD
Inicio["Crear o actualizar activo"] --> Ruta["Validar ruta_privada"]
Ruta --> RutaOk{"Ruta válida?"}
RutaOk --> |No| Rechazar["Rechazar con error de validación"]
RutaOk --> |Sí| Visibilidad{"visibilidad == solo_grant?"}
Visibilidad --> |Sí| Driver{"storage_driver == external_url?"}
Driver --> |Sí| Rechazar
Driver --> |No| UrlExterna["Validar url_externa"]
Visibilidad --> |No| UrlExterna
UrlExterna --> EsHttp{"Comienza con http:// o https://?"}
EsHttp --> |No| Rechazar
EsHttp --> |Sí| Guardar["Guardar activo"]
```

**Fuentes del diagrama**
- [lifecycles.ts:3-14](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L3-L14)

**Fuentes de la sección**
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)

### private-storage.mjs

Este módulo es el responsable de la escritura y lectura segura de archivos privados. Sus responsabilidades incluyen:

- Detectar MIME type por extensión.
- Sanitizar segmentos de ruta y nombres de archivo.
- Resolver rutas relativas dentro de `strapi/private-files/`.
- Bloquear path traversal, rutas absolutas, backslashes, nulos, enlaces simbólicos y archivos fuera del directorio base.
- Calcular SHA-256 durante la escritura.
- Devolver buffer, nombre sanitizado, MIME type y tamaño al leer.

#### Flujo de lectura segura

```mermaid
flowchart TD
Entrada["readPrivateFileSafe(baseDir, relativePath)"] --> Normalizar["Normalizar baseDir y relativePath"]
Normalizar --> Bloqueo["Bloquear rutas absolutas, nulos, backslashes y '..'"]
Bloqueo --> Resolucion["Resolver targetPath"]
Resolucion --> Dentro{"Dentro de baseDir?"}
Dentro --> |No| Denegar["403 Ruta inválida"]
Dentro --> |Sí| Estadisticas["lstat(targetPath)"]
Estadisticas --> Existe{"Archivo existe?"}
Existe --> |No| NoEncontrado["404 Archivo privado no encontrado"]
Existe --> |Sí| Tipo{"Es archivo regular?"}
Tipo --> |No| Denegar
Tipo --> |Sí| Realpath["realpath(targetPath)"]
Realpath --> Escapa{"Escapa del directorio base?"}
Escapa --> |Sí| Denegar
Escapa --> |No| Leer["readFile(targetReal)"]
Leer --> Ok{"Lectura exitosa?"}
Ok --> |No| NoEncontrado
Ok --> |Sí| Respuesta["Buffer, filename, mimeType, sizeBytes"]
```

**Fuentes del diagrama**
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)

**Fuentes de la sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

### downloads-acl.mjs

`canAccessResource` aplica la política mínima de descarga:

- Si `requiereMatricula` es falso, el acceso se permite.
- Si `requiereMatricula` es verdadero, solo se permite cuando `matriculaEstado` es `activa` o `completada`.

Esto significa que estados como `pendiente_pago`, `revocada` o `expirada` no autorizan la descarga.

```mermaid
flowchart TD
Inicio["canAccessResource(requiereMatricula, matriculaEstado)"] --> Requiere{"requiereMatricula?"}
Requiere --> |No| Permitir["Permitir"]
Requiere --> |Sí| Estado{"matriculaEstado"}
Estado --> |activa| Permitir
Estado --> |completada| Permitir
Estado --> |otro| Denegar["Denegar"]
```

**Fuentes del diagrama**
- [downloads-acl.mjs:1-4](file://src/lib/downloads-acl.mjs#L1-L4)

**Fuentes de la sección**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

### Endpoint /api/assets/[assetKey]/download

Este endpoint implementa la descarga canónica basada en `asset_key`. Su flujo es:

1. Validar formato de `asset_key`.
2. Obtener sesión de portal y operador.
3. Buscar el activo por `asset_key` con su versión y recurso.
4. Consultar concesiones asociadas al recurso y sujeto.
5. Evaluar acceso con `evaluateAssetDownloadAccess`.
6. Leer el archivo desde `strapi/private-files/`.
7. Verificar SHA-256 contra el valor registrado.
8. Servir el archivo con cabeceras privadas.

#### Secuencia de descarga por assetKey

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Download as "download.ts"
participant Strapi as "Strapi"
participant Storage as "private-storage.mjs"
participant Grant as "kh-grant-core.mjs"
Cliente->>Download : GET /api/assets/[assetKey]/download
Download->>Download : Validar assetKey
Download->>Strapi : Buscar activo por asset_key
Strapi-->>Download : Activo + version + recurso
Download->>Grant : evaluateAssetDownloadAccess
Grant-->>Download : allowed o status
alt Permisos insuficientes
Download-->>Cliente : JSON de error
else Permisos suficientes
Download->>Storage : readPrivateFileSafe(ruta_privada)
Storage-->>Download : Buffer + metadata
Download->>Download : Verificar sha256
Download-->>Cliente : Archivo binario con cabeceras
end
```

**Fuentes del diagrama**
- [download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)
- [private-storage.mjs:76-109](file://src/lib/private-storage.mjs#L76-L109)
- [kh-grant-core.mjs:1-260](file://src/lib/kh-grant-core.mjs#L1-L260)

**Fuentes de la sección**
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)

### Endpoint /api/descargas/[leccionId]/[bloqueIndex]

Este endpoint sirve descargas asociadas a un bloque de lección. Soporta tres caminos:

1. **Activo migrado**: si `bloque.activo_key` está presente, delega la evaluación estricta a `evaluateAssetDownloadAccess`.
2. **Ruta privada directa**: si `bloque.ruta_privada` está presente, aplica `canAccessResource` y lee el archivo.
3. **URL externa**: si `bloque.archivo.url` está presente, hace proxy hacia el origen.

Cuando el bloque requiere matrícula, el endpoint verifica primero concesiones activas y, como fallback legacy, consulta `matriculas`. Solo permite `activa` o `completada`.

#### Flujo de decisión del bloque

```mermaid
flowchart TD
Inicio["GET /api/descargas/[leccionId]/[bloqueIndex]"] --> Parametros{"leccionId y bloqueIndex válidos?"}
Parametros --> |No| Error400["400 Parámetros inválidos"]
Parametros --> |Sí| Bloque["Obtener bloque de lección"]
Bloque --> ActivoKey{"bloque.activo_key?"}
ActivoKey --> |Sí| AccesoEstricto["evaluateAssetDownloadAccess"]
AccesoEstricto --> AccesoOk{"Acceso permitido?"}
AccesoOk --> |No| Denegado["Error según estado"]
AccesoOk --> |Sí| DescargarActivo["readPrivateFileSafe + sha256"]
ActivoKey --> |No| RutaPrivada{"bloque.ruta_privada?"}
RutaPrivada --> |Sí| Acl["canAccessResource"]
Acl --> AclOk{"Matrícula activa o completada?"}
AclOk --> |No| Denegado
AclOk --> |Sí| DescargarRuta["readPrivateFileSafe"]
RutaPrivada --> |No| UrlExterna{"bloque.archivo.url?"}
UrlExterna --> |Sí| Proxy["fetch(url)"]
UrlExterna --> |No| SinArchivo["404 Sin archivo adjunto"]
```

**Fuentes del diagrama**
- [bloque-descarga.ts:14-221](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L221)

**Fuentes de la sección**
- [bloque-descarga.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)

## Análisis de dependencias

```mermaid
graph LR
Schema["activo-conocimiento schema"] --> Lifecycle["activo-conocimiento lifecycle"]
Lifecycle --> Strapi["Strapi core controller/service/route"]
Strapi --> Metadata["Metadatos del activo"]
Metadata --> PrivateStorage["private-storage.mjs"]
PrivateStorage --> FileSystem["strapi/private-files"]
AssetDownload["/api/assets/[assetKey]/download"] --> PrivateStorage
AssetDownload --> GrantCore["kh-grant-core.mjs"]
BlockDownload["/api/descargas/[leccionId]/[bloqueIndex]"] --> PrivateStorage
BlockDownload --> GrantCore
BlockDownload --> Acl["downloads-acl.mjs"]
```

**Fuentes del diagrama**
- [schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [lifecycles.ts:1-24](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L1-L24)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [bloque-descarga.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de la sección**
- [activo-conocimiento-controller.ts](file://strapi/src/api/activo-conocimiento/controllers/activo-conocimiento.ts)
- [activo-conocimiento-service.ts](file://strapi/src/api/activo-conocimiento/services/activo-conocimiento.ts)
- [activo-conocimiento-routes.ts](file://strapi/src/api/activo-conocimiento/routes/activo-conocimiento.ts)

## Consideraciones de rendimiento

- `asset_key` debe estar indexado en la base de datos para que las búsquedas por filtro sean rápidas.
- Las consultas a Strapi usan `pagination.pageSize: 1` o valores pequeños para evitar cargas innecesarias.
- El cálculo de SHA-256 ocurre sobre el buffer ya leído; para archivos muy grandes, considerar streaming en futuras optimizaciones.
- Las cabeceras `Cache-Control: private, no-store` evitan caché compartido y reducen riesgo de exposición accidental.
- La detección de MIME type por extensión es O(1) respecto al número de extensiones conocidas.
- La sanitización de rutas y nombres limita la longitud máxima para evitar cadenas excesivamente largas.

## Guía de solución de problemas

### Error: assetKey inválido

Causa probable: `asset_key` vacío o contiene caracteres no permitidos. El endpoint rechaza valores que no coincidan con el patrón esperado antes de consultar Strapi.

Solución: regenerar el activo o corregir el valor de `asset_key` en Strapi.

### Error: Activo no encontrado

Causa probable: `asset_key` no existe o está desactivado.

Solución: verificar que el registro exista y que `activo` sea verdadero.

### Error: Integridad del archivo

Causa probable: `sha256` registrado no coincide con el contenido actual del archivo.

Solución: volver a subir el activo para regenerar `sha256`, o restaurar el archivo original desde la copia de seguridad.

### Error: Ruta inválida o 403

Causa probable: `ruta_privada` contiene path traversal, ruta absoluta, enlace simbólico o sale del directorio base.

Solución: no editar manualmente `ruta_privada`. Usar los mecanismos oficiales de subida que aplican sanitización.

### Error: No tienes matrícula activa para este recurso

Causa probable: `requiere_matricula` es verdadero y la matrícula no es `activa` ni `completada`.

Solución: verificar el estado de matrícula o revisar si una concesión activa debería cubrir el acceso.

### Error: Autenticación requerida

Causa probable: el endpoint exige sesión de portal y no se envió cookie válida.

Solución: autenticarse antes de solicitar la descarga.

### Error: Rutas relativas incorrectas

Causa probable: `ruta_privada` fue escrita manualmente con formato inesperado o con caracteres prohibidos.

Solución: regenerar la ruta usando `writePrivateResourceFile` o `writePrivateEvidenciaFile`, que aplican sanitización y estructura esperada.

### Error: Subir activo sin concesión válida

Si `visibilidad` es `solo_grant`, el activo debe estar protegido por concesión. No se permite `storage_driver = external_url` en ese caso.

Solución: mantener `storage_driver = private_fs` y asegurar que la concesión corresponda al recurso propietario.

**Fuentes de la sección**
- [download.ts:21-131](file://src/pages/api/assets/[assetKey]/download.ts#L21-L131)
- [bloque-descarga.ts:14-221](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L221)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)
- [lifecycles.ts:3-14](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/lifecycles.ts#L3-L14)

## Conclusión

La entidad `activo-conocimiento` centraliza activos privados vinculados a versiones de recurso mediante un identificador canónico llamado `asset_key`. El almacenamiento físico vive bajo `strapi/private-files/`, fuera del árbol público, y solo se expone mediante endpoints del BFF que verifican identidad, concesiones y matrícula. La seguridad depende de la combinación de validación estricta de rutas, lectura segura del sistema de archivos, verificación de SHA-256 y políticas mínimas de acceso. Para mantener esta protección, siempre usar `asset_key`, evitar rutas relativas manuales y respetar `visibilidad` y `storage_driver`.