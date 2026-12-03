# Peer review y asistente de cohorte

<cite>
**Archivos referenciados en este documento**
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [asistente.ts](file://src/pages/api/aula/asistente.ts)
- [asistente-cohorte.ts](file://src/pages/api/operacion/asistente-cohorte.ts)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [kh-projects-loader.ts](file://src/lib/kh-projects-loader.ts)
- [kh-xapi.ts](file://src/lib/kh-xapi.ts)
- [kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [kh-ha-core.mjs](file://src/lib/kh-ha-core.mjs)
- [kh-ha.ts](file://src/lib/kh-ha.ts)
</cite>

## Tabla de contenidos
1. [Introducción](#introducción)
2. [Estructura del proyecto relacionada con el tema](#estructura-del-proyecto-relacionada-con-el-tema)
3. [Componentes principales](#componentes-principales)
4. [Vista general de la arquitectura](#vista-general-de-la-arquitectura)
5. [Análisis detallado por componente](#análisis-detallado-por-componente)
6. [Análisis de dependencias](#análisis-de-dependencias)
7. [Consideraciones de rendimiento](#consideraciones-de-rendimiento)
8. [Guía de solución de problemas](#guía-de-solución-de-problemas)
9. [Conclusión](#conclusión)

## Introducción

Este documento describe dos capacidades complementarias del BFF Astro:

- **Revisión entre pares del aula**: un endpoint `POST /api/aula/peer-review` que valida, anonimiza cuando aplica y registra una evaluación entre pares sobre una entrega práctica.
- **Asistentes pedagógicos**: un endpoint `POST /api/aula/asistente` para estudiantes y un endpoint `POST /api/operacion/asistente-cohorte` para operadores, ambos apoyados por búsqueda autorizada en Qdrant y, opcionalmente, telemetría de Home Assistant.

Estas funciones no sustituyen la revisión operativa ni el cálculo de progreso o entregas. La revisión entre pares es un insumo adicional; el progreso y las entregas operativas siguen siendo los estados canónicos de validación académica.

El sistema opera como dos entornos separados: un BFF Astro 7 en SSR y un Strapi 5 sobre PostgreSQL, ambos detrás de nginx. Las sesiones de estudiante y las sesiones de operador tienen planos de autenticación distintos y no deben mezclarse.

## Estructura del proyecto relacionada con el tema

Los endpoints se encuentran bajo `src/pages/api`, mientras que la lógica de dominio reside principalmente en `src/lib`. Los archivos clave son:

| Archivo | Responsabilidad principal |
|---|---|
| `src/pages/api/aula/peer-review.ts` | Autenticación de estudiante, carga de entregas candidatas, validación entre pares, actualización de revisiones y emisión de evento XAPI. |
| `src/pages/api/aula/asistente.ts` | Consulta socrática del estudiante, biblioteca personal, búsqueda autorizada en Qdrant, respuesta pedagógica y telemetría opcional de Home Assistant. |
| `src/pages/api/operacion/asistente-cohorte.ts` | Diagnóstico agregado de cohorte, filtrado por marca y programa, búsqueda autorizada en Qdrant y respuesta no resolutoria para operadores. |
| `src/lib/kh-portfolio-core.mjs` | Niveles de privacidad, elegibilidad pública y validación estricta de la revisión entre pares. |
| `src/lib/evidencias-acl.mjs` | Resolución de `subject_key` y control de acceso a evidencias. |
| `src/lib/kh-projects-loader.ts` | Resolución de identidad estudiantil desde `documentId`, `subjectKey` o correo. |
| `src/lib/kh-xapi.ts` | Persistencia de eventos de aprendizaje. |
| `src/lib/kh-comunidad-core.mjs` | Utilidades comunitarias relacionadas con roles, alias públicos y moderación. |
| `src/lib/kh-ha-core.mjs` | Reglas de entidad permitida, sanitización y agregación de estado de Home Assistant. |
| `src/lib/kh-ha.ts` | Lectura segura y con caché de telemetría de Home Assistant. |

```mermaid
graph TB
Estudiante["Sesión de estudiante"] --> AulaPeerReview["GET y POST /api/aula/peer-review"]
Estudiante --> AulaAsistente["POST /api/aula/asistente"]
Operador["Sesión de operador"] --> OperacionAsistente["POST /api/operacion/asistente-cohorte"]
AulaPeerReview --> PortfolioCore["kh-portfolio-core.mjs"]
AulaPeerReview --> EvidenciasAcl["evidencias-acl.mjs"]
AulaPeerReview --> ProjectsLoader["kh-projects-loader.ts"]
AulaPeerReview --> Xapi["kh-xapi.ts"]
AulaAsistente --> RagCore["kh-rag-core.mjs"]
AulaAsistente --> Qdrant["kh-rag-qdrant"]
AulaAsistente --> HaTelemetry["kh-ha.ts"]
OperacionAsistente --> RagCore
OperacionAsistente --> Qdrant
OperacionAsistente --> Governance["kh-governance-core.mjs"]
RagCore --> HaCore["kh-ha-core.mjs"]
```

**Fuentes del diagrama**
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [kh-portfolio-core.mjs:1-214](file://src/lib/kh-portfolio-core.mjs#L1-L214)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [kh-projects-loader.ts:1-170](file://src/lib/kh-projects-loader.ts#L1-L170)
- [kh-xapi.ts:1-46](file://src/lib/kh-xapi.ts#L1-L46)
- [kh-ha-core.mjs:1-83](file://src/lib/kh-ha-core.mjs#L1-L83)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

**Fuentes de sección**
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)

## Componentes principales

### Endpoint `GET /api/aula/peer-review`

Este endpoint devuelve entregas de compañeros disponibles para revisión entre pares. El flujo es:

1. Se valida la sesión de estudiante.
2. Se resuelve la identidad estudiantil mediante `resolveStudentIdentity`.
3. Se obtienen matrículas activas o completadas del estudiante.
4. Se filtran entregas de programas coincidentes.
5. Se excluye la propia entrega del revisor.
6. Se aplican reglas de anonimización según `privacidad`.
7. Se calcula el conteo de revisiones pares existentes.

La respuesta consolidada incluye `ok` y `entregasPares`. Si no hay identidad válida o no hay matrícula activa, la respuesta es vacía pero exitosa.

#### Reglas de elegibilidad

- Solo entregas cuyo programa esté asociado a una matrícula activa o completada del revisor.
- No puede revisar su propia entrega.
- Solo se incluyen entregas con `privacidad` igual a `compartible_anonimizada` o `publicable_autorizada`.

#### Anonimización

Cuando `privacidad` es `compartible_anonimizada`, el campo `autorVisible` se fija en un identificador anónimo. Cuando es `publicable_autorizada`, se usa `autor_alias_publico` o el primer nombre del estudiante.

#### Respuesta consolidada

```json
{
  "ok": true,
  "entregasPares": [
    {
      "documentId": "string",
      "programaTitulo": "string|null",
      "programaSlug": "string|null",
      "leccionTitulo": "string|null",
      "privacidad": "compartible_anonimizada|publicable_autorizada",
      "autorVisible": "string",
      "evidenciaTexto": "string|null",
      "errorObservadoEmt": "string|null",
      "reflexionMetacognitiva": "string|null",
      "revisionesParesCount": "number"
    }
  ]
}
```

**Fuentes de sección**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)

### Endpoint `POST /api/aula/peer-review`

Este endpoint registra una evaluación entre pares. El flujo es:

1. Se valida la sesión de estudiante.
2. Se parsea el cuerpo JSON.
3. Se extraen `entregaDocumentId`, `rubricaScores` y `comentario`.
4. Se resuelve la identidad del revisor.
5. Se cargan la entrega y las matrículas del revisor.
6. Se ejecuta `validatePeerReviewSubmission`.
7. Se actualizan `revisiones_pares_json`.
8. Se emite un evento XAPI con verbo `peer_reviewed`.

#### Parámetros de entrada

| Campo | Tipo | Obligatorio | Descripción |
|---|---|---|---|
| `entregaDocumentId` | string | Sí | Identificador de la entrega práctica revisada. |
| `rubricaScores` | objeto | No | Puntuaciones por criterio de rúbrica. |
| `comentario` | string | Sí tras validación interna | Feedback constructivo mínimo de 15 caracteres. |

#### Reglas de elegibilidad internas

- La entrega debe existir.
- El revisor no puede evaluarse a sí mismo.
- El revisor debe tener matrícula activa o completada en el programa objetivo.
- El comentario debe cumplir longitud mínima.
- La rúbrica debe evaluarse correctamente.

#### Respuesta consolidada

```json
{
  "ok": true,
  "entregaDocumentId": "string",
  "review": {
    "scores": {},
    "promedio": "number",
    "aprobadaSugerida": "boolean",
    "revisorLabel": "string",
    "comentario": "string",
    "revisadoAt": "ISO string"
  },
  "totalPeerReviews": "number"
}
```

#### Flujo de secuencia

```mermaid
sequenceDiagram
participant Cliente as "Cliente del aula"
participant PeerReview as "POST /api/aula/peer-review"
participant Portfolio as "kh-portfolio-core.mjs"
participant Strapi as "Strapi entregas-practicas"
participant Xapi as "kh-xapi.ts"
Cliente->>PeerReview : "enviar revisión entre pares"
PeerReview->>PeerReview : "validar sesión y cuerpo"
PeerReview->>PeerReview : "resolver identidad del revisor"
PeerReview->>Strapi : "obtener entrega y matrículas"
PeerReview->>Portfolio : "validarPeerReviewSubmission"
Portfolio-->>PeerReview : "resultado ok o error"
PeerReview->>Strapi : "actualizar revisiones_pares_json"
PeerReview->>Xapi : "emitir evento peer_reviewed"
PeerReview-->>Cliente : "respuesta consolidada"
```

**Fuentes del diagrama**
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)

**Fuentes de sección**
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-xapi.ts:4-45](file://src/lib/kh-xapi.ts#L4-L45)

### Endpoint `POST /api/aula/asistente`

Este endpoint responde al estudiante y produce una respuesta pedagógica no resolutoria. El contexto consumido es:

- `query`: consulta práctica o hipótesis.
- `mode`: modo permitido para estudiantes, por defecto `tutor_socratico`.
- `recursoSlug`: recurso solicitado.
- `leccionSlug` y `leccionTitulo`: contexto de lección.

El endpoint:

1. Valida la sesión de estudiante.
2. Parsea y valida el cuerpo.
3. Carga la biblioteca personal del estudiante.
4. Resuelve slugs autorizados.
5. Busca fragmentos autorizados en Qdrant.
6. Obtiene telemetría opcional de Home Assistant.
7. Construye la respuesta del asistente.
8. Emite un evento XAPI con verbo `diagnosed`.

#### Modos permitidos

Solo `tutor_socratico` y `resistencia_calibrada`. Otros modos devuelven `mode_not_allowed_for_student`.

#### Bloqueo por concesiones

Si no hay AccessGrant vigente, la respuesta indica `blocked: true` con código `no_active_access_grants` o bloqueo por recurso específico.

#### Respuesta del asistente

```json
{
  "ok": true,
  "qdrantAvailable": "boolean",
  "filterApplied": "boolean",
  "assistant": {
    "citations": [],
    "response": "string"
  },
  "telemetry": {
    "available": "boolean",
    "readOnly": "boolean",
    "reason": "string",
    "summaries": []
  }
}
```

**Fuentes de sección**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

### Endpoint `POST /api/operacion/asistente-cohorte`

Este endpoint responde al operador y produce un diagnóstico de cohorte. El contexto consumido es:

- `programaSlug`: filtro opcional por programa.
- `recursoSlug`: filtro opcional por recurso de conocimiento.
- `query`: consulta opcional para generar asistencia aumentada.

El endpoint:

1. Requiere sesión de operador.
2. Parsea el cuerpo JSON.
3. Carga entregas prácticas y recursos de conocimiento.
4. Filtra por marca según `operatorMatchesResourceBrand`.
5. Aplica filtros opcionales por `programaSlug` y `recursoSlug`.
6. Calcula diagnósticos agrupados con `clusterCohortEmtDiagnostics`.
7. Opcionalmente busca en Qdrant y construye respuesta con modo `copiloto_aumentacion`.

#### Cuándo responde

Responde siempre tras validar la operación, aunque no haya `query`. Sin embargo, la asistencia aumentada solo se construye si hay `query` y al menos un slug autorizado.

#### Respuesta del asistente de cohorte

```json
{
  "ok": true,
  "mode": "copiloto_aumentacion",
  "nonResolutive": true,
  "autoGradingDisabled": true,
  "qdrantAvailable": "boolean",
  "diagnostics": {},
  "assistant": null
}
```

**Fuentes de sección**
- [asistente-cohorte.ts:11-93](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L93)

### Integración con módulos externos

| Módulo | Uso |
|---|---|
| `kh-comunidad-core.mjs` | Roles comunitarios, alias públicos y resumen de participación. Útil para interpretar participantes y contribuciones públicas. |
| `kh-ha-core.mjs` | Validación de método GET, allowlist de entidades, sanitización y agregación de estados de Home Assistant. |
| `kh-ha.ts` | Lectura con caché Redis, timeout y fallback seguro cuando Home Assistant no está disponible. |

Home Assistant se consume como telemetría opcional. Si no está configurado, no disponible o bloqueado por allowlist, el asistente sigue respondiendo con `available: false` y sin resumir métricas.

**Fuentes de sección**
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)
- [kh-ha-core.mjs:1-83](file://src/lib/kh-ha-core.mjs#L1-L83)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

## Vista general de la arquitectura

```mermaid
flowchart TD
Solicitud["Solicitud entrante"] --> Auth{"¿Autenticación válida?"}
Auth --> |No| ErrorAuth["Error 401 o 403"]
Auth --> |Sí| Ruta{"Ruta"}
Ruta --> |"/api/aula/peer-review"| PeerReview["Validación entre pares"]
Ruta --> |"/api/aula/asistente"| AsistenteEstudiante["Asistente socrático"]
Ruta --> |"/api/operacion/asistente-cohorte"| AsistenteOperador["Diagnóstico de cohorte"]
PeerReview --> EstrategiaPrivacidad{"¿Privacidad compartible o publicable?"}
EstrategiaPrivacidad --> |Sí| Anonimizar["Aplicar anonimización"]
EstrategiaPrivacidad --> |No| Excluir["Excluir de lista de pares"]
AsistenteEstudiante --> Biblioteca["Biblioteca personal"]
Biblioteca --> Qdrant["Búsqueda autorizada"]
Qdrant --> Telemetria["Telemetría Home Assistant opcional"]
Telemetria --> RespuestaEstudiante["Respuesta pedagógica"]
AsistenteOperador --> FiltroMarca["Filtro por marca y programa"]
FiltroMarca --> Diagnostico["Diagnóstico agregado"]
Diagnostico --> RespuestaOperador["Respuesta no resolutoria"]
```

[Este diagrama muestra un flujo conceptual y no mapea directamente un archivo único.]

## Análisis detallado por componente

### Revisión entre pares: modelo de datos y reglas

El modelo de revisión entre pares depende de tres capas:

1. **ACL de identidad**: `resolveSubjectKey` genera un identificador estable a partir de `subject_key`, `documentId` o `id`.
2. **Elegibilidad pública**: `isEntregaPublicPortfolioEligible` exige estado `aprobada` y privacidad compatible.
3. **Validación estricta**: `validatePeerReviewSubmission` aplica reglas de autoevaluación, matrícula, comentario y rúbrica.

```mermaid
flowchart TD
Entrada["Entrada de revisión"] --> EntregaExiste{"¿Entrega existe?"}
EntregaExiste --> |No| Error404["Error 404"]
EntregaExiste --> |Sí| RevisorIdentificado{"¿Revisor identificado?"}
RevisorIdentificado --> |No| Error401["Error 401"]
RevisorIdentificado --> |Sí| AutoEvaluacion{"¿Es autoevaluación?"}
AutoEvaluacion --> |Sí| Error403Self["Error 403 self_review_forbidden"]
AutoEvaluacion --> |No| MatriculaElegible{"¿Matrícula activa o completada en el programa?"}
MatriculaElegible --> |No| Error403Peer["Error 403 peer_not_enrolled"]
MatriculaElegible --> |Sí| ComentarioValido{"¿Comentario válido?"}
ComentarioValido --> |No| Error400Comment["Error 400 comentario corto"]
ComentarioValido --> |Sí| Rúbrica{"¿Rúbrica válida?"}
Rúbrica --> |No| Error400Rubric["Error 400 rúbrica inválida"]
Rúbrica --> |Sí| Actualizar["Actualizar revisiones_pares_json"]
Actualizar --> Emitir["Emitir evento XAPI"]
Emitir --> Respuesta["Respuesta consolidada"]
```

**Fuentes del diagrama**
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)

**Fuentes de sección**
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)

### Asistente estudiantil: flujo de consulta

El asistente estudiantil combina biblioteca personal, búsqueda autorizada y telemetría opcional.

```mermaid
sequenceDiagram
participant Estudiante as "Estudiante"
participant Asistente as "POST /api/aula/asistente"
participant Biblioteca as "mi-biblioteca-loader"
participant Qdrant as "kh-rag-qdrant"
participant HA as "kh-ha.ts"
participant Xapi as "kh-xapi.ts"
Estudiante->>Asistente : "query, mode, recursoSlug, leccionSlug"
Asistente->>Asistente : "validar sesión y modo"
Asistente->>Biblioteca : "cargar biblioteca personal"
Asistente->>Qdrant : "buscar fragmentos autorizados"
Qdrant-->>Asistente : "hits, available, filterApplied"
Asistente->>HA : "fetchReadOnlyHaTelemetry"
HA-->>Asistente : "telemetry summary o fallback"
Asistente->>Xapi : "emitir evento diagnosed"
Asistente-->>Estudiante : "respuesta pedagógica"
```

**Fuentes del diagrama**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

**Fuentes de sección**
- [asistente.ts:23-133](file://src/pages/api/aula/asistente.ts#L23-L133)
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)

### Asistente de cohorte: flujo operativo

El asistente de cohorte es un punto de integración operativa. No requiere contexto `(subject_key, programa, edicion)` explícito en el cuerpo; filtra por marca y programa según la sesión del operador y los datos cargados.

```mermaid
flowchart TD
Operador["Operador"] --> Endpoint["POST /api/operacion/asistente-cohorte"]
Endpoint --> OperadorAuth{"¿Operador autorizado?"}
OperadorAuth --> |No| ErrorOperador["Error de autorización"]
OperadorAuth --> |Sí| Carga["Cargar entregas y recursos"]
Carga --> Marca{"¿Coincide con marca permitida?"}
Marca --> |No| Excluir["Excluir entrega o recurso"]
Marca --> |Sí| FiltroPrograma{"¿programaSlug coincide?"}
FiltroPrograma --> |Sí| FiltroRecurso{"¿recursoSlug coincide?"}
FiltroRecurso --> |Sí| Diagnostico["Calcular diagnóstico"]
FiltroRecurso --> |No| Diagnostico
FiltroPrograma --> |No| Diagnostico
Diagnostico --> Query{"¿Hay query y slugs autorizados?"}
Query --> |Sí| Qdrant["Buscar en Qdrant"]
Qdrant --> Copiloto["Construir copiloto aumentado"]
Query --> |No| SoloDiagnostico["Devolver solo diagnóstico"]
Copiloto --> Respuesta["Respuesta no resolutoria"]
SoloDiagnostico --> Respuesta
```

**Fuentes del diagrama**
- [asistente-cohorte.ts:11-93](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L93)

**Fuentes de sección**
- [asistente-cohorte.ts:11-93](file://src/pages/api/operacion/asistente-cohorte.ts#L11-L93)

### Modelo de comunidad y roles

`kh-comunidad-core.mjs` define tipos de contribución, estados de moderación y roles de participante. Aunque no es el núcleo de la revisión entre pares, ayuda a interpretar alias públicos, reconocimiento White Hat y escalera de participación.

```mermaid
classDiagram
class ComunidadCore {
+CONTRIBUTION_TYPES
+MODERATION_STATES
+PARTICIPANT_ROLES
+sanitizePublicAlias(rawAlias, fallback)
+isContributionPublic(raw)
+projectPublicContribution(raw)
+validateContributionInput(raw)
+applyWhiteHatAppreciation(input)
+summarizeParticipationLadder(items)
}
class RevisionEntrePares {
+entrega
+reviewerSubjectKey
+reviewerNombre
+reviewerMatriculas
+rubricScores
+comentario
}
ComunidadCore --> RevisionEntrePares : "contexto de alias y rol"
```

**Fuentes del diagrama**
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

**Fuentes de sección**
- [kh-comunidad-core.mjs:1-182](file://src/lib/kh-comunidad-core.mjs#L1-L182)

## Análisis de dependencias

Las dependencias más relevantes son:

- `peer-review.ts` depende de `kh-portfolio-core.mjs`, `evidencias-acl.mjs`, `kh-projects-loader.ts`, `kh-xapi.ts` y `strapi`.
- `asistente.ts` depende de `kh-ha.ts`, `kh-rag-core.mjs`, `kh-rag-qdrant`, `mi-biblioteca-loader`, `portal-auth` y `kh-xapi.ts`.
- `asistente-cohorte.ts` depende de `kh-governance-core.mjs`, `kh-rag-core.mjs`, `kh-rag-qdrant`, `operacion-recursos-auth` y `strapi`.
- `kh-ha.ts` depende de `kh-ha-core.mjs` y `redis`.

```mermaid
graph LR
PeerReview["peer-review.ts"] --> Portfolio["kh-portfolio-core.mjs"]
PeerReview --> Acl["evidencias-acl.mjs"]
PeerReview --> Projects["kh-projects-loader.ts"]
PeerReview --> Xapi["kh-xapi.ts"]
Asistente["asistente.ts"] --> Ha["kh-ha.ts"]
Asistente --> RagCore["kh-rag-core.mjs"]
Asistente --> Qdrant["kh-rag-qdrant"]
OperacionAsistente["asistente-cohorte.ts"] --> Governance["kh-governance-core.mjs"]
OperacionAsistente --> RagCore
OperacionAsistente --> Qdrant
Ha --> HaCore["kh-ha-core.mjs"]
```

**Fuentes del diagrama**
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

**Fuentes de sección**
- [peer-review.ts:1-170](file://src/pages/api/aula/peer-review.ts#L1-L170)
- [asistente.ts:1-134](file://src/pages/api/aula/asistente.ts#L1-L134)
- [asistente-cohorte.ts:1-94](file://src/pages/api/operacion/asistente-cohorte.ts#L1-L94)
- [kh-ha.ts:1-87](file://src/lib/kh-ha.ts#L1-L87)

## Consideraciones de rendimiento

- **Consultas a Strapi**: `peer-review.ts` realiza múltiples llamadas a `matriculas` y `entregas-practicas`. Limita el tamaño de página y evita populados innecesarios cuando sea posible.
- **Búsqueda en Qdrant**: `asistente.ts` y `asistente-cohorte.ts` usan `limit: 4`. Mantén ese límite bajo para reducir latencia y consumo de memoria.
- **Telemetría de Home Assistant**: `kh-ha.ts` usa caché Redis con TTL de 120 segundos y timeout de 3500 ms. Esto protege al asistente si Home Assistant tarda o falla.
- **Eventos XAPI**: `kh-xapi.ts` persiste eventos de forma asíncrona respecto a la respuesta crítica. Un fallo no debe bloquear la experiencia principal.
- **Filtrado local**: `asistente-cohorte.ts` carga hasta 200 entregas y 100 recursos. En producción, considera paginación adicional o índices específicos si el volumen crece.

[Esta sección ofrece orientación general sin analizar líneas específicas de código.]

## Guía de solución de problemas

### Cohorte inexistente o sin matrícula activa

Si el revisor no tiene matrícula activa o completada en el programa objetivo, `validatePeerReviewSubmission` devuelve `peer_not_enrolled`. Verifica:

- Que la matrícula exista.
- Que su estado sea `activa` o `completada`.
- Que el `programa.documentId` coincida con el de la entrega.

**Fuentes de sección**
- [kh-portfolio-core.mjs:162-177](file://src/lib/kh-portfolio-core.mjs#L162-L177)

### Identidad no autorizada

Si `resolveStudentIdentity` no encuentra estudiante, `peer-review.ts` devuelve `No se pudo resolver la identidad del revisor.` con estado 403. Verifica:

- `session.subjectKey`.
- `session.estudianteDocumentId`.
- `session.email`.

**Fuentes de sección**
- [peer-review.ts:107-114](file://src/pages/api/aula/peer-review.ts#L107-L114)
- [kh-projects-loader.ts:10-55](file://src/lib/kh-projects-loader.ts#L10-L55)

### Concesiones de acceso bloqueadas

Si el estudiante no tiene AccessGrant vigente, `asistente.ts` devuelve `blocked: true` con código `no_active_access_grants`. Verifica:

- Biblioteca personal cargada.
- Slugs autorizados.
- Estado de AccessGrant.

**Fuentes de sección**
- [asistente.ts:73-86](file://src/pages/api/aula/asistente.ts#L73-L86)

### Home Assistant no disponible

`kh-ha.ts` devuelve `available: false` con razones como `not_configured`, `ha_http_4xx`, `no_whitelisted_metrics` o `ha_unreachable_fallback`. Verifica:

- `HOME_ASSISTANT_URL`.
- `HOME_ASSISTANT_TOKEN`.
- `HOME_ASSISTANT_ENTITY_ALLOWLIST`.

**Fuentes de sección**
- [kh-ha.ts:26-86](file://src/lib/kh-ha.ts#L26-L86)
- [kh-ha-core.mjs:19-83](file://src/lib/kh-ha-core.mjs#L19-L83)

### Comentarios demasiado cortos

`validatePeerReviewSubmission` exige al menos 15 caracteres. Si el comentario es menor, devuelve error 400.

**Fuentes de sección**
- [kh-portfolio-core.mjs:179-182](file://src/lib/kh-portfolio-core.mjs#L179-L182)

## Conclusión

`POST /api/aula/peer-review` y los asistentes pedagógicos son complementos útiles, pero no reemplazan la revisión operativa ni el cálculo de progreso. La revisión entre pares aporta retroalimentación entre compañeros y métricas auxiliares; el asistente estudiantil apoya el aprendizaje socrático; el asistente de cohorte apoya al operador con diagnóstico agregado.

Para mantener consistencia:

- Usa `subject_key` como identidad canónica.
- Respeta niveles de privacidad y anonimización.
- Valida matrícula antes de permitir revisión entre pares.
- Maneja Home Assistant como dependencia opcional.
- Mide latencia en Strapi, Qdrant y Home Assistant.
- Registra eventos XAPI para trazabilidad pedagógica.