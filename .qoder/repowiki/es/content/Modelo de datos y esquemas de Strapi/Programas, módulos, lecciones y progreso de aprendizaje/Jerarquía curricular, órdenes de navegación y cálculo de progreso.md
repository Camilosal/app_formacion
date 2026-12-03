# Jerarquía curricular, órdenes de navegación y cálculo de progreso

<cite>
**Archivos referenciados en este documento**
- [schema.json (programa)](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json (modulo)](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json (leccion)](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json (matricula)](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [schema.json (progreso-leccion)](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [aula/[programa]/[leccion].astro](file://src/pages/aula/[programa]/[leccion].astro)
- [aula/progreso.ts](file://src/pages/api/aula/progreso.ts)
- [aula/asistente.ts](file://src/pages/api/aula/asistente.ts)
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

Este documento explica cómo el sistema organiza el contenido curricular mediante la jerarquía `programa → módulo → lección`, cómo se resuelve la navegación por slug canónico, cómo se aplica el orden de módulos y lecciones, y cómo el aula navega entre bloques. También detalla el cálculo de progreso por lección y por programa, los estados `parcial` / `completada`, el reinicio, la versión editorial de lección y el efecto de cambios editoriales sobre el progreso existente. Finalmente, describe cómo `aula/progreso.ts` y `aula/asistente.ts` combinan matrícula, progreso, lección activa y contexto de cohorte para entregar una experiencia contextual.

El sistema opera como dos entornos separados: un BFF Astro 7 en SSR que sirve el portal de formación y un Strapi 5 sobre PostgreSQL. Los content-types de Strapi definen la jerarquía curricular y las relaciones con matrícula y progreso. El frontend construye la vista del aula a partir del programa publicado, su estructura de módulos y lecciones, y el progreso guardado por matrícula.

## Estructura del proyecto

La jerarquía curricular vive en Strapi como tres content-types relacionados:

- `programa`: título, slug canónico, modalidad, nivel de acceso, relación uno a muchos con `modulos`.
- `modulo`: agrupación temática, campo `orden`, relación muchos a uno con `programa` y uno a muchos con `lecciones`.
- `leccion`: unidad de aprendizaje, slug canónico, campo `orden`, duración, nivel de acceso, relación muchos a uno con `modulo` y zona dinámica `bloques`.

La matrícula vincula estudiante, programa y edición, y almacena `progreso_pct`, estado y fecha de completado. El progreso por lección registra estado, checklist, puntaje de quiz, tiempo y fecha de completado.

```mermaid
erDiagram
PROGRAMA {
string titulo
string slug
string modalidad
string nivel_acceso
boolean requiere_pago
integer horas_certificadas
}
MODULO {
string titulo
integer orden
}
LECCION {
string titulo
string slug
integer orden
integer duracion_minutos
string nivel_acceso
boolean es_preview_gratis
}
MATRICULA {
string codigo
string estado
integer progreso_pct
datetime completada_at
}
PROGRESO_LECCION {
string estado
json checklist_marcado_json
integer puntaje_quiz
integer tiempo_segundos
datetime completada_at
}
PROGRAMA ||--o{ MODULO : "contiene"
MODULO ||--o{ LECCION : "ordena"
PROGRAMA ||--o{ MATRICULA : "inscribe"
MATRICULA ||--o{ PROGRESO_LECCION : "registra_avance"
LECCION ||--o{ PROGRESO_LECCION : "tiene_progreso"
```

**Fuentes del diagrama**
- [schema.json (programa):18-137](file://strapi/src/api/programa/content-types/programa/schema.json#L18-L137)
- [schema.json (modulo):21-37](file://strapi/src/api/modulo/content-types/modulo/schema.json#L21-L37)
- [schema.json (leccion):18-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L18-L68)
- [schema.json (matricula):14-105](file://strapi/src/api/matricula/content-types/matricula/schema.json#L14-L105)
- [schema.json (progreso-leccion):14-45](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L14-L45)

**Fuentes de sección**
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json (modulo):1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json (leccion):1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json (matricula):1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)

## Componentes principales

| Componente | Responsabilidad principal | Entrada clave | Salida relevante |
|---|---|---|---|
| `aula/[programa]/[leccion].astro` | Resuelve programa y lección por slug canónico, carga módulos ordenados, progreso por matrícula y renderiza navegación por bloques | `programaSlug`, `leccionSlug`, cookie de sesión | Programa, lección activa, lista plana de lecciones, anterior/siguiente, progreso visual |
| `aula/progreso.ts` | Guarda o actualiza progreso de lección, recalcula porcentaje de programa, marca matrícula completada y emite evento XAPI | `matriculaDocumentId`, `leccionDocumentId`, `estado`, `checklistMarcado`, `puntajeQuiz` | `ok`, `progresoPct`, `completadas`, `totalLecciones` |
| `aula/asistente.ts` | Consulta RAG autorizado por AccessGrant, construye respuesta pedagógica y emite telemetría | `query`, `mode`, `recursoSlug`, `leccionSlug`, `leccionTitulo` | `assistant`, `qdrantAvailable`, `filterApplied`, `telemetry` |

**Fuentes de sección**
- [aula/[programa]/[leccion].astro:10-150](file://src/pages/aula/[programa]/[leccion].astro#L10-L150)
- [aula/progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [aula/asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)

## Vista general de la arquitectura

El flujo curricular comienza con el slug canónico del programa y del módulo/lección. El BFF Astro consulta Strapi por `slug`, ordena módulos y lecciones por `orden`, valida matrícula y estado, luego combina progreso por lección para construir la navegación y el porcentaje de avance. Cuando el estudiante completa una lección, `aula/progreso.ts` recalcula el porcentaje global y puede marcar la matrícula como completada. El asistente pedagógico filtra fragmentos por concesiones vigentes y emite eventos de aprendizaje sin resolver entregas ni exámenes.

```mermaid
graph TB
Navegador["Navegador<br/>/aula/{programa}/{leccion}"] --> Astro["BFF Astro SSR<br/>aula/[programa]/[leccion].astro"]
Astro --> StrapiPrograma["Strapi<br/>programas + modulos + lecciones"]
Astro --> StrapiMatricula["Strapi<br/>matriculas"]
Astro --> StrapiProgreso["Strapi<br/>progresos_lecciones"]
Astro --> UIAula["Interfaz del aula<br/>módulos, lecciones, bloques"]
UIAula --> APIProgreso["POST /api/aula/progreso"]
APIProgreso --> StrapiProgreso
APIProgreso --> StrapiMatricula
APIProgreso --> XAPI["Evento XAPI<br/>attempted/completed/diagnosed"]
UIAula --> APIAsistente["POST /api/aula/asistente"]
APIAsistente --> RAG["Qdrant autorizado<br/>AccessGrant"]
APIAsistente --> Telemetria["Telemetría HA"]
```

**Fuentes del diagrama**
- [aula/[programa]/[leccion].astro:27-128](file://src/pages/aula/[programa]/[leccion].astro#L27-L128)
- [aula/progreso.ts:37-136](file://src/pages/api/aula/progreso.ts#L37-L136)
- [aula/asistente.ts:58-129](file://src/pages/api/aula/asistente.ts#L58-L129)

## Análisis detallado por componente

### Relación programa → módulo → lección y resolución por slug canónico

El slug canónico es el identificador público usado en rutas `/aula/{programa}/{leccion}`. En Strapi, tanto `programa.slug` como `leccion.slug` son campos `uid` vinculados al título. La página del aula:

1. Busca el programa por `slug` con `status: published`.
2. Si hay operador, también intenta `draft` para vista previa.
3. Busca la lección por `slug` dentro del mismo programa, usando el filtro `modulo.programa.documentId`.
4. Ordena módulos por `orden:asc` y lecciones por `orden:asc`.
5. Construye una lista plana de lecciones para navegación anterior/siguiente.

Esto garantiza que la URL canónica no depende del ID interno y que el reordenamiento editorial solo afecta el orden visual, no la identidad pública.

```mermaid
flowchart TD
Inicio(["Entrada /aula/{programa}/{leccion}"]) --> BuscarPrograma["Buscar programa por slug<br/>status published"]
BuscarPrograma --> ProgramaNulo{"¿Programa encontrado?"}
ProgramaNulo --> |No| RedirigirExplorar["Redirigir a /explorar o ficha del programa"]
ProgramaNulo --> |Sí| BuscarLeccion["Buscar lección por slug<br/>filtro modulo.programa.documentId"]
BuscarLeccion --> LeccionNula{"¿Lección encontrada?"}
LeccionNula --> |No| RedirigirPrograma["Redirigir a /p/{programa.slug}"]
LeccionNula --> |Sí| CargarMatricula["Cargar matrícula activa o completada"]
CargarMatricula --> CargarProgreso["Cargar progresos_lecciones por matrícula"]
CargarProgreso --> ConstruirLista["Construir lista plana de lecciones<br/>orden ascendente"]
ConstruirLista --> RenderizarAula["Renderizar módulo, lección y bloques"]
```

**Fuentes del diagrama**
- [aula/[programa]/[leccion].astro:27-136](file://src/pages/aula/[programa]/[leccion].astro#L27-L136)

**Fuentes de sección**
- [aula/[programa]/[leccion].astro:27-136](file://src/pages/aula/[programa]/[leccion].astro#L27-L136)
- [schema.json (programa):18-22](file://strapi/src/api/programa/content-types/programa/schema.json#L18-L22)
- [schema.json (leccion):18-27](file://strapi/src/api/leccion/content-types/leccion/schema.json#L18-L27)

### Aplicación del orden de módulo y lección

El orden se define en `modulo.orden` y `leccion.orden`. El aula carga módulos con `sort: ['orden:asc']` y lecciones con `sort: ['orden:asc']`. La lista plana se obtiene aplicando `flatMap` sobre los módulos, preservando el orden de Strapi. La navegación anterior/siguiente se calcula sobre esta lista plana usando el índice de la lección activa.

Reglas prácticas:

- El orden editorial controla la secuencia de aprendizaje.
- El slug canónico mantiene la estabilidad de la URL.
- Reordenar después de la matrícula no borra progreso; el progreso se liga a `leccion.documentId`.
- Si se elimina una lección, el progreso queda huérfano hasta limpieza o migración.

**Fuentes de sección**
- [aula/[programa]/[leccion].astro:27-38](file://src/pages/aula/[programa]/[leccion].astro#L27-L38)
- [aula/[programa]/[leccion].astro:145-149](file://src/pages/aula/[programa]/[leccion].astro#L145-L149)
- [schema.json (modulo):21-25](file://strapi/src/api/modulo/content-types/modulo/schema.json#L21-L25)
- [schema.json (leccion):23-27](file://strapi/src/api/leccion/content-types/leccion/schema.json#L23-L27)

### Navegación entre bloques y estado de la lección

Los bloques se definen en `leccion.bloques` como zona dinámica. El aula renderiza componentes específicos según `__component`: texto enriquecido, video externo, recurso descargable, checklist, quiz, campo de 10 pasos y referencia externa. Cada bloque interactúa con el estado local de la página:

- Checklist: claves compuestas por índice de bloque e índice de ítem.
- Quiz: preguntas, opciones, puntaje mínimo y retroalimentación.
- Entrega práctica: evidencia textual, archivo protegido, reflexión metacognitiva y rúbrica.

El botón “Marcar lección completada” envía la actualización a `aula/progreso.ts`.

```mermaid
sequenceDiagram
participant Usuario as "Estudiante"
participant Aula as "Aula Astro"
participant Progreso as "POST /api/aula/progreso"
participant Strapi as "Strapi"
participant XAPI as "XAPI"
Usuario->>Aula : Abre /aula/{programa}/{leccion}
Aula->>Strapi : Programa, módulos, lecciones, matrícula, progresos
Strapi-->>Aula : Datos curricular y progreso
Aula->>Usuario : Muestra bloques, checklist y quiz
Usuario->>Aula : Marca lección completada
Aula->>Progreso : matriculaDocumentId, leccionDocumentId, estado
Progreso->>Strapi : Guardar/actualizar progreso-leccion
Progreso->>Strapi : Recalcular progreso_pct y completar matrícula si aplica
Progreso->>XAPI : Emitir attempted/completed/diagnosed
Progreso-->>Aula : ok, progresoPct, completadas, totalLecciones
Aula->>Usuario : Actualiza barra de progreso y navegación
```

**Fuentes del diagrama**
- [aula/[programa]/[leccion].astro:779-793](file://src/pages/aula/[programa]/[leccion].astro#L779-L793)
- [aula/progreso.ts:37-136](file://src/pages/api/aula/progreso.ts#L37-L136)

**Fuentes de sección**
- [aula/[programa]/[leccion].astro:251-537](file://src/pages/aula/[programa]/[leccion].astro#L251-L537)
- [aula/[programa]/[leccion].astro:779-793](file://src/pages/aula/[programa]/[leccion].astro#L779-L793)
- [schema.json (leccion):57-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L57-L68)

### Cálculo de progreso por lección y por programa

El endpoint `aula/progreso.ts` implementa el cálculo central:

1. Valida sesión y cuerpo JSON.
2. Extrae `matriculaDocumentId`, `leccionDocumentId`, `estado`, `checklistMarcado` y `puntajeQuiz`.
3. Verifica que la matrícula pertenezca al estudiante y esté activa o completada.
4. Busca progreso existente por matrícula y lección.
5. Crea o actualiza `progresos_lecciones` con estado, checklist opcional, puntaje opcional y `completada_at` cuando corresponde.
6. Construye conjunto de IDs de lecciones del programa desde `matricula.programa.modulos.lecciones`.
7. Cuenta progresos con estado `completada` y calcula `progresoPct = min(100, round(completadas / max(totalLecciones, 1)))`.
8. Actualiza `matricula.progreso_pct`; si llega a 100 y no estaba completada, cambia estado a `completada` y registra `completada_at`.
9. Emite notificación de programa completado y evento XAPI con verbo adecuado.

Estados soportados:

- `no_iniciada`: valor por defecto en schema, pero el endpoint normaliza a `en_progreso` o `completada`.
- `en_progreso`: parcial, sin `completada_at`.
- `completada`: con `completada_at` y conteo hacia porcentaje.

Reinicio: el endpoint no expone reinicio explícito. Para reiniciar, el cliente debe enviar `estado: 'en_progreso'` y quitar `completada_at`; el porcentaje se recalculará restando esa lección del numerador.

```mermaid
flowchart TD
Entrada(["POST /api/aula/progreso"]) --> ValidarSesion["Validar sesión portal"]
ValidarSesion --> ParsearJSON["Parsear cuerpo JSON"]
ParsearJSON --> ValidarCampos["Validar matriculaDocumentId y leccionDocumentId"]
ValidarCampos --> ValidarMatricula["Verificar matrícula activa/completada y propiedad"]
ValidarMatricula --> BuscarProgreso["Buscar progreso-leccion existente"]
BuscarProgreso --> EscribirProgreso["Crear o actualizar progreso-leccion"]
EscribirProgreso --> ContarLecciones["Contar lecciones del programa desde modulos.lecciones"]
ContarLecciones --> ContarCompletadas["Contar progresos con estado completada"]
ContarCompletadas --> CalcularPorcentaje["progresoPct = min(100, round(completadas / total))"]
CalcularPorcentaje --> ActualizarMatricula["Actualizar progreso_pct y posible completada"]
ActualizarMatricula --> Notificar["Notificar programa completado si aplica"]
Notificar --> EmitirXAPI["Emitir evento XAPI"]
EmitirXAPI --> Respuesta(["ok, progresoPct, completadas, totalLecciones"])
```

**Fuentes del diagrama**
- [aula/progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

**Fuentes de sección**
- [aula/progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [schema.json (progreso-leccion):25-45](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L25-L45)

### Combinación de matrícula, progreso, lección activa y contexto de cohorte

`aula/asistente.ts` combina varios contextos:

- Sesión de estudiante.
- Biblioteca personal por identidad.
- Slugs autorizados por AccessGrant.
- Búsqueda en Qdrant filtrada por slugs autorizados.
- Telemetría de HA disponible en modo lectura.
- Título y slug de lección activa para contextualizar la respuesta.

Modos permitidos para estudiantes: `tutor_socratico` y `resistencia_calibrada`. Si no hay concesiones activas, devuelve error `no_active_access_grants`. La respuesta incluye citas, disponibilidad de Qdrant y telemetría.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Asistente as "POST /api/aula/asistente"
participant Biblioteca as "Mi biblioteca"
participant Qdrant as "Qdrant autorizado"
participant HA as "HA telemetría"
participant XAPI as "XAPI"
Estudiante->>Asistente : query, mode, recursoSlug, leccionSlug, leccionTitulo
Asistente->>Biblioteca : loadPersonalLibraryByIdentity
Biblioteca-->>Asistente : items y subjectKey
Asistente->>Qdrant : searchAuthorizedQdrantChunks
Qdrant-->>Asistente : hits, filterApplied, available
Asistente->>HA : fetchReadOnlyHaTelemetry
HA-->>Asistente : summaries, availability
Asistente->>XAPI : emitLearningEvent(diagnosed)
Asistente-->>Estudiante : assistant, qdrantAvailable, telemetry
```

**Fuentes del diagrama**
- [aula/asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)

**Fuentes de sección**
- [aula/asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)

### Versiones editoriales y efecto sobre progreso existente

Las lecciones tienen `draftAndPublish: true`. El aula primero carga `status: published`; si hay operador, intenta `draft` para vista previa. Esto implica:

- El progreso se guarda por `leccion.documentId`, no por versión editorial.
- Cambios editoriales en `titulo`, `slug`, `bloques` o `orden` no invalidan automáticamente el progreso existente.
- Si se cambia el `slug`, la URL canónica cambia y el slug antiguo ya no resuelve la lección.
- Si se elimina la lección, el progreso queda huérfano y el porcentaje puede desincronizarse hasta limpieza.

**Fuentes de sección**
- [aula/[programa]/[leccion].astro:40-81](file://src/pages/aula/[programa]/[leccion].astro#L40-L81)
- [schema.json (programa):10-12](file://strapi/src/api/programa/content-types/programa/schema.json#L10-L12)
- [schema.json (leccion):10-12](file://strapi/src/api/leccion/content-types/leccion/schema.json#L10-L12)

### Reglas de dependencia y casos límite

Casos límite documentados por el código:

| Caso | Comportamiento esperado | Acción recomendada |
|---|---|---|
| Lección eliminada | Progreso huérfano; `totalLecciones` disminuye; porcentaje puede subir artificialmente | Migrar o limpiar registros de `progresos_lecciones` por `leccion.documentId` |
| Reordenamiento posterior a matrícula | Orden visual cambia; progreso permanece ligado a `documentId` | No tocar slugs canónicos; usar `orden` para reorganizar |
| Cambio de versión editorial | Progreso persiste; vista publicada vs borrador depende de estado y rol | Publicar antes de inscribir; validar slugs antes de cambiar |
| Matrícula inactiva | Endpoint rechaza con 403 | Activar matrícula o completar programa |
| Slug inválido | Redirección a ficha del programa o explorar | Validar slugs en importación y migración |
| Puntaje fuera de rango | Se trunca a `[0, 100]` redondeado | Validar en cliente y servidor |
| JSON inválido | Error 400 | Enviar payload válido |

**Fuentes de sección**
- [aula/progreso.ts:20-35](file://src/pages/api/aula/progreso.ts#L20-L35)
- [aula/progreso.ts:37-47](file://src/pages/api/aula/progreso.ts#L37-L47)
- [aula/progreso.ts:92-103](file://src/pages/api/aula/progreso.ts#L92-L103)

## Análisis de dependencias

Las dependencias críticas son:

- `aula/[programa]/[leccion].astro` depende de Strapi para programa, módulos, lecciones, matrícula y progresos.
- `aula/progreso.ts` depende de Strapi para matrícula, progreso-leccion y notificaciones, además de XAPI.
- `aula/asistente.ts` depende de biblioteca personal, Qdrant autorizado, HA telemetría y XAPI.

```mermaid
graph LR
AstroAula["Aula Astro"] --> Strapi["Strapi"]
AstroAula --> UI["Interfaz de usuario"]
UI --> APIProgreso["API progreso"]
APIProgreso --> Strapi
APIProgreso --> XAPI["XAPI"]
UI --> APIAsistente["API asistente"]
APIAsistente --> Biblioteca["Biblioteca personal"]
APIAsistente --> Qdrant["Qdrant autorizado"]
APIAsistente --> HA["HA telemetría"]
APIAsistente --> XAPI
```

**Fuentes del diagrama**
- [aula/[programa]/[leccion].astro:27-128](file://src/pages/aula/[programa]/[leccion].astro#L27-L128)
- [aula/progreso.ts:37-136](file://src/pages/api/aula/progreso.ts#L37-L136)
- [aula/asistente.ts:58-129](file://src/pages/api/aula/asistente.ts#L58-L129)

**Fuentes de sección**
- [aula/[programa]/[leccion].astro:27-128](file://src/pages/aula/[programa]/[leccion].astro#L27-L128)
- [aula/progreso.ts:37-136](file://src/pages/api/aula/progreso.ts#L37-L136)
- [aula/asistente.ts:58-129](file://src/pages/api/aula/asistente.ts#L58-L129)

## Consideraciones de rendimiento

Para programas grandes:

- Limitar paginación en consultas de progresos. El endpoint usa `pageSize: 200` para contar completadas.
- Evitar populate excesivo en lecturas frecuentes; cargar solo campos necesarios.
- Usar índices en Strapi para filtros por `matricula.documentId` y `leccion.documentId`.
- Cachear resultados de programa y módulos en el lado del cliente cuando sea seguro.
- Desacoplar cálculos pesados del renderizado del aula; delegar porcentaje al backend.
- Monitorear latencia de Qdrant y HA en el asistente; degradar gracefully si están indisponibles.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

Errores comunes y respuestas esperadas:

| Escenario | Código | Mensaje típico | Resolución |
|---|---|---|---|
| Sin sesión | 401 | `No autorizado` | Iniciar sesión portal |
| JSON inválido | 400 | `JSON inválido` | Enviar payload JSON válido |
| Campos faltantes | 400 | `matriculaDocumentId y leccionDocumentId son requeridos` | Incluir ambos identificadores |
| Matrícula no pertenece | 403 | `Matrícula no pertenece al estudiante` | Verificar sesión y matrícula |
| Matrícula inactiva | 403 | `La matrícula no está activa` | Activar o completar matrícula |
| Modo no permitido | 403 | `mode_not_allowed_for_student` | Usar `tutor_socratico` o `resistencia_calibrada` |
| Sin concesiones | 403 | `no_active_access_grants` | Verificar AccessGrant vigente |
| Error genérico | 500 | `Error guardando progreso` | Revisar logs y validaciones |

**Fuentes de sección**
- [aula/progreso.ts:15-35](file://src/pages/api/aula/progreso.ts#L15-L35)
- [aula/progreso.ts:137-140](file://src/pages/api/aula/progreso.ts#L137-L140)
- [aula/asistente.ts:23-52](file://src/pages/api/aula/asistente.ts#L23-L52)
- [aula/asistente.ts:73-86](file://src/pages/api/aula/asistente.ts#L73-L86)

## Conclusión

La jerarquía curricular se basa en `programa → módulo → lección`, con slugs canónicos estables y órdenes editoriales flexibles. El progreso se calcula por lección y se proyecta al programa mediante porcentaje y estado de matrícula. El aula navega por bloques y combina matrícula, progreso y contexto de cohorte para ofrecer una experiencia personalizada. El asistente pedagógico filtra por concesiones y emite telemetría sin resolver entregas. Para mantener integridad, es esencial proteger slugs canónicos, limpiar progresos huérfanos tras eliminación de lecciones y aplicar reglas de orden sin alterar identidades públicas.

[Esta sección resume hallazgos sin analizar archivos específicos]

## Apéndices

### Ejemplos reales de payloads y respuestas

Payload típico para completar lección:

```json
{
  "matriculaDocumentId": "string",
  "leccionDocumentId": "string",
  "estado": "completada",
  "checklistMarcado": ["0:0", "0:1"],
  "puntajeQuiz": 85
}
```

Respuesta exitosa:

```json
{
  "ok": true,
  "progresoPct": 67,
  "completadas": 4,
  "totalLecciones": 6
}
```

Respuesta de error por matrícula inactiva:

```json
{
  "ok": false,
  "error": "La matrícula no está activa"
}
```

Respuesta de error por modo no permitido en asistente:

```json
{
  "ok": false,
  "code": "mode_not_allowed_for_student",
  "error": "Modo no permitido en el aula. Usa tutor_socratico o resistencia_calibrada."
}
```

**Fuentes de sección**
- [aula/progreso.ts:20-35](file://src/pages/api/aula/progreso.ts#L20-L35)
- [aula/progreso.ts:136-140](file://src/pages/api/aula/progreso.ts#L136-L140)
- [aula/asistente.ts:42-52](file://src/pages/api/aula/asistente.ts#L42-L52)

### Pseudocódigo de cálculo de progreso

```text
function calcularProgreso(matricula, leccion, estado, checklist, puntaje):
  if !validarSesion():
    return error 401

  if !validarPayload(matricula, leccion):
    return error 400

  matricula = obtenerMatricula(matricula)
  if !perteneceAEstudiante(matricula):
    return error 403

  if matricula.estado not in [activa, completada]:
    return error 403

  progresoExistente = buscarProgreso(matricula, leccion)
  guardarOActualizarProgreso(progresoExistente, estado, checklist, puntaje)

  totalLecciones = contarLeccionesDelPrograma(matricula.programa)
  completadas = contarProgresosCompletados(matricula)

  progresoPct = min(100, round(completadas / max(totalLecciones, 1)))

  if progresoPct >= 100 and matricula.estado != completada:
    matricula.estado = completada
    matricula.completada_at = ahora()

  actualizarMatricula(matricula, progresoPct)
  emitirNotificacionProgramaCompletado(matricula)
  emitirEventoXAPI(matricula, leccion, puntaje)

  return ok, progresoPct, completadas, totalLecciones
```

[Este pseudocódigo resume la lógica del endpoint y no reproduce código fuente]