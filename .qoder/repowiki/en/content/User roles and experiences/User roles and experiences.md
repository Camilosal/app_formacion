# User roles and experiences

<cite>
**Referenced Files in This Document**
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [src/lib/kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/components/PortalLayout.astro](file://src/components/PortalLayout.astro)
- [src/components/OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [src/pages/explorar.astro](file://src/pages/explorar.astro)
- [src/pages/mi-aprendizaje/index.astro](file://src/pages/mi-aprendizaje/index.astro)
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
- [src/pages/operacion/gobernanza.astro](file://src/pages/operacion/gobernanza.astro)
- [src/pages/api/operacion/recursos/gobernanza.ts](file://src/pages/api/operacion/recursos/gobernanza.ts)
</cite>

## Product Overview

The Iwagé Hub training portal is the central learning, certification, and institutional licensing experience for learners, editorial and operations teams, partner institutions, and governance actors. It exposes a public catalog of courses, missions, guides, and workshops; a protected classroom with progress, practical submissions, peer review, and verifiable certificates; and an operational studio where content is created, reviewed, published, and audited.

Four differentiated user experiences are supported:

| Experience | Primary goal | Typical entry point | Main value |
|---|---|---|---|
| Student | Discover, enroll, learn, submit evidence, and obtain verifiable credentials | Public catalog or direct lesson URL | A single library showing active access, history, agenda, projects, licenses, and downloadable authorized assets |
| Editorial and operations team | Create programs, edit pedagogical content, run cohorts, track attendance, review submissions, and publish resources | `/operacion` after operator login | A stage-based workflow from curriculum design through publication, cohort management, and certification |
| Partners and institutions | Manage branded cohorts, institutional licenses, SSO-linked students, and their own brand scope | Reservas SSO, magic link, or partner SSO | Access to enrolled students, program data, and (when configured) limited editorial control over their brand |
| Governance | Enforce editorial transitions, pedagogical gates, technical maturity, auditability, and brand-scoped permissions | `/operacion/gobernanza` with an operator session | A canonical matrix of nine editorial roles, allowed transitions, and an immutable audit trail |

The product does not treat “role” as only a username and password. A student identity can carry multiple entitlements from different sources, while an operator identity carries a base role, normalized editorial roles, brand or program scope, and optional permission to review practical evidence.

**Section sources**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/portal-auth.ts:15-25](file://src/lib/portal-auth.ts#L15-L25)
- [src/lib/kh-governance-core.mjs:17-41](file://src/lib/kh-governance-core.mjs#L17-L41)
- [src/pages/operacion/index.astro:41-94](file://src/pages/operacion/index.astro#L41-L94)

## Core Business Flows

### Student discovery and enrollment flow

A visitor sees the public catalog, filters by brand, type, modality, access condition, availability, context, and objective, and opens resource detail pages. When access requires enrollment, checkout integrates with the Hub’s reservations system. After payment, free acquisition, institutional license, or SSO activation, the student receives one or more entitlements that appear in their personal library.

```mermaid
flowchart TD
Visitor["Visitor"] --> Catalog["Public catalog"]
Catalog --> Detail["Resource detail"]
Detail --> Enrollment{"Access required?"}
Enrollment --> |No| Classroom["Classroom and progress"]
Enrollment --> |Yes| Checkout["Checkout or free acquisition"]
Checkout --> Entitlement["Entitlement recorded"]
Entitlement --> Library["Personal library"]
Library --> Classroom
Classroom --> Submission["Practical submission"]
Submission --> Evidence["Protected evidence"]
Evidence --> Certificate["Verifiable certificate"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Operator creation and publication flow

An operator logs into the operation panel, selects a curriculum stage, and works through the left sidebar. Content moves through draft, technical review, editorial review, and published states. Publication can be autonomous for verified allied brands when the pedagogical gate passes, otherwise it follows the controlled transition path. Every meaningful change is auditable.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Panel as "Operation panel"
participant Governance as "Governance API"
participant CMS as "Strapi content store"
participant Audit as "Audit log"
Operator->>Panel : "Log in"
Panel->>Panel : "Validate operator session"
Operator->>Governance : "Request resource bundle"
Governance->>CMS : "Load resource and governance data"
CMS-->>Governance : "Bundle"
Governance-->>Panel : "Allowed transitions and readiness"
Operator->>Governance : "Transition resource"
Governance->>Audit : "Record action"
Governance->>CMS : "Update editorial state"
CMS-->>Governance : "Updated resource"
Governance-->>Panel : "Result and audit record"
```

**Diagram sources**
- [src/pages/api/operacion/recursos/gobernanza.ts:191-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L191-L362)
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)

### Partner and institution SSO flow

A partner or institution can sign a student into the portal through a signed SSO payload. The system reconciles the incoming identity with existing student records, merges entitlements, creates a seven-day portal session, and optionally grants immediate access to included resources. If the SSO request targets the operation area and identifies an ally, the system resolves ally governance access before creating an operator session.

```mermaid
sequenceDiagram
participant Ally as "Partner application"
participant Portal as "SSO endpoint"
participant Identity as "Identity reconciliation"
participant Session as "Portal session"
participant Governance as "Ally governance resolver"
Ally->>Portal : "Signed SSO payload"
Portal->>Portal : "Verify signature and nonce"
Portal->>Identity : "Upsert estudiante"
Identity-->>Portal : "Student document"
Portal->>Session : "Create portal session"
alt "Targeting operation area"
Portal->>Governance : "Resolve ally brand scope"
Governance-->>Portal : "Allowed or forbidden"
Portal->>Session : "Create operator session if allowed"
end
Portal-->>Ally : "Portal and optional operator session"
```

**Diagram sources**
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)

### Governance evaluation flow

When an operator attempts an editorial transition, the system checks the current state, target state, operator session, brand scope, capability, observations, author–reviewer separation, technical criteria, and pedagogical gate. Only when all applicable rules pass does the transition update the resource and record an audit event.

```mermaid
flowchart TD
Start["Editorial transition request"] --> ValidateState["Validate current and target state"]
ValidateState --> CheckScope["Check operator brand scope"]
CheckScope --> CheckCapability["Check editorial capability"]
CheckCapability --> Observations{"Observations required?"}
Observations --> |Yes and missing| Reject["Reject with reason"]
Observations --> |No or present| Technical{"Requires technical approval?"}
Technical --> |Yes and missing| Reject
Technical --> |No or present| Gate{"Pedagogical gate required?"}
Gate --> |Fails| Reject
Gate --> |Passes| Update["Update resource and audit"]
Update --> End["Return result"]
Reject --> End
```

**Diagram sources**
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [src/pages/api/operacion/recursos/gobernanza.ts:227-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L227-L362)

## Feature Module List

### Student module

| Responsibility | What the student sees | Acceptance criteria |
|---|---|---|
| Public catalog browsing | Searchable, filterable cards grouped by category, brand, type, modality, access condition, availability, moment, context, and objective | Filtering returns matching public resources without exposing private downloads |
| Personal library | Active rights, historical revocations or expirations, favorites, collections, agenda, projects, licenses, and portfolio links | Only the authenticated student’s library is returned |
| Classroom access | First lesson, program cover, edition details, progress bar, and download links for authorized versions | Downloads require a verified entitlement, not a public URL |
| Practical work | Submissions, evidence, peer review, and project artifacts | Evidence files are accessed through protected endpoints |
| Certification | Verifiable PDF and badge references when eligible | Certificates are issued per matricula and certificate policy |

**Section sources**
- [src/pages/explorar.astro:8-41](file://src/pages/explorar.astro#L8-L41)
- [src/pages/explorar.astro:71-270](file://src/pages/explorar.astro#L71-L270)
- [src/pages/mi-aprendizaje/index.astro:19-105](file://src/pages/mi-aprendizaje/index.astro#L19-L105)
- [src/pages/mi-aprendizaje/index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [src/pages/mi-aprendizaje/index.astro:223-427](file://src/pages/mi-aprendizaje/index.astro#L223-L427)

### Editorial and operations module

| Responsibility | What the team sees | Acceptance criteria |
|---|---|---|
| Operation dashboard | KPIs for brands, programs, students, enrollments, practical submissions, and inbox events | Dashboard loads even if some Strapi queries fail |
| Curriculum design | Course catalog, new course form, markdown import, and curriculum tree | Markdown import maps to modules and blocks without breaking existing structure |
| Pedagogical editing | Resource ficha, block builder, preview, and marketplace view | Block content supports formulas, images, checklists, quizzes, and external references |
| Cohort management | Editions, seats, locations, and sync with reservations | Sync reports successes, skips, and errors |
| Field tracking | QR attendance, practical submissions, community mediation, AI assistant, and course grades | Attendance and submissions are scoped to the authenticated operator |
| Certification and closing | Manual enrollments, batch certificates, alumni records, and audit inbox | Certificate emission respects eligibility and matricula state |

**Section sources**
- [src/pages/operacion/index.astro:8-39](file://src/pages/operacion/index.astro#L8-L39)
- [src/pages/operacion/index.astro:97-227](file://src/pages/operacion/index.astro#L97-L227)
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)

### Partners and institutions module

| Responsibility | What partners see | Acceptance criteria |
|---|---|---|
| SSO identity resolution | Students linked to reservations, client identifiers, or IwaGranja identities | Conflicts between identities are rejected instead of silently merged |
| Entitlement merging | New entitlements are added to existing student records | Existing entitlements are preserved |
| Controlled auto-grant | Included slugs can activate grants when the student signs in from IwaGranja | Auto-grant is limited to configured slugs and origin |
| Ally governance access | Optional operator session when targeting `/operacion` | Access depends on `aliadoId`, brand mapping, and configured role |
| Institutional licenses | Cohort-level licenses and program coverage | License snapshots travel with grant origins |

**Section sources**
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)

### Governance module

| Responsibility | What governance sees | Acceptance criteria |
|---|---|---|
| Role matrix | Nine canonical editorial roles and their capabilities | Roles are normalized from legacy base roles and explicit editorial roles |
| Brand scope | Resources filtered by assigned marcas or programas | Superadmin bypasses brand filtering |
| Editorial queue | Draft, technical review, editorial review, published, updating, archived, and retired resources | Only allowed transitions appear for the current state and role |
| Pedagogical gate | Eight criteria including behavioral purpose, cognitive load ceiling, anti-neuromyths, field error anticipation, mobile accessibility, safety, observable verification, and classification | Gate evaluation returns passed count, missing criteria, and forbidden VAK patterns |
| Technical maturity | Independent maturity level updates | Maturity changes do not mutate editorial state or commercial availability |
| Audit trail | Actor, role, previous and new states, maturity changes, observations, and timestamps | Every transition, maturity change, production state change, and ficha update is recorded |

**Section sources**
- [src/lib/kh-governance-core.mjs:17-118](file://src/lib/kh-governance-core.mjs#L17-L118)
- [src/lib/kh-governance-core.mjs:120-164](file://src/lib/kh-governance-core.mjs#L120-L164)
- [src/lib/kh-governance-core.mjs:207-293](file://src/lib/kh-governance-core.mjs#L207-L293)
- [src/lib/kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)
- [src/lib/kh-governance-core.mjs:514-563](file://src/lib/kh-governance-core.mjs#L514-L563)
- [src/lib/kh-governance-core.mjs:617-780](file://src/lib/kh-governance-core.mjs#L617-L780)
- [src/pages/operacion/gobernanza.astro:20-99](file://src/pages/operacion/gobernanza.astro#L20-L99)
- [src/pages/operacion/gobernanza.astro:118-402](file://src/pages/operacion/gobernanza.astro#L118-L402)

## Data & State

### Student identity and session state

A student identity is reconciled across email, reservations user ID, reservations client ID, and IwaGranja user ID. On conflict, the system refuses to merge unrelated identities. On success, it creates or updates the estudiante record and stores a seven-day portal session containing the student document ID, subject key, email, name, entitlements, and source.

```mermaid
stateDiagram-v2
[*] --> Unauthenticated
Unauthenticated --> MagicLink : "Request magic link"
Unauthenticated --> SSOLogin : "Reservas or IwaGranja SSO"
MagicLink --> PortalSession : "Consume token"
SSOLogin --> PortalSession : "Verify payload and create session"
PortalSession --> ActiveLibrary : "View library and classroom"
ActiveLibrary --> ActiveLibrary : "Submit evidence and view progress"
ActiveLibrary --> Expired : "Entitlement revoked or expired"
Expired --> ActiveLibrary : "Reactivation or new enrollment"
ActiveLibrary --> Unauthenticated : "Logout"
```

**Diagram sources**
- [src/lib/portal-auth.ts:50-137](file://src/lib/portal-auth.ts#L50-L137)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)

### Operator identity and session state

An operator session contains a username, base role, normalized editorial roles, marcas, programas, and optional evidence-review permission. Sessions are stored in Redis with a 24-hour TTL and validated through cookie tokens. Legacy base roles map to editorial roles so older configurations remain compatible.

| Field | Meaning | Example values |
|---|---|---|
| `username` | Operator identifier | `admin`, configured operator |
| `role` | Base operational role | `superadmin`, `revisor`, `operador` |
| `editorialRoles` | Canonical editorial roles | `autor_productor`, `revisor_tecnico`, `facilitador_mediador` |
| `marcas` | Brand scope | `iwagranja`, `espacios-plus`, `*` |
| `programas` | Program scope | `ruta-carpinteria`, `taller-bioseguridad` |
| `canReviewEvidencias` | Permission to review practical evidence | `true` or `false` |

**Section sources**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:39-101](file://src/lib/auth.ts#L39-L101)
- [src/lib/auth.ts:104-181](file://src/lib/auth.ts#L104-L181)
- [src/lib/auth.ts:195-208](file://src/lib/auth.ts#L195-L208)

### Resource governance state

Resources have three independent but related dimensions:

1. **Editorial state:** draft, technical review, editorial review, published, updating, archived, or retired.
2. **Technical maturity:** an independent maturity level that does not change editorial state or commercial availability.
3. **Production state:** identified, recovering, in production, under technical review, under editorial review, prepared, published, updating, retired, or withdrawn.

```mermaid
stateDiagram-v2
[*] --> Draft
Draft --> TechnicalReview : "Submit for technical review"
Draft --> Published : "Autonomous publication with pedagogical gate"
TechnicalReview --> EditorialReview : "Approve technical review"
TechnicalReview --> Draft : "Return with observations"
EditorialReview --> Published : "Approve pedagogical gate"
EditorialReview --> TechnicalReview : "Return for technical review"
EditorialReview --> Draft : "Return to draft"
Published --> Updating : "Start update cycle"
Updating --> Published : "Republish approved update"
Published --> Archived : "Archive"
Updating --> Archived : "Archive"
Archived --> Updating : "Reopen for update"
Archived --> Draft : "Reopen as draft"
[*] --> Retired : "Retire"
```

**Diagram sources**
- [src/lib/kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)

### Ownership boundaries

| Data | Owner | Visibility rule |
|---|---|---|
| Student identity and library | Student | Scoped by `estudianteDocumentId` or `subjectKey` |
| Entitlements | System and origin | Merged per student; visible only to the owning student |
| Practical evidence | Student and permitted operators | Protected download endpoint; no public URL |
| Resource bundle | Brand and program owner | Filtered by operator brand or program scope |
| Governance audit | Platform | Immutable record of actor, role, state changes, and observations |
| Partner ally scope | Partner configuration | Limited to configured `aliadoId` and mapped marcas |

**Section sources**
- [src/lib/portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [src/lib/kh-governance-core.mjs:253-293](file://src/lib/kh-governance-core.mjs#L253-L293)
- [src/pages/api/operacion/recursos/gobernanza.ts:42-188](file://src/pages/api/operacion/recursos/gobernanza.ts#L42-L188)

## Key Constraints & Boundaries

### Authentication boundaries

- Students authenticate through magic links or signed SSO from trusted sources.
- Operators authenticate through the operation login endpoint and receive a Redis-backed session token.
- Partner SSO can create both a student portal session and, when explicitly allowed, an operator session scoped to the ally’s brand.
- Staging environments can suppress indexing through environment configuration.

**Section sources**
- [src/lib/portal-auth.ts:10-13](file://src/lib/portal-auth.ts#L10-L13)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/components/PortalLayout.astro:26-39](file://src/components/PortalLayout.astro#L26-L39)

### Authorization boundaries

- Operator brand scope prevents cross-brand editing unless the operator is superadmin or explicitly scoped.
- Capability checks enforce segregation of duties: authors cannot self-approve when strict separation is enabled.
- Pedagogical gate failures block publication transitions.
- Missing observations block returns, retirements, archive actions, and maturity changes.
- Forbidden neuromyths and VAK-related content are detected and rejected during governance updates.

**Section sources**
- [src/lib/kh-governance-core.mjs:253-293](file://src/lib/kh-governance-core.mjs#L253-L293)
- [src/lib/kh-governance-core.mjs:479-512](file://src/lib/kh-governance-core.mjs#L479-L512)
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [src/pages/api/operacion/recursos/gobernanza.ts:456-595](file://src/pages/api/operacion/recursos/gobernanza.ts#L456-L595)

### Integration boundaries

- The portal integrates with Strapi for content types such as resources, programs, editions, enrollments, students, and governance metadata.
- Checkout, reservations, and institutional licensing integrate through the Hub’s reservations system.
- IwaGranja SSO can trigger automatic grant activation for configured slugs.
- Private storage and evidence downloads are protected; they are never exposed as public URLs.

**Section sources**
- [src/lib/portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [src/pages/api/operacion/recursos/gobernanza.ts:311-362](file://src/pages/api/operacion/recursos/gobernanza.ts#L311-L362)

### Non-functional constraints

- Operator sessions expire after 24 hours.
- Student portal sessions expire after seven days.
- Magic links expire after 15 minutes and are consumed once.
- SSO nonces prevent replay attacks for two minutes.
- Governance transitions return structured codes such as unauthorized, forbidden, invalid state, same state, invalid transition, observations required, technical criteria required, pedagogical gate failed, and self-approval forbidden.

**Section sources**
- [src/lib/auth.ts:6-13](file://src/lib/auth.ts#L6-L13)
- [src/lib/portal-auth.ts:10-13](file://src/lib/portal-auth.ts#L10-L13)
- [src/lib/portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [src/lib/portal-auth.ts:229-259](file://src/lib/portal-auth.ts#L229-L259)
- [src/lib/kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)