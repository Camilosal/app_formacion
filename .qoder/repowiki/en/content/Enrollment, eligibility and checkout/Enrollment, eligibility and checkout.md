# Enrollment, eligibility and checkout

<cite>
**Referenced Files in This Document**
- [src/pages/api/checkout/iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [src/pages/api/checkout/disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [src/lib/free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [src/pages/api/aula/inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [src/lib/reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [src/pages/api/integrations/reservas/access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [src/pages/api/integrations/reservas/enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [src/lib/kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [src/lib/reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [strapi/src/api/matricula/content-types/matricula/schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md](file://docs/kh-00/CONTRATOS-API-VIGENTES.md)
</cite>

## Product Overview

This document explains how a learner enrolls in the Iwagé Hub learning portal. It covers what makes a resource eligible, which commercial offers are available, how pricing is resolved, how paid checkout works with the Hub reservations system, how free enrollment differs, and what access the learner receives afterward.

The portal exposes public catalogs of resources and programs, paid enrollment, an online classroom with progress and practical submissions, verifiable certificates, community features, and institutional licenses. Learners discover offerings, verify eligibility, choose an offer or cohort, complete payment or free acquisition, and then receive access to their personal library, classroom content, evidence submission, and certification paths.

The enrollment experience is intentionally split into two flows:

| Flow | When it applies | Main outcome |
|---|---|---|
| Free acquisition | The selected offer is marked as free and meets publication and availability rules | An access grant is created; learners without a verified portal account receive a magic-link email to activate their account |
| Paid checkout | The selected offer has a price greater than zero | A reservation or order is created in the Hub reservations system; after payment, the reservations system notifies the portal to activate grants and enrollments |

Eligibility is not decided by the browser. The backend evaluates the resource version, required assets, edition capacity, commercial availability, and offer rules before creating any reservation, order, grant, or enrollment.

**Section sources**
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:17-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L17-L38)
- [src/lib/kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [src/lib/kh-resource-loader.ts:123-163](file://src/lib/kh-resource-loader.ts#L123-L163)

## Core Business Flows

### Eligibility evaluation

Before any purchase or free enrollment, the backend loads a resource bundle that includes the knowledge resource, versions, active assets, commercial offers, and cohorts. It then selects the requested offer and evaluates release readiness.

Eligibility can fail for several business reasons:

- The resource or its active version is not ready.
- Required assets are missing.
- The commercial offer is paused, sold out, withdrawn, or set to presale when presale is disabled.
- The selected cohort is not open.
- A cohort has reached its maximum capacity.
- For events requiring a physical or scheduled slot, no valid slot was selected.
- The resource does not yet have a mapping to the reservations system.

```mermaid
flowchart TD
Start["Learner chooses resource or program"] --> LoadBundle["Load resource bundle<br/>versions, assets, offers, editions"]
LoadBundle --> SelectOffer["Select offer by code, edition, or default rule"]
SelectOffer --> PresaleCheck{"Offer is presale?"}
PresaleCheck --> |Yes| RejectPresale["Reject presale in V1"]
PresaleCheck --> |No| Readiness["Evaluate release readiness"]
Readiness --> Ready{"Resource ready?"}
Ready --> |No| RejectReadiness["Return blockers and visible availability state"]
Ready --> OfferType{"Free or paid?"}
OfferType --> |Free| FreeFlow["Validate identity, edition, capacity,<br/>ensure client, create grant"]
OfferType --> |Paid| PaidFlow["Validate identity, phone, edition,<br/>slot if required, ensure client,<br/>create reservation or order"]
FreeFlow --> AccessResult["Return grant, enrollment, portal URLs"]
PaidFlow --> CheckoutUrl["Return checkout URL from reservations system"]
CheckoutUrl --> PaymentNotification["Reservations system sends access-grant webhook"]
PaymentNotification --> GrantActivation["Activate grants and enrollments"]
```

**Diagram sources**
- [src/lib/kh-resource-loader.ts:14-163](file://src/lib/kh-resource-loader.ts#L14-L163)
- [src/pages/api/checkout/iniciar.ts:59-144](file://src/pages/api/checkout/iniciar.ts#L59-L144)
- [src/lib/free-acquisition-handler.ts:61-168](file://src/lib/free-acquisition-handler.ts#L61-L168)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:29-38](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L29-L38)

**Section sources**
- [src/lib/kh-resource-loader.ts:14-163](file://src/lib/kh-resource-loader.ts#L14-L163)
- [src/pages/api/checkout/iniciar.ts:59-144](file://src/pages/api/checkout/iniciar.ts#L59-L144)
- [src/lib/free-acquisition-handler.ts:61-168](file://src/lib/free-acquisition-handler.ts#L61-L168)

### Paid checkout through the Hub reservations system

Paid checkout starts at the checkout endpoint. The backend validates the request, resolves the offer and price exclusively on the server, checks edition availability, maps the resource to the reservations system, ensures the client exists there, and creates either a reservation or an order.

For presencial or event-style resources that require a time slot, the learner must select an available slot before checkout. Slot availability is fetched from the reservations system through the availability endpoint, which filters slots with remaining capacity.

After the frontend calls `POST /api/checkout/iniciar`, the backend returns a checkout URL from the reservations system. The learner completes payment outside this application. Once payment succeeds, the reservations system sends an HMAC-signed webhook to `/api/integrations/reservas/access-grant` or `/api/integrations/reservas/enrollment`. That webhook activates grants and enrollments, sends a welcome email when appropriate, and emits formation events.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Portal as "Formacion portal"
participant Reservas as "Hub reservations system"
participant Strapi as "Strapi database"
Learner->>Portal : "GET availability for resource"
Portal->>Reservas : "Request available slots"
Reservas-->>Portal : "Slots with remaining capacity"
Learner->>Portal : "POST initiate checkout"
Portal->>Portal : "Resolve offer, price, edition, readiness"
Portal->>Reservas : "Create reservation or order"
Reservas-->>Portal : "Checkout URL and order data"
Portal-->>Learner : "Redirect to reservations checkout"
Learner->>Reservas : "Complete payment"
Reservas->>Portal : "HMAC access-grant webhook"
Portal->>Strapi : "Process grant activation"
Strapi-->>Portal : "Grant and enrollment result"
Portal-->>Learner : "Welcome email and portal access"
```

**Diagram sources**
- [src/pages/api/checkout/disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)
- [src/pages/api/checkout/iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [src/lib/reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:35-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L35-L69)

**Section sources**
- [src/pages/api/checkout/iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [src/pages/api/checkout/disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)
- [src/lib/reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:35-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L35-L69)

### Free acquisition flow

Free acquisition uses a separate endpoint. It validates name and email, loads the resource bundle, selects an offer, rejects presale, evaluates readiness, confirms the offer is free, validates the cohort, checks capacity, ensures the client exists in the reservations system, and finally processes the grant.

If the learner already has a portal session, the response includes the grant code, enrollment code, QR token, and direct learning portal URL. If the learner is not authenticated, the system still records the grant but requires identity verification through a magic link sent by email.

```mermaid
flowchart TD
Request["POST acquire free"] --> Validate["Validate name, email, resource or program"]
Validate --> Bundle["Load resource bundle"]
Bundle --> Offer["Select free offer"]
Offer --> Readiness["Evaluate release readiness"]
Readiness --> Edition["Validate open edition and capacity"]
Edition --> Client["Ensure client in reservations system"]
Client --> Grant["Process access grant"]
Grant --> Session{"Portal session exists?"}
Session --> |Yes| DirectAccess["Return grant, enrollment, portal URL"]
Session --> |No| MagicLink["Send verification email and login URL"]
```

**Diagram sources**
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

**Section sources**
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [src/pages/api/aula/inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)

### What access the learner receives

Access is modeled as an access grant. Grants can be linked to a formal enrollment when the resource belongs to a learning program or cohort. The enrollment tracks status, origin, external reference, progress, completion, QR token, and relations to progress, submissions, certificates, and grants.

After a successful activation, the learner receives:

- An access grant identifying the resource, offer, initial version, license snapshot, and validity window.
- A formal enrollment when the resource belongs to a program or cohort.
- A QR token when relevant for attendance or verification.
- A welcome email with a magic link when identity verification is required.
- Portal URLs for learning, login, and registration.
- Personal library entries grouped by resource, showing multiple origins, accessible versions, license snapshots, progress, and certificates.

Private downloads and evidence files are never served through public URLs. Access is verified against the learner’s session and active grants.

**Section sources**
- [strapi/src/api/matricula/content-types/matricula/schema.json:13-107](file://strapi/src/api/matricula/content-types/matricula/schema.json#L13-L107)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:63-83](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L63-L83)
- [src/lib/reservas-grant-handler.ts:45-121](file://src/lib/reservas-grant-handler.ts#L45-L121)
- [src/lib/free-acquisition-handler.ts:278-325](file://src/lib/free-acquisition-handler.ts#L278-L325)

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Resource bundle loader | Loads resource, versions, assets, offers, editions, and program context | Learners and operators see consistent catalog data | Returns null when resource cannot be found; loads published data by default |
| Offer selector | Chooses offer by explicit code, edition, free preference, or default | Learners see the correct commercial option | Returns null when no matching offer exists |
| Readiness evaluator | Checks version, assets, edition, and commercial availability | Prevents enrollment for incomplete or unavailable resources | Returns eligibility, blockers, and visible availability state |
| Availability endpoint | Proxies slot queries to the reservations system and filters available slots | Learners only see bookable times | Returns empty list when no slots remain |
| Paid checkout initiator | Validates input, resolves offer and price, maps to reservations, creates order or reservation | Learners start a secure, server-resolved purchase | Returns checkout URL; never trusts frontend prices |
| Free acquisition handler | Validates identity, evaluates eligibility, ensures client, creates grant | Learners can enroll without payment when allowed | Requires name and email; rejects non-free offers |
| Reservations grant webhook | Verifies HMAC signature, processes grant activation, sends emails, emits events | Paid purchases become active grants and enrollments | Rejects unauthorized requests; handles duplicates and out-of-order events |
| Reservations sync utilities | Maps brands, slugs, modalities, and metadata; ensures clients; builds portal URLs | Keeps formacion and reservas consistent | Skips sync when tokens or mappings are missing |
| Commercial offer schema | Stores offer code, price, currency, availability, version scope, and reservations mapping | Operators define commercial terms | Enforces unique code, required version scope, and enum availability values |
| Enrollment schema | Tracks enrollment code, student, program, edition, status, origin, progress, and relations | Records formal cohort or program enrollment | Supports pending, active, completed, expired, revoked, and review states |

**Section sources**
- [src/lib/kh-resource-loader.ts:14-163](file://src/lib/kh-resource-loader.ts#L14-L163)
- [src/pages/api/checkout/disponibilidad.ts:10-48](file://src/pages/api/checkout/disponibilidad.ts#L10-L48)
- [src/pages/api/checkout/iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [src/lib/free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [src/lib/reservas-grant-handler.ts:7-126](file://src/lib/reservas-grant-handler.ts#L7-L126)
- [src/lib/reservas-sync.ts:14-116](file://src/lib/reservas-sync.ts#L14-L116)
- [strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [strapi/src/api/matricula/content-types/matricula/schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)

## Data & State

### Core data models

The enrollment domain connects four main concepts:

| Model | Purpose | Key fields |
|---|---|---|
| Knowledge resource | Represents the course, mission, or learning product | Document ID, slug, title, brand, program, license type |
| Version | Represents a published or active revision | Semver, active flag, assets |
| Commercial offer | Defines price, currency, availability, version scope, and reservations mapping | Code, free flag, price, currency, availability, version scope, version base, validity days, entitlement, reservations slug, commission override |
| Cohort edition | Represents a time-bound offering with capacity | Code, status, capacity, dates, location, URL, reservations mapping |
| Enrollment | Formal record of a learner’s participation | Code, student, program, edition, status, origin, external reference, progress, completion, QR token |
| Access grant | Permission to use a specific resource, offer, and version range | Subject key, offer code, initial version, version scope, license snapshot, granted date, expiry, conditions, origin |

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string documentId PK
string slug UK
string titulo
string licenciaTipo
}
VERSION_RECURSO {
string documentId PK
string semver
boolean esVigente
string estado
}
OFERTA_COMERCIAL {
string codigo PK
decimal precioCop
string moneda
string disponibilidadComercial
string versionScope
string versionScopeBase
integer vigenciaDias
string reservasRecursoSlug
}
EDICION_COHORTE {
string documentId PK
string codigo
string estado
integer cupoMaximo
datetime fechaInicio
datetime fechaFin
}
MATRICULA {
string codigo PK
string estado
string origenActivacion
string referenciaExterna
integer progresoPct
string qrToken
}
CONCESION_ACCESO {
string subjectKey
string ofertaCodigo
string versionInicial
string versionScope
string licenciaSnapshot
datetime otorgadoAt
datetime expiraAt
}
RECURSO_CONOCIMIENTO ||--o{ VERSION_RECURSO : "has"
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "offers"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "can belong to"
OFERTA_COMERCIAL ||--o{ CONCESION_ACCESO : "grants"
EDICION_COHORTE ||--o{ MATRICULA : "enrolls"
RECURSO_CONOCIMIENTO ||--o{ MATRICULA : "program enrollment"
MATRICULA ||--o{ CONCESION_ACCESO : "supports"
```

**Diagram sources**
- [strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [strapi/src/api/matricula/content-types/matricula/schema.json:1-108](file://strapi/src/api/matricula/content-types/matricula/schema.json#L1-L108)
- [src/lib/kh-resource-loader.ts:4-121](file://src/lib/kh-resource-loader.ts#L4-L121)

### Key state transitions

Enrollment state changes follow these business rules:

| Transition | Trigger | Result |
|---|---|---|
| Pending payment | Paid checkout initiated | Order or reservation created in reservations system |
| Active | Payment confirmed via access-grant webhook | Grant activated; enrollment becomes active when applicable |
| Revoked | Refund or cancellation webhook | Only affected grants are revoked; enrollment keeps progress and certificates |
| Expired | Validity window passes | Access expires according to grant and offer rules |
| Review required | Identity conflict or policy check | No automatic merge; inbox event created for manual review |
| Duplicate | Idempotent event received | Existing grant or enrollment is preserved |
| Out of order | Later event arrives before earlier event | Event is ignored without reactivation |

```mermaid
stateDiagram-v2
[*] --> PendingPayment : "Paid checkout initiated"
PendingPayment --> Active : "Payment webhook activates grant"
PendingPayment --> ReviewRequired : "Identity conflict or policy check"
Active --> Revoked : "Refund or cancellation"
Active --> Expired : "Validity window ends"
Revoked --> Active : "Another valid grant supports enrollment"
ReviewRequired --> Active : "Manual review approves"
Active --> [*] : "Program or grant lifecycle ends"
```

**Diagram sources**
- [strapi/src/api/matricula/content-types/matricula/schema.json:37-58](file://strapi/src/api/matricula/content-types/matricula/schema.json#L37-L58)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:63-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L63-L69)

### Data ownership boundaries

| Boundary | Owner | Rule |
|---|---|---|
| Resource catalog and versions | Formacion portal and Strapi | Published versions and assets drive eligibility |
| Commercial offers | Formacion portal and Strapi | Prices, currencies, availability, and version scopes are resolved server-side |
| Clients and payments | Hub reservations system | Client creation, orders, reservations, and payment status live in reservations |
| Grants and enrollments | Formacion portal and Strapi | Grants express permission; enrollments express formal participation |
| Private assets and evidence | Formacion portal storage | Downloaded only after backend authorization; no public URLs |
| Events and audit | Formacion portal and reservations system | HMAC signatures, idempotency keys, inbox events, and formation events preserve traceability |

**Section sources**
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:7-13](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L7-L13)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:63-98](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L63-L98)
- [src/lib/reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)

## Key Constraints & Boundaries

### Non-functional requirements

- Backend eligibility checks are authoritative. Frontend visibility of buttons does not replace server validation.
- Prices and offers are resolved exclusively on the server.
- Service-to-service communication between the portal and reservations system uses canonical HMAC-SHA256 signatures with timestamp and signature headers.
- Idempotency protects against duplicate activations using both event IDs and deduplication keys.
- Private assets and evidence files are served only after backend authorization and never expose raw file paths.
- Timeouts protect integrations: availability queries, client synchronization, checkout initiation, and admin sync operations all have bounded timeouts.

### Dependencies and integration boundaries

| Dependency | Direction | Contract |
|---|---|---|
| Strapi | Internal | Resource, version, asset, offer, edition, enrollment, and grant data |
| Reservations system | Outbound | Client assurance, availability, reservations, orders, and payment webhooks |
| Email service | Outbound | Welcome and verification emails |
| Formation events | Outbound | Activation, revocation, and operational notifications |

### Business constraints

- Presale offers are rejected in V1.
- Free acquisition requires a valid name and email.
- Paid checkout requires a valid name, email, and phone number.
- Presencial or event resources require a selected slot before checkout.
- Cohorts enforce maximum capacity based on active grants.
- Identity conflicts are not silently merged; they require review.
- Partial revocation does not erase enrollment progress, certificates, or evidence.
- License snapshots freeze offer code, version scope, license terms, grant date, and expiry at activation.

**Section sources**
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:7-13](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L7-L13)
- [docs/kh-00/CONTRATOS-API-VIGENTES.md:29-69](file://docs/kh-00/CONTRATOS-API-VIGENTES.md#L29-L69)
- [src/pages/api/checkout/iniciar.ts:46-57](file://src/pages/api/checkout/iniciar.ts#L46-L57)
- [src/pages/api/checkout/iniciar.ts:124-144](file://src/pages/api/checkout/iniciar.ts#L124-L144)
- [src/lib/free-acquisition-handler.ts:54-59](file://src/lib/free-acquisition-handler.ts#L54-L59)
- [src/lib/free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)
- [src/lib/reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)
- [src/lib/reservas-sync.ts:48-79](file://src/lib/reservas-sync.ts#L48-L79)