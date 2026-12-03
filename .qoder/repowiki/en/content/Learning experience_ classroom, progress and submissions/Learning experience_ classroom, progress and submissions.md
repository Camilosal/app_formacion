# Learning experience: classroom, progress and submissions

<cite>
**Referenced Files in This Document**
- [aula/[programa]/[leccion].astro](file://src/pages/aula/[programa]/[leccion].astro)
- [progreso.ts](file://src/pages/api/aula/progreso.ts)
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [asistente.ts](file://src/pages/api/aula/asistente.ts)
- [entregas-core.mjs](file://src/lib/entregas-core.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
</cite>

## Product Overview

This document describes the learner-facing classroom experience of the Iwage Formation Portal. It explains how students discover lessons, track progress, submit practice evidence, receive feedback, participate in peer review, and see their work in a portfolio. It also explains the reviewer perspective for instructors and operators who evaluate evidence and manage cohort progress.

The portal is not only a content viewer. It is a learning environment where each lesson can include text, videos, downloadable resources, checklists, quizzes, field tasks, and a practical submission form. Progress is tied to enrollment, not just page views. Submissions are private by default, validated against pedagogical rules, and reviewed before they can contribute to certification or public portfolio visibility.

Target users covered here are:

- **Students**: enrolled learners who read lessons, complete activities, submit evidence, ask guided questions, and review peers’ anonymized work.
- **Instructors and reviewers**: operators with review permissions who evaluate submissions using a four-level rubric and provide feedback.
- **Program operators**: staff who monitor cohort progress, approve or request adjustments, and ensure that evidence meets program requirements.

The classroom experience is grounded in the “living missions” pedagogy: learning is demonstrated through real tasks, documented evidence, error diagnosis, reflection, and peer evaluation rather than passive consumption alone.

## Core Business Flows

### Student classroom journey

A student opens a lesson inside a published program. The system loads the program, module, and lesson structure. If the student has an active or completed enrollment, the lesson shows their saved checklist state, quiz score, current progress percentage, and any existing submission. If the lesson is marked as a free preview, unenrolled visitors can view it but cannot submit evidence or complete the lesson.

```mermaid
flowchart TD
Start["Student opens lesson"] --> LoadProgram["Load published program and lesson"]
LoadProgram --> CheckAccess{"Enrolled,<br/>free preview,<br/>or operator?"}
CheckAccess --> |No| Redirect["Redirect to program page<br/>with access required message"]
CheckAccess --> |Yes| ShowLesson["Render lesson blocks:<br/>text, video, resource, checklist, quiz,<br/>field task, reference"]
ShowLesson --> TrackProgress["Save checklist marks and quiz score"]
TrackProgress --> UpdateProgress["Recalculate completion percentage"]
UpdateProgress --> Submission{"Has approved submission?"}
Submission --> |Yes| ViewSubmission["Show submitted evidence,<br/>feedback, rubric scores"]
Submission --> |No| SubmitForm["Show submission form"]
SubmitForm --> ValidatePayload["Validate description,<br/>optional file, optional external link,<br/>and reflection if required"]
ValidatePayload --> SaveSubmission["Create or update pending submission"]
SaveSubmission --> Notify["Send notification and learning event"]
Notify --> Review["Await instructor or peer review"]
Review --> StateChange["State becomes approved<br/>or requests adjustments"]
StateChange --> Portfolio["Evidence may become visible<br/>in portfolio according to consent"]
```

**Diagram sources**
- [aula/[programa]/[leccion].astro:26-141](file://src/pages/aula/[programa]/[leccion].astro#L26-L141)
- [aula/[programa]/[leccion].astro:540-793](file://src/pages/aula/[programa]/[leccion].astro#L540-L793)
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)
- [entregas.ts:11-223](file://src/pages/api/aula/entregas.ts#L11-L223)

### Submission validation flow

Before a submission is accepted, the server validates both technical and pedagogical requirements:

1. The request must identify the enrollment and lesson.
2. The enrollment must belong to the authenticated student and be active or completed.
3. A description, file, or valid external reference is required.
4. Optional files are limited to 10 MB and allowed formats.
5. If the program requires metacognitive reflection, the reflection field must meet the minimum length.
6. An already approved submission cannot be replaced.

```mermaid
flowchart TD
Request["POST /api/aula/entregas"] --> Auth["Verify portal session"]
Auth --> Parse["Parse multipart or JSON body"]
Parse --> RequiredIds{"matriculaDocumentId<br/>and leccionDocumentId present?"}
RequiredIds --> |No| Error400["Return invalid request"]
RequiredIds --> |Yes| EnrollmentCheck["Verify enrollment belongs to student<br/>and is active or completed"]
EnrollmentCheck --> PayloadValidation["Validate description, file size,<br/>allowed MIME or extension, external URL"]
PayloadValidation --> PedagogicalCheck{"Program requires<br/>metacognitive reflection?"}
PedagogicalCheck --> |Yes| ReflectionRequired["Require minimum reflection length"]
PedagogicalCheck --> |No| SkipReflection["Skip reflection requirement"]
ReflectionRequired --> ApprovalGuard{"Existing submission<br/>already approved?"}
SkipReflection --> ApprovalGuard
ApprovalGuard --> |Yes| Error409["Reject duplicate approval"]
ApprovalGuard --> |No| Persist["Create or update submission<br/>with pending review state"]
Persist --> FileStorage{"File attached?"}
FileStorage --> |Yes| PrivateStore["Write private file,<br/>record path and SHA-256"]
FileStorage --> |No| Notification["Send notification and xAPI event"]
PrivateStore --> Notification
Notification --> Response["Return submission metadata"]
```

**Diagram sources**
- [entregas.ts:11-223](file://src/pages/api/aula/entregas.ts#L11-L223)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [kh-competencias-rubrica.mjs:242-261](file://src/lib/kh-competencias-rubrica.mjs#L242-L261)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

### Peer review flow

Peer review allows students to evaluate anonymized or authorized submissions from other students in the same programs. The list excludes the current student’s own submissions and includes only submissions whose privacy setting permits sharing. Each peer review records scores per rubric dimension and a comment. The result is stored on the target submission and emitted as a learning event.

```mermaid
sequenceDiagram
participant Student as "Reviewer Student"
participant API as "Peer Review API"
participant Strapi as "Enrollment and Submission Store"
participant XAPI as "Learning Event System"
Student->>API : GET entregas pares por programa
API->>Strapi : Load active enrollments
Strapi-->>API : Program IDs
API->>Strapi : Load submissions for those programs
Strapi-->>API : Submissions with privacy and author data
API-->>Student : Filtered anonymous or authorized submissions
Student->>API : POST peer review with scores and comment
API->>Strapi : Load target submission and reviewer identity
API->>API : Validate peer review submission
API->>Strapi : Update revisiones_pares_json
API->>XAPI : Emit peer_reviewed event
XAPI-->>API : Acknowledged
API-->>Student : Review result and total peer reviews
```

**Diagram sources**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [peer-review.ts:85-170](file://src/pages/api/aula/peer-review.ts#L85-L170)

### Instructor and operator review flow

From the operation interface, reviewers can inspect submissions, read evidence, download protected files when permitted, add instructor feedback, and move a submission toward approval or requested adjustments. Access to private evidence depends on ownership, operator role, and brand or program scope.

```mermaid
flowchart TD
Operator["Operator opens review screen"] --> LoadSubmission["Load submission and related enrollment"]
LoadSubmission --> ACL["Evaluate evidencias ACL"]
ACL --> Owner{"Is request owner?"}
Owner --> |Yes| AllowOwner["Allow access"]
Owner --> |No| OperatorRole{"Operator has review permission?"}
OperatorRole --> |No| Deny403["Deny access"]
OperatorRole --> |Yes| Scope{"Superadmin,<br/>brand-scoped,<br/>or program-scoped?"}
Scope --> |Match| AllowScoped["Allow scoped review"]
Scope --> |No| Deny403
AllowOwner --> Download["Download protected evidence"]
AllowScoped --> Download
Download --> Feedback["Add feedback and review state"]
Feedback --> Complete["Update submission state"]
```

**Diagram sources**
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [entregas.ts:108-165](file://src/pages/api/aula/entregas.ts#L108-L165)

## Feature Module List

### Classroom lesson page

The lesson page renders the full learning unit for one lesson within a program. It supports rich text, embedded videos, downloadable resources, checklists, quizzes, external references, and the ten-step field card used by living-mission lessons. For enrolled students, it also shows the practical submission section and the Socratic tutor panel.

Key responsibilities:

- Resolve the program and lesson, including draft preview for operators.
- Determine whether the visitor has access through enrollment, free preview, or operator privileges.
- Render lesson blocks based on configured components.
- Show saved checklist selections and quiz results.
- Display the current submission status and allow resubmission when not yet approved.
- Provide previous and next navigation.
- Mark the lesson as completed and update progress.

Acceptance criteria:

- Unenrolled visitors without free-preview access are redirected to the program page.
- Enrolled students see their progress percentage and completed lessons.
- Quizzes show minimum score configuration and last saved score.
- Field tasks can open the external practice application.
- Practical submissions require enrollment and validate pedagogical fields.
- Approved submissions display feedback and rubric scores.

**Section sources**
- [aula/[programa]/[leccion].astro:26-141](file://src/pages/aula/[programa]/[leccion].astro#L26-L141)
- [aula/[programa]/[leccion].astro:191-240](file://src/pages/aula/[programa]/[leccion].astro#L191-L240)
- [aula/[programa]/[leccion].astro:251-537](file://src/pages/aula/[programa]/[leccion].astro#L251-L537)
- [aula/[programa]/[leccion].astro:540-793](file://src/pages/aula/[programa]/[leccion].astro#L540-L793)

### Progress tracking

Progress is recorded per enrollment and lesson. When a student marks a lesson as completed, saves checklist items, or submits a quiz score, the system creates or updates the progress record, recalculates the program completion percentage, and completes the enrollment when all lessons are finished.

Key responsibilities:

- Authenticate the portal session.
- Verify that the enrollment belongs to the student and is active or completed.
- Create or update the lesson progress record.
- Recalculate the number of completed lessons versus total lessons.
- Update the enrollment progress percentage.
- Mark the enrollment as completed when progress reaches 100 percent.
- Emit a learning event describing attempted, completed, or diagnosed activity.

Acceptance criteria:

- Only the owning student can update progress for their enrollment.
- Invalid JSON returns a client error.
- Missing enrollment or lesson identifiers return a client error.
- Completed enrollment remains valid for progress updates.
- Completion triggers a notification and learning event.

**Section sources**
- [progreso.ts:8-141](file://src/pages/api/aula/progreso.ts#L8-L141)

### Practice submission and evidence storage

Practice submissions capture what the student did in the field or project. They store descriptive evidence, optional external references, optional files, diagnostic observations, and individual reflection. Files are written to private storage under a subject-scoped directory and linked to the submission record.

Key responsibilities:

- Accept multipart form data or JSON payloads.
- Validate required identifiers, description, file constraints, and pedagogical fields.
- Prevent overwriting an already approved submission.
- Create or update the submission with a pending review state.
- Write uploaded files to private storage with sanitized names and SHA-256 checksums.
- Record private file metadata instead of exposing direct URLs.
- Send a notification and emit a learning event.

Acceptance criteria:

- Description, file, or valid external reference is required.
- Files larger than 10 MB are rejected.
- Only allowed MIME types or extensions are accepted.
- Programs requiring reflection enforce the minimum reflection length.
- Duplicate approval is rejected.
- Private files are never exposed through public URLs.

**Section sources**
- [entregas.ts:11-223](file://src/pages/api/aula/entregas.ts#L11-L223)
- [entregas-core.mjs:1-74](file://src/lib/entregas-core.mjs#L1-L74)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

### Rubric and competency evaluation

The four-level rubric evaluates observable performance across four dimensions: diagnosis, execution, error management, and documentation. Default thresholds require at least a solid level in execution and a basic level in the other dimensions unless overridden. A critical safety failure prevents approval regardless of numeric scores.

Key responsibilities:

- Normalize input scores between 1 and 4.
- Compute average, minimum level, and approval decision.
- Generate reasons for non-approval.
- Map levels to labels such as incipient, basic, solid, and outstanding.
- Build validated competency summaries.
- Classify LTEM layers into participation, comprehension, and observable performance.
- Validate pedagogical submission fields.

Acceptance criteria:

- Non-integer or out-of-range scores are rejected.
- Execution threshold defaults to solid unless configured otherwise.
- Other dimensions default to basic unless configured otherwise.
- Critical safety failures block approval.
- Average and per-dimension results are available for display and reporting.

**Section sources**
- [kh-competencias-rubrica.mjs:9-146](file://src/lib/kh-competencias-rubrica.mjs#L9-L146)
- [kh-competencias-rubrica.mjs:151-237](file://src/lib/kh-competencias-rubrica.mjs#L151-L237)
- [kh-competencias-rubrica.mjs:242-261](file://src/lib/kh-competencias-rubrica.mjs#L242-L261)

### Peer review

Peer review lets students evaluate eligible submissions from other students. The API filters submissions by active enrollments in shared programs, excludes the reviewer’s own submissions, and respects privacy settings. Scores are validated and persisted as part of the submission’s peer review history.

Key responsibilities:

- Authenticate the reviewer.
- Resolve student identity and active enrollments.
- Load submissions for matching programs.
- Filter by privacy and exclude self-reviews.
- Validate peer review payload.
- Update peer review records.
- Emit a peer-reviewed learning event.

Acceptance criteria:

- Authentication is required.
- Empty or invalid payloads return appropriate errors.
- Unknown reviewer identity returns a forbidden response.
- Peer review scores are persisted with the submission.
- Total peer review count is returned.

**Section sources**
- [peer-review.ts:16-83](file://src/pages/api/aula/peer-review.ts#L16-L83)
- [peer-review.ts:85-170](file://src/pages/api/aula/peer-review.ts#L85-L170)

### Socratic assistant and calibrated resistance

The classroom includes a pedagogical assistant that does not solve exams or submissions. Students choose between Socratic tutoring and calibrated resistance modes. The assistant searches authorized knowledge chunks based on the student’s personal library and AccessGrant entitlements, then returns guidance with citations.

Key responsibilities:

- Require authentication.
- Validate query length and mode.
- Load the student’s personal library.
- Resolve authorized resource slugs.
- Search Qdrant chunks with authorization filtering.
- Return blocked responses when no active AccessGrant exists.
- Emit a learning event with assistant context.

Acceptance criteria:

- Unauthenticated requests are rejected.
- Short queries are rejected.
- Disallowed modes return a forbidden response.
- Missing AccessGrant returns a clear blocking message.
- Assistant responses include citations and telemetry availability.

**Section sources**
- [asistente.ts:23-134](file://src/pages/api/aula/asistente.ts#L23-L134)

## Data & State

### Core data models

The classroom experience connects several core entities. Enrollment ties a student to a program and tracks progress percentage and completion state. Lesson progress records per enrollment and lesson track completion state, checklist marks, and quiz scores. Practice submissions tie an enrollment and lesson together, store evidence text, optional private files, diagnostic observations, reflection, and review state.

```mermaid
erDiagram
ESTUDIANTE {
string documentId PK
string subject_key
string email
string nombre
}
PROGRAMA {
string documentId PK
string slug
string titulo
json reglas_certificado_json
}
MODULO {
string documentId PK
string titulo
int orden
}
LECCION {
string documentId PK
string slug
string titulo
int orden
int duracion_minutos
boolean es_preview_gratis
}
MATRICULA {
string documentId PK
string codigo
string estado
float progreso_pct
datetime completada_at
}
PROGRESO_LECCION {
string documentId PK
string estado
json checklist_marcado_json
int puntaje_quiz
datetime completada_at
}
ENTREGA_PRACTICA {
string documentId PK
string origen
string evidencia_texto
string external_practice_ref
string reflexion_metacognitiva
string error_observado_emt
string estado_revision
json rubrica_evaluacion_json
json revisiones_pares_json
string archivo_privado_ruta
string archivo_privado_nombre
string archivo_privado_mime
string archivo_privado_sha256
string privacidad
}
ESTUDIANTE ||--o{ MATRICULA : "enrolls in"
PROGRAMA ||--o{ MODULO : "contains"
MODULO ||--o{ LECCION : "contains"
MATRICULA ||--o{ PROGRESO_LECCION : "tracks"
MATRICULA ||--o{ ENTREGA_PRACTICA : "submits"
LECCION ||--o{ PROGRESO_LECCION : "is tracked by"
LECCION ||--o{ ENTREGA_PRACTICA : "receives submissions"
```

**Diagram sources**
- [progreso.ts:37-103](file://src/pages/api/aula/progreso.ts#L37-L103)
- [entregas.ts:72-165](file://src/pages/api/aula/entregas.ts#L72-L165)
- [peer-review.ts:116-142](file://src/pages/api/aula/peer-review.ts#L116-L142)

### Key state transitions

#### Lesson progress

| From | To | Trigger | Effect |
|---|---|---|---|
| No progress record | `en_progreso` or `completada` | Student saves checklist or marks lesson completed | Progress record created |
| `en_progreso` | `completada` | Student confirms completion | Completion timestamp recorded |
| Any | `completada` | All lessons reach 100 percent | Enrollment state changes to completed |

#### Practice submission

| From | To | Trigger | Effect |
|---|---|---|---|
| No submission | `pendiente` | Student submits evidence | Pending review state recorded |
| `pendiente` | `aprobada` | Rubric evaluation passes | Evidence may become portfolio-visible |
| `pendiente` | `ajustes_solicitados` | Rubric evaluation fails | Student receives feedback and can resubmit |
| `aprobada` | `aprobada` | Resubmission attempt | Rejected as already approved |

#### Peer review

| From | To | Trigger | Effect |
|---|---|---|---|
| No peer review | Peer review entry added | Another student submits scores and comment | Submission stores review history |
| Existing peer review | Updated | New peer review submission | Review count increases and average recalculated |

**Section sources**
- [progreso.ts:49-103](file://src/pages/api/aula/progreso.ts#L49-L103)
- [entregas.ts:94-131](file://src/pages/api/aula/entregas.ts#L94-L131)
- [peer-review.ts:140-165](file://src/pages/api/aula/peer-review.ts#L140-L165)

### Data ownership boundaries

Ownership is enforced at multiple layers:

- **Portal session ownership**: progress and submission endpoints verify that the enrollment belongs to the authenticated student.
- **Private file ownership**: evidence files are stored under a directory derived from the student’s subject key and submission identifier.
- **Evidence access control**: only the owner, or an operator with explicit review permission and matching brand or program scope, can access private evidence.
- **Peer review privacy**: only submissions marked as anonymized-shareable or publicly-authorizable are shown to peers, and the reviewer’s own submission is excluded.

**Section sources**
- [progreso.ts:37-47](file://src/pages/api/aula/progreso.ts#L37-L47)
- [entregas.ts:72-82](file://src/pages/api/aula/entregas.ts#L72-L82)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [peer-review.ts:55-79](file://src/pages/api/aula/peer-review.ts#L55-L79)

## Key Constraints & Boundaries

### Privacy and security constraints

- Private evidence files do not have public URLs. Access goes through a controlled endpoint that checks ownership or operator scope.
- Uploaded files are sanitized, stored under a subject-scoped directory, and recorded with SHA-256 checksums.
- External references must be HTTP(S) URLs or internal paths; arbitrary values are rejected.
- Files are limited to 10 MB and allowed MIME types or extensions.
- Operators without review permission cannot access private evidence.
- Scoped operators can only review brands or programs explicitly granted to them.

**Section sources**
- [private-storage.mjs:49-74](file://src/lib/private-storage.mjs#L49-L74)
- [private-storage.mjs:112-169](file://src/lib/private-storage.mjs#L112-L169)
- [entregas-core.mjs:40-74](file://src/lib/entregas-core.mjs#L40-L74)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)

### Pedagogical constraints

- A submission must contain meaningful evidence: description, file, or valid external reference.
- Programs can require individual metacognitive reflection to prevent free-riding.
- Diagnostic error observation is encouraged and influences learning events.
- Quizzes measure causal understanding and do not replace practical performance.
- Observable performance is evaluated with the four-level rubric, not only by completion percentage.

**Section sources**
- [entregas-core.mjs:40-74](file://src/lib/entregas-core.mjs#L40-L74)
- [kh-competencias-rubrica.mjs:242-261](file://src/lib/kh-competencias-rubrica.mjs#L242-L261)
- [aula/[programa]/[leccion].astro:329-406](file://src/pages/aula/[programa]/[leccion].astro#L329-L406)

### Integration boundaries

- Progress and submissions integrate with Strapi for enrollment, lesson, progress, and submission records.
- Private files are written to a private storage directory managed by the application.
- Learning events are emitted for completion, submission, error logging, peer review, and assistant use.
- Notifications are sent for submission and program completion.
- The Socratic assistant integrates with Qdrant search and reads health-assistant telemetry when available.
- External practice modules can open in a separate application through a resolved URL.

**Section sources**
- [progreso.ts:105-134](file://src/pages/api/aula/progreso.ts#L105-L134)
- [entregas.ts:167-202](file://src/pages/api/aula/entregas.ts#L167-L202)
- [peer-review.ts:144-158](file://src/pages/api/aula/peer-review.ts#L144-L158)
- [asistente.ts:58-121](file://src/pages/api/aula/asistente.ts#L58-L121)
- [aula/[programa]/[leccion].astro:468-479](file://src/pages/aula/[programa]/[leccion].astro#L468-L479)

### Operational constraints

- Free-preview lessons allow reading content but not submission or completion.
- Draft programs and lessons are visible only to operators.
- Already approved submissions cannot be overwritten by another student submission.
- Completion percentage is recalculated from completed lessons, not from page visits.
- Peer review lists filter by active enrollments and program scope.

**Section sources**
- [aula/[programa]/[leccion].astro:47-81](file://src/pages/aula/[programa]/[leccion].astro#L47-L81)
- [aula/[programa]/[leccion].astro:138-141](file://src/pages/aula/[programa]/[leccion].astro#L138-L141)
- [entregas.ts:104-106](file://src/pages/api/aula/entregas.ts#L104-L106)
- [progreso.ts:75-103](file://src/pages/api/aula/progreso.ts#L75-L103)
- [peer-review.ts:33-47](file://src/pages/api/aula/peer-review.ts#L33-L47)