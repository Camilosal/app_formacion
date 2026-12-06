# Learning experience: classroom, progress and submissions

<cite>
**Referenced Files in This Document**
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [schema.json (entrega-practica)](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [schema.json (progreso-leccion)](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json)
- [LessonNavigation.astro](file://src/components/aula/LessonNavigation.astro)
- [lesson-structure-core.mjs](file://src/lib/lesson-structure-core.mjs)
- [aula-offline-core.mjs](file://src/lib/aula-offline-core.mjs)
- [bloques.ts](file://src/pages/api/operacion/cursos/lecciones/bloques.ts)
- [learning-dashboard.mjs](file://src/lib/learning-dashboard.mjs)
- [BarnizadoCalculator.tsx](file://src/components/aula/tools/BarnizadoCalculator.tsx)
- [BioCorralRacionCalculator.tsx](file://src/components/aula/tools/BioCorralRacionCalculator.tsx)
- [VapMatrixTool.tsx](file://src/components/aula/tools/VapMatrixTool.tsx)
- [NativeLessonToolHost.tsx](file://src/components/aula/tools/NativeLessonToolHost.tsx)
- [toolPersistence.ts](file://src/components/aula/tools/toolPersistence.ts)
- [kh11-sessions-projection.ts](file://src/lib/kh11-sessions-projection.ts)
- [kh11-mi-acompanamiento-core.mjs](file://src/lib/kh11-mi-acompanamiento-core.mjs)
- [acompanamiento.astro](file://src/pages/mi-aprendizaje/acompanamiento.astro)
- [03-modelo-misiones-vivas.md](file://docs/kh-ped-01/03-modelo-misiones-vivas.md)
- [05-competencias-y-evaluacion.md](file://docs/kh-ped-01/05-competencias-y-evaluacion.md)
</cite>

## Table of Contents
- Product Overview
- Core Business Flows
- Feature Module List
- Data & State
- Key Constraints & Boundaries

## Product Overview
This document explains the learner-facing classroom experience in the Iwage training portal: how learners track lesson progress, submit practical work, store evidence securely, receive peer feedback, participate in scheduled accompaniment sessions, and move toward certification. It also describes the reviewer perspective for evaluating evidence and suggesting approval or requested adjustments.

The product is the Iwage Hub training portal. Learners discover programs, enroll, study lessons, complete quizzes and checklists, submit practice artifacts, participate in peer review, attend scheduled accompaniment sessions, and earn verifiable credentials when they demonstrate observable performance. Reviewers and facilitators evaluate evidence using a four-level rubric and provide actionable feedback.

The pedagogical model behind these flows is “living missions”: problem-first sprints that combine digital lessons, field practice, mandatory error reporting, reflective writing, peer review, follow-up transfer checks, and optional specialist accompaniment. Progress tracking measures participation and comprehension, while only evaluated practical performance validates competence.

Lessons are now organized by pedagogical stations. A canonical lesson structure includes introduction, knowledge capsule, downloadable resources, interactive tool, evaluation, deliverable, and application challenge. The classroom surface supports collapsible navigation panels, focus mode, offline drafts, audio items, native calculators, and a learning dashboard that highlights active courses, next lessons, pending tasks, and upcoming sessions.

## Core Business Flows
This section maps the main journeys from both the learner and reviewer perspectives.

### Learner journey: lesson progress
A learner opens a lesson, completes checklist items, answers situational quiz questions, uses native tools, and marks the lesson as completed. The system records per-lesson progress, recalculates program completion percentage, updates enrollment status to completed when all lessons are finished, emits learning events, and notifies the training system.

```mermaid
flowchart TD
Start(["Learner opens lesson"]) --> Action["Complete checklist, quiz, and optional native tool"]
Action --> SubmitProgress["Submit lesson progress"]
SubmitProgress --> ValidateSession["Validate learner session and enrollment"]
ValidateSession --> PersistProgress["Create or update lesson progress record"]
PersistProgress --> RecalcProgram["Recalculate program completion percentage"]
RecalcProgram --> UpdateEnrollment{"Program 100%?"}
UpdateEnrollment --> |Yes| MarkCompleted["Mark enrollment completed and notify"]
UpdateEnrollment --> |No| ReturnSummary["Return progress summary"]
MarkCompleted --> ReturnSummary
```

**Diagram sources**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

**Section sources**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

### Learner journey: practical submission
A learner submits a practical delivery for a lesson. The request can include text evidence, an optional external reference link, an optional file attachment, and required pedagogical fields such as metacognitive reflection and observed errors. The server validates payload size, allowed file types, minimum description length, and program rules. Evidence is stored privately with access controlled by ownership or operator permissions. A notification and learning event are emitted, and the learner receives a private download link.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant AulaAPI as "Aula Submissions API"
participant Storage as "Private Evidence Storage"
participant Strapi as "Strapi Records"
participant Notify as "Training Notifications"
Learner->>AulaAPI : POST submission with text, optional file, and reflection
AulaAPI->>AulaAPI : Validate session, enrollment, payload, and pedagogical fields
AulaAPI->>Strapi : Create or update entrega-practica record
alt File attached
AulaAPI->>Storage : Write private evidence file with subject key and SHA-256
Storage-->>AulaAPI : Private path and metadata
AulaAPI->>Strapi : Store private metadata and set privacy
end
AulaAPI->>Notify : Emit entrega.enviada event
AulaAPI-->>Learner : Submission result with private archive URL
```

**Diagram sources**
- [entregas.ts:11-223](file://src/pages/api/aula/entregas.ts#L11-L223)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

**Section sources**
- [entregas.ts:11-223](file://src/pages/api/aula/entregas.ts#L11-L223)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

### Peer review journey: learner as reviewer
A learner can review anonymized or authorized peer deliveries from active cohorts. The list endpoint filters out the current learner’s own work and shows only eligible submissions based on privacy settings. The review endpoint validates the reviewer identity, scores each rubric dimension, computes average and suggested approval, stores peer reviews, and emits a learning event.

```mermaid
sequenceDiagram
participant Reviewer as "Peer Reviewer"
participant PeerAPI as "Peer Review API"
participant Strapi as "Strapi Records"
participant XAPI as "Learning Events"
Reviewer->>PeerAPI : GET entregas pares by program
PeerAPI->>Strapi : Load active enrollments and eligible deliveries
PeerAPI-->>Reviewer : Anonymized or authorized peer submissions
Reviewer->>PeerAPI : POST rubric scores and comment
PeerAPI->>Strapi : Save revisiones_pares_json
PeerAPI->>XAPI : Emit peer_reviewed event
PeerAPI-->>Reviewer : Review result and total peer reviews
```

**Diagram sources**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)

**Section sources**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)

### Reviewer journey: evaluation and feedback
Reviewers evaluate evidence using the standard four-level rubric across diagnosis, execution, error management, and documentation. The default approval threshold requires at least Level 3 in execution and Level 2 in the other dimensions, unless a critical safety failure is present. When thresholds are not met, the system suggests “requested adjustments” so the learner can improve and resubmit.

```mermaid
flowchart TD
Start(["Reviewer opens evidence"]) --> Score["Score A, B, C, D dimensions"]
Score --> CheckSafety{"Critical safety failure?"}
CheckSafety --> |Yes| SuggestAdjust["Suggest ajustes_solicitados"]
CheckSafety --> |No| CheckThresholds{"B >= 3 and A,C,D >= 2?"}
CheckThresholds --> |Yes| SuggestApprove["Suggest aprobada"]
CheckThresholds --> |No| SuggestAdjust
SuggestApprove --> SaveReview["Save rubric and feedback"]
SuggestAdjust --> SaveReview
```

**Diagram sources**
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)
- [05-competencias-y-evaluacion.md:24-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L24-L39)

**Section sources**
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)
- [05-competencias-y-evaluacion.md:24-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L24-L39)

### Learner journey: persistent accompaniment agenda projection
Beneficiary sessions are projected into a single, sorted agenda by consolidating entitlement-derived sessions, Reservas reservations, Strapi expedientes, and local entitlement holdings. The projection returns `syncStatus: 'ok'` when all consulted sources succeed and `syncStatus: 'degraded'` when remote services fail. Degradation never hides available information; it surfaces a warning, preserves locally reconciled data, and offers a retry action.

```mermaid
flowchart TD
LoadDerechos["Load rights, habilitaciones, and expedientes"] --> BaseSessions["Extract base beneficiary sessions"]
BaseSessions --> ReservasCall["Call Reservas API"]
ReservasCall --> ReservasOk{"HTTP success and reservations?"}
ReservasOk --> |Yes| MergeReservations["Merge reservations and meeting access"]
ReservasOk --> |No| MarkDegraded["Set syncStatus='degraded' and capture error"]
MergeReservations --> ExpedientesFetch["Fetch Strapi expedientes"]
ExpedientesFetch --> OpenHolds["Add open retention operations"]
OpenHolds --> Sort["Sort by start time"]
MarkDegraded --> Sort
Sort --> ReturnProjection["Return sesiones, syncStatus, syncError"]
```

**Diagram sources**
- [kh11-sessions-projection.ts:32-194](file://src/lib/kh11-sessions-projection.ts#L32-L194)
- [kh11-mi-acompanamiento-core.mjs:179-209](file://src/lib/kh11-mi-acompanamiento-core.mjs#L179-L209)
- [acompanamiento.astro:47-54](file://src/pages/mi-aprendizaje/acompanamiento.astro#L47-L54)
- [acompanamiento.astro:130-146](file://src/pages/mi-aprendizaje/acompanamiento.astro#L130-L146)

**Section sources**
- [kh11-sessions-projection.ts:32-194](file://src/lib/kh11-sessions-projection.ts#L32-L194)
- [kh11-mi-acompanamiento-core.mjs:179-209](file://src/lib/kh11-mi-acompanamiento-core.mjs#L179-L209)
- [acompanamiento.astro:47-54](file://src/pages/mi-aprendizaje/acompanamiento.astro#L47-L54)
- [acompanamiento.astro:130-146](file://src/pages/mi-aprendizaje/acompanamiento.astro#L130-L146)

## Feature Module List
This section summarizes the modules that shape the classroom experience, their user value, and acceptance criteria derived from the implementation.

### Lesson progress tracker
- Responsibility: Record per-lesson state, checklist completion, quiz score, completion timestamp, and program completion percentage.
- User value: Learners see immediate, accurate progress; the system recognizes when a program is fully completed.
- Acceptance criteria:
  - Only authenticated learners enrolled in an active or completed enrollment can update progress.
  - Quiz scores are clamped between 0 and 100.
  - Program completion triggers enrollment completion and a completion notification.
  - Learning events capture attempted, completed, or diagnosed actions.

**Section sources**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

### Practical submission and evidence storage
- Responsibility: Accept text evidence, optional external links, optional files, and pedagogical reflection; validate payloads; store evidence privately; emit notifications and learning events.
- User value: Learners submit real-world artifacts safely and receive a private, permission-controlled download link.
- Acceptance criteria:
  - File size must not exceed 10 MB.
  - Allowed formats include images, PDF, Word, Excel, CSV, TXT, and ZIP.
  - Text evidence, external reference, or file attachment is required.
  - Metacognitive reflection is required when program rules demand it.
  - Approved deliveries cannot be resubmitted for the same lesson.
  - Private evidence is stored under a subject-scoped path and accessed through a signed endpoint.

**Section sources**
- [entregas.ts:11-223](file://src/pages/api/aula/entregas.ts#L11-L223)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)

### Peer review interface
- Responsibility: Show eligible peer deliveries and accept structured rubric scores and comments.
- User value: Learners give constructive feedback and learn from peers without exposing private owner identities unless explicitly allowed.
- Acceptance criteria:
  - Only active or completed cohort enrollments are considered.
  - Own deliveries are excluded from the peer list.
  - Privacy modes control visibility: owner-only, anonymized cohort sharing, or authorized publication.
  - Rubric validation enforces integer scores from 1 to 4.
  - Peer review results are persisted and reported through learning events.

**Section sources**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)

### Four-level rubric evaluation
- Responsibility: Normalize rubric input, compute averages, detect critical safety failures, and suggest approval or requested adjustments.
- User value: Reviewers apply consistent, transparent criteria focused on observable performance rather than binary pass/fail grades.
- Acceptance criteria:
  - Default threshold is Level 3 in execution and Level 2 in diagnosis, error management, and documentation.
  - Critical safety failures force adjustment requests.
  - Scores map to Incipiente, Básico, Sólido, and Destacado levels.
  - Evaluation output includes dimension scores, average, reasons for non-approval, and suggested revision state.

**Section sources**
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)
- [05-competencias-y-evaluacion.md:24-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L24-L39)

### Evidence privacy and access control
- Responsibility: Resolve learner identity keys and enforce ownership or scoped operator access for evidence downloads.
- User value: Private evidence is never publicly linked; only owners, authorized reviewers, or scoped operators can access files.
- Acceptance criteria:
  - Owner access matches either document ID or subject key.
  - Operators require explicit review permission and brand or program scope.
  - Anonymous fallback identifiers prevent accidental exposure of internal IDs.

**Section sources**
- [evidencias-acl.mjs:3-77](file://src/lib/evidencias-acl.mjs#L3-L77)

### Lesson structure by pedagogical stations
- Responsibility: Define, validate, derive, and project a canonical lesson structure composed of introduction, knowledge capsule, downloadable resources, interactive tool, evaluation, deliverable, and application challenge.
- User value: Authors create predictable, pedagogically coherent lessons while preserving legacy blocks.
- Acceptance criteria:
  - Introduction, knowledge capsule, and application challenge are required.
  - Evaluation or deliverable satisfies verification requirements.
  - Audio items support private uploads or safe HTTPS URLs.
  - Native tools use validated tool identifiers; external tools use safe URLs.
  - Legacy blocks are mapped into stations without losing existing content.
  - Structure can be projected back into Strapi Dynamic Zone blocks.

```mermaid
flowchart TD
Legacy["Legacy bloques"] --> Derive["deriveLessonStructureFromBlocks"]
Explicit["estructura_json"] --> Validate["validateAndNormalizeLessonStructure"]
Derive --> Canonical["Canonical lesson structure"]
Validate --> Canonical
Canonical --> Minimums["evaluateLessonMinimums"]
Canonical --> Project["projectStructureToBloques"]
Project --> Strapi["Strapi lecciones bloques"]
```

**Diagram sources**
- [lesson-structure-core.mjs:6-69](file://src/lib/lesson-structure-core.mjs#L6-L69)
- [lesson-structure-core.mjs:121-173](file://src/lib/lesson-structure-core.mjs#L121-L173)
- [lesson-structure-core.mjs:183-371](file://src/lib/lesson-structure-core.mjs#L183-L371)
- [lesson-structure-core.mjs:376-623](file://src/lib/lesson-structure-core.mjs#L376-L623)
- [lesson-structure-core.mjs:644-747](file://src/lib/lesson-structure-core.mjs#L644-L747)
- [lesson-structure-core.mjs:753-800](file://src/lib/lesson-structure-core.mjs#L753-L800)

**Section sources**
- [lesson-structure-core.mjs:6-69](file://src/lib/lesson-structure-core.mjs#L6-L69)
- [lesson-structure-core.mjs:121-173](file://src/lib/lesson-structure-core.mjs#L121-L173)
- [lesson-structure-core.mjs:183-371](file://src/lib/lesson-structure-core.mjs#L183-L371)
- [lesson-structure-core.mjs:376-623](file://src/lib/lesson-structure-core.mjs#L376-L623)
- [lesson-structure-core.mjs:644-747](file://src/lib/lesson-structure-core.mjs#L644-L747)
- [lesson-structure-core.mjs:753-800](file://src/lib/lesson-structure-core.mjs#L753-L800)

### Lesson navigation and collapsible panels
- Responsibility: Render program return links, course progress, module headings, lesson links, completion markers, and collapsible navigation behavior.
- User value: Learners navigate modules efficiently, see completion status, and keep the table of contents accessible in drawers or desktop sidebars.
- Acceptance criteria:
  - Active lesson is highlighted.
  - Completed lessons show a success marker.
  - Desktop navigation remains open while mobile users can toggle manually.
  - Links point to public program slugs and lesson slugs.

**Section sources**
- [LessonNavigation.astro:1-105](file://src/components/aula/LessonNavigation.astro#L1-L105)

### Offline classroom mode and draft persistence
- Responsibility: Build draft keys, sanitize local drafts, detect pending submissions, and merge client drafts with server state.
- User value: Learners continue working when connectivity drops and restore unfinished checklists or deliverables after reconnecting.
- Acceptance criteria:
  - Draft keys are scoped to matricula and lesson.
  - Checklist entries are deduplicated and trimmed.
  - Deliverable text fields are bounded.
  - Server state wins unless the client draft is explicitly dirty.
  - Pending deliverable drafts are restored when available.

**Section sources**
- [aula-offline-core.mjs:1-101](file://src/lib/aula-offline-core.mjs#L1-L101)

### Lesson blocks API
- Responsibility: Validate and persist either a canonical lesson structure or legacy bloques, project structure into blocks, and return minimum lesson evaluation.
- User value: Studio authors save structured lessons consistently while keeping Strapi block compatibility.
- Acceptance criteria:
  - Admin session validation is enforced.
  - `estructura_json` is normalized before projection.
  - Bloques are validated after projection.
  - Published lesson data is returned with minimums.
  - Legacy bloques can still be saved directly.

**Section sources**
- [bloques.ts:1-107](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L1-L107)

### Native lesson tools and calculators
- Responsibility: Host native React 19 calculators inside lessons, persist local scenarios, optionally sync tool executions, and render unknown tools safely.
- User value: Learners run domain-specific calculations, save scenarios locally, and record tool usage as part of lesson progress.
- Acceptance criteria:
  - BarnizadoCalculator computes wax and oil quantities from area and coats.
  - BioCorralRacionCalculator estimates daily feed, weekly consumption, and conversion.
  - VapMatrixTool evaluates physical, legal, regulatory, and environmental viability.
  - Local storage survives page reloads within the same matricula and lesson.
  - Tool execution posts progress updates when online and authenticated.
  - Unknown tool identifiers display a warning instead of crashing.

```mermaid
flowchart TD
Input["User inputs"] --> Calculator["Native calculator component"]
Calculator --> LocalState["localStorage scenario"]
LocalState --> Sync["recordToolExecution"]
Sync --> Online{"Online and authenticated?"}
Online --> |Yes| ProgressAPI["POST /api/aula/progreso"]
Online --> |No| LocalOnly["Scenario saved locally"]
ProgressAPI --> Result["Synced or queued message"]
LocalOnly --> Result
```

**Diagram sources**
- [BarnizadoCalculator.tsx:1-111](file://src/components/aula/tools/BarnizadoCalculator.tsx#L1-L111)
- [BioCorralRacionCalculator.tsx:1-120](file://src/components/aula/tools/BioCorralRacionCalculator.tsx#L1-L120)
- [VapMatrixTool.tsx:1-106](file://src/components/aula/tools/VapMatrixTool.tsx#L1-L106)
- [NativeLessonToolHost.tsx:1-52](file://src/components/aula/tools/NativeLessonToolHost.tsx#L1-L52)
- [toolPersistence.ts:1-103](file://src/components/aula/tools/toolPersistence.ts#L1-L103)

**Section sources**
- [BarnizadoCalculator.tsx:1-111](file://src/components/aula/tools/BarnizadoCalculator.tsx#L1-L111)
- [BioCorralRacionCalculator.tsx:1-120](file://src/components/aula/tools/BioCorralRacionCalculator.tsx#L1-L120)
- [VapMatrixTool.tsx:1-106](file://src/components/aula/tools/VapMatrixTool.tsx#L1-L106)
- [NativeLessonToolHost.tsx:1-52](file://src/components/aula/tools/NativeLessonToolHost.tsx#L1-L52)
- [toolPersistence.ts:1-103](file://src/components/aula/tools/toolPersistence.ts#L1-L103)

### Persistent session projection and degraded sync
- Responsibility: Consolidate beneficiary sessions from entitlements, Reservas API calls, Strapi expedientes, and local entitlement holdings; normalize and sanitize sessions; evaluate meeting-link access; sort by start time; and report `syncStatus`.
- User value: Learners always see available sessions even when Reservas or Strapi are partially unavailable. Degradation is visible but does not hide confirmed, reconciled, or locally held information.
- Acceptance criteria:
  - Empty subject key returns empty sessions with `syncStatus: 'ok'`.
  - Reservas HTTP or network failures set `syncStatus: 'degraded'` and populate `syncError`.
  - Strapi expedientes fetch failures do not replace successful Reservas data.
  - Open retention operations appear as `en_revision` when no confirm or release movement exists.
  - Sessions are deduplicated by operation code or reservation code.
  - Meeting access respects actor identity, reservation state, and configured time windows.
  - UI displays a retryable degraded-sync alert while preserving rights and previously reconciled sessions.

```mermaid
flowchart TD
Rights["Entitlements and habilitaciones"] --> Extract["extractBeneficiarySessions"]
Extract --> Merged["mergedMap keyed by operacionId or reservaId"]
Reservas["callReservasPrepaidBooking"] --> Remote["remoteReservations"]
Remote --> MergeRes["merge into mergedMap"]
Expedientes["strapiFetch expedientes"] --> ExpByRef["expByReservaRef"]
ExpByRef --> Enrich["attach acuerdos_compartidos and notasCompartidas"]
Merged --> OpenHolds["add open retention operations"]
OpenHolds --> Sanitize["sanitizeSessionForBeneficiary"]
Sanitize --> Access["evaluateMeetingLinkAccess"]
Access --> Sort["sort by inicioIso"]
Sort --> Output["sesiones + syncStatus + syncError"]
```

**Diagram sources**
- [kh11-sessions-projection.ts:32-194](file://src/lib/kh11-sessions-projection.ts#L32-L194)
- [kh11-mi-acompanamiento-core.mjs:179-209](file://src/lib/kh11-mi-acompanamiento-core.mjs#L179-L209)
- [kh11-mi-acompanamiento-core.mjs:215-260](file://src/lib/kh11-mi-acompanamiento-core.mjs#L215-L260)
- [acompanamiento.astro:130-146](file://src/pages/mi-aprendizaje/acompanamiento.astro#L130-L146)

**Section sources**
- [kh11-sessions-projection.ts:32-194](file://src/lib/kh11-sessions-projection.ts#L32-L194)
- [kh11-mi-acompanamiento-core.mjs:179-209](file://src/lib/kh11-mi-acompanamiento-core.mjs#L179-L209)
- [kh11-mi-acompanamiento-core.mjs:215-260](file://src/lib/kh11-mi-acompanamiento-core.mjs#L215-L260)
- [acompanamiento.astro:47-54](file://src/pages/mi-aprendizaje/acompanamiento.astro#L47-L54)
- [acompanamiento.astro:130-146](file://src/pages/mi-aprendizaje/acompanamiento.astro#L130-L146)

### Learning dashboard highlights
- Responsibility: Compute active count, completed count, certificate count, pending tasks, next lesson, and next session.
- User value: Learners quickly resume incomplete programs and see upcoming cohort activities.
- Acceptance criteria:
  - Active items require valid access.
  - Enrolled items require program slug and matricula.
  - Next learning item skips fully completed enrollments.
  - Continue-learning link prefers first lesson when available.
  - Pending tasks are limited to three.

**Section sources**
- [learning-dashboard.mjs:1-26](file://src/lib/learning-dashboard.mjs#L1-L26)

## Data & State
This section describes the core data models and state transitions relevant to classroom experience, progress, submissions, evidence, peer review, lesson structure, native tools, and persistent session projection.

### Core models
- Enrollment: connects learner, program, module, and lesson structure; tracks activity state, completion percentage, and completion timestamp.
- Lesson progress: one record per enrollment and lesson; tracks state, checklist flags, quiz score, time spent, completion timestamp, and optional tool execution metadata.
- Practical delivery: one record per enrollment and lesson; tracks origin, text evidence, private file metadata, privacy mode, review state, instructor feedback, reflection, observed errors, peer reviews, and consent timestamps.
- Lesson structure: canonical object describing pedagogical stations, including introduction, capsule items, downloadable resources, native or external tools, evaluation, deliverable, and application challenge.
- Tool state: per matricula, lesson, and tool identifier; stores inputs, saved label, and last update timestamp.
- Projected session: consolidated view combining base entitlement sessions, Reservas reservations, Strapi expedientes, open retention operations, sanitized fields, shared agreements, notes, and meeting access.

```mermaid
erDiagram
MATRICULA {
string documentId PK
string codigo
string estado
number progreso_pct
datetime completada_at
}
PROGRESO_LECCION {
string documentId PK
string matricula FK
string leccion FK
enum estado
json checklist_marcado_json
int puntaje_quiz
int tiempo_segundos
datetime completada_at
}
ENTREGA_PRACTICA {
string documentId PK
string matricula FK
string leccion FK
enum origen
text evidencia_texto
string archivo_privado_ruta
string archivo_privado_nombre
string archivo_privado_mime
string archivo_privado_sha256
enum privacidad
string external_practice_ref
enum estado_revision
text feedback_instructor
text reflexion_metacognitiva
text error_observado_emt
json rubrica_evaluacion_json
json revisiones_pares_json
datetime revisado_at
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string autor_alias_publico
}
LESION_STRUCTURE {
object estructura_json
array bloques
}
TOOL_STATE {
string key PK
string matricula
string leccion
string toolId
json data
string savedLabel
datetime updatedAt
}
PROJECTED_SESSION {
string reservaId
string operacionId
string derechoDocumentId
string beneficiarioSubjectKey
string especialistaAsignadoSubjectKey
string especialistaNombre
string estado
boolean reconciliacion_pendiente
string inicioIso
string finIso
string modalidad
string meetingUrl
number versionMonotonica
string recursoSlug
string recursoTitulo
json acuerdos_compartidos
string notasCompartidas
json meetingAccess
}
MATRICULA ||--o{ PROGRESO_LECCION : "has many lesson progresses"
MATRICULA ||--o{ ENTREGA_PRACTICA : "has many practical deliveries"
MATRICULA ||--o{ TOOL_STATE : "has many tool states"
```

**Diagram sources**
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)
- [lesson-structure-core.mjs:121-173](file://src/lib/lesson-structure-core.mjs#L121-L173)
- [toolPersistence.ts:8-12](file://src/components/aula/tools/toolPersistence.ts#L8-L12)
- [kh11-sessions-projection.ts:115-150](file://src/lib/kh11-sessions-projection.ts#L115-L150)

### Progress state transitions
Lesson progress moves from no progress to in progress to completed. Completion sets a timestamp and contributes to program completion percentage. When all lessons are completed, enrollment becomes completed and a completion notification is emitted.

```mermaid
stateDiagram-v2
[*] --> NoProgress
NoProgress --> InProgress : "attempted"
InProgress --> Completed : "completed"
Completed --> Completed : "quiz or checklist updated"
```

**Diagram sources**
- [progreso.ts:27-103](file://src/pages/api/aula/progreso.ts#L27-L103)

### Delivery state transitions
Practical deliveries start as pending. After peer review and/or instructor evaluation, they become approved or request adjustments. Approved deliveries contribute to certification eligibility.

```mermaid
stateDiagram-v2
[*] --> Pending
Pending --> RequestedAdjustments : "rubric below threshold"
Pending --> Approved : "rubric meets threshold"
RequestedAdjustments --> Pending : "learner resubmits"
RequestedAdjustments --> Approved : "re-evaluation passes"
Approved --> Approved : "locked against duplicate approval"
```

**Diagram sources**
- [entregas.ts:94-131](file://src/pages/api/aula/entregas.ts#L94-L131)
- [kh-competencias-rubrica.mjs:123-146](file://src/lib/kh-competencias-rubrica.mjs#L123-L146)

### Ownership and privacy boundaries
Evidence privacy defaults to owner-only. Learners can choose anonymized cohort sharing or authorized publication. Access control distinguishes owner access, anonymous cohort visibility, and scoped operator review access.

```mermaid
flowchart TD
Upload["Upload evidence"] --> SetPrivacy["Set privacy mode"]
SetPrivacy --> OwnerOnly["Owner-only"]
SetPrivacy --> AnonCohort["Anonymized cohort share"]
SetPrivacy --> AuthorizedPub["Authorized publication"]
OwnerOnly --> OwnerAccess["Owner or scoped operator"]
AnonCohort --> PeerList["Visible to peers if eligible"]
AuthorizedPub --> PublicView["Public view under consent rules"]
```

**Diagram sources**
- [schema.json (entrega-practica):51-55](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L51-L55)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [peer-review.ts:55-77](file://src/pages/api/aula/peer-review.ts#L55-L77)

### Lesson structure state transitions
A lesson begins with legacy blocks or an explicit structure. Validation normalizes content, enforces required stations, and projects compatible blocks. Authors can switch between legacy blocks and canonical structure while preserving existing data.

```mermaid
flowchart TD
Draft["Lesson draft"] --> Input["Legacy bloques or estructura_json"]
Input --> Validate["validateAndNormalizeLessonStructure"]
Validate --> Valid{"Valid?"}
Valid --> |No| Error["Return validation error"]
Valid --> |Yes| Canonical["Normalized lesson structure"]
Canonical --> Minimums["evaluateLessonMinimums"]
Canonical --> Project["projectStructureToBloques"]
Project --> Publish["Publish bloques and estructura_json"]
```

**Diagram sources**
- [lesson-structure-core.mjs:376-623](file://src/lib/lesson-structure-core.mjs#L376-L623)
- [lesson-structure-core.mjs:644-747](file://src/lib/lesson-structure-core.mjs#L644-L747)
- [bloques.ts:36-83](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L36-L83)

### Tool state and offline persistence
Tool state is scoped by matricula, lesson, and tool identifier. Local storage preserves inputs and saved labels. When online and authenticated, tool execution posts progress updates; otherwise, the scenario remains device-local until connectivity returns.

```mermaid
flowchart TD
Load["loadSavedToolState"] --> Inputs["Component inputs"]
Inputs --> Compute["Compute result"]
Compute --> Persist["persistLocalToolState"]
Persist --> Sync["recordToolExecution"]
Sync --> Network{"Network available"}
Network --> |Yes| Post["POST /api/aula/progreso"]
Network --> |No| Queue["Keep local scenario"]
Post --> Feedback["Synced or queued message"]
Queue --> Feedback
```

**Diagram sources**
- [toolPersistence.ts:14-39](file://src/components/aula/tools/toolPersistence.ts#L14-L39)
- [toolPersistence.ts:48-103](file://src/components/aula/tools/toolPersistence.ts#L48-L103)

### Session projection state and degraded sync
Projected sessions begin from entitlement-derived base sessions, then merge Reservas reservations, enrich Strapi expedientes, add open retention operations, sanitize sensitive fields, evaluate meeting access, and sort by start time. If Reservas fails, `syncStatus` becomes `degraded`; Strapi failures are tolerated when other sources remain usable.

```mermaid
stateDiagram-v2
[*] --> BaseSessions
BaseSessions --> ReservasQuery
ReservasQuery --> ReservasSuccess : "HTTP 2xx and reservations"
ReservasQuery --> ReservasFailure : "error or unexpected response"
ReservasSuccess --> EnrichExpedientes
ReservasFailure --> EnrichExpedientes
EnrichExpedientes --> OpenHolds
OpenHolds --> Sanitize
Sanitize --> MeetingAccess
MeetingAccess --> SortedSessions
SortedSessions --> Ok : "syncStatus ok"
ReservasFailure --> Degraded : "syncStatus degraded"
Degraded --> SortedSessions
```

**Diagram sources**
- [kh11-sessions-projection.ts:56-74](file://src/lib/kh11-sessions-projection.ts#L56-L74)
- [kh11-sessions-projection.ts:76-194](file://src/lib/kh11-sessions-projection.ts#L76-L194)
- [kh11-mi-acompanamiento-core.mjs:179-209](file://src/lib/kh11-mi-acompanamiento-core.mjs#L179-L209)
- [kh11-mi-acompanamiento-core.mjs:215-260](file://src/lib/kh11-mi-acompanamiento-core.mjs#L215-L260)

## Key Constraints & Boundaries
- Authentication and enrollment validation protect every progress and submission action.
- Quiz scores are bounded between 0 and 100.
- File uploads are limited to 10 MB and a controlled set of MIME types and extensions.
- Text evidence, external reference, or file attachment is required for a valid submission.
- Metacognitive reflection is required when program rules require it.
- Approved deliveries cannot be resubmitted for the same lesson.
- Private evidence is stored outside public URLs and accessed only after verified permission.
- Peer review excludes the current learner and respects privacy modes.
- Rubric evaluation uses four levels and a default threshold of Level 3 in execution and Level 2 in other dimensions, with critical safety failures forcing adjustment requests.
- Progress tracking separates participation and comprehension from observable performance; only evaluated practical performance validates competence.
- Lesson structures require introduction, knowledge capsule, and application challenge; evaluation or deliverable satisfies verification.
- Audio items require private paths or safe HTTPS URLs.
- Native tools use validated identifiers; external tools require safe URLs.
- Lesson blocks API requires admin authentication and returns normalized structure plus minimum evaluation.
- Offline drafts are scoped to matricula and lesson, sanitize payloads, and merge with server state without overwriting clean server data.
- Tool execution persists locally and posts progress updates only when online and authenticated.
- Persistent session projection returns `syncStatus: 'ok'` when all consulted sources succeed and `syncStatus: 'degraded'` when Reservas or Strapi queries fail.
- Degraded sync exposes a warning and retry action but never hides reconciled entitlements, retained operations, or successfully loaded sessions.
- Meeting access requires authorized participant identity, active reservation state, and a valid time window.
- The living mission model composes existing Strapi collections without creating redundant entities; evidence, progress, peer review, lesson structure, tool state, and projected sessions remain part of the established classroom data model.

**Section sources**
- [progreso.ts:27-141](file://src/pages/api/aula/progreso.ts#L27-L141)
- [entregas.ts:63-131](file://src/pages/api/aula/entregas.ts#L63-L131)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [peer-review.ts:55-169](file://src/pages/api/aula/peer-review.ts#L55-L169)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)
- [lesson-structure-core.mjs:376-623](file://src/lib/lesson-structure-core.mjs#L376-L623)
- [lesson-structure-core.mjs:753-800](file://src/lib/lesson-structure-core.mjs#L753-L800)
- [bloques.ts:18-107](file://src/pages/api/operacion/cursos/lecciones/bloques.ts#L18-L107)
- [aula-offline-core.mjs:10-101](file://src/lib/aula-offline-core.mjs#L10-L101)
- [toolPersistence.ts:48-103](file://src/components/aula/tools/toolPersistence.ts#L48-L103)
- [kh11-sessions-projection.ts:32-194](file://src/lib/kh11-sessions-projection.ts#L32-L194)
- [kh11-mi-acompanamiento-core.mjs:179-209](file://src/lib/kh11-mi-acompanamiento-core.mjs#L179-L209)
- [kh11-mi-acompanamiento-core.mjs:215-260](file://src/lib/kh11-mi-acompanamiento-core.mjs#L215-L260)
- [acompanamiento.astro:130-146](file://src/pages/mi-aprendizaje/acompanamiento.astro#L130-L146)
- [03-modelo-misiones-vivas.md:28-62](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L28-L62)
- [05-competencias-y-evaluacion.md:9-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L9-L39)