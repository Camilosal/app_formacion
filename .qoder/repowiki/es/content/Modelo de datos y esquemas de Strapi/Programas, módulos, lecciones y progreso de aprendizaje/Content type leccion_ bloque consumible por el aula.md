# Content type leccion: bloque consumible por el aula

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [leccion.ts](file://strapi/src/api/leccion/controllers/leccion.ts)
- [leccion.ts](file://strapi/src/api/leccion/routes/leccion.ts)
- [leccion.ts](file://strapi/src/api/leccion/services/leccion.ts)
- [lifecycles.ts](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts)
- [bloques.ts](file://src/pages/api/operacion/cursos/lecciones/bloques.ts)
- [subir-recurso.ts](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts)
- [subir-imagen.ts](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts)
- [bloque-descarga.ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [importador-markdown.ts](file://src/lib/curso-markdown-importer.mjs)
- [validador-bloques.ts](file://src/lib/bloques-builder-core.mjs)
- [texto-enriquecido.json](file://strapi/src/components/leccion/texto-enriquecido.json)
- [video-externo.json](file://strapi/src/components/leccion/video-externo.json)
- [recurso-descargable.json](file://strapi/src/components/leccion/recurso-descargable.json)
- [checklist.json](file://strapi/src/components/leccion/checklist.json)
- [quiz.json](file://strapi/src/components/leccion/quiz.json)
- [campo-10-pasos.json](file://strapi/src/components/leccion/campo-10-pasos.json)
- [referencia-externa.json](file://strapi/src/components/leccion/referencia-externa.json)
- [progreso-leccion-schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [activo-conocimiento-schema.json](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado de componentes](#análisis-detallado-de-componentes)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

El content-type `leccion` representa una unidad de aprendizaje consumible por el aula. Cada lección pertenece a un `modulo`, que a su vez pertenece a un `programa`. La lección expone un `slug`, un `titulo`, un `orden`, metadatos como duración y nivel de acceso, y una zona dinámica llamada `bloques` donde se apilan bloques renderizables. Los bloques admitidos son texto enriquecido, video externo, recurso descargable, checklist, quiz, ficha pedagógica de diez pasos y referencia externa.

La lección no es solo contenido estático: también participa en el flujo de progreso del estudiante mediante `progreso-leccion`, puede vincularse a activos protegidos mediante `activo-conocimiento`, y expone recursos descargables a través del endpoint `descargas/[leccionId]/[bloqueIndex]`. El editor de operaciones actualiza los bloques mediante `bloques.ts`, sube archivos privados con `subir-recurso.ts` e imágenes con `subir-imagen.ts`, y el importador Markdown convierte títulos, videos, referencias, checklists y quizzes en bloques normalizados.

Este documento explica el modelo, los endpoints, las reglas de validación de bloques, las relaciones con módulo y programa, los errores comunes al reordenar o actualizar bloques, y cómo leer una lección completa desde Strapi hasta la descarga segura de un recurso.

## Estructura del proyecto

El sistema tiene dos planos separados:

- **BFF Astro 7**: sirve el portal, expone rutas de operación bajo `src/pages/api/operacion` y rutas públicas o de aula bajo `src/pages/api` y `src/pages/aula`.
- **Strapi 5 sobre PostgreSQL**: define content-types, componentes, controladores, servicios y rutas base para `leccion`, `modulo`, `programa`, `progreso-leccion` y `activo-conocimiento`.

```mermaid
graph TB
Operador["Operador<br/>Portal de operación"] --> BloquesAPI["Endpoint bloques.ts"]
Operador --> SubirRecurso["Endpoint subir-recurso.ts"]
Operador --> SubirImagen["Endpoint subir-imagen.ts"]
BloquesAPI --> ValidadorBloques["Validador bloques-builder-core.mjs"]
BloquesAPI --> StrapiUpdate["Actualización de lección en Strapi"]
SubirRecurso --> AlmacenPrivado["Almacenamiento privado"]
SubirImagen --> StrapiUpload["Carga de imagen en Strapi"]
Estudiante["Estudiante<br/>Portal de aula"] --> Descarga["Descarga bloque descargable"]
Descarga --> ACL["Control de acceso y matrícula"]
Descarga --> StrapiFetch["Lectura de lección publicada"]
StrapiFetch --> Leccion["Content-type leccion"]
Leccion --> Modulo["Relación modulo"]
Modulo --> Programa["Relación programa"]
```

**Fuentes del diagrama**
- [bloques.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)
- [subir-recurso.ts:35-93](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L93)
- [subir-imagen.ts:28-62](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L28-L62)
- [bloque-descarga.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [schema.json:13-69](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L69)

**Fuentes de sección**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [leccion.ts:1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts:1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts:1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)

## Componentes principales

### Content-type lección

El content-type `leccion` es una colección con borrador y publicación. Sus atributos más relevantes son:

| Campo | Tipo | Regla principal |
|---|---|---|
| `titulo` | string | Obligatorio. |
| `slug` | uid | Obligatorio; se deriva de `titulo`. |
| `orden` | integer | Valor mínimo 1; valor por defecto 1. |
| `duracion_minutos` | integer | Mínimo 1 cuando se indica. |
| `nivel_acceso` | enumeración | Valores L0 a L5; por defecto `L2_intro_gratis`. |
| `es_preview_gratis` | boolean | Por defecto falso. |
| `external_lesson_key` | string | Clave opcional para integración externa. |
| `modulo` | relación manyToOne | Apunta a `api::modulo.modulo`; inverso `lecciones`. |
| `bloques` | dynamiczone | Acepta siete componentes definidos en `strapi/src/components/leccion`. |

La relación `modulo` implica que una lección debe estar asociada a un módulo. El módulo, a su vez, pertenece a un programa, por lo que la dependencia funcional de lectura es `leccion → modulo → programa`.

**Fuentes de sección**
- [schema.json:13-69](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L69)

### Componentes de bloques

Los bloques son componentes reutilizables dentro de la zona `bloques`:

| Componente | Campos clave | Reglas importantes |
|---|---|---|
| `leccion.texto-enriquecido` | `titulo`, `contenido` | `contenido` es richtext obligatorio. |
| `leccion.video-externo` | `titulo`, `proveedor`, `video_id`, `duracion_seg`, `transcripcion` | Proveedor válido y `video_id` requerido. |
| `leccion.recurso-descargable` | `titulo`, `descripcion`, `archivo`, `ruta_privada`, `activo_key`, `tipo_archivo`, `requiere_matricula` | Título obligatorio; ruta privada validada; archivo opcional. |
| `leccion.checklist` | `titulo`, `items_json` | Título y al menos un ítem. |
| `leccion.quiz` | `titulo`, `puntaje_minimo`, `preguntas_json` | Título, puntaje entre 0 y 100 y preguntas válidas. |
| `leccion.campo-10-pasos` | `lesson_key`, campos pedagógicos 1 a 10, familias y categorías | Campos pedagógicos obligatorios y valores permitidos. |
| `leccion.referencia-externa` | `titulo`, `fuente`, `url`, `resumen` | Fuente válida y URL absoluta o relativa. |

**Fuentes de sección**
- [texto-enriquecido.json:1-18](file://strapi/src/components/leccion/texto-enriquecido.json#L1-L18)
- [video-externo.json:1-30](file://strapi/src/components/leccion/video-externo.json#L1-L30)
- [recurso-descargable.json:1-39](file://strapi/src/components/leccion/recurso-descargable.json#L1-L39)
- [checklist.json:1-19](file://strapi/src/components/leccion/checklist.json#L1-L19)
- [quiz.json:1-25](file://strapi/src/components/leccion/quiz.json#L1-L25)
- [campo-10-pasos.json:1-99](file://strapi/src/components/leccion/campo-10-pasos.json#L1-L99)
- [referencia-externa.json:1-33](file://strapi/src/components/leccion/referencia-externa.json#L1-L33)

### Ciclo de vida y caché

Las operaciones `afterCreate`, `afterUpdate` y `afterDelete` notifican invalidación de caché para `leccion`. Esto significa que cualquier cambio en una lección debe propagarse a capas de caché externas antes de servir respuestas.

**Fuentes de sección**
- [lifecycles.ts:1-8](file://strapi/src/api/leccion/content-types/leccion/lifecycles.ts#L1-L8)

## Vista general de la arquitectura

La lectura de una lección sigue un flujo claro: el cliente solicita la lección, el BFF consulta Strapi con populate de `modulo.programa` y `bloques`, valida el bloque solicitado, aplica autenticación y autorización, y finalmente devuelve el contenido o deniega el acceso según la matrícula o el activo de conocimiento.

```mermaid
sequenceDiagram
participant Cliente as "Cliente"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant Privado as "Almacenamiento privado"
participant Grants as "Concesiones y matrícula"
Cliente->>BFF : GET descargas/[leccionId]/[bloqueIndex]
BFF->>Strapi : Obtener lección publicada con modulo y bloques
Strapi-->>BFF : Lección o draft si operador
BFF->>BFF : Validar bloque recurso-descargable
BFF->>Grants : Evaluar acceso por concesión o matrícula
Grants-->>BFF : Acceso permitido o denegado
alt Activo versionado
BFF->>Strapi : Consultar activo-conocimiento
Strapi-->>BFF : Activo y versión
BFF->>Privado : Leer archivo privado
Privado-->>BFF : Buffer y metadatos
BFF-->>Cliente : Archivo con cabeceras seguras
else Ruta privada o archivo Strapi
BFF->>Privado : Leer ruta_privada
BFF-->>Cliente : Archivo o error 404
end
```

**Fuentes del diagrama**
- [bloque-descarga.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)
- [activo-conocimiento-schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)

## Análisis detallado de componentes

### Endpoint de actualización de bloques

El endpoint `POST /api/operacion/cursos/lecciones/bloques` requiere sesión de administrador, parsea JSON, valida `leccionDocumentId`, normaliza `bloques` con el validador central y actualiza la lección en Strapi con estado publicado y bloques poblados.

```mermaid
flowchart TD
Inicio["Solicitud POST bloques"] --> Autenticar["Validar sesión de administrador"]
Autenticar --> Parsear["Parsear cuerpo JSON"]
Parsear --> Documento{"leccionDocumentId presente?"}
Documento --> |No| ErrorDocumento["Responder error 400"]
Documento --> |Sí| ValidarBloques["validateAndNormalizeBloques"]
ValidarBloques --> BloquesOk{"Validación exitosa?"}
BloquesOk --> |No| ErrorBloques["Responder error con detalle"]
BloquesOk --> |Sí| Actualizar["strapiUpdate lecciones"]
Actualizar --> Respuesta["Responder ok con bloques guardados"]
```

**Fuentes del diagrama**
- [bloques.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)
- [validador-bloques.ts:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)

#### Payload de creación o actualización de bloques

Un payload típico incluye `leccionDocumentId` y `bloques`. Cada bloque debe tener `__component` y los campos exigidos por su tipo.

Ejemplo conceptual de estructura:

```json
{
  "leccionDocumentId": "string",
  "bloques": [
    {
      "__component": "leccion.texto-enriquecido",
      "titulo": "Introducción",
      "contenido": "Contenido HTML o markdown limpio."
    },
    {
      "__component": "leccion.recurso-descargable",
      "titulo": "Guía PDF",
      "tipo_archivo": "pdf",
      "requiere_matricula": true,
      "ruta_privada": "cursos/mi-recurso/guia.pdf"
    }
  ]
}
```

**Fuentes de sección**
- [bloques.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)
- [validador-bloques.ts:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)

### Subida de recurso privado

`POST /api/operacion/cursos/lecciones/subir-recurso` acepta `multipart/form-data`, valida extensión, tamaño máximo de 15 MB, escribe el archivo en almacenamiento privado y devuelve metadatos incluyendo `ruta_privada`, `sha256`, `mimeType` y `sizeBytes`.

Campos esperados:

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `archivo` | File | Sí | Archivo a subir. |
| `recursoSlug` | string | No | Slug del recurso; por defecto `general`. |
| `semver` | string | No | Versión semántica; por defecto `1.0.0`. |

Extensiones permitidas: PDF, DXF, ZIP, XLSX, CSV, DOCX, TXT, imágenes y audio.

**Fuentes de sección**
- [subir-recurso.ts:35-93](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L93)

### Subida de imagen

`POST /api/operacion/cursos/lecciones/subir-imagen` valida sesión, formulario, tamaño máximo de 8 MB, MIME y extensión, y carga la imagen en Strapi mediante `strapiUploadFile`.

MIME permitidos: JPEG, PNG, WEBP, GIF, AVIF. Extensiones permitidas: `.jpg`, `.jpeg`, `.png`, `.webp`, `.gif`, `.avif`.

**Fuentes de sección**
- [subir-imagen.ts:28-62](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L28-L62)

### Controlador, ruta y servicio de lección

Los archivos `controllers/leccion.ts`, `routes/leccion.ts` y `services/leccion.ts` usan las fábricas core de Strapi. Esto expone las rutas CRUD estándar para `lecciones`, pero el flujo editorial real de bloques y descargas pasa por los endpoints del BFF.

**Fuentes de sección**
- [leccion.ts:1-4](file://strapi/src/api/leccion/controllers/leccion.ts#L1-L4)
- [leccion.ts:1-4](file://strapi/src/api/leccion/routes/leccion.ts#L1-L4)
- [leccion.ts:1-4](file://strapi/src/api/leccion/services/leccion.ts#L1-L4)

### Importador Markdown

El importador `parseCourseMarkdown` transforma un documento Markdown en módulos y lecciones. Reconoce encabezados `## Módulo` y `### Lección`, extrae duración y preview gratis, construye bloques de texto, video externo, referencia externa, checklist y quiz, y valida cada bloque con `validateAndNormalizeBloques`.

Reglas importantes:

- Si no hay módulos ni lecciones, devuelve error.
- Si una lección no tiene título, devuelve error.
- Si un bloque no pasa la validación, devuelve error contextualizado por módulo y lección.
- Devuelve estadísticas de módulos, lecciones y bloques.

**Fuentes de sección**
- [importador-markdown.ts:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)

### Relación con progreso-leccion

`progreso-leccion` registra avance por matrícula y lección. Relaciona `matricula` y `leccion`, almacena `estado`, `checklist_marcado_json`, `puntaje_quiz`, `tiempo_segundos` y `completada_at`. Esto permite calcular progreso, aprobaciones y elegibilidad para certificados.

```mermaid
classDiagram
class Leccion {
+string titulo
+string slug
+integer orden
+dynamiczone bloques
+relation modulo
}
class ProgresoLeccion {
+relation matricula
+relation leccion
+enumeration estado
+json checklist_marcado_json
+integer puntaje_quiz
+integer tiempo_segundos
+datetime completada_at
}
class Modulo {
+string titulo
+relation programa
}
class Programa {
+string slug
+relation recurso_conocimiento
}
Leccion --> Modulo : "pertenece"
Modulo --> Programa : "pertenece"
ProgresoLeccion --> Leccion : "registra avance"
```

**Fuentes del diagrama**
- [progreso-leccion-schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:13-69](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L69)

**Fuentes de sección**
- [progreso-leccion-schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)

### Relación con activo-conocimiento

Cuando un bloque descargable apunta a un `activo_key`, la descarga delega la evaluación estricta a AccessGrant. El endpoint busca el activo, obtiene su versión y recurso, evalúa concesiones y, si está permitido, lee el archivo privado y verifica integridad con SHA-256.

**Fuentes de sección**
- [activo-conocimiento-schema.json:1-94](file://strapi/src/api/activo-conocimiento/content-types/activo-conocimiento/schema.json#L1-L94)
- [bloque-descarga.ts:54-115](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L54-L115)

## Análisis de dependencias

```mermaid
graph LR
BloquesAPI["bloques.ts"] --> Validador["bloques-builder-core.mjs"]
BloquesAPI --> Strapi["strapi.ts"]
SubirRecurso["subir-recurso.ts"] --> Privado["private-storage.mjs"]
SubirImagen["subir-imagen.ts"] --> StrapiUpload["strapi.ts"]
Descarga["descargas/[leccionId]/[bloqueIndex].ts"] --> StrapiFetch["strapi.ts"]
Descarga --> ACL["downloads-acl.mjs"]
Descarga --> Grants["kh-grant-core.mjs"]
Importador["curso-markdown-importer.mjs"] --> Validador
Schema["leccion schema.json"] --> Componentes["Componentes de lección"]
```

**Fuentes del diagrama**
- [bloques.ts:1-53](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L53)
- [subir-recurso.ts:1-94](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L1-L94)
- [subir-imagen.ts:1-63](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L1-L63)
- [bloque-descarga.ts:1-226](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L1-L226)
- [importador-markdown.ts:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [validador-bloques.ts:1-417](file://src/lib/bloques-builder-core.mjs#L1-L417)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

**Fuentes de sección**
- [bloques.ts:1-53](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L53)
- [validador-bloques.ts:1-417](file://src/lib/bloques-builder-core.mjs#L1-L417)

## Consideraciones de rendimiento

- Las lecciones deben publicarse antes de exponerse públicamente; la descarga intenta primero `published` y luego `draft` solo para operadores.
- La validación de bloques ocurre antes de escribir en Strapi, evitando escrituras inválidas.
- Los archivos privados no tienen URLs públicas directas; siempre pasan por el BFF con ACL.
- La verificación SHA-256 protege contra corrupción o sustitución de activos versionados.
- Las respuestas de descarga incluyen `Cache-Control: private, no-store` para evitar caché compartido.

## Guía de solución de problemas

### Errores comunes al reordenar lecciones

- Cambiar `orden` sin publicar la lección puede dejar visible un orden antiguo en caché.
- Reordenar sin validar `orden >= 1` produce datos inconsistentes.
- Invalidar caché después de `afterUpdate` es necesario para reflejar cambios inmediatamente.

### Errores comunes al actualizar bloques

- Enviar `bloques` como objeto en lugar de arreglo devuelve error de formato.
- Usar un `__component` no incluido en `VALID_BLOCK_COMPONENTS` devuelve error de componente no soportado.
- Texto enriquecido vacío, checklist sin ítems, quiz sin preguntas o pregunta sin opciones genera rechazo inmediato.
- Video externo sin `video_id` o con proveedor inválido es rechazado.
- Referencia externa con fuente inválida o URL relativa no absoluta es rechazada.
- Ficha de diez pasos con campos pedagógicos faltantes o valores fuera de enum es rechazada.

### Errores comunes en descargas

- `bloqueIndex` negativo o no entero devuelve 400.
- Bloque no encontrado o distinto de `leccion.recurso-descargable` devuelve 404.
- Matrícula requerida sin sesión devuelve 401.
- Concesión revocada, expirada o suspendida devuelve 403.
- Activo no encontrado o archivo privado ausente devuelve 404 o error de servidor.
- Integridad SHA-256 fallida devuelve 500.

**Fuentes de sección**
- [bloques.ts:13-52](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L13-L52)
- [validador-bloques.ts:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)
- [bloque-descarga.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

## Conclusión

El content-type `leccion` es el eje del aula: agrupa metadatos curriculares y una zona dinámica de bloques, depende funcionalmente de `modulo` y `programa`, y se integra con progreso, activos protegidos y descargas seguras. Los endpoints de operación centralizan la validación y escritura de bloques, mientras que el importador Markdown y el validador de bloques aseguran consistencia editorial. Para mantener la lección fiable, publica los cambios, respeta las reglas de bloques, usa rutas privadas correctamente y valida accesos mediante concesiones o matrícula.

## Apéndices

### Diagrama de flujo de lectura de lección

```mermaid
flowchart TD
Entrada["GET lección por id o slug"] --> Buscar["Consultar Strapi published"]
Buscar --> Encontrada{"Lección encontrada?"}
Encontrada --> |No| IntentarDraft["Intentar draft si operador"]
IntentarDraft --> DraftEncontrada{"Draft disponible?"}
DraftEncontrada --> |No| Error404["Devolver 404"]
DraftEncontrada --> |Sí| ServirDraft["Servir draft"]
Encontrada --> |Sí| Populate["Populate modulo, programa y bloques"]
Populate --> BloqueIndex{"Se solicita bloque descargable?"}
BloqueIndex --> |No| DevolverLeccion["Devolver lección completa"]
BloqueIndex --> |Sí| ValidarAcceso["Validar concesión o matrícula"]
ValidarAcceso --> Permitido{"Acceso permitido?"}
Permitido --> |No| Denegar["Devolver 401 o 403"]
Permitido --> |Sí| ServirArchivo["Leer archivo privado o proxyear origen"]
ServirArchivo --> Cabeceras["Enviar respuesta con cabeceras seguras"]
```

**Fuentes del diagrama**
- [bloque-descarga.ts:14-225](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L225)

### Tabla resumen de campos de lección

| Campo | Tipo | Obligatorio | Observación |
|---|---|---|---|
| `titulo` | string | Sí | Base del slug. |
| `slug` | uid | Sí | Derivado de `titulo`. |
| `orden` | integer | No | Mínimo 1. |
| `duracion_minutos` | integer | No | Mínimo 1. |
| `nivel_acceso` | enumeración | No | L0 a L5. |
| `es_preview_gratis` | boolean | No | Preview gratuito. |
| `external_lesson_key` | string | No | Clave externa. |
| `modulo` | relación | Implícitamente necesaria | Pertenece a un módulo. |
| `bloques` | dynamiczone | No | Contiene bloques renderizables. |

**Fuentes de sección**
- [schema.json:13-69](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L69)