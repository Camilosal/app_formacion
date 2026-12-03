# Progreso de lección y telemetría XAPI

<cite>
**Archivos referenciados en este documento**
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [eventos.ts](file://src/pages/api/mi-aprendizaje/eventos.ts)
- [telemetria.ts](file://src/pages/api/mi-aprendizaje/telemetria.ts)
- [kh-xapi-core.mjs](file://src/lib/kh-xapi-core.mjs)
- [kh-xapi.ts](file://src/lib/kh-xapi.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [schema.json (progreso-leccion)](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [schema.json (evento-aprendizaje)](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
</cite>

## Índice

1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el progreso y la telemetría](#estructura-del-proyecto-relacionada-con-el-progreso-y-la-telemetría)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)
10. [Apéndices](#apéndices)

## Introducción

Este documento describe cómo se registra el progreso de una lección, cómo se expone mediante el endpoint `GET /api/aula/progreso` y cómo se emiten y consultan los eventos XAPI asociados al aprendizaje. El sistema separa dos planos:

- **Progreso visible**: un registro consolidado por matrícula y lección que indica si la lección está `no_iniciada`, `en_progreso` o `completada`, además de puntajes, checklist y porcentaje de avance del programa.
- **Historial XAPI**: un registro append-only de eventos Actor-Verbo-Objeto-Resultado-Contexto almacenado como `evento-aprendizaje`, sin depender de un Learning Record Store externo.

El flujo crítico es:

1. El cliente envía un avance a `POST /api/aula/progreso`.
2. El BFF valida la sesión, la matrícula y la lección.
3. Se actualiza o crea el registro `progresos-lecciones`.
4. Se recalcula el porcentaje de avance y, si llega a 100 %, se puede marcar la matrícula como completada.
5. Se emite un evento XAPI con verbo `attempted`, `completed` o `diagnosed`.
6. El frontend puede consultar el historial mediante `GET /api/mi-aprendizaje/eventos` y la disponibilidad de telemetría pedagógica mediante `GET /api/mi-aprendizaje/telemetria`.

Aunque el objetivo menciona `GET /api/aula/progreso`, la implementación actual expone principalmente `POST /api/aula/progreso` para actualizar el progreso; la lectura consolidada se hace desde las relaciones de matrícula y desde los dashboards que consumen `progresos-lecciones` y `eventos-aprendizaje`.

## Estructura del proyecto relacionada con el progreso y la telemetría

La funcionalidad se distribuye entre tres capas:

| Capa | Archivo | Responsabilidad |
|---|---|---|
| Endpoint BFF | `src/pages/api/aula/progreso.ts` | Recibe el avance, valida identidad, actualiza `progresos-lecciones`, recalcula porcentaje y emite XAPI. |
| Lectura de eventos | `src/pages/api/mi-aprendizaje/eventos.ts` | Devuelve declaraciones xAPI sanitizadas filtradas por `subject_key` y verbo opcional. |
| Telemetría pedagógica | `src/pages/api/mi-aprendizaje/telemetria.ts` | Expone un estado de solo lectura sobre la telemetría pedagógica disponible. |
| Núcleo XAPI | `src/lib/kh-xapi-core.mjs` | Define verbos, tipos de objeto, canales, sanitización y construcción del registro `evento-aprendizaje`. |
| Emisor XAPI | `src/lib/kh-xapi.ts` | Envuelve `buildLearningEventRecord` y persiste en Strapi como `eventos-aprendizaje`. |
| Identidad | `src/lib/evidencias-acl.mjs` | Resuelve `subject_key` a partir del estudiante. |
| Carga de identidad estudiantil | `src/lib/kh-projects-loader.ts` | Resuelve estudiante por `documentId`, `subject_key` o email y carga eventos XAPI. |
| Modelo de progreso | `strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json` | Define `matricula`, `leccion`, `estado`, `checklist_marcado_json`, `puntaje_quiz`, `tiempo_segundos`, `completada_at`. |
| Modelo XAPI | `strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json` | Define `event_id`, `occurred_at`, `actor_subject_key`, `verb`, `object_type`, `object_id`, `result_json`, `context_json`, entre otros. |

```mermaid
graph TB
Cliente["Cliente o portal"] --> AulaProgreso["Endpoint POST /api/aula/progreso"]
AulaProgreso --> Sesion["Sesión de estudiante"]
AulaProgreso --> Matricula["Matrícula activa"]
AulaProgreso --> ProgresoLeccion["Registro progresos-lecciones"]
AulaProgreso --> Porcentaje["Porcentaje de programa"]
AulaProgreso --> EmisorXapi["Emisor emitLearningEvent"]
EmisorXapi --> CoreXapi["Núcleo kh-xapi-core.mjs"]
CoreXapi --> EventoAprendizaje["Registro eventos-aprendizaje"]
LecturaEventos["Endpoint GET /api/mi-aprendizaje/eventos"] --> Identidad["Resolución de identidad"]
LecturaEventos --> Historial["Consulta eventos-aprendizaje"]
Telemetria["Endpoint GET /api/mi-aprendizaje/telemetria"] --> EstadoTelemetria["Estado de telemetría pedagógica"]
```

**Fuentes del diagrama**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)
- [kh-xapi-core.mjs:87-174](file://src/lib/kh-xapi-core.mjs#L87-L174)

**Fuentes de sección**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [eventos.ts:1-52](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L52)
- [telemetria.ts:1-32](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L32)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (evento-aprendizaje):1-105](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L1-L105)

## Componentes principales

### Endpoint `POST /api/aula/progreso`

Este endpoint es el punto de entrada principal para registrar un avance de lección. No acepta parámetros de ruta ni query para identificar el progreso; toda la identificación proviene del cuerpo JSON y de la sesión del estudiante.

| Campo | Tipo esperado | Comportamiento |
|---|---|---|
| `matriculaDocumentId` | string | Obligatorio. Debe pertenecer al estudiante autenticado y estar en estado `activa` o `completada`. |
| `leccionDocumentId` | string | Obligatorio. Identifica la lección dentro de la matrícula. |
| `estado` | string | Si es exactamente `en_progreso`, se guarda como `en_progreso`; cualquier otro valor válido se normaliza a `completada`. |
| `checklistMarcado` | array | Opcional. Se guarda como `checklist_marcado_json`. |
| `puntajeQuiz` | número | Opcional. Se trunca entre 0 y 100 y se redondea. Su presencia cambia el verbo XAPI a `diagnosed`. |

Respuesta exitosa:

```json
{
  "ok": true,
  "progresoPct": 0,
  "completadas": 0,
  "totalLecciones": 0
}
```

Errores más relevantes:

| Condición | Código | Mensaje |
|---|---:|---|
| Sin sesión válida | 401 | `No autorizado` |
| Cuerpo JSON inválido | 400 | `JSON inválido` |
| Faltan `matriculaDocumentId` o `leccionDocumentId` | 400 | `matriculaDocumentId y leccionDocumentId son requeridos` |
| Matrícula no pertenece al estudiante | 403 | `Matrícula no pertenece al estudiante` |
| Matrícula no está activa | 403 | `La matrícula no está activa` |
| Error interno | 500 | `Error guardando progreso` |

**Fuentes de sección**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

### Entidad `progreso-leccion`

La entidad `progreso-leccion` representa el avance visible de una lección para una matrícula concreta. Aunque el código consulta `progresos-lecciones`, el content-type de Strapi se llama `progreso-leccion`.

| Atributo | Tipo | Descripción |
|---|---|---|
| `matricula` | relación manyToOne | Matrícula asociada. |
| `leccion` | relación manyToOne | Lección asociada. |
| `estado` | enumeración | `no_iniciada`, `en_progreso`, `completada`. Valor por defecto `en_progreso`. |
| `checklist_marcado_json` | json | Checklist parcial o completo. |
| `puntaje_quiz` | entero | Puntaje entre 0 y 100. |
| `tiempo_segundos` | entero | Tiempo registrado, por defecto 0. |
| `completada_at` | datetime | Marca temporal cuando se completa. |

#### Clave compuesta implícita

El modelo no declara una restricción única explícita sobre `(matricula, leccion)` en el fragmento revisado. En su lugar, el endpoint aplica una lógica de idempotencia a nivel de aplicación:

1. Busca un registro existente con el mismo `matricula.documentId` y `leccion.documentId`.
2. Si existe, actualiza ese registro.
3. Si no existe, crea uno nuevo con ambos identificadores.

Esto evita duplicar registros por lección dentro de la misma matrícula, pero no protege contra colisiones simultáneas ni contra datos corruptos si la base de datos no impone unicidad a nivel de Strapi o PostgreSQL.

#### Estados posibles

| Estado | Significado |
|---|---|
| `no_iniciada` | La lección aún no tiene registro activo. |
| `en_progreso` | El estudiante interactúa con la lección. |
| `completada` | El estudiante terminó la lección o alcanzó el hito correspondiente. |

#### Reglas de idempotencia y protección de hitos completados

El endpoint aplica varias reglas defensivas:

- Solo se permite actualizar si la matrícula pertenece al estudiante autenticado.
- Solo se permite si la matrícula está `activa` o `completada`.
- El estado se normaliza antes de guardar.
- Si el progreso ya existe, se actualiza en lugar de crear un duplicado.
- El porcentaje de avance se recalcula contando únicamente las lecciones con estado `completada`.
- Si el porcentaje alcanza 100 % y la matrícula no estaba completada, se marca como `completada` y se registra `completada_at`.

Sin embargo, el endpoint no impide explícitamente retroceder de `completada` a `en_progreso` mediante un payload malicioso o un reintento antiguo. Para garantizar que un hito completado no se sobrescriba hacia atrás, se recomienda:

- Validar en el servidor que un intento de cambiar `completada` a `en_progreso` sea rechazado.
- Guardar siempre la fecha de primera completación y no permitir revertirla.
- Añadir una restricción única a nivel de base de datos sobre `(matricula, leccion)`.
- Registrar el cambio de estado como un evento XAPI adicional para auditoría.

```mermaid
flowchart TD
Inicio(["Entrada POST /api/aula/progreso"]) --> Sesion{"¿Sesión válida?"}
Sesion --> |No| AuthError["401 No autorizado"]
Sesion --> |Sí| Cuerpo{"¿Cuerpo JSON válido?"}
Cuerpo --> |No| JsonError["400 JSON inválido"]
Cuerpo --> |Sí| Campos{"¿matriculaDocumentId<br/>y leccionDocumentId presentes?"}
Campos --> |No| CamposError["400 campos requeridos faltantes"]
Campos --> |Sí| Matricula{"¿Matrícula pertenece<br/>al estudiante y está activa?"}
Matricula --> |No| MatriculaError["403 matrícula inválida"]
Matricula --> |Sí| Existente{"¿Existe progreso-leccion<br/>para esta matrícula y lección?"}
Existente --> |Sí| Actualizar["Actualizar progreso existente"]
Existente --> |No| Crear["Crear progreso-leccion"]
Actualizar --> Recalcular["Recalcular porcentaje de programa"]
Crear --> Recalcular
Recalcular --> Completado{"¿Porcentaje igual a 100%<br/>y matrícula no completada?"}
Completado --> |Sí| MarcarCompletada["Marcar matrícula completada<br/>y notificar programa completado"]
Completado --> |No| EmitirXapi["Emitir evento XAPI"]
MarcarCompletada --> EmitirXapi
EmitirXapi --> RespuestaOk["200 ok con progresoPct,<br/>completadas y totalLecciones"]
AuthError --> Fin(["Fin"])
JsonError --> Fin
CamposError --> Fin
MatriculaError --> Fin
RespuestaOk --> Fin
```

**Fuentes del diagrama**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

**Fuentes de sección**
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [progreso.ts:37-103](file://src/pages/api/aula/progreso.ts#L37-L103)

### Emisión de eventos XAPI

El núcleo XAPI define verbos permitidos, tipos de objeto, canales y una función de sanitización que elimina claves sensibles como `email`, `password`, `secret` u otras relacionadas con información personal identificable.

Verbos soportados:

- `accessed`
- `attempted`
- `completed`
- `diagnosed`
- `logged_error`
- `submitted_artifact`
- `peer_reviewed`
- `verified_field_check`
- `transferred_followup`
- `awarded_credential`

Tipos de objeto soportados:

- `recurso-conocimiento`
- `leccion`
- `programa`
- `proyecto-usuario`
- `hito-proyecto`
- `entrega-practica`
- `edicion-cohorte`
- `certificado`

Canales soportados:

- `portal_web`
- `aula_web`
- `qr_estacion`
- `iwagranja_app`
- `espacios_plus`
- `operacion_studio`

El emisor `emitLearningEvent`:

1. Normaliza `actorSubjectKey`.
2. Si falta, devuelve `{ ok: false, skipped: true, error: 'missing_subject_key' }`.
3. Construye el registro con `buildLearningEventRecord`.
4. Persiste en Strapi como `eventos-aprendizaje`.
5. Devuelve el `event_id` generado.

Si falla la persistencia, devuelve `{ ok: false, error: ... }` sin propagar el error al endpoint consumidor.

**Fuentes de sección**
- [kh-xapi-core.mjs:3-130](file://src/lib/kh-xapi-core.mjs#L3-L130)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)

### Consulta de eventos XAPI

El endpoint `GET /api/mi-aprendizaje/eventos`:

1. Valida la sesión.
2. Resuelve la identidad del estudiante.
3. Si no hay `subject_key`, devuelve `{ ok: true, subjectKey: null, statements: [] }`.
4. Filtra `eventos-aprendizaje` por `actor_subject_key` y, opcionalmente, por `verb`.
5. Ordena por `occurred_at` descendente.
6. Limita a 100 registros.
7. Convierte cada registro en una declaración xAPI simplificada mediante `toXapiStatementPreview`.

Parámetros de consulta:

| Parámetro | Tipo | Descripción |
|---|---|---|
| `verb` | string | Filtro opcional por verbo xAPI. |

Respuesta típica:

```json
{
  "ok": true,
  "subjectKey": "est_...",
  "total": 10,
  "statements": []
}
```

**Fuentes de sección**
- [eventos.ts:7-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L7-L51)
- [kh-xapi-core.mjs:132-174](file://src/lib/kh-xapi-core.mjs#L132-L174)

### Telemetría pedagógica

El endpoint `GET /api/mi-aprendizaje/telemetria` no lee directamente `eventos-aprendizaje`. En su lugar, delega en `fetchReadOnlyHaTelemetry()` y expone un estado de solo lectura.

Campos devueltos:

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica éxito de la operación. |
| `readOnly` | boolean | Siempre `true`. |
| `available` | boolean | Indica si la telemetría pedagógica está disponible. |
| `reason` | string \| null | Motivo opcional cuando no está disponible. |
| `cached` | boolean | Indica si los datos provienen de caché. |
| `summaries` | any | Resumen de telemetría según la implementación de `kh-ha`. |

**Fuentes de sección**
- [telemetria.ts:15-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L15-L31)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Frontend as "Frontend"
participant Aula as "POST /api/aula/progreso"
participant Auth as "Portal session"
participant Strapi as "Strapi : matriculas y progresos-lecciones"
participant Xapi as "emitLearningEvent"
participant Core as "kh-xapi-core.mjs"
participant Eventos as "Strapi : eventos-aprendizaje"
Frontend->>Aula : "matriculaDocumentId, leccionDocumentId, estado, puntajeQuiz"
Aula->>Auth : "Validar sesión"
Auth-->>Aula : "Sesión o error 401"
Aula->>Strapi : "Consultar matrícula y lecciones del programa"
Strapi-->>Aula : "Matrícula y estructura curricular"
Aula->>Strapi : "Buscar progreso-leccion existente"
Strapi-->>Aula : "Registro existente o vacío"
Aula->>Strapi : "Actualizar o crear progreso-leccion"
Aula->>Strapi : "Recalcular porcentaje y posible completado"
Aula->>Xapi : "Emitir evento attempted, completed o diagnosed"
Xapi->>Core : "Construir registro xAPI"
Core-->>Xapi : "Registro sanitizado"
Xapi->>Eventos : "Persistir evento-aprendizaje"
Eventos-->>Xapi : "Éxito o error silencioso"
Aula-->>Frontend : "ok, progresoPct, completadas, totalLecciones"
```

**Fuentes del diagrama**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)
- [kh-xapi-core.mjs:87-130](file://src/lib/kh-xapi-core.mjs#L87-L130)

## Análisis detallado por componente

### Flujo de actualización de progreso

El endpoint sigue un orden claro:

1. Validar sesión.
2. Parsear cuerpo JSON.
3. Extraer y validar campos.
4. Verificar propiedad y estado de la matrícula.
5. Buscar progreso existente.
6. Actualizar o crear.
7. Recalcular porcentaje.
8. Posiblemente completar matrícula.
9. Emitir evento XAPI.
10. Devolver respuesta consolidada.

```mermaid
flowchart TD
Payload["Payload recibido"] --> Validar["Validar sesión, matrícula y campos"]
Validar --> Buscar["Buscar progreso-leccion por matrícula y lección"]
Buscar --> Escribir["Actualizar o crear progreso-leccion"]
Escribir --> Calcular["Contar lecciones completadas"]
Calcular --> Porcentaje["Calcular progresoPct"]
Porcentaje --> Programa{"¿Programa completado?"}
Programa --> |Sí| Notificar["Notificar programa completado"]
Programa --> |No| Xapi["Emitir evento XAPI"]
Notificar --> Xapi
Xapi --> Respuesta["Devolver progresoPct, completadas y totalLecciones"]
```

**Fuentes del diagrama**
- [progreso.ts:20-136](file://src/pages/api/aula/progreso.ts#L20-L136)

**Fuentes de sección**
- [progreso.ts:20-136](file://src/pages/api/aula/progreso.ts#L20-L136)

### Resolución de identidad y `subject_key`

La identidad del estudiante se resuelve de forma flexible:

- Primero por `estudianteDocumentId`.
- Luego por `subject_key`.
- Finalmente por email.

Una vez encontrado el estudiante, `resolveSubjectKey` produce un identificador estable:

1. Usa `subject_key` explícito si existe.
2. Si no, usa `documentId` con prefijo `est_`.
3. Si tampoco, usa `id` con prefijo `est_id_`.
4. Si nada funciona, usa `est_anon`.

Los identificadores se sanitizan para evitar segmentos inválidos.

```mermaid
flowchart TD
Entrada["subjectKey, estudianteDocumentId, email"] --> DocId{"¿estudianteDocumentId presente?"}
DocId --> |Sí| BuscarDoc["Buscar estudiante por documentId"]
DocId --> |No| Subject{"¿subjectKey presente?"}
Subject --> |Sí| BuscarSubject["Buscar estudiante por subject_key"]
Subject --> |No| Email{"¿email presente?"}
Email --> |Sí| BuscarEmail["Buscar estudiante por email"]
Email --> |No| Vacio["Retornar identidad incompleta"]
BuscarDoc --> Resolver["Resolver subject_key"]
BuscarSubject --> Resolver
BuscarEmail --> Resolver
Resolver --> Salida["Estudiante, documentId y subject_key"]
```

**Fuentes del diagrama**
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)

**Fuentes de sección**
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)
- [evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)

### Sanitización de telemetría XAPI

La función `sanitizeXapiTelemetryPayload` protege la privacidad al:

- Eliminar claves prohibidas como `email`, `correo`, `telefono`, `phone`, `documento`, `password`, `token`, `secret`, `hash`.
- Limitar arrays a los primeros 30 elementos.
- Profundizar hasta cinco niveles.
- Convertir valores nulos o indefinidos en `null`.

Esto reduce el riesgo de exponer información sensible en `result_json` o `context_json`.

**Fuentes de sección**
- [kh-xapi-core.mjs:49-85](file://src/lib/kh-xapi-core.mjs#L49-L85)

### Declaración xAPI simplificada

La función `toXapiStatementPreview` convierte un registro `evento-aprendizaje` en una estructura similar a una declaración xAPI legible por el frontend:

- `actor.account.name` contiene `actor_subject_key`.
- `verb.id` apunta a `/xapi/verbs/{verb}`.
- `object.id` apunta a `/xapi/activities/{object_type}/{object_id}`.
- `context.platform` es `Iwage Conocimiento`.
- `context.channel` refleja el canal.
- `result` se propaga si existe.

**Fuentes de sección**
- [kh-xapi-core.mjs:132-174](file://src/lib/kh-xapi-core.mjs#L132-L174)

## Análisis de dependencias

```mermaid
graph LR
AulaProgreso["POST /api/aula/progreso"] --> PortalAuth["getPortalSession"]
AulaProgreso --> EvidenciasAcl["resolveSubjectKey"]
AulaProgreso --> Strapi["strapiFetch, strapiCreate, strapiUpdate"]
AulaProgreso --> Notificar["notificarEventoFormacion"]
AulaProgreso --> EmitirXapi["emitLearningEvent"]
EmitirXapi --> CoreXapi["buildLearningEventRecord"]
CoreXapi --> Sanitizador["sanitizeXapiTelemetryPayload"]
EmitirXapi --> Strapi
LecturaEventos["GET /api/mi-aprendizaje/eventos"] --> ProyectosLoader["resolveStudentIdentity"]
LecturaEventos --> Preview["toXapiStatementPreview"]
LecturaEventos --> Strapi
Telemetria["GET /api/mi-aprendizaje/telemetria"] --> HaTelemetry["fetchReadOnlyHaTelemetry"]
```

**Fuentes del diagrama**
- [progreso.ts:1-140](file://src/pages/api/aula/progreso.ts#L1-L140)
- [eventos.ts:1-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L51)
- [telemetria.ts:1-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L31)
- [kh-xapi.ts:1-45](file://src/lib/kh-xapi.ts#L1-L45)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)

**Fuentes de sección**
- [progreso.ts:1-140](file://src/pages/api/aula/progreso.ts#L1-L140)
- [eventos.ts:1-51](file://src/pages/api/mi-aprendizaje/eventos.ts#L1-L51)
- [telemetria.ts:1-31](file://src/pages/api/mi-aprendizaje/telemetria.ts#L1-L31)
- [kh-xapi.ts:1-45](file://src/lib/kh-xapi.ts#L1-L45)
- [kh-xapi-core.mjs:1-174](file://src/lib/kh-xapi-core.mjs#L1-L174)

## Consideraciones de rendimiento

El endpoint de progreso realiza múltiples operaciones de base de datos en serie:

1. Obtener matrícula con `populate`.
2. Buscar progreso existente.
3. Actualizar o crear progreso.
4. Consultar todos los progresos completados.
5. Actualizar matrícula.
6. Posiblemente notificar programa completado.
7. Emitir evento XAPI.

Esto implica al menos cuatro lecturas y dos escrituras en Strapi por llamada. Recomendaciones:

- Agrupar consultas cuando sea posible.
- Evitar reconsultar todas las lecciones completadas si el porcentaje ya está calculado en caché.
- Usar índices en `matricula`, `leccion`, `estado` y `completada_at`.
- Mantener el evento XAPI asíncrono respecto a la respuesta visible para no bloquear la interfaz.
- Monitorear latencia de Strapi y PostgreSQL.
- Revisar el límite de `pageSize: 200` para progresos completados si el programa tiene muchas lecciones.

En cuanto a latencia esperada:

- Una llamada exitosa debería responder en decenas a cientos de milisegundos, dependiendo de Strapi y PostgreSQL.
- Los errores de autenticación y validación deben responder rápido, cerca de 10 a 50 ms.
- Las fallas de red o de Strapi pueden elevar la latencia a segundos.
- El evento XAPI no debe afectar la respuesta visible porque se maneja con `.catch(() => {})`.

## Guía de solución de problemas

### Errores por identidad inválida

| Síntoma | Causa probable | Acción |
|---|---|---|
| `401 No autorizado` | Cookie o token de sesión inválido. | Volver a iniciar sesión y verificar `formacion_op_session` o cookie de portal. |
| `403 Matrícula no pertenece al estudiante` | `matriculaDocumentId` no corresponde a `session.estudianteDocumentId`. | Verificar que la matrícula pertenezca al estudiante autenticado. |
| `403 Matrícula no está activa` | Estado de matrícula diferente de `activa` o `completada`. | Revisar el ciclo de vida de la matrícula. |
| `missing_subject_key` | `actorSubjectKey` vacío en `emitLearningEvent`. | Asegurar que `resolveSubjectKey` devuelva un valor distinto de vacío. |
| `Verbo xAPI no permitido` | Verbo fuera de `XAPI_VERBS`. | Usar un verbo definido en `kh-xapi-core.mjs`. |
| `objectType xAPI no permitido` | Tipo de objeto fuera de `XAPI_OBJECT_TYPES`. | Usar un tipo definido en `kh-xapi-core.mjs`. |
| `objectId es obligatorio` | Objeto sin identificador. | Enviar `objectId` o `object_id`. |

### Retransmisiones y reintentos

El endpoint intenta ser idempotente a nivel de aplicación buscando un registro existente por matrícula y lección. Sin embargo, para garantizar consistencia ante reintentos:

- Envía siempre el mismo `matriculaDocumentId` y `leccionDocumentId`.
- No envíes un `puntajeQuiz` anterior después de haber enviado uno mayor.
- No intentes volver a enviar `estado: en_progreso` después de una `completada`.
- Guarda localmente el `event_id` del evento XAPI si necesitas rastrearlo.
- Implementa un backoff exponencial en el cliente.
- Evita disparar múltiples clics rápidos sobre el mismo botón de completar lección.

### Inconsistencia entre progreso visible y datos históricos

Si el porcentaje visible no coincide con el historial XAPI:

1. Verifica que `estado` esté correctamente actualizado en `progresos-lecciones`.
2. Confirma que el evento XAPI tenga `verb` coherente con el estado.
3. Revisa que `result.progresoPct` coincida con el porcentaje calculado.
4. Comprueba que no haya eventos duplicados con timestamps antiguos.
5. Verifica que la matrícula no haya sido marcada como completada manualmente sin emitir el evento correspondiente.
6. Revisa la sanitización de `result_json` y `context_json` para asegurarte de que no se estén perdiendo campos importantes.

### Latencia alta o timeouts

- Revisa logs de Strapi y PostgreSQL.
- Verifica conexiones Redis si están involucradas en sesiones o caché.
- Reduce cargas innecesarias de `populate`.
- Revisa límites de `pageSize`.
- Monitorea tiempos de respuesta de `notificarEventoFormacion` y `emitLearningEvent`.

**Fuentes de sección**
- [progreso.ts:15-140](file://src/pages/api/aula/progreso.ts#L15-L140)
- [kh-xapi.ts:21-45](file://src/lib/kh-xapi.ts#L21-L45)
- [kh-xapi-core.mjs:95-130](file://src/lib/kh-xapi-core.mjs#L95-L130)

## Conclusión

El sistema de progreso y telemetría combina dos modelos complementarios:

- `progreso-leccion` ofrece una vista consolidada y rápida del avance visible por matrícula y lección.
- `evento-aprendizaje` conserva un historial estructurado y extensible de eventos XAPI.

El endpoint `POST /api/aula/progreso` es el responsable de mantener ambos planos sincronizados. Aunque cumple con idempotencia básica por matrícula y lección, necesita refuerzos a nivel de base de datos y de validación de estado para evitar regresiones desde `completada` hacia estados anteriores. La sanitización de telemetría protege datos sensibles, y la resolución flexible de identidad facilita la integración con distintos orígenes de estudiante.

Para producción, se recomienda añadir restricciones únicas a nivel de base de datos, registrar cambios de estado como eventos adicionales, monitorear latencia y asegurar que los reintentos del cliente sean seguros y no generen duplicados ni retrocesos indeseados.

## Apéndices

### Ejemplo de payload de avance

```json
{
  "matriculaDocumentId": "doc_matricula",
  "leccionDocumentId": "doc_leccion",
  "estado": "completada",
  "checklistMarcado": ["paso1", "paso2"],
  "puntajeQuiz": 85
}
```

### Ejemplo de respuesta consolidada

```json
{
  "ok": true,
  "progresoPct": 75,
  "completadas": 3,
  "totalLecciones": 4
}
```

### Ejemplo de evento XAPI emitido

```json
{
  "ok": true,
  "eventId": "uuid-generado"
}
```

### Ejemplo de error por identidad inválida

```json
{
  "ok": false,
  "error": "missing_subject_key"
}
```

### Ejemplo de respuesta de historial XAPI

```json
{
  "ok": true,
  "subjectKey": "est_doc_estudiante",
  "total": 5,
  "statements": []
}
```

### Ejemplo de respuesta de telemetría pedagógica

```json
{
  "ok": true,
  "readOnly": true,
  "available": true,
  "reason": null,
  "cached": false,
  "summaries": {}
}
```