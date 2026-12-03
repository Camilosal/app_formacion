# Commercial offers and pricing

<cite>
**Referenced Files in This Document**
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [programa schema.json](file://strapi/src/api/programa/content-types/programa/schema.json)
- [marca-origen schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [marca page](file://src/pages/marca/[marca].astro)
- [AvailabilityBadge.astro](file://src/components/recurso/AvailabilityBadge.astro)
- [public programas API](file://src/pages/api/public/programas.ts)
- [domain core](file://src/lib/kh-domain-core.mjs)
- [catalog core](file://src/lib/kh-catalog-core.mjs)
- [concesion-acceso schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
</cite>

## Product Overview

The commercial layer of the Iwage training portal lets brands publish programs and knowledge resources with clear, auditable offers. Each offer defines whether a learner can acquire content for free, pay once, or access it through an institutional entitlement, while version scope, availability state, and cohort edition control what learners actually receive.

This document describes business rules rather than implementation details. It explains:

- How offers are scoped to a resource, program, cohort edition, and brand.
- When acquisition is free versus paid.
- How price, currency, and payment routing are decided.
- How availability, editions, and capacity affect enrollment.
- How grants and reservations connect to learning access.

Target readers are product owners, operations staff, brand managers, and support teams who configure catalogs, prices, promotions, and cohort capacity.

## Core Business Flows

### Offer selection flow

When a learner opens a program or resource, the system loads the resource bundle, its versions, active editions, and all associated offers. The selected offer determines the visible price, acquisition path, and access scope.

```mermaid
flowchart TD
Start(["Learner opens resource or program"]) --> LoadBundle["Load resource bundle<br/>versions, editions, offers"]
LoadBundle --> SelectOffer{"Explicit offer code?"}
SelectOffer --> |Yes| MatchCode["Match by offer code"]
SelectOffer --> |No| EditionFilter{"Edition code provided?"}
EditionFilter --> |Yes| MatchEdition["Match offer linked to edition"]
EditionFilter --> |No| PreferFree{"Prefer free acquisition?"}
PreferFree --> |Yes| FreeAvailable{"Free available and eligible?"}
FreeAvailable --> |Yes| UseFree["Use free offer"]
FreeAvailable --> |No| AnyFree["Use any free offer"]
PreferFree --> |No| AvailablePaid["Use first available paid offer"]
MatchCode --> Readiness["Evaluate release readiness"]
MatchEdition --> Readiness
UseFree --> Readiness
AnyFree --> Readiness
AvailablePaid --> Readiness
Readiness --> Eligible{"Eligible?"}
Eligible --> |No| ShowBlockers["Show availability blockers"]
Eligible --> |Yes| RouteAcquisition["Route to free or paid acquisition"]
```

**Diagram sources**
- [kh-resource-loader.ts:123-163](file://src/lib/kh-resource-loader.ts#L123-L163)
- [catalog core:207-255](file://src/lib/kh-catalog-core.mjs#L207-L255)

### Free acquisition flow

Free acquisition is allowed only when the selected offer is free, has no positive price, passes release readiness, and is not in presale. For cohort-based resources, an open or in-progress edition must be available unless the event booking mode requires one. Capacity limits are enforced before activation.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Portal as "Free acquisition handler"
participant Catalog as "Resource bundle loader"
participant Grants as "Access grant service"
participant Reservas as "Reservations system"
Learner->>Portal : Submit name, email, resource or program slug
Portal->>Catalog : Load bundle and select offer
Catalog-->>Portal : Bundle with offers and editions
Portal->>Portal : Validate input, availability, and readiness
alt Cohort with capacity limit
Portal->>Grants : Count active grants for edition
Grants-->>Portal : Active count
Portal->>Portal : Check remaining capacity
end
alt Slot required
Portal->>Reservas : Reserve slot
Reservas-->>Portal : Reservation code and slot info
end
Portal->>Grants : Activate grant for free acquisition
Grants-->>Portal : Grant or enrollment result
Portal-->>Learner : Success, verification link, or portal URL
```

**Diagram sources**
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)

### Paid checkout flow

Paid checkout is used when the selected offer is not free or has a positive price. The backend resolves the offer, validates readiness, maps the resource to the reservations system, ensures the client record exists, and starts the upstream reservation or order.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Checkout as "Checkout start endpoint"
participant Catalog as "Resource bundle loader"
participant Reservas as "Reservations system"
participant Payment as "Payment provider"
Learner->>Checkout : Submit resource, program, offer, edition, and contact data
Checkout->>Catalog : Load bundle and select offer
Catalog-->>Checkout : Bundle with offer and editions
Checkout->>Checkout : Validate input, availability, and readiness
Checkout->>Reservas : Resolve mapping and ensure client
Reservas-->>Checkout : Client reference
Checkout->>Reservas : Create reservation or order
Reservas-->>Checkout : Checkout URL and snapshot
Checkout-->>Learner : Redirect to payment or show error
```

**Diagram sources**
- [iniciar.ts:19-252](file://src/pages/api/checkout/iniciar.ts#L19-L252)
- [kh-resource-loader.ts:123-163](file://src/lib/kh-resource-loader.ts#L123-L163)

## Feature Module List

### Commercial offer model

A commercial offer is attached to a knowledge resource and may optionally target a specific cohort edition. It declares whether the offer is free, its price and currency, commercial availability, version scope, validity period, required entitlement, reservations mapping, and optional commission override.

Business responsibilities:

- Define per-resource pricing and acquisition type.
- Optionally narrow an offer to a cohort edition.
- Control visibility through commercial availability.
- Bind access scope to a version strategy.
- Support institutional entitlements and partner reservations.

Acceptance criteria:

- An offer cannot be created without a resource.
- A unique offer code identifies each offer.
- Free offers must set price to zero.
- Commission overrides must be between 0 and 100.
- Time-boxed offers require a minimum validity period.
- Availability states include available, sold out, paused, withdrawn, and presale.

**Section sources**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [ofertas.ts:50-83](file://src/pages/api/operacion/recursos/ofertas.ts#L50-L83)

### Program-level pricing and brand context

Programs carry their own display price, payment requirement flag, currency, entitlement field, and brand relation. Brand context controls origin mapping, partner reservations identity, theme, and governance scope.

Business responsibilities:

- Provide a default program-level price when no explicit offer is selected.
- Keep brand-origin information consistent across catalog, checkout, and reservations.
- Allow programs to declare certification hours and delivery modality.
- Expose public filtering by brand, modality, level, and free status.

Acceptance criteria:

- Public program listings show either a formatted COP price or “Free / Included”.
- Brand pages render program cards with correct modality labels and pricing text.
- Public API filters respect `gratis` as a boolean filter on payment requirement.

**Section sources**
- [programa schema.json:38-88](file://strapi/src/api/programa/content-types/programa/schema.json#L38-L88)
- [marca-origen schema.json:45-52](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L45-L52)
- [marca page:50-70](file://src/pages/marca/[marca].astro#L50-L70)
- [public programas API:26-65](file://src/pages/api/public/programas.ts#L26-L65)

### Free acquisition rules

Free acquisition is a distinct business path from paid checkout. It enforces stricter eligibility because it creates direct access without payment.

Rules:

- Input requires a valid full name and email.
- Resource or program slug must be present.
- Selected offer must pass release readiness.
- Presale offers are rejected for free acquisition.
- Free acquisition is rejected if the offer is paid or has a positive price.
- Cohort editions must be open or in progress when required.
- Edition capacity is checked against active grants.
- Identity verification may be required before portal access.

User value:

- Learners can enroll in free resources without entering payment details.
- Operations can track free activations separately from paid enrollments.
- Support can distinguish review-required cases from successful activations.

**Section sources**
- [free-acquisition-handler.ts:22-111](file://src/lib/free-acquisition-handler.ts#L22-L111)
- [free-acquisition-handler.ts:113-168](file://src/lib/free-acquisition-handler.ts#L113-L168)
- [free-acquisition-handler.ts:250-329](file://src/lib/free-acquisition-handler.ts#L250-L329)

### Paid checkout rules

Paid checkout routes learners to the reservations and payment system after backend validation. It captures a snapshot of the offer, version, currency, and license type so the purchase remains auditable even if catalog data changes later.

Rules:

- Name, email, and phone must be valid.
- Quantity is clamped between 1 and 10.
- Presale offers are rejected.
- Readiness must pass.
- Free offers must use the free acquisition endpoint.
- In-person events require a selected availability slot.
- Reservations mapping must exist for the resource.
- Snapshot includes offer code, initial version, price, currency, and license type.

User value:

- Learners see a single checkout experience regardless of whether the underlying resource is digital, cohort-based, or event-based.
- Operations can trace purchases back to the exact offer and version captured at checkout time.

**Section sources**
- [iniciar.ts:19-113](file://src/pages/api/checkout/iniciar.ts#L19-L113)
- [iniciar.ts:114-210](file://src/pages/api/checkout/iniciar.ts#L114-L210)
- [iniciar.ts:212-252](file://src/pages/api/checkout/iniciar.ts#L212-L252)

### Availability and pricing display

The availability badge translates backend eligibility into learner-facing messages such as “Available for free”, “Subscription or price”, “Coming soon”, “Temporarily unavailable”, or “In preparation”.

Business responsibilities:

- Show accurate acquisition status.
- Display price only when applicable.
- Distinguish free inclusion from paid access.
- Communicate preparation and unavailability clearly.

Acceptance criteria:

- Free condition renders “Available for free”.
- Subscription condition shows price when present.
- Paid-only condition shows price.
- Non-acquirable resources show preparation or unavailability states.

**Section sources**
- [AvailabilityBadge.astro:1-51](file://src/components/recurso/AvailabilityBadge.astro#L1-L51)
- [catalog core:207-255](file://src/lib/kh-catalog-core.mjs#L207-L255)

### Version scope and access rights

Version scope determines which resource versions a granted learner can access. It is part of the commercial offer but affects access evaluation independently of price.

Scope rules:

- Fixed version allows only the exact granted version.
- Minor updates allow same major version and greater or equal patch.
- All versions allow every published version.
- Time-boxed access requires expiry and effective base scope.
- Expired or inactive grants deny access.
- Draft versions are never accessible through normal access checks.

Business value:

- Promotions can guarantee upgrades within a defined scope.
- Institutional licenses can be bounded by time and version range.
- Support can explain why a newer version is not included.

**Section sources**
- [domain core:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [schema.json:52-64](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L52-L64)

### Access grants and matriculas

An access grant is an independent right to use a resource under a specific offer and version scope. It may optionally relate to a matricula (enrollment). Grants carry activation origin, external reference, expiration, revocation, and metadata.

Ownership boundaries:

- Grants belong to a student, resource, and offer.
- Grants can reference an initial version.
- Grants can optionally link to a matricula.
- Activation origin distinguishes free, paid, subscription, voucher, and administrative grants.

Business implications:

- Free acquisitions create grants marked as activated through free origin.
- Paid checkouts create grants tied to reservations and orders.
- Access evaluation uses grant state, expiry, and version scope.

**Section sources**
- [concesion-acceso schema.json:1-49](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L49)
- [free-acquisition-handler.ts:220-248](file://src/lib/free-acquisition-handler.ts#L220-L248)

## Data & State

### Core commercial data model

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string slug PK
string titulo
string tipo_recurso
string marca_slug
string programa_aprendizaje_id
}
PROGRAMA {
string slug PK
string titulo
boolean requiere_pago
decimal precio_cop
string moneda
string entitlement_requerido
string reservas_recurso_slug
}
MARCA_ORIGEN {
string slug PK
string nombre
string tipo_marca
string reservas_aliado_id
}
OFERTA_COMERCIAL {
string codigo PK
string titulo
boolean es_gratuita
decimal precio_cop
string moneda
enum disponibilidad_comercial
enum version_scope
string version_scope_base
integer vigencia_dias
string entitlement_requerido
string reservas_recurso_slug
string reservas_aliado_id
}
EDICION_COHORTE {
string codigo PK
string estado
integer cupo_maximo
}
CONCESSION_ACCESO {
string codigo PK
string subject_key
string oferta_codigo
string recurso_slug
string version_inicial_ref
string matricula_id
string origen_activacion
datetime expira_at
}
RECURSO_CONOCIMIENTO ||--o{ OFERTA_COMERCIAL : "has offers"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "has editions"
RECURSO_CONOCIMIENTO ||--o{ CONCESSION_ACCESO : "granted through"
OFERTA_COMERCIAL ||--o{ CONCESSION_ACCESO : "activates"
EDICION_COHORTE ||--o{ OFERTA_COMERCIAL : "optional edition scope"
PROGRAMA ||--|| RECURSO_CONOCIMIENTO : "links to resource"
MARCA_ORIGEN ||--o{ PROGRAMA : "owns"
MARCA_ORIGEN ||--o{ RECURSO_CONOCIMIENTO : "publishes"
```

**Diagram sources**
- [schema.json:1-88](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L88)
- [programa schema.json:38-137](file://strapi/src/api/programa/content-types/programa/schema.json#L38-L137)
- [marca-origen schema.json:45-80](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L45-L80)
- [concesion-acceso schema.json:1-49](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L1-L49)

### Key state transitions

Commercial availability moves through controlled states that gate acquisition:

```mermaid
stateDiagram-v2
[*] --> Pausada
Pausada --> Disponible : "Activate offer"
Disponible --> Agotada : "Capacity or campaign ends"
Disponible --> Pausada : "Pause temporarily"
Disponible --> Retirada : "Withdraw permanently"
Pausada --> Retirada : "Withdraw permanently"
Disponible --> Preventa : "Enable presale"
Preventa --> Disponible : "Open sales"
Preventa --> Retirada : "Cancel presale"
```

Access grant state transitions reflect activation and lifecycle:

```mermaid
stateDiagram-v2
[*] --> PendingPayment
PendingPayment --> Active : "Payment or free activation"
PendingPayment --> UnderReview : "Identity or manual review"
Active --> Expired : "Expiry reached"
Active --> Revoked : "Administrative action"
UnderReview --> Active : "Verification approved"
UnderReview --> Revoked : "Verification failed"
Expired --> [*]
Revoked --> [*]
```

**Diagram sources**
- [schema.json:47-50](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L47-L50)
- [domain core:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

### Data ownership boundaries

- Brands own program and resource publishing context.
- Offers belong to a knowledge resource and may be narrowed by cohort edition.
- Access grants belong to students and are tied to offers and resources.
- Matriculas represent enrollment records and may relate to grants.
- Reservations and payments live in the external reservations system; the portal sends snapshots and receives checkout URLs.

## Key Constraints & Boundaries

### Pricing constraints

- Free offers must have zero price.
- Paid offers must have a positive price to enter paid checkout.
- Currency defaults to COP but can be stored per offer.
- Commission overrides are validated between 0 and 100.
- Time-boxed offers require a minimum validity period of at least one day.

### Acquisition constraints

- Free acquisition rejects presale offers.
- Free acquisition rejects paid offers or offers with a positive price.
- Resource readiness must pass before activation.
- Cohort editions must be open or in progress when required.
- Edition capacity blocks enrollment when maximum active grants are reached.
- In-person events require a selected availability slot.
- Reservations mapping must exist for paid acquisition.

### Availability and display constraints

- Only eligible offers appear acquirable.
- Catalog computes access condition as free, subscription, or payment based on the principal offer.
- Public program endpoints filter by brand, modality, level, and free status.
- Brand pages render program and resource cards with consistent pricing text.

### Integration constraints

- Reservations integration uses environment-configured API URL.
- Timeout guards protect free acquisition and checkout calls.
- Client records are ensured before creating reservations or orders.
- Portal URLs are built from configured application URL.
- Errors return structured codes such as presale disabled, resource not ready, edition not open, edition full, slot unavailable, and identity conflict.

### Governance and operational constraints

- Offer creation and update require operator capability over the resource scope.
- Release readiness validation runs before activating offers.
- Access evaluation separates version scope, grant state, and expiry from price.
- Free activations are recorded with explicit free origin for auditability.

**Section sources**
- [ofertas.ts:50-83](file://src/pages/api/operacion/recursos/ofertas.ts#L50-L83)
- [free-acquisition-handler.ts:77-111](file://src/lib/free-acquisition-handler.ts#L77-L111)
- [free-acquisition-handler.ts:113-168](file://src/lib/free-acquisition-handler.ts#L113-L168)
- [iniciar.ts:73-144](file://src/pages/api/checkout/iniciar.ts#L73-L144)
- [iniciar.ts:146-210](file://src/pages/api/checkout/iniciar.ts#L146-L210)
- [domain core:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)
- [catalog core:207-255](file://src/lib/kh-catalog-core.mjs#L207-L255)