# Partner and institution experience

<cite>
**Referenced Files in This Document**
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [licencias.ts (Mi Aprendizaje)](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [licencias.ts (Operación)](file://src/pages/api/operacion/licencias.ts)
- [aliados.astro](file://src/pages/operacion/aliados.astro)
- [schema.json (licencia-institucional)](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [controllers/licencia-institucional.ts](file://strapi/src/api/licencia-institucional/controllers/licencia-institucional.ts)
- [services/licencia-institucional.ts](file://strapi/src/api/licencia-institucional/services/licencia-institucional.ts)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [kh09-aliados-licencias-comunidad.test.mjs](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
</cite>

## Product Overview

The partner and institution experience extends the Hub Iwage learning portal beyond individual enrollment. It allows organizations to provision access for their members through institutional licenses, manage private cohorts, and operate a curated partner brand with progressive trust.

Three user roles are supported:

| Role | Primary value | Main capabilities |
|---|---|---|
| Student or member | Access courses through an organization agreement | Redeem an institutional code, see assigned licenses, activate resources, track progress, and receive certificates |
| Institutional coordinator | Manage seats and cohort outcomes without seeing private evidence | Assign seats, revoke seats, view license summary, and count cohort evidence submissions |
| Hub operator | Create and govern institutional agreements and partner brands | Create licenses, set states, assign or revoke seats, curate partner brands, and review producer profiles |

Institutional licenses are not open invitations. Each license has a maximum seat count, validity dates, one or more linked resources, and optionally one or more coordinators. Seats can be created directly by an administrator or redeemed by a student using a hashed redemption code. The same seat model is reused for private cohorts linked to a license.

Partner-facing capabilities include multi-brand curation, producer profiles, SSO-based operator access, and editorial governance that distinguishes between curated partners and autonomous verified partners.

This capability belongs to the KH-09 increment and is delivered as part of the active V3 product.

**Section sources**
- [kh-licencias-core.mjs:1-242](file://src/lib/kh-licencias-core.mjs#L1-L242)
- [licencias.ts (Mi Aprendizaje):21-328](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L328)
- [licencias.astro:62-70](file://src/pages/mi-aprendizaje/licencias.astro#L62-L70)
- [aliados.astro:78-98](file://src/pages/operacion/aliados.astro#L78-L98)
- [schema.json (licencia-institucional):1-81](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L1-L81)

## Core Business Flows

### Institutional license activation from a code

A student enters a code provided by their organization. The system normalizes the code, looks up its hash, validates the license state and validity window, checks whether the student already has a seat, enforces the maximum seat count, activates grants for linked resources, records the seat, and emits a learning event.

```mermaid
flowchart TD
Start["Student submits institutional code"] --> Normalize["Normalize and hash code"]
Normalize --> FindLicense["Find license by hashed code"]
FindLicense --> Found{"License found?"}
Found --> |No| NotFound["Return invalid code error"]
Found --> |Yes| ValidateState["Validate license state and validity window"]
ValidateState --> Valid{"License active and within validity?"}
Valid --> |No| LicenseError["Return inactive, not started, or expired error"]
Valid --> |Yes| SeatCheck["Check existing seat by email or subject key"]
SeatCheck --> Existing{"Seat already exists?"}
Existing --> |Yes| Idempotent["Return idempotent success"]
Existing --> |No| QuotaCheck{"Active seats below maximum?"}
QuotaCheck --> |No| QuotaExceeded["Return quota exceeded error"]
QuotaCheck --> |Yes| ActivateGrants["Activate grants for linked resources"]
ActivateGrants --> RecordSeat["Record seat and update used count"]
RecordSeat --> EmitEvent["Emit learning event"]
EmitEvent --> Success["Return activated license summary"]
```

**Diagram sources**
- [licencias.ts (Mi Aprendizaje):108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [kh-licencias-core.mjs:20-142](file://src/lib/kh-licencias-core.mjs#L20-L142)

### Coordinator seat assignment and revocation

An authorized coordinator can assign a seat to an email address or revoke an active seat. Assignment validates availability and creates grants for all linked resources. Revocation marks the seat revoked, revokes grants, and updates the active seat count.

```mermaid
sequenceDiagram
participant User as "Coordinator"
participant API as "Licenses API"
participant Strapi as "Strapi data layer"
participant Grants as "Access grant service"
User->>API : "Assign or revoke seat"
API->>Strapi : "Load license by code"
Strapi-->>API : "License and linked resources"
API->>API : "Verify coordinator authorization"
alt "Assign seat"
API->>API : "Evaluate seat availability"
API->>Grants : "Activate grants for each resource"
Grants-->>API : "Grant result"
API->>Strapi : "Update seats and used count"
else "Revoke seat"
API->>Grants : "Revoke grants for each resource"
API->>Strapi : "Mark seat revoked and update count"
end
API-->>User : "Updated seat summary"
```

**Diagram sources**
- [licencias.ts (Mi Aprendizaje):232-321](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L321)
- [licencias.ts (Operación):159-250](file://src/pages/api/operacion/licencias.ts#L159-L250)
- [kh-licencias-core.mjs:144-200](file://src/lib/kh-licencias-core.mjs#L144-L200)

### Private cohort evidence summary

A coordinator can request evidence counts for cohorts linked to a license. The endpoint loads associated cohorts, paginates processed commitment events, aggregates evidence counts and unique participants per cohort, and returns a non-personal summary.

```mermaid
flowchart TD
Request["Coordinator requests cohort evidence"] --> LoadLicense["Load license by code"]
LoadLicense --> CheckCoord{"Is caller coordinator?"}
CheckCoord --> |No| Forbidden["Return coordinator forbidden error"]
CheckCoord --> |Yes| LoadCohorts["Load linked cohorts"]
LoadCohorts --> Empty{"Any cohorts?"}
Empty --> |No| ReturnEmpty["Return empty cohort list"]
Empty --> |Yes| PaginateEvents["Paginate processed commitment events"]
PaginateEvents --> Aggregate["Aggregate evidence count and participant set per cohort"]
Aggregate --> ReturnSummary["Return cohort title, evidence count, and participant count"]
```

**Diagram sources**
- [licencias.ts (Mi Aprendizaje):197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)

### Partner brand and producer management

Hub operators can create or update a partner brand, adjust curation status and trust level, register producer profiles, and create institutional licenses. Non-superadmin operators only see brands they are allowed to manage.

```mermaid
flowchart TD
Operator["Operator opens Aliados page"] --> Auth["Authenticate as operator"]
Auth --> Scope{"Superadmin or brand-scoped operator?"}
Scope --> |Brand-scoped| FilterBrands["Filter brands by operator scope"]
Scope --> |Superadmin| LoadAll["Load all brands, producers, and licenses"]
FilterBrands --> Render["Render permitted UI"]
LoadAll --> Render
Render --> Action{"Create brand, producer, or license?"}
Action --> |Brand| UpsertBrand["Upsert partner brand"]
Action --> |Producer| UpsertProducer["Upsert producer profile"]
Action --> |License| CreateLicense["Create institutional license and return redemption code"]
```

**Diagram sources**
- [aliados.astro:13-76](file://src/pages/operacion/aliados.astro#L13-L76)
- [aliados.astro:265-320](file://src/pages/operacion/aliados.astro#L265-L320)
- [aliados.astro:413-435](file://src/pages/operacion/aliados.astro#L413-L435)

## Feature Module List

### Institutional license model

An institutional license represents an organizational agreement with a name, entity type, maximum seats, validity window, optional coordinator identifiers, linked resources, linked cohorts, and a seat registry. The public code is never stored; only its normalized hash is persisted.

| Field group | Purpose | Business rule |
|---|---|---|
| Identity | Identify the organization and agreement | `codigo` is required and unique |
| Organization | Describe the partner | Name is required; entity type selects a label |
| Capacity | Control how many members can use the license | Maximum seats must be at least 1; used seats are derived from active seats |
| Time | Control when the license may be used | Not-started and expired licenses reject activation |
| Access | Link resources and cohorts | Resources define what is granted; cohorts support cohort reporting |
| Coordination | Allow limited partner operations | Coordinators can manage seats and read summaries but do not get private evidence access |
| State | Govern lifecycle | Active, paused, expired, and revoked states are supported |

**Section sources**
- [schema.json (licencia-institucional):13-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L79)
- [kh-licencias-core.mjs:4-12](file://src/lib/kh-licencias-core.mjs#L4-L12)

### Redemption code generation and hashing

Redemption codes are generated with a configurable prefix and a fixed-length body. They are normalized before hashing, so whitespace and case differences do not change the stored hash. Only the hash is stored; the plain code is returned once during creation.

Key behaviors:

- Codes follow a predictable prefix format.
- Normalization removes spaces and uppercases input.
- Hashing uses a versioned salted prefix.
- Tail extraction supports short display codes.

**Section sources**
- [kh-licencias-core.mjs:14-42](file://src/lib/kh-licencias-core.mjs#L14-L42)
- [licencias.ts (Operación):106-140](file://src/pages/api/operacion/licencias.ts#L106-L140)

### Seat availability evaluation

Seat evaluation is the central business rule for institutional access. It validates the license object, state, validity window, existing seat, and quota.

Rules:

- Missing license returns not found.
- Inactive, paused, expired, or revoked licenses reject activation.
- A future start date rejects activation.
- An end date before now rejects activation.
- An existing active seat returns idempotent success.
- Active seats at or above the maximum return quota exceeded.
- Available capacity returns a new seat opportunity.

**Section sources**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [kh09-aliados-licencias-comunidad.test.mjs:143-206](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L143-L206)

### Coordinator role

A coordinator is identified by a subject key or email stored on the license. Hub superadmin and revisor operators bypass this check and are always treated as authorized for license operations.

Coordinator capabilities:

- Assign seats.
- Revoke seats.
- Read license summary.
- Read cohort evidence counts.

Coordinator limitations:

- No automatic access to private evidence.
- No administrative control over other licenses.
- Authorization is checked per license.

**Section sources**
- [kh-licencias-core.mjs:144-155](file://src/lib/kh-licencias-core.mjs#L144-L155)
- [licencias.ts (Mi Aprendizaje):232-250](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L250)

### Grant payload and access linkage

When a seat is activated, the system builds a grant payload that links the license, beneficiary, resource, edition, expiration, and metadata. The grant is then processed by the access grant service.

Important properties:

- Reference includes the license code.
- Offer code identifies the institutional package.
- Version scope is all versions.
- Expiration comes from the license validity end date.
- Metadata records license type, code, organization, and assignment method.

**Section sources**
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)
- [licencias.ts (Mi Aprendizaje):137-154](file://src/pages/api/mi-aprendizaje/licencias.ts#L137-L154)

### Progress summary

The institutional progress summary converts raw seats, enrollments, and certificates into a readable dashboard metric. It reports maximum seats, used seats, available seats, active beneficiaries, active enrollments, average progress, and issued certificates.

Average progress is computed only for matched active seats. Certificates are counted only when the certificate is not revoked and references an active enrollment.

**Section sources**
- [kh-licencias-core.mjs:202-241](file://src/lib/kh-licencias-core.mjs#L202-L241)
- [licencias.ts (Mi Aprendizaje):66-83](file://src/pages/api/mi-aprendizaje/licencias.ts#L66-L83)

### Partner brand and producer module

The Aliados page combines three responsibilities:

1. Partner brand curation and trust escalation.
2. Producer profile registration.
3. Institutional license creation.

Trust levels distinguish curated partners from autonomous verified partners. Curation status controls visibility and operational access. Superadmin-only sections allow full license creation and state changes.

**Section sources**
- [aliados.astro:18-76](file://src/pages/operacion/aliados.astro#L18-L76)
- [aliados.astro:103-149](file://src/pages/operacion/aliados.astro#L103-L149)
- [aliados.astro:209-263](file://src/pages/operacion/aliados.astro#L209-L263)
- [aliados.astro:265-320](file://src/pages/operacion/aliados.astro#L265-L320)

### Private storage and download boundary

Institutional access does not grant unrestricted file access. Private assets are downloaded only when a valid grant or legacy enrollment permits it. A revoked, expired, or suspended grant cannot be bypassed by legacy enrollment fallbacks if the resource is migrated or already has grant history.

This protects student evidence and private course materials while still allowing legitimate institutional access.

**Section sources**
- [kh-grant-core.mjs:310-404](file://src/lib/kh-grant-core.mjs#L310-L404)

## Data & State

### Institutional license state transitions

```mermaid
stateDiagram-v2
[*] --> Activa
Activa --> Pausada : "Pause license"
Pausada --> Activa : "Resume license"
Activa --> Expirada : "Validity ends"
Pausada --> Expirada : "Validity ends"
Activa --> Revocada : "Revoke license"
Pausada --> Revocada : "Revoke license"
Expirada --> Revocada : "Revoke license"
Revocada --> [*]
```

**Diagram sources**
- [schema.json (licencia-institucional):74-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L74-L78)
- [licencias.ts (Operación):143-157](file://src/pages/api/operacion/licencias.ts#L143-L157)

### Seat state transitions

```mermaid
stateDiagram-v2
[*] --> Activo
Activo --> Revocado : "Revoke seat"
Revocado --> [*]
```

**Diagram sources**
- [kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)
- [licencias.ts (Mi Aprendizaje):253-277](file://src/pages/api/mi-aprendizaje/licencias.ts#L253-L277)

### Key data ownership boundaries

| Data | Owner | Visibility |
|---|---|---|
| License identity and capacity | Hub operator | Visible to Hub operators and authorized coordinators |
| Redemption code | Created once by Hub operator | Plain code is returned only at creation; only hash is stored |
| Seats | License owner and Hub operator | Coordinator sees seat list and summary; no private evidence |
| Enrollments and progress | Student and Hub operator | Used to compute institutional summary |
| Certificates | Student and Hub operator | Counted when not revoked |
| Cohort evidence | Cohort and student | Aggregated as counts and participant sets |
| Partner brand and producer profile | Partner brand and producer | Controlled by curation and trust level |

### Relationship overview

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
json asientos_json
json coordinadores_subject_keys_json
}
RECURSO_CONOCIMIENTO {
string slug PK
string titulo
}
EDICION_COHORTE {
string documentId PK
string titulo
}
MATRICULA {
string documentId PK
string estudiante_subject_key
number progreso_pct
string estado
}
CERTIFICADO {
string documentId PK
string matricula_documentId FK
timestamp revocado_at
}
LICENCIA_INSTITUCIONAL ||--o{ RECURSO_CONOCIMIENTO : "links"
LICENCIA_INSTITUCIONAL ||--o{ EDICION_COHORTE : "cohort reference"
LICENCIA_INSTITUCIONAL ||--o{ MATRICULA : "enrollment aggregation"
MATRICULA ||--o{ CERTIFICADO : "produces"
```

**Diagram sources**
- [schema.json (licencia-institucional):13-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L79)
- [licencias.ts (Mi Aprendizaje):27-41](file://src/pages/api/mi-aprendizaje/licencias.ts#L27-L41)

## Key Constraints & Boundaries

### Business constraints

- A license must be active and within its validity window to activate a seat.
- A seat is idempotent for the same email or subject key.
- The maximum seat count is enforced before creating a new seat.
- At least one published resource must be linked to a license.
- A coordinator cannot access private evidence simply because they manage seats.
- A revoked seat revokes grants for all linked resources.
- A license can be paused, expired, or revoked by Hub operators.
- Partner brands require active curation for public visibility.
- Curated partners cannot publish directly from draft to published; autonomous verified partners can after passing pedagogical gates.

### Security and privacy constraints

- The redemption code is normalized and hashed before storage.
- The plain code is returned only during license creation.
- Private assets require a valid grant or eligible legacy enrollment.
- Legacy enrollment fallback is disabled for migrated resources or resources with grant history.
- Coordinator access is scoped to the license and does not imply global admin rights.
- Partner SSO payloads carry aliado identity and role claims.

### Integration boundaries

- Institutional activation calls the access grant service.
- Enrollment and certificate data are read to build summaries.
- Cohort evidence is aggregated from inbox events.
- Partner brand and producer data live under partner and producer content types.
- Institutional license persistence uses the Strapi `licencia-institucional` collection.

**Section sources**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [kh-licencias-core.mjs:144-200](file://src/lib/kh-licencias-core.mjs#L144-L200)
- [kh-grant-core.mjs:214-308](file://src/lib/kh-grant-core.mjs#L214-L308)
- [kh-grant-core.mjs:310-404](file://src/lib/kh-grant-core.mjs#L310-L404)
- [licencias.ts (Mi Aprendizaje):108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [licencias.ts (Operación):62-140](file://src/pages/api/operacion/licencias.ts#L62-L140)
- [aliados.astro:103-149](file://src/pages/operacion/aliados.astro#L103-L149)
- [kh09-aliados-licencias-comunidad.test.mjs:35-141](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L35-L141)