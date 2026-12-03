# Editorial operations panel

<cite>
**Referenced Files in This Document**
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
- [src/components/OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [src/pages/operacion/cursos/index.astro](file://src/pages/operacion/cursos/index.astro)
- [src/pages/operacion/cursos/[slug].astro](file://src/pages/operacion/cursos/[slug].astro)
- [src/pages/operacion/recursos/index.astro](file://src/pages/operacion/recursos/index.astro)
- [src/pages/operacion/recursos/[slug].astro](file://src/pages/operacion/recursos/[slug].astro)
- [src/pages/operacion/asistencia.astro](file://src/pages/operacion/asistencia.astro)
- [src/pages/operacion/entregas.astro](file://src/pages/operacion/entregas.astro)
- [src/pages/operacion/matriculas.astro](file://src/pages/operacion/matriculas.astro)
- [src/pages/operacion/gobernanza.astro](file://src/pages/operacion/gobernanza.astro)
</cite>

## Product Overview

The editorial operations panel is the secure backoffice for the Formación Hub of Iwagé. It lets the editorial, academic and operational teams create, publish and operate learning programs without leaving the portal. The product serves four user experiences: students discover, learn, submit evidence and verify certificates; the editorial and operations team creates and publishes programs, runs cohorts, reviews practical work and issues certificates; allies and institutions manage licenses and cohort access; governance roles control who can edit, review and publish content by brand and program.

The panel is organized around a five-stage workflow that matches the lifecycle of a program:

1. **Creation and structure:** design curriculum, register brands, import Markdown and build modules and lessons.
2. **Pedagogical editing:** configure the master card, cover, categories, blocks, formulas, checklists and quizzes.
3. **Dissemination and capacity:** schedule editions and cohorts, synchronize seats with the Reservas system and verify marketplace visibility.
4. **Tracking and field support:** record in-person attendance through QR codes, review practical submissions and follow student progress.
5. **Certification and governance:** grant manual enrollments or scholarships, issue verifiable certificates and audit editorial transitions and payment events.

The dashboard shows key indicators such as brands, programs, students, enrollments, practical submissions and inbox events. A persistent left sidebar groups navigation by stage and role so operators can jump between catalog, resources, cohorts, attendance, submissions, enrollments, governance and technical Strapi administration at any time.

**Section sources**
- [src/pages/operacion/index.astro:13-94](file://src/pages/operacion/index.astro#L13-L94)
- [src/pages/operacion/index.astro:97-146](file://src/pages/operacion/index.astro#L97-L146)
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)

## Core Business Flows

### Program creation and publication flow

An operator starts from the Operations Dashboard and opens the Course Studio. They create a new program with title, URL slug, marketplace category, brand, modality, level, access level and initial draft or published state. The studio lists published and draft programs, counts modules and lessons, shows price and certification settings, and links to the public showcase. From the course detail page, the operator edits the master card, builds the curriculum, manages editions and cohorts, and reviews enrolled students.

```mermaid
flowchart TD
Start["Operations Dashboard"] --> Catalog["Course Catalog"]
Catalog --> NewProgram["Create Program"]
NewProgram --> Studio["Course Studio"]
Studio --> MasterCard["Master Card and Certification Rules"]
Studio --> Curriculum["Modules and Lessons"]
Studio --> Editions["Editions and Cohorts"]
Studio --> Students["Enrollments and Gradebook"]
MasterCard --> Publish["Publish or Keep Draft"]
Curriculum --> Publish
Editions --> SyncReservas["Sync Seats with Reservas"]
Students --> Review["Review Submissions"]
Review --> Certify["Issue Certificate"]
```

**Diagram sources**
- [src/pages/operacion/index.astro:41-94](file://src/pages/operacion/index.astro#L41-L94)
- [src/pages/operacion/cursos/index.astro:173-266](file://src/pages/operacion/cursos/index.astro#L173-L266)
- [src/pages/operacion/cursos/[slug].astro:200-339](file://src/pages/operacion/cursos/[slug].astro#L200-L339)

### Resource and mission studio flow

Knowledge resources are managed separately from programs. Operators create canonical resources, set metadata, license, delivery modality, editorial state and technical maturity. They create semantic versions, upload private assets with integrity checks, configure commercial offers and check release readiness. Resources can be linked into an acyclic graph of relationships and used directly as standalone events or connected to programs.

```mermaid
flowchart TD
ResourceList["Resource Inventory"] --> CreateResource["Create Canonical Resource"]
CreateResource --> Metadata["Identity, Taxonomy and Competencies"]
Metadata --> Version["Create Semantic Version"]
Version --> PrivateAsset["Upload Private Asset"]
PrivateAsset --> Offer["Configure Commercial Offer"]
Offer --> Readiness["Evaluate Release Readiness"]
Readiness --> Relations["Add DAG Relationships"]
Relations --> DirectEvent["Schedule Direct Event or Edition"]
DirectEvent --> SyncReservas["Sync Seats with Reservas"]
```

**Diagram sources**
- [src/pages/operacion/recursos/index.astro:47-180](file://src/pages/operacion/recursos/index.astro#L47-L180)
- [src/pages/operacion/recursos/[slug].astro:158-343](file://src/pages/operacion/recursos/[slug].astro#L158-L343)

### Attendance and submission review flow

Field facilitators use the QR check-in screen to confirm in-person attendance for direct event registrations and course enrollments. The same screen lists active editions, shows enrollment totals, confirmed attendees and pending participants, and allows one-click check-in. Academic reviewers then evaluate practical submissions using a four-level rubric, mark critical safety flags, add actionable feedback and approve or request adjustments.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Checkin as "Attendance Screen"
participant API as "Check-in API"
participant Roster as "Roster View"
participant Reviewer as "Submission Review"
Operator->>Checkin : Enter QR or registration code
Checkin->>API : POST check-in
API-->>Checkin : Already checked or confirmed
Checkin->>Roster : Reload selected edition
Roster->>API : GET edition roster
API-->>Roster : Attendees and summary
Reviewer->>Reviewer : Select rubric levels and feedback
Reviewer->>API : POST review decision
API-->>Reviewer : Updated revision state
```

**Diagram sources**
- [src/pages/operacion/asistencia.astro:24-65](file://src/pages/operacion/asistencia.astro#L24-L65)
- [src/pages/operacion/asistencia.astro:67-193](file://src/pages/operacion/asistencia.astro#L67-L193)
- [src/pages/operacion/entregas.astro:50-187](file://src/pages/operacion/entregas.astro#L50-L187)

### Enrollment, certificate and governance flow

Support staff can manually activate enrollments or scholarships, view recent enrollments, see whether a certificate exists and emit a verifiable certificate when eligibility rules are met. Payment and integration events arrive through an HMAC inbox that operators can inspect. Governance provides a brand-scoped board where editorial roles move resources through mandatory states, complete pedagogical gate criteria, update independent technical maturity and read the full audit trail.

```mermaid
flowchart TD
Manual["Manual Enrollment or Scholarship"] --> Enrollments["Enrollment Table"]
Enrollments --> Eligibility{"Eligible for Certificate?"}
Eligibility --> |Yes| Emit["Emit Verifiable Certificate"]
Eligibility --> |No| Wait["Complete Requirements"]
Enrollments --> Inbox["HMAC Inbox Events"]
Governance["Governance Board"] --> Gate["Pedagogical Gate Criteria"]
Gate --> Transition["Editorial State Transition"]
Transition --> Audit["Audit Trail"]
```

**Diagram sources**
- [src/pages/operacion/matriculas.astro:53-133](file://src/pages/operacion/matriculas.astro#L53-L133)
- [src/pages/operacion/gobernanza.astro:118-157](file://src/pages/operacion/gobernanza.astro#L118-L157)
- [src/pages/operacion/gobernanza.astro:213-311](file://src/pages/operacion/gobernanza.astro#L213-L311)

## Feature Module List

### Operations Dashboard

**Responsibility:** Provide the entry point for all editorial and operational tasks, show KPIs and guide users by stage and role.

**User value:** One place to start curriculum design, resource editing, cohort scheduling, field tracking and certification.

**Acceptance criteria:**
- Requires a validated administrative session before showing content.
- Displays counts for brands, programs, students, enrollments, practical submissions and inbox events.
- Shows the five workflow stages with their responsible roles and primary actions.
- Offers global synchronization with the Reservas system and logout.

**Section sources**
- [src/pages/operacion/index.astro:8-39](file://src/pages/operacion/index.astro#L8-L39)
- [src/pages/operacion/index.astro:41-94](file://src/pages/operacion/index.astro#L41-L94)
- [src/pages/operacion/index.astro:97-146](file://src/pages/operacion/index.astro#L97-L146)
- [src/pages/operacion/index.astro:205-227](file://src/pages/operacion/index.astro#L205-L227)

### Left Sidebar Navigation

**Responsibility:** Group every backoffice action by workflow stage and role, highlight the current page, keep the active program context and expose quick sync and logout actions.

**User value:** Consistent navigation across courses, resources, cohorts, attendance, submissions, enrollments, governance and external tools.

**Acceptance criteria:**
- Groups items under Summary, Creation, Pedagogical Editing, Dissemination, Tracking and Certification.
- Highlights the active link based on current path and query parameters.
- Preserves the active course slug when navigating inside the Course Studio.
- Supports collapse on desktop and drawer behavior on mobile.

**Section sources**
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [src/components/OperacionSidebar.astro:240-354](file://src/components/OperacionSidebar.astro#L240-L354)
- [src/components/OperacionSidebar.astro:356-430](file://src/components/OperacionSidebar.astro#L356-L430)

### Course Catalog and Studio

**Responsibility:** List, filter and create programs; open the four-tab Course Studio for master card, curriculum, editions and students.

**User value:** Editors can build programs without switching to a technical CMS. Operators can see published and draft status, module and lesson counts, price, certification hours and marketplace preview.

**Acceptance criteria:**
- Loads published and draft programs, merges them safely and sorts by title.
- Filters by search text, marketplace category, brand, modality and publication state.
- Creates a program and redirects to its studio after success.
- Shows tabs for master card, curriculum, editions and students.
- Computes total lessons, certified hours, gradebook rows and availability for presencial modalities.

**Section sources**
- [src/pages/operacion/cursos/index.astro:45-148](file://src/pages/operacion/cursos/index.astro#L45-L148)
- [src/pages/operacion/cursos/index.astro:173-266](file://src/pages/operacion/cursos/index.astro#L173-L266)
- [src/pages/operacion/cursos/index.astro:268-403](file://src/pages/operacion/cursos/index.astro#L268-L403)
- [src/pages/operacion/cursos/index.astro:406-531](file://src/pages/operacion/cursos/index.astro#L406-L531)
- [src/pages/operacion/cursos/[slug].astro:16-198](file://src/pages/operacion/cursos/[slug].astro#L16-L198)
- [src/pages/operacion/cursos/[slug].astro:200-339](file://src/pages/operacion/cursos/[slug].astro#L200-L339)

### Knowledge Resource Studio

**Responsibility:** Manage canonical knowledge resources, semantic versions, private assets, commercial offers, DAG relationships and direct event editions.

**User value:** Content authors can maintain reusable resources, attach files securely, define offers and validate readiness before publication.

**Acceptance criteria:**
- Lists resources with type, modality, editorial state, technical maturity, version, assets and offer status.
- Creates or updates resource metadata including license, moments of need, usage contexts, objectives and competencies.
- Adds and removes acyclic relationships between resources.
- Creates semantic versions and uploads private assets.
- Configures offers and evaluates release readiness.
- Schedules direct event editions and synchronizes seats with Reservas.
- Restricts editing to operators whose brand scope matches the resource.

**Section sources**
- [src/pages/operacion/recursos/index.astro:12-23](file://src/pages/operacion/recursos/index.astro#L12-L23)
- [src/pages/operacion/recursos/index.astro:47-180](file://src/pages/operacion/recursos/index.astro#L47-L180)
- [src/pages/operacion/recursos/index.astro:185-305](file://src/pages/operacion/recursos/index.astro#L185-L305)
- [src/pages/operacion/recursos/[slug].astro:33-73](file://src/pages/operacion/recursos/[slug].astro#L33-L73)
- [src/pages/operacion/recursos/[slug].astro:124-156](file://src/pages/operacion/recursos/[slug].astro#L124-L156)
- [src/pages/operacion/recursos/[slug].astro:158-343](file://src/pages/operacion/recursos/[slug].astro#L158-L343)
- [src/pages/operacion/recursos/[slug].astro:345-465](file://src/pages/operacion/recursos/[slug].astro#L345-L465)

### Attendance Check-in

**Responsibility:** Record in-person attendance for direct event registrations and course enrollments, and display per-edition rosters.

**User value:** Field facilitators can quickly confirm presence with a QR code or registration code and see who still needs to check in.

**Acceptance criteria:**
- Accepts QR tokens and registration codes starting with MAT or CON.
- Calls the check-in endpoint and shows success or error messages.
- Loads available editions and displays total enrollees, confirmed attendees and pending participants.
- Allows one-click confirmation for unattended participants.
- Refreshes the roster after successful check-in.

**Section sources**
- [src/pages/operacion/asistencia.astro:7-11](file://src/pages/operacion/asistencia.astro#L7-L11)
- [src/pages/operacion/asistencia.astro:24-65](file://src/pages/operacion/asistencia.astro#L24-L65)
- [src/pages/operacion/asistencia.astro:67-193](file://src/pages/operacion/asistencia.astro#L67-L193)

### Practical Submission Review

**Responsibility:** Present graded evidence for peer-reviewed practical work and allow academic reviewers to apply a four-level rubric.

**User value:** Tutors can evaluate performance evidence, flag critical safety issues, give actionable feedback and approve or request adjustments.

**Acceptance criteria:**
- Loads submissions with student, program, lesson and file information.
- Applies evidence access control so only authorized operators can review each submission.
- Displays existing scores, safety flag, reflection and observed errors.
- Allows selection of rubric dimensions and levels.
- Saves approval or adjustment decisions with feedback.

**Section sources**
- [src/pages/operacion/entregas.astro:10-31](file://src/pages/operacion/entregas.astro#L10-L31)
- [src/pages/operacion/entregas.astro:33-43](file://src/pages/operacion/entregas.astro#L33-L43)
- [src/pages/operacion/entregas.astro:50-187](file://src/pages/operacion/entregas.astro#L50-L187)
- [src/pages/operacion/entregas.astro:190-223](file://src/pages/operacion/entregas.astro#L190-L223)

### Enrollments and Certificates

**Responsibility:** Activate manual enrollments or scholarships, list recent enrollments, show certificate status and emit verifiable certificates.

**User value:** Support staff can handle exceptions, track enrollment outcomes and produce third-party verifiable certificates.

**Acceptance criteria:**
- Validates administrative session before loading data.
- Loads enrollments, published programs and recent inbox events.
- Activates a manual enrollment and refreshes the table.
- Emits a certificate when eligible and shows the verification link.
- Displays last HMAC inbox events for payment reconciliation.

**Section sources**
- [src/pages/operacion/matriculas.astro:8-39](file://src/pages/operacion/matriculas.astro#L8-L39)
- [src/pages/operacion/matriculas.astro:42-71](file://src/pages/operacion/matriculas.astro#L42-L71)
- [src/pages/operacion/matriculas.astro:73-133](file://src/pages/operacion/matriculas.astro#L73-L133)
- [src/pages/operacion/matriculas.astro:135-177](file://src/pages/operacion/matriculas.astro#L135-L177)

### Governance Board

**Responsibility:** Provide a brand-scoped editorial board that enforces mandatory state transitions, pedagogical gate criteria, independent technical maturity and auditability.

**User value:** Superadmins, revisors and operators can move resources through the required pipeline, see what is missing, act quickly from the board and read the full history.

**Acceptance criteria:**
- Loads published and draft resources, deduplicates by document ID and keeps the most recent version.
- Filters by brand, editorial state and technical maturity.
- Shows editorial counts, allowed transitions and capability flags for the current session.
- Evaluates the eight-criteria pedagogical gate and 22-field standard card.
- Records transitions, maturity changes and observations in the audit log.
- Links back to the resource studio for detailed editing.

**Section sources**
- [src/pages/operacion/gobernanza.astro:20-54](file://src/pages/operacion/gobernanza.astro#L20-L54)
- [src/pages/operacion/gobernanza.astro:56-116](file://src/pages/operacion/gobernanza.astro#L56-L116)
- [src/pages/operacion/gobernanza.astro:118-157](file://src/pages/operacion/gobernanza.astro#L118-L157)
- [src/pages/operacion/gobernanza.astro:159-211](file://src/pages/operacion/gobernanza.astro#L159-L211)
- [src/pages/operacion/gobernanza.astro:213-311](file://src/pages/operacion/gobernanza.astro#L213-L311)
- [src/pages/operacion/gobernanza.astro:313-402](file://src/pages/operacion/gobernanza.astro#L313-L402)

## Data & State

### Core entities used by the backoffice

| Entity | Purpose in the backoffice | Key fields shown or edited | Ownership boundary |
|---|---|---|---|
| Brand | Groups resources and programs by origin | Name, slug, theme | Brand owner or superadmin |
| Program | Public learning program or course | Title, slug, category, modality, level, access level, price, certification hours, published or draft | Curriculum designer and program editor |
| Module and Lesson | Curriculum structure inside a program | Order, blocks, lesson count | Curriculum author |
| Knowledge Resource | Reusable canonical content asset | Slug, title, type, modality, license, editorial state, technical maturity | Resource author and governance approver |
| Resource Version | Semantic version of a resource | Semver, status, active version | Resource author |
| Private Asset | Secure downloadable file | Title, role, visibility, integrity hash | Resource author with private storage |
| Resource Relationship | Acyclic DAG link between resources | Relation type, order, notes | Resource author |
| Edition or Cohort | Scheduled offering with capacity | Code, title, type, modality, capacity, dates, location, instructor | Marketing or academic coordinator |
| Enrollment | Student access record | Code, student, program, edition, state, assistance, certificate | Checkout, manual activation or institution |
| Practical Submission | Evidence of applied learning | Text, file, rubric scores, safety flag, feedback, revision state | Student and academic reviewer |
| Certificate | Verifiable credential | Verification code, issuer, recipient | Academic secretary or automated process |
| Inbox Event | Verified integration or payment event | Event ID, origin, type, state | Integration layer and auditor |

### Key state transitions

- **Program:** draft or published. Published programs appear in the marketplace; drafts remain hidden until explicitly published.
- **Knowledge Resource:** draft, technical review, editorial review, published, updating, archived or withdrawn. Transitions are audited and depend on editorial role and pedagogical gate completion.
- **Technical Maturity:** independent from editorial publication. It records technical assessment without bypassing editorial gates.
- **Production State:** tracks production readiness of assets separately from editorial state.
- **Submission:** pending, approved or adjustments requested. Approval requires rubric evaluation and may enable certification eligibility.
- **Enrollment:** created through checkout, manual activation or institutional license; assistance can be recorded independently.
- **Certificate:** emitted when eligibility rules are satisfied; verification remains publicly readable while the underlying private evidence stays protected.

```mermaid
stateDiagram-v2
[*] --> Draft
Draft --> TechnicalReview : "Submit for technical review"
TechnicalReview --> EditorialReview : "Pass technical review"
EditorialReview --> Published : "Pass pedagogical gate and editorial review"
Published --> Updating : "Update content"
Updating --> EditorialReview : "Re-enter review"
Published --> Archived : "Archive"
Published --> Withdrawn : "Withdraw"
Draft --> Archived : "Archive draft"
Draft --> Withdrawn : "Withdraw draft"
```

**Diagram sources**
- [src/pages/operacion/recursos/[slug].astro:468-639](file://src/pages/operacion/recursos/[slug].astro#L468-L639)
- [src/pages/operacion/gobernanza.astro:107-115](file://src/pages/operacion/gobernanza.astro#L107-L115)

### Data ownership boundaries

- Brand-scoped operators can only edit resources assigned to their brands or all brands if they have superadmin rights.
- Evidence files are not publicly accessible; download endpoints require verified permission.
- Certificates are verifiable by third parties, but student portfolio visibility is governed by consent.
- Enrollment and payment data flows through the Reservas integration and HMAC-verified inbox events.

**Section sources**
- [src/pages/operacion/recursos/[slug].astro:33-48](file://src/pages/operacion/recursos/[slug].astro#L33-L48)
- [src/pages/operacion/entregas.astro:10-31](file://src/pages/operacion/entregas.astro#L10-L31)
- [src/pages/operacion/matriculas.astro:121-133](file://src/pages/operacion/matriculas.astro#L121-L133)

## Key Constraints & Boundaries

### Authentication and authorization

Every backoffice page validates an administrative session before rendering content. Pages redirect to the login screen when no valid session is present. Governance pages also normalize editorial roles and compute allowed transitions per operator, brand and resource.

**Section sources**
- [src/pages/operacion/index.astro:8-11](file://src/pages/operacion/index.astro#L8-L11)
- [src/pages/operacion/cursos/index.astro:22-25](file://src/pages/operacion/cursos/index.astro#L22-L25)
- [src/pages/operacion/cursos/[slug].astro:16-19](file://src/pages/operacion/cursos/[slug].astro#L16-L19)
- [src/pages/operacion/recursos/index.astro:7-10](file://src/pages/operacion/recursos/index.astro#L7-L10)
- [src/pages/operacion/recursos/[slug].astro:33-48](file://src/pages/operacion/recursos/[slug].astro#L33-L48)
- [src/pages/operacion/gobernanza.astro:20-23](file://src/pages/operacion/gobernanza.astro#L20-L23)

### Editorial pipeline constraints

The editorial pipeline is mandatory and auditable. Resources must move through draft, technical review, editorial review and published states. Publishing cannot skip pedagogical gate criteria. Observations are required for returns, archiving and withdrawal. Technical maturity is independent and does not replace editorial approval.

**Section sources**
- [src/pages/operacion/recursos/[slug].astro:543-610](file://src/pages/operacion/recursos/[slug].astro#L543-L610)
- [src/pages/operacion/gobernanza.astro:129-132](file://src/pages/operacion/gobernanza.astro#L129-L132)
- [src/pages/operacion/gobernanza.astro:213-311](file://src/pages/operacion/gobernanza.astro#L213-L311)

### Capacity and reservations boundary

Cohorts and direct events can synchronize seats with the Reservas system. Availability queries include timeouts and return zero capacity when the external service is unavailable. Synchronization reports successes, skipped entries and errors rather than failing silently.

**Section sources**
- [src/pages/operacion/cursos/[slug].astro:32-61](file://src/pages/operacion/cursos/[slug].astro#L32-L61)
- [src/pages/operacion/cursos/[slug].astro:154-163](file://src/pages/operacion/cursos/[slug].astro#L154-L163)
- [src/pages/operacion/index.astro:211-227](file://src/pages/operacion/index.astro#L211-L227)
- [src/components/OperacionSidebar.astro:400-422](file://src/components/OperacionSidebar.astro#L400-L422)

### Security and privacy constraints

Private evidence and downloads never expose public URLs. Access depends on verified grants or enrollment. Submission review applies evidence access control. Certificates are publicly verifiable, but portfolio visibility follows student consent.

**Section sources**
- [src/pages/operacion/entregas.astro:5-8](file://src/pages/operacion/entregas.astro#L5-L8)
- [src/pages/operacion/entregas.astro:107-115](file://src/pages/operacion/entregas.astro#L107-L115)
- [src/pages/operacion/matriculas.astro:100-116](file://src/pages/operacion/matriculas.astro#L100-L116)

### Error handling and resilience

Most backoffice pages use graceful fallbacks when Strapi or external services fail. They render empty tables, hide error sections or show user-friendly messages instead of crashing the interface. Client-side forms disable buttons during network calls and restore them after success or failure.

**Section sources**
- [src/pages/operacion/index.astro:22-39](file://src/pages/operacion/index.astro#L22-L39)
- [src/pages/operacion/cursos/index.astro:48-145](file://src/pages/operacion/cursos/index.astro#L48-L145)
- [src/pages/operacion/cursos/[slug].astro:63-166](file://src/pages/operacion/cursos/[slug].astro#L63-L166)
- [src/pages/operacion/entregas.astro:17-30](file://src/pages/operacion/entregas.astro#L17-L30)
- [src/pages/operacion/matriculas.astro:17-39](file://src/pages/operacion/matriculas.astro#L17-L39)