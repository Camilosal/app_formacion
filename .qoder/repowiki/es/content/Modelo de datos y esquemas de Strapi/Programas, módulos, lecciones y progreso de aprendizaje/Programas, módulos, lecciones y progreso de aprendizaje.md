# Programas, módulos, lecciones y progreso de aprendizaje

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [cursos-studio-core.mjs](file://src/lib/cursos-studio-core.mjs)
- [lecciones.ts](file://src/pages/api/operacion/cursos/lecciones.ts)
- [modulos.ts](file://src/pages/api/operacion/cursos/modulos.ts)
- [programa.ts](file://src/pages/api/operacion/cursos/programa.ts)
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [asistente-cohorte.ts](file://src/pages/api/operacion/asistente-cohorte.ts)
- [curso-markdown-importer.mjs](file://src/lib/curso-markdown-importer.mjs)
- [importar-md.ts](file://src/pages/api/operacion/cursos/importar-md.ts)
- [public-programa-slug.ts](file://src/pages/api/public/programas/[slug].ts)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe el modelo pedagógico y de progresión del sistema de formación desde tres perspectivas complementarias:

- El modelo de datos en Strapi: `programa`, `modulo`, `leccion`, `progreso-leccion`, `matricula` y `edicion-cohorte`.
- Las operaciones del BFF Astro: creación, reordenamiento, importación desde Markdown, actualización de progreso y asistencia del cohorte.
- La experiencia del estudiante: navegación ordenada por módulo y lección, bloques consumibles, recursos descargables, quizzes, checklist y cálculo de porcentaje de avance.

El sistema se ejecuta como dos entornos separados: un BFF Astro 7 en servidor con adaptador Node y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Los cores de dominio viven en `src/lib` como módulos ESM `.mjs` con sus declaraciones TypeScript manuales `.d.mts`. No hay compilación intermedia para esos archivos.

## Estructura del proyecto

La parte curricular se organiza en capas claras:

| Capa | Responsabilidad | Ubicación principal |
|---|---|---|
| Modelo de dominio | Content types de Strapi | `strapi/src/api/*/content-types/*/schema.json` |
| Núcleo curricular | Validación, slugificación, reglas y reordenamiento | `src/lib/cursos-studio-core.mjs` |
| Importador pedagógico | Parser Markdown a módulos, lecciones y bloques | `src/lib/curso-markdown-importer.mjs` |
| Operaciones administrativas | Endpoints de curso, módulo, lección e importación | `src/pages/api/operacion/cursos/*` |
| Experiencia del aula | Actualización de progreso y recálculo | `src/pages/api/aula/progreso.ts` |
| Publicación canónica | Lectura pública por slug canónico | `src/pages/api/public/programas/[slug].ts` |

```mermaid
graph TB
strapi_programa["Strapi<br/>programa"]
strapi_modulo["Strapi<br/>modulo"]
strapi_leccion["Strapi<br/>leccion"]
strapi_progreso["Strapi<br/>progreso-leccion"]
strapi_matricula["Strapi<br/>matricula"]
strapi_edicion["Strapi<br/>edicion-cohorte"]
studio_core["Núcleo curricular<br/>cursos-studio-core.mjs"]
importer["Importador Markdown<br/>curso-markdown-importer.mjs"]
api_programa["API programa"]
api_modulo["API modulo"]
api_leccion["API leccion"]
api_import["API importar-md"]
api_progress["API progreso"]
public_slug["API pública por slug"]
studio_core --> api_programa
studio_core --> api_modulo
studio_core --> api_leccion
importer --> api_import
api_import --> strapi_modulo
api_import --> strapi_leccion
api_programa --> strapi_programa
api_modulo --> strapi_modulo
api_leccion --> strapi_leccion
api_progress --> strapi_progreso
api_progress --> strapi_matricula
public_slug --> strapi_programa
public_slug --> strapi_modulo
public_slug --> strapi_leccion
strapi_programa --> strapi_modulo
strapi_modulo --> strapi_leccion
strapi_matricula --> strapi_programa
strapi_matricula --> strapi_edicion
strapi_matricula --> strapi_progreso
```

**Fuentes del diagrama**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [public-programa-slug.ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)

**Fuentes de sección**
- [cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)
- [public-programa-slug.ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)

## Componentes principales

### Programa formativo

`programa` es la unidad curricular pública identificada por un slug canónico. Su esquema define título, slug derivado del título, descripción corta, descripción enriquecida, portada, marca, modalidad, nivel, nivel de acceso, precio, certificación y relaciones con módulos, ediciones, matrículas y recurso de conocimiento.

El slug canónico se valida en el núcleo curricular mediante una función que normaliza acentos, convierte a minúsculas, elimina caracteres no alfanuméricos y limita la longitud. La API pública expone el programa únicamente por su slug publicado, junto con sus ediciones activas y sus módulos ordenados.

Atributos clave:

| Atributo | Tipo | Significado pedagógico |
|---|---|---|
| `titulo` | cadena | Nombre visible del programa. |
| `slug` | identificador único | Ruta canónica pública. |
| `descripcion_corta` | texto | Resumen breve para vitrinas. |
| `descripcion` | texto enriquecido | Descripción editorial completa. |
| `modalidad` | enumeración | Microlección, curso asincrónico, taller presencial, cohorte híbrida o guía. |
| `nivel` | enumeración | Básico, intermedio, avanzado o todos. |
| `nivel_acceso` | enumeración | Nivel L0 a L5 que controla disponibilidad. |
| `certificable` | booleano | Indica si puede emitir certificado. |
| `horas_certificadas` | entero | Horas asociadas a certificación. |
| `modulos` | relación uno a muchos | Agrupación ordenada de lecciones. |
| `ediciones` | relación uno a muchos | Cohortes, talleres y fechas. |
| `matriculas` | relación uno a muchos | Inscripciones activas. |

**Fuentes de sección**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [cursos-studio-core.mjs:52-61](file://src/lib/cursos-studio-core.mjs#L52-L61)
- [public-programa-slug.ts:25-143](file://src/pages/api/public/programas/[slug].ts#L25-L143)

### Módulo temático

`modulo` es una agrupación temática dentro de un programa. Contiene título, descripción opcional, orden numérico y la relación inversa con las lecciones.

El orden es el mecanismo principal de navegación. Al crear un módulo sin orden explícito, la API calcula el siguiente valor a partir del último módulo existente en borrador. Al reordenar, se aplica un intercambio adyacente y luego se recalculan los órdenes consecutivos desde uno.

Reglas importantes:

- El título debe tener al menos dos caracteres.
- El orden mínimo es uno.
- La creación requiere `programaDocumentId`.
- La actualización no exige volver a enviar `programaDocumentId`.
- El reordenamiento opera sobre borradores y publica los cambios.

**Fuentes de sección**
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [cursos-studio-core.mjs:258-282](file://src/lib/cursos-studio-core.mjs#L258-L282)
- [modulos.ts:13-97](file://src/pages/api/operacion/cursos/modulos.ts#L13-L97)

### Lección consumible por el aula

`leccion` es la unidad de aprendizaje modular. Cada lección tiene título, slug canónico, orden, duración estimada, nivel de acceso, indicador de vista previa gratuita, referencia externa opcional, relación con su módulo y una zona dinámica de bloques.

Los bloques renderizables son:

| Bloque | Propósito pedagógico |
|---|---|
| Texto enriquecido | Contenido expositivo. |
| Video externo | Integración con proveedores externos. |
| Recurso descargable | Material privado o público vinculado. |
| Checklist | Lista verificable por el estudiante. |
| Quiz | Evaluación con puntaje. |
| Campo diez pasos | Actividad guiada estructurada. |
| Referencia externa | Enlace bibliográfico o institucional. |

Las reglas de dependencia entre módulo y lección son estrictas: la creación inicial requiere `moduloDocumentId`, mientras que la actualización permite modificar la lección sin obligar a reenviar ese identificador. Además, la API verifica colisiones de slug tanto en versiones publicadas como en borradores.

**Fuentes de sección**
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [cursos-studio-core.mjs:284-328](file://src/lib/cursos-studio-core.mjs#L284-L328)
- [lecciones.ts:13-132](file://src/pages/api/operacion/cursos/lecciones.ts#L13-L132)

### Progreso por estudiante y lección

`progreso-leccion` registra el avance individual por matrícula y lección. No usa borrador ni publicación porque representa evidencia de aprendizaje.

Estados permitidos:

| Estado | Significado |
|---|---|
| `no_iniciada` | Registro pendiente o inicializado sin actividad significativa. |
| `en_progreso` | El estudiante interactúa con la lección. |
| `completada` | Se alcanzó el criterio de finalización. |

Campos relevantes:

| Campo | Uso |
|---|---|
| `matricula` | Identifica al estudiante inscrito. |
| `leccion` | Identifica la lección consumida. |
| `estado` | Avance parcial o completo. |
| `checklist_marcado_json` | Items marcados por el estudiante. |
| `puntaje_quiz` | Puntaje entre cero y cien. |
| `tiempo_segundos` | Tiempo estimado de interacción. |
| `completada_at` | Marca temporal cuando se completa. |

**Fuentes de sección**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [progreso.ts:37-141](file://src/pages/api/aula/progreso.ts#L37-L141)

### Matrícula como eje de progreso

`matricula` conecta estudiante, programa, edición y progreso. Contiene código único, estado de inscripción, origen de activación, porcentaje de progreso, asistencia confirmada, token QR y relaciones con entregas, certificados y concesiones.

El campo `progreso_pct` se recalcula cada vez que se actualiza el progreso de una lección. Cuando alcanza cien por ciento y la matrícula aún no está completada, el endpoint actualiza el estado a `completada` y registra el tiempo de finalización.

**Fuentes de sección**
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)

### Edición y cohorte como contexto operativo

`edicion-cohorte` agrina fechas, cupos, instructores, ubicación, estado, tipo de evento, modalidad, requisitos de verificación, agenda, configuración de disponibilidad, notas logísticas y relaciones con ofertas, matrículas y concesiones.

El contexto `(subject_key, programa, edicion)` se materializa principalmente a través de:

- `matricula.programa`: identifica el programa formativo.
- `matricula.edicion`: identifica la cohorte o taller específico.
- `matricula.estudiante.subjectKey`: identifica al sujeto de aprendizaje.
- `programa.recurso_conocimiento` y `programa.marca`: permiten filtrar diagnósticos por marca o recurso autorizado.

El endpoint de asistente de cohorte filtra entregas y recursos según la marca del operador, aplica filtros opcionales por slug de programa y recurso, genera diagnósticos agrupados y, cuando está disponible Qdrant, construye una respuesta aumentada sin habilitar calificación automática.

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [asistente-cohorte.ts:11-94](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L94)

## Vista general de la arquitectura

```mermaid
classDiagram
class Programa {
+string titulo
+string slug
+string descripcion_corta
+string descripcion
+string modalidad
+string nivel
+string nivel_acceso
+boolean certificable
+integer horas_certificadas
+Modulo[] modulos
+EdicionCohorte[] ediciones
+Matricula[] matriculas
}
class Modulo {
+string titulo
+string descripcion
+integer orden
+Programa programa
+Leccion[] lecciones
}
class Leccion {
+string titulo
+string slug
+integer orden
+integer duracion_minutos
+string nivel_acceso
+boolean es_preview_gratis
+Modulo modulo
+Bloque[] bloques
}
class ProgresoLeccion {
+Matricula matricula
+Leccion leccion
+string estado
+json checklist_marcado_json
+integer puntaje_quiz
+integer tiempo_segundos
+datetime completada_at
}
class Matricula {
+string codigo
+Estudiante estudiante
+Programa programa
+EdicionCohorte edicion
+string estado
+integer progreso_pct
+datetime asistencia_confirmada_at
+ProgresoLeccion[] progresos
}
class EdicionCohorte {
+string codigo
+string titulo
+Programa programa
+datetime fecha_inicio
+datetime fecha_fin
+string estado
+string modalida
+Matricula[] matriculas
}
Programa "1" --> "*" Modulo : "contiene"
Modulo "1" --> "*" Leccion : "ordena"
Matricula "1" --> "*" ProgresoLeccion : "registra"
Matricula "1" --> "1" Programa : "inscribe"
Matricula "1" --> "0..1" EdicionCohorte : "vincula"
ProgresoLeccion "1" --> "1" Leccion : "avanza"
```

**Fuentes del diagrama**
- [schema.json:1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json:1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json:1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)

## Análisis detallado por componente

### Flujo de actualización de progreso

El flujo más crítico para la progresión comienza cuando el estudiante interactúa con una lección. El endpoint valida sesión, matrícula activa, existencia de progreso previo y luego actualiza o crea el registro de progreso. Después recalcula el porcentaje total y, si llega a cien por ciento, completa la matrícula y emite notificaciones y eventos de aprendizaje.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Aula as "API progreso"
participant Strapi as "Strapi"
participant Notificacion as "Notificación"
participant XAPI as "Evento de aprendizaje"
Estudiante->>Aula : POST actualizar progreso
Aula->>Aula : validar sesión y matrícula
Aula->>Strapi : obtener matrícula y programa
Strapi-->>Aula : matrícula con módulos y lecciones
Aula->>Strapi : buscar progreso existente
Strapi-->>Aula : progreso o vacío
Aula->>Strapi : crear o actualizar progreso
Strapi-->>Aula : registro guardado
Aula->>Strapi : contar lecciones completadas
Strapi-->>Aula : conteo total
Aula->>Strapi : actualizar progreso_pct y posible completada
Strapi-->>Aula : matrícula actualizada
Aula->>Notificacion : notificar programa completado
Aula->>XAPI : emitir evento attempted, completed o diagnosed
Aula-->>Estudiante : progresoPct y conteo
```

**Fuentes del diagrama**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

**Fuentes de sección**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

### Cálculo de progreso

El cálculo se basa en el número de lecciones únicas del programa y en cuántas tienen un registro de progreso con estado `completada`. El porcentaje se redondea hacia abajo y se limita a cien. Si la matrícula ya estaba completada, no se sobrescribe su estado ni su tiempo de finalización.

```mermaid
flowchart TD
Inicio(["Actualizar progreso de lección"]) --> ValidarSesion["Validar sesión y matrícula activa"]
ValidarSesion --> BuscarProgreso["Buscar progreso existente"]
BuscarProgreso --> GuardarProgreso["Crear o actualizar progreso"]
GuardarProgreso --> RecopilarLecciones["Recopilar todas las lecciones del programa"]
RecopilarLecciones --> ContarCompletadas["Contar registros con estado completada"]
ContarCompletadas --> CalcularPorcentaje["Dividir completadas entre total y multiplicar por cien"]
CalcularPorcentaje --> LimitarCien["Limitar resultado a cien por ciento"]
LimitarCien --> ActualizarMatricula["Actualizar progreso_pct"]
ActualizarMatricula --> Completada{"¿Porcentaje igual a cien?"}
Completada --> |Sí| MarcarCompletada["Marcar matrícula completada y registrar tiempo"]
Completada --> |No| Finalizar(["Finalizar"])
MarcarCompletada --> EmitirEventos["Notificar y emitir evento de aprendizaje"]
EmitirEventos --> Finalizar
```

**Fuentes del diagrama**
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)

**Fuentes de sección**
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)

### Reordenamiento de módulos y lecciones

El reordenamiento sigue el mismo patrón en módulos y lecciones:

1. Leer elementos actuales ordenados ascendentemente.
2. Encontrar el índice del elemento objetivo.
3. Calcular el índice de intercambio según dirección.
4. Mover el elemento en memoria.
5. Recalcular órdenes consecutivos desde uno.
6. Aplicar todas las actualizaciones en paralelo.

Si el elemento no existe o el intercambio sale del rango, la operación devuelve un conjunto vacío. Esto evita órdenes negativos, duplicados o saltos arbitrarios.

```mermaid
flowchart TD
Entrada(["Reorder recibido"]) --> LeerLista["Leer lista ordenada"]
LeerLista --> BuscarObjetivo["Buscar documento objetivo"]
BuscarObjetivo --> Existe{"¿Existe y tiene vecino válido?"}
Existe --> |No| Vacio["Devolver lista vacía"]
Existe --> |Sí| Intercambiar["Intercambiar posición"]
Intercambiar --> Recalcular["Recalcular orden consecutivo desde uno"]
Recalcular --> Actualizar["Aplicar actualizaciones en paralelo"]
Actualizar --> Resultado(["Declarar cantidad actualizada"])
```

**Fuentes del diagrama**
- [cursos-studio-core.mjs:330-354](file://src/lib/cursos-studio-core.mjs#L330-L354)
- [modulos.ts:63-82](file://src/pages/api/operacion/cursos/modulos.ts#L63-L82)
- [lecciones.ts:98-117](file://src/pages/api/operacion/cursos/lecciones.ts#L98-L117)

**Fuentes de sección**
- [cursos-studio-core.mjs:330-354](file://src/lib/cursos-studio-core.mjs#L330-L354)
- [modulos.ts:63-82](file://src/pages/api/operacion/cursos/modulos.ts#L63-L82)
- [lecciones.ts:98-117](file://src/pages/api/operacion/cursos/lecciones.ts#L98-L117)

### Importación desde Markdown

El importador transforma un archivo Markdown estructurado en módulos, lecciones y bloques. Reconoce encabezados `##` para módulos y `###` para lecciones. Dentro de cada lección reconoce:

- Texto continuo.
- Listas de comprobación.
- Bloques `:::quiz`.
- Videos externos.
- Referencias externas.

El parser valida títulos, extrae duración, detecta vistas previas gratuitas y normaliza bloques mediante el núcleo de construcción de bloques. Si no encuentra módulos o lecciones, devuelve error. Si algún bloque no pasa la validación, el error incluye módulo y lección afectados.

```mermaid
flowchart TD
Inicio(["Markdown recibido"]) --> Limpiar["Limpiar saltos de línea y espacios"]
Limpiar --> IterarLineas["Iterar líneas"]
IterarLineas --> DetectarModulo{"¿Encabezado de módulo?"}
DetectarModulo --> |Sí| CrearModulo["Crear módulo nuevo"]
DetectarModulo --> |No| DetectarLeccion{"¿Encabezado de lección?"}
DetectarLeccion --> |Sí| CrearLeccion["Crear lección y calcular slug"]
DetectarLeccion --> |No| ProcesarBloques["Procesar texto, checklist, video, referencia o quiz"]
ProcesarBloques --> ValidarBloques["Validar y normalizar bloques"]
ValidarBloques --> Exportar["Exportar módulos, lecciones y estadísticas"]
CrearModulo --> IterarLineas
CrearLeccion --> IterarLineas
```

**Fuentes del diagrama**
- [curso-markdown-importer.mjs:107-321](file://src/lib/curso-markdown-importer.mjs#L107-L321)

**Fuentes de sección**
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [importar-md.ts:31-147](file://src/pages/api/operacion/cursos/importar-md.ts#L31-L147)

### Relación entre programa, edición y cohorte

El contexto operativo combina tres ejes:

1. **Subject key**: identidad del estudiante o sujeto de aprendizaje.
2. **Programa**: unidad curricular pública con slug canónico.
3. **Edición**: cohortes, talleres o sesiones con fechas, cupos y estado.

La matrícula une estos ejes. Desde ella se accede a:

- El programa y sus módulos ordenados.
- La edición específica.
- Los progresos por lección.
- Las entregas prácticas.
- El certificado emitido.
- Las concesiones de acceso.

El asistente de cohorte utiliza esta estructura para filtrar entregas autorizadas por marca, aplicar filtros opcionales por slug de programa y recurso, generar diagnósticos y ofrecer respuestas aumentadas sin calificación automática.

**Fuentes de sección**
- [schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [asistente-cohorte.ts:11-94](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L94)

### Navegación canónica por slug

La ruta pública `/api/public/programas/[slug]` es el punto de entrada canónico para estudiantes y sistemas externos. Lee únicamente programas publicados, resuelve marca, ediciones activas y módulos ordenados. Las lecciones se incluyen con campos mínimos necesarios para la navegación: identificador, título, slug, orden, duración y bandera de vista previa.

La respuesta se almacena en caché Redis con revalidación estalada. Esto protege contra picos de lectura y mantiene coherencia editorial mediante la política de caché.

**Fuentes de sección**
- [public-programa-slug.ts:1-143](file://src/pages/api/public/programas/[slug].ts#L1-L143)

## Análisis de dependencias

```mermaid
graph LR
core["cursos-studio-core.mjs"]
importer["curso-markdown-importer.mjs"]
api_prog["programa.ts"]
api_mod["modulos.ts"]
api_lec["lecciones.ts"]
api_imp["importar-md.ts"]
api_pro["progreso.ts"]
api_asist["asistente-cohorte.ts"]
schema_p["schema programa"]
schema_m["schema modulo"]
schema_l["schema leccion"]
schema_pg["schema progreso-leccion"]
schema_mat["schema matricula"]
schema_ed["schema edicion-cohorte"]
core --> api_prog
core --> api_mod
core --> api_lec
importer --> api_imp
api_prog --> schema_p
api_mod --> schema_m
api_lec --> schema_l
api_imp --> schema_m
api_imp --> schema_l
api_pro --> schema_pg
api_pro --> schema_mat
api_asist --> schema_ed
api_asist --> schema_mat
```

**Fuentes del diagrama**
- [cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)
- [programa.ts:1-146](file://src/pages/api/operacion/cursos/programa.ts#L1-L146)
- [modulos.ts:1-97](file://src/pages/api/operacion/cursos/modulos.ts#L1-L97)
- [lecciones.ts:1-132](file://src/pages/api/operacion/cursos/lecciones.ts#L1-L132)
- [importar-md.ts:1-147](file://src/pages/api/operacion/cursos/importar-md.ts#L1-L147)
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)

**Fuentes de sección**
- [cursos-studio-core.mjs:1-436](file://src/lib/cursos-studio-core.mjs#L1-L436)
- [curso-markdown-importer.mjs:1-436](file://src/lib/curso-markdown-importer.mjs#L1-L436)

## Consideraciones de rendimiento

- El reordenamiento aplica múltiples actualizaciones en paralelo para reducir latencia de base de datos.
- El cálculo de progreso carga primero la matrícula con módulos y lecciones, luego cuenta progresos completados con paginación amplia.
- La consulta pública por slug usa caché Redis con revalidación estalada.
- El importador procesa línea por línea y valida bloques por lección antes de escribir.
- El asistente de cohorte realiza consultas paralelas de entregas y recursos y filtra localmente antes de consultar Qdrant.

Recomendaciones adicionales:

- Evitar reordenamientos masivos sin dry-run cuando el programa tenga cientos de lecciones.
- Monitorear el tamaño de `bloques` en lecciones grandes.
- Revisar la paginación de progresos si el número de lecciones crece significativamente.
- Separar lecturas públicas de escrituras operativas para proteger la ruta canónica.

[Esta sección ofrece orientación general y no analiza archivos específicos.]

## Guía de solución de problemas

### Slug duplicado al crear o actualizar

**Síntoma:** error 409 indicando que ya existe otra lección o programa con el mismo slug.

**Causa:** la búsqueda de propietario de slug revisa tanto versiones publicadas como borradores.

**Solución:** cambiar el slug manualmente o permitir que el sistema genere un sufijo único.

**Fuentes de sección**
- [lecciones.ts:13-30](file://src/pages/api/operacion/cursos/lecciones.ts#L13-L30)
- [lecciones.ts:66-74](file://src/pages/api/operacion/cursos/lecciones.ts#L66-L74)
- [programa.ts:16-33](file://src/pages/api/operacion/cursos/programa.ts#L16-L33)
- [programa.ts:123-127](file://src/pages/api/operacion/cursos/programa.ts#L123-L127)

### Reordenamiento sin cambios

**Síntoma:** la operación devuelve éxito pero `updated` es cero.

**Causa:** el elemento no existe o no hay vecino válido en la dirección solicitada.

**Solución:** verificar `moduloDocumentId`, `leccionDocumentId` o `programaDocumentId` y confirmar que la dirección es `up` o `down`.

**Fuentes de sección**
- [cursos-studio-core.mjs:330-354](file://src/lib/cursos-studio-core.mjs#L330-L354)
- [lecciones.ts:98-117](file://src/pages/api/operacion/cursos/lecciones.ts#L98-L117)
- [modulos.ts:63-82](file://src/pages/api/operacion/cursos/modulos.ts#L63-L82)

### Progreso no avanza o no completa la matrícula

**Síntoma:** `progreso_pct` no cambia o la matrícula no pasa a `completada`.

**Causas posibles:**

- Matrícula no activa o no completada.
- Progreso guardado con estado distinto a `completada`.
- Número de lecciones calculado desde `programa.modulos.lecciones`.
- Porcentaje limitado a cien por ciento.

**Solución:** verificar matrícula, estado, progreso por lección y conteo de lecciones.

**Fuentes de sección**
- [progreso.ts:37-47](file://src/pages/api/aula/progreso.ts#L37-L47)
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)

### Importación falla sin módulos o lecciones

**Síntoma:** error indicando que no se encontraron módulos o lecciones.

**Causa:** el Markdown no contiene encabezados `## Título del Módulo` y `### Título de Lección`.

**Solución:** usar la sintaxis exacta requerida y agregar al menos una lección por módulo.

**Fuentes de sección**
- [curso-markdown-importer.mjs:139-177](file://src/lib/curso-markdown-importer.mjs#L139-L177)
- [curso-markdown-importer.mjs:265-310](file://src/lib/curso-markdown-importer.mjs#L265-L310)

### Asistente de cohorte sin diagnóstico útil

**Síntoma:** respuesta válida pero sin información relevante.

**Causas posibles:**

- Operador sin marca autorizada.
- Filtro por `programaSlug` o `recursoSlug` demasiado restrictivo.
- Qdrant no disponible o bloqueado.
- Entregas fuera del alcance de la marca.

**Solución:** revisar autorización por marca, quitar filtros innecesarios y verificar disponibilidad de Qdrant.

**Fuentes de sección**
- [asistente-cohorte.ts:22-58](file://src/pages/api/operacion/asistente-cohorte.ts#L22-L58)
- [asistente-cohorte.ts:62-89](file://src/pages/api/operacion/asistente-cohorte.ts#L62-L89)

## Conclusión

El modelo pedagógico se apoya en una jerarquía clara: programa como unidad pública canónica, módulo como agrupación ordenada, lección como bloque consumible con bloques ricos, progreso como evidencia por estudiante y lección, matrícula como eje de avance y edición como contexto operativo de cohorte.

Las reglas más importantes son:

- El slug canónico protege rutas públicas y debe ser único entre borradores y publicaciones.
- El orden de módulo y lección determina la navegación.
- El progreso se calcula sobre lecciones completadas y actualiza la matrícula cuando alcanza cien por ciento.
- La importación desde Markdown requiere encabezados precisos y bloques válidos.
- El asistente de cohorte filtra por marca, programa y recurso antes de generar diagnósticos.

Este diseño separa claramente la producción curricular, la experiencia del estudiante y el contexto operativo, lo que facilita auditoría, escalado y evolución pedagógica sin romper la ruta canónica ni la integridad del progreso.

[Esta sección resume hallazgos y no analiza archivos específicos.]