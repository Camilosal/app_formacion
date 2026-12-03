# Governance, quality and roadmap (KH increments)

<cite>
**Referenced Files in This Document**
- [ROADMAP.md](file://docs/kh-00/ROADMAP.md)
- [GATE-KH-01-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md)
- [GATE-KH-02-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md)
- [GATE-KH-03-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md)
- [GATE-KH-04-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md)
- [GATE-KH-05-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md)
- [GATE-KH-06-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md)
- [GATE-KH-07-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md)
- [GATE-KH-08-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md)
- [GATE-KH-09-EVIDENCIAS.md](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)
</cite>

## Product Overview

The Iwagé Conocimiento training portal is the Hub’s learning marketplace: a public catalog of courses and missions, paid enrollment, an interactive classroom with progress and practical submissions, verifiable certificates, community contributions, institutional licenses and partner access. The product serves four user groups:

| User group | Primary value | Representative journeys |
|---|---|---|
| Learner | Discover, enroll, learn, submit evidence, earn certificates and build a portfolio | Explore catalog → acquire resource → complete lessons → submit evidence → download certificate |
| Editorial and operations team | Create, version, publish and operate programs, cohorts and events | Draft resource → pedagogical gate → technical review → publish → manage cohort or event edition |
| Partners and institutions | License cohorts, share curated resources and receive unified settlements | Partner profile → multi-brand SSO → institutional license redemption → settlement view |
| Governance | Approve editorial transitions, audit changes and protect data across brands | Role-capability check → editorial transition → append-only audit log |

The KH-01 to KH-09 increments are not a development task list. They are **product quality commitments**: each increment defines what learners, editors, partners and auditors can reliably expect before the next phase begins. The gates record those commitments as evidence, while the reconciled roadmap records product direction rather than binding sprint estimates.

Staging validation does not authorize production. Production requires separate change evidence, rollback planning, risk assessment and explicit release approval.

**Section sources**
- [ROADMAP.md:1-69](file://docs/kh-00/ROADMAP.md#L1-L69)

## Core Business Flows

### Increment-to-gate commitment flow

Each increment delivers a product capability, then passes through an evidence gate that confirms the commitment before the next increment may begin.

```mermaid
flowchart LR
Commitment["Increment commitment<br/>and scope"] --> Build["Build staging implementation"]
Build --> Test["Unit, contract and E2E tests"]
Test --> Gate["Evidence gate decision"]
Gate --> Approved{"Gate approved?"}
Approved --> |No| Fix["Fix defects or reduce scope"]
Fix --> Test
Approved --> |Yes| Next["Authorize next increment<br/>in staging"]
Next --> ProductionApproval["Separate production authorization"]
```

This diagram shows the conceptual gate process; it is not tied to one specific source file.

### Public discovery and acquisition flow

A learner discovers a resource, checks eligibility and acquires it through free registration, institutional license or checkout. Access is granted only after the backend resolves price, currency, license, version and availability.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Catalog as "Public catalog API"
participant Checkout as "Checkout API"
participant Reservas as "Reservations system"
participant Access as "Access grant"
participant Library as "Personal library"
Learner->>Catalog : "Explore and filter resources"
Catalog-->>Learner : "Eligible resources without private paths"
Learner->>Checkout : "Initiate acquisition"
Checkout->>Reservas : "Resolve offer, price and currency"
Reservas-->>Checkout : "Payment result"
Checkout->>Access : "Create AccessGrant"
Access-->>Library : "Consolidate by subject key"
Library-->>Learner : "Download, continue learning and certificates"
```

**Diagram sources**
- [GATE-KH-03-EVIDENCIAS.md:48-69](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L48-L69)
- [GATE-KH-04-EVIDENCIAS.md:19-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L19-L42)

### Classroom, evidence and certification flow

Practical learning follows live missions: learners complete lessons, submit evidence, receive peer or operator review and earn certificates when rubric and hour reconciliation rules are satisfied.

```mermaid
flowchart TD
Start(["Lesson completion"]) --> Submit["Submit practical evidence"]
Submit --> Review["Rubric evaluation and reflection"]
Review --> Pass{"Minimum levels met?"}
Pass --> |No| Feedback["Return feedback for revision"]
Feedback --> Submit
Pass --> |Yes| Certificate["Compute hours and competencies"]
Certificate --> Verify["Issue verifiable certificate"]
Verify --> Portfolio["Optional public portfolio under consent"]
```

**Diagram sources**
- [GATE-KH-05-EVIDENCIAS.md:10-18](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L10-L18)
- [GATE-KH-05-EVIDENCIAS.md:29-42](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L29-L42)

### Event and attendance flow

Events, workshops and activities can be published directly on a knowledge resource without requiring a course. Enrollment respects capacity, generates QR access, supports personal agenda export and records attendance idempotently.

```mermaid
sequenceDiagram
participant Editor as "Editor"
participant Resource as "Knowledge resource"
participant Edition as "Event edition"
participant Learner as "Learner"
participant Checkin as "Check-in API"
Editor->>Resource : "Create standalone event edition"
Resource->>Edition : "Synchronize availability window"
Learner->>Edition : "Enroll within maximum quota"
Edition-->>Learner : "QR token and personal agenda"
Learner->>Checkin : "Present QR at session"
Checkin-->>Learner : "Idempotent confirmed attendance"
```

**Diagram sources**
- [GATE-KH-06-EVIDENCIAS.md:11-19](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L11-L19)
- [GATE-KH-06-EVIDENCIAS.md:25-43](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L25-L43)

### Editorial governance flow

Resources move through mandatory editorial states. Technical maturity and commercial availability remain independent, and every significant transition is recorded in an append-only audit log.

```mermaid
stateDiagram-v2
[*] --> Draft
Draft --> TechnicalReview : "Submit for technical review"
TechnicalReview --> EditorialReview : "Pass technical criteria"
TechnicalReview --> Draft : "Return with observations"
EditorialReview --> Published : "Pedagogical gate 8/8"
EditorialReview --> Draft : "Reject with observations"
Published --> Updating : "Update version"
Published --> Archived : "Archive without revoking existing grants"
Updating --> Published : "Publish new version"
Archived --> [*]
```

**Diagram sources**
- [GATE-KH-07-EVIDENCIAS.md:12-23](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L12-L23)
- [GATE-KH-07-EVIDENCIAS.md:34-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L47)

## Feature Module List

| Increment | Product responsibility | User value | Acceptance summary |
|---|---|---|---|
| **KH-01** | Isolated staging environment, private storage, student evidence ACL, Nginx perimeter and granular token | Operators can test safely without exposing admin routes or private files | Staging approved; unit, E2E and backup/restore verified; production not authorized |
| **KH-02** | Six additive Strapi collections, canonical resource metadata, backfill of 43 records and schema invariants | Catalog data becomes traceable, versioned and migration-safe | Backfill covered 43/43 records; backward compatibility preserved; no production deployment |
| **KH-03** | Commerce contracts, durable outbox, AccessGrant identity resolution, secure asset download and minimal operational publication | Payments, refunds, versions and downloads are reliable even after restarts | Outbox, HMAC, Wompi sandbox integration and regression suite validated in staging |
| **KH-04** | Public catalog, adaptive resource detail, unified personal library, favorites and collections, expanded pilot | Learners discover, acquire and manage resources consistently across Formación and Reservas | Vertical purchase, refund preservation and UI captured in staging; pilot PDFs still pending |
| **KH-05** | Modular Studio, canonical IwaGranja links, LTEM rubric, conciliated certified hours and verifiable certificates | Editors maintain curriculum integrity and learners receive accurate, auditable credentials | D-06 reconciliation, 4-level rubric and certificate pipeline validated in staging |
| **KH-06** | Standalone event editions, personal agenda, QR check-in and shared availability with Reservas | Events and workshops can be operated without forcing a full course | Capacity, QR, agenda and integration tested in staging |
| **KH-07** | Multi-brand editorial governance, 8-criteria pedagogical gate, maturity independence and append-only audit | Changes are role-scoped, pedagogically reviewed and fully traceable | RBAC, workflow, audit log and V2 convergence validated in staging |
| **KH-08** | Personal projects, milestones, consented portfolio, peer review, xAPI telemetry and multi-app ecosystem bridges | Learners demonstrate applied work and other apps can consume contextual practice events | Projects, portfolio, QR stations and Gallinero/Espacios Plus bridges validated in staging |
| **KH-09** | Curated partner network, institutional licenses, moderated community, Open Badges 3.0, prefiltered RAG and read-only Home Assistant telemetry | Institutions, communities and AI assistants operate under strict access control | Aliados, licenses, community, badges, Qdrant and HA telemetry validated in staging |

**Section sources**
- [GATE-KH-01-EVIDENCIAS.md:11-21](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L11-L21)
- [GATE-KH-02-EVIDENCIAS.md:32-73](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md#L32-L73)
- [GATE-KH-03-EVIDENCIAS.md:48-69](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L48-L69)
- [GATE-KH-04-EVIDENCIAS.md:17-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L17-L42)
- [GATE-KH-05-EVIDENCIAS.md:21-42](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L21-L42)
- [GATE-KH-06-EVIDENCIAS.md:23-43](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L23-L43)
- [GATE-KH-07-EVIDENCIAS.md:27-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L27-L47)
- [GATE-KH-08-EVIDENCIAS.md:9-39](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L9-L39)
- [GATE-KH-09-EVIDENCIAS.md:9-38](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L9-L38)

## Data & State

### Core product data boundaries

| Area | Ownership boundary | Quality rule |
|---|---|---|
| Knowledge resources and versions | Canonical resource model with immutable snapshots | No invented metadata; `release_readiness` blocks unavailable resources |
| Commercial offers | Offer per resource and brand | `pausada` until real assets and approvals are delivered |
| Access rights | `AccessGrant` resolved by identity and scope | Refund revokes future access without deleting history, certificates or evidence |
| Student evidence | Private storage scoped by subject key and delivery ID | Only the holder, authorized reviewer or superadmin can access |
| Certificates | Conciliated digital and field minutes plus rubric level | Hours must reconcile before commercial revalidation |
| Editorial governance | Brand-scoped roles and append-only audit log | Transitions follow mandatory states; archive preserves existing grants |
| Events | Standalone edition linked to a resource | Availability, QR token and attendance are idempotent |
| Projects and portfolio | Project, milestone and consent state | Public visibility requires explicit, revocable consent |
| Partners and licenses | Curated partner profile, trust level and institutional license | Community contribution and commission fields do not alter production reservations |
| Community and AI | Subject-key identity, moderation role and AccessGrant-filtered retrieval | No PII in public projection; AI modes are non-resolutive and guarded |

### Key state transitions

```mermaid
flowchart TD
Draft["Draft"] --> TechnicalReview["Technical review"]
TechnicalReview --> EditorialReview["Editorial review"]
EditorialReview --> Published["Published"]
Published --> Updating["Updating"]
Updating --> Published
Published --> Archived["Archived"]
Archived --> Retired["Retired"]
```

**Diagram sources**
- [GATE-KH-07-EVIDENCIAS.md:34-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L47)

### Evidence gate ownership

Each gate document owns its own acceptance evidence, including runtime, test results, staging isolation, production status and residual risks. The roadmap aggregates these gates into release phases but does not replace individual gate decisions.

**Section sources**
- [GATE-KH-01-EVIDENCIAS.md:58-74](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L58-L74)
- [GATE-KH-02-EVIDENCIAS.md:57-84](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md#L57-L84)
- [GATE-KH-03-EVIDENCIAS.md:96-154](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L96-L154)
- [GATE-KH-04-EVIDENCIAS.md:108-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L108-L197)
- [GATE-KH-05-EVIDENCIAS.md:45-79](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L45-L79)
- [GATE-KH-06-EVIDENCIAS.md:47-89](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L47-L89)
- [GATE-KH-07-EVIDENCIAS.md:51-86](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L51-L86)
- [GATE-KH-08-EVIDENCIAS.md:42-63](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L42-L63)
- [GATE-KH-09-EVIDENCIAS.md:41-61](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L41-L61)

## Key Constraints & Boundaries

### Release gates and direction

The reconciled roadmap defines logical sequencing and exit gates:

| Phase | Direction | Gate condition |
|---|---|---|
| Base | KH-00, KH-00R, KH-00R.1 | Audit, reconciliation and documentation closed |
| V1 | KH-01 to KH-04 | Security, staging, catalog, library and pilot readiness validated |
| V2 | KH-05, KH-06, KH-07 | Studio, certification, events/agenda and editorial governance approved together |
| V3 | KH-08, KH-09 | Projects, portfolio, partners, licenses, community, badges and safe AI validated |

V1 infrastructure and management pass through a dedicated gate. V2 requires all three V2 increments. V3 aims at appropriation and collaborative ecosystem adoption.

**Section sources**
- [ROADMAP.md:7-34](file://docs/kh-00/ROADMAP.md#L7-L34)
- [ROADMAP.md:38-55](file://docs/kh-00/ROADMAP.md#L38-L55)

### Entry requirements

| Increment | Required entry conditions |
|---|---|
| KH-01 | Approved security, staging and ADR prerequisites |
| KH-02 | Approved KH-01 gate, consolidated domain rules and migration matrix |
| KH-03 | Validated KH-02, approved decisions, active contracts and `release_readiness` |
| KH-04 | Validated KH-03, minimum publication, two reviewed pilot assets and durable outbox |
| V2 | Approved KH-05, KH-06 and KH-07 |
| V3 | Projects, portfolio and ecosystem bridges validated before community and AI features |

**Section sources**
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)

### Non-functional constraints

- **Private materials:** student evidence and private downloads never use public URLs; access requires verified permission.
- **Certificates:** third parties can verify them independently.
- **Portfolio visibility:** learner consent governs public exposure and can be revoked.
- **Payments:** amount and currency are resolved in the backend; manipulated client values are rejected.
- **Refunds:** future downloads and updates are revoked immediately while preserving progress, certificates, evidence and commercial history.
- **Capacity:** disk usage was repeatedly monitored during staging builds; expansion or cleanup is required before heavy binary loads or production promotion.
- **Production isolation:** staging approval never authorizes production deployment.

**Section sources**
- [GATE-KH-01-EVIDENCIAS.md:68-74](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L68-L74)
- [GATE-KH-03-EVIDENCIAS.md:10-35](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L10-L35)
- [GATE-KH-04-EVIDENCIAS.md:148-162](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L148-L162)
- [GATE-KH-05-EVIDENCIAS.md:75-79](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L75-L79)
- [GATE-KH-09-EVIDENCIAS.md:56-61](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L56-L61)

### Integration boundaries

| Boundary | Rule |
|---|---|
| Reservations and payments | HMAC-SHA256 contracts, durable outbox and retry recovery; Wompi sandbox used for staging verification |
| IwaGranja and other apps | `AccessGrant` and `subject_key` authorize contextual access |
| Gallinero and Espacios Plus | Bridge endpoints persist practice events and expose related resources without exposing private paths |
| Qdrant RAG | Vector search is prefiltered by `AccessGrant`; modes are non-resolutive and include guardrails |
| Home Assistant | Read-only aggregated telemetry with silent degradation when unconfigured |
| Open Badges 3.0 | JSON-LD badge persisted on certificate and exposed publicly for verification |

**Section sources**
- [GATE-KH-03-EVIDENCIAS.md:38-69](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L38-L69)
- [GATE-KH-08-EVIDENCIAS.md:31-39](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L31-L39)
- [GATE-KH-09-EVIDENCIAS.md:21-38](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L21-L38)

### What this document does not claim

- It does not claim that staging testing equals production readiness.
- It does not claim that all 43 migrated offers were commercially activated.
- It does not claim that pilot PDFs were already delivered when they remained blocked by `release_readiness`.
- It does not treat nominal sprint numbers as binding estimates; the roadmap explicitly marks them as non-binding references.

**Section sources**
- [ROADMAP.md:40-55](file://docs/kh-00/ROADMAP.md#L40-L55)
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)
- [GATE-KH-03-EVIDENCIAS.md:40-45](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L40-L45)
- [GATE-KH-04-EVIDENCIAS.md:9-14](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L9-L14)