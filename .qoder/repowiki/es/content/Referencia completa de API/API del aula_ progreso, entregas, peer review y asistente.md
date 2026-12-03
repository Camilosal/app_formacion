# API del aula: progreso, entregas, peer review y asistente

<cite>
**Archivos referenciados en este documento**
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [asistente.ts](file://src/pages/api/aula/asistente.ts)
- [archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [auth.ts](file://src/lib/auth.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [kh-rag-core.mjs](file://src/lib/kh-rag-core.mjs)
- [notificar.ts](file://src/lib/notificar.ts)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto](#estructura-del-proyecto)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por endpoint](#analisis-detallado-por-endpoint)
6. [Análisis de dependencias](#analisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guia-de-solucion-de-problemas)
9. [Conclusión](#conclusion)

## Introducción

Este documento describe las APIs del aula expuestas desde el BFF Astro 7:

- `POST /api/aula/progreso`
- `GET /api/aula/progreso` (no implementado; solo existe `POST`)
- `POST /api/aula/entregas`
- `GET /api/aula/entregas` (no implementado; solo existe `POST`)
- `GET /api/aula/peer-review`
- `POST /api/aula/peer-review`
- `POST /api/aula/asistente`

El sistema opera con dos planos de autenticación separados:

- Sesión de estudiante mediante la cookie `formacion_session`.
- Sesión de operador mediante la cookie `formacion_op_session`, gestionada por `src/lib/auth.ts`.

Las evidencias privadas se almacenan bajo `/app/private-files/evidencias/<subjectKey>/<entregaId>/` y **no tienen URL pública directa**. Solo pueden descargarse a través del endpoint autorizado `/api/evidencias/[entregaId]/archivo`.

## Estructura del proyecto

Las rutas del aula están organizadas como rutas de API de Astro dentro de `src/pages/api/aula/`:

```mermaid
graph TB
A["BFF Astro<br/>src/pages/api/aula"] --> B["Progreso<br/>progreso.ts"]
A --> C["Entregas<br/>entregas.ts"]
A --> D["Peer review<br/>peer-review.ts"]
A --> E["Asistente<br/>asistente.ts"]
F["Descarga segura<br/>evidencias/[entregaId]/archivo.ts"] --> G["ACL de evidencia<br/>evidencias-acl.mjs"]
C --> H["Almacenamiento privado<br/>private-storage.mjs"]
C --> I["Validación de entrega<br/>entregas-core.mjs"]
D --> J["Portafolio y rúbrica<br/>kh-portfolio-core.mjs"]
E --> K["RAG pedagógico<br/>kh-rag-core.mjs"]
```

**Fuentes del diagrama**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

**Fuentes de sección**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)

## Componentes principales

| Endpoint | Método | Propósito principal | Autenticación requerida |
|---|---:|---|---|
| `/api/aula/progreso` | `POST` | Registrar o actualizar el estado de una lección y recalcular el porcentaje de avance de la matrícula | `formacion_session` |
| `/api/aula/entregas` | `POST` | Crear o actualizar una entrega práctica con texto, referencia externa y archivo privado | `formacion_session` |
| `/api/aula/peer-review` | `GET` | Listar entregas de pares candidatas a revisión entre pares | `formacion_session` |
| `/api/aula/peer-review` | `POST` | Registrar una revisión entre pares sobre una entrega | `formacion_session` |
| `/api/aula/asistente` | `POST` | Consultar al asistente pedagógico con búsqueda autorizada en Qdrant | `formacion_session` |
| `/api/evidencias/[entregaId]/archivo` | `GET` | Descargar evidencia privada tras validar ACL | `formacion_session` u `formacion_op_session` |

**Fuentes de sección**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [peer-review.ts:16-169](file://src/pages/api/aula/peer-review.ts#L16-L169)
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)

## Vista general de la arquitectura

```mermaid
sequenceDiagram
participant Cliente as "Cliente del aula"
participant Aula as "API del aula"
participant Portal as "Portal session"
participant Strapi as "Strapi"
participant Privado as "Almacenamiento privado"
participant Eventos as "Notificaciones XAPI"
Cliente->>Aula : POST /api/aula/entregas
Aula->>Portal : getPortalSession(cookie)
Portal-->>Aula : sesión de estudiante
Aula->>Strapi : obtener matrícula
Strapi-->>Aula : matrícula activa
Aula->>Privado : writePrivateEvidenciaFile
Privado-->>Aula : ruta privada, SHA-256
Aula->>Strapi : crear entrega-practica
Aula->>Eventos : emitLearningEvent
Aula-->>Cliente : entrega documentId y URL privada
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)
- [portal-auth.ts:127-137](file://src/lib/portal-auth.ts#L127-L137)

## Análisis detallado por endpoint

### Progreso por lección

#### Contrato funcional

`POST /api/aula/progreso` actualiza el progreso de una lección asociada a una matrícula. El endpoint:

- Valida la sesión de estudiante.
- Valida que la matrícula pertenece al estudiante y está activa o completada.
- Busca un registro existente en `progresos-lecciones`.
- Crea o actualiza el progreso con estado, checklist y puntaje de quiz.
- Recalcula `progreso_pct` sobre todas las lecciones del programa.
- Marca la matrícula como `completada` cuando alcanza el 100 %.
- Emite eventos de aprendizaje y notificación.

#### Cuerpo de solicitud

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `matriculaDocumentId` | string | Sí | Identificador de la matrícula del estudiante. |
| `leccionDocumentId` | string | Sí | Identificador de la lección. |
| `estado` | string | No | `en_progreso` o cualquier otro valor, que queda como `completada`. |
| `checklistMarcado` | array | No | Lista de elementos marcados del checklist. |
| `puntajeQuiz` | number | No | Puntaje entre 0 y 100. |

#### Respuesta de éxito

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Indica operación exitosa. |
| `progresoPct` | number | Porcentaje calculado sobre el programa. |
| `completadas` | number | Número de lecciones completadas. |
| `totalLecciones` | number | Total de lecciones del programa. |

#### Códigos de error

| Código | Condición |
|---:|---|
| `401` | Falta o es inválida la sesión `formacion_session`. |
| `400` | JSON inválido o faltan `matriculaDocumentId` y `leccionDocumentId`. |
| `403` | La matrícula no pertenece al estudiante o no está activa. |
| `500` | Error interno al guardar el progreso. |

#### Relación con `progreso-leccion`

El endpoint trabaja directamente con el content-type `progresos-lecciones`. Cada registro vincula:

- `matricula`
- `leccion`
- `estado`
- `checklist_marcado_json`
- `puntaje_quiz`
- `completada_at`

```mermaid
flowchart TD
Inicio["Entrada POST /api/aula/progreso"] --> Sesion{"Sesión válida?"}
Sesion --> |No| Error401["401 No autorizado"]
Sesion --> |Sí| Parsear["Parsear cuerpo JSON"]
Parsear --> ValidarCampos{"Campos obligatorios presentes?"}
ValidarCampos --> |No| Error400["400 Campos requeridos"]
ValidarCampos --> |Sí| ObtenerMatricula["Obtener matrícula por documentId"]
ObtenerMatricula --> MatriculaOk{"Matrícula activa y pertenece al estudiante?"}
MatriculaOk --> |No| Error403["403 Matrícula inválida"]
MatriculaOk --> |Sí| BuscarProgreso["Buscar progreso-leccion existente"]
BuscarProgreso --> ActualizarOCrear["Actualizar o crear progreso-leccion"]
ActualizarOCrear --> Recalcular["Recalcular progresoPct"]
Recalcular --> Completar{"¿Progreso 100%?"}
Completar --> |Sí| MarcarCompletada["Marcar matrícula completada"]
Completar --> |No| EmitirEvento["Emitir evento de aprendizaje"]
MarcarCompletada --> EmitirEvento
EmitirEvento --> Respuesta["Respuesta con progresoPct"]
```

**Fuentes del diagrama**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

**Fuentes de sección**
- [progreso.ts:8-140](file://src/pages/api/aula/progreso.ts#L8-L140)

### Subida de evidencias privadas

#### Contrato funcional

`POST /api/aula/entregas` permite enviar una entrega práctica. Soporta:

- `multipart/form-data`
- `application/json`

Los campos son los mismos para ambos formatos. Si hay archivo, se valida tamaño, tipo y extensión antes de escribirlo en almacenamiento privado.

#### Cuerpo de solicitud multipart/form-data

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `matriculaDocumentId` | string | Sí | Matrícula del estudiante. |
| `leccionDocumentId` | string | Sí | Lección asociada. |
| `evidenciaTexto` | string | Condicional | Mínimo 10 caracteres si no hay archivo ni referencia externa. |
| `externalPracticeRef` | string | No | URL válida o ruta interna. |
| `reflexionMetacognitiva` | string | Condicional | Mínimo 15 caracteres si el programa lo requiere. |
| `errorObservadoEmt` | string | No | Registro de error EMT. |
| `archivo` | file | No | Archivo adjunto hasta 10 MB. |

#### Cuerpo de solicitud JSON

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `matriculaDocumentId` | string | Sí | Matrícula del estudiante. |
| `leccionDocumentId` | string | Sí | Lección asociada. |
| `evidenciaTexto` | string | Condicional | Mínimo 10 caracteres si no hay archivo ni referencia externa. |
| `externalPracticeRef` | string | No | URL válida o ruta interna. |
| `reflexionMetacognitiva` | string | Condicional | Mínimo 15 caracteres si el programa lo requiere. |
| `errorObservadoEmt` | string | No | Registro de error EMT. |

#### Archivos permitidos

| Extensión | MIME aceptado |
|---|---|
| `.jpg`, `.jpeg` | `image/jpeg` |
| `.png` | `image/png` |
| `.webp` | `image/webp` |
| `.pdf` | `application/pdf` |
| `.docx` | `application/vnd.openxmlformats-officedocument.wordprocessingml.document` |
| `.xlsx` | `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` |
| `.txt` | `text/plain` |
| `.csv` | `text/csv` |
| `.zip` | `application/zip` o `application/x-zip-compressed` |

#### Almacenamiento privado

Cuando se envía un archivo, el endpoint escribe:

```
/app/private-files/evidencias/<subjectKey>/<entregaId>/<uuid>-<nombreOriginal>
```

La respuesta incluye una URL relativa hacia el endpoint seguro:

```
/api/evidencias/<entregaId>/archivo
```

No existe ninguna URL pública directa a ese contenido.

#### Respuesta de éxito

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Operación exitosa. |
| `entrega.documentId` | string | Identificador de la entrega. |
| `entrega.estado_revision` | string | Siempre `pendiente` tras envío. |
| `entrega.privacidad` | string | Nivel de privacidad. |
| `entrega.archivoUrl` | string | URL relativa a `/api/evidencias/<entregaId>/archivo` cuando hay archivo. |
| `entrega.archivoNombre` | string | Nombre sanitizado del archivo. |

#### Códigos de error

| Código | Condición |
|---:|---|
| `401` | Falta sesión `formacion_session`. |
| `400` | Formato inválido, campos requeridos faltantes, formato de archivo no permitido o reflexión metacognitiva insuficiente. |
| `403` | Matrícula no pertenece al estudiante o no está activa. |
| `409` | La entrega ya fue aprobada. |
| `500` | Error interno al guardar la entrega. |

```mermaid
flowchart TD
Entrada["POST /api/aula/entregas"] --> Sesion{"Cookie formacion_session válida?"}
Sesion --> |No| Error401["401 Inicia sesión"]
Sesion --> |Sí| Parsear["Parsear form-data o JSON"]
Parsear --> ValidarCampos{"matriculaDocumentId y leccionDocumentId presentes?"}
ValidarCampos --> |No| Error400["400 Campos requeridos"]
ValidarCampos --> |Sí| ValidarPayload["validateEntregaPayload"]
ValidarPayload --> PayloadOk{"Tamaño, MIME y extensión válidos?"}
PayloadOk --> |No| Error400Mime["400 Formato no permitido"]
PayloadOk --> |Sí| VerificarMatricula["Verificar matrícula activa y titularidad"]
VerificarMatricula --> MatriculaOk{"Matrícula válida?"}
MatriculaOk --> |No| Error403["403 Matrícula inválida"]
MatriculaOk --> |Sí| YaAprobada{"¿Ya aprobada?"}
YaAprobada --> |Sí| Error409["409 Entrega ya aprobada"]
YaAprobada --> |No| GuardarEntrega["Guardar entrega-practica"]
GuardarEntrega --> TieneArchivo{"¿Archivo presente?"}
TieneArchivo --> |Sí| EscribirPrivado["writePrivateEvidenciaFile"]
TieneArchivo --> |No| Notificar["notificarEventoFormacion"]
EscribirPrivado --> ActualizarMeta["Actualizar campo archivo_privado_*"]
ActualizarMeta --> Notificar
Notificar --> Respuesta["Respuesta con entrega y archivoUrl"]
```

**Fuentes del diagrama**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

**Fuentes de sección**
- [entregas.ts:11-222](file://src/pages/api/aula/entregas.ts#L11-L222)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)

### Revisión por pares

#### Contrato funcional

`GET /api/aula/peer-review` devuelve entregas candidatas a revisión entre pares. Filtra:

- Entregas de programas activos o completados del estudiante revisor.
- Excluye la propia entrega del revisor.
- Incluye solo entregas con privacidad `compartible_anonimizada` o `publicable_autorizada`.

`POST /api/aula/peer-review` registra una revisión entre pares. Valida:

- Que el revisor no evalúa su propia entrega.
- Que el revisor tiene matrícula activa o completada en el mismo programa.
- Que el comentario tiene al menos 15 caracteres.
- Que las calificaciones cumplen la rúbrica de cuatro niveles.

#### Parámetros GET

| Parámetro | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `programaSlug` | string | No | Filtrar entregas por slug del programa. |

#### Cuerpo de solicitud POST

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `entregaDocumentId` | string | Sí | Identificador de la entrega a revisar. |
| `rubricaScores` | object | Sí | Calificaciones por dimensión de la rúbrica. |
| `comentario` | string | Sí | Feedback constructivo mínimo de 15 caracteres. |

#### Respuesta de éxito GET

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Operación exitosa. |
| `entregasPares` | array | Lista de entregas candidatas. |

#### Respuesta de éxito POST

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Operación exitosa. |
| `entregaDocumentId` | string | Entrega revisada. |
| `review` | object | Calificación, promedio y sugerencia de aprobación. |
| `totalPeerReviews` | number | Cantidad acumulada de revisiones pares. |

#### Códigos de error

| Código | Condición |
|---:|---|
| `401` | Falta sesión `formacion_session`. |
| `400` | JSON inválido o falta `entregaDocumentId`. |
| `403` | Revisor no autorizado, autoevaluación prohibida o matrícula no elegible. |
| `500` | Error interno al registrar la evaluación. |

```mermaid
sequenceDiagram
participant Revisor as "Estudiante revisor"
participant PeerReview as "POST /api/aula/peer-review"
participant Portfolio as "kh-portfolio-core"
participant Rubrica as "kh-competencias-rubrica"
participant Strapi as "Strapi entregas-practicas"
participant XAPI as "XAPI learning event"
Revisor->>PeerReview : {entregaDocumentId, rubricaScores, comentario}
PeerReview->>Portfolio : validatePeerReviewSubmission()
Portfolio->>Rubrica : evaluateFourLevelRubric(rubricaScores)
Rubrica-->>Portfolio : scores, promedio, aprobadaSugerida
Portfolio-->>PeerReview : revisionesPares y review
PeerReview->>Strapi : strapiUpdate(revisiones_pares_json)
PeerReview->>XAPI : emitLearningEvent(verb peer_reviewed)
PeerReview-->>Revisor : ok, review, totalPeerReviews
```

**Fuentes del diagrama**
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

**Fuentes de sección**
- [peer-review.ts:16-169](file://src/pages/api/aula/peer-review.ts#L16-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Asistente pedagógico de cohorte

#### Contrato funcional

`POST /api/aula/asistente` ejecuta una consulta socrática o de resistencia calibrada sobre fragmentos indexados en Qdrant. El flujo es:

1. Validar sesión `formacion_session`.
2. Validar longitud mínima de la consulta.
3. Validar modo permitido para estudiantes.
4. Cargar biblioteca personal del estudiante.
5. Resolver slugs autorizados.
6. Buscar fragmentos en Qdrant.
7. Construir respuesta pedagógica sin calificación automática.
8. Emitir evento de aprendizaje.

#### Cuerpo de solicitud

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---:|---|
| `query` | string | Sí | Consulta mínima de 4 caracteres. |
| `mode` | string | No | `tutor_socratico` o `resistencia_calibrada`. |
| `recursoSlug` | string | No | Recurso solicitado. |
| `leccionSlug` | string | No | Slug de la lección. |
| `leccionTitulo` | string | No | Título de la lección. |

#### Respuesta de éxito

| Campo | Tipo | Descripción |
|---|---|---|
| `ok` | boolean | Operación exitosa. |
| `qdrantAvailable` | boolean | Disponibilidad de Qdrant. |
| `filterApplied` | boolean | Filtro aplicado por recursos autorizados. |
| `assistant.message` | string | Mensaje pedagógico. |
| `assistant.guidingQuestions` | array | Preguntas guía. |
| `assistant.citations` | array | Fragmentos citados. |
| `telemetry` | object | Telemetría opcional de HA. |

#### Códigos de error

| Código | Condición |
|---:|---|
| `401` | Falta sesión `formacion_session`. |
| `400` | JSON inválido o consulta menor a 4 caracteres. |
| `403` | Modo no permitido o sin concesiones vigentes. |
| `500` | Error interno al ejecutar la consulta. |

```mermaid
flowchart TD
Entrada["POST /api/aula/asistente"] --> Sesion{"Cookie formacion_session válida?"}
Sesion --> |No| Error401["401 Debes iniciar sesión"]
Sesion --> |Sí| Parsear["Parsear JSON"]
Parsear --> Longitud{"query.length >= 4?"}
Longitud --> |No| Error400["400 Consulta muy corta"]
Longitud --> |Sí| Modo{"mode en tutor_socratico o resistencia_calibrada?"}
Modo --> |No| Error403["403 Modo no permitido"]
Modo --> |Sí| Biblioteca["loadPersonalLibraryByIdentity"]
Biblioteca --> Slugs["resolveAuthorizedResourceSlugs"]
Slugs --> Qdrant["searchAuthorizedQdrantChunks"]
Qdrant --> Bloqueado{"blocked?"}
Bloqueado --> |Sí| Error403Grant["403 Sin AccessGrant vigente"]
Bloqueado --> |No| Construir["buildPedagogicalAssistantResponse"]
Construir --> Emitir["emitLearningEvent"]
Emitir --> Respuesta["ok, assistant, telemetry"]
```

**Fuentes del diagrama**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [kh-rag-core.mjs:298-371](file://src/lib/kh-rag-core.mjs#L298-L371)

**Fuentes de sección**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [kh-rag-core.mjs:298-371](file://src/lib/kh-rag-core.mjs#L298-L371)

### Descarga segura de evidencias privadas

El endpoint `/api/evidencias/[entregaId]/archivo` es el único canal autorizado para descargar archivos privados.

#### Flujo de autorización

1. Extraer `entregaId`.
2. Leer sesiones de estudiante y operador.
3. Obtener la entrega desde Strapi.
4. Ejecutar `canAccessEvidencia`.
5. Preferir `archivo_privado_ruta` sobre `archivo.url`.
6. Servir archivo con cabeceras seguras.

#### Autorización

| Actor | Condición | Resultado |
|---|---|---|
| Estudiante titular | Coincide `documentId` o `subject_key` | Acceso permitido. |
| Operador superadmin | `canReviewEvidencias === true` | Acceso permitido. |
| Operador con alcance | `marcas` o `programas` coinciden | Acceso permitido. |
| Sin sesión | Ninguna sesión presente | `401`. |
| Sin permiso | Operador fuera de alcance | `403`. |

#### Cabeceras de descarga

| Cabecera | Valor |
|---|---|
| `Content-Type` | MIME detectado o almacenado. |
| `Content-Disposition` | `attachment; filename="..."` |
| `Cache-Control` | `private, no-store` |
| `X-Content-Type-Options` | `nosniff` |

```mermaid
sequenceDiagram
participant Cliente as "Cliente autorizado"
participant Archivo as "GET /api/evidencias/[entregaId]/archivo"
participant ACL as "canAccessEvidencia"
participant Storage as "readPrivateFileSafe"
participant Strapi as "Strapi entregas-practicas"
Cliente->>Archivo : Cookie formacion_session o formacion_op_session
Archivo->>Strapi : fetch entrega-practica
Strapi-->>Archivo : entrega con matricula y archivo
Archivo->>ACL : evaluar titularidad o rol de operador
ACL-->>Archivo : allowed o status 401/403
Archivo->>Storage : readPrivateFileSafe(rutaPrivada)
Storage-->>Archivo : buffer, mimeType, filename
Archivo-->>Cliente : archivo binario con cabeceras privadas
```

**Fuentes del diagrama**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

**Fuentes de sección**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

## Análisis de dependencias

```mermaid
graph LR
Progreso["progreso.ts"] --> PortalAuth["portal-auth.ts"]
Progreso --> Strapi["strapi helpers"]
Progreso --> XAPI["kh-xapi"]
Progreso --> Notificar["notificar.ts"]
Entregas["entregas.ts"] --> PortalAuth
Entregas --> PrivateStorage["private-storage.mjs"]
Entregas --> EntregasCore["entregas-core.mjs"]
Entregas --> Rubrica["kh-competencias-rubrica.mjs"]
Entregas --> Notificar
PeerReview["peer-review.ts"] --> Portfolio["kh-portfolio-core.mjs"]
PeerReview --> Rubrica
PeerReview --> PortalAuth
Asistente["asistente.ts"] --> RAG["kh-rag-core.mjs"]
Asistente --> PortalAuth
Archivo["archivo.ts"] --> ACL["evidencias-acl.mjs"]
Archivo --> PrivateStorage
Archivo --> Auth["auth.ts"]
```

**Fuentes del diagrama**
- [progreso.ts:1-141](file://src/pages/api/aula/progreso.ts#L1-L141)
- [entregas.ts:1-223](file://src/pages/api/aula/entregas.ts#L1-L223)
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [archivo.ts:1-119](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L1-L119)

**Fuentes de sección**
- [auth.ts:1-209](file://src/lib/auth.ts#L1-L209)
- [portal-auth.ts:1-348](file://src/lib/portal-auth.ts#L1-L348)
- [notificar.ts:1-27](file://src/lib/notificar.ts#L1-L27)

## Consideraciones de rendimiento

- Las consultas a Strapi usan paginación explícita en progreso, entregas y peer review.
- El cálculo de porcentaje de progreso agrupa lecciones en un `Set` y filtra registros completados.
- La escritura de evidencias privadas calcula SHA-256 y crea directorios recursivamente.
- El asistente limita los fragmentos recuperados a 4 resultados y las citas a 3.
- Los eventos de aprendizaje y notificaciones se envían de forma asíncrona con `.catch(() => {})` para no bloquear la respuesta.
- Las sesiones de estudiante duran 7 días; las sesiones de operador duran 24 horas.

[Esta sección ofrece orientación general y no analiza archivos específicos]

## Guía de solución de problemas

| Síntoma | Causa probable | Acción recomendada |
|---|---|---|
| `401 No autorizado` | Falta o expiró `formacion_session` | Volver a autenticar y reenviar la cookie. |
| `400 JSON inválido` | Cuerpo mal formado | Enviar JSON válido o `multipart/form-data`. |
| `400 matriculaDocumentId y leccionDocumentId son requeridos` | Campos faltantes | Incluir ambos identificadores. |
| `403 Matrícula no pertenece al estudiante` | Sesión distinta a la matrícula | Usar la sesión correcta. |
| `403 La matrícula no está activa` | Matrícula inactiva | Activar la matrícula o completar el programa. |
| `409 Tu entrega práctica en esta lección ya fue aprobada` | Reenvío duplicado | No volver a enviar la misma lección aprobada. |
| `403 No tienes permisos para acceder a esta evidencia` | ACL denegada | Verificar titularidad o rol de operador. |
| `403 Modo no permitido en el aula` | Modo incorrecto en asistente | Usar `tutor_socratico` o `resistencia_calibrada`. |
| `403 No tienes concesiones de acceso vigentes` | Sin AccessGrant activo | Solicitar acceso al recurso autorizado. |
| `500 Error guardando progreso` | Error interno | Reintentar y revisar logs del servidor. |

**Fuentes de sección**
- [progreso.ts:137-139](file://src/pages/api/aula/progreso.ts#L137-L139)
- [entregas.ts:219-221](file://src/pages/api/aula/entregas.ts#L219-L221)
- [peer-review.ts:166-168](file://src/pages/api/aula/peer-review.ts#L166-L168)
- [asistente.ts:130-132](file://src/pages/api/aula/asistente.ts#L130-L132)
- [archivo.ts:112-117](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L112-L117)

## Conclusión

Las APIs del aula siguen un patrón claro:

- Todas requieren `formacion_session`.
- La validación ocurre antes de tocar Strapi.
- Las evidencias privadas nunca se exponen por URL directa.
- El progreso recalcula el porcentaje de programa y puede completar la matrícula.
- Las entregas soportan texto, referencia externa y archivo privado.
- La revisión por pares aplica una rúbrica de cuatro niveles y evita autoevaluación.
- El asistente pedagógico respeta concesiones activas y no califica automáticamente.

Para integraciones externas, usa los endpoints oficiales y respeta los códigos de error, la estructura de payloads y la política de almacenamiento privado.

[Esta sección resume hallazgos sin analizar archivos específicos]