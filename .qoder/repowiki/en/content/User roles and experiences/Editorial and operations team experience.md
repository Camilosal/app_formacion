# Editorial and operations team experience

<cite>
**Referenced Files in This Document**
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
- [src/pages/operacion/cursos/[slug].astro](file://src/pages/operacion/cursos/[slug].astro)
- [src/components/operacion/studio/StudioEdicionesTab.astro](file://src/components/operacion/studio/StudioEdicionesTab.astro)
- [src/components/operacion/studio/StudioEstudiantesTab.astro](file://src/components/operacion/studio/StudioEstudiantesTab.astro)
- [src/pages/operacion/entregas.astro](file://src/pages/operacion/entregas.astro)
- [src/pages/api/operacion/asistencia/checkin.ts](file://src/pages/api/operacion/asistencia/checkin.ts)
- [src/pages/api/operacion/entregas/revisar.ts](file://src/pages/api/operacion/entregas/revisar.ts)
- [src/lib/kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
</cite>

## Product Overview

The Formation Hub portal is the operational workspace where editorial, marketing, tutoring, academic secretariat, and governance teams author programs, open cohorts, review student submissions, record attendance, and issue verifiable certificates. The product’s core value for these teams is a single, role-aware studio that connects curriculum design, cohort scheduling, enrollment, practical evaluation, and certification without leaving the platform.

This document focuses on the editorial and operations experience: how a program moves from draft to published, how cohorts are created and synchronized with the reservation system, how students are enrolled or granted access, how practical work is reviewed under a four-level rubric, and how physical attendance is recorded through QR codes or manual codes. It also explains peer review as part of the living-mission pedagogy and shows how these steps connect to portfolio visibility and certificate eligibility.

The intended audience is business, product, and end-user staff rather than developers. Implementation details such as content types, endpoints, lifecycles, and cryptographic tokens are mentioned only when they help explain user-facing behavior; technical context appears briefly at the end of relevant sections.

## Core Business Flows

### Program authoring and publication

Program authoring starts in the Operations dashboard, which presents a staged workflow by role. Curriculum design creates new programs, defines their thematic category, and can import syllabi from Markdown. Content authors then configure the master profile, cover image, modules, lessons, and lesson blocks such as text, images, checklists, quizzes, downloadable resources, external references, and videos.

The program studio page groups these responsibilities into tabs:

1. **Curriculum tab** — module and lesson structure.
2. **Editions tab** — cohorts, dates, capacity, location, instructor, and synchronization with the reservation system.
3. **Students tab** — enrollment summary, progress, pending deliveries, rubric evaluation status, and certificate eligibility.
4. **Profile tab** — program metadata, brand theme, certification rules, and canonical resource linkage.

A program has a draft state and a published state. The studio shows whether the current view is a draft or published version, and it exposes readiness checks for the canonical knowledge resource, active version, assets, commercial offer, and editorial state. Publishing requires more than saving content; the studio offers an action to ensure a publication dossier exists before final publication.

```mermaid
flowchart TD
Start["Editor opens program studio"] --> Load["Load draft or published program<br/>modules, editions, enrollments"]
Load --> EditContent["Edit curriculum, profile,<br/>resources, and certification rules"]
EditContent --> PublishCheck{"Published version exists?"}
PublishCheck --> |No| EnsureDossier["Ensure publication dossier"]
EnsureDossier --> SaveDraft["Save as draft"]
PublishCheck --> |Yes| ShowStatus["Show Published badge"]
SaveDraft --> ReviewReadiness["Review resource readiness<br/>version, assets, offer, relations"]
ReviewReadiness --> OpenCohort["Open edition or cohort"]
OpenCohort --> SyncReservas["Sync base resource and edition<br/>with Reservas"]
SyncReservas --> Operate["Operate cohort, review deliveries,<br/>record attendance, certify"]
```

**Diagram sources**
- [src/pages/operacion/cursos/[slug].astro:78-232](file://src/pages/operacion/cursos/[slug].astro#L78-L232)
- [src/pages/operacion/cursos/[slug].astro:253-257](file://src/pages/operacion/cursos/[slug].astro#L253-L257)
- [src/pages/operacion/cursos/[slug].astro:410-436](file://src/pages/operacion/cursos/[slug].astro#L410-L436)

**Section sources**
- [src/pages/operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [src/pages/operacion/cursos/[slug].astro:16-30](file://src/pages/operacion/cursos/[slug].astro#L16-L30)
- [src/pages/operacion/cursos/[slug].astro:78-232](file://src/pages/operacion/cursos/[slug].astro#L78-L232)
- [src/pages/operacion/cursos/[slug].astro:253-257](file://src/pages/operacion/cursos/[slug].astro#L253-L257)
- [src/pages/operacion/cursos/[slug].astro:410-436](file://src/pages/operacion/cursos/[slug].astro#L410-L436)

### Cohort creation, capacity, and reservation synchronization

Cohorts are called editions. An edition links a program to a time window, maximum capacity, schedule text, location or URL, instructor name, and optional reservation-system identifiers. The editions tab displays the program’s modality, price or free access, base resource slug, and live availability fetched from the reservation system.

When creating or editing an edition, operators can choose whether to synchronize it with the reservation system. Synchronization connects the program and edition to slots, capacity, and the payment flow managed by the Hub’s reservations service. The studio also shows how many reservation slots exist and how many seats remain available, and it allows operators to refresh live capacity without leaving the page.

```mermaid
sequenceDiagram
participant Operator as "Operations operator"
participant Studio as "Program studio"
participant Editions as "Editions tab"
participant Strapi as "Formation data store"
participant Reservas as "Reservations service"
Operator->>Studio : Open program studio
Studio->>Strapi : Load program, modules, editions, enrollments
Operator->>Editions : Create or edit edition
Editions->>Strapi : Save edition fields
Editions->>Reservas : Sync base resource and edition
Reservas-->>Editions : Slots and available seats
Editions-->>Operator : Show edition status, capacity, and live availability
```

**Diagram sources**
- [src/components/operacion/studio/StudioEdicionesTab.astro:31-67](file://src/components/operacion/studio/StudioEdicionesTab.astro#L31-L67)
- [src/components/operacion/studio/StudioEdicionesTab.astro:71-144](file://src/components/operacion/studio/StudioEdicionesTab.astro#L71-L144)
- [src/components/operacion/studio/StudioEdicionesTab.astro:151-196](file://src/components/operacion/studio/StudioEdicionesTab.astro#L151-L196)
- [src/pages/operacion/cursos/[slug].astro:60-76](file://src/pages/operacion/cursos/[slug].astro#L60-L76)

**Section sources**
- [src/components/operacion/studio/StudioEdicionesTab.astro:31-67](file://src/components/operacion/studio/StudioEdicionesTab.astro#L31-L67)
- [src/components/operacion/studio/StudioEdicionesTab.astro:71-144](file://src/components/operacion/studio/StudioEdicionesTab.astro#L71-L144)
- [src/components/operacion/studio/StudioEdicionesTab.astro:151-196](file://src/components/operacion/studio/StudioEdicionesTab.astro#L151-L196)
- [src/pages/operacion/cursos/[slug].astro:60-76](file://src/pages/operacion/cursos/[slug].astro#L60-L76)

### Enrollment, scholarships, and cohort operation

Cohort operation includes enrolling students manually, granting scholarships, filtering by edition, and viewing each student’s participation, progress, attendance, delivery status, and certificate eligibility. The students tab shows aggregate statistics such as total enrollments, average progress, pending deliveries, rubric-evaluated counts, eligible-but-not-certified students, and issued certificates.

Enrollment actions allow an operator to activate a scholarship or enrollment by student name, email, and optional edition code. From the same table, operators can perform one-click check-in for a student who already has a valid enrollment, request adjustments for a pending delivery, view private evidence files through protected API routes, and emit certificates for eligible students.

```mermaid
flowchart TD
OpenStudents["Open Students tab"] --> Stats["View enrollment, progress,<br/>pending deliveries, rubric, and certificate stats"]
Stats --> Enroll["Enroll or grant scholarship"]
Enroll --> Filter["Filter by edition"]
Filter --> Row["Inspect student row"]
Row --> Attendance{"Attendance confirmed?"}
Attendance --> |No| Checkin["One-click check-in"]
Attendance --> |Yes| Delivery["Inspect delivery"]
Delivery --> Pending{"Delivery approved?"}
Pending --> |No| RequestAdjust["Request adjustments"]
Pending --> |Yes| Eligible{"Eligible for certificate?"}
Eligible --> |No| ShowReason["Show missing requirements"]
Eligible --> |Yes| Emit["Emit certificate"]
```

**Diagram sources**
- [src/components/operacion/studio/StudioEstudiantesTab.astro:30-58](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L30-L58)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:60-120](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L60-L120)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:129-249](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L129-L249)

**Section sources**
- [src/components/operacion/studio/StudioEstudiantesTab.astro:30-58](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L30-L58)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:60-120](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L60-L120)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:129-249](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L129-L249)

### Submission review and four-level rubric

Practical submissions are reviewed in the dedicated deliveries page. Each entry shows the student, program, lesson, textual evidence, observed error or correction, metacognitive reflection, protected file link, and current revision state. Operators assign scores across four dimensions and may flag critical safety or biosafety failures.

The backend validates the submission, checks operator permissions, applies program-specific rubric rules, and enforces minimum thresholds before allowing approval. If a program requires the four-level rubric, approval cannot be saved without valid scores. If scores do not meet the required threshold, the system rejects approval and returns reasons instead of silently approving the work.

```mermaid
flowchart TD
OpenDeliveries["Open Deliveries page"] --> Load["Load submissions with ACL filter"]
Load --> Inspect["Inspect evidence, reflection, and protected file"]
Inspect --> Score["Assign four-level rubric scores"]
Score --> Safety{"Critical safety failure flagged?"}
Safety --> |Yes| Flag["Flag safety concern"]
Safety --> |No| Validate["Validate rubric thresholds"]
Flag --> Validate
Validate --> Meets{"Meets program rubric threshold?"}
Meets --> |No| Reject["Reject approval with reasons"]
Meets --> |Yes| Approve["Approve or request adjustments"]
Approve --> Notify["Send formation event"]
Notify --> Record["Record revision state, feedback, and rubric result"]
```

**Diagram sources**
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)
- [src/pages/operacion/entregas.astro:51-187](file://src/pages/operacion/entregas.astro#L51-L187)
- [src/pages/api/operacion/entregas/revisar.ts:41-102](file://src/pages/api/operacion/entregas/revisar.ts#L41-L102)
- [src/pages/api/operacion/entregas/revisar.ts:104-146](file://src/pages/api/operacion/entregas/revisar.ts#L104-L146)

**Section sources**
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)
- [src/pages/operacion/entregas.astro:51-187](file://src/pages/operacion/entregas.astro#L51-L187)
- [src/pages/api/operacion/entregas/revisar.ts:41-102](file://src/pages/api/operacion/entregas/revisar.ts#L41-L102)
- [src/pages/api/operacion/entregas/revisar.ts:104-146](file://src/pages/api/operacion/entregas/revisar.ts#L104-L146)

### Peer review within the living-mission model

Peer review is part of the pedagogical model behind practical work. A peer reviewer must be authenticated, cannot review their own submission, and must have an active or completed enrollment in the same program. Feedback must contain constructive text, and scores are evaluated against the four-level rubric. Repeated reviews by the same reviewer replace earlier entries rather than duplicating them.

This rule protects the integrity of peer feedback while still allowing learners inside the same cohort to contribute meaningful evaluations even when the official instructor review is still pending.

```mermaid
flowchart TD
Start["Peer reviewer submits evaluation"] --> Auth{"Reviewer authenticated?"}
Auth --> |No| Deny["Deny with authentication error"]
Auth --> |Yes| Self{"Own submission?"}
Self --> |Yes| Forbidden["Deny self-review"]
Self --> |No| Enrolled{"Active or completed enrollment<br/>in target program?"}
Enrolled --> |No| DenyEnrollment["Deny with enrollment error"]
Enrolled --> |Yes| Feedback{"Feedback meets minimum length?"}
Feedback --> |No| DenyFeedback["Deny with feedback error"]
Feedback --> |Yes| Rubric["Evaluate four-level rubric"]
Rubric --> Replace["Replace or append peer review entry"]
```

**Diagram sources**
- [src/lib/kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

**Section sources**
- [src/lib/kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

### Attendance recording

Physical attendance is recorded through the QR attendance page and its backend. Operators select an edition and scan a QR code or enter a manual code. The system looks up either a valid enrollment or a direct access grant, verifies that the record is still active, records confirmation if it has not been recorded before, and returns idempotent results.

The attendance endpoint supports both enrollment-based check-ins and direct-access check-ins. When a direct-access grant is checked in, the related enrollment can also receive the confirmation timestamp when present. On first successful check-in, the system emits a formation event and a learning event so downstream systems can track verified field presence.

```mermaid
sequenceDiagram
participant Operator as "Field operator"
participant AttendanceUI as "QR attendance page"
participant CheckinAPI as "Check-in API"
participant Store as "Formation data store"
participant Events as "Notifications and learning events"
Operator->>AttendanceUI : Select edition and scan QR or enter code
AttendanceUI->>CheckinAPI : POST qrToken or codigo
CheckinAPI->>Store : Look up enrollment or access grant
Store-->>CheckinAPI : Record found
CheckinAPI->>Store : Mark asistencia_confirmada_at once
CheckinAPI->>Events : Send formation event
CheckinAPI->>Events : Emit learning event
CheckinAPI-->>AttendanceUI : Return ok, alreadyChecked, and record
AttendanceUI-->>Operator : Confirm or show error
```

**Diagram sources**
- [src/pages/operacion/asistencia.astro:67-96](file://src/pages/operacion/asistencia.astro#L67-L96)
- [src/pages/api/operacion/asistencia/checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [src/pages/api/operacion/asistencia/checkin.ts:125-220](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L220)
- [src/pages/api/operacion/asistencia/checkin.ts:222-314](file://src/pages/api/operacion/asistencia/checkin.ts#L222-L314)

**Section sources**
- [src/pages/operacion/asistencia.astro:67-96](file://src/pages/operacion/asistencia.astro#L67-L96)
- [src/pages/api/operacion/asistencia/checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [src/pages/api/operacion/asistencia/checkin.ts:125-220](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L220)
- [src/pages/api/operacion/asistencia/checkin.ts:222-314](file://src/pages/api/operacion/asistencia/checkin.ts#L222-L314)

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Operations dashboard | Presents staged workflow by role, KPIs, sync controls, and diagnostics | Gives operators a single starting point for curriculum, cohort, delivery, and certification tasks | Shows brands, programs, students, enrollments, deliveries, and inbox events; provides navigation to all operational pages |
| Program studio | Author curriculum, manage editions, inspect students, and prepare publication | Keeps editorial and cohort management in one place | Loads draft or published program; shows modules, editions, enrollments, readiness, and gradebook rows |
| Editions tab | Create, edit, delete, and synchronize cohorts with reservations | Connects program content to real-world schedules and seat limits | Saves edition fields, shows live slots and seats, and supports sync checkbox |
| Students tab | Enroll, grant scholarships, filter by cohort, check attendance, review deliveries, and emit certificates | Enables cohort tracking and certification decisions | Shows participation, progress, pending deliveries, rubric counts, eligibility, and issued certificates |
| Deliveries page | Review practical submissions with four-level rubric and instructor feedback | Ensures performance evidence meets program standards | Filters by operator access, validates rubric thresholds, saves state and feedback, and emits events |
| Attendance page | Record physical attendance by QR or manual code | Provides reliable, auditable presence tracking | Supports roster query, idempotent check-in, enrollment and grant lookup, notifications, and learning events |
| Peer review logic | Allow qualified peers to evaluate non-self submissions | Integrates peer feedback into the living-mission workflow | Blocks self-review, requires enrollment, validates feedback length, and stores per-reviewer results |

**Section sources**
- [src/pages/operacion/index.astro:15-96](file://src/pages/operacion/index.astro#L15-L96)
- [src/pages/operacion/cursos/[slug].astro:78-232](file://src/pages/operacion/cursos/[slug].astro#L78-L232)
- [src/components/operacion/studio/StudioEdicionesTab.astro:31-144](file://src/components/operacion/studio/StudioEdicionesTab.astro#L31-L144)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:30-120](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L30-L120)
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)
- [src/pages/api/operacion/asistencia/checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [src/lib/kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

## Data & State

### Core entities and relationships

The editorial and operations experience revolves around a small set of connected entities:

- **Program** — the canonical course definition, linked to a brand, canonical knowledge resource, certification rules, and modality.
- **Edition (cohort)** — a time-bound instance of a program with code, title, dates, capacity, schedule, location, instructor, and optional reservation identifiers.
- **Enrollment** — a learner’s relationship to a program and optionally an edition, including code, state, QR token, and attendance confirmation timestamp.
- **Access grant** — a direct access record used when there is no full enrollment, also supporting QR-based check-in.
- **Practical delivery** — a learner’s submitted evidence, lesson reference, revision state, instructor feedback, and rubric evaluation.
- **Progress** — per-student completion of lessons.
- **Certificate** — issued when eligibility rules are satisfied.

```mermaid
erDiagram
PROGRAMA {
string slug
string titulo
string modalidad
boolean certificable
json reglas_certificado_json
}
EDICION_COHORTE {
string codigo
string titulo
datetime fecha_inicio
datetime fecha_fin
int cupo_maximo
string estado
}
MATRICULA {
string codigo
string estado
datetime asistencia_confirmada_at
string qr_token
}
CONCESION_ACCESO {
string codigo
string estado
datetime asistencia_confirmada_at
string qr_token
}
ENTREGA_PRACTICA {
string estado_revision
string feedback_instructor
json rubrica_evaluacion_json
}
PROGRESO_LECCION {
int completadas_count
int total_lecciones
}
CERTIFICADO {
string codigo
}
PROGRAMA ||--o{ EDICION_COHORTE : "has"
PROGRAMA ||--o{ MATRICULA : "enrolls"
EDICION_COHORTE ||--o{ MATRICULA : "groups"
PROGRAMA ||--o{ ENTREGA_PRACTICA : "receives"
MATRICULA ||--o{ ENTREGA_PRACTICA : "produces"
MATRICULA ||--o{ PROGRESO_LECCION : "tracks"
MATRICULA ||--o| CERTIFICADO : "qualifies_for"
CONCESION_ACCESO ||--o{ MATRICULA : "may_link_to"
```

**Diagram sources**
- [src/pages/operacion/cursos/[slug].astro:107-141](file://src/pages/operacion/cursos/[slug].astro#L107-L141)
- [src/components/operacion/studio/StudioEdicionesTab.astro:82-144](file://src/components/operacion/studio/StudioEdicionesTab.astro#L82-L144)
- [src/pages/api/operacion/asistencia/checkin.ts:58-106](file://src/pages/api/operacion/asistencia/checkin.ts#L58-L106)
- [src/pages/api/operacion/asistencia/checkin.ts:145-220](file://src/pages/api/operacion/asistencia/checkin.ts#L145-L220)
- [src/pages/api/operacion/asistencia/checkin.ts:222-314](file://src/pages/api/operacion/asistencia/checkin.ts#L222-L314)

### Key state transitions

| Entity | Important states or flags | Meaning for operators |
|---|---|---|
| Program | Draft or published | Determines whether the public catalog shows the program and whether studio loads published or draft content |
| Edition | Open, in progress, full, closed, or other configured state | Indicates cohort lifecycle and helps operators decide whether to accept enrollments or run check-in |
| Enrollment | Active, completed, revoked, expired, pending payment | Controls whether attendance can be recorded and whether downstream processes consider the learner engaged |
| Access grant | Active or inactive | Allows QR-based check-in for participants without a full enrollment |
| Practical delivery | Pending, adjustments requested, approved | Drives next steps for the learner and certificate eligibility |
| Attendance confirmation | Present or absent timestamp | Prevents duplicate attendance and enables cohort reporting |
| Rubric evaluation | Scores, average, approval flag, safety flag | Enforces program-specific thresholds before approval |

**Section sources**
- [src/pages/operacion/cursos/[slug].astro:34-56](file://src/pages/operacion/cursos/[slug].astro#L34-L56)
- [src/components/operacion/studio/StudioEdicionesTab.astro:151-196](file://src/components/operacion/studio/StudioEdicionesTab.astro#L151-L196)
- [src/pages/api/operacion/asistencia/checkin.ts:157-167](file://src/pages/api/operacion/asistencia/checkin.ts#L157-L167)
- [src/pages/api/operacion/asistencia/checkin.ts:237-258](file://src/pages/api/operacion/asistencia/checkin.ts#L237-L258)
- [src/pages/api/operacion/entregas/revisar.ts:57-102](file://src/pages/api/operacion/entregas/revisar.ts#L57-L102)

### Data ownership boundaries

- **Program and edition metadata** belong to the editorial and marketing operators.
- **Enrollments and access grants** belong to enrollment and access management, with QR tokens enabling field check-in.
- **Practical deliveries and rubric evaluations** belong to the academic review process and are filtered by operator permission.
- **Attendance timestamps** belong to cohort operations and are idempotent.
- **Learning and formation events** are emitted by operations actions but do not replace the source-of-truth records in the formation data store.

**Section sources**
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)
- [src/pages/api/operacion/entregas/revisar.ts:41-55](file://src/pages/api/operacion/entregas/revisar.ts#L41-L55)
- [src/pages/api/operacion/asistencia/checkin.ts:145-220](file://src/pages/api/operacion/asistencia/checkin.ts#L145-L220)

## Key Constraints & Boundaries

### Authentication and authorization

All editorial and operations pages require an admin session. Pages redirect unauthenticated requests to the operations login. API routes validate the session token and reject unauthorized requests. Delivery review additionally filters submissions by operator access, so an operator can only review deliveries within their permitted scope.

### Publication constraints

A program can be edited in draft and shown as published when a published version exists. Readiness checks surface whether the canonical resource, active version, assets, commercial offer, and relations are complete. The studio exposes an action to ensure a publication dossier exists before final publication.

### Cohort and capacity constraints

Editions carry maximum capacity and date ranges. Live availability is fetched from the reservation system, and operators can see how many slots and seats remain. Synchronization is optional when creating or editing an edition, but it is required to connect cohort scheduling and seat control to the reservations service.

### Submission review constraints

Approval requires valid rubric scores when the program’s certification rules demand the four-level rubric. Minimum thresholds for execution and other dimensions are enforced by the backend. A critical safety or biosafety flag can be recorded during review. Feedback is stored alongside the decision.

### Attendance constraints

Check-in accepts either a QR token or a manual code. It rejects revoked, expired, or pending-payment enrollments. Direct access grants must be active. Confirmation is idempotent: scanning the same token twice does not create duplicate attendance records. First-time confirmation triggers notifications and learning events.

### Privacy and verification commitments

Private evidence files are accessed through protected API routes rather than public URLs. Certificates are issued with codes that can be verified externally. Student portfolio visibility is governed by consent rules, and peer review prevents self-evaluation while allowing qualified peers to contribute.

**Section sources**
- [src/pages/operacion/index.astro:8-12](file://src/pages/operacion/index.astro#L8-L12)
- [src/pages/operacion/cursos/[slug].astro:16-19](file://src/pages/operacion/cursos/[slug].astro#L16-L19)
- [src/pages/operacion/entregas.astro:10-14](file://src/pages/operacion/entregas.astro#L10-L14)
- [src/pages/api/operacion/asistencia/checkin.ts:15-19](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L19)
- [src/pages/api/operacion/asistencia/checkin.ts:157-167](file://src/pages/api/operacion/asistencia/checkin.ts#L157-L167)
- [src/pages/api/operacion/asistencia/checkin.ts:237-258](file://src/pages/api/operacion/asistencia/checkin.ts#L237-L258)
- [src/pages/api/operacion/entregas/revisar.ts:41-92](file://src/pages/api/operacion/entregas/revisar.ts#L41-L92)
- [src/lib/kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

### Technical appendix: implementation anchors

The editorial and operations experience is implemented as Astro pages, reusable studio components, and API routes backed by a Strapi data layer. Program studio tabs render curriculum, editions, students, and profile views. Cohort synchronization calls the reservations service. Delivery review uses a four-level rubric evaluator. Attendance check-in updates enrollment or access-grant records and emits formation and learning events.

Relevant implementation anchors include:

- Operations dashboard and staged workflow: `src/pages/operacion/index.astro`
- Program studio and readiness checks: `src/pages/operacion/cursos/[slug].astro`
- Edition form and live availability: `src/components/operacion/studio/StudioEdicionesTab.astro`
- Gradebook, enrollment, and certificate actions: `src/components/operacion/studio/StudioEstudiantesTab.astro`
- Delivery review UI: `src/pages/operacion/entregas.astro`
- Check-in API with enrollment and grant paths: `src/pages/api/operacion/asistencia/checkin.ts`
- Delivery review API with rubric validation: `src/pages/api/operacion/entregas/revisar.ts`
- Peer review validation: `src/lib/kh-portfolio-core.mjs`

**Section sources**
- [src/pages/operacion/index.astro:8-12](file://src/pages/operacion/index.astro#L8-L12)
- [src/pages/operacion/cursos/[slug].astro:16-30](file://src/pages/operacion/cursos/[slug].astro#L16-L30)
- [src/components/operacion/studio/StudioEdicionesTab.astro:31-67](file://src/components/operacion/studio/StudioEdicionesTab.astro#L31-L67)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:30-58](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L30-L58)
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)
- [src/pages/api/operacion/asistencia/checkin.ts:125-220](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L220)
- [src/pages/api/operacion/entregas/revisar.ts:41-102](file://src/pages/api/operacion/entregas/revisar.ts#L41-L102)
- [src/lib/kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)