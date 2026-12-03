# Partners, institutional licenses and ecosystem

<cite>
**Referenced Files in This Document**
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [licencia-institucional schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [operacion/licencias.ts](file://src/pages/api/operacion/licencias.ts)
- [mi-aprendizaje/licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [edicion-cohorte schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [concesion-acceso schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
- [kh09-aliados-licencias-comunidad.test.mjs](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
- [AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md](file://docs/Fase 2/AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md)
</cite>

## Product Overview

The Hub Iwage learning portal provides public catalogs, paid enrollment, a live classroom with assignments and peer review, verifiable certificates, community participation, and **institutional licensing**. From a business standpoint, institutional licensing lets organizations such as universities, unions, companies, and rural collectives purchase or receive a fixed number of seats that grant their members access to selected programs without each person going through an individual checkout.

The product serves four main audiences:

| Audience | Business role | Value delivered by this page |
|---|---|---|
| Student | Learner who discovers, enrolls, completes missions, earns certificates and builds a portfolio | One-time activation of an institutional seat; unified view of assigned licenses and resources |
| Editorial and operations team | Content creators and operators running cohorts and reviewing evidence | Creation, state control and seat management for institutional agreements |
| Partner and institution | Organization buying or receiving a license pool | A shared quota, optional coordinator, cohort linkage and progress reporting |
| Governance | Superadmin and revisor roles managing editorial and operational scope | Restricted creation and modification of institutional licenses |

The commercial model combines program and brand offers, free acquisition, eligibility checks, time-limited access grants, renewals, and institutional licenses per cohort. Licensing is not a separate product; it is a **shared entitlement bundle** that feeds the same access-granting engine used by free, paid, reservation-based and subscription flows.

**Section sources**
- [kh-licencias-core.mjs:4-12](file://src/lib/kh-licencias-core.mjs#L4-L12)
- [licencia-institucional schema.json:3-8](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L3-L8)
- [AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md:29](file://docs/Fase 2/AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md#L29)

## Core Business Flows

### Institutional license lifecycle

An institutional license represents an agreement between the Hub and an organization. It has a unique code, an organization name, entity type, validity window, maximum seats, linked resources, linked cohorts, optional coordinators, and a seat list. The license can be active, paused, expired, or revoked.

```mermaid
flowchart TD
Start["Create institutional license"] --> Validate["Validate organization, entity type, resources and seats"]
Validate --> GenerateCode["Generate unique redemption code and internal agreement code"]
GenerateCode --> Persist["Persist hashed code, validity, quota and metadata"]
Persist --> AssignSeat["Assign beneficiary seat"]
AssignSeat --> CheckQuota{"Active seats below maximum?"}
CheckQuota --> |No| Reject["Reject with quota exceeded"]
CheckQuota --> |Yes| ActivateGrant["Activate access grant for linked resources"]
ActivateGrant --> UpdateSeats["Update seat list and used quota"]
UpdateSeats --> Monitor["Track enrollments, progress and certificates"]
Monitor --> RenewOrRevoke{"Renew or revoke?"}
RenewOrRevoke --> |Renew| ExtendValidity["Extend validity and continue grants"]
RenewOrRevoke --> |Revoke| RevokeGrant["Revoke seat and access grant"]
RevokeGrant --> End(["License closed"])
ExtendValidity --> Monitor
Reject --> End
```

**Diagram sources**
- [licencia-institucional schema.json:13-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L78)
- [kh-licencias-core.mjs:20-142](file://src/lib/kh-licencias-core.mjs#L20-L142)
- [operacion/licencias.ts:78-140](file://src/pages/api/operacion/licencias.ts#L78-L140)

### Seat assignment and redemption

There are two business paths to activate a seat:

1. **Direct assignment:** An operator or authorized coordinator assigns a beneficiary email. The system validates the license state, checks whether the beneficiary already has a seat, verifies the remaining quota, activates the access grant, and records the seat.
2. **Redemption code:** A learner enters a shared institutional code. The system hashes the code, finds the license, evaluates availability, activates the grant, and records the seat.

Both paths use idempotency so that repeated requests do not create duplicate seats. If the beneficiary already has an active seat, the response reports success without creating a new grant.

```mermaid
sequenceDiagram
participant User as "Beneficiary"
participant Portal as "Mi Aprendizaje License Page"
participant API as "Learning License API"
participant License as "Institutional License"
participant Grant as "Access Grant Engine"
User->>Portal : Enter institutional code
Portal->>API : POST redeem action
API->>License : Find license by hashed code
License-->>API : License record
API->>License : Evaluate state, validity and quota
License-->>API : Availability result
alt Already has seat
API-->>Portal : Idempotent success
else Quota available
API->>Grant : Activate grant for linked resources
Grant-->>API : Subject key and grant code
API->>License : Record seat and update used quota
API-->>Portal : Activation result
else Invalid or full
API-->>Portal : Error with business reason
end
```

**Diagram sources**
- [mi-aprendizaje/licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)

### Coordinator experience

An institutional coordinator is identified by subject key or email stored on the license, or by Hub superadmin/revisor role. Coordinators can:

- View aggregated metrics for their license.
- See active seats.
- Assign additional seats up to the maximum.
- Revoke seats when access must be withdrawn.
- Query cohort evidence from the wider Hub ecosystem.

Coordinators do not automatically receive private personal data beyond what is required for seat management. The system distinguishes between being a coordinator and having unrestricted administrative access.

**Section sources**
- [kh-licencias-core.mjs:144-155](file://src/lib/kh-licencias-core.mjs#L144-L155)
- [mi-aprendizaje/licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [licencias.astro:125-186](file://src/pages/mi-aprendizaje/licencias.astro#L125-L186)

### Cohort integration

Cohorts represent scheduled editions of workshops, cohorts, events, days, or activities. They carry dates, maximum capacity, instructor information, location or URL, mode, agenda, availability configuration, and relations to resources, commercial offers, enrollments and access grants.

From a business perspective, an institutional license can link to one or more cohorts. This allows an organization to offer both asynchronous resources and time-bound experiences under the same agreement. Cohort evidence can be aggregated for coordinators by querying processed events associated with the linked cohort references.

```mermaid
erDiagram
LICENCIA_INSTITUCIONAL {
string codigo PK
string organizacion_nombre
enum tipo_entidad
integer cupo_maximo
integer cupos_usados
datetime vigencia_desde
datetime vigencia_hasta
enum estado
}
RECURSO_CONOCIMIENTO {
string slug PK
string titulo
}
EDICION_COHORTE {
string codigo PK
string titulo
datetime fecha_inicio
datetime fecha_fin
integer cupo_maximo
enum estado
string modalidad
}
MATRICULA {
string documentId PK
string subject_key
float progreso_pct
}
CONCESION_ACCESO {
string codigo PK
string subject_key
string origen_activacion
string version_scope
datetime expira_at
enum estado
}
LICENCIA_INSTITUCIONAL ||--o{ RECURSO_CONOCIMIENTO : "grants access to"
LICENCIA_INSTITUCIONAL ||--o{ EDICION_COHORTE : "links to cohorts"
EDICION_COHORTE ||--o{ MATRICULA : "has enrollments"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "issues access grants"
MATRICULA ||--o{ CONCESION_ACCESO : "receives grants"
```

**Diagram sources**
- [licencia-institucional schema.json:13-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L78)
- [edicion-cohorte schema.json:13-107](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L13-L107)
- [concesion-acceso schema.json:13-135](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L13-L135)

**Section sources**
- [edicion-cohorte schema.json:3-107](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L3-L107)
- [mi-aprendizaje/licencias.ts:197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)

## Feature Module List

### Institutional license contract

**Responsibility:** Define the legal and commercial boundary of an organization’s access pool.

**User value:** Organizations get predictable access, clear validity, and measurable usage instead of per-person purchases.

**Acceptance criteria:**

- Each license has a unique agreement code and a hashed redemption code.
- Entity types include educational institutions, SENA/guilds, companies, and rural collectives.
- Maximum seats are enforced at assignment time.
- Validity windows prevent activation before start or after expiration.
- States support active, paused, expired, and revoked lifecycles.
- Linked resources define which knowledge products are included.
- Linked cohorts connect the license to scheduled experiences.

**Section sources**
- [licencia-institucional schema.json:13-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L78)
- [kh-licencias-core.mjs:4-12](file://src/lib/kh-licencias-core.mjs#L4-L12)

### Seat registry and quota control

**Responsibility:** Track beneficiaries, entry method, timestamps, revocation and grant identifiers.

**User value:** Institutions can see exactly who has activated access and how many seats remain.

**Acceptance criteria:**

- Seats store email, optional subject key, name, status, grant code, entry method and timestamps.
- Direct and code-based entries are distinguished.
- Revoked seats are recorded with a timestamp.
- Active seat count cannot exceed the configured maximum.
- Duplicate activation for the same beneficiary is idempotent.

**Section sources**
- [kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)
- [kh-licencias-core.mjs:104-142](file://src/lib/kh-licencias-core.mjs#L104-L142)

### Redemption code handling

**Responsibility:** Provide a secure, shareable activation mechanism without storing plain codes.

**User value:** Institutions can distribute activation links or codes safely while keeping sensitive values hashed.

**Acceptance criteria:**

- Codes are normalized and uppercased before hashing.
- Hashes are unique per license.
- Code tails are preserved for display and queue identification.
- Invalid or expired codes return explicit business errors.

**Section sources**
- [kh-licencias-core.mjs:20-42](file://src/lib/kh-licencias-core.mjs#L20-L42)
- [mi-aprendizaje/licencias.ts:108-135](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L135)

### Access grant integration

**Responsibility:** Convert institutional entitlement into an immutable, independently verifiable access grant.

**User value:** Institutional access participates in the same certification, version scope, expiry and audit model as other acquisition channels.

**Acceptance criteria:**

- Grants record origin, deduplication key, resource reference, version scope and expiration.
- Institutional grants use `paquete` origin and `institucional` snapshot.
- Version scope defaults to all versions unless otherwise specified.
- Expiration follows the license validity when present.
- Revocation triggers a corresponding grant event.

**Section sources**
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)
- [concesion-acceso schema.json:75-135](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L75-L135)

### Operator license administration

**Responsibility:** Allow Hub superadmins to create, inspect and manage institutional licenses.

**User value:** Centralized governance prevents unauthorized license creation and ensures consistent commercial rules.

**Acceptance criteria:**

- Only superadmin can create or modify licenses.
- At least one published resource must be linked.
- Redemption code is generated if none is provided.
- State changes require valid codes and states.
- Seat assignment and revocation validate emails and quotas.

**Section sources**
- [operacion/licencias.ts:17-26](file://src/pages/api/operacion/licencias.ts#L17-L26)
- [operacion/licencias.ts:62-140](file://src/pages/api/operacion/licencias.ts#L62-L140)
- [operacion/licencias.ts:159-250](file://src/pages/api/operacion/licencias.ts#L159-L250)

### Learner license activation page

**Responsibility:** Present assigned licenses, allow code redemption and expose coordinator actions when authorized.

**User value:** Learners have a single, branded entry point to activate institutional access and see related resources.

**Acceptance criteria:**

- Unauthenticated users are redirected to account login.
- Assigned licenses show organization, state, source and linked resources.
- Code input accepts uppercase codes and shows feedback.
- Coordinator sections appear only when the user is authorized.
- Errors are shown without exposing internal details.

**Section sources**
- [licencias.astro:11-59](file://src/pages/mi-aprendizaje/licencias.astro#L11-L59)
- [licencias.astro:74-123](file://src/pages/mi-aprendizaje/licencias.astro#L74-L123)
- [licencias.astro:189-280](file://src/pages/mi-aprendizaje/licencias.astro#L189-L280)

### Cohort evidence aggregation

**Responsibility:** Let coordinators see how many participants and shared evidences are associated with linked cohorts.

**User value:** Institutions can measure engagement across synchronous and asynchronous components without exporting raw personal data.

**Acceptance criteria:**

- Only authorized coordinators can request cohort evidence.
- Evidence is filtered by processed events and cohort references.
- Results include cohort title, participant count and evidence count.
- Empty cohort lists are reported clearly.

**Section sources**
- [mi-aprendizaje/licencias.ts:197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)
- [licencias.astro:239-263](file://src/pages/mi-aprendizaje/licencias.astro#L239-L263)

## Data & State

### Institutional license data model

| Field | Business meaning | Notes |
|---|---|---|
| `codigo` | Unique agreement identifier | Required and unique |
| `organizacion_nombre` | Organization name | Required |
| `organizacion_nit_o_ref` | Optional tax or external reference | Free text |
| `tipo_entidad` | Legal or organizational category | Educational, SENA/guild, company, rural collective |
| `codigo_redencion_hash` | Secure hash of shared code | Unique; plain code is not stored |
| `codigo_cola` | Display tail of the code | Used for queues and UI |
| `cupo_maximo` | Maximum active seats | Minimum one |
| `cupos_usados` | Count of active seats | Derived from seat list |
| `recursos` | Included knowledge resources | Many-to-many |
| `ediciones` | Linked cohorts | Many-to-many |
| `vigencia_desde` | License start date | Optional |
| `vigencia_hasta` | License expiration date | Optional |
| `coordinadores_subject_keys_json` | Authorized coordinators | Subject keys and/or emails |
| `asientos_json` | Beneficiary seat registry | JSON array |
| `metadata_json` | Additional license metadata | JSON |
| `estado` | Contract lifecycle | Active, paused, expired, revoked |

**Section sources**
- [licencia-institucional schema.json:13-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L13-L78)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Activa
Activa --> Pausada : "Pause by operator"
Pausada --> Activa : "Resume by operator"
Activa --> Expirada : "Validity ends"
Activa --> Revocada : "Revoke by operator"
Pausada --> Expirada : "Validity ends"
Pausada --> Revocada : "Revoke by operator"
Expirada --> Revocada : "Close contract"
Revocada --> [*]
```

**Diagram sources**
- [kh-licencias-core.mjs:5](file://src/lib/kh-licencias-core.mjs#L5)
- [licencia-institucional schema.json:74-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L74-L78)

### Seat ownership boundaries

Seat ownership is tied to either the beneficiary email or the platform subject key. This supports two scenarios:

- Users activating through their portal session.
- Beneficiaries managed by institutions without a prior portal identity.

The seat registry does not replace student or grant records. It is a license-level ledger that complements the access-grant model.

**Section sources**
- [kh-licencias-core.mjs:44-64](file://src/lib/kh-licencias-core.mjs#L44-L64)
- [kh-licencias-core.mjs:104-122](file://src/lib/kh-licencias-core.mjs#L104-L122)

### Progress and certificate summary

The license summary aggregates active seats, enrolled students matched by subject key, average progress and issued certificates. Certificates are counted only when they are not revoked and belong to a matching enrollment.

This summary is intended for institutional reporting, not for replacing detailed student records.

**Section sources**
- [kh-licencias-core.mjs:202-241](file://src/lib/kh-licencias-core.mjs#L202-L241)

## Key Constraints & Boundaries

### Commercial constraints

- Institutional licenses are **not unlimited**. The maximum seat count is enforced during every assignment.
- Activation is blocked if the license is inactive, not yet started, or already expired.
- A beneficiary cannot consume more than one active seat for the same license.
- Redemptions are idempotent; repeated attempts return the existing seat rather than creating duplicates.
- At least one published resource must be linked to a license.
- Only Hub superadmin can create or modify institutional licenses.
- Coordinators can manage seats for their license but cannot create licenses.

**Section sources**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [operacion/licencias.ts:62-67](file://src/pages/api/operacion/licencias.ts#L62-L67)
- [mi-aprendizaje/licencias.ts:232-321](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L321)

### Integration boundaries with the wider Hub ecosystem

| Boundary | Direction | Business rule |
|---|---|---|
| Access grants | Outbound | Institutional entitlement becomes an immutable grant with deduplication, version scope and expiration |
| Enrollments | Read and match | Progress and certificates are matched by subject key for institutional summaries |
| Cohorts | Bidirectional | Licenses link to cohorts; cohort events feed evidence aggregation |
| Reservations | External dependency | Paid and cohort-related flows depend on the reservations system; synchronization gaps must be reconciled |
| Community and allies | Indirect | Partner brands and community contributions are governed separately from institutional licenses |

The audit report notes that commercial and delivery flows involve catalog, availability, checkout, payment, event persistence, inbox processing and access grants. For institutional licenses, the same grant engine is reused, but the commercial trigger is the license agreement rather than a direct checkout.

**Section sources**
- [AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md:29](file://docs/Fase 2/AUDITORIA-ESTADO-Y-PUESTA-EN-MARCHA-2026-12-03.md#L29)
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)

### Security and privacy constraints

- Redemption codes are stored as hashes, not plaintext.
- Coordinators are authenticated by subject key or email, not by unrestricted admin rights.
- Private evidence and downloads are accessed only with verified permission.
- Public projections avoid exposing private fields such as private email addresses.
- Learning events emitted for institutional activation include contextual metadata without unnecessary personal data.

**Section sources**
- [kh-licencias-core.mjs:33-37](file://src/lib/kh-licencias-core.mjs#L33-L37)
- [kh-licencias-core.mjs:144-155](file://src/lib/kh-licencias-core.mjs#L144-L155)
- [mi-aprendizaje/licencias.ts:174-185](file://src/pages/api/mi-aprendizaje/licencias.ts#L174-L185)

### Quality and roadmap commitment

Institutional licensing is part of the KH-09 increment focused on partners, alliances, licenses and community. Tests verify hybrid codes, shared quotas, coordinator authorization, idempotent redemption, progress summaries and grant payloads. This means the feature is treated as a product gate with evidence, not an experimental script.

**Section sources**
- [kh09-aliados-licencias-comunidad.test.mjs:143-206](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L143-L206)