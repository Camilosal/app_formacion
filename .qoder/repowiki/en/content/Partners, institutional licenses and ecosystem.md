# Partners, institutional licenses and ecosystem

<cite>
**Referenced Files in This Document**
- [schema.json](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json)
- [licencia-institucional.ts](file://strapi/src/api/licencia-institucional/controllers/licencia-institucional.ts)
- [licencia-institucional.ts](file://strapi/src/api/licencia-institucional/services/licencia-institucional.ts)
- [schema.json](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json)
- [edicion-cohorte.ts](file://strapi/src/api/edicion-cohorte/controllers/edicion-cohorte.ts)
- [edicion-cohorte.ts](file://strapi/src/api/edicion-cohorte/services/edicion-cohorte.ts)
- [kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [licencias.ts](file://src/pages/api/mi-aprendizaje/licencias.ts)
- [licencias.ts](file://src/pages/api/operacion/licencias.ts)
- [iwagranja-commitment.ts](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts)
- [practice-event.ts](file://src/pages/api/integrations/ecosistema/practice-event.ts)
- [kh09-aliados-licencias-comunidad.test.mjs](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data--state)
- [Key Constraints & Boundaries](#key-constraints--boundaries)

## Product Overview

The Formation portal is the learning layer of the Iwage Hub. It exposes a public catalog, paid enrollment, an interactive classroom with practical missions, verifiable certificates, community contributions, and institutional licensing. From a business standpoint, this document focuses on how organizations acquire access through institutional licenses, how cohorts organize groups of learners, and how these capabilities connect to the wider Hub ecosystem.

Institutional licensing lets an organization such as a university, SENA center, company, or rural collective purchase a fixed number of seats. Learners can join through a shared redemption code or be assigned directly by an authorized coordinator. Cohorts group learners around a program, edition, schedule, instructor, location or virtual link, and they integrate with the Hub’s reservation system for capacity, slots and check-in. The ecosystem integration connects commitments, evidence and verified practice events from IwaGranja and other Hub applications back into Formation projects, lessons and portfolios.

The intended audience is business, product and end-user stakeholders. Technical terms are kept minimal; when needed, they appear only as short references to source files at the end of relevant sections.

## Core Business Flows

### Institutional license acquisition and activation

An organization signs a convention that defines its name, entity type, maximum seats, validity period, linked resources and optional coordinators. A unique redemption code is generated and stored only as a secure hash. Learners redeem the code in their portal account, or a coordinator assigns seats directly. Each successful activation creates an access grant for every linked resource and records the seat as active.

```mermaid
flowchart TD
Start(["Organization receives institutional license"]) --> RedeemOrAssign["Learner redeems code<br/>or coordinator assigns seat"]
RedeemOrAssign --> CheckLicense["Validate license state and dates"]
CheckLicense --> SeatAvailable{"Seat available<br/>and not already assigned?"}
SeatAvailable --> |No| Reject["Return business error:<br/>inactive, expired or quota exceeded"]
SeatAvailable --> |Yes| CreateGrant["Create access grant for linked resources"]
CreateGrant --> UpdateSeats["Mark seat active and update used count"]
UpdateSeats --> ReportAccess["Record learning event and show activated resources"]
ReportAccess --> End(["Learner has access until license expiry"])
```

**Diagram sources**
- [licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [licencias.ts:232-321](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L321)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [kh-licencias-core.mjs:157-200](file://src/lib/kh-licencias-core.mjs#L157-L200)

### Coordinator management and reporting

Authorized coordinators can assign or revoke seats for their institution. They also receive a progress summary that counts active seats, active enrollments, average progress and issued certificates. Coordinators do not automatically receive private learner data; privacy is enforced by matching seats to enrolled learners and filtering visible fields.

```mermaid
sequenceDiagram
participant Coordinator as "Coordinator"
participant Portal as "My Learning Licenses API"
participant License as "Institutional License"
participant Grants as "Access Grants"
participant Reports as "Progress Summary"
Coordinator->>Portal : "Request license list"
Portal->>License : "Fetch license and seats"
License-->>Portal : "Active seats and metadata"
Portal->>Reports : "Summarize enrollments and certificates"
Reports-->>Portal : "Aggregated metrics without private identifiers"
Portal-->>Coordinator : "Assigned and coordinated licenses"
Coordinator->>Portal : "Assign or revoke seat"
Portal->>Grants : "Activate or revoke grants per resource"
Grants-->>Portal : "Grant result"
Portal->>License : "Update seat status and used count"
Portal-->>Coordinator : "Updated active count"
```

**Diagram sources**
- [licencias.ts:21-91](file://src/pages/api/mi-aprendizaje/licencias.ts#L21-L91)
- [licencias.ts:197-230](file://src/pages/api/mi-aprendizaje/licencias.ts#L197-L230)
- [licencias.ts:232-321](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L321)
- [kh-licencias-core.mjs:144-155](file://src/lib/kh-licencias-core.mjs#L144-L155)
- [kh-licencias-core.mjs:202-241](file://src/lib/kh-licencias-core.mjs#L202-L241)

### Cohort lifecycle and Hub reservations

A cohort links a program, edition dates, schedule, location or URL, instructor, maximum capacity and operational flags. Its state moves from open to full, in progress, finished or canceled. Cohorts synchronize with the Hub’s reservation system so that slots, capacity and attendance remain consistent across Formación and Reservas.

```mermaid
stateDiagram-v2
[*] --> Open
Open --> Full : "Maximum capacity reached"
Open --> InProgress : "Start date reached"
InProgress --> Finished : "End date reached"
InProgress --> Cancelled : "Operational decision"
Full --> InProgress : "Start date reached"
Full --> Cancelled : "Operational decision"
Finished --> [*]
Cancelled --> [*]
```

**Diagram sources**
- [schema.json:52-56](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L52-L56)
- [schema.json:39-42](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L39-L42)
- [schema.json:80-90](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L80-L90)

### Ecosystem commitment and evidence flow

IwaGranja and other Hub applications can propose project commitments, accept them, share evidence and revoke consent. Formation validates the request signature, finds eligible projects and active cohort memberships, records idempotent inbox events and updates milestones, deliveries or portfolio items accordingly. This keeps practical work in external apps aligned with Formation’s portfolio and certification model.

```mermaid
sequenceDiagram
participant App as "Ecosystem App"
participant Integration as "Ecosystem Integration"
participant Inbox as "Event Inbox"
participant Projects as "User Projects"
participant Cohort as "Cohort Membership"
participant XAPI as "Learning Events"
App->>Integration : "Commitment or practice event"
Integration->>Integration : "Verify HMAC signature"
Integration->>Projects : "Resolve student identity and projects"
Projects-->>Integration : "Eligible project and milestones"
Integration->>Cohort : "Check active membership and edition"
Cohort-->>Integration : "Cohort reference"
Integration->>Inbox : "Save idempotent event"
Integration->>XAPI : "Record verified practice or access event"
Integration-->>App : "Accepted, confirmed or duplicate result"
```

**Diagram sources**
- [iwagranja-commitment.ts:61-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L61-L149)
- [practice-event.ts:36-292](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L292)

## Feature Module List

### Institutional license module

**Responsibility:** Represent an organizational agreement with a unique code, entity classification, seat limit, validity window, linked resources, editions and optional coordinators.

**User value:** Organizations buy predictable access for N learners. Learners activate access through a code or direct assignment. Coordinators manage seats and view aggregated progress.

**Acceptance criteria:**
- A license must have a unique code, organization name, entity type and maximum seat count.
- Redemption codes are normalized and stored only as hashes.
- Activation checks license state, start and end dates, existing assignments and remaining seats.
- Seats support direct assignment and code-based activation.
- Revocation removes active access and updates the used seat count.
- Progress summaries include active seats, active enrollments, average progress and issued certificates without exposing private learner details.

**Section sources**
- [schema.json:14-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L14-L79)
- [kh-licencias-core.mjs:20-64](file://src/lib/kh-licencias-core.mjs#L20-L64)
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [kh-licencias-core.mjs:144-241](file://src/lib/kh-licencias-core.mjs#L144-L241)
- [licencias.ts:108-195](file://src/pages/api/mi-aprendizaje/licencias.ts#L108-L195)
- [licencias.ts:232-321](file://src/pages/api/mi-aprendizaje/licencias.ts#L232-L321)
- [kh09-aliados-licencias-comunidad.test.mjs:143-206](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L143-L206)

### Operational license administration

**Responsibility:** Allow Hub super administrators to create, inspect and manage institutional licenses, set license states and perform seat operations.

**User value:** Hub operators control license creation, validate published resources, generate secure codes and coordinate seat distribution.

**Acceptance criteria:**
- Only Hub super administrators can create or modify institutional licenses.
- Creation requires a valid organization name, entity type, at least one published resource and seat limits within business bounds.
- License state changes are validated against allowed values.
- Seat assignment and revocation follow the same availability and grant rules as learner redemption.

**Section sources**
- [licencias.ts:21-60](file://src/pages/api/operacion/licencias.ts#L21-L60)
- [licencias.ts:62-157](file://src/pages/api/operacion/licencias.ts#L62-L157)
- [licencias.ts:159-250](file://src/pages/api/operacion/licencias.ts#L159-L250)

### Cohort and edition module

**Responsibility:** Model a specific offering of a program with dates, schedule, location or URL, instructor, capacity, synchronization status and relations to commercial offers, enrollments and access grants.

**User value:** Operations teams publish workshops, cohorts, events and activities with clear capacity and scheduling information. Learners see available sessions and enroll through the Hub checkout flow.

**Acceptance criteria:**
- An edition must link to a program and optionally to a knowledge resource.
- Capacity, dates, mode and synchronization fields are supported.
- States cover open, full, in progress, finished and canceled.
- Relations allow counting offers, enrollments and grants per cohort.

**Section sources**
- [schema.json:14-114](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L14-L114)

### Ecosystem integration module

**Responsibility:** Receive signed events from IwaGranja and other Hub applications, verify identity, enforce idempotency, update projects and milestones, record practice deliveries and emit learning events.

**User value:** Practical work done in ecosystem apps becomes part of Formation projects, lesson deliveries and verifiable learning records. Commitments can be accepted, previewed, shared and revoked while preserving auditability.

**Acceptance criteria:**
- Requests require a valid HMAC signature and canonical timestamp.
- Events are deduplicated by event identifier.
- Student identity is resolved or created without replacing external identifiers.
- Eligible projects and active cohort memberships are validated before accepting commitments.
- Evidence is validated against configured activities and versions.
- Idempotent inbox events and xAPI records are emitted even when downstream steps fail silently where appropriate.

**Section sources**
- [iwagranja-commitment.ts:36-149](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L36-L149)
- [practice-event.ts:17-292](file://src/pages/api/integrations/ecosistema/practice-event.ts#L17-L292)

## Data & State

### Core business entities

| Entity | Business meaning | Key attributes | Ownership boundary |
|---|---|---|---|
| Institutional license | Organizational agreement granting up to N seats | Unique code, organization name, entity type, redemption hash, maximum seats, used seats, validity dates, linked resources, linked editions, coordinators, seat list, state | Hub operator creates; organization coordinates; learner activates |
| Seat | One active beneficiary under a license | Email, subject key, name, state, grant code, activation path, timestamps | Stored inside the license; access granted through the Hub entitlement system |
| Cohort | Time-bound offering of a program | Code, title, program relation, dates, schedule, location or URL, capacity, instructor, synchronization fields, state, resource relation | Operations team publishes; Hub reservations manages capacity |
| Access grant | Entitlement for a learner to one or more resources | Origin, reference, offer code, subject key, resource slug, version scope, expiration | Created by checkout, free acquisition, eligibility or institutional activation |
| Ecosystem event | Verified action from another Hub application | Event ID, origin, type, reference, payload summary, processed timestamp | Written by Formation integration; consumed by projects, deliveries and learning analytics |

```mermaid
erDiagram
LICENCIA_INSTITUCIONAL {
string codigo
string organizacion_nombre
string tipo_entidad
string codigo_redencion_hash
integer cupo_maximo
integer cupos_usados
datetime vigencia_desde
datetime vigencia_hasta
string estado
}
EDICION_COHORTE {
string codigo
string titulo
datetime fecha_inicio
datetime fecha_fin
integer cupo_maximo
string instructor_nombre
string estado
string modalidad
}
RECURSO_CONOCIMIENTO {
string slug
string titulo
}
MATRICULA {
string estado
float progreso_pct
}
CONCESION_ACCESO {
string referencia
string oferta_codigo
string expira_at
}
EVENTOS_INBOX {
string event_id
string origen
string tipo_evento
string referencia
string estado
}
LICENCIA_INSTITUCIONAL ||--o{ SEAT : "contains"
LICENCIA_INSTITUCIONAL }o--o{ RECURSO_CONOCIMIENTO : "links"
LICENCIA_INSTITUCIONAL }o--o{ EDICION_COHORTE : "associates"
EDICION_COHORTE ||--o{ MATRICULA : "has"
EDICION_COHORTE ||--o{ CONCESION_ACCESO : "grants"
EVENTOS_INBOX ||--o{ EDICION_COHORTE : "references"
```

**Diagram sources**
- [schema.json:14-79](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L14-L79)
- [schema.json:14-114](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L14-L114)
- [licencias.ts:137-154](file://src/pages/api/mi-aprendizaje/licencias.ts#L137-L154)
- [licencias.ts:288-302](file://src/pages/api/mi-aprendizaje/licencias.ts#L288-L302)
- [iwagranja-commitment.ts:43-59](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L43-L59)
- [practice-event.ts:240-256](file://src/pages/api/integrations/ecosistema/practice-event.ts#L240-L256)

### Key state transitions

- **Institutional license:** `activa` → `pausada` → `expirada` → `revocada`. Only active licenses can assign seats. Validity dates prevent early activation and block expired agreements.
- **Seat:** `activo` → `revocado`. Revocation triggers grant revocation for each linked resource and reduces the active seat count.
- **Cohort:** `abierta` → `llena` → `en_curso` → `finalizada`, or any state → `cancelada`. Synchronization fields track pending, ok, error and omitted sync results with the reservation system.
- **Ecosystem commitment:** no acceptance → accepted → evidence recorded; accepted → revoked. Revoke blocks further evidence submission.
- **Practice event:** unprocessed → processed. Duplicate event IDs return success without creating a second record.

**Section sources**
- [schema.json:74-78](file://strapi/src/api/licencia-institucional/content-types/licencia-institucional/schema.json#L74-L78)
- [schema.json:52-56](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L52-L56)
- [schema.json:83-86](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L83-L86)
- [kh-licencias-core.mjs:76-102](file://src/lib/kh-licencias-core.mjs#L76-L102)
- [iwagranja-commitment.ts:121-144](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L121-L144)
- [practice-event.ts:65-76](file://src/pages/api/integrations/ecosistema/practice-event.ts#L65-L76)

### Data ownership boundaries

- The redemption code itself is never stored in plain form; only its hash is persisted.
- Coordinator roles identify administrative responsibility but do not automatically expose private learner data.
- Seat lists store email, subject key, name and grant metadata required for activation and revocation.
- Cohort synchronization fields belong to operations and should not be edited manually outside the intended sync workflow.
- Ecosystem events are append-only audit records; later processing may create or update projects, milestones and deliveries.

**Section sources**
- [kh-licencias-core.mjs:20-37](file://src/lib/kh-licencias-core.mjs#L20-L37)
- [kh-licencias-core.mjs:144-155](file://src/lib/kh-licencias-core.mjs#L144-L155)
- [licencias.ts:43-87](file://src/pages/api/mi-aprendizaje/licencias.ts#L43-L87)
- [schema.json:80-90](file://strapi/src/api/edicion-cohorte/content-types/edicion-cohorte/schema.json#L80-L90)
- [iwagranja-commitment.ts:43-59](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L43-L59)

## Key Constraints & Boundaries

### Business constraints

- Institutional licenses are limited by maximum seats. Once the active seat count reaches the limit, new activations are rejected with a clear business error.
- Licenses have explicit start and end validity. Early activation and expired agreements are blocked.
- Only Hub super administrators can create or change institutional licenses. Coordinators can manage seats only for licenses they are explicitly associated with.
- Cohort capacity is separate from license seats. A cohort can be full even when a license still has unused seats, or vice versa.
- Ecosystem integrations require signed requests. Invalid signatures, missing identities, ineligible projects or revoked commitments are rejected.

### Integration boundaries

- Institutional activation writes access grants through the access-grant endpoint and emits learning events through the xAPI channel.
- Cohort scheduling and capacity depend on the Hub reservation system. Local save does not guarantee remote sync; synchronization status is tracked separately.
- Ecosystem events are idempotent through event identifiers and inbox records. Downstream failures should not create phantom duplicates.
- Privacy-sensitive fields are filtered from coordinator views and public projections.

### Non-functional expectations

- Seat evaluation and grant building are deterministic and idempotent for repeated calls with the same beneficiary.
- Ecosystem endpoints reject malformed JSON, invalid actions and unverifiable signatures before touching persistent data.
- Progress summaries aggregate enrollments and certificates without returning private learner identifiers.

**Section sources**
- [kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [licencias.ts:21-26](file://src/pages/api/operacion/licencias.ts#L21-L26)
- [licencias.ts:62-67](file://src/pages/api/operacion/licencias.ts#L62-L67)
- [iwagranja-commitment.ts:61-79](file://src/pages/api/integrations/ecosistema/iwagranja-commitment.ts#L61-L79)
- [practice-event.ts:36-62](file://src/pages/api/integrations/ecosistema/practice-event.ts#L36-L62)
- [kh09-aliados-licencias-comunidad.test.mjs:143-206](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L143-L206)