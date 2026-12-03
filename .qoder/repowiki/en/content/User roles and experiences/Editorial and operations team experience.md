# Editorial and operations team experience

<cite>
**Referenced Files in This Document**
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
- [src/pages/operacion/cursos/index.astro](file://src/pages/operacion/cursos/index.astro)
- [src/pages/operacion/cursos/[slug].astro](file://src/pages/operacion/cursos/[slug].astro)
- [src/components/operacion/studio/StudioEdicionesTab.astro](file://src/components/operacion/studio/StudioEdicionesTab.astro)
- [src/components/operacion/studio/StudioEstudiantesTab.astro](file://src/components/operacion/studio/StudioEstudiantesTab.astro)
- [src/pages/operacion/asistencia.astro](file://src/pages/operacion/asistencia.astro)
- [src/pages/operacion/entregas.astro](file://src/pages/operacion/entregas.astro)
- [src/pages/api/operacion/asistencia/checkin.ts](file://src/pages/api/operacion/asistencia/checkin.ts)
</cite>

## Product Overview

The training portal is the public learning hub for Iwagé, offering a public catalog of programs and missions, paid enrollment, an interactive classroom with progress and practical submissions, verifiable certificates, community features, and institutional licenses. The editorial and operations experience described here supports four distinct user roles:

- **Curriculum design:** creates programs, defines categories, and imports curricula.
- **Content authoring:** builds master profiles, covers, modules, lessons, and rich content.
- **Marketing and commercial operations:** publishes editions and cohorts, synchronizes availability with the Hub reservations system, and monitors marketplace visibility.
- **Tutoring and field facilitation:** records in-person attendance through QR codes, reviews practical submissions, and tracks student progress.
- **Academic secretariat and support:** grants scholarships or manual enrollments, issues verifiable certificates, and audits payment events.

The operational panel presents these responsibilities as five lifecycle stages, each associated with a responsible role and direct entry points to the relevant tools.

**Section sources**
- [src/pages/operacion/index.astro:41-94](file://src/pages/operacion/index.astro#L41-L94)

## Core Business Flows

### Program authoring and publication

A program begins as a draft created from the course studio. The operator supplies a title, URL slug, marketplace category, brand, modality, level, access level, and initial publication state. The interface merges published and draft programs into one catalog view, counts modules and lessons, shows pricing and certification settings, and allows filtering by category, brand, modality, and status. Creating a program posts to the program API and redirects to the program studio for further editing.

```mermaid
flowchart TD
Start(["Open Course Studio"]) --> CreateForm["Fill program title, slug, category, brand, modality, level, access level, and publication state"]
CreateForm --> SubmitProgram["Submit program creation request"]
SubmitProgram --> RedirectStudio["Redirect to program studio"]
RedirectStudio --> EditContent["Edit master profile, modules, lessons, and resources"]
EditContent --> PublishOrDraft{"Publish immediately?"}
PublishOrDraft --> |Yes| PublicCatalog["Visible in public marketplace"]
PublishOrDraft --> |No| DraftCatalog["Hidden until published"]
```

**Diagram sources**
- [src/pages/operacion/cursos/index.astro:173-265](file://src/pages/operacion/cursos/index.astro#L173-L265)
- [src/pages/operacion/cursos/index.astro:406-492](file://src/pages/operacion/cursos/index.astro#L406-L492)

### Cohort edition management and reservation synchronization

Each program can have multiple editions or cohorts. An edition carries a code, visible title, state, start and end dates, maximum capacity, schedule text, location or URL, instructor name, and optional links to the reservations system. Operators can create, edit, sync, refresh live availability, and delete editions. For in-person cohorts, the interface offers synchronization with the reservations engine so that slots and quotas are aligned with the Hub’s booking system.

```mermaid
sequenceDiagram
participant Operator as "Operations Operator"
participant Studio as "Edition Tab"
participant Reservas as "Reservations System"
participant Strapi as "Training Portal Data"
Operator->>Studio : "Create or edit cohort edition"
Studio->>Strapi : "Save edition metadata"
Operator->>Studio : "Sync base program or edition to Reservas"
Studio->>Reservas : "Synchronize resource slug, slots, and quota"
Reservas-->>Studio : "Availability response"
Studio->>Studio : "Show live slots and quota"
```

**Diagram sources**
- [src/components/operacion/studio/StudioEdicionesTab.astro:71-144](file://src/components/operacion/studio/StudioEdicionesTab.astro#L71-L144)
- [src/components/operacion/studio/StudioEdicionesTab.astro:151-263](file://src/components/operacion/studio/StudioEdicionesTab.astro#L151-L263)

### Attendance check-in

Attendance is recorded through a dedicated page that accepts either a QR token or a registration code. The backend validates the administrative session, resolves the active edition, and returns both the roster and summary statistics. A single-click check-in button lets facilitators confirm attendance without scanning. After a successful check-in, the roster reloads automatically.

```mermaid
sequenceDiagram
participant Facilitator as "Field Facilitator"
participant AttendancePage as "Attendance Page"
participant CheckinAPI as "Check-in API"
participant Roster as "Roster View"
Facilitator->>AttendancePage : "Enter QR code or MAT-/CON- code"
AttendancePage->>CheckinAPI : "POST check-in payload"
CheckinAPI-->>AttendancePage : "OK with registration or error"
AttendancePage->>Roster : "Reload selected edition roster"
Facilitator->>Roster : "Click one-click check-in"
Roster->>CheckinAPI : "POST check-in by code"
CheckinAPI-->>Roster : "Updated attendance status"
```

**Diagram sources**
- [src/pages/operacion/asistencia.astro:67-190](file://src/pages/operacion/asistencia.astro#L67-L190)
- [src/pages/api/operacion/asistencia/checkin.ts:15-29](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L29)

### Practical submission review

Submission review follows the living-mission pedagogy: students submit evidence, instructors evaluate performance using a four-dimension rubric, provide actionable feedback, and mark submissions as approved or requiring adjustments. The review page loads submissions with permission checks, displays evidence text, protected file access, observed errors, metacognitive reflection, and previous rubric scores. Approval enables certificate eligibility; requested adjustments keep the student in the revision loop.

```mermaid
flowchart TD
LoadSubmissions["Load submissions with ACL filter"] --> ReviewCard["Open submission card"]
ReviewCard --> ReadEvidence["Read evidence text and protected files"]
ReadEvidence --> SetRubric["Set four-dimension rubric scores"]
SetRubric --> SafetyFlag{"Critical safety or biosecurity issue?"}
SafetyFlag --> |Yes| BlockApproval["Prevent approval"]
SafetyFlag --> |No| ChooseDecision{"Approve or request adjustments"}
ChooseDecision --> SaveReview["Save decision, feedback, and rubric"]
SaveReview --> UpdateStatus["Update submission revision state"]
```

**Diagram sources**
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)
- [src/pages/operacion/entregas.astro:117-182](file://src/pages/operacion/entregas.astro#L117-L182)
- [src/pages/operacion/entregas.astro:190-220](file://src/pages/operacion/entregas.astro#L190-L220)

### Student tracking, enrollment, and certification

The student tab aggregates participation, average progress, pending submissions, rubric evaluations, eligible-but-uncertified students, and issued certificates. Operators can search students, filter by edition, open manual enrollment or scholarship forms, trigger batch certificate emission, perform one-click check-ins, and navigate directly to detailed submission review. Each row shows progress, quiz comprehension when available, attendance confirmation, delivery statuses, private evidence links, and certificate actions.

```mermaid
flowchart TD
OpenStudentTab["Open student tab"] --> Stats["View participation, progress, pending deliveries, rubric results, eligibility, and certificates"]
Stats --> SearchFilter["Search by name, email, or code; filter by edition"]
SearchFilter --> RowActions{"Row action needed?"}
RowActions --> |Enroll| ManualEnrollment["Open manual enrollment or scholarship form"]
RowActions --> |Check-in| OneClickCheckin["Confirm attendance with one click"]
RowActions --> |Review| SubmissionReview["Navigate to submission review"]
RowActions --> |Certify| EmitCertificate["Emit individual or batch certificate"]
```

**Diagram sources**
- [src/components/operacion/studio/StudioEstudiantesTab.astro:27-93](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L27-L93)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:95-120](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L95-L120)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:141-245](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L141-L245)

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Operational dashboard | Presents lifecycle stages, KPIs, and navigation for curriculum design, content editing, cohort scheduling, tutoring, and governance | Centralized entry point for all editorial and operations tasks | Roles map to workflow stages; KPIs load gracefully; sync button reports synced, skipped, and error counts |
| Course studio catalog | Lists published and draft programs with module and lesson counts, pricing, certification flags, and filters | Fast overview and creation of new programs | Merge logic prevents duplicates; filters update rows instantly; creation redirects to program studio |
| Program studio tabs | Separates curriculum, editions, students, master profile, and scripts per program | Focused editing without leaving the portal | Tabs render only when active; edition and student data bind to props |
| Edition and cohort management | Creates, edits, syncs, refreshes availability, and deletes cohorts | Aligns training calendar and capacity with reservations | Edition states display correctly; live slot count reflects reservations; sync updates quota information |
| Attendance check-in | Records QR or code-based attendance and shows edition rosters | Reliable in-person presence tracking | Check-in handles already-checked entries; roster shows total, confirmed, and pending counts |
| Practical submission review | Evaluates evidence with a four-dimension rubric, records feedback, and sets revision state | Consistent performance assessment and certification gating | ACL filters submissions; safety flag blocks invalid approvals; decisions persist |
| Student tracking and certification | Aggregates metrics, enrolls manually, performs one-click check-ins, and emits certificates | End-to-end cohort operation from enrollment to certification | Eligibility reasons are shown; batch emit targets eligible students; PDF and verification links work |

**Section sources**
- [src/pages/operacion/index.astro:121-146](file://src/pages/operacion/index.astro#L121-L146)
- [src/pages/operacion/cursos/index.astro:151-169](file://src/pages/operacion/cursos/index.astro#L151-L169)
- [src/components/operacion/studio/StudioEdicionesTab.astro:29-69](file://src/components/operacion/studio/StudioEdicionesTab.astro#L29-L69)
- [src/pages/operacion/asistencia.astro:13-65](file://src/pages/operacion/asistencia.astro#L13-L65)
- [src/pages/operacion/entregas.astro:33-43](file://src/pages/operacion/entregas.astro#L33-L43)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:27-58](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L27-L58)

## Data & State

### Core data models used by the editorial and operations experience

| Model | Purpose in operations | Key fields or relationships | Ownership boundary |
|---|---|---|---|
| Program | Master curriculum record | Title, slug, category, brand, modality, level, access level, pricing, certification hours, modules, lessons | Curriculum design and content authoring |
| Edition or cohort | Time-bound offering of a program | Code, title, state, start date, end date, maximum capacity, schedule, location, instructor, reservations link | Marketing and cohort operations |
| Enrollment | Student-to-program relationship | Student identity, code, state, edition reference | Academic secretariat and support |
| Practical submission | Evidence of performance | Student, lesson, evidence text, protected file, metacognitive reflection, rubric scores, revision state | Tutoring and academic evaluation |
| Attendance record | Presence confirmation | Registration code or QR token, edition, timestamp | Field facilitation |
| Certificate | Verifiable completion credential | Code, verification link, PDF download | Academic secretariat and support |

### Key state transitions

- **Program:** draft → published.
- **Edition:** created → open → in progress → closed or full.
- **Submission:** submitted → under review → approved or adjustments requested.
- **Attendance:** unconfirmed → confirmed.
- **Enrollment:** inactive → active → completed or withdrawn.
- **Certificate:** not emitted → emitted → verified.

```mermaid
stateDiagram-v2
[*] --> Draft : "Create program"
Draft --> Published : "Publish program"
Published --> Published : "Add or edit editions"
[*] --> Created : "Create edition"
Created --> Open : "Open cohort"
Open --> InProgress : "Start scheduled period"
InProgress --> Closed : "Close cohort"
InProgress --> Full : "Reach maximum capacity"
[*] --> Submitted : "Student submits evidence"
Submitted --> UnderReview : "Operator opens review"
UnderReview --> Approved : "Pass rubric"
UnderReview --> AdjustmentsRequested : "Fail rubric or safety rule"
AdjustmentsRequested --> UnderReview : "Student resubmits"
[*] --> Unconfirmed : "Enrolled in edition"
Unconfirmed --> Confirmed : "QR or code check-in"
[*] --> NotEmitted : "Eligible but no certificate"
NotEmitted --> Emitted : "Issue certificate"
```

[No diagram sources because this diagram expresses conceptual state transitions rather than specific source structures]

### Data ownership boundaries

- Curriculum metadata belongs to curriculum design and content authoring.
- Edition scheduling and reservation synchronization belong to marketing and commercial operations.
- Attendance belongs to field facilitation.
- Submission evaluation and rubric scoring belong to tutoring and academic evaluation.
- Manual enrollment, scholarship granting, and certificate emission belong to academic secretariat and support.
- Access control ensures operators can only view and modify evidence they are permitted to see.

**Section sources**
- [src/pages/operacion/cursos/index.astro:27-43](file://src/pages/operacion/cursos/index.astro#L27-L43)
- [src/components/operacion/studio/StudioEdicionesTab.astro:9-17](file://src/components/operacion/studio/StudioEdicionesTab.astro#L9-L17)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:5-22](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L5-L22)
- [src/pages/operacion/entregas.astro:16-30](file://src/pages/operacion/entregas.astro#L16-L30)

## Key Constraints & Boundaries

### Authentication and authorization

All operational pages validate an administrative session before rendering content. Unauthorized requests redirect to the login page. Submission review applies additional evidence-level access control so operators can only inspect records they are permitted to see.

### Privacy and security commitments

Private evidence and downloads never use public URLs. Access requires verified permission. Certificates are publicly verifiable by third parties. Student portfolio visibility is governed by consent.

### Commercial and pedagogical rules

- Programs combine marketplace categories, brands, pricing, free acquisition paths, eligibility, and access levels.
- Editions represent time-bound cohorts with capacity limits and optional synchronization with the reservations system.
- Practical submissions follow the living-mission model: hands-on practice, evidence, peer review, and certification based on demonstrated competence.
- Rubric approval requires meeting minimum dimension thresholds and must not pass when critical safety or biosecurity issues are flagged.

### Integration boundaries

- Edition synchronization connects the training portal to the Hub reservations system for slots, quotas, and resource slugs.
- Attendance check-in integrates with learning event emission and notification services.
- Certificate emission produces verifiable credentials and downloadable PDFs.
- Marketplace visibility depends on program publication state and category resolution.

### Quality and roadmap commitment

Product quality and scope are governed by incremental milestones KH-01 through KH-09 with gate evidence. These gates represent product commitments rather than technical tasks.

**Section sources**
- [src/pages/operacion/index.astro:8-11](file://src/pages/operacion/index.astro#L8-L11)
- [src/pages/operacion/cursos/index.astro:22-25](file://src/pages/operacion/cursos/index.astro#L22-L25)
- [src/pages/operacion/asistencia.astro:7-10](file://src/pages/operacion/asistencia.astro#L7-L10)
- [src/pages/operacion/entregas.astro:10-14](file://src/pages/operacion/entregas.astro#L10-L14)
- [src/components/operacion/studio/StudioEdicionesTab.astro:44-46](file://src/components/operacion/studio/StudioEdicionesTab.astro#L44-L46)
- [src/pages/operacion/entregas.astro:117-129](file://src/pages/operacion/entregas.astro#L117-L129)