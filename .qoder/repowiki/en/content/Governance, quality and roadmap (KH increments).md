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

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The Iwagé Conocimiento training portal is the Hub’s public and operational learning product. It offers a public catalog of courses and missions, paid enrollment, an interactive classroom with progress and practical submissions, verifiable certificates, a curated community, institutional licenses, and partner integrations. The four main user experiences are:

- **Student:** discover resources, enroll or access them for free, complete lessons and practical submissions, receive verifiable certificates, and manage a consent-controlled portfolio.
- **Editorial and operations team:** create programs, publish editions, operate cohorts, review evidence, issue certificates, and monitor governance and audit trails.
- **Partners and institutions:** obtain curated brand presence, SSO access, shared cohort capacity, institutional licenses, and unified settlement reporting through Reservas.
- **Governance:** enforce multi-brand editorial roles, pedagogical gates, technical maturity, production readiness, and append-only auditability without exposing private data.

The KH-01 to KH-09 increments are not merely development tasks; they are product quality commitments. Each gate documents what was delivered, what was tested, what remains blocked by business decisions, and whether staging or production was affected. The roadmap defines product direction across V1, V2 and V3, while the gates record actual delivery status.

**Section sources**
- [ROADMAP.md:1-69](file://docs/kh-00/ROADMAP.md#L1-L69)

## Core Business Flows

The product is organized around a sequence of release gates rather than a flat feature list. The logical flow begins with the completed KH-00 audit and reconciliation, proceeds through security, catalog, commerce, studio, events, governance, projects and portfolio, and ends with partners, community, Open Badges and secure AI.

```mermaid
flowchart LR
KH00["KH-00 Audit and Reconciliation"] --> KH01["KH-01 Security, Staging and Private Evidence"]
KH01 --> KH02["KH-02 Knowledge Collections and Backfill"]
KH02 --> KH03["KH-03 Commerce, AccessGrant, Downloads and Minimum Publication"]
KH03 --> KH04["KH-04 Catalog, Unified Library and Expanded Pilot"]
KH04 --> KH05["KH-05 Modular Studio, Competencies and Certificates"]
KH05 --> KH06["KH-06 Standalone Events, Agenda and Check-in"]
KH06 --> KH07["KH-07 Multi-Brand Editorial Governance"]
KH07 --> KH08["KH-08 Projects, Portfolio and Ecosystem Bridges"]
KH08 --> KH09["KH-09 Partners, Community, Open Badges and Secure AI"]
```

**Diagram sources**
- [ROADMAP.md:9-34](file://docs/kh-00/ROADMAP.md#L9-L34)

### Release Gate Flow

Each increment has an entry gate and an exit gate. Entry gates protect earlier work; exit gates confirm that tests, staging validation and residual risks have been reviewed before the next increment begins.

```mermaid
flowchart TD
Start["Start Increment"] --> EntryGate["Entry Gate<br/>Approvals, contracts and prerequisites"]
EntryGate --> Build["Implementation and Additive Changes"]
Build --> UnitTests["Unit and Contract Tests"]
UnitTests --> E2EStaging["Live Staging Verification"]
E2EStaging --> ExitGate{"Exit Gate Approved?"}
ExitGate --> |No| Fix["Fix Risks and Re-test"]
Fix --> UnitTests
ExitGate --> |Yes| NextIncrement["Next Increment or Release Gate"]
```

**Diagram sources**
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)
- [GATE-KH-01-EVIDENCIAS.md:1-75](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L1-L75)
- [GATE-KH-03-EVIDENCIAS.md:1-155](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L1-L155)
- [GATE-KH-04-EVIDENCIAS.md:1-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L1-L197)

### Student Enrollment and Access Flow

A student can acquire a resource through purchase, free acquisition, subscription, scholarship, voucher or package. Access is represented by `AccessGrant`, which can be independent of legacy enrollment records. Payments go through Reservas and Wompi sandbox or production, and downloads are protected by asset keys, SHA-256 verification and session-based authorization.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Portal as "Training Portal"
participant Reservas as "Reservas System"
participant Payment as "Wompi Sandbox or Production"
participant Storage as "Private Asset Storage"
Student->>Portal : "Browse catalog and select resource"
Portal->>Reservas : "Initiate checkout or free acquisition"
Reservas->>Payment : "Process payment intent"
Payment-->>Reservas : "Approved, declined or voided"
Reservas->>Portal : "Outbox event with HMAC signature"
Portal->>Portal : "Create or update AccessGrant"
Student->>Portal : "Download asset by key"
Portal->>Storage : "Verify permission and return asset"
```

**Diagram sources**
- [GATE-KH-03-EVIDENCIAS.md:48-88](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L48-L88)
- [GATE-KH-04-EVIDENCIAS.md:31-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L31-L42)

### Event Enrollment and Check-in Flow

Events, workshops and activities can now exist directly on a knowledge resource without requiring a course. A student reserves a time window, receives a QR token, exports a personal agenda, and checks in idempotently. Capacity is enforced per edition, and availability is synchronized with Reservas.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Portal as "Training Portal"
participant Reservas as "Reservas System"
participant Operator as "Operations Team"
Student->>Portal : "Open event edition without mandatory course"
Portal->>Reservas : "Synchronize available time windows"
Reservas-->>Portal : "Return slots and quota"
Student->>Portal : "Reserve slot"
Portal->>Portal : "Issue QR token and personal agenda"
Student->>Portal : "Export .ics calendar"
Operator->>Portal : "Scan QR or enter code"
Portal->>Portal : "Confirm check-in idempotently"
```

**Diagram sources**
- [GATE-KH-06-EVIDENCIAS.md:23-44](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L23-L44)
- [GATE-KH-06-EVIDENCIAS.md:68-80](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L68-L80)

### Editorial Governance Flow

Resources move through an editorial workflow: draft, technical review, editorial review, published, updating, archived or withdrawn. Technical maturity is independent from editorial state. A pedagogical gate enforces eight criteria, including no neuromyths, cognitive load limits, accessibility, safety and minimum verification. Every transition is recorded in an append-only audit log.

```mermaid
stateDiagram-v2
[*] --> Draft
Draft --> TechnicalReview : "Submit for technical review"
TechnicalReview --> Draft : "Returned with observations"
TechnicalReview --> EditorialReview : "Passes technical gate"
EditorialReview --> Draft : "Rejected by editorial gate"
EditorialReview --> Published : "Pedagogical gate 8/8"
Published --> Updating : "Update version or offer"
Published --> Archived : "Archive without revoking existing grants"
Published --> Withdrawn : "Withdraw from catalog"
```

**Diagram sources**
- [GATE-KH-07-EVIDENCIAS.md:34-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L47)
- [GATE-KH-07-EVIDENCIAS.md:62-76](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L62-L76)

## Feature Module List

### KH-01: Security, Staging and Private Evidence

**Responsibility:** Establish an isolated staging environment, protect private assets and student evidence, close ACL bypasses, restrict administrative routes, and verify rollback integrity.

**User value:** Students and reviewers can submit and access private files only when authorized. Operators cannot reach Strapi admin endpoints through the public perimeter.

**Acceptance criteria:**
- Staging runs on Node 26 Active LTS with isolated networking and volumes.
- Private uploads and evidence storage use verified paths, MIME types and SHA-256.
- Anonymous and unauthorized requests receive `401` or `403`.
- Unit, contract and live staging tests pass.
- Production remains untouched.

**Current status:** Staging approved. Does not authorize production deployment.

**Section sources**
- [GATE-KH-01-EVIDENCIAS.md:1-75](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L1-L75)

### KH-02: Knowledge Collections and Backfill

**Responsibility:** Add six additive collections, extend eleven existing ones, sanitize editions, backfill 43 resources idempotently, and preserve backward compatibility.

**User value:** Resources carry real pedagogical metadata, versions, commercial offers and relationships without inventing missing data.

**Acceptance criteria:**
- Six new collections and required indexes exist.
- All 43 resources are traced.
- Commercial offers remain paused until validated.
- Schema, domain and migration tests pass.
- Public slug routes do not regress.

**Current status:** Staging approved. Does not authorize production deployment or enable real sales.

**Section sources**
- [GATE-KH-02-EVIDENCIAS.md:1-85](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md#L1-L85)

### KH-03: Commerce, AccessGrant, Downloads and Minimum Publication

**Responsibility:** Implement dual idempotency, immutable snapshots, AccessGrant transactions, safe downloads by asset key, `release_readiness`, outbox durability and minimum operational publication.

**User value:** Paid and free acquisitions resolve price, currency, license and version exclusively in the backend. Refunds revoke future access without deleting progress, certificates or history.

**Acceptance criteria:**
- Identity resolution rejects unsafe merges.
- Duplicate or late events are handled deterministically.
- Checkout rejects presale and unreadiness states.
- Outbox survives service restarts.
- Live staging integration passes.

**Current status:** Staging validated with real Wompi sandbox and Reservas staging. Production remains intact and unapproved.

**Section sources**
- [GATE-KH-03-EVIDENCIAS.md:1-155](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L1-L155)

### KH-04: Catalog, Unified Library and Expanded Pilot

**Responsibility:** Publish an adaptive catalog, adapt resource detail pages by presentation type, consolidate the unified library, add favorites and private collections, and integrate bidirectional library visibility into Reservas.

**User value:** Students see accurate availability, download authorized versions, save private collections, and view their learning alongside reservations.

**Acceptance criteria:**
- Catalog filters respect backend evaluation.
- Non-elegible resources show clear reasons instead of purchase buttons.
- Library consolidates multiple access origins.
- Collections are scoped by subject key.
- Playwright UI captures validate responsive behavior.

**Current status:** Implemented and validated in staging. Pilot PDFs from the Front B are still pending. Production is not authorized.

**Section sources**
- [GATE-KH-04-EVIDENCIAS.md:1-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L1-L197)

### KH-05: Modular Studio, Competencies and Certificates

**Responsibility:** Refactor the monolithic course editor into modular tabs, unify canonical IwaGranja capsules, implement the LTEM four-level rubric, reconcile certified hours and emit enriched certificates.

**User value:** Editors maintain curriculum, editions, students and relations in separate modules. Evaluators assess execution, error management and documentation. Certificates include digital and field practice breakdowns and validated competencies.

**Acceptance criteria:**
- Studio refactor reduces duplication and preserves URLs.
- DAG relations block self-reference, duplicates and cycles.
- Pedagogical gate requires minimum levels.
- Conciliation is auditable and idempotent.
- Certificate issuance and verification pass.

**Current status:** Staging approved. Gate V2 requires KH-05, KH-06 and KH-07 together.

**Section sources**
- [GATE-KH-05-EVIDENCIAS.md:1-80](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L1-L80)

### KH-06: Standalone Events, Agenda and Check-in

**Responsibility:** Enable standalone event editions, personal agendas, `.ics` export, QR check-in and shared availability with Reservas without requiring a course.

**User value:** Workshops and activities can be offered independently. Students reserve slots, export calendars and check in reliably. Operations teams manage rosters and attendance.

**Acceptance criteria:**
- Edition creation does not require a program.
- Quota and time windows are respected.
- QR check-in is idempotent.
- Personal agenda is protected by ownership.
- Availability sync degrades safely.

**Current status:** Staging approved. Gate V2 awaits KH-07.

**Section sources**
- [GATE-KH-06-EVIDENCIAS.md:1-90](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L1-L90)

### KH-07: Multi-Brand Editorial Governance

**Responsibility:** Formalize multi-brand editorial roles, the eight-criteria pedagogical gate, independence between technical maturity and editorial state, and append-only auditability.

**User value:** Brand directors, authors, technical and editorial reviewers, catalog curators, facilitators and auditors act within explicit capabilities. Archived or withdrawn resources disappear from the public catalog while preserving existing rights.

**Acceptance criteria:**
- Nine canonical roles map to granular capabilities.
- Editorial transitions follow the defined machine.
- Pedagogical gate blocks forbidden content and incomplete criteria.
- Maturity changes do not alter editorial state.
- Audit log records all relevant transitions.

**Current status:** Staging approved. Gate V2 is technically validated once KH-05, KH-06 and KH-07 converge.

**Section sources**
- [GATE-KH-07-EVIDENCIAS.md:1-87](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L1-L87)

### KH-08: Projects, Portfolio and Ecosystem Bridges

**Responsibility:** Provide personal projects with milestones, LTEM aggregation, anti-bubble recommendations, consent-controlled open portfolio, peer review, xAPI telemetry and ecosystem bridges to IwaGranja and Espacios Plus.

**User value:** Students build portfolios with explicit, revocable consent. Other apps receive practice events securely. Mobile stations link learners to contextual guides.

**Acceptance criteria:**
- Project presets and recommendation rules are deterministic.
- Portfolio visibility respects consent.
- Peer review and xAPI capture avoid PII.
- Ecosystem bridges authenticate via HMAC.
- Cross-app builds and unit tests pass.

**Current status:** Validated in staging with Gallinero and Espacios Plus. No production deployment.

**Section sources**
- [GATE-KH-08-EVIDENCIAS.md:1-64](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L1-L64)

### KH-09: Partners, Community, Open Badges and Secure AI

**Responsibility:** Deliver curated partner network, SSO, institutional licenses, unified settlements, curated community, Open Badges 3.0 JSON-LD, Qdrant RAG prefiltered by AccessGrant and read-only Home Assistant telemetry.

**User value:** Partners gain progressive trust, direct publication under pedagogical rules and transparent settlement. Learners earn verifiable badges and receive context-aware assistance without leaking private data.

**Acceptance criteria:**
- Partner transitions require appropriate approvals.
- Institutional licenses share maximum capacity.
- Community contributions prevent self-recognition and PII leakage.
- Open Badges eligibility enforces LTEM thresholds.
- RAG queries are filtered by AccessGrant.
- Home Assistant calls are read-only and degrade silently.

**Current status:** Staging approved. Gate V3 is technically completed in staging. Production promotion requires an explicit plan and authorization.

**Section sources**
- [GATE-KH-09-EVIDENCIAS.md:1-62](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L1-L62)

## Data & State

### Increment-to-State Summary

| Increment | Primary product commitment | Key state or boundary | Current gate status |
|---|---|---|---|
| KH-01 | Isolated staging, private storage, evidence ACL, hardened perimeter | Staging approved; production untouched | Passed in staging |
| KH-02 | Additive schema, backfill, pedadogical metadata, zero invented values | 43 resources traced; offers paused | Passed in staging |
| KH-03 | Commerce, AccessGrant, durable outbox, safe downloads | Dual idempotency and refund guardrails verified | Passed in staging with real sandbox |
| KH-04 | Adaptive catalog, unified library, collections, pilot UX | Pilot PDFs pending from Front B | Passed in staging |
| KH-05 | Modular studio, LTEM rubric, conciliated hours, certificates | Idempotent reconciliation and issuance verified | Passed in staging |
| KH-06 | Standalone events, agenda, QR check-in, shared availability | Quota, identity and idempotency verified | Passed in staging |
| KH-07 | Multi-brand governance, pedagogical gate, audit trail | Transitions and roles verified | Passed in staging |
| KH-08 | Projects, portfolio, xAPI, ecosystem bridges | Cross-app builds and E2E verified | Passed in staging |
| KH-09 | Partners, community, Open Badges, RAG, Home Assistant | Qdrant, badges and read-only telemetry verified | Passed in staging |

**Section sources**
- [ROADMAP.md:40-54](file://docs/kh-00/ROADMAP.md#L40-L54)
- [GATE-KH-01-EVIDENCIAS.md:1-75](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L1-L75)
- [GATE-KH-02-EVIDENCIAS.md:1-85](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md#L1-L85)
- [GATE-KH-03-EVIDENCIAS.md:1-155](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L1-L155)
- [GATE-KH-04-EVIDENCIAS.md:1-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L1-L197)
- [GATE-KH-05-EVIDENCIAS.md:1-80](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L1-L80)
- [GATE-KH-06-EVIDENCIAS.md:1-90](file://docs/kh-00/GATE-KH-06-EVIDENCIAS.md#L1-L90)
- [GATE-KH-07-EVIDENCIAS.md:1-87](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L1-L87)
- [GATE-KH-08-EVIDENCIAS.md:1-64](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L1-L64)
- [GATE-KH-09-EVIDENCIAS.md:1-62](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L1-L62)

### Ownership Boundaries

- **Students own their portfolio visibility.** Consent controls public exposure and can be revoked.
- **AccessGrant owns current access.** It can coexist with legacy enrollment records and survive refunds or expirations where other rights remain valid.
- **Editors own resource metadata and editorial state.** Technical maturity and editorial state are independent.
- **Governance owns role boundaries and auditability.** Append-only logs record transitions without allowing silent overwrites.
- **Reservas owns payments, orders and settlement.** Formation owns AccessGrant, library, events and learning artifacts.
- **Qdrant stores vectorized knowledge fragments.** Retrieval is filtered by AccessGrant before any response reaches the learner.

**Section sources**
- [GATE-KH-03-EVIDENCIAS.md:51-64](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L51-L64)
- [GATE-KH-04-EVIDENCIAS.md:31-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L31-L42)
- [GATE-KH-07-EVIDENCIAS.md:34-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L47)
- [GATE-KH-08-EVIDENCIAS.md:27-35](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L27-L35)
- [GATE-KH-09-EVIDENCIAS.md:21-38](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L21-L38)

## Key Constraints & Boundaries

### Release Gates Are Product Commitments

- **Entry gates protect earlier work.** They require approvals, contracts, staging isolation, Node runtime alignment and documented prerequisites.
- **Exit gates confirm delivery quality.** They require unit, contract, integration and live staging tests, plus residual risk review.
- **Staging approval is not production approval.** Production requires its own change report, test evidence, rollback plan and explicit authorization.
- **Roadmap direction is separate from implementation status.** The roadmap names epics and release gates; the gate reports record what was actually built and verified.

**Section sources**
- [ROADMAP.md:58-69](file://docs/kh-00/ROADMAP.md#L58-L69)
- [GATE-KH-01-EVIDENCIAS.md:1-75](file://docs/kh-00/GATE-KH-01-EVIDENCIAS.md#L1-L75)
- [GATE-KH-03-EVIDENCIAS.md:1-155](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L1-L155)
- [GATE-KH-04-EVIDENCIAS.md:9-14](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L9-L14)

### Commercial and Operational Boundaries

- **All migrated commercial offers remain paused** until real assets and validations are received.
- **Sales are disabled in production** because Wompi keys are in sandbox mode and offers are paused.
- **Release readiness blocks purchases** for resources without real binaries or editorial approval.
- **Refunds revoke future downloads** but preserve progress, certificates, evidence and commercial history.
- **Disk capacity is a recurring operational constraint.** Multiple gates document low free space and recommend expansion before storing binary assets or rebuilding services.

**Section sources**
- [GATE-KH-02-EVIDENCIAS.md:57-85](file://docs/kh-00/GATE-KH-02-EVIDENCIAS.md#L57-L85)
- [GATE-KH-03-EVIDENCIAS.md:10-35](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L10-L35)
- [GATE-KH-04-EVIDENCIAS.md:108-163](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L108-L163)
- [GATE-KH-05-EVIDENCIAS.md:75-80](file://docs/kh-00/GATE-KH-05-EVIDENCIAS.md#L75-L80)
- [GATE-KH-09-EVIDENCIAS.md:56-62](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L56-L62)

### Roadmap Direction

The roadmap defines three product directions:

- **V1:** Security, collections, commerce, catalog, unified library and minimum publication.
- **V2:** Modular studio, certification reconciliation, standalone events, agenda and multi-brand editorial governance.
- **V3:** Personal projects, portfolio, ecosystem bridges, curated partners, community, Open Badges and secure AI.

The gates confirm that KH-01 through KH-09 are implemented and their staging gates passed. The remaining blockers are business and operational: real pilot assets, certification reconciliation, explicit production authorization, disk expansion and controlled promotion plans.

**Section sources**
- [ROADMAP.md:38-54](file://docs/kh-00/ROADMAP.md#L38-L54)
- [GATE-KH-04-EVIDENCIAS.md:119-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L119-L197)
- [GATE-KH-07-EVIDENCIAS.md:80-87](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L80-L87)
- [GATE-KH-09-EVIDENCIAS.md:56-62](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L56-L62)