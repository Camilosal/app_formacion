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
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md)
- [14-aprobacion-dp006-dp011-20261206.md](file://docs/kh-11/14-aprobacion-dp006-dp011-20261206.md)
- [15-ensayo-backup-migracion-real-20261206.md](file://docs/kh-11/15-ensayo-backup-migracion-real-20261206.md)
- [16-acta-e2e-wompi-sandbox-20261206.md](file://docs/kh-11/16-acta-e2e-wompi-sandbox-20261206.md)
- [17-acta-despliegue-produccion-kh11-20261206.md](file://docs/kh-11/17-acta-despliegue-produccion-kh11-20261206.md)
- [kh11-booking-saga.mjs](file://src/lib/kh11-booking-saga.mjs)
- [kh11-commerce-core.mjs](file://src/lib/kh11-commerce-core.mjs)
- [kh11-expediente-core.mjs](file://src/lib/kh11-expediente-core.mjs)
- [kh11-specialists-core.mjs](file://src/lib/kh11-specialists-core.mjs)
- [kh11-entitlements-core.mjs](file://src/lib/kh11-entitlements-core.mjs)
- [kh11-extensibility-contract.mjs](file://src/lib/kh11-extensibility-contract.mjs)
- [kh11-mi-acompanamiento-core.mjs](file://src/lib/kh11-mi-acompanamiento-core.mjs)
- [kh11-r1-adenda-events-availability.test.mjs](file://tests/kh11-r1-adenda-events-availability.test.mjs)
- [kh11-r1-adenda-playwright.test.mjs](file://tests/kh11-r1-adenda-playwright.test.mjs)
</cite>

## Update Summary
**Changes Made**
- Added comprehensive R1 integration test coverage for availability validation, specialist eligibility, blocked slots, entitlement expiration, booking event idempotency, ledger reconciliation, and recovery after application restart.
- Added Playwright-based browser automation tests covering Ana as beneficiary, Camila as specialist, Beto as an isolated third-party user, session persistence across reloads and re-login, confidential expediente fields, Jitsi link rotation on rescheduling, and degraded Reservas service alerts.
- Updated KH-11 acceptance criteria to reference the new R1 adenda test suites and their coverage of multi-user isolation, durable events, and recoverable failures.
- Expanded data ownership and key constraints sections with explicit references to correlation validation, correlation-aware commit/release operations, and R1 hardening evidence.

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The Iwagé Conocimiento training portal is the Hub's public and operational learning product. It offers a public catalog of courses and missions, paid enrollment, an interactive classroom with progress and practical submissions, verifiable certificates, a curated community, institutional licenses, partner integrations, and specialized accompaniment services. The four main user experiences are:

- **Student:** discover resources, enroll or access them for free, complete lessons and practical submissions, receive verifiable certificates, manage a consent-controlled portfolio, and acquire specialized accompaniment sessions.
- **Editorial and operations team:** create programs, publish editions, operate cohorts, review evidence, issue certificates, monitor governance and audit trails, and manage specialist enablement.
- **Partners and institutions:** obtain curated brand presence, SSO access, shared cohort capacity, institutional licenses, unified settlement reporting through Reservas, and specialized accompaniment attribution.
- **Governance:** enforce multi-brand editorial roles, pedagogical gates, technical maturity, production readiness, append-only auditability, and specialized accompaniment policies without exposing private data.

The KH-01 to KH-11 increments are not merely development tasks; they are product quality commitments. Each gate documents what was delivered, what was tested, what remains blocked by business decisions, and whether staging or production was affected. The roadmap defines product direction across V1, V2 and V3, while the gates record actual delivery status.

KH-11 introduces specialized accompaniment capabilities including transactional ledgers, Saga orchestration, signed snapshots, specialist enablement, Jitsi integration, and extensibility contracts for future knowledge routes. The R1 hardening phase adds correlation validation for entitlement transitions, enhanced booking saga resilience with try-catch blocks for commit/release operations, improved specialist eligibility checking, multi-unit requirements support in extensibility contracts, and comprehensive test coverage for booking lifecycle and error recovery scenarios.

R1 adenda testing now includes 674 lines of integration tests validating availability rules, blocked slots, entitlement expiration, booking event idempotency, ledger outcomes, and recovery after restarting the Astro process over persistent Redis, Strapi, and Reservas state. A second suite adds 548 lines of Playwright browser automation tests that exercise Ana as beneficiary, Camila as specialist, Beto as an isolated third party, confidential expediente notes, Jitsi meeting link rotation, and visible degraded-service alerts when Reservas returns temporary failures.

**Section sources**
- [ROADMAP.md:1-69](file://docs/kh-00/ROADMAP.md#L1-L69)
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md:19-29](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md#L19-L29)
- [kh11-r1-adenda-events-availability.test.mjs:115-118](file://tests/kh11-r1-adenda-events-availability.test.mjs#L115-L118)
- [kh11-r1-adenda-playwright.test.mjs:121-124](file://tests/kh11-r1-adenda-playwright.test.mjs#L121-L124)

## Core Business Flows

The product is organized around a sequence of release gates rather than a flat feature list. The logical flow begins with the completed KH-00 audit and reconciliation, proceeds through security, catalog, commerce, studio, events, governance, projects and portfolio, partners, community, Open Badges and secure AI, and culminates with specialized accompaniment capabilities.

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
KH09 --> KH10["KH-10 Actors, Anchors and Site Roles"]
KH10 --> KH11["KH-11 Specialized Accompaniment and Applied Knowledge Transfer"]
```

**Diagram sources**
- [ROADMAP.md:9-34](file://docs/kh-00/ROADMAP.md#L9-L34)
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md:110-131](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md#L110-L131)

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

### Specialized Accompaniment Booking Flow

KH-11 introduces a sophisticated booking system with transactional ledgers, Saga orchestration, and signed commercial snapshots. Students can acquire accompaniment services independently or included with other resources, with prepayment holds, conflict-free scheduling, and Jitsi meeting integration. The R1 hardening phase adds correlation validation for entitlement transitions and enhanced resilience for commit/release operations.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Portal as "Training Portal"
participant Reservas as "Reservas System"
participant Ledger as "Entitlement Ledger"
participant Saga as "Booking Saga"
participant Jitsi as "Jitsi Meet"
Student->>Portal : "Acquire accompaniment service"
Portal->>Portal : "Build signed snapshot v1"
Portal->>Reservas : "Create order with authenticated snapshot"
Reservas->>Reservas : "Process payment via Wompi"
Reservas->>Portal : "Webhook with outbox event"
Portal->>Ledger : "Activate entitlement with policy"
Student->>Portal : "Request booking"
Portal->>Saga : "Execute prepaid booking saga"
Saga->>Ledger : "Hold unit locally"
Saga->>Reservas : "Create reservation with correlation"
Reservas-->>Saga : "Confirmed or rejected"
alt Confirmed
try
Saga->>Ledger : "Commit unit with correlation validation"
catch(commitException)
Saga->>Ledger : "Mark as pending_reconciliation"
end
Saga->>Jitsi : "Generate opaque meeting URL"
else Rejected
try
Saga->>Ledger : "Release held unit with correlation validation"
catch(releaseException)
Saga->>Ledger : "Mark as pending_reconciliation"
end
end
```

**Diagram sources**
- [kh11-booking-saga.mjs:46-107](file://src/lib/kh11-booking-saga.mjs#L46-L107)
- [kh11-booking-saga.mjs:142-173](file://src/lib/kh11-booking-saga.mjs#L142-L173)
- [kh11-entitlements-core.mjs:101-273](file://src/lib/kh11-entitlements-core.mjs#L101-L273)
- [kh11-commerce-core.mjs:224-326](file://src/lib/kh11-commerce-core.mjs#L224-326)
- [kh11-mi-acompanamiento-core.mjs:406-438](file://src/lib/kh11-mi-acompanamiento-core.mjs#L406-L438)

### Availability Validation and Booking Event Idempotency

R1 adenda integration tests validate that booking requests reject ineligible specialists, wrong durations, outside specialist availability, blocked slots, date exceptions, and expired entitlements. They also verify that `reserva.cancelada_especialista` restores one unit, `reserva.prestada` consumes one unit, updates the expediente without emitting a competency, rejects duplicate events, and survives a full Astro restart over persistent Redis, Strapi, and Reservas state.

```mermaid
sequenceDiagram
participant Beneficiary as "Ana"
participant Portal as "Training Portal"
participant Specialist as "Camila"
participant Reservas as "Reservas System"
participant Ledger as "Entitlement Ledger"
Beneficiary->>Portal : "Submit booking request"
Portal->>Portal : "Validate specialist, duration, timezone, blocks and exceptions"
alt Eligible
Portal->>Reservas : "Create reservation"
Reservas-->>Portal : "Confirmed reservation"
Portal->>Ledger : "Hold or consume unit"
Portal-->>Beneficiary : "Show Jitsi link inside active window"
else Ineligible
Portal-->>Beneficiary : "Reject with specialist_not_eligible, invalid_booking_duration, outside_specialist_availability, specialist_blocked_slot or entitlement_expired"
end
Specialist->>Portal : "Send reserva.cancelada_especialista or reserva.prestada event"
Portal->>Ledger : "Restitute or consume unit idempotently"
Portal->>Portal : "Update expediente without leaking restricted notes"
Portal-->>Portal : "Survive restart and replay duplicate events safely"
```

**Diagram sources**
- [kh11-r1-adenda-events-availability.test.mjs:487-557](file://tests/kh11-r1-adenda-events-availability.test.mjs#L487-L557)
- [kh11-r1-adenda-events-availability.test.mjs:559-672](file://tests/kh11-r1-adenda-events-availability.test.mjs#L559-L672)

### Browser Automation Coverage for Multi-User Scenarios

Playwright tests launch Chromium against a compiled Astro server, inject session cookies for Ana, Camila and Beto, simulate Ana's booking, reload and re-login flows, let Camila prepare an expediente without prior records, verify confidential restricted notes remain hidden from Ana, rotate Jitsi links on rescheduling, assert Beto sees no foreign sessions, and confirm visible degraded-sync alerts when Reservas temporarily returns maintenance errors.

```mermaid
flowchart LR
Browser["Playwright Chromium"] --> Ana["Ana beneficiary context"]
Browser --> Camila["Camila specialist context"]
Browser --> Beto["Beto isolated third-party context"]
Ana --> Booking["Book open time window"]
Booking --> Persistence["Persist session after reload and re-login"]
Camila --> Expediente["Prepare expediente and shared agreement"]
Expediente --> Confidentiality["Hide restricted notes from beneficiary"]
Ana --> Reschedule["Reschedule and rotate Jitsi link"]
Beto --> Isolation["See no foreign sessions"]
ReservasDegraded["Simulated Reservas 503"] --> Alerts["Visible sync-degraded alerts"]
```

**Diagram sources**
- [kh11-r1-adenda-playwright.test.mjs:443-546](file://tests/kh11-r1-adenda-playwright.test.mjs#L443-L546)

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

### KH-10: Actors, Anchors and Site Roles

**Responsibility:** Close final review items, establish actor-anchor-site role mappings, refine reflective roles, and ensure normative vocabulary consistency across the platform.

**User value:** Clear role definitions enable precise access control and operational clarity for site anchors and multi-brand actors.

**Acceptance criteria:**
- Actor-anchor-site relationships are properly mapped.
- Reflective roles support complex organizational structures.
- Normative vocabulary is consistent across interfaces.
- Final review items are resolved.
- Post-fix validation passes.

**Current status:** Closed with final review and post-fix items completed.

**Section sources**
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md:139-157](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md#L139-L157)

### KH-11: Specialized Accompaniment and Applied Knowledge Transfer

**Responsibility:** Enable transversal capabilities to acquire, schedule, provide and evaluate specialized accompaniments, both autonomous and included in other resources or acquired later. Implement taxonomy, governance, signed snapshots, specialist enablement, transactional ledger, Saga orchestration, catalog/ficha wiring, Jitsi rooms, expediente channels, security/acceptance suite, staging verifier, Gate G4 acta, and extensibility contract.

R1 hardening enhances correlation validation for entitlement transitions, improves booking saga resilience with try-catch blocks for commit/release operations, strengthens specialist eligibility checking, adds multi-unit requirements support in extensibility contracts, and provides comprehensive test coverage for booking lifecycle and error recovery scenarios.

R1 adenda testing now explicitly covers:

- Specialist eligibility limited to enabled resources, correct duration, timezone blocks, explicit exclusions and entitlement validity.
- Durable booking events that restore or consume units without double consumption.
- Duplicate event rejection after application restart.
- Session persistence across page reloads and re-login.
- Specialist preparation of expedientes without prior records.
- Confidential restricted notes visible only to the specialist.
- Jitsi meeting link rotation after rescheduling.
- Third-party isolation preventing cross-user session visibility.
- Visible degraded-sync alerts when Reservas returns temporary maintenance errors.

**User value:** Students acquire specialized accompaniment services with independent rights, scheduled meetings, documented agreements, and transferable knowledge application. Specialists provide services within competencies and assignments. Partners receive economic attribution and settlement reporting.

**Acceptance criteria:**
- Taxonomy extends resource types with accompanimiento subtypes and methodology.
- Commercial identity uses immutable SKU mapping with collision detection.
- Signed snapshots authenticate commercial terms before payment.
- Transactional ledger maintains non-negative balances with idempotent operations.
- Saga orchestrates hold-reserve-commit/release with reconciliation for uncertain states.
- Correlation validation ensures commit/release operations affect specific holds or commitments.
- Specialist enablement validates credentials, modalities and temporal validity with enhanced eligibility checks.
- Entitlements support individual sessions, packages, revisions and milestones with strict commitment enforcement.
- My Accompaniment groups rights by acquisition with balance reconciliation and concession state normalization.
- Studio provides expediente management with confidential channels and recording consent verification.
- Extensibility contract enables Phase 2 route composition with multi-unit requirements without cloning.
- Jitsi integration generates opaque meeting URLs without PII.
- Governance approvals DP-006 to DP-011 frozen with pilot distribution rules.
- Real backup/migration evidence validated on isolated PostgreSQL.
- E2E validation completed with Wompi Sandbox including full checkout flow.
- Error recovery scenarios covered for booking lifecycle and reconciliation processes.
- R1 adenda integration tests validate availability validation, blocked slots, entitlement expiration, booking event idempotency, ledger reconciliation and restart recovery.
- R1 adenda Playwright tests validate multi-user isolation, session persistence, confidential expediente fields, Jitsi link rotation and degraded Reservas alerts.

**Current status:** Implemented and deployed in controlled pilot with Wompi Sandbox. Governance approvals frozen. Production deployment authorized for pilot scope only.

**Section sources**
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md:158-371](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md#L158-L371)
- [14-aprobacion-dp006-dp011-20261206.md:1-28](file://docs/kh-11/14-aprobacion-dp006-dp011-20261206.md#L1-L28)
- [15-ensayo-backup-migracion-real-20261206.md:1-99](file://docs/kh-11/15-ensayo-backup-migracion-real-20261206.md#L1-L99)
- [16-acta-e2e-wompi-sandbox-20261206.md:1-65](file://docs/kh-11/16-acta-e2e-wompi-sandbox-20261206.md#L1-L65)
- [17-acta-despliegue-produccion-kh11-20261206.md:1-54](file://docs/kh-11/17-acta-despliegue-produccion-kh11-20261206.md#L1-L54)
- [kh11-booking-saga.mjs:46-107](file://src/lib/kh11-booking-saga.mjs#L46-L107)
- [kh11-entitlements-core.mjs:101-273](file://src/lib/kh11-entitlements-core.mjs#L101-L273)
- [kh11-extensibility-contract.mjs:121-139](file://src/lib/kh11-extensibility-contract.mjs#L121-L139)
- [kh11-mi-acompanamiento-core.mjs:119-139](file://src/lib/kh11-mi-acompanamiento-core.mjs#L119-L139)
- [kh11-r1-adenda-events-availability.test.mjs:487-672](file://tests/kh11-r1-adenda-events-availability.test.mjs#L487-L672)
- [kh11-r1-adenda-playwright.test.mjs:443-546](file://tests/kh11-r1-adenda-playwright.test.mjs#L443-L546)

## Data & State

### Increment-to-State Summary

| Increment | Primary product commitment | Key state or boundary | Current gate status |
|---|---|---|---|
| KH-01 | Isolated staging, private storage, evidence ACL, hardened perimeter | Staging approved; production untouched | Passed in staging |
| KH-02 | Additive schema, backfill, pedagogical metadata, zero invented values | 43 resources traced; offers paused | Passed in staging |
| KH-03 | Commerce, AccessGrant, durable outbox, safe downloads | Dual idempotency and refund guardrails verified | Passed in staging with real sandbox |
| KH-04 | Adaptive catalog, unified library, collections, pilot UX | Pilot PDFs pending from Front B | Passed in staging |
| KH-05 | Modular studio, LTEM rubric, conciliated hours, certificates | Idempotent reconciliation and issuance verified | Passed in staging |
| KH-06 | Standalone events, agenda, QR check-in, shared availability | Quota, identity and idempotency verified | Passed in staging |
| KH-07 | Multi-brand governance, pedagogical gate, audit trail | Transitions and roles verified | Passed in staging |
| KH-08 | Projects, portfolio, xAPI, ecosystem bridges | Cross-app builds and E2E verified | Passed in staging |
| KH-09 | Partners, community, Open Badges, RAG, Home Assistant | Qdrant, badges and read-only telemetry verified | Passed in staging |
| KH-10 | Actor-anchor-site roles, reflective roles, normative vocabulary | Final review closed; post-fix items resolved | Closed |
| KH-11 | Specialized accompaniment, transactional ledger, Saga, extensibility | Policy frozen, pilot deployed with Wompi Sandbox, R1 hardening applied | Deployed in controlled pilot |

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
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md:536-544](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md#L536-L544)

### Ownership Boundaries

- **Students own their portfolio visibility.** Consent controls public exposure and can be revoked.
- **AccessGrant owns current access.** It can coexist with legacy enrollment records and survive refunds or expirations where other rights remain valid.
- **Entitlements own consumable units.** They maintain transactional balance with hold/commit/release semantics independent of content access. R1 hardening adds correlation validation ensuring operations affect specific holds or commitments rather than aggregate balances.
- **Editors own resource metadata and editorial state.** Technical maturity and editorial state are independent.
- **Specialists own provisioned services.** Their enablement validates competencies, modalities and temporal validity with enhanced eligibility checking.
- **Governance owns role boundaries and auditability.** Append-only logs record transitions without allowing silent overwrites.
- **Reservas owns payments, orders and settlement.** Formation owns AccessGrant, library, events, learning artifacts and entitlements.
- **Qdrant stores vectorized knowledge fragments.** Retrieval is filtered by AccessGrant before any response reaches the learner.
- **Policy owns accompaniment rules.** Frozen policy `kh11-dp006-dp011-20261206` governs cancellation, no-show, retention and economic splits.
- **Expedientes own confidential channels.** Recording requires explicit beneficiary consent with verification, disabled by default during pilot unless explicitly enabled.
- **R1 adenda tests own reproducible integration evidence.** They spin up memory-backed Redis, Strapi and Reservas mocks, launch the compiled Astro server, and assert availability validation, idempotent booking events, ledger outcomes, session persistence, confidential field isolation, Jitsi link rotation and degraded-service alert visibility.

**Section sources**
- [GATE-KH-03-EVIDENCIAS.md:51-64](file://docs/kh-00/GATE-KH-03-EVIDENCIAS.md#L51-L64)
- [GATE-KH-04-EVIDENCIAS.md:31-42](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L31-L42)
- [GATE-KH-07-EVIDENCIAS.md:34-47](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L34-L47)
- [GATE-KH-08-EVIDENCIAS.md:27-35](file://docs/kh-00/GATE-KH-08-EVIDENCIAS.md#L27-L35)
- [GATE-KH-09-EVIDENCIAS.md:21-38](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L21-L38)
- [kh11-entitlements-core.mjs:101-273](file://src/lib/kh11-entitlements-core.mjs#L101-L273)
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)
- [kh11-expediente-core.mjs:32-143](file://src/lib/kh11-expediente-core.mjs#L32-L143)
- [kh11-r1-adenda-events-availability.test.mjs:115-118](file://tests/kh11-r1-adenda-events-availability.test.mjs#L115-L118)
- [kh11-r1-adenda-playwright.test.mjs:121-124](file://tests/kh11-r1-adenda-playwright.test.mjs#L121-L124)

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

### KH-11 Specific Boundaries

- **Commercial policy is frozen** under `kh11-dp006-dp011-20261206` with 24-hour notice, 90-day validity, no automatic liquidation for late cancellations or no-shows.
- **Partial refunds require manual procedures** (`transferencia_bancaria_conciliada` or `nota_credito_aprobada`); simulated partial voids are blocked.
- **Economic attribution follows fixed splits**: 15% platform, 15% author, 20% ally, 50% provider (summing exactly 10000 bps).
- **Meeting URLs are opaque and PII-free** using Jitsi with cryptographic room tokens and disabled recording/streaming by default.
- **Expedientes cannot be indexed in RAG** and require explicit consent for recording with 365-day retention policy.
- **Specialist enablement requires active status** with technical and editorial review before offering services.
- **Wompi Sandbox keys must never be used in production** for public checkout activation.
- **Phase 2 extensibility is contract-only**; no orchestrator implementation occurs in KH-11.
- **R1 hardening adds correlation validation** ensuring commit/release operations affect specific holds or commitments rather than aggregate balances.
- **Booking saga resilience** includes try-catch blocks for commit/release operations with pending reconciliation states for uncertain outcomes.
- **Multi-unit requirements** in extensibility contracts support fractional allocation across multiple rights with proper tracking.
- **Recording consent verification** requires beneficiary confirmation with optional verified ID, disabled by default during pilot unless explicitly enabled.
- **Administrative overrides** allow bypass of strict commitment enforcement for correction scenarios with proper audit trail.
- **Availability validation rejects ineligible specialists, wrong durations, outside-timezone slots, explicit blocks, date exceptions and expired entitlements.**
- **Booking events are durable and idempotent**, restoring or consuming units without double effects even after application restart.
- **Session persistence survives reload and re-login**, while third-party users cannot observe another user's sessions.
- **Confidential expediente notes are restricted to the specialist**, while shared agreements remain visible to the beneficiary.
- **Degraded Reservas responses produce visible sync alerts** rather than failing silently.

**Section sources**
- [14-aprobacion-dp006-dp011-20261206.md:10-20](file://docs/kh-11/14-aprobacion-dp006-dp011-20261206.md#L10-L20)
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)
- [kh11-expediente-core.mjs:76-81](file://src/lib/kh11-expediente-core.mjs#L76-L81)
- [kh11-specialists-core.mjs:302-348](file://src/lib/kh11-specialists-core.mjs#L302-L348)
- [kh11-mi-acompanamiento-core.mjs:406-438](file://src/lib/kh11-mi-acompanamiento-core.mjs#L406-L438)
- [kh11-extensibility-contract.mjs:5-22](file://src/lib/kh11-extensibility-contract.mjs#L5-L22)
- [kh11-booking-saga.mjs:46-107](file://src/lib/kh11-booking-saga.mjs#L46-L107)
- [kh11-entitlements-core.mjs:101-273](file://src/lib/kh11-entitlements-core.mjs#L101-L273)
- [kh11-extensibility-contract.mjs:121-139](file://src/lib/kh11-extensibility-contract.mjs#L121-L139)
- [kh11-r1-adenda-events-availability.test.mjs:487-672](file://tests/kh11-r1-adenda-events-availability.test.mjs#L487-L672)
- [kh11-r1-adenda-playwright.test.mjs:443-546](file://tests/kh11-r1-adenda-playwright.test.mjs#L443-L546)

### Roadmap Direction

The roadmap defines three product directions:

- **V1:** Security, collections, commerce, catalog, unified library and minimum publication.
- **V2:** Modular studio, certification reconciliation, standalone events, agenda and multi-brand editorial governance.
- **V3:** Personal projects, portfolio, ecosystem bridges, curated partners, community, Open Badges and secure AI.
- **KH-11 Extension:** Specialized accompaniment, transactional ledgers, Saga orchestration, extensibility contracts and applied knowledge transfer.

The gates confirm that KH-01 through KH-11 are implemented and their staging gates passed. The remaining blockers are business and operational: real pilot assets, certification reconciliation, explicit production authorization, disk expansion and controlled promotion plans. R1 hardening enhances reliability through correlation validation, error recovery mechanisms, and comprehensive test coverage for critical booking and entitlement scenarios.

R1 adenda testing adds concrete evidence that availability validation, booking event idempotency, session persistence, confidential expediente handling, Jitsi link rotation and degraded-service alerts behave correctly under realistic multi-user conditions.

**Section sources**
- [ROADMAP.md:38-54](file://docs/kh-00/ROADMAP.md#L38-L54)
- [GATE-KH-04-EVIDENCIAS.md:119-197](file://docs/kh-00/GATE-KH-04-EVIDENCIAS.md#L119-L197)
- [GATE-KH-07-EVIDENCIAS.md:80-87](file://docs/kh-00/GATE-KH-07-EVIDENCIAS.md#L80-L87)
- [GATE-KH-09-EVIDENCIAS.md:56-62](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L56-L62)
- [KH-11-Plan-maestro-y-backlog-v0.2.0.md:589-591](file://docs/kh-11/KH-11-Plan-maestro-y-backlog-v0.2.0.md#L589-L591)
- [kh11-r1-adenda-events-availability.test.mjs:115-118](file://tests/kh11-r1-adenda-events-availability.test.mjs#L115-L118)
- [kh11-r1-adenda-playwright.test.mjs:121-124](file://tests/kh11-r1-adenda-playwright.test.mjs#L121-L124)