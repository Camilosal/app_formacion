# Student journey: discover, learn, get certified

<cite>
**Referenced Files in This Document**
- [PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [KH-PED-01 README.md](file://docs/kh-ped-01/README.md)
- [explorar.astro](file://src/pages/explorar.astro)
- [kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [mis-cursos.astro](file://src/pages/mis-cursos.astro)
- [mi-aprendizaje/index.astro](file://src/pages/mi-aprendizaje/index.astro)
- [aula/[programa]/[leccion].astro](file://src/pages/aula/[programa]/[leccion].astro)
- [entregas.ts](file://src/pages/api/aula/entregas.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
</cite>

## Product Overview

The Iwagé Conocimiento training portal is the public and authenticated learning experience behind `formacion.iwage.co`. It lets learners discover knowledge resources, enroll through a commercial or free acquisition flow, study inside a structured classroom, submit field evidence, receive instructor feedback, earn verifiable certification, and manage their personal library and portfolio.

The student journey described here covers four user-facing experiences:

| Experience | Purpose | Main entry points |
|---|---|---|
| Public discovery | Find programs, guides, protocols, kits and workshops by brand, category, type, access condition and context of use | `/explorar`, resource detail pages, marketplace cards |
| Enrollment | Start checkout for paid offers, reserve cohort slots when required, or acquire free resources | `/p/[slug]`, `/api/checkout/iniciar`, `/api/recursos/adquirir-gratis` |
| Classroom | Read lessons, complete checklists and quizzes, download authorized assets, submit practical evidence and view progress | `/aula/[programa]/[leccion]` |
| Personal space and portfolio | View active rights, history, collections, agenda, projects, licenses, certificates and consent-controlled portfolio | `/mi-aprendizaje`, `/mi-aprendizaje/proyectos`, `/portafolio` |

The product is not only a catalog; it is also the bridge between downloadable knowledge and applied learning. A learner may buy or download one resource without completing an entire cohort, while “Living Missions” compose reusable programs, modules, lessons, practice submissions and certificates around that same resource model.

**Section sources**
- [PLAN-MAESTRO.md:53-70](file://docs/kh-00/PLAN-MAESTRO.md#L53-L70)
- [PLAN-MAESTRO.md:122-126](file://docs/kh-00/PLAN-MAESTRO.md#L122-L126)
- [KH-PED-01 README.md:9-18](file://docs/kh-ped-01/README.md#L9-L18)
- [KH-PED-01 README.md:22-45](file://docs/kh-ped-01/README.md#L22-L45)

## Core Business Flows

### Flow 1: Public discovery to resource detail

A visitor lands on the Explore page and filters by search term, brand, resource type, modality, access condition, availability, moment of need, context of use and application objective. The server loads published resources, versions, commercial offers, cohort editions, resource relations and partner brands, then projects them into public cards with facets.

```mermaid
flowchart TD
Visitor["Visitor"] --> Explore["Explore Catalog Page"]
Explore --> LoadCatalog["Load Published Resources, Versions, Offers, Editions and Relations"]
LoadCatalog --> Filter["Apply Search and Facet Filters"]
Filter --> Cards["Render Resource Cards"]
Cards --> Detail["Open Resource Detail Page"]
Detail --> Offer["Show Available Offers, Editions and Access Conditions"]
Offer --> FreeOrPaid{"Is the selected offer free?"}
FreeOrPaid --> |Yes| FreeAcquisition["Use Free Acquisition Endpoint"]
FreeOrPaid --> |No| Checkout["Start Paid Checkout"]
```

**Diagram sources**
- [explorar.astro:22-41](file://src/pages/explorar.astro#L22-L41)
- [explorar.astro:71-267](file://src/pages/explorar.astro#L71-L267)
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

Acceptance criteria for this stage:

- Only published resources from publicly allowed brands are shown.
- Facets reflect actual counts from the loaded catalog.
- Empty results show a clear message and a link back to all resources.
- Resource detail shows available offers, editions and access conditions without exposing private files or protected downloads.

### Flow 2: Enrollment and payment

When a visitor selects a paid offer, the checkout endpoint validates identity fields, resolves the resource bundle, selects the backend-determined offer, checks readiness, enforces V1 business rules such as disabled presale, maps the resource to the reservations system and creates or updates the client record before forwarding the request.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Portal as "Checkout API"
participant Catalog as "Knowledge Resource Bundle"
participant Reservas as "Reservations System"
participant Strapi as "Training Database"
Student->>Portal : POST initiate checkout
Portal->>Portal : Validate name, email and phone
Portal->>Catalog : Load resource bundle and offers
Catalog-->>Portal : Bundle with version, edition and offers
Portal->>Portal : Check eligibility and readiness
Portal->>Strapi : Upsert student identity
Portal->>Reservas : Create order or reservation
Reservas-->>Portal : Payment URL or result
Portal-->>Student : Checkout result, price, currency and next step
```

**Diagram sources**
- [iniciar.ts:19-113](file://src/pages/api/checkout/iniciar.ts#L19-L113)
- [iniciar.ts:114-193](file://src/pages/api/checkout/iniciar.ts#L114-L193)
- [iniciar.ts:194-251](file://src/pages/api/checkout/iniciar.ts#L194-L251)

Business rules enforced during enrollment:

- Presale is disabled in V1.
- Eligibility is computed in the backend using resource readiness, not a simple frontend boolean.
- Free resources must use the free acquisition endpoint instead of the paid checkout.
- In-person events require a selected date and time slot before continuing to payment.
- The resource-to-reservations mapping must exist before checkout can proceed.
- Identity conflicts return a specific error so the student can resolve them instead of silently creating duplicates.

### Flow 3: Classroom access, progress and submission

After enrollment, the student enters the classroom. The lesson page loads the program, current lesson, modules and lessons in order, then checks whether the student has an active or completed enrollment. If no enrollment exists and the lesson is not a free preview, the student is redirected to the resource page with an access-required state.

Inside the classroom, the student can:

- Navigate modules and lessons.
- See completion status and overall progress.
- Complete checklists and quizzes.
- Download authorized assets through protected endpoints.
- Submit practical evidence with optional text, external reference, reflection, diagnostic error note and file.
- View existing submissions, instructor feedback and rubric scores.
- Mark a lesson complete and move forward.

```mermaid
flowchart TD
LessonRequest["Open Lesson Page"] --> LoadProgram["Load Program and Lessons"]
LoadProgram --> CheckSession{"Authenticated and enrolled?"}
CheckSession --> |No and not free preview| Redirect["Redirect to Resource Page"]
CheckSession --> |Yes| RenderLesson["Render Blocks, Progress and Navigation"]
RenderLesson --> Action{"Student Action"}
Action --> |Complete Checklist or Quiz| UpdateProgress["Update Local State"]
Action --> |Download Asset| ProtectedDownload["Protected Download Endpoint"]
Action --> |Submit Evidence| SubmissionAPI["Validate, Save and Store Privately"]
SubmissionAPI --> Pending["Submission Pending Review"]
Pending --> Feedback["Instructor Feedback and Rubric"]
Action --> |Mark Complete| MarkDone["Mark Lesson Completed"]
```

**Diagram sources**
- [aula/[programa]/[leccion].astro:10-141](file://src/pages/aula/[programa]/[leccion].astro#L10-L141)
- [aula/[programa]/[leccion].astro:191-240](file://src/pages/aula/[programa]/[leccion].astro#L191-L240)
- [aula/[programa]/[leccion].astro:540-711](file://src/pages/aula/[programa]/[leccion].astro#L540-L711)
- [entregas.ts:11-92](file://src/pages/api/aula/entregas.ts#L11-L92)
- [entregas.ts:93-165](file://src/pages/api/aula/entregas.ts#L93-L165)

Key acceptance criteria for the classroom:

- A non-enrolled visitor cannot access paid lessons unless they are explicitly marked as a free preview.
- An approved submission cannot be replaced by another submission for the same lesson.
- Files are stored privately and accessed only through protected endpoints.
- Reflection is mandatory only when certificate rules require it.
- Progress reflects completed lessons, saved checklist keys and quiz scores.

### Flow 4: Certification and verification

Certification is tied to the enrollment lifecycle rather than simply viewing content. The plan documents that certificate hours must reconcile with actual lesson durations and that certification requires explicit approval gates. From the student’s perspective, a certificate becomes visible after the enrollment emits or receives a certificate code, and the PDF is served through a protected endpoint.

```mermaid
stateDiagram-v2
[*] --> Enrolled
Enrolled --> Learning : "Access classroom"
Learning --> Submitted : "Send practical evidence"
Submitted --> UnderReview : "Pending instructor review"
UnderReview --> Approved : "Meets rubric and requirements"
UnderReview --> NeedsAdjustments : "Feedback requested"
NeedsAdjustments --> Submitted : "Resubmit evidence"
Approved --> Certified : "Certificate emitted"
Certified --> [*]
```

**Diagram sources**
- [PLAN-MAESTRO.md:234-237](file://docs/kh-00/PLAN-MAESTRO.md#L234-L237)
- [PLAN-MAESTRO.md:251-252](file://docs/kh-00/PLAN-MAESTRO.md#L251-L252)
- [mi-aprendizaje/index.astro:373-381](file://src/pages/mi-aprendizaje/index.astro#L373-L381)

### Flow 5: Personal space and portfolio

The personal space combines three ideas: what the student owns, what the student can still do, and what the student chooses to share. Active grants appear first, followed by revoked or expired history. Collections organize reading but never grant access. Projects and LTEM links lead to portfolio management. The open portfolio shows only approved submissions whose owner has granted publication consent.

```mermaid
flowchart TD
Login["Authenticated Session"] --> Library["My Library"]
Library --> Active["Active Rights"]
Library --> History["Revoked or Expired Rights"]
Library --> Collections["Favorites and Private Collections"]
Library --> Agenda["Agenda and QR Passes"]
Library --> Projects["Projects and LTEM"]
Library --> Portfolio["Open Portfolio"]
Projects --> Consent["Manage Publication Consent"]
Consent --> ApprovedOnly["Approved Submissions Only"]
ApprovedOnly --> OpenPortfolio["Public Portfolio Cards"]
```

**Diagram sources**
- [mi-aprendizaje/index.astro:19-108](file://src/pages/mi-aprendizaje/index.astro#L19-L108)
- [mi-aprendizaje/index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [mi-aprendizaje/index.astro:223-474](file://src/pages/mi-aprendizaje/index.astro#L223-L474)
- [portafolio/index.astro:8-23](file://src/pages/portafolio/index.astro#L8-L23)
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)

Acceptance criteria for personal space and portfolio:

- Unauthenticated users are redirected to the unified account area.
- Collections are organizational only and do not bypass access control.
- Historical records preserve enrollment and certificate information even after access is revoked.
- Only approved submissions with valid publication consent appear in the open portfolio.
- Anonymous mode hides the full name; attributed mode uses the student’s alias or first name.
- Revocation removes public visibility immediately.

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Public catalog | Load and filter published resources, versions, offers, editions and relations | Help visitors find relevant knowledge quickly | Facets match data; empty states guide users; drafts and restricted brands are excluded |
| Resource detail | Show program linkage, versions, assets and offers | Explain what the learner will receive | No private asset URLs are exposed; access-only assets require a grant |
| Checkout initiation | Resolve offer, validate readiness, map to reservations and start payment | Provide a single reliable purchase path | Presale disabled in V1; free resources use the free endpoint; errors include codes and portal URLs |
| Classroom lesson | Render blocks, navigation, progress, downloads and submission form | Support applied learning per lesson | Access depends on enrollment or free preview; approved submissions cannot be overwritten |
| Practical submission | Validate payload, enforce pedagogical fields, store files privately, emit events | Capture real field evidence | Requires authentication, valid matricula, active enrollment and correct pedagogical validation |
| Certificate access | Serve certificate PDFs through protected endpoints | Let students download verified credentials | Requires enrollment-derived certificate code and protected routing |
| My library | Aggregate grants, legacy enrollments, QR passes, progress and collections | Give ownership over learning history | Active and historical views are separated; collections never grant access |
| Portfolio | Publish approved, consent-controlled evidence | Showcase applied learning safely | Approval, privacy level and revocation timestamps determine visibility |
| Peer review | Allow eligible peers to evaluate evidence | Build collaborative evaluation | Self-review is forbidden; reviewer must be enrolled in the program |

**Section sources**
- [explorar.astro:22-41](file://src/pages/explorar.astro#L22-L41)
- [kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [iniciar.ts:73-113](file://src/pages/api/checkout/iniciar.ts#L73-L113)
- [aula/[programa]/[leccion].astro:134-141](file://src/pages/aula/[programa]/[leccion].astro#L134-L141)
- [entregas.ts:18-92](file://src/pages/api/aula/entregas.ts#L18-L92)
- [mi-aprendizaje/index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

## Data & State

### Core data models used by the student journey

| Concept | Role in the student journey | Important state or relationship |
|---|---|---|
| Knowledge resource | Publicly discoverable unit of knowledge | Can have multiple versions, offers and program linkage |
| Version | Snapshot of deliverables at a point in time | One active version per resource; assets belong to a version |
| Commercial offer | Defines price, currency, scope and edition applicability | Selected exclusively in the backend |
| Cohort edition | Contextualizes programs for time-bound learning | Can be open or in progress |
| Access grant | Verifies that a subject key is entitled to a resource | Multiple independent grants may coexist; revocation restricts content but preserves history |
| Enrollment | Binds a student to a program and tracks academic progress | Active or completed enrollment enables classroom access |
| Lesson progress | Records completion, checklist state and quiz score | Tied to enrollment and lesson document |
| Practical submission | Stores field evidence, reflection, diagnostics and review state | Default privacy is owner-only until consent changes |
| Certificate | Final credential linked to enrollment | Served through protected routes |
| Portfolio card | Public representation of approved evidence | Depends on approval, privacy level and consent timestamps |

### Key state transitions

```mermaid
erDiagram
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "has versions"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "has offers"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "linked to editions"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "owns grants"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "authorized by grant"
ESTUDIANTE ||--o{ MATRICULA : "enrolls in program"
MATRICULA ||--o{ PROGRESO_LECCION : "tracks lesson progress"
MATRICULA ||--o{ ENTREGA_PRACTICA : "receives submissions"
MATRICULA ||--o| CERTIFICADO : "can emit certificate"
ENTREGA_PRACTICA ||--o{ REVISIONES_PARES : "collects peer reviews"
```

**Diagram sources**
- [PLAN-MAESTRO.md:169-191](file://docs/kh-00/PLAN-MAESTRO.md#L169-L191)

### Ownership boundaries

- **Identity belongs to the unified account.** The training portal resolves the student through session data and stores a stable subject key linked to external identifiers.
- **Grants verify access.** They are separate from enrollment and can represent purchases, institutional licenses, free acquisitions or other origins.
- **Enrollment owns academic history.** Progress, submissions and certificates remain associated with the enrollment even if access expires.
- **Submissions are owned by the student.** Privacy defaults to owner-only; only the owner can change publication consent.
- **Portfolio visibility is consent-driven.** Public cards and public file links require both approval and valid authorization.

**Section sources**
- [PLAN-MAESTRO.md:205-213](file://docs/kh-00/PLAN-MAESTRO.md#L205-L213)
- [entregas.ts:108-165](file://src/pages/api/aula/entregas.ts#L108-L165)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)

## Key Constraints & Boundaries

### Non-functional constraints

- Private assets and student evidence never use public URLs. Downloads and evidence access go through protected endpoints that verify permission.
- The public catalog does not expose draft content or restricted brands.
- Readiness and eligibility are computed in the backend, not trusted from the browser.
- Identity conflicts are surfaced explicitly instead of being silently merged.
- Events such as notifications and learning telemetry are non-critical and should not block core submission flows.

### Integration boundaries

| Boundary | Direction | Rule |
|---|---|---|
| Reservations system | Outbound | Checkout forwards orders or reservations and returns a checkout URL or result |
| Reservations webhook | Inbound | Grants are handled through the dedicated integration handler |
| Strapi CMS | Bidirectional | Training pages read and write domain entities through a shared fetch helper |
| Private storage | Outbound | Files are written under a private directory with metadata and hash |
| External video providers | Outbound | Embed URLs are resolved per provider and rendered safely |

### Business constraints

- Presale is disabled in V1.
- Free resources must use the free acquisition endpoint.
- In-person events require a selected availability slot before payment.
- A resource must be eligible and ready before acquisition can proceed.
- An approved practical submission cannot be replaced.
- Reflection is mandatory only when certificate rules require it.
- Portfolio publication is revocable and respects privacy levels.
- Peer reviewers must be enrolled in the same program and cannot review their own work.

**Section sources**
- [PLAN-MAESTRO.md:57-63](file://docs/kh-00/PLAN-MAESTRO.md#L57-L63)
- [PLAN-MAESTRO.md:205-218](file://docs/kh-00/PLAN-MAESTRO.md#L205-L218)
- [iniciar.ts:73-144](file://src/pages/api/checkout/iniciar.ts#L73-L144)
- [entregas.ts:72-106](file://src/pages/api/aula/entregas.ts#L72-L106)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-portfolio-core.mjs:131-177](file://src/lib/kh-portfolio-core.mjs#L131-L177)