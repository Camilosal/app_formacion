# Access grants and renewals

<cite>
**Referenced Files in This Document**
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [custom-concesion-acceso.ts](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts)
- [lifecycles.ts](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
</cite>

## Product Overview

An access grant is a time-bound, auditable right that lets one student use one version or range of versions of a learning resource. It is not the same as enrollment: enrollment tracks progress through a program, while the grant records what the student was entitled to receive, when it started, when it ends, and how it can be renewed or revoked.

The system supports four grant origins: public open access, free acquisition, paid checkout through the Hub reservations system, IwaGranja subscription routes with explicit entitlement, bonus codes, administrative scholarships, and packages. Grants may be fixed to one published version, allow minor updates, cover all versions, or expire after a defined period.

For students, this means:

- You can access your course materials only while an active grant exists for you.
- If your grant expires, your access stops at the expiration moment.
- If another valid grant remains, your enrollment stays active and your progress is preserved.
- If no valid grant remains and you have no certificate, your enrollment moves to a revoked state; if you already have a certificate, it moves to review instead of erasing your record.

For editorial and operations teams, this means:

- Renewal is modeled as a new grant event, not by editing an old grant.
- Expiration is recorded with a timestamp so audits can show exactly when access ended.
- Revocation is separate from expiration and can include a reason.

## Core Business Flows

### Grant activation

When a payment, free acquisition, scholarship, or eligible IwaGranja route succeeds, the system creates or activates a grant. The controller resolves the student identity strictly, looks up the resource and offer, computes a deduplication key, and writes a grant with its origin, version scope, initial version reference, and optional expiration.

```mermaid
flowchart TD
Start(["Event received"]) --> Validate["Validate event type<br/>and required fields"]
Validate --> Identity["Resolve student identity"]
Identity --> Conflict{"Identity conflict?"}
Conflict --> |Yes| Review["Mark event for manual review"]
Conflict --> |No| Lookup["Look up resource,<br/>program, cohort, and offer"]
Lookup --> Eligible{"Eligible for origin?"}
Eligible --> |No| Review
Eligible --> Dedup["Compute deduplication key"]
Dedup --> Existing{"Existing grant found?"}
Existing --> |No| Create["Create active grant<br/>with version scope and expiry"]
Existing --> |Yes| Transition["Evaluate transition"]
Transition --> Active["Grant becomes active"]
Create --> Active
Active --> Enrollment["Update enrollment if linked"]
Enrollment --> End(["Return result"])
Review --> End
```

**Diagram sources**
- [concesion-acceso.ts:82-179](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L179)
- [concesion-acceso.ts:182-300](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L300)
- [concesion-acceso.ts:507-670](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L670)

### Duration and expiration

A grant has two important timestamps:

- `otorgado_at` records when the grant was granted.
- `expira_at` records when the grant stops being active.

Expiration can come from three places:

1. **Time-boxed offers.** When the offer uses `time_boxed`, the system calculates `expira_at` from the number of validity days on the offer. If no explicit expiration is provided, the default is 365 days.
2. **Explicit expiration events.** An external system can send `grant.expired`. The controller marks the matching grant as expired and sets `expira_at`.
3. **Subscription lifecycle.** For IwaGranja subscription grants, revocation or expiration can target all active grants for the subject and resource.

Once `expira_at` passes, `isGrantCurrentlyActive` returns false. A download or protected resource check then denies access unless another valid grant exists.

```mermaid
stateDiagram-v2
[*] --> Pending
Pending --> Active : "activation"
Active --> Expired : "time-boxed deadline or explicit event"
Active --> Revoked : "refund, cancellation, or manual revocation"
Expired --> Revoked : "later revocation"
Revoked --> [*]
Expired --> [*]
```

**Diagram sources**
- [schema.json:75-79](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L79)
- [schema.json:119-128](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L119-L128)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [concesion-acceso.ts:670-761](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L761)

### What happens when access expires

When a grant expires or is revoked, the system recalculates the related enrollment status:

- If another valid grant still exists for the same subject and resource, the enrollment stays active or completed.
- If no valid grant remains and the student has a certificate, the enrollment moves to review.
- If no valid grant remains and there is no certificate, the enrollment moves to revoked.

This protects student work. Progress, evidence, and certificates are not deleted automatically when a grant expires.

```mermaid
flowchart TD
Change(["Grant changed"]) --> Remaining{"Other valid grants remain?"}
Remaining --> |Yes| Keep["Keep enrollment active<br/>or completed"]
Remaining --> |No| Certificate{"Certificate present?"}
Certificate --> |Yes| Review["Move enrollment to review"]
Certificate --> |No| Revoke["Move enrollment to revoked"]
Keep --> End(["Access decision updated"])
Review --> End
Revoke --> End
```

**Diagram sources**
- [kh-grant-core.mjs:288-308](file://src/lib/kh-grant-core.mjs#L288-L308)
- [concesion-acceso.ts:763-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L763-L798)

### Renewal

Renewal is not implemented as an edit of the original grant. Instead, renewal is a new activation event that creates a new grant. The existing grant keeps its historical record, including its original `otorgado_at` and `expira_at`.

This design makes renewals auditable:

- The first grant shows when access began.
- Each renewal adds a new grant row.
- The current access decision is based on whether any grant is currently active.
- Old grants remain available for reporting and reconciliation.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Checkout as "Checkout or external system"
participant Controller as "Grant controller"
participant Database as "Access grant store"
participant Library as "My library loader"
Student->>Checkout : "Renew access"
Checkout->>Controller : "Send activation event"
Controller->>Database : "Create new grant"
Database-->>Controller : "New grant code"
Controller-->>Checkout : "Activation result"
Library->>Database : "Load grants for student"
Database-->>Library : "All grants"
Library->>Library : "Check isGrantCurrentlyActive"
Library-->>Student : "Show renewed access"
```

**Diagram sources**
- [concesion-acceso.ts:575-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L575-L637)
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [mi-biblioteca-loader.ts:48-67](file://src/lib/mi-biblioteca-loader.ts#L48-L67)

## Feature Module List

### Access grant model

The access grant stores the legal and commercial snapshot for one student–resource relationship. It includes the grant code, student identity, resource, offer, cohort, enrollment link, QR token, origin, version scope, license snapshot, timestamps, and revocation reason.

Key business rules:

- The grant code is unique.
- The origin must be one of the allowed values.
- The version scope controls which resource versions are covered.
- Time-boxed grants require an expiration timestamp.
- Revocation and expiration are separate final states.

**Section sources**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### Event processing and transitions

The custom event endpoint receives activation, revocation, and expiration events. It validates the event type, resolves identity without silent merging, checks eligibility, computes deduplication keys, and applies idempotent transitions.

Key business rules:

- Unknown events go to manual review.
- Identity conflicts go to manual review.
- Activation cannot reactivate a revoked grant.
- Stale activation after expiration is ignored.
- Revocation before activation creates a tombstone grant.
- Expiration is idempotent once the grant is already expired or revoked.

**Section sources**
- [custom-concesion-acceso.ts:1-10](file://strapi/src/api/concesion-acceso/routes/custom-concesion-acceso.ts#L1-L10)
- [concesion-acceso.ts:82-179](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L179)
- [kh-grant-core.mjs:218-274](file://src/lib/kh-grant-core.mjs#L218-L274)

### Duration calculation

Duration comes from the offer and the event payload:

- Fixed-version grants do not necessarily expire unless explicitly set.
- Minor-update grants follow the offer’s version scope.
- All-versions grants follow the offer’s version scope.
- Time-boxed grants calculate expiration from `vigencia_dias`, defaulting to 365 days when not supplied.

Validation ensures a time-boxed grant always has `expira_at`.

**Section sources**
- [concesion-acceso.ts:575-584](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L575-L584)
- [lifecycles.ts:35-44](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/lifecycles.ts#L35-L44)
- [ofertas.ts:24-75](file://src/pages/api/operacion/recursos/ofertas.ts#L24-L75)

### Current access evaluation

Current access is evaluated per request. A grant is active only when its state is `activo` and either it has no expiration or the expiration time is later than the current time. Protected downloads and library views use this rule before allowing access.

**Section sources**
- [kh-grant-core.mjs:276-282](file://src/lib/kh-grant-core.mjs#L276-L282)
- [mi-biblioteca-loader.ts:114-136](file://src/lib/mi-biblioteca-loader.ts#L114-L136)

### Enrollment recalculation

After revocation or expiration, the enrollment status is recalculated. The enrollment preserves its progress and certificate. It stays active if another valid grant exists, moves to review if a certificate exists, and moves to revoked otherwise.

**Section sources**
- [kh-grant-core.mjs:288-308](file://src/lib/kh-grant-core.mjs#L288-L308)
- [concesion-acceso.ts:763-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L763-L798)

## Data & State

### Core data model

The access grant is the central record for access rights. Its main attributes are:

| Attribute | Purpose | Business meaning |
|---|---|---|
| `codigo` | Unique grant identifier | Human-readable audit reference |
| `subject_key` | Stable student identity | Links grants across systems |
| `estudiante` | Optional student relation | Stores the learner record |
| `recurso` | Resource relation | Defines what is granted |
| `oferta` | Commercial offer relation | Captures price, currency, and scope |
| `version_inicial_ref` | Initial version snapshot | Records the starting version |
| `matricula` | Optional enrollment relation | Links grant to program enrollment |
| `edicion` | Optional cohort relation | Links grant to a specific edition |
| `estado` | Grant state | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado` |
| `origen_activacion` | Origin | Public, free, paid, IwaGranja, bonus, scholarship, package |
| `origin_dedup_key` | Idempotency key | Prevents duplicate grants |
| `version_scope` | Version coverage | Fixed, minor updates, all versions, or time-boxed |
| `version_scope_base` | Base scope | Used when time-boxed |
| `licencia_snapshot` | License type | Preserves license terms at grant time |
| `otorgado_at` | Grant timestamp | When access began |
| `expira_at` | Expiration timestamp | When access ends |
| `revocado_at` | Revocation timestamp | When access was revoked |
| `motivo_revocacion` | Revocation reason | Audit trail for refunds or cancellations |

```mermaid
erDiagram
ESTUDIANTE ||--o{ CONCESION_ACCESO : "receives"
RECURSO_CONOCIMIENTO ||--o{ CONCESION_ACCESO : "grants"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "defines"
VERSION_RECURSO ||--o{ CONCESION_ACCESO : "initial_version"
MATRICULA ||--o{ CONCESION_ACCESO : "linked"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "cohort"
CONCESION_ACCESO {
string codigo PK
string subject_key
string estado
string origen_activacion
string version_scope
datetime otorgado_at
datetime expira_at
datetime revocado_at
}
```

**Diagram sources**
- [schema.json:13-135](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L13-L135)

### Key state transitions

| From | To | Trigger | Effect |
|---|---|---|---|
| `pendiente` | `activo` | Activation event | Grant becomes usable |
| `activo` | `expirado` | Time-boxed deadline or explicit expiration | Access stops at `expira_at` |
| `activo` | `revocado` | Refund, cancellation, or manual revocation | Access stops immediately |
| `expirado` | `revocado` | Later revocation | Adds revocation reason and timestamp |
| Any | `revocado` | Tombstone creation | Prevents stale reactivation |

**Section sources**
- [schema.json:75-79](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L79)
- [kh-grant-core.mjs:218-274](file://src/lib/kh-grant-core.mjs#L218-L274)
- [concesion-acceso.ts:701-732](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L701-L732)

### Data ownership boundaries

- The Strapi controller owns grant persistence, deduplication, and enrollment recalculation.
- The core module owns pure access decisions, transition evaluation, and current-activity checks.
- The library loader reads grants for the authenticated student and filters them by activity.
- The operations API allows configuring offer-level version scope and validity days.

**Section sources**
- [concesion-acceso.ts:81-800](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L81-L800)
- [kh-grant-core.mjs:218-424](file://src/lib/kh-grant-core.mjs#L218-L424)
- [mi-biblioteca-loader.ts:48-67](file://src/lib/mi-biblioteca-loader.ts#L48-L67)
- [ofertas.ts:24-75](file://src/pages/api/operacion/recursos/ofertas.ts#L24-L75)

## Key Constraints & Boundaries

### Non-functional requirements

- Grants are immutable snapshots. Renewal creates a new grant rather than editing history.
- Events are idempotent. Duplicate or out-of-order events do not create inconsistent access.
- Expiration is precise. Access is denied when `expira_at` is earlier than the current time.
- Identity resolution never silently merges conflicting accounts. Conflicts require manual review.
- Protected assets are never publicly downloadable without a verified grant or operator permission.

### Dependencies and integration boundaries

- Paid renewals flow through the reservations system and emit activation or revocation events.
- Free acquisitions emit activation events and reuse the same grant pipeline.
- IwaGranja subscriptions are restricted to configured slugs or routes with explicit entitlement.
- Offer configuration controls version scope and validity days.

### Business constraints

- A revoked grant cannot be reactivated by a later activation event.
- A stale activation after expiration is ignored.
- Time-boxed grants must have an expiration timestamp.
- Enrollment preservation takes precedence over automatic deletion.
- Legacy enrollment fallback cannot bypass a revoked, expired, or suspended grant.

**Section sources**
- [kh-grant-core.mjs:218-308](file://src/lib/kh-grant-core.mjs#L218-L308)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)
- [concesion-acceso.ts:507-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L507-L637)
- [concesion-acceso.ts:670-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L798)