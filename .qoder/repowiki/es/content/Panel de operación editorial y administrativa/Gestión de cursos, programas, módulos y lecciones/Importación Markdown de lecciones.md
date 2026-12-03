# Importación Markdown de lecciones

<cite>
**Archivos referenciados en este documento**
- [importar-md.ts](file://src/pages/api/operacion/cursos/importar-md.ts)
- [curso-markdown-importer.mjs](file://src/lib/curso-markdown-importer.mjs)
- [curso-markdown-importer.d.mts](file://src/lib/curso-markdown-importer.d.mts)
- [bloques-builder-core.mjs](file://src/lib/bloques-builder-core.mjs)
- [bloques-builder-core.d.mts](file://src/lib/bloques-builder-core.d.mts)
- [cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [curso-markdown-importer.test.mjs](file://tests/curso-markdown-importer.test.mjs)
- [texto-enriquecido.json](file://strapi/src/components/leccion/texto-enriquecido.json)
- [quiz.json](file://strapi/src/components/leccion/quiz.json)
- [checklist.json](file://strapi/src/components/leccion/checklist.json)
- [recurso-descargable.json](file://strapi/src/components/leccion/recurso-descargable.json)
- [video-externo.json](file://strapi/src/components/leccion/video-externo.json)
- [referencia-externa.json](file://strapi/src/components/leccion/referencia-externa.json)
- [campo-10-pasos.json](file://strapi/src/components/leccion/campo-10-pasos.json)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con la importación](#estructura-del-proyecto-relacionada-con-la-importación)
3. [Componentes clave](#componentes-clave)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de resolución de fallos comunes](#guía-de-resolución-de-fallos-comunes)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

La importación Markdown de lecciones permite crear módulos, lecciones y bloques pedagógicos desde un archivo Markdown estructurado. El flujo se inicia en el endpoint de operación `POST /api/operacion/cursos/importar-md`, que valida la sesión administrativa, parsea el Markdown, normaliza los bloques, verifica esquemas contra Strapi y crea los registros en modo borrador o publicación según el parámetro `dryRun`.

El sistema separa claramente dos responsabilidades:

- **Parseo y construcción de estructura**: `parseCourseMarkdown` convierte encabezados Markdown en módulos y lecciones, y genera bloques crudos como texto, video externo, checklist, quiz y referencia externa.
- **Validación y mapeo a componentes Strapi**: `validateAndNormalizeBloques` aplica reglas estrictas sobre cada bloque antes de enviarlo a Strapi.

Los componentes Strapi definidos en `strapi/src/components/leccion/*.json` son la fuente de verdad para atributos requeridos, tipos y valores permitidos. La importación no es solo un convertidor de texto; es una validación fuerte contra el modelo de contenido real.

Este documento explica el formato esperado, los bloques soportados, la validación, el reemplazo de recursos, el mapeo a componentes Strapi, los mensajes de error y los casos límite más relevantes.

## Estructura del proyecto relacionada con la importación

La importación involucra tres capas principales:

1. **Capa de entrada API**: `src/pages/api/operacion/cursos/importar-md.ts` recibe la solicitud, valida autenticación, extrae `programaDocumentId`, `markdown` y `dryRun`, y orquesta la creación de módulos y lecciones en Strapi.
2. **Capa de parseo y normalización**: `src/lib/curso-markdown-importer.mjs` implementa `parseCourseMarkdown` y construye la jerarquía `modulos → lecciones → bloques`.
3. **Capa de validación de bloques**: `src/lib/bloques-builder-core.mjs` implementa `validateAndNormalizeBloques` y `extractVideoId`, aplicando reglas por tipo de componente.

```mermaid
graph TB
Cliente["Operador o script"] --> Endpoint["Endpoint importar-md.ts"]
Endpoint --> Parseador["parseCourseMarkdown<br/>curso-markdown-importer.mjs"]
Parseador --> Validador["validateAndNormalizeBloques<br/>bloques-builder-core.mjs"]
Validador --> Componentes["Componentes Strapi<br/>strapi/src/components/leccion/*.json"]
Endpoint --> Strapi["Strapi: programas, modulos, lecciones"]
Parseador --> Slugify["slugifyCurso<br/>cursos-studio-core.mjs"]
```

**Fuentes del diagrama**
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)
- [bloques-builder-core.mjs:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)
- [cursos-studio-core.mjs:52-61](file://src/lib/cursos-studio-core.mjs#L52-L61)

**Fuentes de sección**
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [bloques-builder-core.mjs:1-417](file://src/lib/bloques-builder-core.mjs#L1-L417)

## Componentes clave

### Endpoint de importación

El endpoint expone un método `POST` que:

- Extrae el token de sesión administrativa desde la cookie `formacion_op_session`.
- Valida la sesión mediante `validateAdminSession`.
- Parsea el cuerpo JSON y valida presencia de `programaDocumentId`.
- Busca el programa en estado `draft`; si no existe, busca en `published`.
- Llama a `parseCourseMarkdown(markdown, programa.slug)`.
- En modo `dryRun`, devuelve estadísticas y módulos sin escribir en Strapi.
- En modo escritura, crea módulos y lecciones en Strapi con estado `published`.
- Ajusta slugs duplicados agregando sufijo temporal y contador.

Los errores devueltos usan `{ ok: false, error: mensaje }` con códigos HTTP 400, 401, 404 o 500.

**Fuentes de sección**
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)

### Parseador de curso Markdown

`parseCourseMarkdown` realiza las siguientes tareas:

- Normaliza saltos de línea y rechaza contenido vacío.
- Detecta encabezados `## Título del Módulo` y `### Título de Lección`.
- Extrae metadatos de lección: título, duración en minutos y marca `[preview]` o `[gratis]`.
- Construye buffers de texto, checklist y quiz.
- Genera bloques crudos con `__component` correspondiente.
- Aplica `slugifyCurso(programaSlug, titulo)` para generar slugs canónicos.
- Llama a `validateAndNormalizeBloques` por lección.
- Devuelve `{ ok: true, modulos, stats }` o `{ ok: false, error }`.

**Fuentes de sección**
- [curso-markdown-importer.mjs:6-321](file://src/lib/curso-markdown-importer.mjs#L6-L321)
- [curso-markdown-importer.d.mts:1-69](file://src/lib/curso-markdown-importer.d.mts#L1-L69)

### Validador y normalizador de bloques

`validateAndNormalizeBloques` aplica reglas por componente:

| Componente | Campos críticos | Reglas principales |
|---|---|---|
| `leccion.texto-enriquecido` | `contenido` | Debe contener contenido rico; HTML sospechoso se sanitiza. |
| `leccion.video-externo` | `proveedor`, `video_id` | Proveedor debe estar en lista válida; `video_id` obligatorio. |
| `leccion.recurso-descargable` | `titulo`, `archivo`, `ruta_privada` | Título obligatorio; `ruta_privada` se valida contra almacenamiento privado. |
| `leccion.checklist` | `titulo`, `items_json` | Título obligatorio; al menos un ítem. |
| `leccion.quiz` | `titulo`, `preguntas_json` | Título obligatorio; al menos una pregunta con enunciado y ≥ 2 opciones. |
| `leccion.campo-10-pasos` | `lesson_key`, bloques 1 a 7, bloque 8, bloque 9, bloque 5 | Campos pedagógicos obligatorios; familias y categorías deben ser válidas. |
| `leccion.referencia-externa` | `titulo`, `fuente`, `url` | Fuente debe estar en lista válida; URL debe iniciar con `https://`, `http://` o `/`. |

**Fuentes de sección**
- [bloques-builder-core.mjs:4-416](file://src/lib/bloques-builder-core.mjs#L4-L416)
- [bloques-builder-core.d.mts:1-17](file://src/lib/bloques-builder-core.d.mts#L1-L17)

## Vista general de la arquitectura

El flujo completo combina autenticación, parseo, validación y persistencia.

```mermaid
sequenceDiagram
participant Operador as "Operador"
participant API as "importar-md.ts"
participant Parser as "parseCourseMarkdown"
participant Validator as "validateAndNormalizeBloques"
participant Strapi as "Strapi"
Operador->>API : POST { programaDocumentId, markdown, dryRun }
API->>API : validar sesión administrativa
API->>Strapi : buscar programa (draft o published)
Strapi-->>API : programa o error
API->>Parser : parseCourseMarkdown(markdown, programa.slug)
Parser->>Validator : validar bloques por lección
Validator-->>Parser : bloques normalizados o error
Parser-->>API : { ok, modulos, stats } o { ok : false, error }
alt dryRun === true
API-->>Operador : { ok : true, dryRun : true, stats, modulos }
else escritura
API->>Strapi : crear modulos y lecciones
Strapi-->>API : documentos creados
API-->>Operador : { ok : true, createdModulos, createdLecciones, createdBloques }
end
```

**Fuentes del diagrama**
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)
- [bloques-builder-core.mjs:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)

## Análisis detallado por componente

### Bloque texto enriquecido

El bloque `leccion.texto-enriquecido` se usa cuando el parseador acumula líneas de texto plano dentro de una lección. El campo `contenido` es obligatorio y de tipo `richtext` en Strapi. Si el contenido parece HTML, se sanitiza antes de guardarse.

```mermaid
flowchart TD
Inicio["Entrada: bloque texto enriquecido"] --> LeerContenido["Leer campo contenido"]
LeerContenido --> EsHTML{"¿Parece HTML?"}
EsHTML --> |Sí| Sanitizar["Sanitizar HTML rico"]
EsHTML --> |No| UsarTexto["Usar texto tal cual"]
Sanitizar --> ValidarContenido{"¿Contiene contenido?"}
UsarTexto --> ValidarContenido
ValidarContenido --> |No| Error["Error: contenido vacío"]
ValidarContenido --> |Sí| Salida["Bloque normalizado"]
```

**Fuentes del diagrama**
- [bloques-builder-core.mjs:162-174](file://src/lib/bloques-builder-core.mjs#L162-L174)

**Fuentes de sección**
- [texto-enriquecido.json:1-18](file://strapi/src/components/leccion/texto-enriquecido.json#L1-L18)
- [bloques-builder-core.mjs:162-174](file://src/lib/bloques-builder-core.mjs#L162-L174)

### Bloque video externo

El bloque `leccion.video-externo` acepta URLs o identificadores directos. `extractVideoId` detecta proveedores como YouTube, Vimeo, Bunny y Cloudflare Stream. Los proveedores válidos están restringidos por `VALID_VIDEO_PROVIDERS`.

```mermaid
flowchart TD
Entrada["URL o identificador de video"] --> IntentarURL{"¿Es URL válida?"}
IntentarURL --> |Sí| AnalizarHost["Analizar host y ruta"]
IntentarURL --> |No| UsarHint["Usar proveedor hint"]
AnalizarHost --> DetectarProveedor["Detectar youtube, vimeo, bunny o cloudflare_stream"]
DetectarProveedor --> ExtraerID["Extraer video_id"]
ExtraerID --> ValidarProveedor{"Proveedor válido?"}
ValidarProveedor --> |No| Error["Error: proveedor inválido"]
ValidarProveedor --> |Sí| ValidarID{"video_id presente?"}
ValidarID --> |No| ErrorID["Error: indica ID o URL del video"]
ValidarID --> |Sí| Salida["Bloque video-externo normalizado"]
```

**Fuentes del diagrama**
- [bloques-builder-core.mjs:83-136](file://src/lib/bloques-builder-core.mjs#L83-L136)
- [bloques-builder-core.mjs:176-201](file://src/lib/bloques-builder-core.mjs#L176-L201)

**Fuentes de sección**
- [video-externo.json:1-30](file://strapi/src/components/leccion/video-externo.json#L1-L30)
- [bloques-builder-core.mjs:83-136](file://src/lib/bloques-builder-core.mjs#L83-L136)
- [bloques-builder-core.mjs:176-201](file://src/lib/bloques-builder-core.mjs#L176-L201)

### Bloque recurso descargable

El bloque `leccion.recurso-descargable` admite archivos vinculados por `archivoId`, `archivo` numérico u objeto con `id`, además de `ruta_privada`. La ruta privada se valida contra el almacenamiento privado antes de aceptarse.

Campos críticos:

- `titulo`: obligatorio.
- `archivo` o `archivoId`: opcional, pero si se proporciona debe ser numérico positivo.
- `ruta_privada`: opcional, pero debe resolverse correctamente.
- `tipo_archivo`: se normaliza a valores permitidos; por defecto `pdf`.
- `requiere_matricula`: booleano flexible.

**Fuentes de sección**
- [recurso-descargable.json:1-39](file://strapi/src/components/leccion/recurso-descargable.json#L1-L39)
- [bloques-builder-core.mjs:203-242](file://src/lib/bloques-builder-core.mjs#L203-L242)

### Bloque checklist

El bloque `leccion.checklist` requiere un título y al menos un ítem verificable. Los ítems pueden ser strings simples u objetos con `label`.

**Fuentes de sección**
- [checklist.json:1-19](file://strapi/src/components/leccion/checklist.json#L1-L19)
- [bloques-builder-core.mjs:244-262](file://src/lib/bloques-builder-core.mjs#L244-L262)

### Bloque quiz

El bloque `leccion.quiz` requiere título y al menos una pregunta. Cada pregunta necesita:

- Enunciado.
- Al menos dos opciones.
- Índice de respuesta correcta válido.
- Explicación opcional.

El puntaje mínimo se trampa entre 0 y 100 y por defecto es 70.

**Fuentes de sección**
- [quiz.json:1-25](file://strapi/src/components/leccion/quiz.json#L1-L25)
- [bloques-builder-core.mjs:264-315](file://src/lib/bloques-builder-core.mjs#L264-L315)

### Bloque campo 10 pasos

El bloque `leccion.campo-10-pasos` es el más complejo. Requiere campos pedagógicos fijos y listas válidas para familia de pulso y categoría de red.

Campos críticos:

- `lesson_key`: obligatorio.
- Bloques 1 a 7: obligatorios.
- Bloque 5 (`block5_checklist_json`): al menos un ítem.
- Bloque 8: debe estar en `VALID_INSIGHT_FAMILIES`.
- Bloque 9: debe estar en `VALID_NETWORK_CATEGORIES`.
- Metadatos editoriales opcionales en `block10_editorial_meta_json`.

**Fuentes de sección**
- [campo-10-pasos.json:1-99](file://strapi/src/components/leccion/campo-10-pasos.json#L1-L99)
- [bloques-builder-core.mjs:317-390](file://src/lib/bloques-builder-core.mjs#L317-L390)

### Bloque referencia externa

El bloque `leccion.referencia-externa` requiere título, fuente válida y URL válida. Las fuentes permitidas son `jardin_digital`, `bitacora_iwage`, `bitacora_espacios`, `guia_iwagranja` y `otro`.

**Fuentes de sección**
- [referencia-externa.json:1-33](file://strapi/src/components/leccion/referencia-externa.json#L1-L33)
- [bloques-builder-core.mjs:392-412](file://src/lib/bloques-builder-core.mjs#L392-L412)

## Análisis de dependencias

Las dependencias clave son:

- `importar-md.ts` depende de `curso-markdown-importer.mjs` y `strapi`.
- `curso-markdown-importer.mjs` depende de `bloques-builder-core.mjs`, `cursos-studio-core.mjs` y utilidades de certificados y competencias.
- `bloques-builder-core.mjs` depende de `private-storage.mjs` y `rich-text-core.mjs`.

```mermaid
graph LR
ImportarMD["importar-md.ts"] --> Parser["curso-markdown-importer.mjs"]
Parser --> Builder["bloques-builder-core.mjs"]
Parser --> Studio["cursos-studio-core.mjs"]
Builder --> Storage["private-storage.mjs"]
Builder --> RichText["rich-text-core.mjs"]
Parser --> Strapi["Strapi"]
ImportarMD --> Strapi
```

**Fuentes del diagrama**
- [importar-md.ts:1-5](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L5)
- [curso-markdown-importer.mjs:1-4](file://src/lib/curso-markdown-importer.mjs#L1-L4)
- [bloques-builder-core.mjs:1-2](file://src/lib/bloques-builder-core.mjs#L1-L2)

**Fuentes de sección**
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [bloques-builder-core.mjs:1-417](file://src/lib/bloques-builder-core.mjs#L1-L417)

## Consideraciones de rendimiento

- El parseo es lineal respecto al número de líneas del Markdown.
- La validación de bloques recorre cada bloque una vez por lección.
- La búsqueda de slug duplicado hace dos consultas a Strapi por lección.
- El modo `dryRun` evita escrituras costosas y devuelve estadísticas inmediatas.
- Las consultas a Strapi usan paginación limitada a un registro cuando solo se necesita existencia o orden máximo.

Recomendaciones generales:

- Usa `dryRun` primero para validar estructuras grandes.
- Agrupa múltiples lecciones en un solo archivo Markdown para reducir llamadas repetitivas.
- Evita bloques innecesarios; cada bloque invalidado detiene toda la importación.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de resolución de fallos comunes

### Mensajes de error típicos

| Causa | Mensaje o comportamiento esperado | Resolución |
|---|---|---|
| Markdown vacío | `El contenido Markdown está vacío.` | Agrega al menos un módulo y una lección. |
| Sin módulos ni lecciones | `No se encontró ningún módulo...` | Usa `## Título del Módulo` y `### Título de Lección`. |
| Título de módulo vacío | `Línea N: el título del módulo no puede estar vacío.` | Completa el encabezado `##`. |
| Título de lección vacío | `Línea N: el título de la lección no puede estar vacío.` | Completa el encabezado `###`. |
| Programa no encontrado | `Programa no encontrado en Strapi.` | Verifica `programaDocumentId`. |
| Bloque con componente inválido | `Bloque #N: tipo de componente no soportado (...)` | Usa un componente de `VALID_BLOCK_COMPONENTS`. |
| Texto enriquecido vacío | `Bloque #N (Texto enriquecido): el contenido no puede estar vacío.` | Agrega contenido significativo. |
| Video con proveedor inválido | `Bloque #N (Video externo): proveedor inválido.` | Usa `youtube`, `vimeo`, `bunny` o `cloudflare_stream`. |
| Video sin ID | `Bloque #N (Video externo): indica el ID o URL del video.` | Proporciona URL válida o identificador. |
| Recurso sin título | `Bloque #N (Recurso descargable): el título es obligatorio.` | Agrega `titulo`. |
| Ruta privada inválida | `Bloque #N (Recurso descargable): ruta_privada inválida.` | Verifica la ruta bajo `private-files`. |
| Checklist sin título o sin ítems | Errores específicos de checklist | Completa título y al menos un ítem. |
| Quiz sin preguntas o con índice incorrecto | Errores específicos de quiz | Agrega preguntas válidas y corrige índice correcto. |
| Ficha 10 pasos incompleta | Errores específicos de campo 10 pasos | Completa campos pedagógicos obligatorios. |
| Referencia externa con fuente inválida | `Bloque #N (Referencia externa): fuente inválida.` | Usa una fuente permitida. |
| Referencia externa con URL inválida | `Bloque #N (Referencia externa): la URL debe iniciar con https://, http:// o /.` | Corrige la URL. |

### Casos límite con imágenes

Las imágenes no tienen un bloque dedicado en la importación Markdown directa. Se insertan como parte del contenido enriquecido o como parte de recursos descargables. Si el contenido contiene HTML con imágenes, el validador sanitiza el HTML rico antes de aceptarlo.

Recomendación:

- Usa `leccion.texto-enriquecido` para contenido con imágenes embebidas.
- Usa `leccion.recurso-descargable` para archivos adjuntos protegidos.
- No confíes en rutas públicas directas a `private-files`; usa los mecanismos de descarga con ACL del BFF.

### Casos límite con enlaces externos

Las referencias externas deben usar la fuente adecuada. Si el enlace apunta a un nodo del Jardín Digital, usa `jardin_digital`. Si apunta a bitácoras o guías, usa la fuente correspondiente. URLs relativas deben comenzar con `/`.

### Casos límite con quizzes

Los quizzes permiten definir puntaje mínimo, preguntas, opciones y explicación. El índice de respuesta correcta debe coincidir con el número real de opciones. Si hay más de una opción marcada como correcta en el Markdown, el último marcado sobrescribe el índice calculado durante el parseo inicial, pero la validación final exige exactamente un índice válido.

### Dependencias circulares entre bloques

Los bloques no referencian otros bloques directamente. No existen dependencias circulares entre bloques dentro de una misma lección. Sin embargo, si un recurso descargable depende de un activo que aún no existe en Strapi, la importación puede fallar al intentar vincular `archivoId` o `archivo`. Verifica que los activos existan antes de importar.

**Fuentes de sección**
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)
- [bloques-builder-core.mjs:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)

## Conclusión

La importación Markdown de lecciones es un puente controlado entre un formato legible y el modelo estricto de Strapi. El endpoint de operación actúa como puerta de entrada segura, el parseador construye la estructura pedagógica y el validador garantiza que cada bloque cumpla con el esquema real de Strapi.

Para trabajar con seguridad:

- Usa `dryRun` antes de aplicar cambios reales.
- Respeta los encabezados `## Módulo` y `### Lección`.
- Usa los bloques soportados y sus campos obligatorios.
- Valida recursos privados y enlaces externos antes de importar.
- Revisa los mensajes de error por número de bloque, ya que apuntan directamente al problema.

## Apéndices

### Ejemplo completo de archivo Markdown válido

A continuación se describe un archivo válido paso a paso. No se reproduce el contenido literal; se indican las partes esperadas.

- Encabezado de módulo: `## Preparación del Terreno`.
- Descripción corta del módulo antes de la primera lección.
- Encabezado de lección: `### Diagnóstico en campo (15 min) [preview]`.
- Párrafos de texto que generan `leccion.texto-enriquecido`.
- Línea `video(Recorrido inicial): https://www.youtube.com/watch?v=VIDEO_ID` que genera `leccion.video-externo`.
- Lista `- [ ] Medir pendiente promedio` y `- [ ] Identificar punto de toma de agua` que genera `leccion.checklist`.
- Bloque `:::quiz Verificación rápida` con `Minimo: 80`, `P: ¿Qué variable define la presión estática?`, opciones marcadas con `(*)` y `Explicación:`.
- Línea `Referencia: Nota técnica de suelos | https://camilosaldarriaga.com/suelos | jardin_digital | Guía complementaria` que genera `leccion.referencia-externa`.

Este patrón coincide con la prueba unitaria existente, que verifica conteo de módulos, lecciones, bloques, slug canónico, tipo de bloque, ID de video, ítems de checklist, puntaje mínimo y fuente de referencia.

**Fuentes de sección**
- [curso-markdown-importer.test.mjs:5-57](file://tests/curso-markdown-importer.test.mjs#L5-L57)

### Ejemplo de archivo Markdown inválido

Un archivo inválido puede fallar por varias razones:

- Solo texto plano sin encabezados.
- Módulo sin lecciones.
- Lección sin título.
- Bloque con `__component` desconocido.
- Quiz sin preguntas o con índice de respuesta correcta fuera de rango.
- Referencia externa con fuente no permitida.
- Video externo con proveedor no permitido.

El parseador devuelve `{ ok: false, error }` con mensajes específicos por línea o por bloque.

**Fuentes de sección**
- [curso-markdown-importer.test.mjs:59-63](file://tests/curso-markdown-importer.test.mjs#L59-L63)
- [curso-markdown-importer.mjs:265-310](file://src/lib/curso-markdown-importer.mjs#L265-L310)

### Mapeo rápido de bloques Markdown a componentes Strapi

| Origen en Markdown | Componente Strapi | Campo principal |
|---|---|---|
| Texto acumulado | `leccion.texto-enriquecido` | `contenido` |
| `video(...): URL` | `leccion.video-externo` | `proveedor`, `video_id` |
| Lista `- [ ] ...` | `leccion.checklist` | `items_json` |
| `:::quiz ...` | `leccion.quiz` | `preguntas_json`, `puntaje_minimo` |
| `Referencia: título \| url \| fuente \| resumen` | `leccion.referencia-externa` | `titulo`, `url`, `fuente` |
| Bloque manual con `__component` | Varios | Según esquema |

**Fuentes de sección**
- [curso-markdown-importer.mjs:203-242](file://src/lib/curso-markdown-importer.mjs#L203-L242)
- [bloques-builder-core.mjs:4-22](file://src/lib/bloques-builder-core.mjs#L4-L22)