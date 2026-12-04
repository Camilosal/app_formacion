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
This document explains the learner-facing classroom experience in the Iwage training portal: how learners track lesson progress, submit practical work, store evidence securely, receive peer feedback, and move toward certification. It also describes the reviewer perspective for evaluating evidence and suggesting approval or requested adjustments.

The product is the Iwage Hub training portal. Learners discover programs, enroll, study lessons, complete quizzes and checklists, submit practice artifacts, participate in peer review, and earn verifiable credentials when they demonstrate observable performance. Reviewers and facilitators evaluate evidence using a four-level rubric and provide actionable feedback.

The pedagogical model behind these flows is “living missions”: problem-first sprints that combine digital lessons, field practice, mandatory error reporting, reflective writing, peer review, and follow-up transfer checks. Progress tracking measures participation and comprehension, while only evaluated practical performance validates competence.

## Core Business Flows
This section maps the main journeys from both the learner and reviewer perspectives.

### Learner journey: lesson progress
A learner opens a lesson, completes checklist items, answers situational quiz questions, and marks the lesson as completed. The system records per-lesson progress, recalculates program completion percentage, updates enrollment status to completed when all lessons are finished, emits learning events, and notifies the training system.

```mermaid
flowchart TD
Start(["Learner opens lesson"]) --> Action["Complete checklist and quiz"]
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

## Data & State
This section describes the core data models and state transitions relevant to classroom experience, progress, submissions, evidence, and peer review.

### Core models
- Enrollment: connects learner, program, module, and lesson structure; tracks activity state, completion percentage, and completion timestamp.
- Lesson progress: one record per enrollment and lesson; tracks state, checklist flags, quiz score, time spent, and completion timestamp.
- Practical delivery: one record per enrollment and lesson; tracks origin, text evidence, private file metadata, privacy mode, review state, instructor feedback, reflection, observed errors, peer reviews, and consent timestamps.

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
MATRICULA ||--o{ PROGRESO_LECCION : "has many lesson progresses"
MATRICULA ||--o{ ENTREGA_PRACTICA : "has many practical deliveries"
```

**Diagram sources**
- [schema.json (progreso-leccion):1-48](file://strapi/src/api/progreso-leccion/content-types/progreso-leccion/schema.json#L1-L48)
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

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
- The living mission model composes existing Strapi collections without creating redundant entities; evidence, progress, and peer review remain part of the established classroom data model.

**Section sources**
- [progreso.ts:27-141](file://src/pages/api/aula/progreso.ts#L27-L141)
- [entregas.ts:63-131](file://src/pages/api/aula/entregas.ts#L63-L131)
- [entregas-core.mjs:40-73](file://src/lib/entregas-core.mjs#L40-L73)
- [peer-review.ts:55-169](file://src/pages/api/aula/peer-review.ts#L55-L169)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)
- [03-modelo-misiones-vivas.md:28-62](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L28-L62)
- [05-competencias-y-evaluacion.md:9-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L9-L39)