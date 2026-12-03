# Content type progreso-leccion: avance por estudiante y lección

<cite>
**Archivos referenciados en este documento**
- [schema.json](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [progreso-leccion.ts](file://strapi/src/api/progreso-leccion/controllers/progreso-leccion.ts)
- [progreso-leccion.ts](file://strapi/src/api/progreso-leccion/services/progreso-leccion.ts)
- [progreso-leccion.ts](file://strapi/src/api/progreso-leccion/routes/progreso-leccion.ts)
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [matricula.ts](file://strapi/src/api/matricula/controllers/matricula.ts)
- [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts)
- [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
</cite>

## Tabla de contenidos

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el contenido](#estructura-del-proyecto-relacionada-con-el-contenido)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado del content type progreso-leccion](#análisis-detallado-del-content-type-progreso-leccion)
6. [Flujo de actualización desde el aula](#flujo-de-actualización-desde-el-aula)
7. [Cálculo de porcentaje, reinicio y estados](#cálculo-de-porcentaje-reinicio-y-estados)
8. [Relación con matrícula, concesión de acceso, proyecto de usuario, evento de aprendizaje y mi aprendizaje](#relación-con-matrícula-concesión-de-acceso-proyecto-de-usuario-evento-de-aprendizaje-y-mi-aprendizaje)
9. [Validaciones, índices esperados y rendimiento bajo carga](#validaciones-índices-esperados-y-rendimiento-bajo-carga)
10. [Errores comunes al actualizar progreso sin matrícula activa](#errores-comunes-al-actualizar-progreso-sin-matrícula-activa)
11. [Conclusión](#conclusión)

## Introducción

El content type `progreso-leccion` registra el avance de un estudiante por lección dentro de una matrícula. Es la fuente de verdad local para saber si una lección está sin iniciar, en progreso o completada, cuánto tiempo se invirtió, qué elementos del checklist están marcados y cuál fue el puntaje del quiz asociado.

Desde el punto de vista del sistema, no es solo un registro histórico. El endpoint del aula lo usa como entrada para recalcular el porcentaje de avance de la matrícula, decidir cuándo una matrícula pasa a completada, emitir eventos de aprendizaje xAPI y exponer esa información en Mi aprendizaje y en el Aula.

Los estados permitidos son:

| Estado | Significado |
|---|---|
| `no_iniciada` | No hay registro de avance para esa matrícula y lección. |
| `en_progreso` | El estudiante ha accedido o interactuado con la lección, pero no la ha marcado como completada. |
| `completada` | La lección se considera terminada; puede incluir puntaje de quiz y fecha de finalización. |

La documentación oficial del content type indica que almacena avance, checklist y puntaje de quiz por lección y matrícula. Esto confirma que el campo clave de relación es `matricula`, no un identificador suelto de estudiante.

**Fuentes de sección**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)

## Estructura del proyecto relacionada con el contenido

El contenido vive en Strapi como un content type de colección. Su esquema define las relaciones y campos persistentes. El controlador y el servicio usan los factories genéricos de Strapi, por lo que la lógica real de escritura, consulta y cálculo reside en el endpoint del BFF Astro en `src/pages/api/aula/progreso.ts`.

```mermaid
graph TB
A["Aula web<br/>Estudiante"] --> B["Endpoint /api/aula/progreso<br/>Astro BFF"]
B --> C["Strapi API<br/>progresos-lecciones"]
C --> D["Base de datos PostgreSQL"]
B --> E["Matrícula<br/>progreso_pct y estado"]
B --> F["Evento de aprendizaje<br/>xAPI"]
G["Mi aprendizaje<br/>/api/mi-aprendizaje/eventos"] --> F
H["Concesión de acceso<br/>creación de matrícula"] --> E
I["Controlador de matrícula<br/>activación por pago"] --> E
```

**Fuentes de diagrama**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [concesion-acceso.ts:520-560](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L520-L560)
- [matricula.ts:180-230](file://strapi/src/api/matricula/controllers/matricula.ts#L180-L230)

**Fuentes de sección**
- [progreso-leccion.ts:1-4](file://strapi/src/api/progreso-leccion/controllers/progreso-leccion.ts#L1-L4)
- [progreso-leccion.ts:1-4](file://strapi/src/api/progreso-leccion/services/progreso-leccion.ts#L1-L4)
- [progreso-leccion.ts:1-4](file://strapi/src/api/progreso-leccion/routes/progreso-leccion.ts#L1-L4)
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)

## Componentes principales

### Content type progreso-leccion

El content type es una colección sin draft/publish. Sus atributos más relevantes son:

| Campo | Tipo | Regla principal |
|---|---|---|
| `matricula` | Relación manyToOne a `api::matricula.matricula` | Identifica la matrícula única a la que pertenece el avance. |
| `leccion` | Relación manyToOne a `api::leccion.leccion` | Identifica la lección cuyo progreso se registra. |
| `estado` | Enumeración | Valores permitidos: `no_iniciada`, `en_progreso`, `completada`. Valor por defecto: `en_progreso`. |
| `checklist_marcado_json` | JSON | Metadato opcional del checklist de la lección. |
| `puntaje_quiz` | Entero | Valor entre 0 y 100. |
| `tiempo_segundos` | Entero | Tiempo invertido en segundos; valor por defecto 0 y mínimo 0. |
| `completada_at` | Fecha y hora | Se llena cuando el estado cambia a `completada`. |

La relación inversa existe en `matricula.progresos`, lo que permite consultar todos los progresos de una matrícula desde la matrícula misma.

**Fuentes de sección**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:63-87](file://strapi/src/api/matricula/content-types/matricula/schema.json#L63-L87)

### Controlador y servicio genéricos

El controlador y el servicio de `progreso-leccion` no sobrescriben comportamiento. Usan `createCoreController` y `createCoreService`, respectivamente. Por tanto, cualquier regla de negocio debe aplicarse antes de llegar a Strapi, principalmente en el endpoint `/api/aula/progreso`.

**Fuentes de sección**
- [progreso-leccion.ts:1-4](file://strapi/src/api/progreso-leccion/controllers/progreso-leccion.ts#L1-L4)
- [progreso-leccion.ts:1-4](file://strapi/src/api/progreso-leccion/services/progreso-leccion.ts#L1-L4)

### Endpoint del aula para actualizar progreso

El archivo `src/pages/api/aula/progreso.ts` es el responsable de:

1. Validar la sesión del portal.
2. Parsear y validar el cuerpo de la petición.
3. Verificar que la matrícula pertenece al estudiante autenticado.
4. Verificar que la matrícula está activa o completada.
5. Buscar un progreso existente por matrícula y lección.
6. Crear o actualizar el progreso.
7. Recalcular el porcentaje de avance de la matrícula.
8. Actualizar el estado de la matrícula a completada cuando el porcentaje alcanza 100.
9. Emitir un evento de aprendizaje xAPI.

Este flujo hace que `progreso-leccion` sea la fuente de verdad local, mientras que la matrícula mantiene el porcentaje agregado y el estado global del programa.

**Fuentes de sección**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)

## Vista general de la arquitectura

El flujo de progreso conecta tres capas:

- **BFF Astro**: valida identidad, autoriza sobre la matrícula y orquesta la operación.
- **Strapi**: persiste `progreso-leccion` y expone `matriculas`.
- **PostgreSQL**: almacena los registros y sus relaciones.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Aula as "Endpoint /api/aula/progreso"
participant Strapi as "Strapi API"
participant BD as "Base de datos PostgreSQL"
participant XAPI as "Evento de aprendizaje"
Estudiante->>Aula : "POST matriculaDocumentId, leccionDocumentId, estado, puntajeQuiz"
Aula->>Aula : "Validar sesión y cuerpo"
Aula->>Strapi : "Consultar matrícula"
Strapi->>BD : "Leer matrícula"
BD-->>Strapi : "Matrícula"
Strapi-->>Aula : "Matrícula"
Aula->>Aula : "Verificar propiedad y estado activo"
Aula->>Strapi : "Consultar progreso existente"
Strapi->>BD : "Buscar por matrícula y lección"
BD-->>Strapi : "Progreso existente o vacío"
Strapi-->>Aula : "Resultado"
Aula->>Strapi : "Crear o actualizar progreso-leccion"
Strapi->>BD : "Persistir progreso"
Aula->>Strapi : "Recalcular progreso_pct de matrícula"
Strapi->>BD : "Actualizar matrícula"
Aula->>XAPI : "emitLearningEvent"
XAPI-->>Aula : "Evento aceptado"
Aula-->>Estudiante : "ok, progresoPct, completadas, totalLecciones"
```

**Fuentes de diagrama**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

## Análisis detallado del content type progreso-leccion

### Modelo de datos

El modelo se centra en la pareja matrícula-lección. No hay un campo explícito `estudiante` en el schema de `progreso-leccion`; el estudiante se resuelve indirectamente a través de `matricula.estudiante`. Esta decisión reduce duplicación, pero obliga a que toda consulta por estudiante pase primero por la matrícula.

```mermaid
erDiagram
MATRICULA {
string codigo PK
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
LECCION {
string documentId
}
ESTUDIANTE {
string documentId
}
MATRICULA ||--o{ PROGRESO_LECCION : "tiene"
MATRICULA }o--|| ESTUDIANTE : "pertenece a"
PROGRESO_LECCION }o--|| LECCION : "registra avance en"
```

**Fuentes de diagrama**
- [schema.json:1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

### Campos obligatorios y opcionales

| Campo | Obligatorio | Tipo | Regla |
|---|---:|---|---|
| `matricula` | Sí | Relación | Debe existir y pertenecer al estudiante autenticado. |
| `leccion` | Sí | Relación | Debe existir dentro del programa de la matrícula. |
| `estado` | Implícito | Enum | `no_iniciada`, `en_progreso`, `completada`. |
| `checklist_marcado_json` | No | JSON | Metadato opcional del checklist. |
| `puntaje_quiz` | No | Entero | Entre 0 y 100. |
| `tiempo_segundos` | No | Entero | Mínimo 0. |
| `completada_at` | Condicional | Fecha y hora | Se asigna cuando el estado es `completada`. |

El endpoint del aula no acepta un campo llamado `estudiante`. Si un cliente necesita identificar al estudiante, debe enviar `matriculaDocumentId`, ya que ese es el identificador canónico usado por el endpoint.

**Fuentes de sección**
- [schema.json:13-46](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L13-L46)
- [progreso.ts:27-35](file://src/pages/api/aula/progreso.ts#L27-L35)

### Transición de estados

El endpoint del aula convierte el estado recibido en dos valores posibles:

- Si el cliente envía `en_progreso`, el estado queda `en_progreso`.
- Cualquier otro valor se trata como `completada`.

Esto significa que, según la implementación actual, no hay una ruta explícita desde `completada` a `en_progreso` en el endpoint público. Un reinicio conceptual requiere un cambio en el endpoint o un nuevo campo de metadatos que indique que el estudiante volvió a empezar.

```mermaid
stateDiagram-v2
[*] --> NoIniciada
NoIniciada --> EnProgreso : "Acceso inicial o intento"
EnProgreso --> Completada : "Lección terminada o puntaje registrado"
Completada --> EnProgreso : "No soportado directamente por el endpoint actual"
Completada --> NoIniciada : "Reinicio conceptual; requiere cambio de endpoint o metadatos"
```

**Fuentes de diagrama**
- [progreso.ts:29-35](file://src/pages/api/aula/progreso.ts#L29-L35)
- [schema.json:25-29](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L25-L29)

### Idempotencia

El endpoint implementa idempotencia lógica por pareja matrícula-lección:

1. Consulta un progreso existente con filtro por matrícula y lección.
2. Si existe, actualiza el registro.
3. Si no existe, crea uno nuevo.

Esto evita duplicar registros para la misma matrícula y lección. Sin embargo, la idempotencia no es estrictamente atómica a nivel de base de datos, porque la búsqueda y la escritura son dos operaciones separadas. Bajo alta concurrencia, podría haber condiciones de carrera si múltiples peticiones llegan simultáneamente antes de que la primera se haya escrito.

**Fuentes de sección**
- [progreso.ts:49-73](file://src/pages/api/aula/progreso.ts#L49-L73)

### Protección contra escritura cruzada entre cohortes

La protección principal ocurre en dos niveles:

- **Propiedad de matrícula**: el endpoint verifica que `matricula.estudiante.documentId` coincida con `session.estudianteDocumentId`.
- **Estado de matrícula**: el endpoint rechaza matrículas cuyo estado no sea `activa` ni `completada`.

Si la matrícula pertenece a otra cohorte o a otro estudiante, la respuesta es `403` con el mensaje de que la matrícula no pertenece al estudiante. Si la matrícula está expirada, revocada o en revisión, también se rechaza.

Esto protege contra escritura cruzada básica, pero no impide que un estudiante tenga varias matrículas activas del mismo programa o de programas diferentes. Cada matrícula genera su propio conjunto de progresos, por lo que la granularidad correcta es matrícula, no solo estudiante.

**Fuentes de sección**
- [progreso.ts:37-47](file://src/pages/api/aula/progreso.ts#L37-L47)

## Flujo de actualización desde el aula

El flujo comienza con una petición POST al endpoint del aula. El endpoint valida la sesión, parsea el JSON, extrae los identificadores y normaliza el estado.

```mermaid
flowchart TD
Inicio["Entrada POST /api/aula/progreso"] --> Sesion["Validar sesión del portal"]
Sesion --> SesionOk{"¿Sesión válida?"}
SesionOk --> |No| Error401["Devolver 401 No autorizado"]
SesionOk --> |Sí| Parsear["Parsear cuerpo JSON"]
Parsear --> ParseOk{"¿JSON válido?"}
ParseOk --> |No| Error400["Devolver 400 JSON inválido"]
ParseOk --> |Sí| Extraer["Extraer matriculaDocumentId y leccionDocumentId"]
Extraer --> CamposOk{"¿Ambos identificadores presentes?"}
CamposOk --> |No| ErrorCampos["Devolver 400 identificadores requeridos"]
CamposOk --> |Sí| ConsultarMatricula["Consultar matrícula con estudiante y programa"]
ConsultarMatricula --> Propiedad{"¿Matrícula pertenece al estudiante?"}
Propiedad --> |No| Error403Propiedad["Devolver 403 Matrícula no pertenece al estudiante"]
Propiedad --> |Sí| EstadoMatricula{"¿Estado activa o completada?"}
EstadoMatricula --> |No| Error403Estado["Devolver 403 Matrícula no activa"]
EstadoMatricula --> |Sí| BuscarProgreso["Buscar progreso por matrícula y lección"]
BuscarProgreso --> Existe{"¿Existe progreso?"}
Existe --> |Sí| Actualizar["Actualizar progreso"]
Existe --> |No| Crear["Crear progreso"]
Actualizar --> Recalcular["Recalcular porcentaje de matrícula"]
Crear --> Recalcular
Recalcular --> Completada{"¿Porcentaje 100 y matrícula no completada?"}
Completada --> |Sí| MarcarCompletada["Marcar matrícula completada y notificar"]
Completada --> |No| Emitir["Emitir evento de aprendizaje"]
MarcarCompletada --> Emitir
Emitir --> Respuesta["Devolver ok, progresoPct, completadas, totalLecciones"]
```

**Fuentes de diagrama**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

### Payload esperado

El endpoint espera un objeto JSON con estos campos:

| Campo | Tipo esperado | Uso |
|---|---|---|
| `matriculaDocumentId` | Cadena | Identificador de la matrícula. Obligatorio. |
| `leccionDocumentId` | Cadena | Identificador de la lección. Obligatorio. |
| `estado` | Cadena | `en_progreso` o cualquier otro valor interpretado como completado. |
| `checklistMarcado` | Arreglo opcional | Elementos marcados del checklist. |
| `puntajeQuiz` | Número opcional | Puntaje entre 0 y 100. |

Un ejemplo conceptual de payload es:

```json
{
  "matriculaDocumentId": "document-id-de-matricula",
  "leccionDocumentId": "document-id-de-leccion",
  "estado": "completada",
  "checklistMarcado": ["paso-1", "paso-2"],
  "puntajeQuiz": 85
}
```

El endpoint devuelve un objeto con `ok`, `progresoPct`, `completadas` y `totalLecciones`.

**Fuentes de sección**
- [progreso.ts:20-35](file://src/pages/api/aula/progreso.ts#L20-L35)
- [progreso.ts:136-137](file://src/pages/api/aula/progreso.ts#L136-L137)

### Consulta por estudiante y lección

No hay un endpoint dedicado de lectura de progreso en `src/pages/api/aula/progreso.ts`. La lectura se hace mediante la API pública de Strapi usando el filtro por matrícula y lección. Para obtener el progreso de un estudiante, el consumidor debe:

1. Obtener las matrículas del estudiante.
2. Filtrar por programa o cohorte.
3. Consultar `progresos-lecciones` con filtro por `matricula.documentId` y `leccion.documentId`.

Esta convención mantiene la privacidad implícita: el progreso siempre se vincula a una matrícula verificada, no a un identificador de estudiante libre.

**Fuentes de sección**
- [progreso.ts:49-55](file://src/pages/api/aula/progreso.ts#L49-L55)

## Cálculo de porcentaje, reinicio y estados

### Cálculo del porcentaje

El porcentaje se calcula dividiendo el número de lecciones completadas entre el número total de lecciones del programa de la matrícula. El código recorre `programa.modulos.lecciones` para construir el conjunto de todas las lecciones y luego cuenta cuántas tienen un progreso con estado `completada`.

```mermaid
flowchart TD
LeerPrograma["Leer modulos y lecciones de la matrícula"] --> Total["Construir conjunto de lecciones totales"]
Total --> ConsultarProgresos["Consultar progresos completados por matrícula"]
ConsultarProgresos --> Completados["Contar lecciones con estado completada"]
Completados --> Dividir["Dividir completadas entre totales"]
Dividir --> Redondear["Redondear y limitar a máximo 100"]
Redondear --> Guardar["Guardar progreso_pct en matrícula"]
```

**Fuentes de diagrama**
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)

### Reinicio

El content type no tiene un campo explícito de reinicio. El estado `no_iniciada` existe en el enum, pero el endpoint del aula no expone una ruta clara para volver a `no_iniciada` desde `completada`. Por tanto, un reinicio conceptual debe entenderse como:

- Eliminar o reemplazar el registro de progreso por matrícula y lección.
- O bien, usar un campo de metadatos para registrar que el estudiante inició un nuevo intento.
- O bien, modificar el endpoint para aceptar un campo `reinicio` o `nuevo_intento`.

Hasta que exista soporte explícito, el comportamiento observable es que una lección completada permanece completada tras nuevas actualizaciones.

**Fuentes de sección**
- [schema.json:25-29](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L25-L29)
- [progreso.ts:29-35](file://src/pages/api/aula/progreso.ts#L29-L35)

### Estados parciales, completados y reinicio

| Escenario | Comportamiento actual | Recomendación |
|---|---|---|
| Lección parcialmente completada | Estado `en_progreso` con checklist y tiempo opcional. | Mantener `en_progreso` mientras haya pasos pendientes. |
| Lección completada | Estado `completada` con `completada_at` y puntaje opcional. | Registrar puntaje solo cuando corresponda. |
| Reinicio | No soportado directamente por el endpoint. | Añadir campo de metadatos o nueva ruta explícita. |
| Reintentar después de completar | El registro existente se actualiza, no se borra automáticamente. | Documentar política de reintento en el contrato del endpoint. |

**Fuentes de sección**
- [progreso.ts:29-35](file://src/pages/api/aula/progreso.ts#L29-L35)
- [progreso.ts:58-73](file://src/pages/api/aula/progreso.ts#L58-L73)

## Relación con matrícula, concesión de acceso, proyecto de usuario, evento de aprendizaje y mi aprendizaje

### Matrícula

La matrícula es el eje central. Contiene:

- `codigo`, único.
- `estudiante`, relación manyToOne.
- `programa`, relación manyToOne.
- `edicion`, relación manyToOne a cohorte.
- `estado`, con valores como `pendiente_pago`, `activa`, `completada`, `expirada`, `revocada`, `en_revision`.
- `progreso_pct`, entero entre 0 y 100.
- `completada_at`, fecha de finalización.
- `progresos`, relación oneToMany a `progreso-leccion`.

Cuando el porcentaje llega a 100 y la matrícula no estaba completada, el endpoint del aula actualiza `progreso_pct`, establece `estado` como `completada` y guarda `completada_at`.

**Fuentes de sección**
- [schema.json:13-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L13-L108)
- [progreso.ts:98-103](file://src/pages/api/aula/progreso.ts#L98-L103)

### Concesión de acceso

La concesión de acceso puede crear o reactivar una matrícula cuando un estudiante adquiere acceso a un recurso. Cuando no existe matrícula, el controlador de concesión la crea con `estado: 'activa'` y `progreso_pct: 0`. Si ya existe y no está completada, la reactiva a `activa`.

Esto implica que el progreso inicial de una matrícula recién creada es cero, y que el primer progreso registrado por lección debe partir de ese estado activo.

**Fuentes de sección**
- [concesion-acceso.ts:520-560](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L520-L560)

### Proyecto de usuario

El proyecto de usuario es un dominio separado. No aparece como campo en `progreso-leccion`, pero sí forma parte del tipo de objeto xAPI permitido. Los eventos de aprendizaje pueden referenciar `proyecto-usuario` como `object_type`, mientras que el progreso de lección se enfoca en `leccion`.

**Fuentes de sección**
- [kh-xapi-core.mjs:29-38](file://src/lib/kh-xapi-core.mjs#L29-L38)

### Evento de aprendizaje

El endpoint del aula emite un evento xAPI con:

- `actorSubjectKey`: clave del actor.
- `verb`: `diagnosed` si hay puntaje, `completed` si la lección está completada, o `attempted` en otros casos.
- `objectType`: `leccion`.
- `objectId`: identificador de la lección.
- `channel`: `aula_web`.
- `result`: incluye `progresoPct`, `estado` y, si aplica, `quizScore`.

El módulo xAPI valida verbos, tipos de objeto y canales permitidos, y sanitiza el resultado para evitar propagar datos personales sensibles.

**Fuentes de sección**
- [progreso.ts:120-134](file://src/pages/api/aula/progreso.ts#L120-L134)
- [kh-xapi-core.mjs:3-14](file://src/lib/kh-xapi-core.mjs#L3-L14)
- [kh-xapi-core.mjs:62-130](file://src/lib/kh-xapi-core.mjs#L62-L130)

### Mi aprendizaje

El endpoint `src/pages/api/mi-aprendizaje/eventos.ts` expone los eventos de aprendizaje asociados al estudiante autenticado. Filtra por `actor_subject_key` y ordena por `occurred_at` descendente. Devuelve una lista previsualizada de sentencias xAPI.

Esto conecta `progreso-leccion` con la experiencia de Mi aprendizaje: cada avance registrado en el aula produce un evento que luego puede consultarse desde Mi aprendizaje.

**Fuentes de sección**
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)

## Validaciones, índices esperados y rendimiento bajo carga

### Validaciones aplicadas

| Validación | Ubicación | Mensaje o efecto |
|---|---|---|
| Sesión del portal | Endpoint del aula | `401 No autorizado` si no hay sesión. |
| Cuerpo JSON | Endpoint del aula | `400 JSON inválido`. |
| Identificadores requeridos | Endpoint del aula | `400 matriculaDocumentId y leccionDocumentId son requeridos`. |
| Propiedad de matrícula | Endpoint del aula | `403 Matrícula no pertenece al estudiante`. |
| Estado de matrícula | Endpoint del aula | `403 La matrícula no está activa`. |
| Rango de puntaje | Endpoint del aula | Se trunca entre 0 y 100. |
| Verbos y objetos xAPI | Módulo xAPI | Error si verbo u objeto no están permitidos. |

**Fuentes de sección**
- [progreso.ts:15-47](file://src/pages/api/aula/progreso.ts#L15-L47)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)

### Índices esperados

Para que las consultas funcionen eficientemente, la base de datos debería tener índices compuestos que cubran los filtros usados por el endpoint:

| Filtro | Índice recomendado |
|---|---|
| `progresos_lecciones.matricula` | Índice simple o compuesto con `leccion`. |
| `progresos_lecciones.leccion` | Índice simple. |
| `progresos_lecciones.matricula + leccion` | Índice compuesto para búsqueda única por matrícula y lección. |
| `progresos_lecciones.matricula + estado` | Índice compuesto para conteo de completadas por matrícula. |
| `matriculas.estudiante` | Índice simple para consultas por estudiante. |
| `matriculas.programa` | Índice simple para filtrado por programa. |
| `matriculas.edicion` | Índice simple para filtrado por cohorte. |
| `matriculas.estado` | Índice simple para validación rápida de estado activo. |

Sin estos índices, las consultas de progreso por matrícula y lección, así como el recuento de lecciones completadas, podrían escalar linealmente con el número de registros.

**Fuentes de sección**
- [progreso.ts:49-90](file://src/pages/api/aula/progreso.ts#L49-L90)

### Rendimiento bajo carga

El endpoint realiza varias llamadas a Strapi:

1. Una lectura de matrícula con populate de estudiante y programa.
2. Una búsqueda de progreso existente.
3. Una creación o actualización de progreso.
4. Una búsqueda de todos los progresos completados de la matrícula.
5. Una actualización de matrícula.
6. Posible notificación de programa completado.
7. Emisión de evento xAPI.

Bajo carga alta, esto puede generar latencia acumulada. Las optimizaciones recomendadas son:

- Indexar correctamente las columnas usadas en filtros.
- Evitar populate excesivo en lecturas repetitivas.
- Considerar caché de solo lectura para el catálogo de lecciones del programa.
- Asincronizar la notificación y el evento xAPI cuando sea posible.
- Limitar el tamaño de página de progresos completados si crece mucho.
- Monitorear tiempos de respuesta del endpoint y errores de base de datos.

**Fuentes de sección**
- [progreso.ts:37-134](file://src/pages/api/aula/progreso.ts#L37-L134)

## Errores comunes al actualizar progreso sin matrícula activa

| Error | Causa probable | Resolución |
|---|---|---|
| `401 No autorizado` | Falta cookie de sesión o token inválido. | Iniciar sesión por el flujo del portal antes de llamar al endpoint. |
| `400 JSON inválido` | El cuerpo no es JSON válido. | Enviar un objeto JSON con las claves esperadas. |
| `400 matriculaDocumentId y leccionDocumentId son requeridos` | Faltan identificadores. | Enviar ambos identificadores como cadenas. |
| `403 Matrícula no pertenece al estudiante` | La matrícula pertenece a otro estudiante. | Usar la matrícula asociada a la sesión actual. |
| `403 La matrícula no está activa` | La matrícula está expirada, revocada o en revisión. | Reactivar la matrícula o esperar que quede activa por concesión o pago. |
| Progreso no refleja avance | No se llamó al endpoint o la matrícula no está activa. | Llamar a `/api/aula/progreso` con matrícula activa. |
| Porcentaje no sube | Lección no marcada como completada o no incluida en `programa.modulos.lecciones`. | Verificar estructura del programa y estado del progreso. |
| Matrícula no completa al 100 % | El programa no expone lecciones en `programa.modulos.lecciones`. | Corregir la estructura del programa o el populate usado. |

El error más frecuente en producción suele ser intentar actualizar progreso con una matrícula expirada o revocada. En ese caso, la concesión de acceso o el controlador de matrícula deben reactivar la matrícula antes de permitir nuevos progresos.

**Fuentes de sección**
- [progreso.ts:15-47](file://src/pages/api/aula/progreso.ts#L15-L47)
- [concesion-acceso.ts:520-560](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L520-L560)
- [matricula.ts:180-230](file://strapi/src/api/matricula/controllers/matricula.ts#L180-L230)

## Conclusión

El content type `progreso-leccion` es el registro granular de avance por estudiante y lección. Su diseño correcto depende de la matrícula como entidad propietaria del progreso, no de un identificador suelto de estudiante. El endpoint del aula actúa como capa de orquestación: valida identidad, protege contra escritura cruzada, actualiza o crea el progreso, recalcula el porcentaje de la matrícula, marca la matrícula como completada cuando corresponde y emite un evento de aprendizaje.

Las limitaciones actuales más importantes son:

- El reinicio no está explícitamente soportado por el endpoint público.
- La idempotencia es lógica, no atómica a nivel de base de datos.
- La protección contra escritura cruzada se basa en matrícula y estado, no en un bloqueo explícito por cohorte.
- El rendimiento depende fuertemente de índices compuestos en `matricula`, `leccion` y `estado`.

Para mantener `progreso-leccion` como fuente de verdad confiable, los consumidores deben respetar el contrato del endpoint, usar la matrícula como clave primaria de contexto y tratar el porcentaje como un valor derivado que se recalcula tras cada actualización significativa.

[No se requieren fuentes aquí porque esta sección resume hallazgos sin analizar archivos específicos adicionales]