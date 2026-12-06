# Access grants and renewals

<cite>
**Referenced Files in This Document**
- [schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [concesion-acceso.ts](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [kh11-entitlements-core.mjs](file://src/lib/kh11-entitlements-core.mjs)
- [kh11-v2-grant-core.mjs](file://src/lib/kh11-v2-grant-core.mjs)
- [derecho-acompanamiento.ts](file://strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts)
- [movimiento-derecho schema.json](file://strapi/src/api/movimiento-derecho/content-types/movimiento-derecho/schema.json)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data--state)
- [Key Constraints & Boundaries](#key-constraints--boundaries)

## Product Overview

An access concession is the system’s record that a learner has been granted effective, time-bound permission to use a specific knowledge resource. It is not a login credential: it is an auditable right tied to a learner identity, a resource or program, an offer, and optionally a cohort edition and enrollment.

The portal is the learning experience for the Hub Iwagé. Learners discover programs, enroll through paid checkout or free acquisition, attend live editions when required, complete practical missions, submit evidence, and obtain verifiable certificates. Access concessions are what make those experiences work after purchase, free registration, institutional subscription, bonus code, scholarship, or package activation.

For business users, the important facts are:

- A concession answers “who may use this resource now.”
- Its duration comes from the commercial offer unless the caller explicitly sets an expiration.
- Renewal means issuing another valid concession; it does not automatically extend the previous one.
- When access expires, the concession becomes expired and the learner can no longer download private materials or continue gated learning until a new valid concession exists.
- If a program enrollment depends on multiple resources, revocation or expiration of one concession only ends the enrollment if no other valid concession remains.
- Accompanamiento entitlements are now tracked separately as consumable rights with their own ledger, while legacy access concessions still control gated content and program enrollment.

This document explains how concessions are created, how long they last, how renewals behave, and what happens when access expires.

**Section sources**
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L1-L18)

## Core Business Flows

### Activation flow

A concession is activated by an event rather than by a direct user action. The main entry points are:

1. **Paid enrollment webhook.** The reservations system calls the integration endpoint, which verifies the request signature and forwards the event to the Strapi controller.
2. **Free acquisition.** The portal validates eligibility, selects a free offer, checks edition capacity, creates or links the learner, and then calls the same event processor.
3. **Administrative or partner sources.** Events may also originate from administrative actions or partner entitlements such as an IwaGranja subscription.
4. **KH-11 v2 accompanamiento entitlements.** Signed `enrollment.paid`, `grant.activated`, `enrollment.refunded`, `grant.revoked`, or `enrollment.cancelled` events are translated into idempotent `otorgar` or `revocar` operations on the accompanamiento entitlement ledger.

The controller resolves the learner strictly by external identifiers and email. It never silently merges two different learners. If identifiers conflict, the event is placed in review instead of creating or changing access.

```mermaid
flowchart TD
Start["Access grant event arrives"] --> Verify["Verify source and event type"]
Verify --> ResolveIdentity["Resolve learner by external identifiers and email"]
ResolveIdentity --> Conflict{"Identity conflict?"}
Conflict --> |Yes| Review["Place event in manual review"]
Conflict --> |No| ResolveResource["Resolve resource, program, edition, and offer"]
ResolveResource --> Eligibility["Check offer, price, currency, edition, and entitlement rules"]
Eligibility --> Dedup["Compute deduplication key"]
Dedup --> Existing{"Existing active or pending grant?"}
Existing --> |Yes| UpdateOrReuse["Activate pending fields or reuse existing grant"]
Existing --> |No| CreateGrant["Create active concession with version scope and optional expiration"]
CreateGrant --> LinkEnrollment["Link or create enrollment when a program is involved"]
UpdateOrReuse --> LinkEnrollment
LinkEnrollment --> Result["Return grant codes, enrollment status, and QR token when applicable"]
Review --> Result
```

**Diagram sources**
- [concesion-acceso.ts:82-179](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L179)
- [concesion-acceso.ts:182-268](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L268)
- [concesion-acceso.ts:492-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L637)
- [reservas-grant-handler.ts:7-43](file://src/lib/reservas-grant-handler.ts#L7-L43)
- [free-acquisition-handler.ts:22-248](file://src/lib/free-acquisition-handler.ts#L22-L248)

### Expiration and revocation flow

Expiration and revocation are separate business concepts:

- **Revocation** usually means the payment was refunded, canceled, or access was withdrawn.
- **Expiration** means the time box ended or a subscription-based entitlement ended.

When an expiration or revocation event arrives, the controller finds the matching concession by deduplication key, reference, subject, resource, or origin. It updates the state to `expirado` or `revocado`, records timestamps, and recalculates the related enrollment if the resource belongs to a program.

```mermaid
sequenceDiagram
participant Reservas as "Reservations system"
participant Portal as "Integration route"
participant Handler as "Webhook handler"
participant Controller as "Strapi controller"
participant DB as "Concessions database"
Reservas->>Portal : "POST access-grant event"
Portal->>Handler : "Forward request"
Handler->>Handler : "Verify HMAC signature"
Handler->>Controller : "procesar-evento"
Controller->>DB : "Find matching grant by dedup key or reference"
alt "Expiration event"
Controller->>DB : "Set state to expirado and set expira_at"
else "Revocation event"
Controller->>DB : "Set state to revocado and set revocado_at"
end
Controller->>DB : "Recalculate enrollment if program is linked"
Controller-->>Handler : "Result with grant codes and enrollment status"
Handler-->>Portal : "Normalized response"
Portal-->>Reservas : "Acknowledgment"
```

**Diagram sources**
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [concesion-acceso.ts:670-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L798)

### What happens when access expires

When a concession expires:

1. Its state becomes `expirado`.
2. The `expira_at` timestamp is recorded.
3. Private downloads and gated content stop being allowed for that grant.
4. If the resource belongs to a program, the enrollment is recalculated.
5. If no other valid concession remains for the same learner and resource, the enrollment moves to `en_revision` if a certificate already exists, or `revocada` otherwise.
6. Progress, evidence, and certificates are preserved. Expiration does not delete learning history.

```mermaid
flowchart TD
Expire["Concession expires"] --> SetState["Set state to expirado"]
SetState --> CheckProgram{"Resource linked to program?"}
CheckProgram --> |No| End["Access denied for private resources"]
CheckProgram --> |Yes| SiblingGrants["Check remaining grants for same learner and resource"]
SiblingGrants --> HasOther{"Another valid grant exists?"}
HasOther --> |Yes| KeepActive["Keep enrollment active or completed"]
HasOther --> |No| HasCert{"Certificate exists?"}
HasCert --> |Yes| EnRevision["Move enrollment to en_revision"]
HasCert --> |No| RevokeEnrollment["Move enrollment to revocada"]
KeepActive --> End
EnRevision --> End
RevokeEnrollment --> End
```

**Diagram sources**
- [concesion-acceso.ts:670-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L798)
- [kh-grant-core.mjs:284-308](file://src/lib/kh-grant-core.mjs#L284-L308)

**Section sources**
- [concesion-acceso.ts:82-179](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L82-L179)
- [concesion-acceso.ts:670-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L798)
- [reservas-grant-handler.ts:7-127](file://src/lib/reservas-grant-handler.ts#L7-L127)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [kh-grant-core.mjs:214-308](file://src/lib/kh-grant-core.mjs#L214-L308)

## Feature Module List

### Access grant model

The access grant model stores the immutable snapshot of who received access, to what resource, under which offer, and for how long. It also holds optional relations to the learner, enrollment, cohort edition, original resource version, and commercial offer.

Its most relevant business attributes are:

| Attribute | Business meaning | Default or rule |
|---|---|---|
| `codigo` | Human-readable grant identifier | Unique per grant |
| `subject_key` | Stable learner identity used across systems | Required |
| `estudiante` | Learner record | Optional many-to-one |
| `recurso` | Knowledge resource receiving access | Required |
| `oferta` | Commercial offer that defined price, currency, and scope | Optional |
| `version_inicial_ref` | Snapshot of the initial published version | Optional |
| `matricula` | Program enrollment when the resource belongs to a program | Optional one-to-one link |
| `edicion` | Cohort edition when attendance or slots apply | Optional |
| `qr_token` | Attendance or verification token when required | Conditional |
| `estado` | Current access state | `pendiente`, `activo`, `expirado`, `suspendido`, `revocado` |
| `origen_activacion` | Activation channel | Public, free, paid, subscription, bonus, scholarship, or package |
| `origin_dedup_key` | Idempotency key for the same activation input | Unique |
| `version_scope` | Which resource versions are covered | Fixed, minor updates, all versions, or time-boxed |
| `licencia_snapshot` | License terms captured at grant time | Optional |
| `otorgado_at` | Grant creation time | Required |
| `expira_at` | Expiration time | Optional |
| `revocado_at` | Revocation time | Optional |
| `motivo_revocacion` | Reason for revocation | Optional |
| `condiciones_comerciales_json` | Price, currency, edition, slot, and license context | Optional |

**Section sources**
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

### KH-11 entitlements ledger

Accompanamiento entitlements are now modeled as consumable rights with an append-only movement ledger. Each entitlement tracks units granted, available, held, committed, consumed, penalized, revoked, and expired.

The ledger supports these movements:

| Movement | Business effect |
|---|---|
| `otorgar` | Grants units and increases available balance |
| `retener` | Moves units from available to held |
| `comprometer` | Moves units from held to committed |
| `liberar` | Returns held units to available |
| `consumir` | Settles a committed reservation |
| `penalizar` | Penalizes a commitment or falls back to held or available balances |
| `restituir` | Restores committed, penalized, or consumed units |
| `expirar` | Expires available units |
| `revocar` | Revokes available units |
| `ajustar` | Adjusts granted and available totals |

Each operation is idempotent through a combination of entitlement identifier and operation identifier. Operations are validated against prior movements so that holds, commitments, and reservations cannot be double-settled.

```mermaid
flowchart TD
Operation["Entitlement operation"] --> Validate["Validate origin, quantity, and movement type"]
Validate --> Correlate["Correlate hold, commitment, or reservation"]
Correlate --> Transition["Apply balance transition"]
Transition --> Invariant["Check balance invariant"]
Invariant --> Record["Record movement and update entitlement state"]
Record --> Done["Return updated entitlement and movement"]
```

**Diagram sources**
- [kh11-entitlements-core.mjs:255-437](file://src/lib/kh11-entitlements-core.mjs#L255-L437)
- [derecho-acompanamiento.ts:425-677](file://strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts#L425-L677)

**Section sources**
- [kh11-entitlements-core.mjs:3-36](file://src/lib/kh11-entitlements-core.mjs#L3-L36)
- [kh11-entitlements-core.mjs:46-89](file://src/lib/kh11-entitlements-core.mjs#L46-L89)
- [kh11-entitlements-core.mjs:116-253](file://src/lib/kh11-entitlements-core.mjs#L116-L253)
- [kh11-entitlements-core.mjs:255-437](file://src/lib/kh11-entitlements-core.mjs#L255-L437)
- [kh11-entitlements-core.mjs:439-530](file://src/lib/kh11-entitlements-core.mjs#L439-L530)
- [derecho-acompanamiento.ts:7-31](file://strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts#L7-L31)
- [derecho-acompanamiento.ts:425-677](file://strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts#L425-L677)
- [movimiento-derecho schema.json:1-71](file://strapi/src/api/movimiento-derecho/content-types/movimiento-derecho/schema.json#L1-L71)

### V2 entitlement receiver

The v2 entitlement receiver translates signed KH-11 v2 events from the reservations outbox into idempotent entitlement operations. It accepts events with `identityVersion` `v2` or `schemaVersion` `kh11.event.v2`.

For `enrollment.paid` or `grant.activated` events, the receiver plans an `otorgar` operation with computed validity windows, frozen policy conditions, and an operation identifier derived from the event. For refund, revocation, or cancellation events, it plans a `revocar` operation.

Legacy events or events without a valid accompanamiento component return `null` and do not alter legacy access concessions. Email addresses are rejected as beneficiary identifiers.

```mermaid
flowchart TD
Event["KH-11 v2 event"] --> VersionCheck["Check identity or schema version"]
VersionCheck --> ComponentCheck["Check accompanamiento component and units"]
ComponentCheck --> Valid{"Valid v2 accompanamiento event?"}
Valid --> |No| Ignore["Return null; leave legacy grants unchanged"]
Valid --> |Yes| Plan["Plan otorgar or revocar operation"]
Plan --> Execute["Call derecho-acompanamiento otorgar or operar"]
Execute --> Result["Return entitlement result alongside access grant result"]
```

**Diagram sources**
- [kh11-v2-grant-core.mjs:40-164](file://src/lib/kh11-v2-grant-core.mjs#L40-L164)
- [reservas-grant-handler.ts:128-169](file://src/lib/reservas-grant-handler.ts#L128-L169)

**Section sources**
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)
- [kh11-v2-grant-core.mjs:27-34](file://src/lib/kh11-v2-grant-core.mjs#L27-L34)
- [kh11-v2-grant-core.mjs:40-164](file://src/lib/kh11-v2-grant-core.mjs#L40-L164)
- [reservas-grant-handler.ts:128-169](file://src/lib/reservas-grant-handler.ts#L128-L169)

### Duration and version scope

Duration is not always a fixed number of days. It depends on the offer and the resource type.

- For a **time-boxed** offer, the controller computes `expira_at` from the offer’s validity period when the caller does not supply an explicit expiration.
- For **fixed version**, **minor updates**, or **all versions**, the grant may remain valid beyond a single date while still respecting the selected version scope.
- Resource type influences the default scope: technical kits and flat resources default to fixed version, while other resources default to allowing minor updates.

This means a learner can keep access to newer minor releases even after the original purchase date, depending on the offer.

**Section sources**
- [concesion-acceso.ts:49-52](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L49-L52)
- [concesion-acceso.ts:575-606](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L575-L606)
- [schema.json:104-115](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L104-L115)

### Renewals

Renewal is implemented as a new activation event, not as an automatic extension.

- If the same deduplication key is submitted again, the controller reuses the existing grant and activates pending fields instead of creating duplicates.
- A renewal can update missing enrollment, edition, or QR token data without invalidating the original grant.
- A revoked grant cannot be reactivated by a later activation event.
- An old activation arriving after expiration can be ignored if its timestamp is stale.

Renewal therefore preserves auditability: each activation or renewal is traceable, and the original grant snapshot remains intact.

```mermaid
flowchart TD
NewActivation["New activation event"] --> Dedup["Compare deduplication key"]
Dedup --> Exists{"Existing grant found?"}
Exists --> |No| Create["Create new active grant"]
Exists --> |Yes| StateCheck{"Current state"}
StateCheck --> |Revoked| Ignore["Ignore activation"]
StateCheck --> |Pendiente| Activate["Activate pending grant"]
StateCheck --> |Activo| Idempotent["Treat as idempotent"]
Activate --> MergeFields["Merge enrollment, edition, and QR token"]
Idempotent --> MergeFields
Create --> MergeFields
MergeFields --> Return["Return existing grant code"]
```

**Diagram sources**
- [concesion-acceso.ts:492-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L637)
- [kh-grant-core.mjs:214-274](file://src/lib/kh-grant-core.mjs#L214-L274)

**Section sources**
- [concesion-acceso.ts:492-637](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L492-L637)
- [kh-grant-core.mjs:214-274](file://src/lib/kh-grant-core.mjs#L214-L274)

### Enrollment relationship

When a resource belongs to a program, the controller creates or updates an enrollment alongside the grant. Enrollment state depends on whether any valid concession remains:

- If another valid grant exists, enrollment stays `activa` or `completada`.
- If no valid grant remains and a certificate exists, enrollment becomes `en_revision`.
- If no valid grant remains and no certificate exists, enrollment becomes `revocada`.

This protects academic history: completion and certification states are not lost simply because access expired.

**Section sources**
- [concesion-acceso.ts:519-561](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L519-L561)
- [concesion-acceso.ts:763-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L763-L798)
- [kh-grant-core.mjs:284-308](file://src/lib/kh-grant-core.mjs#L284-L308)

### Download authorization

Private assets are never publicly downloadable by URL. Authorization checks the session, the grant, and the version scope before serving a file.

If a grant is revoked, expired, or suspended, the fallback legacy enrollment path cannot bypass the denial once the resource has been migrated or has grant history. This prevents expired access from continuing to work through older enrollment-only logic.

**Section sources**
- [kh-grant-core.mjs:310-404](file://src/lib/kh-grant-core.mjs#L310-L404)

### Sync and reservations integration

The sync layer maps formation resources, offers, and editions into reservations payloads. It computes SKU identifiers, publication readiness, availability configuration, commission overrides, and public URLs before calling the reservations API.

Sync outcomes are persisted on the offering and edition documents so operators can inspect synchronization status, errors, and generated slugs. Missing tokens, missing slugs, HTTP failures, and connection errors are recorded rather than silently dropped.

**Section sources**
- [reservas-sync.ts:10-35](file://src/lib/reservas-sync.ts#L10-L35)
- [reservas-sync.ts:146-182](file://src/lib/reservas-sync.ts#L146-L182)
- [reservas-sync.ts:184-361](file://src/lib/reservas-sync.ts#L184-L361)
- [reservas-sync.ts:363-483](file://src/lib/reservas-sync.ts#L363-L483)

## Data & State

### Access grant lifecycle

The access grant follows a small but strict lifecycle.

```mermaid
stateDiagram-v2
[*] --> Pendiente : "Event received"
Pendiente --> Activo : "Activation completes"
Activo --> Expirado : "Expiration event or time box ends"
Activo --> Revocado : "Refund, cancellation, or revocation"
Expirado --> Revocado : "Later revocation"
Revocado --> [*] : "Final state"
```

**Diagram sources**
- [schema.json:75-79](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L79)
- [concesion-acceso.ts:670-798](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L670-L798)

### Entitlement lifecycle

An accompanamiento entitlement begins as `activo` when units are granted. Its final state is derived from the aggregate of available, held, committed, consumed, penalized, revoked, and expired units.

| Condition | Derived state |
|---|---|
| No available, held, or committed units remain | `agotado` |
| Only revoked units remain | `revocado` |
| Only expired units remain | `expirado` |
| Any usable balance remains | `activo` |
| Operational review is required | `en_revision` |

**Section sources**
- [kh11-entitlements-core.mjs:91-102](file://src/lib/kh11-entitlements-core.mjs#L91-L102)
- [derecho-acompanamiento.ts:86-105](file://strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts#L86-L105)

### Key state transitions

| Transition | Trigger | Effect |
|---|---|---|
| `pendiente` → `activo` | Successful activation | Grant becomes usable |
| `activo` → `expirado` | Expiration event or time box | Access stops; enrollment recalculated |
| `activo` → `revocado` | Refund, cancellation, or revocation | Access stops immediately |
| `revocado` → `revocado` | Duplicate revocation | Idempotent tombstone or no-op |
| `activo` → `activo` | Duplicate activation | Idempotent reuse |
| `expirado` → `revocado` | Late revocation | Finalized denial |

### Ownership boundaries

- Identity, authentication, checkout, orders, availability, and reservations belong to the reservations system.
- Access rights belong to the formación system through `concesion-acceso`.
- Consumable accompanamiento entitlements belong to the entitlement ledger through `derecho-acompanamiento` and `movimiento-derecho`.
- Learning progress, evidence, and certificates belong to the learning domain and survive expiration.
- The grant is the shared truth between the learning portal and the account portal.

**Section sources**
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md:7-17](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L7-L17)
- [schema.json:1-137](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L137)

## Key Constraints & Boundaries

### Non-functional requirements

- Events are processed inside a transaction so that grants, enrollments, inbox records, entitlements, and movements stay consistent.
- Events are idempotent through `event_id`, `origin_dedup_key`, entitlement origin keys, and operation idempotency keys.
- Identity resolution rejects ambiguous matches and requires manual review instead of silent merging.
- Paid events validate currency and amount against the resolved offer, not untrusted client input.
- Private assets require a verified grant; legacy enrollment fallback cannot bypass revoked or expired grants for migrated resources.
- Entitlement operations reject negative quantities, zero or invalid amounts, unsupported movements, and balance invariant violations.
- Movement correlation enforces that holds, commitments, and reservations are settled against the correct base operation or reservation reference.

### Integration boundaries

- The integration route accepts signed webhooks from the reservations system.
- Free acquisition uses the same event processor as paid activation.
- Partner subscriptions are restricted to configured slugs or routes with explicit entitlement.
- The controller delegates resource, program, edition, offer, and version resolution to Strapi documents.
- KH-11 v2 events are translated into entitlement operations only when they carry a valid accompanamiento component and non-email beneficiary identifier.
- Sync operations persist success, error, or omitted outcomes on offerings and editions.

### Business constraints

- A concession is a right, not a session.
- Renewal is a new activation, not an automatic extension.
- Expiration denies future access but preserves learning history.
- Enrollment state reflects the aggregate of all valid grants for the same program.
- Time-boxed offers compute expiration from the offer unless an explicit expiration is provided.
- Version scope determines whether later resource versions remain accessible after the original grant date.
- Consumable entitlements track unit-level usage, penalties, restitutions, and expiry separately from access concessions.
- Balance invariants must hold after every entitlement transition.

**Section sources**
- [concesion-acceso.ts:129-179](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L129-L179)
- [concesion-acceso.ts:182-268](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L182-L268)
- [concesion-acceso.ts:452-477](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L452-L477)
- [concesion-acceso.ts:575-606](file://strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts#L575-L606)
- [kh-grant-core.mjs:113-140](file://src/lib/kh-grant-core.mjs#L113-L140)
- [kh-grant-core.mjs:142-206](file://src/lib/kh-grant-core.mjs#L142-L206)
- [kh-grant-core.mjs:310-404](file://src/lib/kh-grant-core.mjs#L310-L404)
- [kh11-entitlements-core.mjs:116-253](file://src/lib/kh11-entitlements-core.mjs#L116-L253)
- [kh11-entitlements-core.mjs:255-437](file://src/lib/kh11-entitlements-core.mjs#L255-L437)
- [kh11-v2-grant-core.mjs:40-164](file://src/lib/kh11-v2-grant-core.mjs#L40-L164)
- [derecho-acompanamiento.ts:425-677](file://strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts#L425-L677)
- [reservas-grant-handler.ts:7-43](file://src/lib/reservas-grant-handler.ts#L7-L43)
- [reservas-sync.ts:146-361](file://src/lib/reservas-sync.ts#L146-L361)