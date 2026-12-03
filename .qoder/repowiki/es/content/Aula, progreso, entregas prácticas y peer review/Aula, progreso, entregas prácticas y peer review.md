# Aula, progreso, entregas prácticas y peer review

<cite>
**Archivos referenciados en este documento**
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [asistente.ts](file://src/pages/api/aula/asistente.ts)
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [strapi.ts](file://src/lib/strapi.ts)
- [notificar.ts](file://src/lib/notificar.ts)
- [schema.json (programa)](file://strapi/src/api/programa/content-types/programa/schema.json)
- [schema.json (modulo)](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [schema.json (leccion)](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [schema.json (progreso-leccion)](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json (entrega-practica)](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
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

Este documento explica cómo el aula virtual registra avance, gestiona entregas prácticas y permite revisión entre pares. El sistema está compuesto por dos entornos separados: un BFF Astro que expone las rutas `src/pages/api/aula/*` y un Strapi 5 que persiste las entidades pedagógicas. Las entidades clave son programa, módulo, lección, progreso-lección y entrega-practica; además, las lecciones contienen bloques y las entregas se vinculan a ediciones mediante matrícula.

El flujo principal es:

- El estudiante actualiza su progreso por lección.
- El sistema recalcula el porcentaje de avance del programa.
- El estudiante envía evidencia textual o un archivo privado.
- La entrega queda pendiente hasta evaluación instructor o revisión entre pares.
- Los compañeros revisan entregas compartibles y registran puntuaciones según rúbrica.
- Cada acción relevante se emite como evento XAPI y notificación de formación.

## Estructura del proyecto

Las rutas del aula viven en `src/pages/api/aula`. Cada archivo expone métodos HTTP y orquesta validación, acceso, escritura en Strapi, almacenamiento privado y telemetría.

```mermaid
graph TB
Navegador["Navegador<br/>Estudiante"] --> BFF["BFF Astro<br/>Rutas /api/aula/*"]
BFF --> Strapi["Strapi 5<br/>Colecciones"]
BFF --> Privado["Almacenamiento privado<br/>PRIVATE_FILES_DIR"]
BFF --> Notificaciones["Notificaciones<br/>Webhook n8n"]
BFF --> XAPI["Telemetría XAPI<br/>emitLearningEvent"]
subgraph "Entidades Strapi"
Programa["Programa"]
Modulo["Módulo"]
Leccion["Lección"]
Progreso["Progreso-lección"]
Entrega["Entrega-practica"]
end
Programa --> Modulo
Modulo --> Leccion
Programa --> Matricula["Matrícula"]
Matricula --> Progreso
Matricula --> Entrega
Leccion --> Bloques["Bloques<br/>Dynamic Zone"]
Entrega --> Revisiones["Revisiones pares<br/>JSON"]
```

**Fuentes del diagrama**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [strapi.ts:1-213](file://src/lib/strapi.ts#L1-L213)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json (modulo):1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json (leccion):1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

**Fuentes de sección**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)

## Componentes principales

| Componente | Responsabilidad | Estado o respuesta clave |
|---|---|---|
| `POST /api/aula/progreso` | Actualizar progreso de lección, recalcular porcentaje y emitir eventos | `{ ok, progresoPct, completadas, totalLecciones }` |
| `POST /api/aula/asistente` | Consulta socrática con RAG autorizado | `{ ok, assistant, qdrantAvailable, telemetry }` |
| `POST /api/aula/entregas` | Validar, guardar evidencia y archivo privado | `{ ok, entrega }` |
| `GET /api/aula/peer-review` | Listar entregas de pares aptas para revisión | `{ ok, entregasPares }` |
| `POST /api/aula/peer-review` | Registrar revisión entre pares | `{ ok, entregaDocumentId, review, totalPeerReviews }` |

**Fuentes de sección**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [peer-review.ts:16-169](file://src/pages/api/aula/peer-review.ts#L16-L169)

## Vista general de la arquitectura

El BFF actúa como capa de seguridad, validación y orquestación. No debe confundirse con Strapi; cada servicio tiene despliegue propio.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant BFF as "BFF Astro"
participant Strapi as "Strapi"
participant FS as "Almacenamiento privado"
participant Webhook as "Notificaciones"
participant XAPI as "XAPI"
Estudiante->>BFF : POST /api/aula/entregas
BFF->>BFF : Autenticar sesión
BFF->>Strapi : Consultar matrícula y programa
Strapi-->>BFF : Matrícula activa
BFF->>BFF : Validar payload y campos pedagógicos
BFF->>Strapi : Crear o actualizar entrega-practica
alt Archivo adjunto
BFF->>FS : Escribir archivo privado
FS-->>BFF : Ruta privada, SHA-256
BFF->>Strapi : Actualizar metadatos privados
end
BFF->>Webhook : Notificar entrega.enviada
BFF->>XAPI : Emitir submitted_artifact o logged_error
BFF-->>Estudiante : { ok, entrega }
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [strapi.ts:66-136](file://src/lib/strapi.ts#L66-L136)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)
- [notificar.ts:12-26](file://src/lib/notificar.ts#L12-L26)

## Análisis detallado por componente

### Entidad programa

Programa agrupa módulos, ediciones y matrículas. Define modalidad, nivel de acceso, reglas de certificación y relación con recursos de conocimiento.

```mermaid
erDiagram
PROGRAMA {
string titulo
uid slug
enum modalidad
enum nivel_acceso
boolean certificable
json reglas_certificado_json
}
MODULO {
string titulo
integer orden
}
LECCION {
string titulo
uid slug
integer orden
integer duracion_minutos
enum nivel_acceso
dynamiczone bloques
}
MATRICULA {
string estado
string codigo
integer progreso_pct
datetime completada_at
}
PROGRESO_LECCION {
enum estado
json checklist_marcado_json
integer puntaje_quiz
integer tiempo_segundos
datetime completada_at
}
ENTREGA_PRACTICA {
enum origen
text evidencia_texto
enum privacidad
enum estado_revision
json rubrica_evaluacion_json
json revisiones_pares_json
}
PROGRAMA ||--o{ MODULO : contiene
MODULO ||--o{ LECCION : agrupa
PROGRAMA ||--o{ MATRICULA : matricula
MATRICULA ||--o{ PROGRESO_LECCION : avanza
MATRICULA ||--o{ ENTREGA_PRACTICA : entrega
LECCION ||--o{ PROGRESO_LECCION : completa
```

**Fuentes del diagrama**
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json (modulo):1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json (leccion):1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

**Fuentes de sección**
- [schema.json (programa):1-140](file://strapi/src/api/programa/content-types/programa/schema.json#L1-L140)
- [schema.json (modulo):1-40](file://strapi/src/api/modulo/content-types/modulo/schema.json#L1-L40)
- [schema.json (leccion):1-71](file://strapi/src/api/leccion/content-types/leccion/schema.json#L1-L71)

### Entidad progreso-lección

Progreso-lección registra avance por matrícula y lección. El endpoint acepta `estado`, `checklistMarcado` y `puntajeQuiz`. Si la lección se completa, se marca `completada_at` y se recalcula el porcentaje del programa.

#### Flujo de actualización de progreso

```mermaid
flowchart TD
Inicio["Entrada POST /api/aula/progreso"] --> Auth["Validar sesión portal"]
Auth --> Parse["Parsear JSON"]
Parse --> Campos{"matriculaDocumentId y leccionDocumentId válidos?"}
Campos --> |No| Error400["Devolver error 400"]
Campos --> |Sí| LeerMatricula["Consultar matrícula y programa"]
LeerMatricula --> Permiso{"Matrícula pertenece al estudiante y está activa?"}
Permiso --> |No| Error403["Devolver error 403"]
Permiso --> BuscarProg["Buscar progreso existente"]
BuscarProg --> Guardar["Crear o actualizar progreso-lección"]
Guardar --> Recalcular["Recalcular progresoPct"]
Recalcular --> Completar{"progresoPct >= 100 y matrícula no completada?"}
Completar --> |Sí| ActualizarMatricula["Actualizar matrícula completada"]
Completar --> |No| Saltar["Continuar sin cambiar matrícula"]
ActualizarMatricula --> Notificar["Enviar notificación programa.completado"]
Saltar --> Telemetria["Emitir evento XAPI"]
Notificar --> Telemetria
Telemetria --> Respuesta["Devolver ok, progresoPct, completadas, totalLecciones"]
Error400 --> Fin["Fin"]
Error403 --> Fin
Respuesta --> Fin
```

**Fuentes del diagrama**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [strapi.ts:66-136](file://src/lib/strapi.ts#L66-L136)
- [notificar.ts:12-26](file://src/lib/notificar.ts#L12-L26)

**Fuentes de sección**
- [progreso.ts:27-136](file://src/pages/api/aula/progreso.ts#L27-L136)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)

#### Payload esperado por progreso

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---:|---|
| `matriculaDocumentId` | `string` | Sí | Identifica la matrícula activa. |
| `leccionDocumentId` | `string` | Sí | Identifica la lección dentro del programa. |
| `estado` | `string` | No | Solo `en_progreso` se respeta; cualquier otro valor se normaliza a `completada`. |
| `checklistMarcado` | `array` | No | Se guarda como `checklist_marcado_json`. |
| `puntajeQuiz` | `number` | No | Se trunca entre 0 y 100 y redondea. |

#### Respuesta esperada

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | `boolean` | Indica éxito. |
| `progresoPct` | `number` | Porcentaje calculado sobre lecciones completadas. |
| `completadas` | `number` | Cantidad de lecciones con estado `completada`. |
| `totalLecciones` | `number` | Total de lecciones encontradas en los módulos del programa. |

**Fuentes de sección**
- [progreso.ts:20-35](file://src/pages/api/aula/progreso.ts#L20-L35)
- [progreso.ts:57-103](file://src/pages/api/aula/progreso.ts#L57-L103)
- [progreso.ts:120-136](file://src/pages/api/aula/progreso.ts#L120-L136)

### Entidad entrega-practica

La entrega práctica almacena evidencia textual, referencia externa, reflexión metacognitiva, error observado EMT, archivo privado y estado de revisión.

#### Validación de archivos y contenido

`validateEntregaPayload` rechaza:

- Referencia externa que no sea URL válida o ruta interna.
- Archivos mayores a 10 MB.
- Formatos MIME o extensiones no permitidos.
- Cuerpo vacío cuando no hay archivo ni referencia.

#### Flujo de envío de evidencia

```mermaid
flowchart TD
Entrada["POST /api/aula/entregas"] --> Sesion["Validar sesión"]
Sesion --> Parsear["Leer multipart o JSON"]
Parsear --> Campos{"matriculaDocumentId y leccionDocumentId presentes?"}
Campos --> |No| Err400["Error 400 formato inválido"]
Campos --> |Sí| Validar["validateEntregaPayload"]
Validar --> VOk{"¿Payload válido?"}
VOk --> |No| Err400b["Error 400 mensaje de validación"]
VOk --> |Sí| LeerMat["Consultar matrícula y programa"]
LeerMat --> Permiso{"Matrícula activa y pertenece al estudiante?"}
Permiso --> |No| Err403["Error 403"]
Permiso --> Pedagogico["validateEntregaPedagogicaFields"]
Pedagogico --> POk{"¿Campos pedagógicos válidos?"}
POk --> |No| Err400c["Error 400 mensaje pedagógico"]
POk --> |Sí| Existente["Buscar entrega previa aprobada"]
Existente --> Aprobada{"¿Ya aprobada?"}
Aprobada --> |Sí| Err409["Error 409 ya aprobada"]
Aprobada --> |No| Persistir["Crear o actualizar entrega-practica"]
Persistir --> Archivo{"¿Archivo presente?"}
Archivo --> |Sí| EscribirPrivado["writePrivateEvidenciaFile"]
EscribirPrivado --> ActualizarMeta["Actualizar ruta, nombre, mime y sha256"]
Archivo --> |No| Notificar
ActualizarMeta --> Notificar["notificarEventoFormacion entrega.enviada"]
Notificar --> XAPI["emitLearningEvent submitted_artifact o logged_error"]
XAPI --> Respuesta["Devolver entrega documentId, estado y archivoUrl"]
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [kh-competencias-rubrica.mjs:242-260](file://src/lib/kh-competencias-rubrica.mjs#L242-L260)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

**Fuentes de sección**
- [entregas.ts:31-70](file://src/pages/api/aula/entregas.ts#L31-L70)
- [entregas.ts:72-131](file://src/pages/api/aula/entregas.ts#L72-L131)
- [entregas.ts:140-218](file://src/pages/api/aula/entregas.ts#L140-L218)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)

#### Payload esperado por entregas

| Campo | Origen | Tipo | Obligatorio | Observación |
|---|---|---|---:|---|
| `matriculaDocumentId` | JSON o formulario | `string` | Sí | Debe pertenecer al estudiante autenticado. |
| `leccionDocumentId` | JSON o formulario | `string` | Sí | Identifica la lección objetivo. |
| `evidenciaTexto` | JSON o formulario | `string` | Condicional | Mínimo 10 caracteres si no hay archivo ni referencia. |
| `externalPracticeRef` | JSON o formulario | `string` | No | Debe ser URL válida o ruta interna. |
| `reflexionMetacognitiva` | JSON o formulario | `string` | Condicional | Mínimo 15 caracteres si el programa lo requiere. |
| `errorObservadoEmt` | JSON o formulario | `string` | No | Activa el verbo `logged_error` en XAPI. |
| `archivo` | Formulario | `File` | No | Máximo 10 MB y tipos permitidos. |

#### Respuesta esperada

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | `boolean` | Indica éxito. |
| `entrega.documentId` | `string` | Identificador de la entrega creada o actualizada. |
| `entrega.estado_revision` | `string` | Siempre `pendiente` tras envío. |
| `entrega.privacidad` | `string` | Valor por defecto `privada_titular`. |
| `entrega.archivoUrl` | `string \| null` | Ruta `/api/evidencias/{id}/archivo` cuando existe evidencia privada o legado. |
| `entrega.archivoNombre` | `string \| null` | Nombre visible del archivo asociado. |

**Fuentes de sección**
- [entregas.ts:23-54](file://src/pages/api/aula/entregas.ts#L23-L54)
- [entregas.ts:108-165](file://src/pages/api/aula/entregas.ts#L108-L165)
- [entregas.ts:204-218](file://src/pages/api/aula/entregas.ts#L204-L218)

### Revisión entre pares

`GET` lista entregas de otros participantes del mismo programa que tengan privacidad compartible o publicable. `POST` valida identidad, matrícula, comentario mínimo y rúbrica de cuatro niveles.

#### Diagrama de clase de revisión entre pares

```mermaid
classDiagram
class EvaluadorEntrePares {
+entrega
+reviewerSubjectKey
+reviewerNombre
+reviewerMatriculas
+rubricaScores
+comentario
+validatePeerReviewSubmission() Resultado
}
class RubricaCuatroNiveles {
+evaluateFourLevelRubric(input, options) Evaluacion
+RUBRIC_DIMENSIONS
+RUBRIC_LEVELS
}
class PortafolioCore {
+isEntregaPublicPortfolioEligible(entrega) boolean
+validatePeerReviewSubmission(...)
}
class EntregaPractica {
+documentId
+matricula
+leccion
+privacidad
+revisiones_pares_json
+rubrica_evaluacion_json
}
PortafolioCore --> RubricaCuatroNiveles : "evalúa scores"
PortafolioCore --> EntregaPractica : "lee y actualiza"
EvaluadorEntrePares --> PortafolioCore : "usa validación"
```

**Fuentes del diagrama**
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)

**Fuentes de sección**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

#### Payload esperado por peer review

| Campo | Tipo | Obligatorio | Comportamiento |
|---|---|---:|---|
| `entregaDocumentId` | `string` | Sí | Identifica la entrega a revisar. |
| `rubricaScores` | `object` | No | Puntuaciones por dimensión; deben ser enteros de 1 a 4. |
| `comentario` | `string` | Sí | Mínimo 15 caracteres constructivos. |

#### Respuesta esperada

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | `boolean` | Indica éxito. |
| `entregaDocumentId` | `string` | Entrega revisada. |
| `review.promedio` | `number` | Promedio calculado por la rúbrica. |
| `review.aprobadaSugerida` | `boolean` | Sugerencia derivada de la rúbrica. |
| `review.scores` | `object` | Puntuaciones normalizadas por dimensión. |
| `totalPeerReviews` | `number` | Longitud de `revisiones_pares_json`. |

**Fuentes de sección**
- [peer-review.ts:91-104](file://src/pages/api/aula/peer-review.ts#L91-L104)
- [peer-review.ts:140-165](file://src/pages/api/aula/peer-review.ts#L140-L165)

### Asistente pedagógico

El asistente valida sesión, longitud mínima de consulta, modo permitido y concesiones de acceso. Luego busca fragmentos autorizados en Qdrant, obtiene resumen de telemetría HA y construye respuesta pedagógica.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Asistente as "POST /api/aula/asistente"
participant Biblioteca as "Mi biblioteca"
participant Qdrant as "Qdrant autorizado"
participant HA as "Telemetría HA"
participant XAPI as "XAPI"
Estudiante->>Asistente : query, mode, recursoSlug, leccionSlug
Asistente->>Asistente : Validar sesión y modo
Asistente->>Biblioteca : Cargar biblioteca por identidad
Asistente->>Qdrant : searchAuthorizedQdrantChunks
Qdrant-->>Asistente : hits o bloqueado
Asistente->>HA : fetchReadOnlyHaTelemetry
HA-->>Asistente : summaries o indisponible
Asistente->>Asistente : buildPedagogicalAssistantResponse
Asistente->>XAPI : emitLearningEvent diagnosed
Asistente-->>Estudiante : assistant, qdrantAvailable, telemetry
```

**Fuentes del diagrama**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)

**Fuentes de sección**
- [asistente.ts:23-52](file://src/pages/api/aula/asistente.ts#L23-L52)
- [asistente.ts:58-133](file://src/pages/api/aula/asistente.ts#L58-L133)

### Integración con telemetría XAPI

Los endpoints relevantes emiten eventos XAPI usando `emitLearningEvent`:

| Endpoint | Verbo XAPI | Objeto | Resultado relevante |
|---|---|---|---|
| `POST /api/aula/progreso` | `attempted`, `completed` o `diagnosed` | `leccion` | `progresoPct`, `estado`, `quizScore` |
| `POST /api/aula/entregas` | `submitted_artifact` o `logged_error` | `entrega-practica` | `hasArchivo`, `hasEmt`, `hasReflexion` |
| `POST /api/aula/asistente` | `diagnosed` | `leccion` o `aula` | `assistantMode`, `citationsCount`, `nonResolutive` |
| `POST /api/aula/peer-review` | `peer_reviewed` | `entrega-practica` | `promedio`, `aprobadaSugerida`, `scores` |

**Fuentes de sección**
- [progreso.ts:120-134](file://src/pages/api/aula/progreso.ts#L120-L134)
- [entregas.ts:186-201](file://src/pages/api/aula/entregas.ts#L186-L201)
- [asistente.ts:103-121](file://src/pages/api/aula/asistente.ts#L103-L121)
- [peer-review.ts:144-158](file://src/pages/api/aula/peer-review.ts#L144-L158)

### Almacenamiento privado y accesibilidad

Los archivos de evidencia no tienen URL pública directa. Se escriben bajo `PRIVATE_FILES_DIR` y se exponen mediante endpoints con ACL.

| Aspecto | Implementación |
|---|---|
| Directorio base | `DEFAULT_PRIVATE_DIR`, configurable con `PRIVATE_FILES_DIR`. |
| Ruta segura | `resolvePrivateFilePath` valida segmentos, enlaces simbólicos y salida del directorio base. |
| Escritura | `writePrivateEvidenciaFile` genera nombre único, calcula SHA-256 y escribe con permisos restringidos. |
| Lectura | `readPrivateFileSafe` verifica tipo de archivo, enlace simbólico y ruta real. |
| ACL | `canAccessEvidencia` permite acceso al titular, operador con permiso y revisores con alcance. |

**Fuentes de sección**
- [private-storage.mjs:23-74](file://src/lib/private-storage.mjs#L23-L74)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)
- [private-storage.mjs:112-169](file://src/lib/private-storage.mjs#L112-L169)
- [evidencias-acl.mjs:3-77](file://src/lib/evidencias-acl.mjs#L3-L77)

## Análisis de dependencias

```mermaid
graph LR
Progreso["progreso.ts"] --> Strapi["strapi.ts"]
Progreso --> XAPI["kh-xapi"]
Progreso --> Notificar["notificar.ts"]
Progreso --> ACL["evidencias-acl.mjs"]
Entregas["entregas.ts"] --> Strapi
Entregas --> Core["entregas-core.mjs"]
Entregas --> Rubrica["kh-competencias-rubrica.mjs"]
Entregas --> Privado["private-storage.mjs"]
Entregas --> Notificar
Entregas --> XAPI
Peer["peer-review.ts"] --> Portfolio["kh-portfolio-core.mjs"]
Peer --> Strapi
Peer --> XAPI
Peer --> ACL
Asistente["asistente.ts"] --> RAG["kh-rag-core.mjs"]
Asistente --> Qdrant["kh-rag-qdrant.ts"]
Asistente --> XAPI
Asistente --> Biblioteca["mi-biblioteca-loader.ts"]
```

**Fuentes del diagrama**
- [progreso.ts:1-6](file://src/pages/api/aula/progreso.ts#L1-L6)
- [entregas.ts:1-9](file://src/pages/api/aula/entregas.ts#L1-L9)
- [peer-review.ts:1-7](file://src/pages/api/aula/peer-review.ts#L1-L7)
- [asistente.ts:1-11](file://src/pages/api/aula/asistente.ts#L1-L11)

**Fuentes de sección**
- [progreso.ts:1-6](file://src/pages/api/aula/progreso.ts#L1-L6)
- [entregas.ts:1-9](file://src/pages/api/aula/entregas.ts#L1-L9)
- [peer-review.ts:1-7](file://src/pages/api/aula/peer-review.ts#L1-L7)
- [asistente.ts:1-11](file://src/pages/api/aula/asistente.ts#L1-L11)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación explícita. En progreso, `pageSize: 200` limita lecturas de progresos completados.
- Las operaciones de Strapi tienen timeout de 10 segundos; acciones internas pueden usar 15 segundos.
- El cálculo de porcentaje recorre todos los módulos y lecciones de la matrícula cargada; evitar llamadas repetitivas desde el cliente.
- El archivo privado se escribe una sola vez por envío exitoso; no reenvíes el mismo archivo sin necesidad.
- Las notificaciones y eventos XAPI se ejecutan con `.catch(() => {})`; fallar en telemetría no debe bloquear el flujo principal.

[Esta sección ofrece orientación general y no analiza líneas específicas de código.]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `matriculaDocumentId y leccionDocumentId son requeridos` | Falta uno o ambos identificadores. | Enviar ambos campos como strings no vacíos. |
| `La matrícula no pertenece al estudiante autenticado` | Sesión y matrícula no coinciden. | Verificar cookie de sesión y `estudianteDocumentId`. |
| `La matrícula no está activa` | Estado de matrícula diferente a `activa` o `completada`. | Revalidar matrícula antes de enviar progreso o entrega. |
| `Tu entrega práctica en esta lección ya fue aprobada` | Ya existe entrega aprobada. | No permitir nuevos envíos; mostrar feedback instructor. |
| `Formato de archivo no permitido` | MIME o extensión rechazada. | Usar PDF, imagen JPG/PNG/WEBP, Word, Excel, CSV, TXT o ZIP. |
| `El archivo adjunto supera el límite de 10 MB` | Archivo demasiado grande. | Reducir tamaño o comprimir antes de enviar. |
| `Describe tu evidencia (mínimo 10 caracteres)...` | Cuerpo vacío sin archivo ni referencia. | Agregar texto, archivo o `externalPracticeRef`. |
| `Incluye tu reflexión metacognitiva individual...` | Programa exige reflexión y el campo es corto. | Escribir al menos 15 caracteres significativos. |
| `Solo participantes con matrícula activa/completada...` | Revisor no está inscrito en el programa. | Confirmar matrícula activa o completada del par. |
| `El feedback entre pares debe tener al menos 15 caracteres constructivos.` | Comentario muy corto. | Ampliar comentario con observaciones útiles. |
| `Ruta inválida` o `Archivo privado no encontrado` | ACL o ruta insegura. | Revisar `PRIVATE_FILES_DIR`, permisos y ruta almacenada. |
| `No tienes concesiones de acceso vigentes` | Sin AccessGrant activo. | Revalidar acceso antes de consultar RAG. |

**Fuentes de sección**
- [progreso.ts:27-47](file://src/pages/api/aula/progreso.ts#L27-L47)
- [entregas.ts:59-92](file://src/pages/api/aula/entregas.ts#L59-L92)
- [entregas.ts:104-106](file://src/pages/api/aula/entregas.ts#L104-L106)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [kh-competencias-rubrica.mjs:242-260](file://src/lib/kh-competencias-rubrica.mjs#L242-L260)
- [kh-portfolio-core.mjs:179-187](file://src/lib/kh-portfolio-core.mjs#L179-L187)
- [private-storage.mjs:49-74](file://src/lib/private-storage.mjs#L49-L74)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)
- [asistente.ts:42-86](file://src/pages/api/aula/asistente.ts#L42-L86)

## Conclusión

El aula registra progreso, envía evidencias y permite revisión entre pares mediante un BFF claro y capas de dominio bien separadas. La consistencia depende de validar matrícula, estado, payloads y campos pedagógicos antes de escribir en Strapi. El porcentaje de avance se recalcula sobre lecciones completadas y puede completar la matrícula. Las evidencias privadas se protegen con rutas seguras, SHA-256 y ACL. La revisión entre pares aplica rúbrica de cuatro niveles y emite eventos XAPI. Para producción, prioriza idempotencia del lado del cliente, reintentos limitados con retroceso exponencial, mensajes accesibles y monitoreo de errores en Strapi, almacenamiento privado, notificaciones y XAPI.

[Esta sección resume hallazgos sin analizar archivos específicos.]