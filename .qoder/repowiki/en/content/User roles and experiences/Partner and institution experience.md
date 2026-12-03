# Partner and institution experience

<cite>
**Referenced Files in This Document**
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [licencias.astro (Mi Aprendizaje)](file://src/pages/mi-aprendizaje/licencias.astro)
- [licencias.ts (Mi Aprendizaje API)](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [licencias.ts (Operación API)](file://src/pages/api/operacion/licencias.ts)
- [licencia-institucional schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [edicion-cohorte schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [ADR-002: Access Grant and Enrollment Identity](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)
- [KH-09 Gate Evidence](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md)
- [KH-09 Staging Verification](file://scripts/verify-kh09-staging.mjs)
- [KH-09 License Tests](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
</cite>

## Product Overview

This document explains the partner-facing capabilities of the Iwage Hub training portal, focused on three related concepts:

- **Institutional licenses.** A contract between the Hub and an organization that grants a fixed number of seats to learners from that organization.
- **Private cohorts.** Cohort editions linked to an institutional license, used for workshops, cohort runs, or partner programs with their own schedule, location, instructor, and capacity.
- **Partner-facing capabilities.** The experiences available to learners activated by an institutional license and to authorized institutional coordinators who manage seats, view aggregated progress, and inspect shared evidence per cohort.

The product is the Iwage Hub training portal at `formacion.iwage.co`. It exposes a public catalog, paid enrollment, a learning classroom with assignments and evidence, verifiable certificates, community features, and institutional licenses. Institutional licenses are intended for educational institutions, unions, companies, and rural collectives that want to activate N seats without running a separate checkout flow for each learner.

The commercial model combines program offers, free acquisition, eligibility checks, access grants, renewals, and institutional licenses. Prices, eligibility rules, and renewals are business rules; this document describes them as user-facing behavior rather than implementation details.

| User role | Primary value | Main actions |
|---|---|---|
| Learner activated by an institution | Activate a code or receive a direct seat, then access linked resources and complete live missions. | Redeem an institutional code, view assigned licenses, enroll in linked resources, submit evidence, request certificates. |
| Institutional coordinator | Manage seats for their organization and see aggregated cohort metrics. | Assign seats, revoke seats, view average progress, count active enrollments and issued certificates, inspect shared evidence per cohort. |
| Hub operator | Create and govern institutional licenses. | Create licenses, set states, assign seats, revoke seats, list all licenses and summaries. |
| Hub superadmin | Authorize license creation and state changes. | Create or modify institutional licenses and change license states. |

## Core Business Flows

### Institutional license activation through a redemption code

An organization receives a unique redemption code. A learner signs into the portal, enters the code, and the system validates the license, its validity period, and seat availability before activating access.

```mermaid
flowchart TD
Start["Learner opens Licenses page"] --> Login["Portal session validated"]
Login --> EnterCode["Enter institutional code"]
EnterCode --> Normalize["Normalize and hash code"]
Normalize --> FindLicense["Find matching institutional license"]
FindLicense --> Valid{"License active<br/>and within validity?"}
Valid --> |No| Error["Return business error"]
Valid --> |Yes| SeatCheck{"Seat available<br/>or already assigned?"}
SeatCheck --> |Already assigned| Idempotent["Return idempotent success"]
SeatCheck --> |Available| ActivateGrant["Activate access grant for linked resources"]
ActivateGrant --> RecordSeat["Record seat in license"]
RecordSeat --> Success["Show activated license and linked resources"]
SeatCheck --> |Quota exceeded| QuotaError["Return 409 quota exceeded"]
```

**Diagram sources**
- [licencias.astro (Mi Aprendizaje):74-93](file://src/pages/mi-aprendizaje/licencias.astro#L74-L93)
- [licencias.ts (Mi Aprendizaje API):108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

### Direct seat assignment by a coordinator

A coordinator can assign a seat directly to an email address. The same availability rules apply: the license must be active, within its validity window, and have remaining seats.

```mermaid
sequenceDiagram
participant Coordinator as "Institutional Coordinator"
participant UI as "Licenses Page"
participant API as "Mi Aprendizaje Licenses API"
participant Strapi as "Strapi Data Layer"
participant Grants as "Access Grant System"
Coordinator->>UI : Submit email and optional name
UI->>API : POST assign_seat
API->>Strapi : Load license by code
API->>API : Check coordinator authorization
API->>API : Evaluate seat availability
API->>Grants : Activate grant for linked resources
Grants-->>API : Return subject key and grant code
API->>Strapi : Update license seats and used count
API-->>UI : Return updated seat count
UI-->>Coordinator : Refresh dashboard
```

**Diagram sources**
- [licencias.astro (Mi Aprendizaje):155-161](file://src/pages/mi-aprendizaje/licencias.astro#L155-L161)
- [licencias.astro (Mi Aprendizaje):216-237](file://src/pages/mi-aprendizaje/licencias.astro#L216-L237)
- [licencias.ts (Mi Aprendizaje API):232-321](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L321)

### Cohort evidence report for partners

A coordinator can request an aggregated report for cohorts linked to their license. The system counts processed evidence events and unique participants per cohort without exposing private learner data.

```mermaid
flowchart TD
Click["Coordinator clicks View shared evidence"] --> Auth["Verify coordinator role"]
Auth --> LoadCohorts["Load linked cohort editions"]
LoadCohorts --> HasCohorts{"Any linked cohorts?"}
HasCohorts --> |No| Empty["Return empty cohort list"]
HasCohorts --> |Yes| FetchEvents["Paginate processed evidence events"]
FetchEvents --> Aggregate["Aggregate evidence count and unique participants"]
Aggregate --> Report["Return cohort title, participants, and evidence count"]
```

**Diagram sources**
- [licencias.astro (Mi Aprendizaje):239-263](file://src/pages/mi-aprendizaje/licencias.astro#L239-L263)
- [licencias.ts (Mi Aprendizaje API):197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)

## Feature Module List

### Institutional license model

An institutional license represents an organizational agreement with a maximum number of active seats, one or more linked resources, optional validity dates, optional coordinators, and a list of seats.

| Field | Purpose | Business rule |
|---|---|---|
| `codigo` | Unique license identifier. | Required and unique. |
| `organizacion_nombre` | Organization name shown to learners and coordinators. | Required. |
| `tipo_entidad` | Category of partner. | Educational institution, SENA/guild, company, or rural collective. |
| `cupo_maximo` | Maximum active seats. | Minimum one; enforced during seat evaluation. |
| `cupos_usados` | Active seat counter. | Updated when seats are added or revoked. |
| `recursos` | Linked knowledge resources. | At least one published resource is required when creating a license. |
| `ediciones` | Linked cohort editions. | Used for partner cohort reporting. |
| `vigencia_desde` | License start date. | Enforced during seat evaluation. |
| `vigencia_hasta` | License expiry date. | Enforced during seat evaluation and grant expiration. |
| `coordinadores_subject_keys_json` | Authorized coordinators. | Superadmin and revisor roles bypass this check. |
| `asientos_json` | Seat records. | Each seat tracks email, optional subject key, status, grant code, entry method, and timestamps. |
| `estado` | License lifecycle state. | Active, paused, expired, or revoked. |

**Section sources**
- [licencia-institucional schema.json:1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)
- [kh-licencias-core.mjs:4-12](file://src/lib/kh-licencias-core.mjs#L4-L12)
- [kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)

### Redemption code generation and hashing

Redemption codes are generated with a stable prefix and random body. Only a SHA-256 hash is stored in the license record; the plain code is returned once to the operator who creates the license.

| Operation | Behavior |
|---|---|
| Generate code | Produces a prefixed alphanumeric code suitable for distribution. |
| Normalize code | Trims whitespace and converts to uppercase. |
| Hash code | Stores only the normalized SHA-256 hash. |
| Build code tail | Derives a short suffix used in deterministic license codes. |

**Section sources**
- [kh-licencias-core.mjs:14-42](file://src/lib/kh-licencias-core.mjs#L14-L42)
- [licencias.ts (Operación API):106-139](file://src/pages/api/operacion/licencias.ts#L106-L139)

### Seat availability and idempotency

Seat evaluation enforces license state, validity dates, existing seats, and maximum capacity. If a learner already has an active seat, the operation is idempotent and returns the existing seat instead of creating a duplicate.

| Condition | Result |
|---|---|
| License not found | Not found response. |
| License inactive, paused, expired, or revoked | Conflict response with business code. |
| Validity has not started | Conflict response. |
| Validity has ended | Conflict response. |
| Learner already has active seat | Idempotent success. |
| Quota reached | Conflict response with `institutional_quota_exceeded`. |
| Seat available | Success with room to add a new seat. |

**Section sources**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [kh09-aliados-licencias-comunidad.test.mjs:150-183](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L150-L183)

### Learner license experience

The learner-facing page shows:

- An input to redeem an institutional code.
- Assigned licenses with organization name, status, code, entry method, and links to linked resources.
- A coordinator panel when the current learner is also an authorized coordinator.

The page redirects unauthenticated users to the reservations portal login and preserves the return URL.

**Section sources**
- [licencias.astro (Mi Aprendizaje):1-60](file://src/pages/mi-aprendizaje/licencias.astro#L1-L60)
- [licencias.astro (Mi Aprendizaje):62-123](file://src/pages/mi-aprendizaje/licencias.astro#L62-L123)

### Coordinator dashboard

A coordinator sees:

- License code and organization name.
- Used and maximum seats.
- Average progress across matched enrollments.
- Number of issued certificates.
- Active seat list with email, name, and entry method.
- Actions to assign or revoke seats.
- A button to load shared evidence per linked cohort.

The coordinator view does not expose private evidence content. It aggregates processed evidence events and unique participant identifiers per cohort.

**Section sources**
- [licencias.astro (Mi Aprendizaje):125-186](file://src/pages/mi-aprendizaje/licencias.astro#L125-L186)
- [licencias.ts (Mi Aprendizaje API):66-87](file://src/pages/api/mi-aprendizaje/licencias.ts#L66-L87)
- [licencias.ts (Mi Aprendizaje API):197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)

### Hub operations for institutional licenses

Hub operators can list licenses with normalized seats and aggregated summaries. Only Hub superadmin or revisor roles may read the full license list. Only Hub superadmin may create or modify licenses.

Operations include:

- Listing licenses with summary metrics.
- Creating a license with organization, entity type, capacity, linked resources, validity dates, and coordinators.
- Setting license state.
- Assigning or revoking seats.
- Emitting access grant events for activation or revocation.

**Section sources**
- [licencias.ts (Operación API):21-60](file://src/pages/api/operacion/licencias.ts#L21-L60)
- [licencias.ts (Operación API):62-157](file://src/pages/api/operacion/licencias.ts#L62-L157)
- [licencias.ts (Operación API):159-250](file://src/pages/api/operacion/licencias.ts#L159-L250)

### Private cohorts

A cohort edition stores schedule, capacity, instructor, location or URL, event type, modality, QR requirement, session agenda, availability configuration, logistics notes, and relations to resources, commercial offers, enrollments, and access grants. Cohorts can be open, full, in progress, finished, or canceled.

For partners, cohorts matter because:

- They link to an institutional license.
- They group learners around a specific run.
- They provide a reference for aggregated evidence reports.
- They connect to enrollments and access grants.

**Section sources**
- [edicion-cohorte schema.json:1-109](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L1-L109)
- [licencias.ts (Mi Aprendizaje API):197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)

## Data & State

### Institutional license state machine

```mermaid
stateDiagram-v2
[*] --> Active
Active --> Paused : "Pause license"
Paused --> Active : "Resume license"
Active --> Expired : "Validity ends"
Paused --> Expired : "Validity ends"
Active --> Revoked : "Revoke license"
Paused --> Revoked : "Revoke license"
Expired --> [*]
Revoked --> [*]
```

**Diagram sources**
- [licencia-institucional schema.json:74-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L74-L78)
- [kh-licencias-core.mjs:5](file://src/lib/kh-licencias-core.mjs#L5)
- [licencias.ts (Operación API):143-157](file://src/pages/api/operacion/licencias.ts#L143-L157)

### Seat state transitions

```mermaid
stateDiagram-v2
[*] --> Active
Active --> Revoked : "Coordinator or operator revokes seat"
Revoked --> [*]
```

**Diagram sources**
- [kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)
- [licencias.ts (Mi Aprendizaje API):253-278](file://src/pages/api/mi-aprendizaje/licencias.ts#L253-L278)
- [licencias.ts (Operación API):177-202](file://src/pages/api/operacion/licencias.ts#L177-L202)

### Data ownership boundaries

| Data | Owner | Visibility |
|---|---|---|
| License metadata | Hub operator and authorized coordinators. | Organizational identity and license state. |
| Seats | License owner and Hub governance. | Email, name, status, grant code, and timestamps. |
| Cohort metadata | Resource owner and cohort operator. | Schedule, capacity, instructor, and logistics. |
| Evidence events | Learner and ecosystem integrations. | Aggregated counts and unique participant identifiers; no private content. |
| Access grants | Central access-grant system. | Rights to linked resources, not parallel user identities. |

The system keeps user identity, authentication, checkout, orders, reservations, refunds, and `/mi-cuenta` in the reservations application. The training application consumes that identity through SSO and activates access grants and enrollments through idempotent events.

**Section sources**
- [ADR-002: Access Grant and Enrollment Identity:1-18](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L1-L18)
- [licencias.ts (Mi Aprendizaje API):14-24](file://src/pages/api/mi-aprendizaje/licencias.ts#L14-L24)

### Key relationships

```mermaid
erDiagram
LICENCIA_INSTITUCIONAL {
string codigo PK
string organizacion_nombre
string tipo_entidad
integer cupo_maximo
integer cupos_usados
datetime vigencia_desde
datetime vigencia_hasta
string estado
}
RECURSO_CONOCIMIENTO {
string slug PK
string titulo
}
EDICION_COHORTE {
string codigo PK
string titulo
integer cupo_maximo
string estado
string tipo_evento
}
MATRICULA {
string documentId PK
float progreso_pct
}
CERTIFICADO {
string documentId PK
boolean revocado_at
}
EVENTO_INBOX {
string referencia FK
string tipo_evento
string estado
json payload_resumen_json
}
LICENCIA_INSTITUCIONAL ||--o{ RECURSO_CONOCIMIENTO : "links"
LICENCIA_INSTITUCIONAL ||--o{ EDICION_COHORTE : "links"
EDICION_COHORTE ||--o{ MATRICULA : "has"
MATRICULA ||--o{ CERTIFICADO : "produces"
EDICION_COHORTE ||--o{ EVENTO_INBOX : "aggregates evidence"
```

**Diagram sources**
- [licencia-institucional schema.json:13-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L79)
- [edicion-cohorte schema.json:13-106](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L13-L106)
- [licencias.ts (Mi Aprendizaje API):197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)

## Key Constraints & Boundaries

### Business constraints

- An institutional license must be active and within its validity window to activate seats.
- A seat cannot exceed `cupo_maximo`.
- Redemptions are idempotent for learners who already hold an active seat.
- Coordinators can only act on licenses where they are authorized.
- Hub operators can list licenses; only Hub superadmin or revisor roles may read the full list.
- Only Hub superadmin may create or modify institutional licenses.
- License state changes require valid codes and allowed states.
- Seat revocation updates the active seat count and emits a revocation event for linked resources.
- Cohort evidence reports aggregate processed events and unique participants; they do not expose private evidence content.

### Integration boundaries

- Identity and commerce remain in the reservations application.
- Access rights are centralized through access grants.
- Institutional activations emit `grant.activated` events.
- Seat revocations emit `grant.revoked` events.
- Cohort evidence aggregation reads processed evidence events referenced by cohort document IDs.
- The learner page redirects to the reservations portal when there is no portal session.

### Quality and roadmap commitment

Institutional licenses, partner coordination, and cohort evidence reporting belong to KH-09. The gate documentation lists the license module, its APIs, and the coordinator view as part of the verified scope. Staging verification asserts code redemption, email assignment, quota blocking, and coordinator summary behavior.

**Section sources**
- [KH-09 Gate Evidence:21-31](file://docs/kh-00/GATE-KH-09-EVIDENCIAS.md#L21-L31)
- [KH-09 Staging Verification:433-441](file://scripts/verify-kh09-staging.mjs#L433-L441)
- [kh09-aliados-licencias-comunidad.test.mjs:150-183](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L150-L183)