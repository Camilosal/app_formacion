# Product vision and value proposition

<cite>
**Referenced Files in This Document**
- [PLAN-MAESTRO.md](file://docs/kh-00/PLAN-MAESTRO.md)
- [ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [README.md](file://docs/kh-ped-01/README.md)
- [03-modelo-misiones-vivas.md](file://docs/kh-ped-01/03-modelo-misiones-vivas.md)
- [GATE-KH-01-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md)
- [GATE-KH-02-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md)
- [GATE-KH-03-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md)
- [GATE-KH-04-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md)
- [GATE-KH-05-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md)
- [GATE-KH-06-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md)
- [GATE-KH-07-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md)
- [GATE-KH-08-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md)
- [GATE-KH-09-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)
- [index.astro](file://src/pages/index.astro)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The Iwage training portal is the public-facing learning and knowledge marketplace for the Hub Iwagé, published at `formacion.iwage.co`. It brings together downloadable guides, protocols, plans, technical kits, applied courses, workshops, events, and field experiences under one discoverable catalog with versioning, licensing, and verifiable certification.

Its core value is that it turns scattered operational knowledge into a coherent, problem-oriented learning experience:

- **For learners**, it replaces passive browsing with actionable pathways. A learner can discover what they need right now, acquire the resource or cohort, practice in the classroom or physical space, submit real evidence, receive peer and facilitator feedback, and obtain a verifiable certificate.
- **For editorial and operations teams**, it provides a single studio to create programs, manage editions and cohorts, review practical submissions, issue certificates, and govern content by brand without duplicating identity, payments, or reservation systems.
- **For allies and institutions**, it supports branded co-created resources, institutional licenses, shared cohort quotas, SSO access, and transparent liquidation reporting.
- **For governance**, it enforces editorial states, pedagogical gates, multi-brand roles, audit trails, and privacy-by-default rules for student evidence and portfolio visibility.

The product is framed by two documents:

- The **Plan Maestro** positions the portal as the transversal infrastructure for managing, transferring, applying, and appropriating Iwagé knowledge across brands, while preserving existing identity, payment, and reservation systems.
- The **living-missions pedagogical model** defines each program as a composition of reusable resources, modules, lessons, cohort editions, practical submissions, rubrics, and follow-up transfer checks rather than a new standalone entity.

The current state is **V3 active**: increments KH-01 through KH-09 are implemented and their gates passed. The planning documents named in the repository are historical baselines; the delivered scope must be read from the code, tests, and gate evidence files.

```mermaid
flowchart TD
Marketplace["Public marketplace and adaptive resource pages"] --> Library["Unified personal library"]
Marketplace --> Classroom["Aula with progress and submissions"]
Marketplace --> Agenda["Workshops, events, and cohort agenda"]
Library --> Portfolio["Personal projects and portfolio"]
Classroom --> Certification["Verifiable certificates and Open Badges 3.0"]
Classroom --> Community["Curated community and ally network"]
Classroom --> Assistants["Authorized AI assistant and contextual guides"]
Portfolio --> Evidence["Private evidence with revocable consent"]
Evidence --> Field["Physical spaces and operational apps"]
```

**Diagram sources**
- [PLAN-MAESTRO.md:78-92](file://docs/kh-00/PLAN-MAESTRO.md#L78-L92)
- [03-modelo-misiones-vivas.md:32-44](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L32-L44)

**Section sources**
- [PLAN-MAESTRO.md:53-70](file://docs/kh-00/PLAN-MAESTRO.md#L53-L70)
- [PLAN-MAESTRO.md:74-94](file://docs/kh-00/PLAN-MAESTRO.md#L74-L94)
- [README.md:9-19](file://docs/kh-ped-01/README.md#L9-L19)
- [index.astro:33-44](file://src/pages/index.astro#L33-L44)

## Core Business Flows

### Public discovery and acquisition flow

An anonymous visitor lands on the homepage, which presents categories, immediate-help moments, formats, and featured resources. The user can explore the full catalog, filter by availability, or go directly to their unified learning space.

When a resource is eligible, the user can acquire it through an integrated checkout tied to the Hub’s reservation system. For free resources, the portal issues access without exposing private file paths or personally identifiable information. Every acquisition creates an independent `AccessGrant`, which may optionally back a cohort enrollment but never forces enrollment to download a guide.

```mermaid
sequenceDiagram
participant Visitor as "Visitor"
participant Portal as "Iwage Training Portal"
participant Catalog as "Public Catalog"
participant Checkout as "Reservations and Payment"
participant Grant as "AccessGrant"
participant Library as "Personal Library"
Visitor->>Portal : "Open homepage or explore page"
Portal->>Catalog : "Load public resources and facets"
Catalog-->>Portal : "Items, types, moments, contexts"
Visitor->>Portal : "Open resource detail"
Portal->>Catalog : "Evaluate release readiness and eligibility"
Visitor->>Checkout : "Start purchase or free acquisition"
Checkout->>Grant : "Create AccessGrant"
Grant-->>Library : "Add to unified learning space"
Portal-->>Visitor : "Show next step, download, or classroom entry"
```

**Diagram sources**
- [index.astro:10-31](file://src/pages/index.astro#L10-L31)
- [index.astro:33-95](file://src/pages/index.astro#L33-L95)
- [GATE-KH-04-EVIDENCIAS.md:19-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L19-L42)
- [GATE-KH-03-EVIDENCIAS.md:57-64](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L57-L64)

### Living-mission cohort flow

A living mission is not a separate collection. It is a pedagogical composition over reusable resources, modular programs, lesson blocks, cohort editions, practical submissions, rubrics, and certificates.

A cohort runs for four to five weeks plus optional 30-, 60-, and 90-day transfer follow-up. Each stage has a clear purpose:

| Stage | Purpose | User value |
|---|---|---|
| Week 0 diagnostic and Pre-Lab | Measure prior knowledge, digital skills, and safety prerequisites | Prevents wasted time and gives facilitators a common starting language |
| Weeks 1 to 3 | Problem-first sprint, embodied practice, documented error management, and just-in-time theory | Builds observable performance instead of passive consumption |
| Week 4 | Open prototype and double-loop review | Produces a verifiable real-world artifact with peer and self-assessment |
| Days 30, 60, 90 | Spaced recovery micro-challenges and proof of real use | Measures transfer, not only completion |

```mermaid
flowchart TD
Diagnostic["Week 0 diagnostic and Pre-Lab"] --> Sprint["Sprints with field practice and error management"]
Sprint --> Prototype["Week 4 open prototype and peer review"]
Prototype --> Transfer["Days 30, 60, 90 transfer check"]
Transfer --> Certificate["Certificate and portfolio evidence"]
```

**Diagram sources**
- [03-modelo-misiones-vivas.md:66-76](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L66-L76)
- [03-modelo-misiones-vivas.md:46-63](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L46-L63)

### Event and workshop flow

Workshops, events, and activities can exist without a full course. An operator creates a direct event edition, synchronizes available date windows with reservations, and publishes open slots. Learners register, receive a QR token, attend, and record attendance without requiring a separate enrollment record.

This flow adds value for short, location-bound trainings such as Granja Iwagé sessions, meliponary visits, carpentry workshops, and café operations.

```mermaid
sequenceDiagram
participant Operator as "Operations Team"
participant Portal as "Event Studio"
participant Reservations as "Reservations System"
participant Attendee as "Attendee"
participant Checkin as "QR Check-in"
Operator->>Portal : "Create event edition without mandatory course"
Portal->>Reservations : "Sync available date windows"
Reservations-->>Portal : "Confirm capacity and slots"
Attendee->>Portal : "Register for open slot"
Portal->>Reservations : "Reserve seat"
Reservations-->>Portal : "Issue AccessGrant and QR token"
Attendee->>Checkin : "Present QR at venue"
Checkin-->>Portal : "Record attendance idempotently"
```

**Diagram sources**
- [GATE-KH-06-EVIDENCIAS.md:13-19](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L13-L19)
- [GATE-KH-06-EVIDENCIAS.md:25-43](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L25-L43)

### Certification and verification flow

Certification is tied to demonstrated performance, not only completed minutes. The LTEM model separates participation, quiz comprehension, and rubric-based performance. A certificate requires minimum levels in execution and supporting dimensions, plus reflective fields where applicable.

Certificates include a human-readable PDF and, when eligible, an Open Badges 3.0 JSON-LD credential. Verification is public and does not expose private evidence.

```mermaid
flowchart TD
Submission["Practical submission with evidence"] --> Rubric["Four-level rubric evaluation"]
Rubric --> Threshold{"Meets minimum levels?"}
Threshold --> |No| Feedback["Return feedback and revision path"]
Threshold --> |Yes| Hours["Conciliate digital and field hours"]
Hours --> Certificate["Issue verifiable certificate"]
Certificate --> Badge["Optionally emit Open Badges 3.0"]
Badge --> Verify["Public verification endpoint"]
```

**Diagram sources**
- [GATE-KH-05-EVIDENCIAS.md:15-17](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L15-L17)
- [GATE-KH-05-EVIDENCIAS.md:29-34](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L29-L34)
- [GATE-KH-09-EVIDENCIAS.md:33-37](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L33-L37)

## Feature Module List

### Public marketplace and adaptive resource pages

**Responsibility:** Present downloadable resources, programs, workshops, and events with accurate availability, pricing, license, version, and editorial status.

**User value:** A learner finds exactly what matches their immediate need — whether they need something new, more advanced, or a quick apply/change/solve aid — without being forced into a full cohort.

**Acceptance criteria:**

- Resources show correct type, category, brand, format, access condition, availability, and pedagogical facets only when real values exist.
- Non-elegible resources display Próximamente, En preparación, or Temporarily unavailable instead of a broken purchase button.
- Private asset paths and deduplication keys are never exposed publicly.
- Release readiness is evaluated server-side.

**Section sources**
- [index.astro:10-31](file://src/pages/index.astro#L10-L31)
- [index.astro:33-95](file://src/pages/index.astro#L33-L95)
- [GATE-KH-04-EVIDENCIAS.md:19-29](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L19-L29)

### Unified personal library

**Responsibility:** Consolidate all rights owned by a subject key, including purchases, free acquisitions, subscriptions, scholarships, vouchers, packages, legacy enrollments, revoked history, and accessible versions.

**User value:** One consistent place to continue learning, download authorized assets, see available updates, view certificates, and navigate to the classroom.

**Acceptance criteria:**

- Multiple independent AccessGrants coexist on the same resource without resetting progress.
- Revocation moves past access to history while preserving other valid grants.
- The unified view degrades gracefully if the training portal is temporarily unreachable.
- No private storage URLs are returned to clients.

**Section sources**
- [GATE-KH-04-EVIDENCIAS.md:31-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L31-L42)
- [GATE-KH-03-EVIDENCIAS.md:61-64](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L61-L64)

### Classroom, progress, and practical submissions

**Responsibility:** Deliver modular lessons, quizzes, checklists, ten-step blocks, error-management prompts, and practical submissions linked to a matricula and cohort edition.

**User value:** Learners practice real tasks, document errors, receive structured feedback, and build evidence that demonstrates capability rather than video watch time.

**Acceptance criteria:**

- Submissions write to protected storage with privacy controlled by the owner.
- Reviewers can evaluate using the four-level rubric and required reflection fields.
- Progress tracks quiz scores, checklists, and performance layers separately.
- Legacy enrollment records do not bypass AccessGrant revocation.

**Section sources**
- [03-modelo-misiones-vivas.md:46-63](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L46-L63)
- [GATE-KH-01-EVIDENCIAS.md:17-19](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L17-L19)
- [GATE-KH-05-EVIDENCIAS.md:23-41](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L23-L41)

### Certificates and verifiable credentials

**Responsibility:** Compute certified hours, validate competencies, apply the four-level rubric threshold, generate a PDF, and optionally emit Open Badges 3.0.

**User value:** Employers, institutions, and third parties can verify achievement independently without contacting the organization.

**Acceptance criteria:**

- Digital and field minutes reconcile before certification.
- Minimum execution level and supporting dimensions are enforced.
- Verification endpoints return public credential data without private evidence.
- Refunds revoke future downloads while preserving already issued certificates and history.

**Section sources**
- [GATE-KH-05-EVIDENCIAS.md:29-34](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L29-L34)
- [GATE-KH-09-EVIDENCIAS.md:33-37](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L33-L37)
- [GATE-KH-03-EVIDENCIAS.md:54-56](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L54-L56)

### Events, agenda, and QR check-in

**Responsibility:** Create direct event editions, synchronize availability with reservations, publish personal agendas, export `.ics` calendars, and record QR check-ins.

**User value:** Short workshops and field sessions can be offered without forcing a full course, and facilitators can track attendance reliably.

**Acceptance criteria:**

- Capacity limits are respected.
- QR tokens are issued without requiring a separate matricula.
- Agenda downloads are restricted to the attendee.
- Check-in is idempotent and compatible with existing MAT-, CON-, and QR codes.

**Section sources**
- [GATE-KH-06-EVIDENCIAS.md:13-19](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L13-L19)
- [GATE-KH-06-EVIDENCIAS.md:37-43](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L37-L43)

### Governance and editorial workflow

**Responsibility:** Enforce nine canonical roles per brand, mandatory editorial transitions, pedagogical gates, technical maturity, production state, and append-only audit logs.

**User value:** Content can move safely from draft through technical review, editorial review, publication, update, archive, or withdrawal while preserving previous AccessGrants and preventing unauthorized shortcuts.

**Acceptance criteria:**

- Eight pedagogical criteria are validated before publication.
- VAK-style neuromitos are blocked.
- Technical maturity changes do not alter editorial state or commercial availability.
- Cross-brand operations are denied unless explicitly permitted.

**Section sources**
- [GATE-KH-07-EVIDENCIAS.md:14-18](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L14-L18)
- [GATE-KH-07-EVIDENCIAS.md:34-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L47)

### Personal laboratory, portfolio, and peer review

**Responsibility:** Record personal projects, milestones, xAPI-ready events, peer reviews, and portfolio sharing governed by explicit, revocable consent.

**User value:** Learners connect learning to real application over 30, 60, and 90 days and share verified artifacts without surrendering control of private evidence.

**Acceptance criteria:**

- Maximum three recommendations are shown to avoid choice paralysis.
- Portfolio visibility requires explicit consent and allows revocation.
- Peer review cannot be self-approved.
- Telemetry excludes personally identifiable information.

**Section sources**
- [GATE-KH-08-EVIDENCIAS.md:21-30](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L21-L30)
- [03-modelo-misiones-vivas.md:79-83](file://docs/kh-ped-01/03-modelo-misiones-vivas.md#L79-L83)

### Allies, institutional licenses, and community

**Responsibility:** Manage allied producers, progressive trust transitions, SSO, institutional licenses with shared cohort quotas, curated community contributions, and liquidation reporting.

**User value:** Institutions can deploy branded cohorts at scale, allies can contribute vetted resources, and learners can participate in moderated community recognition without vanity metrics.

**Acceptance criteria:**

- Curated transition requires technical and editorial review.
- Autonomous publication remains subject to the eight-criterion pedagogical gate.
- Institutional licenses support maximum shared capacity.
- Community votes prevent self-recognition and protect privacy.

**Section sources**
- [GATE-KH-09-EVIDENCIAS.md:21-32](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L21-L32)

### Authorized AI assistant and contextual guides

**Responsibility:** Provide non-resolutive assistance grounded in indexed knowledge filtered strictly by AccessGrant, plus contextual mobile guides reachable from physical stations.

**User value:** Learners receive contextual help aligned with their authorized resources without exposing private content or generating unrestricted answers.

**Acceptance criteria:**

- Vector retrieval is prefiltered by AccessGrant and subject key.
- Modes include socratic tutoring, calibrated resistance, and augmentation copilot.
- Closed or self-approving responses are guarded.
- Home Assistant telemetry is read-only and aggregated.

**Section sources**
- [GATE-KH-09-EVIDENCIAS.md:33-37](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L33-L37)
- [GATE-KH-08-EVIDENCIAS.md:31-33](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L31-L33)

## Data & State

### Core data models

The portal preserves eleven existing collections and adds six additive collections. A KnowledgeResource may link optionally to a Program, may have multiple Versions, may contain multiple Assets, may be commercialized by multiple Offers, and may relate semantically to other resources.

```mermaid
erDiagram
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "publishes"
RECURSO_CONOCIMIENTO ||--o| PROGRAMA : "optional learning program"
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "versions"
VERSION_RECURSO ||--o{ ACTIVO_CONOCIMIENTO : "contains"
RECURSO_CONOCIMIENTO ||--o{ RELACION_RECURSO : "semantic relations"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "commercializes"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "program editions"
OFERTA_COMERCIAL }o--o| EDICION_COHORTE : "applies to edition"
ESTUDIANTE ||--o{ CONCESION_ACCESO : "owns"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "authorizes"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "originates"
VERSION_RECURSO }o--o| CONCESION_ACCESO : "fixes version"
CONCESION_ACCESO }o--o| MATRICULA : "optional N:1"
PROGRAMA ||--o{ MODULO : "groups"
MODULO ||--o{ LECCION : "orders"
MATRICULA ||--o{ PROGRESO_LECCION : "records"
MATRICULA ||--o{ ENTREGA_PRACTICA : "receives"
MATRICULA ||--o| CERTIFICADO : "emits"
```

**Diagram sources**
- [PLAN-MAESTRO.md:169-191](file://docs/kh-00/PLAN-MAESTRO.md#L169-L191)

### Key state transitions

| Model | Important states or transitions | Business meaning |
|---|---|---|
| Resource | Draft, technical review, editorial review, published, updating, archived, withdrawn | Editorial movement is audited and cannot be shortcut |
| Technical maturity | Experimental, preliminary, validated, consolidated | Maturity is independent from editorial and commercial state |
| Commercial offer | Paused, available, presale disabled in V1 | Purchase is blocked until release readiness and real assets exist |
| AccessGrant | Active, expired, revoked | Revocation restricts future access but preserves history, evidence, and previously issued certificates |
| Matricula | Linked to program and edition | Cohort context is preserved even when AccessGrant is revoked |
| Practical submission | Submitted, reviewed, rejected, approved | Four-level rubric and reflection determine certification eligibility |
| Event edition | Open, full, closed | Capacity and availability are synchronized with reservations |
| Contributor profile | Curated, verified autonomous | Trust increases with review and compliance with pedagogical gates |

**Section sources**
- [PLAN-MAESTRO.md:193-212](file://docs/kh-00/PLAN-MAESTRO.md#L193-L212)
- [GATE-KH-07-EVIDENCIAS.md:34-40](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L40)
- [GATE-KH-06-EVIDENCIAS.md:25-29](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L25-L29)
- [GATE-KH-09-EVIDENCIAS.md:21-25](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L21-L25)

### Data ownership boundaries

- Identity is anchored to a stable subject key linked to reservations and IwaGranja identifiers; email alone is not the sole identity key.
- AccessGrants are independent and may be N:1 optional relative to matricula.
- Private evidence and private assets are never served through public URLs.
- Portfolio visibility is governed by explicit, revocable consent.
- Audit logs record editorial actions, role, brand scope, and state transitions.
- Community projections exclude personally identifiable information.

**Section sources**
- [PLAN-MAESTRO.md:205-213](file://docs/kh-00/PLAN-MAESTRO.md#L205-L213)
- [GATE-KH-01-EVIDENCIAS.md:17-19](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L17-L19)
- [GATE-KH-08-EVIDENCIAS.md:27-29](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L27-L29)
- [GATE-KH-09-EVIDENCIAS.md:29-32](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L29-L32)

## Key Constraints & Boundaries

### Non-functional requirements

- The portal uses Astro SSR, Strapi v5, PostgreSQL 16, Redis 7, and Nginx behind a hardened perimeter.
- Node.js runtime is upgraded to Active LTS for security.
- Staging is fully isolated from production databases, Redis, reservations, and n8n.
- Downloads use private storage, SHA-256 verification, ETag headers, and granular access control.
- Payment outbox persistence survives service restarts and processes events in order.
- Production deployments require explicit authorization; staging approval does not authorize production.

**Section sources**
- [PLAN-MAESTRO.md:23-28](file://docs/kh-00/PLAN-MAESTRO.md#L23-L28)
- [PLAN-MAESTRO.md:130-149](file://docs/kh-00/PLAN-MAESTRO.md#L130-L149)
- [GATE-KH-01-EVIDENCIAS.md:15-20](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L15-L20)
- [GATE-KH-03-EVIDENCIAS.md:67-69](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L67-L69)

### Dependencies and integration boundaries

- Identity, Wompi payments, reservations, and cohort quotas remain in the reservations system.
- The training portal computes eligibility, manages AccessGrants, and serves protected assets.
- Operational apps such as IwaGranja, Espacios Plus, and campus applications integrate through HMAC-signed endpoints and QR stations.
- n8n handles non-critical messaging and automation.
- Qdrant stores vectors for authorized RAG retrieval; Home Assistant telemetry is read-only and aggregated.

**Section sources**
- [PLAN-MAESTRO.md:130-149](file://docs/kh-00/PLAN-MAESTRO.md#L130-L149)
- [GATE-KH-08-EVIDENCIAS.md:31-35](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L31-L35)
- [GATE-KH-09-EVIDENCIAS.md:33-37](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L33-L37)

### Business constraints

- Presale is disabled in V1.
- A downloadable resource can be acquired independently of any cohort.
- Only one active version exists per resource.
- Semantic relations cannot replace pedagogical order, mandatory activities, or program prerequisites.
- Resources may be reused across programs and experiences.
- Free acquisition does not set a session cookie and must not leak PII.
- Refunds immediately block future downloads while preserving other valid grants, progress, certificates, and evidence.
- Pedagogical design rejects VAK classification, neuro-myths, manipulative gamification, and vanity metrics.

**Section sources**
- [PLAN-MAESTRO.md:193-212](file://docs/kh-00/PLAN-MAESTRO.md#L193-L212)
- [GATE-KH-03-EVIDENCIAS.md:57-60](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L57-L60)
- [GATE-KH-03-EVIDENCIAS.md:54-56](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L54-L56)
- [README.md:22-34](file://docs/kh-ped-01/README.md#L22-L34)

### Roadmap and gate commitments

The Plan Maestro and reconciled roadmap define three releases and eleven stages. All gates KH-01 through KH-09 are implemented and validated in staging. The current commitment is therefore not “what still needs to be built,” but how the delivered capabilities operate together:

| Release | Focus | Gate status |
|---|---|---|
| V1 | Discover, acquire, manage, and securely deliver knowledge | KH-01 through KH-04 validated |
| V2 | Modular studio, academic delivery, agenda, and editorial governance | KH-05 through KH-07 validated |
| V3 | Projects, evidence, allies, community, institutional licenses, Open Badges 3.0, and authorized AI | KH-08 and KH-09 validated |

Production promotion remains a separate authorization step after pilot validation, capacity planning, backup, rollback preparation, and explicit release approval.

**Section sources**
- [PLAN-MAESTRO.md:64-70](file://docs/kh-00/PLAN-MAESTRO.md#L64-L70)
- [PLAN-MAESTRO.md:222-237](file://docs/kh-00/PLAN-MAESTRO.md#L222-L237)
- [ROADMAP.md:7-34](file://docs/kh-00/ROADMAP.md#L7-L34)
- [GATE-KH-09-EVIDENCIAS.md:1-5](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L1-L5)