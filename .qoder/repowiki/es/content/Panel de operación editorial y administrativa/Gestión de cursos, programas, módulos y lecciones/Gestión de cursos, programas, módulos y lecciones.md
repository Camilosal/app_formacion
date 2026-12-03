# Gestión de cursos, programas, módulos y lecciones

<cite>
**Archivos referenciados en este documento**
- [programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
- [ediciones.ts](file://src/pages/api/operacion/cursos/ediciones.ts)
- [importar-md.ts](file://src/pages/api/operacion/cursos/importar-md.ts)
- [curso-markdown-importer.mjs](file://src/lib/curso-markdown-importer.mjs)
- [curso-markdown-importer.d.mts](file://src/lib/curso-markdown-importer.d.mts)
- [cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [bloques-builder-core.mjs](file://src/lib/bloques-builder-core.mjs)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [schema.json (programa)](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json (modulo)](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json (leccion)](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json (edicion-cohorte)](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [curso-markdown-importer.test.mjs](file://tests/curso-markdown-importer.test.mjs)
</cite>

## Tabla de contenidos
1. [Introducción](#introduccion)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#analisis-detallado-por-componente)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)
10. [Apéndices](#apendices)

## Introducción

Este documento describe la gestión editorial de cursos, programas, módulos, lecciones y ediciones de cohorte. El sistema está compuesto por dos entornos separados: un BFF Astro 7 que expone endpoints operativos y un Strapi 5 con PostgreSQL que persiste los content-types `programa`, `modulo`, `leccion` y `edicion-cohorte`. Las operaciones editoriales pasan primero por validación de dominio en núcleos `kh-*` o `cursos-studio-core`, luego se escriben en Strapi mediante helpers de `strapi.ts`, y finalmente pueden sincronizarse con el servicio de reservas cuando aplica.

La importación desde Markdown sigue un contrato estricto: encabezados `## Módulo` y `### Lección`, bloques soportados, validación de componentes y reemplazo seguro de recursos privados. Los errores devuelven mensajes legibles y códigos HTTP apropiados para depuración editorial.

## Estructura del proyecto

Los endpoints editoriales viven bajo `src/pages/api/operacion/cursos/`. Cada archivo expone un handler `POST` que recibe una acción explícita (`create`, `update`, `delete`, `reorder`, `sync`) y delega la construcción del payload a funciones exportadas por `cursos-studio-core.mjs`. La persistencia se realiza contra Strapi usando `strapiCreate`, `strapiUpdate`, `strapiDelete` y `strapiFetch`.

```mermaid
graph TB
Operador["Operador editorial"] --> BFF["BFF Astro<br/>API operativa"]
BFF --> Validadores["Validadores de dominio<br/>cursos-studio-core.mjs"]
Validadores --> Bloques["Normalización de bloques<br/>bloques-builder-core.mjs"]
BFF --> Strapi["Strapi 5<br/>PostgreSQL"]
Strapi --> ContentTypes["Content-types:<br/>programa, modulo, leccion, edicion-cohorte"]
BFF --> Reservas["Servicio de reservas<br/>RESERVAS_API_URL"]
```

**Fuentes del diagrama**
- [programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)

**Fuentes de sección**
- [programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)

## Componentes principales

| Componente | Responsabilidad principal | Dependencias clave | Estado por defecto |
|---|---|---|---|
| Programa | CRUD de curso/taller/ruta, portada, modalidad, nivel, reglas de certificado | `validateAndBuildProgramaPayload`, `slugifyCurso`, `strapiCreate/Update/Delete` | `published` salvo `estadoPublicacion = draft` |
| Módulo | Agrupación temática ordenada dentro de un programa | `validateAndBuildModuloPayload`, `computeReorderSwap` | `orden` calculado si no se envía |
| Lección | Unidad de aprendizaje con bloques y slug único | `validateAndBuildLeccionPayload`, `computeReorderSwap` | `nivel_acceso` heredado del programa durante importación |
| Edición / Cohorte | Fechas, cupos, estado, sincronización con reservas | `validateAndBuildEdicionPayload`, `syncProgramaToReservas` | `abierta` según schema |
| Importador Markdown | Parsea módulos, lecciones y bloques desde texto plano | `parseCourseMarkdown`, `validateAndNormalizeBloques` | Modo `dryRun` opcional |

**Fuentes de sección**
- [cursos-studio-core.mjs:1-260](file://src/lib/cursos-studio-core.mjs#L1-L260)
- [bloques-builder-core.mjs:1-260](file://src/lib/bloques-builder-core.mjs#L1-L260)
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json (modulo):1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json (leccion):1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Vista general de la arquitectura

El flujo editorial es secuencial y defensivo: autenticación de sesión de operador, parseo y validación de dominio, verificación de unicidad de identificadores canónicos, escritura en Strapi y, cuando corresponde, sincronización externa.

```mermaid
sequenceDiagram
participant Editor as "Editor"
participant API as "API operativa"
participant Core as "cursos-studio-core"
participant Strapi as "Strapi"
participant Reservas as "Servicio de reservas"
Editor->>API : POST /operacion/cursos/*
API->>API : validar sesión administrativa
API->>Core : construir y validar payload
Core-->>API : payload normalizado o error
API->>Strapi : verificar unicidad de slug/código
API->>Strapi : create/update/delete/reorder/sync
alt Sincronización activa
API->>Reservas : syncProgramaToReservas
Reservas-->>API : resultado de sincronización
end
API-->>Editor : respuesta JSON con ok, acción y datos
```

**Fuentes del diagrama**
- [programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [modulos.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [lecciones.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)

## Análisis detallado por componente

### Endpoint de programa

El endpoint acepta `multipart/form-data` o JSON. Cuando se envía una imagen, valida tamaño máximo de cinco megabytes y tipos MIME permitidos: JPEG, PNG, WEBP y AVIF. Luego construye el payload con `validateAndBuildProgramaPayload`, verifica que el slug no colisione con otra publicación o borrador y ejecuta `create`, `update` o `delete`.

Acciones soportadas:

| Acción | Parámetros requeridos | Comportamiento | Respuesta de éxito | Código de error típico |
|---|---|---|---|---|
| `create` | `titulo`, `modalidad`, campos opcionales | Construye slug, sube portada si existe, publica o deja como borrador | `{ ok: true, action: "create", programa, publishStatus }` | `400` formato inválido; `409` slug duplicado |
| `update` | `documentId`, campos editables | Actualiza registro existente | `{ ok: true, action: "update", programa, publishStatus }` | `400` campo obligatorio faltante |
| `delete` | `documentId` | Elimina el programa | `{ ok: true, deleted: documentId }` | `500` error de Strapi |

Campos más relevantes validados por núcleo:

| Campo | Tipo esperado | Regla de dominio |
|---|---|---|
| `titulo` | Texto | Mínimo tres caracteres |
| `slug` | Texto alfanumérico | Derivado del título si falta; mínimo tres caracteres |
| `modalidad` | Enum | Uno de `microleccion_ruta`, `curso_asincrono`, `taller_presencial`, `cohorte_hibrida`, `guia_kit` |
| `nivel` | Enum | `basico`, `intermedio`, `avanzado`, `todos` |
| `nivel_acceso` | Enum | Nivel L0 a L5 |
| `requiere_pago` | Booleano | Si es verdadero, `precio_cop` debe ser mayor a cero |
| `precio_cop` | Número | Redondeado a entero positivo |
| `url_vitrina_origen` | URL o ruta | Debe iniciar por `https://`, `http://` o `/` |
| `reglas_certificado_json` | Objeto JSON | Normaliza porcentaje, asistencia, práctica, rúbrica y competencias |

Relación con Strapi:

```mermaid
erDiagram
PROGRAMA {
string titulo
uid slug
string subtitulo
text descripcion_corta
richtext descripcion
media portada
enumeration modalidad
enumeration nivel
enumeration nivel_acceso
boolean requiere_pago
decimal precio_cop
string moneda
string url_vitrina_origen
boolean certificable
integer horas_certificadas
integer minutos_practica_campo
json reglas_certificado_json
}
MODULO {
string titulo
text descripcion
integer orden
}
LECCION {
string titulo
uid slug
integer orden
integer duracion_minutos
enumeration nivel_acceso
boolean es_preview_gratis
dynamiczone bloques
}
EDICION_COHORTE {
string codigo
string titulo
datetime fecha_inicio
datetime fecha_fin
integer cupo_maximo
enumeration estado
json agenda_sesiones_json
json config_disponibilidad_json
}
PROGRAMA ||--o{ MODULO : contiene
PROGRAMA ||--o{ EDICION_COHORTE : publica
MODULO ||--o{ LECCION : agrupa
```

**Fuentes del diagrama**
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json (modulo):1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json (leccion):1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

**Fuentes de sección**
- [programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [cursos-studio-core.mjs:141-256](file://src/lib/cursos-studio-core.mjs#L141-L256)
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)

#### Ejemplo de payload de creación de programa

```json
{
  "action": "create",
  "titulo": "Gestión hídrica en ladera",
  "modalidad": "curso_asincrono",
  "nivel": "intermedio",
  "nivel_acceso": "L3_microleccion",
  "requiere_pago": false,
  "certificable": true,
  "horas_certificadas": 12,
  "minProgresoPct": 80,
  "requiereAsistencia": true,
  "requierePracticaAprobada": true,
  "estadoPublicacion": "draft"
}
```

#### Ejemplo de payload de actualización de programa

```json
{
  "action": "update",
  "documentId": "programa_document_id",
  "titulo": "Gestión hídrica en ladera",
  "modalidad": "cohorte_hibrida",
  "precio_cop": 150000,
  "estadoPublicacion": "published"
}
```

### Endpoint de módulos

El endpoint gestiona módulos dentro de un programa. Si no se envía `orden`, calcula el siguiente valor consultando el módulo con mayor orden en borrador. Soporta `create`, `update`, `reorder` y `delete`.

Acciones soportadas:

| Acción | Parámetros requeridos | Comportamiento | Respuesta de éxito | Código de error típico |
|---|---|---|---|---|
| `create` | `titulo`, `programaDocumentId` | Calcula `orden` si falta, valida y publica | `{ ok: true, action: "create", modulo }` | `400` título inválido |
| `update` | `moduloDocumentId`, campos editables | Valida y actualiza | `{ ok: true, action: "update", modulo }` | `400` parámetro faltante |
| `reorder` | `programaDocumentId`, `moduloDocumentId`, `direction` | Intercambia posiciones ascendente/descendente | `{ ok: true, action: "reorder", updated }` | `400` dirección o identificadores faltantes |
| `delete` | `moduloDocumentId` | Elimina módulo | `{ ok: true, action: "delete", deleted }` | `500` error de Strapi |

Ordenamiento:

```mermaid
flowchart TD
Inicio(["Solicitud reorder"]) --> LeerLista["Leer módulos en borrador ordenados por orden ascendente"]
LeerLista --> Calcular{"Dirección válida?"}
Calcular --> |No| ErrorParametros["Devolver 400 con parámetros obligatorios"]
Calcular --> |Sí| Intercambiar["computeReorderSwap calcula intercambios"]
Intercambiar --> Actualizar["Actualizar orden de cada módulo afectado"]
Actualizar --> Exito["Devolver cantidad actualizada"]
ErrorParametros --> Fin(["Fin"])
Exito --> Fin
```

**Fuentes del diagrama**
- [modulos.ts:63-82](file://src/pages/api/operacion/cursos/modulos.ts#L63-L82)

**Fuentes de sección**
- [modulos.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [cursos-studio-core.mjs:258-260](file://src/lib/cursos-studio-core.mjs#L258-L260)

#### Ejemplo de payload de creación de módulo

```json
{
  "action": "create",
  "titulo": "Diagnóstico inicial",
  "descripcion": "Fundamentos de pendiente y drenaje",
  "programaDocumentId": "programa_document_id"
}
```

#### Ejemplo de payload de reordenamiento

```json
{
  "action": "reorder",
  "programaDocumentId": "programa_document_id",
  "moduloDocumentId": "modulo_document_id",
  "direction": "down"
}
```

### Endpoint de lecciones

El endpoint gestiona lecciones dentro de un módulo. Al crear, calcula `orden` si falta y resuelve colisiones de slug agregando un sufijo numérico corto. Al actualizar, rechaza slugs ya usados por otras lecciones.

Acciones soportadas:

| Acción | Parámetros requeridos | Comportamiento | Respuesta de éxito | Código de error típico |
|---|---|---|---|---|
| `create` | `titulo`, `moduloDocumentId` | Calcula `orden`, valida slug, publica | `{ ok: true, action: "create", leccion }` | `400` JSON inválido; `409` slug duplicado |
| `update` | `leccionDocumentId`, campos editables | Valida slug y actualiza | `{ ok: true, action: "update", leccion }` | `400` identificador faltante |
| `reorder` | `moduloDocumentId`, `leccionDocumentId`, `direction` | Intercambia posiciones | `{ ok: true, action: "reorder", updated }` | `400` parámetros faltantes |
| `delete` | `leccionDocumentId` | Elimina lección | `{ ok: true, action: "delete", deleted }` | `500` error de Strapi |

**Fuentes de sección**
- [lecciones.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)

#### Ejemplo de payload de creación de lección

```json
{
  "action": "create",
  "titulo": "Medición de pendiente promedio",
  "moduloDocumentId": "modulo_document_id",
  "duracion_minutos": 15,
  "es_preview_gratis": true,
  "bloques": []
}
```

### Endpoint de ediciones de cohorte

El endpoint gestiona cohortes, fechas, cupos y sincronización con reservas. Verifica unicidad del `codigo` entre publicaciones y borradores. Cuando `syncReservas` está activo, carga el programa asociado y llama a `syncProgramaToReservas`.

Acciones soportadas:

| Acción | Parámetros requeridos | Comportamiento | Respuesta de éxito | Código de error típico |
|---|---|---|---|---|
| `create` | `codigo`, `programaDocumentId` | Valida código, crea edición, opcionalmente sincroniza | `{ ok: true, action: "create", edicion, syncResult }` | `400` JSON inválido; `409` código duplicado |
| `update` | `edicionDocumentId`, campos editables | Valida código y actualiza | `{ ok: true, action: "update", edicion, syncResult }` | `400` identificador faltante |
| `sync` | `programaDocumentId`, opcionalmente `edicionDocumentId` | Sincroniza con reservas y consulta disponibilidad | `{ ok: true, action: "sync", syncResult, recursoSlug, slotsDisponibles, cuposTotales }` | `404` programa o edición no encontrados |
| `delete` | `edicionDocumentId` | Elimina edición | `{ ok: true, action: "delete", deleted }` | `500` error de Strapi |

Sincronización con reservas:

```mermaid
sequenceDiagram
participant Editor as "Editor"
participant Ediciones as "ediciones.ts"
participant Strapi as "Strapi"
participant Sync as "reservas-sync.ts"
participant Reservas as "Servicio de reservas"
Editor->>Ediciones : POST con action = "sync"
Ediciones->>Strapi : cargar programa y edición
Strapi-->>Ediciones : datos del programa
Ediciones->>Sync : syncProgramaToReservas(programa, edicion)
Sync->>Reservas : POST /api/admin/recursos/sync
Reservas-->>Sync : confirmación
Sync-->>Ediciones : syncResult
Ediciones->>Reservas : consultar disponibilidad futura
Reservas-->>Ediciones : slotsDisponibles, cuposTotales
Ediciones-->>Editor : resultado completo
```

**Fuentes del diagrama**
- [ediciones.ts:137-169](file://src/pages/api/operacion/cursos/ediciones.ts#L137-L169)
- [reservas-sync.ts:134-220](file://src/lib/reservas-sync.ts#L134-L220)

**Fuentes de sección**
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)
- [reservas-sync.ts:93-104](file://src/lib/reservas-sync.ts#L93-L104)
- [schema.json (edicion-cohorte):1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

#### Ejemplo de payload de sincronización

```json
{
  "action": "sync",
  "programaDocumentId": "programa_document_id",
  "edicionDocumentId": "edicion_document_id",
  "syncReservas": true
}
```

### Importación desde Markdown

El endpoint `importar-md.ts` recibe `programaDocumentId`, `markdown` y un indicador `dryRun`. Primero valida la sesión, busca el programa en borrador y luego en publicado, parsea el contenido con `parseCourseMarkdown` y, si no es modo seco, crea módulos y lecciones en Strapi.

Formato esperado:

| Elemento | Sintaxis | Resultado |
|---|---|---|
| Módulo | `## Título del Módulo` | Crea entrada de módulo |
| Descripción corta | Texto antes de la primera lección | Se asigna a `descripcion` del módulo |
| Lección | `### Título de Lección` | Crea entrada de lección |
| Duración | `(15 min)` o `(15 minutos)` | Asigna `duracion_minutos` |
| Preview gratis | `[preview]` o `[gratis]` | Asigna `es_preview_gratis` |
| Video externo | `video(Título): https://...` | Crea bloque `leccion.video-externo` |
| Checklist | `- [ ] Ítem` | Agrupa en `leccion.checklist` |
| Quiz | `:::quiz Título` hasta `:::` | Crea `leccion.quiz` |
| Referencia externa | `Referencia: Título \| URL \| Fuente \| Resumen` | Crea `leccion.referencia-externa` |

Bloques soportados:

| Componente | Campos mínimos | Observación |
|---|---|---|
| `leccion.texto-enriquecido` | `contenido` | El contenido no puede estar vacío |
| `leccion.video-externo` | `video_id` o `url_original` | Proveedor válido: YouTube, Vimeo, Bunny, Cloudflare Stream |
| `leccion.recurso-descargable` | `titulo` | `archivoId` o `archivo.id`; `ruta_privada` se valida contra almacenamiento privado |
| `leccion.checklist` | `titulo`, `items_json` | Al menos un ítem verificable |
| `leccion.quiz` | `preguntas_json` | Opciones marcadas con `(*)` o `[x]` |
| `leccion.campo-10-pasos` | Campos propios del componente | Validado por `validateAndNormalizeBloques` |
| `leccion.referencia-externa` | `titulo`, `url` | Fuente por defecto: `otro` |

Flujo de importación:

```mermaid
flowchart TD
Entrada(["POST importar-md"]) --> Autenticar["Validar sesión administrativa"]
Autenticar --> BuscarPrograma["Buscar programa en borrador o publicado"]
BuscarPrograma --> ProgramaNulo{"¿Programa encontrado?"}
ProgramaNulo --> |No| Error404["Devolver 404 Programa no encontrado"]
ProgramaNulo --> |Sí| Parsear["parseCourseMarkdown(markdown, programa.slug)"]
Parsear --> ParseOk{"¿Parseo exitoso?"}
ParseOk --> |No| Error400["Devolver mensaje de error del parser"]
ParseOk --> |Sí| DryRun{"¿dryRun activado?"}
DryRun --> |Sí| Estadisticas["Devolver stats y modulos sin escribir"]
DryRun --> |No| CrearModulos["Crear módulos en Strapi"]
CrearModulos --> CrearLecciones["Crear lecciones con bloques normalizados"]
CrearLecciones --> Contar["Contar módulos, lecciones y bloques creados"]
Contar --> Exito["Devolver conteo final"]
```

**Fuentes del diagrama**
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)

**Fuentes de sección**
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)
- [curso-markdown-importer.d.mts:1-69](file://src/lib/curso-markdown-importer.d.mts#L1-L69)
- [bloques-builder-core.mjs:143-260](file://src/lib/bloques-builder-core.mjs#L143-L260)

#### Ejemplo de payload de importación en modo seco

```json
{
  "programaDocumentId": "programa_document_id",
  "markdown": "## Módulo 1\n\n### Lección 1: Diagnóstico (15 min) [preview]\n\nObserva el terreno.\n\nVideo: https://www.youtube.com/watch?v=dQw4w9WgXcQ\n\n- [ ] Medir pendiente\n- [ ] Identificar punto de agua\n\n:::quiz Verificación rápida\nMinimo: 80\nP: ¿Qué variable define la presión estática?\n- (*) Diferencia de altura\n- ( ) Color de manguera\nExplicación: Cada 10 metros verticales equivalen aproximadamente a 1 bar.\n:::\n\nReferencia: Nota técnica de suelos | https://camilosaldarriaga.com/suelos | jardin_digital | Guía complementaria",
  "dryRun": true
}
```

## Análisis de dependencias

Las APIs operativas dependen de capas claras:

1. **Autenticación**: `getAdminSessionToken` y `validateAdminSession`.
2. **Validación de dominio**: `cursos-studio-core.mjs` para programas, módulos y lecciones; `bloques-builder-core.mjs` para bloques.
3. **Persistencia**: `strapi.ts` con `strapiCreate`, `strapiUpdate`, `strapiDelete`, `strapiFetch` y `strapiUploadFile`.
4. **Sincronización externa**: `reservas-sync.ts` usa `RESERVAS_API_URL`, `RESERVAS_SYNC_TOKEN` y `RESERVAS_PUBLIC_URL`.
5. **Content-types de Strapi**: `programa`, `modulo`, `leccion`, `edicion-cohorte`.

```mermaid
graph LR
API_Programa["programa.ts"] --> Core_Programa["cursos-studio-core.mjs"]
API_Modulos["modulos.ts"] --> Core_Modulos["cursos-studio-core.mjs"]
API_Lecciones["lecciones.ts"] --> Core_Lecciones["cursos-studio-core.mjs"]
API_Ediciones["ediciones.ts"] --> Core_Ediciones["cursos-studio-core.mjs"]
API_Importar["importar-md.ts"] --> Parser["curso-markdown-importer.mjs"]
Parser --> Bloques["bloques-builder-core.mjs"]
Core_Programa --> Strapi["strapi.ts"]
Core_Modulos --> Strapi
Core_Lecciones --> Strapi
Core_Ediciones --> Strapi
API_Ediciones --> Reservas["reservas-sync.ts"]
Strapi --> StrapiSchema["Content-types de Strapi"]
```

**Fuentes del diagrama**
- [programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [ediciones.ts:1-184](file://src/pages/api/operacion/cursos/ediciones.ts#L1-L184)
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [cursos-studio-core.mjs:1-260](file://src/lib/cursos-studio-core.mjs#L1-L260)
- [bloques-builder-core.mjs:1-260](file://src/lib/bloques-builder-core.mjs#L1-L260)
- [reservas-sync.ts:1-220](file://src/lib/reservas-sync.ts#L1-L220)

**Fuentes de sección**
- [cursos-studio-core.mjs:1-260](file://src/lib/cursos-studio-core.mjs#L1-L260)
- [bloques-builder-core.mjs:1-260](file://src/lib/bloques-builder-core.mjs#L1-L260)
- [reservas-sync.ts:1-220](file://src/lib/reservas-sync.ts#L1-L220)

## Consideraciones de rendimiento

- Las consultas de slug y código se hacen en paralelo para publicación y borrador, reduciendo latencia en verificaciones de unicidad.
- El reordenamiento de módulos y lecciones usa `Promise.all` sobre las actualizaciones necesarias, evitando bucles secuenciales costosos.
- La importación Markdown procesa línea por línea y acumula buffers de texto, checklist y quiz antes de generar bloques, lo que mantiene un recorrido lineal O(n).
- La sincronización con reservas tiene timeouts explícitos y devuelve valores neutros ante fallos externos para no bloquear la operación editorial.
- Las imágenes de portada se validan antes de subir a Strapi, evitando transacciones fallidas por tamaño o MIME incorrecto.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `401 Unauthorized` | Falta o expira la cookie `formacion_op_session` | Iniciar sesión como operador y reintentar |
| `400 Formato de petición inválido` | JSON mal formado o formulario incompleto | Revisar estructura del payload |
| `400 El título del curso es obligatorio` | `titulo` menor a tres caracteres | Corregir título o enviar slug válido |
| `409 Ya existe otro curso con el slug` | Slug duplicado en publicación o borrador | Cambiar slug o editar el registro existente |
| `400 JSON inválido` | Cuerpo no parseable como JSON | Enviar `application/json` correctamente codificado |
| `404 Programa no encontrado en Strapi` | `programaDocumentId` inexistente | Verificar identificador en Strapi |
| `409 Ya existe otra edición con el código` | `codigo` duplicado | Usar código único o actualizar la edición existente |
| `Error gestionando módulo en Strapi` | Fallo de red o restricción de base de datos | Reintentar y revisar logs de Strapi |
| `Error gestionando lección en Strapi` | Slug conflictivo o relación inválida | Verificar `modulo` y `slug` únicos |
| `Error gestionando edición / sincronización` | Servicio de reservas no disponible | Verificar `RESERVAS_API_URL` y `RESERVAS_SYNC_TOKEN` |
| `El contenido Markdown está vacío` | `markdown` nulo o solo espacios | Enviar contenido estructurado con `##` y `###` |
| `No se encontró ningún módulo` | Faltan encabezados válidos | Agregar al menos un módulo y una lección |
| `Módulo · Lección: ...` | Bloque invalidado por `validateAndNormalizeBloques` | Corregir `__component`, campos obligatorios y proveedores |
| `Bloque #N: tipo de componente no soportado` | Componente desconocido | Usar uno de los siete componentes permitidos |
| `Bloque #N (Texto enriquecido): el contenido no puede estar vacío` | Contenido vacío | Agregar texto o HTML válido |
| `Bloque #N (Video externo): proveedor inválido` | Proveedor no permitido | Usar YouTube, Vimeo, Bunny o Cloudflare Stream |
| `Bloque #N (Recurso descargable): ruta_privada inválida` | Ruta fuera del directorio permitido | Ajustar ruta relativa dentro de `private-files` |
| `Dependencia circular entre módulos` | Relaciones manuales inconsistentes | Revisar relaciones `programa → modulo → leccion` y evitar ciclos |

**Fuentes de sección**
- [programa.ts:35-145](file://src/pages/api/operacion/cursos/programa.ts#L35-L145)
- [modulos.ts:13-96](file://src/pages/api/operacion/cursos/modulos.ts#L13-L96)
- [lecciones.ts:32-131](file://src/pages/api/operacion/cursos/lecciones.ts#L32-L131)
- [ediciones.ts:70-183](file://src/pages/api/operacion/cursos/ediciones.ts#L70-L183)
- [importar-md.ts:31-146](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L146)
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)
- [bloques-builder-core.mjs:143-260](file://src/lib/bloques-builder-core.mjs#L143-L260)

## Conclusión

La gestión editorial de cursos, programas, módulos, lecciones y ediciones combina validación estricta, relaciones claras y sincronización opcional con reservas. Los endpoints son idempotentes por acción y devuelven respuestas estructuradas que facilitan la integración con la interfaz de operación. La importación Markdown permite escalar la creación de contenido, pero exige cumplir el formato esperado y los componentes permitidos. Para mantener coherencia, siempre se recomienda trabajar con `documentId`, respetar slugs únicos, usar niveles de acceso definidos y verificar la sincronización con reservas tras cambios críticos.

[Esta sección resume hallazgos sin analizar archivos específicos.]

## Apéndices

### Relación entre programa, módulo y lección

```mermaid
erDiagram
PROGRAMA ||--o{ MODULO : "uno a muchos"
MODULO ||--o{ LECCION : "uno a muchos"
PROGRAMA ||--o{ EDICION_COHORTE : "uno a muchos"
```

**Fuentes del diagrama**
- [schema.json (programa):114-137](file://strapi/src/api/programa/content-types/programa/schema.json#L114-L137)
- [schema.json (modulo):26-37](file://strapi/src/api/modulo/content-types/modulo/schema.json#L26-L37)
- [schema.json (leccion):51-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L51-L68)
- [schema.json (edicion-cohorte):21-26](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L21-L26)

### Pruebas relevantes

Las pruebas unitarias cubren análisis de módulos, lecciones, videos, checklists, quizzes y referencias externas, además de rechazo de Markdown vacío o sin estructura. Esto confirma el contrato de `parseCourseMarkdown` y el comportamiento esperado de `buildGradebookRows`.

**Fuentes de sección**
- [curso-markdown-importer.test.mjs:5-117](file://tests/curso-markdown-importer.test.mjs#L5-L117)