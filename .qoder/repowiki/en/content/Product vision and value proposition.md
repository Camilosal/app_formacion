# Product vision and value proposition

<cite>
**Referenced Files in This Document**
- [Plan Maestro de Iwagé Conocimiento.md](file://docs/Plan Maestro de Iwagé Conocimiento.md)
- [PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [README.md](file://docs/kh-ped-01/README.md)
- [03-modelo-misiones-vivas.md](file://docs/kh-ped-01/03-modelo-misiones-vivas.md)
- [01-fundamentos-pedagogicos.md](file://docs/kh-ped-01/01-fundamentos-pedagogicos.md)
- [05-competencias-y-evaluacion.md](file://docs/kh-ped-01/05-competencias-y-evaluacion.md)
- [index.astro](file://src/pages/index.astro)
- [explorar.astro](file://src/pages/explorar.astro)
- [index.astro (Mi Biblioteca)](file://src/pages/mi-aprendizaje/index.astro)
- [PortalLayout.astro](file://src/components/PortalLayout.astro)
</cite>

## Table of Contents

- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The Iwage training portal is the public-facing learning and knowledge marketplace of the Hub Iwagé, published at `formacion.iwage.co`. Its purpose is to bring together everything related to creating, sharing, acquiring, and applying practical knowledge: courses, downloadable guides, field protocols, technical plans, kits, workshops, events, experiences, and activities. The portal does not replace identity, payments, or reservation systems; it centralizes discovery, access control, enrollment, classroom experience, certification, community, and institutional licensing while integrating with the Hub’s existing reservation system for identity, checkout, and seat management.

The product is positioned as a bridge between digital resources and real-world practice. It serves four distinct audiences:

| Audience | Primary goal | Value delivered by the portal |
|---|---|---|
| **Learners and producers** | Find, acquire, study, apply, and demonstrate skills | A single searchable catalog, a personal library, an enrolled classroom with progress and submissions, verifiable certificates, and a portfolio that respects consent and privacy. |
| **Editorial and operations teams** | Create, publish, operate cohorts, review evidence, and manage licenses | Studio-like pages for programs, lessons, editions, students, governance, downloads, and manual enrollment, all gated by brand and program scope. |
| **Allies and institutions** | License content and run branded cohorts | Institutional licenses, cohort-specific editions, reserved seats, and access grants scoped to a brand, program, edition, and user. |
| **Governance and auditors** | Ensure editorial quality, security, versioning, and compliance | Role-based permissions, canonical resource versions, AccessGrant records, audit trails, and verification endpoints for third parties. |

The guiding vision is “Learn. Experiment. Transform.” The portal evolves in three product versions:

- **V1 — Infrastructure and management:** discover, acquire, and manage knowledge securely.
- **V2 — Learning and experiences:** modular studios, reusable programs, agenda, and editorial governance.
- **V3 — Appropriation and collaboration:** personal projects, private evidence, curated allies, community, and authorized AI assistance.

The pedagogical backbone is the living-missions model. A living mission is not a separate database entity; it is a pedagogical composition built from existing resources, programs, modules, lessons, cohort editions, enrollments, practical submissions, and certificates. Each mission connects a real problem, embodied practice, peer review, and transfer follow-up at 30, 60, and 90 days.

```mermaid
flowchart TD
Marketplace["Public Catalog<br/>Discover resources"] --> Library["Personal Library<br/>Access rights and history"]
Marketplace --> Classroom["Classroom<br/>Lessons, quizzes, progress"]
Library --> Classroom
Classroom --> Submission["Practical submission<br/>Evidence and rubric"]
Submission --> Certification["Verifiable certificate"]
Certification --> Portfolio["Open portfolio<br/>Consent-gated"]
Portfolio --> Field["Real application<br/>Granja, workshop, territory"]
Field --> Marketplace
```

**Diagram sources**
- [PLAN-MAESTRO.md:78-92](file://docs/kh-00/PLAN-MAESTRO.md#L78-L92)
- [03-modelo-misiones-vivas.md:32-44](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L32-L44)

**Section sources**
- [Plan Maestro de Iwagé Conocimiento.md:1-13](file://docs/Plan Maestro de Iwagé Conocimiento.md#L1-L13)
- [PLAN-MAESTRO.md:11-28](file://docs/kh-00/PLAN-MAESTRO.md#L11-L28)
- [PLAN-MAESTRO.md:53-70](file://docs/kh-00/PLAN-MAESTRO.md#L53-L70)
- [PLAN-MAESTRO.md:74-95](file://docs/kh-00/PLAN-MAESTRO.md#L74-L95)
- [README.md:9-19](file://docs/kh-ped-01/README.md#L9-L19)

## Core Business Flows

The portal supports several end-to-end journeys. Each journey begins with a clear user need and ends with observable value rather than passive consumption.

### Public discovery and acquisition

A visitor lands on the homepage, which presents the ecosystem positioning, category filters, availability indicators, and links to the full catalog and personal library. From there, they explore the public catalog, filter by brand, resource type, modality, access condition, availability, moment of need, usage context, and application objective, then open a resource card or detail page. If the resource is purchasable and eligible, checkout flows through the Hub’s reservation system; if it is free, acquisition can proceed through the designated free-acquisition path. Eligibility is computed server-side through `release_readiness`, so a resource without complete production metadata may remain visible as informational but will not activate purchase or download actions.

```mermaid
flowchart TD
Landing["Homepage"] --> Explore["Explore catalog"]
Explore --> Filter["Filter by topic, format, context, and need"]
Filter --> Detail["Resource detail"]
Detail --> Eligible{"Release readiness and offer valid?"}
Eligible --> |No| Informational["Show upcoming or unavailable state"]
Eligible --> |Yes| Checkout["Checkout via Reservas"]
Checkout --> Grant["AccessGrant created"]
Grant --> Library["Appear in Personal Library"]
```

**Diagram sources**
- [index.astro:33-95](file://src/pages/index.astro#L33-L95)
- [explorar.astro:71-85](file://src/pages/explorar.astro#L71-L85)
- [PLAN-MAESTRO.md:205-212](file://docs/kh-00/PLAN-MAESTRO.md#L205-L212)

### Enrolled learning and living missions

An enrolled learner enters the classroom through their library. The classroom exposes modules, lessons, quizzes, checklists, and practical tasks. Progress is recorded per enrollment, and attendance confirmation is captured for cohort events. Practical work becomes a submission with optional text, file, or external reference. Submissions are evaluated with a four-level rubric, and peer review can be applied within a cohort. When criteria are met, a certificate is issued and linked to the enrollment.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Library as "Personal Library"
participant Classroom as "Classroom"
participant Submission as "Practical Submission"
participant Certificate as "Certificate"
Learner->>Library : Open enrolled program
Library->>Classroom : Enter first lesson
Classroom->>Classroom : Quiz, checklist, practice task
Classroom->>Submission : Submit evidence
Submission->>Submission : Rubric evaluation
Submission->>Certificate : Issue when approved
Certificate-->>Learner : Verifiable PDF and badge path
```

**Diagram sources**
- [index.astro (Mi Biblioteca):125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [index.astro (Mi Biblioteca):223-390](file://src/pages/mi-aprendizaje/index.astro#L223-L390)
- [03-modelo-misiones-vivas.md:46-63](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L46-L63)
- [05-competencias-y-evaluacion.md:24-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L24-L39)

### Transfer follow-up and portfolio

After a mission closes, the model proposes configurable checkpoints at 30, 60, and 90 days. These checkpoints verify whether the learner applies the skill in their real environment, distinguishes assisted transfer from autonomous transfer, and collects verifiable evidence rather than relying only on self-reporting. A learner’s portfolio remains private by default and becomes publicly shareable only with explicit, revocable consent.

```mermaid
flowchart TD
MissionClose["Mission close"] --> Day30["Day 30 clinical checkpoint"]
Day30 --> Day60["Day 60 persistence check"]
Day60 --> Day90["Day 90 transfer validation"]
Day90 --> Classification{"Transfer status"}
Classification --> |Assisted| Assisted["Assisted transfer"]
Classification --> |Autonomous| Autonomous["Autonomous transfer"]
Classification --> |Not transferred| NotTransferred["Not transferred"]
Autonomous --> Portfolio["Open portfolio under consent"]
Assisted --> Portfolio
```

**Diagram sources**
- [05-competencias-y-evaluacion.md:42-54](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L42-L54)
- [03-modelo-misiones-vivas.md:61-62](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L61-L62)

**Section sources**
- [index.astro:33-95](file://src/pages/index.astro#L33-L95)
- [explorar.astro:71-85](file://src/pages/explorar.astro#L71-L85)
- [index.astro (Mi Biblioteca):125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [PLAN-MAESTRO.md:205-212](file://docs/kh-00/PLAN-MAESTRO.md#L205-L212)

## Feature Module List

### Public catalog and marketplace

**Responsibility:** Present discoverable, filtered, and contextualized knowledge assets across brands, categories, formats, modalities, and moments of need.

**User value:** A learner or producer can quickly find a guide, protocol, plan, kit, course, or workshop relevant to their current situation without being forced into a full cohort.

**Acceptance criteria:**
- Resources render with title, cover, brand, category, type, modality, access condition, and availability.
- Filters support search, brand, type, modality, access, availability, moment of need, usage context, and application objective.
- Non-eligible resources show informational states instead of activating purchase.
- Free and paid paths remain distinct and do not force cohort enrollment for a single downloadable need.

**Section sources**
- [index.astro:33-95](file://src/pages/index.astro#L33-L95)
- [index.astro:99-183](file://src/pages/index.astro#L99-L183)
- [explorar.astro:71-85](file://src/pages/explorar.astro#L71-L85)
- [explorar.astro:113-246](file://src/pages/explorar.astro#L113-L246)
- [PLAN-MAESTRO.md:122-127](file://docs/kh-00/PLAN-MAESTRO.md#L122-L127)

### Personal library and unified learning space

**Responsibility:** Aggregate all active access rights, historical grants, enrollments, progress, certificates, collections, agenda, projects, and institutional licenses for one identity.

**User value:** A learner sees what they own, what is expiring, where they stand in a program, how to enter the classroom, how to download authorized files, and how to reach their portfolio or institutional license area.

**Acceptance criteria:**
- Active and historical grants are separated and clearly labeled.
- Program progress is shown per enrollment.
- Authorized versions and downloadable assets appear only when permitted.
- Collections organize reading but never grant protected access.
- Links to classroom, calendar, certificate, agenda, projects, portfolio, and institutional licenses are available from the same view.

**Section sources**
- [index.astro (Mi Biblioteca):125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [index.astro (Mi Biblioteca):223-390](file://src/pages/mi-aprendizaje/index.astro#L223-L390)
- [index.astro (Mi Biblioteca):433-474](file://src/pages/mi-aprendizaje/index.astro#L433-L474)
- [index.astro (Mi Biblioteca):476-566](file://src/pages/mi-aprendizaje/index.astro#L476-L566)

### Classroom and living missions

**Responsibility:** Deliver structured learning composed of modules, lessons, quizzes, checklists, practical tasks, cohort editions, and practical submissions.

**User value:** A learner moves from diagnosis and preparation to embodied practice, peer review, and a verifiable artifact. A facilitator can track progress, confirm attendance, and evaluate evidence against a standard rubric.

**Acceptance criteria:**
- Lessons expose actionable blocks, not only passive media.
- Quizzes validate understanding and can gate progression.
- Practical submissions capture text, files, or external references.
- Cohort editions carry code, dates, capacity, location, and facilitator context.
- Evidence defaults to private ownership and requires explicit consent for sharing.

**Section sources**
- [03-modelo-misiones-vivas.md:46-63](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L46-L63)
- [03-modelo-misiones-vivas.md:66-76](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L66-L76)
- [01-fundamentos-pedagogicos.md:36-62](file://docs/kh-ped-01/01-fundamentos-pedagogicos.md#L36-L62)
- [01-fundamentos-pedagogicos.md:82-94](file://docs/kh-ped-01/01-fundamentos-pedagogicos.md#L82-L94)

### Verification and certification

**Responsibility:** Emit certificates tied to enrollments and make them verifiable by third parties.

**User value:** A graduate, employer, or institution can confirm completion and validated competencies without contacting the portal operator directly.

**Acceptance criteria:**
- Certificates link to a verification endpoint.
- Metadata reflects validated competencies and minimum rubric level.
- Hours credited reflect verifiable digital load plus evaluated practical load, not inflated reading time.
- Future evolution prepares for portable credentials without breaking V1 behavior.

**Section sources**
- [05-competencias-y-evaluacion.md:57-64](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L57-L64)
- [PLAN-MAESTRO.md:205-212](file://docs/kh-00/PLAN-MAESTRO.md#L205-L212)

### Operations, governance, and institutional licensing

**Responsibility:** Allow editorial and operational staff to create programs, lessons, editions, students, enrollments, reviews, downloads, alliances, and licenses within their brand and program scope.

**User value:** The Hub can publish coherent curricula, run cohorts safely, review evidence responsibly, and grant institutional access without exposing admin routes or private evidence.

**Acceptance criteria:**
- Operator navigation appears only for authenticated operators.
- Brand and program scoping restricts visibility and edits.
- Private files and student evidence are not publicly accessible.
- Institutional licenses and cohort editions are managed separately from individual purchases.

**Section sources**
- [PortalLayout.astro:29-39](file://src/components/PortalLayout.astro#L29-L39)
- [PortalLayout.astro:108-145](file://src/components/PortalLayout.astro#L108-L145)
- [PLAN-MAESTRO.md:205-212](file://docs/kh-00/PLAN-MAESTRO.md#L205-L212)

## Data & State

The portal treats knowledge as versioned, reusable, and commercially separable from learning pathways. A knowledge resource can exist as a standalone downloadable asset or be composed into a program. A program can have multiple modules and lessons. A cohort edition schedules a group around a program. An enrollment binds a learner to a program and edition. An AccessGrant records why and when access was granted, including offer, version scope, license snapshot, validity, and origin. Progress, practical submissions, and certificates belong to the enrollment, not merely to the resource.

```mermaid
erDiagram
KnowledgeResource ||--o{ ResourceVersion : "has versions"
KnowledgeResource ||--o{ CommercialOffer : "commercialized by"
KnowledgeResource ||--o{ ResourceRelation : "relates to other resources"
KnowledgeResource ||--o{ CohortEdition : "program editions"
Program ||--o{ Module : "groups"
Module ||--o{ Lesson : "orders"
Enrollment ||--o{ Progress : "records"
Enrollment ||--o{ PracticalSubmission : "receives"
Enrollment ||--o| Certificate : "emits"
AccessGrant }o--o| Enrollment : "optional N:1"
AccessGrant ||--o{ KnowledgeResource : "authorizes"
```

**Diagram sources**
- [PLAN-MAESTRO.md:169-191](file://docs/kh-00/PLAN-MAESTRO.md#L169-L191)

Key state transitions include:

| Transition | Meaning | Business rule |
|---|---|---|
| Resource published | A knowledge resource becomes discoverable | Visibility does not imply eligibility for purchase or download. |
| Offer eligible | `release_readiness` validates before activation | Backend eligibility is computed, not stored as a simple boolean. |
| AccessGrant created | A right to use a resource or program is recorded | Multiple independent grants can coexist on the same resource. |
| Enrollment created | A learner joins a program or edition | Enrollment is contextualized by subject key, program, and edition. |
| Progress updated | Lesson activity is recorded | Progress belongs to the enrollment, not the resource alone. |
| Submission reviewed | Practical evidence receives rubric feedback | Minimum Level 3 in execution is required to approve a mission. |
| Certificate emitted | Completion and validated competence are recorded | Hours must reflect verified digital and practical load. |
| Grant revoked or expired | Access ends | History, progress, and already demonstrated competencies remain preserved. |

Ownership boundaries are important for trust:

- **Learner ownership:** submissions and portfolio items are private by default. Sharing requires explicit consent.
- **Institution ownership:** cohort editions and institutional licenses bind access to a brand, program, edition, and user.
- **Hub governance:** roles determine who can edit, review, operate, or audit within a brand and program scope.
- **Commercial ownership:** offers, versions, and AccessGrants define what a buyer actually acquired, including version scope and license snapshot.

**Section sources**
- [PLAN-MAESTRO.md:153-212](file://docs/kh-00/PLAN-MAESTRO.md#L153-L212)
- [03-modelo-misiones-vivas.md:46-63](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L46-L63)
- [05-competencias-y-evaluacion.md:24-39](file://docs/kh-ped-01/05-competencias-y-evaluacion.md#L24-L39)

## Key Constraints & Boundaries

### Pedagogical constraints

The portal rejects passive galleries and pseudoscientific classification. No learner is segmented by visual, auditory, or kinesthetic style. No hemispheric dominance claim is used. Content must declare a behavioral purpose, classify the moment of need, limit cognitive load, anticipate real errors, respect mobile accessibility, declare safety limits, and include at least one observable verification step.

### Commercial and access constraints

- Identity, payments, and reservations remain in the Hub’s reservation system.
- Purchase eligibility is computed server-side through `release_readiness`.
- Pre-sale is disabled in V1.
- AccessGrants support multiple independent rights on the same resource.
- Revoking access restricts protected content but preserves history, progress, and previously demonstrated competencies.
- Version policies can fix a version, allow minor updates, include all versions, or apply a time box.
- Idempotency prevents duplicate grants and reactivation after revocation.

### Security and privacy constraints

- Private assets and student evidence never rely on public URLs.
- Access to evidence is limited by role, assigned brand or program, review responsibility, and ownership.
- Tokens are granular and expire.
- Staging environments are isolated and marked for non-indexing.
- Third-party verification uses dedicated endpoints rather than exposing internal data.

### Roadmap and delivery constraints

The project advances through KH-01 to KH-09 gates. V1 focuses on infrastructure, secure management, durable outbox, AccessGrant cardinality, release readiness, safe downloads, and minimal publication. V2 adds studio, agenda, and governance. V3 adds laboratory, projects, community, allies, and authorized AI. Gates are product commitments, not development tasks, and each gate requires evidence before promotion.

```mermaid
flowchart LR
Audit["KH-00 Audit"] --> Reconcile["KH-00R / KH-00R.1"]
Reconcile --> Gate1["Gate Entrance KH-01"]
Gate1 --> V1["V1 Infrastructure and Management"]
V1 --> GateV1["Gate V1"]
GateV1 --> V2["V2 Learning and Experiences"]
V2 --> GateV2["Gate V2"]
GateV2 --> V3["V3 Appropriation and Collaboration"]
```

**Diagram sources**
- [PLAN-MAESTRO.md:268-288](file://docs/kh-00/PLAN-MAESTRO.md#L268-L288)

**Section sources**
- [01-fundamentos-pedagogicos.md:20-33](file://docs/kh-ped-01/01-fundamentos-pedagogicos.md#L20-L33)
- [01-fundamentos-pedagogicos.md:82-94](file://docs/kh-ped-01/01-fundamentos-pedagogicos.md#L82-L94)
- [PLAN-MAESTRO.md:94-95](file://docs/kh-00/PLAN-MAESTRO.md#L94-L95)
- [PLAN-MAESTRO.md:205-212](file://docs/kh-00/PLAN-MAESTRO.md#L205-L212)
- [PLAN-MAESTRO.md:222-237](file://docs/kh-00/PLAN-MAESTRO.md#L222-L237)
- [PLAN-MAESTRO.md:309-343](file://docs/kh-00/PLAN-MAESTRO.md#L309-L343)