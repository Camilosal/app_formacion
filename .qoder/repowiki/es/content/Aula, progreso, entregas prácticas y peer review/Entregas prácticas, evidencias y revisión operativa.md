# Entregas prácticas, evidencias y revisión operativa

<cite>
**Archivos referenciados en este documento**
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [archivo.ts (evidencias)](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [archivo.ts (portafolio)](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [revisar.ts](file://src/pages/api/operacion/entregas/revisar.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [schema.json (entrega-practica)](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [entregas-validation.test.mjs](file://tests/entregas-validation.test.mjs)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introduccion)
2. [Estructura del proyecto relacionada con entregas](#estructura-del-proyecto-relacionada-con-entregas)
3. [Modelo entrega-practica](#modelo-entrega-practica)
4. [Flujo de subida de evidencia](#flujo-de-subida-de-evidencia)
5. [Descarga para titular](#descarga-para-titular)
6. [Descarga pública desde portafolio](#descarga-publica-desde-portafolio)
7. [Revisión operativa](#revision-operativa)
8. [Control de acceso por titularidad y rol editorial](#control-de-acceso-por-titularidad-y-rol-editorial)
9. [Almacenamiento privado y ausencia de URLs públicas directas](#almacenamiento-privado-y-ausencia-de-urls-publicas-directas)
10. [Análisis de dependencias](#analisis-de-dependencias)
11. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
12. [Guía de solución de errores](#guia-de-solucion-de-errores)
13. [Conclusión](#conclusion)

## Introducción

Este documento explica cómo el sistema registra, almacena, protege y revisa las entregas prácticas enviadas por estudiantes. El flujo cubre:

- La entidad `entrega-practica` y sus relaciones con matrícula, estudiante, lección, programa, marca, archivo público heredado y archivo privado.
- La subida de evidencia mediante `POST /api/aula/entregas`.
- La descarga segura para el titular mediante `GET /api/evidencias/[entregaId]/archivo`.
- La exposición opcional al portafolio mediante `GET /api/portafolio/evidencias/[entregaId]/archivo`.
- La revisión operativa mediante `POST /api/operacion/entregas/revisar`.
- Las reglas de autenticación, validación, ACL, almacenamiento en `strapi/private-files` y por qué no existen URLs públicas directas a las evidencias.

El sistema se compone de dos entornos separados: un BFF Astro que expone los endpoints descritos y Strapi como capa de datos. Los archivos privados no son activos públicos de Strapi; viven fuera de `strapi/public/uploads` y solo se sirven tras verificar la identidad y los permisos en el BFF.

## Estructura del proyecto relacionada con entregas

Las rutas relevantes están organizadas por área funcional dentro de `src/pages/api`:

| Ruta | Propósito | Autenticación principal | Respuesta clave |
|---|---|---|---|
| `POST /api/aula/entregas` | Subir evidencia textual o adjunto | Sesión de estudiante | `ok`, `entrega.documentId`, `estado_revision`, `archivoUrl` |
| `GET /api/evidencias/[entregaId]/archivo` | Descargar evidencia privada | Titular o operador autorizado | Archivo binario o error 401/403/404 |
| `GET /api/portafolio/evidencias/[entregaId]/archivo` | Servir evidencia pública autorizada | Ninguna, pero requiere consentimiento explícito | Archivo binario o error 403/404 |
| `POST /api/operacion/entregas/revisar` | Calificar y cambiar estado de revisión | Sesión de operador | `ok`, `estadoRevision`, `rubrica`, `revisadoAt` |

```mermaid
graph TB
Estudiante["Estudiante<br/>sesión portal"] --> Aula["POST /api/aula/entregas"]
Titular["Titular<br/>cookie de sesión"] --> DescargaTitular["GET /api/evidencias/[entregaId]/archivo"]
Operador["Operador<br/>cookie de administración"] --> DescargaTitular
Operador --> Revision["POST /api/operacion/entregas/revisar"]
Visitante["Visitante del portafolio"] --> Portafolio["GET /api/portafolio/evidencias/[entregaId]/archivo"]
Aula --> Modelo["Strapi<br/>entrega-practica"]
Modelo --> ArchivosPrivados["strapi/private-files"]
DescargaTitular --> Modelo
DescargaTitular --> ArchivosPrivados
Portafolio --> Modelo
Portafolio --> ArchivosPrivados
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [archivo.ts (evidencias):11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [archivo.ts (portafolio):9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [revisar.ts:9-150](file://src/pages/api/operacion/entregas/revisar.ts#L9-L150)

**Fuentes de sección**
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [archivo.ts (evidencias):1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts (portafolio):1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)

## Modelo entrega-practica

La colección `entrega-practica` representa una evidencia asociada a una matrícula y, habitualmente, a una lección. No usa estados de publicación; su ciclo está controlado por `estado_revision` y por campos pedagógicos.

| Campo | Tipo | Significado operativo |
|---|---|---|
| `matricula` | Relación | Matrícula activa o completada del estudiante titular. |
| `leccion` | Relación | Lección donde se envió la evidencia. |
| `origen` | Enumeración | Origen de la entrega; `aula` es el valor predeterminado. |
| `evidencia_texto` | Texto | Descripción mínima de la evidencia. |
| `archivo` | Media | Archivo público heredado de Strapi. |
| `archivo_privado_ruta` | Cadena | Ruta relativa bajo `strapi/private-files`. |
| `archivo_privado_nombre` | Cadena | Nombre seguro del archivo. |
| `archivo_privado_mime` | Cadena | MIME registrado al escribir el archivo. |
| `archivo_privado_sha256` | Cadena | Hash SHA-256 del contenido. |
| `privacidad` | Enumeración | `privada_titular`, `compartible_anonimizada` o `publicable_autorizada`. |
| `external_practice_ref` | Cadena | Referencia externa válida. |
| `estado_revision` | Enumeración | `pendiente`, `aprobada` o `ajustes_solicitados`. |
| `feedback_instructor` | Texto | Observaciones del revisor. |
| `reflexion_metacognitiva` | Texto | Reflexión requerida según reglas del programa. |
| `error_observado_emt` | Texto | Error reportado durante la práctica. |
| `rubrica_evaluacion_json` | JSON | Resultados de la rúbrica de cuatro niveles. |
| `metadata_json` | JSON | Metadatos adicionales. |
| `revisado_at` | Fecha | Momento de la última revisión. |
| `consentimiento_publicacion_at` | Fecha | Consentimiento explícito para publicación. |
| `consentimiento_revocado_at` | Fecha | Revocación posterior del consentimiento. |
| `autor_alias_publico` | Cadena | Alias visible en portafolio público. |
| `revisiones_pares_json` | JSON | Revisión entre pares vinculada a la entrega. |

```mermaid
erDiagram
MATRICULA ||--o{ ENTREGA_PRACTICA : "contiene"
LECCION ||--o{ ENTREGA_PRACTICA : "recibe"
ESTUDIANTE ||--|| MATRICULA : "pertenece_a"
PROGRAMA ||--|| MATRICULA : "ofrece"
MARCA ||--|| PROGRAMA : "propone"
PROYECTO_USUARIO ||--o{ ENTREGA_PRACTICA : "puede contener"
HITO_PROYECTO ||--o{ ENTREGA_PRACTICA : "puede contener"
ENTREGA_PRACTICA {
string documentId PK
string origen
text evidencia_texto
string archivo_privado_ruta
string archivo_privado_nombre
string archivo_privado_mime
string archivo_privado_sha256
enum privacidad
string external_practice_ref
enum estado_revision
text feedback_instructor
text reflexion_metacognitiva
text error_observado_emt
json rubrica_evaluacion_json
datetime revisado_at
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string autor_alias_publico
}
```

**Fuentes del diagrama**
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

**Fuentes de sección**
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

## Flujo de subida de evidencia

`POST /api/aula/entregas` acepta dos formas de cuerpo:

1. `multipart/form-data` con campos form.
2. `application/json` con propiedades equivalentes.

### Parámetros aceptados

| Campo | Obligatorio | Validación |
|---|---|---|
| `matriculaDocumentId` | Sí | Debe existir y pertenecer al estudiante autenticado. |
| `leccionDocumentId` | Sí | Identificador de la lección destino. |
| `evidenciaTexto` | Condicional | Mínimo 10 caracteres si no hay referencia ni archivo. |
| `externalPracticeRef` | Opcional | Solo URLs `http`/`https` o rutas internas `/...`. |
| `reflexionMetacognitiva` | Condicional | Según `requiereReflexionMetacognitiva` del programa. |
| `errorObservadoEmt` | Opcional | Campo pedagógico libre. |
| `archivo` | Opcional | Máximo 10 MB y formato permitido. |

### Proceso paso a paso

```mermaid
flowchart TD
Inicio["Recibir POST /api/aula/entregas"] --> Sesion["Validar sesión de estudiante"]
Sesion --> SesionOk{"¿Sesión válida?"}
SesionOk --> |No| Error401["Responder 401 sin sesión"]
SesionOk --> |Si| Parsear["Parsear multipart o JSON"]
Parsear --> Campos["Extraer campos obligatorios"]
Campos --> CamposOk{"¿matriculaDocumentId y leccionDocumentId presentes?"}
CamposOk --> |No| Error400Campos["Responder 400 por campos faltantes"]
CamposOk --> Payload["Validar payload con entregascore"]
Payload --> PayloadOk{"¿Payload válido?"}
PayloadOk --> |No| Error400Payload["Responder 400 con motivo de validación"]
PayloadOk --> Matricula["Consultar matrícula en Strapi"]
Matricula --> MatriculaOk{"¿Matrícula pertenece al estudiante y está activa o completada?"}
MatriculaOk --> |No| Error403Matricula["Responder 403"]
MatriculaOk --> Pedagogico["Validar reflexión y error EMT según programa"]
Pedagogico --> PedagogicoOk{"¿Campos pedagógicos válidos?"}
PedagogicoOk --> |No| Error400Pedagogico["Responder 400 pedagógico"]
PedagogicoOk --> Existente["Buscar entrega previa aprobada"]
Existente --> Aprobada{"¿Ya aprobada?"}
Aprobada --> |Sí| Error409Aprobada["Responder 409 por entrega ya aprobada"]
Aprobada --> |No| Guardar["Crear o actualizar entrega-practica"]
Guardar --> Archivo{"¿Hay archivo adjunto?"}
Archivo --> |Sí| Escribir["Escribir archivo en strapi/private-files"]
Escribir --> Actualizar["Actualizar ruta, nombre, MIME y SHA-256"]
Archivo --> |No| Notificar["Notificar evento de entrega enviada"]
Actualizar --> Notificar
Notificar --> Evento["Registrar evento de aprendizaje"]
Evento --> Respuesta["Responder entrega creada o actualizada"]
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

### Tipos MIME permitidos

Los tipos MIME aceptados son:

- Imágenes: `image/jpeg`, `image/png`, `image/webp`.
- Documentos: `application/pdf`, `application/vnd.openxmlformats-officedocument.wordprocessingml.document`, `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`.
- Texto: `text/plain`, `text/csv`.
- Archivadores: `application/zip`, `application/x-zip-compressed`.

Si el navegador reporta `application/octet-stream`, el sistema hace un respaldo basado en la extensión del archivo.

### Tamaño máximo

El límite es 10 MB. Un archivo mayor produce un error 400 antes de escribir en disco.

### Ejemplo conceptual de subida multipart

Un cliente debe enviar:

- `Content-Type: multipart/form-data`.
- `matriculaDocumentId`.
- `leccionDocumentId`.
- `evidenciaTexto` u otro campo alternativo.
- `archivo` como campo de archivo.

El servidor responde con `ok: true`, el `documentId` de la entrega, `estado_revision: pendiente`, `privacidad: privada_titular` y, cuando existe archivo, una URL relativa hacia `/api/evidencias/[entregaId]/archivo`.

### Reintentos fallidos

Si la llamada falla después de guardar la entrega pero antes de escribir el archivo, la entrega puede quedar sin archivo adjunto. En ese caso:

1. Verifica que la entrega exista en Strapi.
2. Comprueba si `archivo_privado_ruta` está vacío.
3. Vuelve a subir el archivo usando el mismo `entregaId`.
4. Si el endpoint actualiza la misma entrega, reemplaza el archivo anterior.
5. Si el entorno rechaza duplicados, elimina primero la entrega incompleta o usa un `entregaId` nuevo.

**Fuentes de sección**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [entregas-validation.test.mjs:5-51](file://tests/entregas-validation.test.mjs#L5-L51)

## Descarga para titular

`GET /api/evidencias/[entregaId]/archivo` sirve el archivo original de la evidencia. Requiere autenticación y autorización.

### Autenticación

Se aceptan dos sesiones:

- Sesión de estudiante vía cookie portal.
- Sesión de administrador u operador vía cookie de administración.

Si ninguna está presente, la respuesta es `401`.

### Autorización

La función `canAccessEvidencia` permite acceso cuando:

- El estudiante titular coincide por `documentId` o por `subject_key`.
- El operador tiene `canReviewEvidencias === true`.
- El operador es `superadmin`.
- El operador está autorizado por marca o programa de la matrícula.

### Cabeceras de respuesta

| Cabecera | Valor |
|---|---|
| `Content-Type` | MIME del archivo o detección por extensión. |
| `Content-Disposition` | `attachment; filename="nombre"` |
| `Cache-Control` | `private, no-store` |
| `X-Content-Type-Options` | `nosniff` |

### Código de estado

| Condición | Estado |
|---|---|
| Falta `entregaId` | `400` |
| Sin sesión | `401` |
| Sin permiso | `403` |
| Entrega no encontrada | `404` |
| Archivo privado inexistente | `404` |
| Archivo público no disponible | `404` |
| Error interno | `500` |

### Flujo de descarga

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant Disco as "strapi/private-files"
Cliente->>BFF : GET /api/evidencias/[entregaId]/archivo
BFF->>BFF : Extraer cookie y validar entregaId
BFF->>BFF : Obtener sesión portal y sesión operador
BFF->>Strapi : Consultar entrega-practica con matricula y archivo
Strapi-->>BFF : Entrega o null
BFF->>BFF : Aplicar canAccessEvidencia
alt Acceso permitido
BFF->>Disco : Leer archivo privado si existe ruta
Disco-->>BFF : Buffer, nombre y MIME
BFF-->>Cliente : Archivo con cabeceras privadas
else Acceso denegado
BFF-->>Cliente : 401 o 403
end
```

**Fuentes del diagrama**
- [archivo.ts (evidencias):11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

**Fuentes de sección**
- [archivo.ts (evidencias):1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

## Descarga pública desde portafolio

`GET /api/portafolio/evidencias/[entregaId]/archivo` expone el archivo solo cuando la evidencia cumple condiciones estrictas de publicación.

### Condiciones de autorización

La evidencia debe:

1. Tener `estado_revision === 'aprobada'`.
2. Tener `privacidad` igual a `compartible_anonimizada` o `publicable_autorizada`.
3. Tener consentimiento de publicación vigente.
4. No tener revocación posterior al consentimiento.
5. Para servir el archivo, además debe ser `publicable_autorizada`.

### Diferencias con la descarga de titular

| Aspecto | Titular | Portafolio |
|---|---|---|
| Autenticación | Requerida | No requerida |
| Permiso | Titular o operador autorizado | Publicación explícita |
| `Content-Disposition` | `attachment` | `inline` |
| `Cache-Control` | `private, no-store` | `no-store` |
| Estado mínimo | Ninguno | `aprobada` |
| Privacidad mínima | Ninguna | `publicable_autorizada` para archivo |

### Respuestas

| Condición | Estado |
|---|---|
| Falta `entregaId` | `400` |
| Entrega no encontrada | `404` |
| Privacidad insuficiente | `403` |
| Archivo privado inexistente | `404` |
| Archivo público no disponible | `404` |
| Error interno | `500` |

```mermaid
flowchart TD
Entrada["GET /api/portafolio/evidencias/[entregaId]/archivo"] --> Cargar["Cargar entrega-practica"]
Cargar --> Encontrada{"¿Existe?"}
Encontrada --> |No| NotFound["404 evidencia no encontrada"]
Encontrada --> |Si| Publica{"¿Cumple publicación pública?"}
Publica --> |No| Denegado["403 evidencia privada o consentimiento revocado"]
Publica --> |Si| ArchivoPrivado{"¿Ruta privada presente?"}
ArchivoPrivado --> |Sí| Leer["Leer archivo privado"]
Leer --> Ok{"¿Lectura exitosa?"}
Ok --> |No| ErrorDisco["404 o 403 por ruta inválida"]
Ok --> |Si| ServirInline["Servir inline con MIME y nombre sanitizado"]
ArchivoPrivado --> |No| ArchivoPublico{"¿URL pública heredada?"}
ArchivoPublico --> |Sí| Proxy["Proxy desde Strapi"]
ArchivoPublico --> |No| SinArchivo["404 sin archivo adjunto"]
```

**Fuentes del diagrama**
- [archivo.ts (portafolio):9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

**Fuentes de sección**
- [archivo.ts (portafolio):1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)

## Revisión operativa

`POST /api/operacion/entregas/revisar` permite a operadores calificar entregas.

### Autenticación

Solo acepta sesión de administrador. Si falta, devuelve `401 Unauthorized`.

### Cuerpo esperado

| Campo | Tipo | Uso |
|---|---|---|
| `entregaDocumentId` | Cadena | Identificador obligatorio de la entrega. |
| `estadoRevision` | Cadena | `aprobada` o `ajustes_solicitados`. |
| `feedbackInstructor` | Cadena | Observaciones opcionales. |
| `rubricaScores` | Objeto | Evaluación opcional de cuatro niveles. |

### Reglas de rúbrica

Si el programa exige rúbrica de cuatro niveles:

- Se valida con `evaluateFourLevelRubric`.
- Si se solicita `aprobada` y no se cumple el umbral, la respuesta es `422` con código `rubric_threshold_not_met`.
- Si se solicita `aprobada` sin enviar rúbrica, la respuesta es `422` con código `rubric_required`.
- Si la rúbrica indica no aprobada, el estado final se fuerza a `ajustes_solicitados`.

### Respuesta de éxito

```json
{
  "ok": true,
  "entregaDocumentId": "string",
  "estadoRevision": "aprobada o ajustes_solicitados",
  "rubrica": objeto_o_nulo,
  "revisadoAt": "ISO timestamp"
}
```

### Respuestas de error

| Condición | Estado | Mensaje o código |
|---|---|---|
| Sin sesión | `401` | `Unauthorized` |
| JSON inválido | `400` | `JSON inválido` |
| Campos faltantes | `400` | `entregaDocumentId y estadoRevision válidos son requeridos.` |
| Entrega no encontrada | `404` | `Entrega práctica no encontrada.` |
| Sin permiso | `403` | `No tienes permisos para revisar entregas fuera de tu alcance.` |
| Rúbrica insuficiente | `422` | `rubric_threshold_not_met` |
| Rúbrica obligatoria | `422` | `rubric_required` |
| Error interno | `500` | `Error revisando entrega práctica.` |

### Flujo de revisión

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant Rubrica as "Rúbrica"
participant Eventos as "Eventos y notificaciones"
Operador->>BFF : POST /api/operacion/entregas/revisar
BFF->>BFF : Validar sesión de administrador
BFF->>BFF : Parsear JSON y extraer campos
BFF->>Strapi : Consultar entrega con matrícula, programa y lección
Strapi-->>BFF : Entrega
BFF->>BFF : Aplicar canAccessEvidencia
alt Permiso concedido
BFF->>Rubrica : Evaluar rúbrica si existe
Rubrica-->>BFF : Resultado o error
BFF->>Strapi : Actualizar estado, feedback y fecha
BFF->>Eventos : Notificar entrega.revisada
BFF->>Eventos : Emitir evento completed o diagnosed
BFF-->>Operador : ok, estadoRevision, rubrica, revisadoAt
else Permiso denegado
BFF-->>Operador : 403
end
```

**Fuentes del diagrama**
- [revisar.ts:9-150](file://src/pages/api/operacion/entregas/revisar.ts#L9-L150)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

**Fuentes de sección**
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)

## Control de acceso por titularidad y rol editorial

El control de acceso combina dos ejes:

1. **Titularidad**: el estudiante titular accede por coincidencia de `documentId` o `subject_key`.
2. **Rol editorial**: el operador necesita `canReviewEvidencias === true` y autorización por marca o programa.

### Resolución de sujeto

`resolveSubjectKey` prioriza:

1. `subject_key` explícito.
2. `documentId` del estudiante.
3. `id` numérico.
4. Valor anónimo `est_anon`.

Nunca usa el correo electrónico como identificador de sujeto.

### Reglas de `canAccessEvidencia`

| Escenario | Resultado |
|---|---|
| Sin sesión | `401` |
| Titular coincide por documento o sujeto | `200` como `owner` |
| Otro estudiante | `403` |
| Operador sin `canReviewEvidencias` | `403` |
| Operador `superadmin` | `200` como `superadmin_reviewer` |
| Operador autorizado por marca | `200` como `scoped_reviewer` |
| Operador autorizado por programa | `200` como `scoped_reviewer` |
| Operador fuera de alcance | `403` |

```mermaid
flowchart TD
InicioACL["Entrar con entrega y sesión"] --> SinSesion{"¿PortalSession u operatorSession?"}
SinSesion --> |No| NoAutenticado["401 unauthenticated"]
SinSesion --> |Si| Titular{"¿PortalSession y titular coincide?"}
Titular --> |Sí| Owner["200 owner"]
Titular --> |No| Operador{"¿operatorSession?"}
Operador --> |No| NoTitular["403 not_owner"]
Operador --> |Si| Permiso{"¿canReviewEvidencias?"}
Permiso --> |No| SinPermiso["403 operator_without_review_permission"]
Permiso --> |Si| SuperAdmin{"¿role superadmin?"}
SuperAdmin --> |Sí| Admin["200 superadmin_reviewer"]
SuperAdmin --> |No| MarcaPrograma{"¿marca o programa coincide?"}
MarcaPrograma --> |Sí| Scoped["200 scoped_reviewer"]
MarcaPrograma --> |No| FueraAlcance["403 operator_out_of_scope"]
```

**Fuentes del diagrama**
- [evidencias-acl.mjs:3-76](file://src/lib/evidencias-acl.mjs#L3-L76)

**Fuentes de sección**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

## Almacenamiento privado y ausencia de URLs públicas directas

Los archivos privados se escriben bajo `DEFAULT_PRIVATE_DIR`, cuyo valor predeterminado es `/app/private-files`. Esta ruta corresponde a `strapi/private-files` en el despliegue de Strapi, pero no se expone como directorio público.

### Seguridad del archivo

`writePrivateEvidenciaFile` crea:

- Un nombre seguro derivado del nombre original.
- Un nombre único con UUID.
- Una ruta relativa bajo `evidencias/[subjectKey]/[entregaId]`.
- Un hash SHA-256 del buffer.
- Un MIME detectado por extensión.

### Seguridad de lectura

`readPrivateFileSafe` aplica varias protecciones:

- Rechaza rutas absolutas, nulos internos, barras invertidas y segmentos vacíos.
- Rechaza `.` y `..`.
- Verifica que el objetivo esté dentro del directorio base.
- Rechaza enlaces simbólicos.
- Verifica que el archivo real siga dentro del directorio base.
- Devuelve `404` si el archivo no existe.
- Devuelve `403` si la ruta es inválida.

### Por qué no existen URLs públicas directas

El diseño evita exponer directamente `strapi/private-files` porque:

1. El archivo puede contener datos personales del estudiante.
2. El acceso depende de la identidad del titular o de un operador autorizado.
3. El portafolio público requiere consentimiento explícito y estado aprobado.
4. El BFF centraliza la verificación de sesión, ACL, MIME, nombre sanitizado y cabeceras de seguridad.
5. El enlace devuelto al cliente siempre es relativo a `/api/evidencias/[entregaId]/archivo` o `/api/portafolio/evidencias/[entregaId]/archivo`.

```mermaid
graph LR
Subida["POST /api/aula/entregas"] --> Escritura["writePrivateEvidenciaFile"]
Escritura --> Carpeta["strapi/private-files/evidencias/[subjectKey]/[entregaId]"]
Carpeta --> Registro["Registro en entrega-practica"]
Registro --> DescargaTitular["GET /api/evidencias/[entregaId]/archivo"]
Registro --> Portafolio["GET /api/portafolio/evidencias/[entregaId]/archivo"]
DescargaTitular --> LecturaSegura["readPrivateFileSafe"]
Portafolio --> LecturaSegura
```

**Fuentes del diagrama**
- [private-storage.mjs:5-169](file://src/lib/private-storage.mjs#L5-L169)
- [entregas.ts:140-165](file://src/pages/api/aula/entregas.ts#L140-L165)
- [archivo.ts (evidencias):62-81](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L62-L81)
- [archivo.ts (portafolio):37-56](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L37-L56)

**Fuentes de sección**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [entregas.ts:140-165](file://src/pages/api/aula/entregas.ts#L140-L165)

## Análisis de dependencias

Las rutas dependen de capas bien definidas:

| Módulo | Responsabilidad |
|---|---|
| `entregas.ts` | Endpoint de subida, validación inicial, escritura privada y eventos. |
| `archivo.ts (evidencias)` | Descarga protegida del titular u operador. |
| `archivo.ts (portafolio)` | Exposición pública condicionada. |
| `revisar.ts` | Revisión operativa, rúbrica y actualización de estado. |
| `evidencias-acl.mjs` | Titularidad y alcance editorial. |
| `private-storage.mjs` | Sanitización, escritura y lectura segura. |
| `entregas-core.mjs` | Límites, MIME, extensión y regla mínima de evidencia. |
| `kh-portfolio-core.mjs` | Consentimiento, nivel de privacidad y autorización pública. |
| `downloads-acl.mjs` | Utilidad genérica para descargas basada en matrícula. |

```mermaid
graph TB
EntregasAPI["POST /api/aula/entregas"] --> Core["entregas-core.mjs"]
EntregasAPI --> ACL["evidencias-acl.mjs"]
EntregasAPI --> Storage["private-storage.mjs"]
EntregasAPI --> Portfolio["kh-portfolio-core.mjs"]
DescargaTitular["GET evidencias/archivo"] --> ACL
DescargaTitular --> Storage
Portafolio["GET portafolio/evidencias/archivo"] --> Portfolio
Portafolio --> Storage
Revision["POST operacion/entregas/revisar"] --> ACL
Revision --> Portfolio
DownloadsACL["downloads-acl.mjs"] --> |utilidad general| Sistema["Sistema de descargas"]
```

**Fuentes del diagrama**
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [archivo.ts (evidencias):1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)
- [archivo.ts (portafolio):1-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L1-L94)
- [revisar.ts:1-151](file://src/pages/api/operacion/entregas/revisar.ts#L1-L151)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

**Fuentes de sección**
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

## Consideraciones de rendimiento

- La subida lee el archivo completo en memoria antes de escribirlo. Esto simplifica el cálculo de SHA-256 y la escritura atómica, pero limita el tamaño práctico más allá del límite de 10 MB.
- La descarga de titular lee todo el archivo en un buffer antes de responder. Para archivos pequeños y medianos esto es adecuado; para archivos grandes, conviene mantener el límite estricto y evitar subidas cercanas al tope.
- La consulta de descarga carga la relación completa de matrícula, estudiante, programa y archivo. Esto reduce llamadas adicionales, pero aumenta el tamaño de la respuesta de Strapi.
- La validación de MIME y extensión ocurre antes de cualquier operación costosa.
- Los eventos de aprendizaje y notificaciones se envían de forma asíncrona con `.catch(() => {})`, por lo que un fallo no bloquea la respuesta principal.

## Guía de solución de errores

### Error 401: Inicia sesión para enviar tu entrega práctica

**Causa:** Falta cookie de sesión de estudiante.
**Solución:**
1. Inicia sesión en el portal.
2. Envía la cookie correspondiente.
3. Repite la petición.

### Error 400: Formato de solicitud inválido

**Causa:** El cuerpo no pudo parsearse como multipart o JSON.
**Solución:**
1. Usa `multipart/form-data` para archivos.
2. Usa `application/json` para cuerpos JSON.
3. Incluye `matriculaDocumentId` y `leccionDocumentId`.

### Error 400: El archivo adjunto supera el límite de 10 MB

**Causa:** El archivo excede `MAX_ENTREGA_BYTES`.
**Solución:**
1. Reduce el tamaño del archivo.
2. Comprime imágenes o documentos pesados.
3. Evita ZIPs inflados.

### Error 400: Formato de archivo no permitido

**Causa:** El MIME o la extensión no están en la lista permitida.
**Solución:**
1. Usa PDF, JPG, PNG, WEBP, DOCX, XLSX, TXT, CSV o ZIP.
2. No subas ejecutables ni formatos desconocidos.

### Error 400: Describe tu evidencia

**Causa:** El texto es menor a 10 caracteres y no hay referencia ni archivo.
**Solución:**
1. Agrega al menos 10 caracteres en `evidenciaTexto`.
2. O incluye un archivo.
3. O agrega una referencia externa válida.

### Error 403: La matrícula no pertenece al estudiante autenticado

**Causa:** La matrícula consultada no corresponde al estudiante de la sesión.
**Solución:**
1. Usa la matrícula real del estudiante logueado.
2. Verifica que la matrícula esté activa o completada.

### Error 403: La matrícula no está activa

**Causa:** El estado de matrícula no es `activa` ni `completada`.
**Solución:**
1. Activa la matrícula.
2. Completa el proceso de inscripción.
3. Reenvía la entrega.

### Error 409: Tu entrega práctica en esta lección ya fue aprobada

**Causa:** Ya existe una entrega aprobada para esa matrícula y lección.
**Solución:**
1. Solicita al operador que cambie el estado a `ajustes_solicitados`.
2. O envía una nueva entrega si el sistema permite reemplazar la existente.

### Error 401: Autenticación requerida para acceder a la evidencia

**Causa:** No hay sesión de estudiante ni de operador.
**Solución:**
1. Envía la cookie de sesión portal.
2. O inicia sesión como operador.

### Error 403: No tienes permisos para acceder a esta evidencia

**Causa:** No eres el titular y no tienes rol editorial autorizado.
**Solución:**
1. Verifica que seas el estudiante titular.
2. Si eres operador, confirma `canReviewEvidencias`, marca o programa.

### Error 404: Entrega práctica no encontrada

**Causa:** El `entregaId` no existe en Strapi.
**Solución:**
1. Verifica el ID devuelto por `POST /api/aula/entregas`.
2. Confirma que la entrega no fue eliminada.

### Error 404: Archivo no disponible en origen

**Causa:** La URL pública heredada no respondió correctamente.
**Solución:**
1. Verifica `STRAPI_URL` y `STRAPI_TOKEN`.
2. Confirma que el archivo público aún exista en Strapi.
3. Preferiblemente, vuelve a subir la evidencia para generar la ruta privada.

### Error 404: Sin archivo adjunto

**Causa:** La entrega no tiene `archivo_privado_ruta` ni `archivo.url`.
**Solución:**
1. Sube un archivo adjunto.
2. O verifica que la entrega tenga al menos texto o referencia.

### Error 422: rubric_threshold_not_met

**Causa:** La rúbrica no cumple el umbral aprobatorio.
**Solución:**
1. Mejora los puntajes de ejecución y dimensiones.
2. Revisa `minRubricaEjecucion` y `minRubricaDimensiones` del programa.

### Error 422: rubric_required

**Causa:** El programa exige rúbrica de cuatro niveles para aprobar.
**Solución:**
1. Envía `rubricaScores`.
2. Cumple los umbrales mínimos.

### Error 403: Ruta inválida o archivo privado no encontrado

**Causa:** Protección contra rutas inseguras o archivo borrado.
**Sololución:**
1. No manipules manualmente `archivo_privado_ruta`.
2. Si el archivo fue eliminado, vuelve a subir la evidencia.
3. Verifica permisos del directorio `strapi/private-files`.

**Fuentes de sección**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [archivo.ts (evidencias):11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [archivo.ts (portafolio):9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [revisar.ts:9-150](file://src/pages/api/operacion/entregas/revisar.ts#L9-L150)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

## Conclusión

El flujo de entregas prácticas separa claramente tres responsabilidades:

- **Subida:** el estudiante envía evidencia mediante `POST /api/aula/entregas`, con validación estricta de tamaño, formato y contexto de matrícula.
- **Protección:** los archivos viven en `strapi/private-files` y solo se sirven tras autenticación y autorización en el BFF. No existen URLs públicas directas.
- **Revisión:** el operador califica mediante `POST /api/operacion/entregas/revisar`, aplicando rúbrica, observaciones y estados controlados.

La seguridad se apoya en titularidad por `documentId` o `subject_key`, alcance editorial por marca o programa, sanitización de nombres y rutas, detección de MIME, hashes SHA-256 y cabeceras de caché y tipo de contenido. El portafolio público añade una capa adicional de consentimiento explícito y estado aprobado, garantizando que solo las evidencias autorizadas sean visibles sin autenticación.