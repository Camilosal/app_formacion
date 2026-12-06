# Editorial operations panel

<cite>
**Referenced Files in This Document**
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
- [src/pages/operacion/login.astro](file://src/pages/operacion/login.astro)
- [src/components/OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [src/pages/operacion/cursos/index.astro](file://src/pages/operacion/cursos/index.astro)
- [src/pages/operacion/recursos/index.astro](file://src/pages/operacion/recursos/index.astro)
- [src/pages/operacion/matriculas.astro](file://src/pages/operacion/matriculas.astro)
- [src/pages/operacion/entregas.astro](file://src/pages/operacion/entregas.astro)
- [src/pages/operacion/asistencia.astro](file://src/pages/operacion/asistencia.astro)
- [src/pages/operacion/comunidad.astro](file://src/pages/operacion/comunidad.astro)
- [src/pages/operacion/acompanamientos.astro](file://src/pages/operacion/acompanamientos.astro)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/lib/kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [src/lib/operacion-recursos-auth.ts](file://src/lib/operacion-recursos-auth.ts)
- [src/pages/api/operacion/recursos/gobernanza.ts](file://src/pages/api/operacion/recursos/gobernanza.ts)
- [src/lib/ui-navigation.mjs](file://src/lib/ui-navigation.mjs)
- [src/lib/studio-ux-core.mjs](file://src/lib/studio-ux-core.mjs)
- [src/lib/kh11-sessions-projection.ts](file://src/lib/kh11-sessions-projection.ts)
- [src/components/operacion/studio/StudioCurriculoTab.astro](file://src/components/operacion/studio/StudioCurriculoTab.astro)
- [src/components/operacion/studio/StudioFichaTab.astro](file://src/components/operacion/studio/StudioFichaTab.astro)
- [src/components/operacion/studio/StudioEstudiantesTab.astro](file://src/components/operacion/studio/StudioEstudiantesTab.astro)
- [src/components/operacion/studio/StudioEdicionesTab.astro](file://src/components/operacion/studio/StudioEdicionesTab.astro)
- [src/components/operacion/studio/StudioScripts.astro](file://src/components/operacion/studio/StudioScripts.astro)
- [tests/e2e-studio-playwright.test.mjs](file://tests/e2e-studio-playwright.test.mjs)
- [tests/e2e/operations-flows.spec.ts](file://tests/e2e/operations-flows.spec.ts)
</cite>

## Update Summary
**Changes Made**
- Added specialist-assigned reservation handling before expediente creation to the accompaniment operational view.
- Integrated `loadSpecialistAssignedReservations` from the session projection system into `/operacion/acompanamientos`.
- Introduced a dedicated section for reservations without an existing expediente, including preparation form and live meeting access.
- Enhanced availability validation through meeting link evaluation and degraded-sync warnings when Reservas is temporarily unavailable.
- Updated empty-state logic so specialists see pending assigned reservations even when no expediente exists yet.

## Product Overview

The editorial operations panel is the internal workspace for the Hub Iwage Formación team that creates, curates, publishes and operates learning programs. It has been completely redesigned with a guided assistant workflow that transforms complex editorial tasks into clear, step-by-step processes. The panel is not a public catalog: it is an authenticated backoffice where curriculum designers, content authors, marketing and sales operators, field tutors, academic secretaries, governance reviewers and specialists collaborate around the same data.

The redesigned panel organizes work by operational stages rather than technical tables. A user starts at the guided dashboard, moves through structured curriculum design, pedagogical editing with visual tabs, cohort publication, student follow-up and certification. The new guided assistant workflow provides clear language and contextual help throughout the process, eliminating technical jargon while maintaining full functionality.

Target users are:

| Role | Primary responsibility | Typical entry point |
|---|---|---|
| Curriculum designer | Create programs using guided templates, assign brands, categories and modalities | `/operacion/nuevo` → `/operacion/cursos` |
| Content author / editor | Edit program metadata, modules, lessons and lesson blocks with visual tabs | `/operacion/cursos/[slug]` |
| Marketing or sales operator | Publish editions, sync quotas and payments with Reservas | `/operacion/cursos/[slug]?tab=ediciones` |
| Field tutor or facilitator | Record attendance, review practical submissions and track progress | `/operacion/asistencia`, `/operacion/entregas` |
| Academic secretary or support | Manually activate enrollments, issue certificates and audit events | `/operacion/matriculas` |
| Governance reviewer | Review editorial states, maturity, transitions and audit history | `/operacion/gobernanza` |
| Community mediator | Curate contributions and assign Peer Mentor roles within brand scope | `/operacion/comunidad` |
| Specialist | Manage accompaniment sessions with guided workflows and pre-expediente reservation preparation | `/operacion/acompanamientos` |

The panel integrates with the public marketplace, Strapi CMS, private storage, payment and reservation systems, email, event outbox/inbox and Qdrant RAG. These integrations appear as operational actions such as "Sync → Reservas", certificate emission, inbox inspection and diagnostics, not as developer endpoints.

Navigation rendering is now centralized in `ui-navigation.mjs`. That module builds presentation-only navigation structures from the current path, search parameters, operator session, portal session and active navigation context. Route authorization remains on each server page; the navigation layer only decides which links, groups and shell should be shown.

**Section sources**
- [src/pages/operacion/index.astro:15-96](file://src/pages/operacion/index.astro#L15-L96)
- [src/pages/operacion/login.astro:12-43](file://src/pages/operacion/login.astro#L12-L43)
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [src/lib/ui-navigation.mjs:44-121](file://src/lib/ui-navigation.mjs#L44-L121)
- [src/lib/studio-ux-core.mjs:128-132](file://src/lib/studio-ux-core.mjs#L128-L132)

## Core Business Flows

### Guided operational lifecycle flow

The panel models the product lifecycle as five stages with guided assistance at each step. Each stage has a responsible role, clear descriptions and direct actions with contextual help.

```mermaid
flowchart TD
Start["Guided Operations Dashboard"] --> Creation["1. Guided Creation<br/>Template selection & structure"]
Creation --> Editing["2. Pedagogical Editing<br/>Visual tabs & live validation"]
Editing --> Publishing["3. Promotion & Quotas<br/>Reservas sync & availability"]
Publishing --> FollowUp["4. Tracking & Fieldwork<br/>QR check-in & rubrics"]
FollowUp --> Certification["5. Certification & Governance<br/>Automated eligibility checks"]
Certification --> End["Verified certificate & closed cohort"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Authentication and session flow

Access begins at the login page. If a valid admin session already exists, the user is redirected to the dashboard. Otherwise the form posts credentials to the operation login API and returns to the dashboard on success or displays an error on failure. From any protected page, logout calls the operation logout endpoint and returns to the login screen.

```mermaid
sequenceDiagram
participant User as "Editorial Operator"
participant Login as "Login Page"
participant AuthAPI as "Operation Login API"
participant Dashboard as "Operations Dashboard"
participant Sidebar as "Operations Sidebar"
User->>Login : Open /operacion/login
Login->>AuthAPI : POST credentials
AuthAPI-->>Login : Session cookie
Login->>Dashboard : Redirect to /operacion
Dashboard->>Sidebar : Render navigation by stage and role
User->>Sidebar : Click Sync → Reservas or Logout
Sidebar->>AuthAPI : POST sync-reservas or logout
AuthAPI-->>Sidebar : Result or redirect
```

**Diagram sources**
- [src/pages/operacion/login.astro:25-67](file://src/pages/operacion/login.astro#L25-L67)
- [src/pages/operacion/index.astro:233-253](file://src/pages/operacion/index.astro#L233-L253)
- [src/components/OperacionSidebar.astro:400-427](file://src/components/OperacionSidebar.astro#L400-L427)

**Section sources**
- [src/pages/operacion/login.astro:1-69](file://src/pages/operacion/login.astro#L1-L69)
- [src/pages/operacion/index.astro:1-13](file://src/pages/operacion/index.astro#L1-L13)
- [src/components/OperacionSidebar.astro:400-427](file://src/components/OperacionSidebar.astro#L400-L427)

### Guided course creation and studio flow

The new guided creation system starts at `/operacion/nuevo` where users select from clear templates: Course or Path, Guide/Template/Kit, Workshop or Live Event, and Accompaniment with Specialist. Each template provides contextual hints about when to use it and guides the user through appropriate fields.

After template selection, users complete a short initial form with title, summary and license selection. The system automatically generates slugs and creates the appropriate resource type. For downloadable resources and accompaniments, the system creates the initial version automatically, saving a technical step.

Inside the studio, the designer works through four guided steps: identity and audience, delivery and team, price and access, and review and publication. Each step includes a live checklist showing "What's missing to publish?" with actionable items that link directly to where they need to go.

```mermaid
flowchart TD
Template["Select Template"] --> InitialForm["Complete Initial Form"]
InitialForm --> Validate["Validate & Create Resource"]
Validate --> Studio["Open Guided Studio"]
Studio --> Step1["Step 1: Identity & Audience"]
Step1 --> Step2["Step 2: Delivery & Team"]
Step2 --> Step3["Step 3: Price & Access"]
Step3 --> Step4["Step 4: Review & Publication"]
Step4 --> Published["Published Resource"]
```

**Diagram sources**
- [src/lib/studio-ux-core.mjs:53-106](file://src/lib/studio-ux-core.mjs#L53-106)
- [src/lib/studio-ux-core.mjs:255-378](file://src/lib/studio-ux-core.mjs#L255-378)
- [tests/e2e-studio-playwright.test.mjs:56-245](file://tests/e2e-studio-playwright.test.mjs#L56-245)

**Section sources**
- [src/lib/studio-ux-core.mjs:53-106](file://src/lib/studio-ux-core.mjs#L53-106)
- [src/lib/studio-ux-core.mjs:255-378](file://src/lib/studio-ux-core.mjs#L255-378)
- [tests/e2e-studio-playwright.test.mjs:56-245](file://tests/e2e-studio-playwright.test.mjs#L56-245)

### Structured curriculum design with visual tabs

The curriculum tab provides structured curriculum design with visual organization. Designers can import from Markdown templates, create modules inline, and organize lessons with drag-and-drop reordering. Each lesson shows completion status for the required 4 stations minimum (introduction, capsule, verification, challenge).

The curriculum tab includes real-time validation showing incomplete lessons before publication, helping designers understand what needs to be completed. Lessons can be marked as free previews, assigned different access levels, and organized into logical modules.

```mermaid
flowchart TD
Catalog["Course Catalog"] --> NewForm["Create Program Form"]
NewForm --> Validate["Validate title, slug, brand, modality and state"]
Validate --> Create["Create program via API"]
Create --> Studio["Open Course Studio"]
Studio --> Metadata["Edit Master Card"]
Studio --> Curriculum["Organize Modules and Lessons"]
Studio --> Editions["Manage Editions and Cohorts"]
Studio --> Preview["Preview Public Vitrine"]
```

**Diagram sources**
- [src/pages/operacion/cursos/index.astro:173-265](file://src/pages/operacion/cursos/index.astro#L173-265)
- [src/pages/operacion/cursos/index.astro:446-492](file://src/pages/operacion/cursos/index.astro#L446-492)
- [src/components/operacion/studio/StudioCurriculoTab.astro:33-464](file://src/components/operacion/studio/StudioCurriculoTab.astro#L33-464)

**Section sources**
- [src/pages/operacion/cursos/index.astro:22-149](file://src/pages/operacion/cursos/index.astro#L22-L149)
- [src/pages/operacion/cursos/index.astro:173-265](file://src/pages/operacion/cursos/index.astro#L173-265)
- [src/pages/operacion/cursos/index.astro:446-492](file://src/pages/operacion/cursos/index.astro#L446-492)
- [src/components/operacion/studio/StudioCurriculoTab.astro:33-464](file://src/components/operacion/studio/StudioCurriculoTab.astro#L33-464)

### Knowledge resource and release readiness flow

The knowledge resource studio manages canonical resources, pedagogical metadata, semantic versions, private assets, commercial offers, relationships and release readiness. An operator creates or updates a resource, creates a version, uploads a private file, configures an offer and checks readiness before making it commercially available.

```mermaid
flowchart TD
Resource["Knowledge Resource"] --> Version["Create Semantic Version"]
Version --> Asset["Upload Private Asset"]
Asset --> Offer["Configure Commercial Offer"]
Offer --> Readiness["Check Release Readiness"]
Readiness --> Published["Available Through Marketplace or Grant"]
```

**Diagram sources**
- [src/pages/operacion/recursos/index.astro:47-180](file://src/pages/operacion/recursos/index.astro#L47-L180)
- [src/pages/operacion/recursos/index.astro:249-300](file://src/pages/operacion/recursos/index.astro#L249-L300)

**Section sources**
- [src/pages/operacion/recursos/index.astro:1-45](file://src/pages/operacion/recursos/index.astro#L1-L45)
- [src/pages/operacion/recursos/index.astro:47-180](file://src/pages/operacion/recursos/index.astro#L47-L180)
- [src/pages/operacion/recursos/index.astro:219-300](file://src/pages/operacion/recursos/index.astro#L219-L300)

### Attendance and practical submission flow

Field operators record attendance using QR codes, enrollment codes or cohort rosters. The interface accepts `QR-...`, `MAT-...` and `CON-...` identifiers, confirms the check-in and refreshes the roster summary.

Practical submissions are reviewed under a four-level rubric. The reviewer selects scores per dimension, marks critical safety failures when relevant, adds actionable feedback and chooses approval or request-for-adjustment. The view also shows evidence text, optional private files, EMT observations and metacognitive reflection.

```mermaid
flowchart TD
Checkin["Scan QR or Enrollment Code"] --> Validate["Validate Student and Edition"]
Validate --> Confirm["Confirm Attendance"]
Confirm --> Roster["Refresh Roster Summary"]
Submission["Student Practical Submission"] --> Review["Load Evidence and Rubric"]
Review --> Score["Score Four Dimensions"]
Score --> Safety{"Critical Safety Failure?"}
Safety --> |Yes| Flag["Mark Critical Safety Flag"]
Safety --> |No| Feedback["Add Instructor Feedback"]
Flag --> Decision["Approve or Request Adjustments"]
Feedback --> Decision
```

**Diagram sources**
- [src/pages/operacion/asistencia.astro:24-65](file://src/pages/operacion/asistencia.astro#L24-L65)
- [src/pages/operacion/asistencia.astro:75-190](file://src/pages/operacion/asistencia.astro#L75-L190)
- [src/pages/operacion/entregas.astro:51-187](file://src/pages/operacion/entregas.astro#L51-L187)

**Section sources**
- [src/pages/operacion/asistencia.astro:1-65](file://src/pages/operacion/asistencia.astro#L1-L65)
- [src/pages/operacion/asistencia.astro:67-190](file://src/pages/operacion/asistencia.astro#L67-L190)
- [src/pages/operacion/entregas.astro:1-43](file://src/pages/operacion/entregas.astro#L1-L43)
- [src/pages/operacion/entregas.astro:51-187](file://src/pages/operacion/entregas.astro#L51-L187)

### Enrollment, certificate and HMAC audit flow

The academic secretary can manually activate an enrollment by name, email and program. The table shows enrollment code, student, program, state, confirmed attendance and certificate status. When a student is eligible, the secretary emits a verifiable certificate. The same page lists recent Inbox events so support staff can inspect payment and integration events.

```mermaid
sequenceDiagram
participant Secretary as "Academic Secretary"
participant ManualForm as "Manual Enrollment Form"
participant MatriculaAPI as "Manual Enrollment API"
participant EmitAPI as "Certificate Emission API"
participant Table as "Enrollment Table"
Secretary->>ManualForm : Enter name, email and program
ManualForm->>MatriculaAPI : POST manual enrollment
MatriculaAPI-->>Table : Return enrollment code
Table->>EmitAPI : POST emit certificate when eligible
EmitAPI-->>Table : Return verification code
Table->>Secretary : Show verified certificate link
```

**Diagram sources**
- [src/pages/operacion/matriculas.astro:53-71](file://src/pages/operacion/matriculas.astro#L53-71)
- [src/pages/operacion/matriculas.astro:135-174](file://src/pages/operacion/matriculas.astro#L135-L174)

**Section sources**
- [src/pages/operacion/matriculas.astro:1-40](file://src/pages/operacion/matriculas.astro#L1-L40)
- [src/pages/operacion/matriculas.astro:53-132](file://src/pages/operacion/matriculas.astro#L53-L132)
- [src/pages/operacion/matriculas.astro:135-174](file://src/pages/operacion/matriculas.astro#L135-L174)

### Community moderation flow

Community mediators see contributions filtered by their brand scope. For each item they can publish, mark resolved, hide or highlight a participant as Peer Mentor. Consent status is shown explicitly because public visibility depends on an active consent record.

```mermaid
flowchart TD
Load["Load Contributions Within Brand Scope"] --> Consent{"Consent Active?"}
Consent --> |No| HideOnly["Hide Only"]
Consent --> |Yes| Moderate["Publish, Resolve or Hide"]
Moderate --> Role["Assign Peer Mentor Role"]
Role --> Refresh["Reload Moderation Queue"]
```

**Diagram sources**
- [src/pages/operacion/comunidad.astro:13-25](file://src/pages/operacion/comunidad.astro#L13-L25)
- [src/pages/operacion/comunidad.astro:47-82](file://src/pages/operacion/comunidad.astro#L47-L82)

**Section sources**
- [src/pages/operacion/comunidad.astro:1-39](file://src/pages/operacion/comunidad.astro#L1-L39)
- [src/pages/operacion/comunidad.astro:47-114](file://src/pages/operacion/comunidad.astro#L47-L114)

### Specialist-assigned reservation and pre-expediente flow

The accompaniment view now handles specialist-assigned reservations before an expediente exists. When a beneficiary reserves a session with a specialist, the system loads those assignments from Reservas and separates them into two views: reservations already linked to an expediente and reservations still waiting for expediente creation.

For pending reservations, the specialist sees service details, start and end times, beneficiary subject key, modality, and an optional meeting room link when access is allowed. The specialist fills in intervention objective, agreed scope, optional shared agreement, optional shared notes and restricted private notes, then submits a preparation payload to `/api/operacion/recursos/expedientes`. On success, the page reloads and the reservation becomes part of the normal expediente list.

If the Reservas integration is temporarily unavailable, the page shows a degraded-agenda warning instead of silently hiding assignments. The warning includes the reported error and a retry button. Existing expedientes also show the live reservation time and state when a matching reservation reference is found.

```mermaid
flowchart TD
Load["Load expedientes and specialist assignments"] --> Reservas["Query assigned reservations from Reservas"]
Reservas --> Dedup["Deduplicate by reservation code"]
Dedup --> Split{"Expediente exists?"}
Split --> |Yes| Existing["Show in existing expediente list"]
Split --> |No| Pending["Show in pending-expediente section"]
Pending --> Prepare["Fill objective, scope and privacy-aware notes"]
Prepare --> Submit["POST preparar action to expediente API"]
Submit --> Success["Show confirmation and reload"]
Existing --> Live["Display live reservation time and state"]
Reservas --> Degraded{"Reservas unavailable?"}
Degraded --> |Yes| Warning["Show degraded agenda warning"]
Degraded --> |No| Continue["Continue normal view"]
```

**Diagram sources**
- [src/pages/operacion/acompanamientos.astro:62-81](file://src/pages/operacion/acompanamientos.astro#L62-L81)
- [src/pages/operacion/acompanamientos.astro:159-237](file://src/pages/operacion/acompanamientos.astro#L159-L237)
- [src/pages/operacion/acompanamientos.astro:249-265](file://src/pages/operacion/acompanamientos.astro#L249-L265)
- [src/pages/operacion/acompanamientos.astro:404-437](file://src/pages/operacion/acompanamientos.astro#L404-L437)
- [src/lib/kh11-sessions-projection.ts:196-309](file://src/lib/kh11-sessions-projection.ts#L196-L309)

**Section sources**
- [src/pages/operacion/acompanamientos.astro:1-91](file://src/pages/operacion/acompanamientos.astro#L1-L91)
- [src/pages/operacion/acompanamientos.astro:159-237](file://src/pages/operacion/acompanamientos.astro#L159-L237)
- [src/pages/operacion/acompanamientos.astro:240-265](file://src/pages/operacion/acompanamientos.astro#L240-L265)
- [src/pages/operacion/acompanamientos.astro:404-437](file://src/pages/operacion/acompanamientos.astro#L404-L437)
- [src/lib/kh11-sessions-projection.ts:196-309](file://src/lib/kh11-sessions-projection.ts#L196-L309)

## Navigation Contexts and Capability Model

### Presentation-only navigation building

`buildNavigation` is the single source of truth for how the editorial operations panel renders its visible links. It receives the current path, search string, operator session, portal session and optional active navigation flag, then returns a shell identifier, grouped items, current search state and, when applicable, context-switcher entries.

The function distinguishes three top-level contexts:

| Context | Condition | Shell | Purpose |
|---|---|---|---|
| Authentication | Path equals `/operacion/login` | `auth` | Minimal login shell without operation links |
| Operations | Path starts with `/operacion` and `operatorSession` is present | `operations` | Role-scoped editorial and operational tasks |
| Learning | Path starts with `/mi-aprendizaje` or `/aula`, or `activeNav` is `mi-aprendizaje` | `learning` | Student-facing agenda, projects and licenses |
| Public | Default fallback | `public` | Explore, portfolio, community and account entry points |

Route authorization is intentionally separate from navigation rendering. The module comment documents that navigation is presentation-only and that route authorization remains in each server page. This keeps UI visibility fast and predictable while preserving strict backend enforcement.

**Section sources**
- [src/lib/ui-navigation.mjs:44-121](file://src/lib/ui-navigation.mjs#L44-L121)

### Specialist role and guided capability checks

Operator navigation is derived from editorial roles through `normalizeEditorialRoles` and `hasOperatorCapability`. The module computes local capability helpers for create, edit, review, operate and curate actions, then maps them to navigation groups.

Specialist-only sessions are detected through `isSpecialistOnlySession`, which identifies operators whose roles consist entirely of `especialista_acompanamiento`. These users get a focused experience centered on accompaniment sessions without access to the full catalog or pricing features.

Key capability decisions include:

| Capability | Source | Navigation effect |
|---|---|---|
| `CAP.EDIT_RESOURCE_DRAFT` | Editorial role matrix | Enables course creation and curriculum editing |
| `CAP.EDIT_FICHA_22` | Editorial role matrix | Allows legacy ficha editing when draft creation is unavailable |
| `CAP.APPROVE_TECHNICAL_REVIEW` | Editorial role matrix | Enables review destinations |
| `CAP.APPROVE_PEDAGOGICAL_GATE_AND_PUBLISH` | Editorial role matrix | Enables review destinations |
| `CAP.OPERATE_EDITIONS` | Editorial role matrix | Shows attendance, enrollments and certificates |
| `CAP.CURATE_RELATIONS` or `CAP.MANAGE_OFFERS` | Editorial role matrix | Controls resource visibility and curation group |
| `CAP.VIEW_GOVERNANCE` | Editorial role matrix | Shows governance and audit navigation |
| `operatorSession.canReviewEvidencias` | Session flag | Adds `/operacion/entregas` even when `OPERATE_EDITIONS` is absent |

Evidence review is therefore not purely role-based. An operator may have general operating rights but still need explicit `canReviewEvidencias` permission to see the deliveries destination. Tests assert that a superadmin without `canReviewEvidencias` does not receive the deliveries link, while the same session with `canReviewEvidencias: true` does.

**Section sources**
- [src/lib/ui-navigation.mjs:57-114](file://src/lib/ui-navigation.mjs#L57-L114)
- [src/lib/kh-governance-core.mjs:43-118](file://src/lib/kh-governance-core.mjs#L43-L118)
- [src/lib/studio-ux-core.mjs:128-132](file://src/lib/studio-ux-core.mjs#L128-L132)
- [tests/ui-navigation.test.mjs:41-65](file://tests/ui-navigation.test.mjs#L41-65)

### Portal sessions and public navigation

Public navigation adapts to whether a portal session exists. Without a portal session, visitors see explore, portfolio and community links plus login and registration entry points. With a portal session, the visitor sees "Mi aprendizaje" instead of conversion prompts.

When both an operator session and a portal session exist, the operations shell includes a context switcher with "Operación" and "Mi aprendizaje". This supports dual identities where the same browser session can move between editorial work and learner views without losing either identity.

Learning navigation is returned when the path matches `/mi-aprendizaje` or `/aula`, or when `activeNav` is `mi-aprendizaje`. Anonymous visitors cannot use the learning shell unless the active navigation context forces it.

**Section sources**
- [src/lib/ui-navigation.mjs:20-42](file://src/lib/ui-navigation.mjs#L20-L42)
- [src/lib/ui-navigation.mjs:116-121](file://src/lib/ui-navigation.mjs#L116-L121)
- [tests/ui-navigation.test.mjs:19-39](file://tests/ui-navigation.test.mjs#L19-39)
- [tests/ui-navigation.test.mjs:90-100](file://tests/ui-navigation.test.mjs#L90-100)

### Active route resolution

The `isActive` helper compares rendered hrefs against the current path and search string. It treats `/operacion` specially so both exact and trailing-slash forms match. Query parameters are compared by `tab`, which lets the same base route stay highlighted across curriculum, editions, students and other tabs.

This matters for the operations panel because many routes share `/operacion/cursos/[slug]` and differ only by `?tab=`. Navigation must remain visually correct when an operator switches tabs inside the course studio.

**Section sources**
- [src/lib/ui-navigation.mjs:9-18](file://src/lib/ui-navigation.mjs#L9-L18)
- [src/lib/ui-navigation.mjs:69-86](file://src/lib/ui-navigation.mjs#L69-L86)

## Feature Module List

### Operations dashboard

The dashboard shows KPIs for brands, programs, students, enrollments, practical submissions and Inbox events. It presents the five-stage workflow with role labels and quick actions. Superadmins can refresh subsystem diagnostics and reindex Qdrant. It also exposes global "Sync → Reservas" and logout actions.

User value: immediate situational awareness and fast navigation to the next step in the operational lifecycle.

Acceptance criteria:

- Counts load from Strapi collections without blocking the page if a collection fails.
- Workflow cards show correct role labels and links.
- Superadmin-only diagnostics are hidden for non-superadmin sessions.
- Sync and diagnostic buttons provide loading, success and error messages.

**Section sources**
- [src/pages/operacion/index.astro:15-96](file://src/pages/operacion/index.astro#L15-L96)
- [src/pages/operacion/index.astro:123-176](file://src/pages/operacion/index.astro#L123-L176)
- [src/pages/operacion/index.astro:233-345](file://src/pages/operacion/index.astro#L233-L345)

### Operations sidebar

The sidebar groups navigation into six blocks: summary and control, creation and structure, pedagogical editing, promotion and quotas, tracking and fieldwork, and certification and governance. Each block shows the intended role and highlights the active route. It supports collapse behavior, mobile drawer behavior, external links, help attributes and two special actions: sync reservations and logout.

User value: predictable navigation aligned with business stages instead of URL paths.

Acceptance criteria:

- Active state matches current path, tab and action parameters.
- External links open in a new tab with safe rel attributes.
- Sync button disables itself during the request and shows OK, skipped and error counts.
- Logout posts to the operation logout endpoint and redirects to the login page.

**Section sources**
- [src/components/OperacionSidebar.astro:1-37](file://src/components/OperacionSidebar.astro#L1-L37)
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [src/components/OperacionSidebar.astro:356-429](file://src/components/OperacionSidebar.astro#L356-L429)

### Guided course catalog and studio

The catalog merges published and draft programs, counts modules and lessons, resolves marketplace category, shows price and access level, and provides client-side filtering by search term, category, brand, modality and publication state. The create form validates required fields and redirects to the course studio after successful creation.

The studio now uses visual tabs for different aspects of course management: Ficha (master card), Currículo (curriculum structure), Ediciones (editions and cohorts), and Estudiantes (students and grades). Each tab provides focused functionality with contextual help and validation.

User value: one place to discover, filter, create and enter the curriculum studio without leaving the portal, with guided workflows that eliminate confusion.

Acceptance criteria:

- Draft and published programs are deduplicated by document ID.
- Published count and draft count are accurate.
- Slug generation is automatic but editable.
- Filters work without network requests after initial load.
- Creation posts to the program API and navigates on success.
- Tab switching maintains URL state and panel visibility.

**Section sources**
- [src/pages/operacion/cursos/index.astro:22-149](file://src/pages/operacion/cursos/index.astro#L22-L149)
- [src/pages/operacion/cursos/index.astro:173-265](file://src/pages/operacion/cursos/index.astro#L173-265)
- [src/pages/operacion/cursos/index.astro:406-530](file://src/pages/operacion/cursos/index.astro#L406-L530)
- [src/components/operacion/studio/StudioScripts.astro:17-41](file://src/components/operacion/studio/StudioScripts.astro#L17-L41)

### Knowledge resource studio

The resource studio supports creating or updating a resource, creating a semantic version, uploading a private asset, configuring an offer and refreshing the inventory. Inventory rows show type, delivery modality, editorial state, technical maturity, active version, assets count, principal offer and readiness status.

User value: controlled publishing pipeline where versions, assets, offers and readiness are visible and auditable.

Acceptance criteria:

- Resource types, delivery modalities, maturity levels, editorial states and version scopes come from domain constants.
- Readiness shows either eligible or blockers.
- Upload uses multipart form data.
- Offer save converts price to a number and treats checkbox presence as boolean.
- Log area shows raw API responses for debugging.

**Section sources**
- [src/pages/operacion/recursos/index.astro:1-23](file://src/pages/operacion/recursos/index.astro#L1-L23)
- [src/pages/operacion/recursos/index.astro:47-180](file://src/pages/operacion/recursos/index.astro#L47-L180)
- [src/pages/operacion/recursos/index.astro:185-304](file://src/pages/operacion/recursos/index.astro#L185-L304)

### Enrollments and certificates

This module allows manual enrollment activation, displays enrollment records with related student, program and certificate information, and emits certificates for eligible enrollments. It also shows recent Inbox events for HMAC audit purposes.

User value: academic secretaries can complete enrollment exceptions and issue certificates without opening the technical CMS.

Acceptance criteria:

- Manual enrollment requires name, email and program.
- Success message includes the generated enrollment code.
- Certificate emission requires the enrollment document ID.
- Existing certificates render as verification links.
- Inbox section loads recent events even if other queries fail.

**Section sources**
- [src/pages/operacion/matriculas.astro:1-40](file://src/pages/operacion/matriculas.astro#L1-L40)
- [src/pages/operacion/matriculas.astro:53-132](file://src/pages/operacion/matriculas.astro#L53-L132)
- [src/pages/operacion/matriculas.astro:135-174](file://src/pages/operacion/matriculas.astro#L135-L174)

### Practical submission review

The review page loads submissions with enrolled student, program, lesson, evidence text, optional private file, EMT observation and metacognitive reflection. Reviewers score four dimensions, flag critical safety issues, add feedback and choose approval or request adjustments. Access is filtered by evidencia ACL rules.

User value: structured evaluation aligned with the pedagogical model while keeping sensitive files behind permission checks.

Acceptance criteria:

- Submissions are filtered by `canAccessEvidencia`.
- Default scores are initialized from existing rubric data.
- Safety flag is included in submitted scores.
- Approval and adjustment buttons post the same review API with different decision values.
- Errors prevent button reuse until reload.

**Section sources**
- [src/pages/operacion/entregas.astro:1-31](file://src/pages/operacion/entregas.astro#L1-L31)
- [src/pages/operacion/entregas.astro:51-187](file://src/pages/operacion/entregas.astro#L51-L187)
- [src/pages/operacion/entregas.astro:190-222](file://src/pages/operacion/entregas.astro#L190-L222)

### Attendance check-in

The check-in interface accepts QR tokens or enrollment codes, confirms attendance and refreshes the selected cohort roster. The roster shows total enrolled, confirmed attendees and pending participants, plus one-click check-in for unconfirmed students.

User value: fast field check-in with immediate feedback and cohort overview.

Acceptance criteria:

- Input normalizes to uppercase and distinguishes enrollment codes from QR tokens.
- Success result shows confirmation message and clears input.
- Roster loads editions from the check-in API.
- One-click check-in uses the stored enrollment code.
- Error results display a red message box.

**Section sources**
- [src/pages/operacion/asistencia.astro:1-23](file://src/pages/operacion/asistencia.astro#L1-L23)
- [src/pages/operacion/asistencia.astro:24-65](file://src/pages/operacion/asistencia.astro#L24-L65)
- [src/pages/operacion/asistencia.astro:67-190](file://src/pages/operacion/asistencia.astro#L67-L190)

### Community moderation

The moderation queue loads community contributions, filters them by operator brand scope, maps public contribution fields and computes consent validity. Operators can publish, resolve, hide or promote a participant to Peer Mentor.

User value: safe curation of learner contributions with explicit consent handling and brand-scoped permissions.

Acceptance criteria:

- Items outside the operator's brand scope are excluded server-side.
- Consent badge reflects active consent and absence of revocation.
- Publish and resolve actions require active consent.
- All moderation actions call the same community API with different payloads.
- Successful actions reload the page.

**Section sources**
- [src/pages/operacion/comunidad.astro:1-25](file://src/pages/operacion/comunidad.astro#L1-L25)
- [src/pages/operacion/comunidad.astro:47-114](file://src/pages/operacion/comunidad.astro#L47-L114)

### Specialist accompaniment and pre-expediente reservation preparation

The accompaniment page loads authorized expedientes for the current actor and now also loads specialist-assigned reservations from Reservas through `loadSpecialistAssignedReservations`. Assignments are separated into existing expedientes and pending reservations without an expediente.

Pending reservations show reservation code, service slug, start and end time, beneficiary subject key, modality and status. When meeting access is allowed, the specialist can open the session room directly. The preparation form collects intervention objective, agreed scope, optional shared agreement, optional shared notes and restricted private notes. Submission posts a `preparar` action to the expediente API and reloads the page on success.

Existing expedientes gain live reservation context when a matching reservation code is found. The page also warns when the Reservas agenda is temporarily degraded and allows retry by reloading.

User value: specialists can prepare accompaniment expedientes directly from assigned reservations without switching systems, while preserving privacy boundaries between shared and restricted notes.

Acceptance criteria:

- Assigned reservations are loaded even when no expediente exists yet.
- Pending reservations are filtered by existing `reserva_ref` values.
- Meeting access is evaluated using the session projection system.
- Preparation payload includes audit reason when present.
- Network errors show a user-visible feedback message.
- Degraded Reservas status shows a warning instead of hiding assignments.
- Empty state appears only when there are no expedientes and no pending reservations.

**Section sources**
- [src/pages/operacion/acompanamientos.astro:62-81](file://src/pages/operacion/acompanamientos.astro#L62-L81)
- [src/pages/operacion/acompanamientos.astro:159-237](file://src/pages/operacion/acompanamientos.astro#L159-L237)
- [src/pages/operacion/acompanamientos.astro:240-265](file://src/pages/operacion/acompanamientos.astro#L240-L265)
- [src/pages/operacion/acompanamientos.astro:404-437](file://src/pages/operacion/acompanamientos.astro#L404-L437)
- [src/lib/kh11-sessions-projection.ts:196-309](file://src/lib/kh11-sessions-projection.ts#L196-L309)

## Data & State

### Core operational data models

The panel works with programs, knowledge resources, versions, private assets, offers, enrollments, certificates, practical submissions, attendance records, community contributions and editorial audit records. The following diagram summarizes the main entities and their operational relationships.

```mermaid
erDiagram
PROGRAM {
string slug
string titulo
string modalidad
string nivel
string nivel_acceso
boolean requiere_pago
number precio_cop
boolean certificable
number horas_certificadas
string marca_slug
enum estado_publicacion
}
RECURSO_CONOCIMIENTO {
string slug
string titulo
string tipo_recurso
string modalidad_entrega
string licencia_tipo
string madurez_tecnica
string estado_editorial
string marca_slug
}
VERSION_RECURSO {
string semver
string estado
boolean es_vigente
}
ACTIVO_PRIVADO {
string recurso_slug
string semver
string titulo
string rol_entregable
string visibilidad
}
OFERTA_COMERCIAL {
string codigo
number precio_cop
string version_scope
string disponibilidad_comercial
boolean es_gratuita
}
MATRICULA {
string codigo
string estado
datetime asistencia_confirmada_at
string estudiante_document_id
string programa_slug
}
CERTIFICADO {
string codigo_verificacion
string matricula_document_id
}
ENTREGA_PRACTICA {
string document_id
string estado_revision
string evidencia_texto
string feedback_instructor
json rubrica_evaluacion_json
}
CONTRIBUCION_COMUNIDAD {
string codigo
string estado_moderacion
string rol_participante
string recurso_slug
boolean consentimiento_publicacion
}
REGISTRO_EDITORIAL {
string accion
string recurso_slug
string marca_slug
datetime ocurrido_at
}
PROGRAM ||--o{ MATRICULA : "enrolls"
PROGRAM ||--o{ ENTREGA_PRACTICA : "receives"
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "has"
RECURSO_CONOCIMIENTO ||--o{ ACTIVO_PRIVADO : "owns"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "offers"
MATRICULA ||--o| CERTIFICADO : "produces"
PROGRAM ||--o{ CONTRIBUCION_COMUNIDAD : "curated_by"
RECURSO_CONOCIMIENTO ||--o{ REGISTRO_EDITORIAL : "audited_by"
```

[No sources needed since this diagram shows conceptual data relationships, not exact schema definitions]

### Key state transitions

| Entity | Important states | Transition driver |
|---|---|---|
| Program | Draft, Published | Creator selects initial state; studio may publish |
| Resource | Editorial states defined by domain | Governance transitions and maturity changes |
| Version | Published, Draft, Archived | Resource version form |
| Asset | Visibility scoped by grant, preview or public | Upload form |
| Offer | Paused, Available, Sold Out, Withdrawn | Offer form and readiness validation |
| Enrollment | Depends on acquisition channel | Checkout, manual activation or institutional grant |
| Attendance | Pending, Confirmed | QR or enrollment code check-in |
| Submission | Pending, Approved, Adjustments Requested | Rubric review |
| Certificate | Not issued, Issued | Secretary emission when eligible |
| Community Contribution | Pending, Published, Resolved, Hidden | Moderator action and consent |
| Audit Record | Created | Governance action |
| Reservation | Assigned, Confirmed, Cancelled, No-show | Reservas booking and cancellation flows |
| Expediente | Prepared, In Progress, Closed | Specialist preparation and closure forms |

### Data ownership boundaries

Brand scoping is central to editorial operations. An operator session carries username, role, editorial roles, allowed brands and allowed programs. Capability checks combine editorial role capability with brand or program matching. Governance audit listing also filters by operator session and resource brand.

This means:

- A curator assigned to one brand cannot edit another brand's resources unless explicitly allowed.
- Community moderation only shows contributions linked to allowed resources.
- Governance dashboards expose transitions and history only for resources the operator can see.
- Audit logs are returned filtered by brand scope rather than exposing all records.

**Section sources**
- [src/lib/kh-governance-core.mjs:265-293](file://src/lib/kh-governance-core.mjs#L265-L293)
- [src/lib/kh-governance-audit.ts:33-86](file://src/lib/kh-governance-audit.ts#L33-L86)
- [src/lib/operacion-recursos-auth.ts:40-59](file://src/lib/operacion-recursos-auth.ts#L40-L59)
- [src/pages/operacion/comunidad.astro:13-25](file://src/pages/operacion/comunidad.astro#L13-L25)
- [src/pages/api/operacion/recursos/gobernanza.ts:166-188](file://src/pages/api/operacion/recursos/gobernanza.ts#L166-L188)

## Key Constraints & Boundaries

### Authentication and authorization

All operation pages validate an admin session before rendering content. Unauthenticated requests redirect to `/operacion/login`. Some pages use simple session validation, while resource-oriented APIs use stronger capability assertions.

Authorization follows three layers:

1. Operation login session.
2. Brand or program scope.
3. Editorial role capability.

If a user lacks the required capability, the API returns a forbidden response describing the missing capability and the operator's current role.

Navigation rendering is intentionally decoupled from this enforcement. `buildNavigation` assumes the caller has already decided whether the operator session is valid for the requested route. The module documents that route authorization remains in each server page.

**Section sources**
- [src/pages/operacion/login.astro:1-8](file://src/pages/operacion/login.astro#L1-L8)
- [src/pages/operacion/cursos/index.astro:22-25](file://src/pages/operacion/cursos/index.astro#L22-L25)
- [src/lib/operacion-recursos-auth.ts:40-59](file://src/lib/operacion-recursos-auth.ts#L40-L59)
- [src/lib/ui-navigation.mjs:44-57](file://src/lib/ui-navigation.mjs#L44-L57)

### Privacy and security constraints

Private assets and evidence files are accessed through permission-checked endpoints rather than public URLs. The practical submission view renders protected download links and filters submissions by evidencia ACL. Community contributions respect consent: publication actions are only offered when consent is active and not revoked.

Certificates are issued through a dedicated API and exposed publicly by verification code, not by guessing IDs.

Accompaniment preparation preserves three privacy levels: administrative notes, shared notes visible to the participant and restricted notes that never become participant-visible. Restricted notes are passed through the preparation payload but are documented as private and are not surfaced in public views.

**Section sources**
- [src/pages/operacion/entregas.astro:18-30](file://src/pages/operacion/entregas.astro#L18-L30)
- [src/pages/operacion/entregas.astro:107-115](file://src/pages/operacion/entregas.astro#L107-L115)
- [src/pages/operacion/comunidad.astro:19-25](file://src/pages/operacion/comunidad.astro#L19-L25)
- [src/pages/operacion/matriculas.astro:100-114](file://src/pages/operacion/matriculas.astro#L100-L114)
- [src/pages/operacion/acompanamientos.astro:201-233](file://src/pages/operacion/acompanamientos.astro#L201-L233)

### Integration boundaries

The panel depends on several external systems, but its UI treats them as operational capabilities:

| Integration | Operational capability | Boundary rule |
|---|---|---|
| Strapi CMS | Programs, resources, enrollments, events | Failures fall back gracefully without breaking the whole page |
| Reservas system | Quota and payment sync | Sync returns synced, skipped and error lists |
| Private storage | Asset upload and download | Downloads require verified permission |
| Email | Notifications and certificate channels | SMTP health appears in diagnostics |
| Qdrant RAG | Indexing and assistant retrieval | Reindex is superadmin-only and reports points indexed |
| Event outbox/inbox | Payment and integration audit | Listed for HMAC inspection |
| Session projection | Specialist assignment and meeting-link availability | Returns degraded status instead of hiding assignments |

Diagnostics distinguish healthy services, missing collections, disabled-by-config features, pending work and degraded connections. This lets operations distinguish platform failure from third-party failure.

**Section sources**
- [src/pages/operacion/index.astro:24-41](file://src/pages/operacion/index.astro#L24-L41)
- [src/pages/operacion/index.astro:255-345](file://src/pages/operacion/index.astro#L255-L345)
- [src/components/OperacionSidebar.astro:400-421](file://src/components/OperacionSidebar.astro#L400-L421)
- [src/lib/kh11-sessions-projection.ts:239-259](file://src/lib/kh11-sessions-projection.ts#L239-L259)

### Editorial governance constraints

Governance is enforced through editorial roles, capability matrices, brand scoping and audit recording. The governance dashboard shows canonical roles, capabilities, available transitions, required observations and last transition. Audit records include action, resource, brand and timestamp, and are listed sorted by most recent occurrence.

Business constraint: editorial transitions are not free-form edits. They must be valid for the current state, respect the operator's capability and brand scope, and produce an audit record.

The navigation layer mirrors part of this model by mapping `CAP.VIEW_GOVERNANCE` and administrative roles to the governance group. However, hiding the link is not equivalent to enforcing governance access. Backend controllers and ACL functions remain the authoritative boundary.

**Section sources**
- [src/lib/kh-governance-core.mjs:265-293](file://src/lib/kh-governance-core.mjs#L265-L293)
- [src/lib/kh-governance-audit.ts:33-86](file://src/lib/kh-governance-audit.ts#L33-L86)
- [src/pages/api/operacion/recursos/gobernanza.ts:166-216](file://src/pages/api/operacion/recursos/gobernanza.ts#L166-L216)
- [src/lib/ui-navigation.mjs:104-106](file://src/lib/ui-navigation.mjs#L104-L106)

### Performance and usability constraints

The dashboard loads multiple Strapi counts in parallel and falls back to zero if a query fails. The course catalog loads published and draft programs together and performs client-side filtering. The resource inventory refreshes on demand. Heavy operations such as sync, certificate emission, reindexing and review submission disable buttons during the request and restore them afterward.

These choices keep the panel usable when downstream services are slow or unavailable, while still surfacing errors clearly.

Navigation rendering is lightweight and synchronous. It does not perform network requests. Its cost is limited to path parsing, role normalization, capability checks and array construction. This makes it safe to call from server-rendered pages and components without introducing latency.

**Section sources**
- [src/pages/operacion/index.astro:24-41](file://src/pages/operacion/index.astro#L24-L41)
- [src/pages/operacion/cursos/index.astro:48-145](file://src/pages/operacion/cursos/index.astro#L48-L145)
- [src/pages/operacion/recursos/index.astro:219-300](file://src/pages/operacion/recursos/index.astro#L219-L300)
- [src/components/OperacionSidebar.astro:400-427](file://src/components/OperacionSidebar.astro#L400-L427)
- [src/lib/ui-navigation.mjs:9-18](file://src/lib/ui-navigation.mjs#L9-L18)
- [src/lib/ui-navigation.mjs:47-56](file://src/lib/ui-navigation.mjs#L47-L56)

### Enhanced studio UX constraints

The redesigned studio enforces clear language throughout, replacing technical jargon with plain Spanish descriptions. Each form field includes contextual help attributes that explain purpose and format. The guided workflow prevents common mistakes by validating inputs early and providing specific error messages.

The visual tab system ensures operators always know which aspect of course management they're working on. Tab state persists in URL parameters, allowing bookmarking and sharing of specific views. Client-side scripts handle all interactions without requiring page reloads for basic operations.

The guided creation system provides template-specific validation and auto-completion. For courses, it ensures minimum lesson requirements are met. For downloadable resources, it validates file uploads and metadata. For accompaniments, it verifies specialist assignments and capacity settings.

**Section sources**
- [src/components/operacion/studio/StudioScripts.astro:1-608](file://src/components/operacion/studio/StudioScripts.astro#L1-L608)
- [src/components/operacion/studio/StudioCurriculoTab.astro:1-464](file://src/components/operacion/studio/StudioCurriculoTab.astro#L1-L464)
- [src/components/operacion/studio/StudioFichaTab.astro:1-394](file://src/components/operacion/studio/StudioFichaTab.astro#L1-L394)
- [src/components/operacion/studio/StudioEstudiantesTab.astro:1-251](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L1-L251)
- [src/components/operacion/studio/StudioEdicionesTab.astro:1-268](file://src/components/operacion/studio/StudioEdicionesTab.astro#L1-L268)

### Comprehensive E2E testing coverage

The studio now includes comprehensive Playwright E2E tests covering the complete guided creation workflow, curriculum editing, lesson structure validation, and public resource viewing. Tests verify template selection, form validation, API interactions, and final resource publication.

Tests ensure the guided assistant properly handles all resource types, validates minimum requirements, and provides appropriate error messages. The test suite covers both course creation and downloadable resource workflows, including file uploads, offer configuration, and governance transitions.

**Section sources**
- [tests/e2e-studio-playwright.test.mjs:1-452](file://tests/e2e-studio-playwright.test.mjs#L1-L452)
- [tests/e2e/operations-flows.spec.ts:1-51](file://tests/e2e/operations-flows.spec.ts#L1-L51)