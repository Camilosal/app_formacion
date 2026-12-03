# Activos privados, descargas seguras y evidencias

<cite>
**Archivos referenciados en este documento**
- [src/pages/api/assets/[assetKey]/download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [src/pages/api/evidencias/[entregaId]/archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por ruta](#análisis-detallado-por-ruta)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusiones](#conclusiones)

## Introducción

Este documento describe las rutas API que protegen activos privados y evidencias de estudiantes en el sistema de formación. El sistema está compuesto por dos entornos separados: un BFF Astro 7 en servidor con adaptador `@astrojs/node`, y un Strapi 5 sobre PostgreSQL, ambos detrás de una configuración nginx. No deben tratarse como una única aplicación.

Los archivos privados no viven en `strapi/public/uploads/`. Viven en `strapi/private-files/` y no tienen URLs públicas directas. Todo acceso debe pasar por los endpoints documentados aquí, que aplican autenticación, autorización, validación de ruta, verificación de integridad y cabeceras de seguridad.

Las rutas analizadas son:

| Ruta | Propósito | Autenticación principal | Autorización adicional |
|---|---|---|---|
| `GET /api/assets/[assetKey]/download` | Descargar activo vinculado a un recurso de conocimiento | Sesión de portal o sesión de operador | Concesiones vigentes, marca, programa y rol del operador |
| `GET /api/descargas/[leccionId]/[bloqueIndex]` | Descargar bloque descargable de lección | Sesión de portal o sesión de operador | Matrícula activa o completada, concesiones migradas o legado |
| `GET /api/evidencias/[entregaId]/archivo` | Descargar evidencia privada | Sesión de portal o sesión de operador | Titularidad estudiantil o revisión autorizada por rol, marca y programa |
| `GET /api/portafolio/evidencias/[entregaId]/archivo` | Servir evidencia pública autorizada | Ninguna | Consentimiento público explícito |

## Estructura del proyecto

Las rutas están implementadas como handlers de Astro dentro de `src/pages/api/`. Cada ruta depende de tres capas compartidas:

1. **Autenticación**: sesiones de portal para estudiantes y sesiones administrativas para operadores.
2. **Autorización**: reglas de matrícula, concesiones, titularidad y alcance editorial.
3. **Almacenamiento privado**: lectura segura desde `strapi/private-files/`, detección de tipo MIME, sanitización de nombres y bloqueo de rutas absolutas o fuera del directorio permitido.

```mermaid
graph TB
Cliente["Cliente<br/>Navegador o cliente externo"] --> Nginx["nginx.conf"]
Nginx --> Astro["BFF Astro 7<br/>Servidor SSR"]
Astro --> Rutas["Rutas API privadas"]
Rutas --> SesionPortal["Sesión de portal"]
Rutas --> SesionOperador["Sesión de operador"]
Rutas --> AclDescargas["downloads-acl.mjs"]
Rutas --> AclEvidencias["evidencias-acl.mjs"]
Rutas --> AlmacenPrivado["private-storage.mjs"]
Rutas --> Strapi["Strapi 5<br/>PostgreSQL"]
AlmacenPrivado --> Archivos["strapi/private-files/"]
Strapi --> BaseDatos["Base de datos"]
```

**Fuentes del diagrama**
- [src/pages/api/assets/[assetKey]/download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

**Fuentes de la sección**
- [src/pages/api/assets/[assetKey]/download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Componentes principales

### Descarga de activos por clave

La ruta `/api/assets/[assetKey]/download` es el punto central para descargar activos vinculados a recursos de conocimiento. Valida la clave, resuelve la sesión, busca el activo en Strapi, evalúa concesiones, verifica integridad SHA-256 y devuelve el archivo binario.

Parámetros esperados:

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `assetKey` | cadena | Sí | Identificador alfanumérico del activo. Debe coincidir con el patrón aceptado por la ruta. |

Respuestas exitosas:

| Código | Contenido | Cabeceras relevantes |
|---|---|---|
| `200` | Archivo binario | `Content-Type`, `Content-Disposition`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `ETag` con SHA-256 |

Códigos habituales:

| Código | Significado | Código interno |
|---|---|---|
| `400` | `assetKey` inválido | `invalid_asset_key` |
| `401` | Se requiere autenticación | `access_denied` |
| `404` | Activo no encontrado o no disponible para descarga | `asset_not_found` o `private_file_unavailable` |
| `500` | Fallo de integridad o error interno | `integrity_mismatch` o `internal_error` |

### Descargas por lección y bloque

La ruta `/api/descargas/[leccionId]/[bloqueIndex]` soporta dos escenarios:

1. Bloque con `activo_key`: delega la evaluación estricta a la lógica de concesiones y activos.
2. Bloque heredado con `ruta_privada` o `archivo.url`: aplica reglas de matrícula y ACL de descargas.

Parámetros esperados:

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `leccionId` | cadena | Sí | Identificador de la lección. |
| `bloqueIndex` | número entero | Sí | Índice del bloque dentro del array `bloques`. Debe ser mayor o igual a cero. |

Respuestas exitosas:

| Código | Contenido | Cabeceras relevantes |
|---|---|---|
| `200` | Archivo binario | `Content-Type`, `Content-Disposition`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, `ETag` cuando hay SHA-256 |

Códigos habituales:

| Código | Significado |
|---|---|
| `400` | Parámetros inválidos |
| `401` | Se requiere autenticación |
| `403` | Matrícula no válida o concesión revocada/expirada |
| `404` | Recurso descargable no encontrado, activo asociado no encontrado o archivo no disponible |
| `500` | Error de integridad del archivo |

### Acceso a evidencias privadas

La ruta `/api/evidencias/[entregaId]/archivo` expone evidencias privadas. Requiere sesión de portal o sesión de operador y aplica `canAccessEvidencia`.

Parámetros esperados:

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `entregaId` | cadena | Sí | Identificador de la entrega práctica. |

Respuestas exitosas:

| Código | Contenido | Cabeceras relevantes |
|---|---|---|
| `200` | Archivo binario | `Content-Type`, `Content-Disposition`, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` |

Códigos habituales:

| Código | Significado |
|---|---|
| `400` | ID de entrega requerido |
| `401` | Autenticación requerida |
| `403` | Permisos insuficientes |
| `404` | Entrega no encontrada o archivo no adjunto |
| `500` | Error sirviendo evidencia privada |

### Acceso público a evidencias del portafolio

La ruta `/api/portafolio/evidencias/[entregaId]/archivo` sirve contenido público solo si la evidencia está autorizada públicamente. No requiere sesión, pero aplica `isEntregaFilePubliclyAuthorized`.

Parámetros esperados:

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `entregaId` | cadena | Sí | Identificador de la entrega práctica. |

Respuestas exitosas:

| Código | Contenido | Cabeceras relevantes |
|---|---|---|
| `200` | Archivo binario | `Content-Type`, `Content-Disposition: inline`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff` |

Códigos habituales:

| Código | Significado |
|---|---|
| `400` | ID de entrega requerido |
| `403` | Evidencia privada o consentimiento público revocado |
| `404` | Evidencia no encontrada o sin archivo adjunto |
| `500` | Error sirviendo evidencia pública |

**Fuentes de la sección**
- [src/pages/api/assets/[assetKey]/download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

## Vista general de la arquitectura

El flujo de descarga sigue un orden estricto: validación de entrada, resolución de sesión, consulta a Strapi, evaluación de ACL, lectura segura del archivo y respuesta con cabeceras restrictivas.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant Astro as "Ruta API Astro"
participant Auth as "Sesión de portal u operador"
participant Strapi as "Strapi"
participant Storage as "private-storage.mjs"
participant FS as "strapi/private-files/"
Cliente->>Astro : "GET /api/assets/[assetKey]/download"
Astro->>Auth : "Resolver sesión"
Auth-->>Astro : "Sesión de portal u operador"
Astro->>Strapi : "Consultar activo-conocimiento"
Strapi-->>Astro : "Activo, versión y recurso"
Astro->>Astro : "Evaluar concesiones y rol"
Astro->>Storage : "readPrivateFileSafe(ruta_privada)"
Storage->>FS : "Validar y leer archivo"
FS-->>Storage : "Buffer y metadatos"
Storage-->>Astro : "Resultado seguro"
Astro-->>Cliente : "200 con archivo binario y cabeceras de seguridad"
```

**Fuentes del diagrama**
- [src/pages/api/assets/[assetKey]/download.ts:26-128](file://src/pages/api/assets/[assetKey]/download.ts#L26-L128)
- [src/lib/private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

## Análisis detallado por ruta

### Ruta assets/[assetKey]/download

Esta ruta es el mecanismo principal para descargar activos protegidos. Su lógica incluye:

- Validación estricta de `assetKey`.
- Resolución paralela de sesión de portal, sesión de operador y registro del activo.
- Consulta de concesiones cuando existe recurso y sesión.
- Evaluación mediante `evaluateAssetDownloadAccess`.
- Lectura segura del archivo desde `DEFAULT_PRIVATE_DIR`.
- Verificación de SHA-256 contra el valor almacenado en el activo.
- Respuesta con nombre de archivo sanitizado y cabeceras restrictivas.

```mermaid
flowchart TD
Inicio["Entrada GET"] --> ValidarClave["Validar assetKey"]
ValidarClave --> ClaveOk{"¿Clave válida?"}
ClaveOk --> |No| Error400["400 invalid_asset_key"]
ClaveOk --> |Sí| Resolucion["Resolución paralela de sesión y activo"]
Resolucion --> ActivoEncontrado{"¿Activo encontrado?"}
ActivoEncontrado --> |No| Error404["404 asset_not_found"]
ActivoEncontrado --> |Sí| EvaluarAcceso["Evaluar concesiones y rol"]
EvaluarAcceso --> AccesoOk{"¿Acceso permitido?"}
AccesoOk --> |No| ErrorDenegado["401 o 404 según motivo"]
AccesoOk --> |Sí| LeerArchivo["readPrivateFileSafe"]
LeerArchivo --> ArchivoOk{"¿Archivo leído?"}
ArchivoOk --> |No| ErrorArchivo["404 o 500 private_file_unavailable"]
ArchivoOk --> |Sí| VerificarHash["Comparar SHA-256"]
VerificarHash --> HashOk{"¿Coincide?"}
HashOk --> |No| ErrorIntegridad["500 integrity_mismatch"]
HashOk --> |Sí| Respuesta["200 con archivo y cabeceras seguras"]
```

**Fuentes del diagrama**
- [src/pages/api/assets/[assetKey]/download.ts:21-128](file://src/pages/api/assets/[assetKey]/download.ts#L21-L128)

**Fuentes de la sección**
- [src/pages/api/assets/[assetKey]/download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)

### Ruta descargas/[leccionId]/[bloqueIndex]

Esta ruta maneja dos caminos distintos:

1. **Camino moderno con `activo_key`**: resuelve el activo, carga concesiones y delega la decisión final a `evaluateAssetDownloadAccess`. Si la concesión no está vigente, responde con estado 403.
2. **Camino heredado**: valida matrícula activa o completada mediante `canAccessResource`. Si el recurso fue migrado, primero revisa concesiones activas; si no hay ninguna activa, niega el acceso incluso si hubiera matrícula legacy.

```mermaid
flowchart TD
Entrada["GET /descargas/[leccionId]/[bloqueIndex]"] --> Parametros["Validar leccionId y bloqueIndex"]
Parametros --> ParametrosOk{"¿Parámetros válidos?"}
ParametrosOk --> |No| Error400["400 parámetros inválidos"]
ParametrosOk --> |Sí| BuscarLeccion["Buscar lección publicada o borrador"]
BuscarLeccion --> BloqueOk{"¿Bloque descargable válido?"}
BloqueOk --> |No| Error404["404 recurso descargable no encontrado"]
BloqueOk --> |Sí| CaminoActivo{"¿Tiene activo_key?"}
CaminoActivo --> |Sí| EvaluarActivo["Evaluar activo y concesiones"]
EvaluarActivo --> AccesoActivo{"¿Acceso permitido?"}
AccesoActivo --> |No| DenegadoActivo["403 acceso denegado"]
AccesoActivo --> |Sí| ServirActivo["Servir archivo privado"]
CaminoActivo --> |No| Matricula["Evaluar matrícula y concesiones migradas"]
Matricula --> MatriculaOk{"¿Matrícula válida?"}
MatriculaOk --> |No| DenegadoMatricula["403 matrícula no válida"]
MatriculaOk --> |Sí| ServirHeredado["Servir archivo heredado o remoto"]
```

**Fuentes del diagrama**
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

**Fuentes de la sección**
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Ruta evidencias/[entregaId]/archivo

Esta ruta protege evidencias privadas. La autorización se resuelve en `canAccessEvidencia`, que permite acceso cuando:

- El estudiante titular coincide por `documentId` o `subject_key`.
- El operador tiene permiso `canReviewEvidencias`.
- El operador es `superadmin`.
- El operador está dentro del alcance por `marca` o `programa`.

```mermaid
flowchart TD
Entrada["GET /evidencias/[entregaId]/archivo"] --> IdOk{"¿entregaId presente?"}
IdOk --> |No| Error400["400 ID requerido"]
IdOk --> |Sí| Sesiones["Resolver sesión de portal y operador"]
Sesiones --> Autenticado{"¿Sesión válida?"}
Autenticado --> |No| Error401["401 autenticación requerida"]
Autenticado --> |Sí| CargarEntrega["Consultar entregas-practicas"]
CargarEntrega --> EntregaOk{"¿Entrega encontrada?"}
EntregaOk --> |No| Error404["404 entrega no encontrada"]
EntregaOk --> |Sí| ACL["canAccessEvidencia"]
ACL --> ACLOk{"¿Acceso permitido?"}
ACLOk --> |No| Error403["403 permisos insuficientes"]
ACLOk --> |Sí| LeerArchivo["readPrivateFileSafe"]
LeerArchivo --> ArchivoOk{"¿Archivo leído?"}
ArchivoOk --> |No| ErrorArchivo["404 o 500"]
ArchivoOk --> |Sí| Respuesta["200 archivo privado"]
```

**Fuentes del diagrama**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/lib/evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)

**Fuentes de la sección**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Ruta portafolio/evidencias/[entregaId]/archivo

Esta ruta expone evidencia pública solo cuando `isEntregaFilePubliclyAuthorized` devuelve verdadero. No requiere sesión, pero su política es más restrictiva que la ruta privada: niega acceso si la evidencia es privada o si el consentimiento público fue revocado.

```mermaid
flowchart TD
Entrada["GET /portafolio/evidencias/[entregaId]/archivo"] --> IdOk{"¿entregaId presente?"}
IdOk --> |No| Error400["400 ID requerido"]
IdOk --> |Sí| CargarEntrega["Consultar entregas-practicas"]
CargarEntrega --> EntregaOk{"¿Entrega encontrada?"}
EntregaOk --> |No| Error404["404 evidencia no encontrada"]
EntregaOk --> |Sí| Publico{"¿Autorizada públicamente?"}
Publico --> |No| Error403["403 evidencia privada o consentimiento revocado"]
Publico --> |Sí| LeerArchivo["readPrivateFileSafe"]
LeerArchivo --> ArchivoOk{"¿Archivo leído?"}
ArchivoOk --> |No| ErrorArchivo["404 o 500"]
ArchivoOk --> |Sí| Respuesta["200 archivo inline público"]
```

**Fuentes del diagrama**
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

**Fuentes de la sección**
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

## Análisis de dependencias

Las rutas dependen de módulos compartidos con responsabilidades claras:

| Módulo | Responsabilidad | Uso principal |
|---|---|---|
| `downloads-acl.mjs` | Regla simple de matrícula | `canAccessResource({ requiereMatricula, matriculaEstado })` |
| `evidencias-acl.mjs` | Titularidad estudiantil y alcance editorial | `canAccessEvidencia({ entrega, portalSession, operatorSession })` |
| `private-storage.mjs` | Lectura segura, sanitización y detección MIME | `readPrivateFileSafe`, `sanitizeFilename`, `detectMimeType` |

```mermaid
graph LR
RutaActivos["assets/[assetKey]/download.ts"] --> AclDescargas["downloads-acl.mjs"]
RutaDescargas["descargas/[leccionId]/[bloqueIndex].ts"] --> AclDescargas
RutaEvidencias["evidencias/[entregaId]/archivo.ts"] --> AclEvidencias["evidencias-acl.mjs"]
RutaPortafolio["portafolio/evidencias/[entregaId]/archivo.ts"] --> Almacen["private-storage.mjs"]
RutaActivos --> Almacen
RutaDescargas --> Almacen
RutaEvidencias --> Almacen
AclEvidencias --> Almacen
```

**Fuentes del diagrama**
- [src/pages/api/assets/[assetKey]/download.ts:1-134](file://src/pages/api/assets/[assetKey]/download.ts#L1-L134)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

**Fuentes de la sección**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [src/lib/private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

## Consideraciones de rendimiento

Las rutas devuelven buffers completos en memoria antes de construir la respuesta. Esto simplifica la implementación actual, pero implica que archivos grandes consumen memoria proporcional a su tamaño. Para optimizar:

- Prefiere streams binarios cuando el entorno y el cliente lo permitan.
- Evita cargar todo el buffer si solo necesitas verificar metadatos.
- Usa `ETag` con SHA-256 cuando esté disponible para permitir caché condicional del cliente.
- Mantén `Cache-Control: private, no-store` en respuestas privadas.
- Mantén `X-Content-Type-Options: nosniff` para evitar interpretación errónea de tipos MIME.
- Limita el tamaño máximo de subida y descarga en nginx y en el adaptador Node.
- Revisa la latencia de Strapi cuando se consultan activos, versiones, recursos, marcas, programas y concesiones en paralelo.
- Monitorea errores de integridad SHA-256, ya que indican corrupción o cambio inesperado del archivo.

[No se requieren fuentes porque esta sección ofrece orientación general sin analizar líneas específicas]

## Guía de solución de problemas

### assetKey inválido

**Síntoma:** `400 invalid_asset_key`.

**Causa:** `assetKey` está vacío o no cumple el patrón esperado.

**Acción:** Verifica que la clave contenga solo caracteres permitidos y que provenga del registro del activo en Strapi.

### Concesión expirada o revocada

**Síntoma:** `403` con mensaje de concesión revocada o expirada.

**Causa:** La concesión asociada al recurso no tiene estado `activo` o ya expiró.

**Acción:** Revisa `concesiones-acceso`, el campo `estado` y `expira_at`. No confíes únicamente en matrícula legacy cuando exista recurso migrado.

### ACL denegada

**Síntoma:** `403 access_denied`, `operator_without_review_permission` o `operator_out_of_scope`.

**Causa:** Falta de sesión, titularidad incorrecta, operador sin permiso `canReviewEvidencias`, o operador fuera del alcance de `marca` o `programa`.

**Acción:** Verifica la sesión, el rol, las marcas y los programas permitidos.

### Archivo no encontrado

**Síntoma:** `404 asset_not_found`, `private_file_unavailable`, `Archivo no disponible en origen` o `Sin archivo adjunto`.

**Causa:** Activo inexistente, ruta privada inválida, enlace roto a Strapi o bloque sin archivo.

**Acción:** Confirma que `ruta_privada` existe en `strapi/private-files/` y que `archivo.url` apunta a un recurso accesible.

### Fallo de integridad

**Síntoma:** `500 integrity_mismatch`.

**Causa:** El SHA-256 calculado no coincide con el valor almacenado en el activo.

**Acción:** No sirvas el archivo. Revisa la integridad del archivo en disco y el valor registrado en Strapi.

### Errores comunes de almacenamiento privado

| Error | Código | Causa probable |
|---|---|---|
| `Ruta inválida` | `403` | Ruta absoluta, `\0`, `\`, `..`, symlink o salida del directorio base |
| `Archivo privado no encontrado` | `404` | Ruta correcta pero archivo ausente |
| `Error interno preparando la descarga` | `500` | Excepción no manejada en la ruta |

**Fuentes de la sección**
- [src/pages/api/assets/[assetKey]/download.ts:21-133](file://src/pages/api/assets/[assetKey]/download.ts#L21-L133)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

## Conclusiones

Las rutas documentadas forman un perímetro de seguridad alrededor de activos y evidencias privadas. No existen URLs públicas directas a `strapi/private-files/`. Todo acceso debe pasar por los endpoints que aplican:

- Validación estricta de parámetros.
- Autenticación dual: portal y operador.
- Autorización basada en matrícula, concesiones, titularidad y alcance editorial.
- Lectura segura desde `strapi/private-files/`.
- Verificación de integridad cuando está disponible.
- Cabeceras restrictivas para evitar caché público y ejecución accidental.

Para mantener este modelo seguro, evita exponer rutas privadas directamente, no confíes en matrícula legacy cuando existan concesiones migradas, y monitorea errores de integridad y ACL. Cuando el volumen o el tamaño de archivo crezca, migra hacia streams binarios y limita el consumo de memoria en el servidor.

[No se requieren fuentes porque esta sección resume sin analizar archivos específicos]