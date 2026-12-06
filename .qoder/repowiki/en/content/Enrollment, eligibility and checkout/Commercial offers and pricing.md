# Commercial offers and pricing

<cite>
**Referenced Files in This Document**
- [schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [oferta-comercial.ts](file://strapi/src/api/oferta-comercial/services/oferta-comercial.ts)
- [oferta-comercial.ts](file://strapi/src/api/oferta-comercial/controllers/oferta-comercial.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [ofertas.ts](file://src/pages/api/operacion/recursos/ofertas.ts)
- [programas.ts](file://src/pages/api/public/programas.ts)
- [kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [kh-events-core.mjs](file://src/lib/kh-events-core.mjs)
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [ficha-derivaciones.mjs](file://src/lib/ficha-derivaciones.mjs)
- [ficha-derivaciones.d.mts](file://src/lib/ficha-derivaciones.d.mts)
- [kh11-v2-grant-core.mjs](file://src/lib/kh11-v2-grant-core.mjs)
- [kh11-v2-grant-core.d.mts](file://src/lib/kh11-v2-grant-core.d.mts)
</cite>

## Product Overview

This document describes the commercial model behind the Iwagé Conocimiento training portal: how offers are attached to programs and brands, which acquisition path a learner follows, and what business rules determine whether an offer is free, paid, time-boxed, or limited by edition capacity.

The product exposes four main experiences:

- Learners discover programs and resources, choose an offer, acquire it for free when eligible, or complete checkout through the Hub Reservas system.
- Editorial and operations teams create and publish programs, editions, and commercial offers under brand governance.
- Allies and institutions access cohort-based licenses and branded catalogs.
- Governance enforces editorial state, brand scope, and operator permissions before any commercial change takes effect.

Offers are not global prices. Each offer belongs to a knowledge resource or program, may be scoped to a specific cohort edition, and carries its own price, currency, version policy, availability state, and optional commission override. Free acquisition is a separate flow from paid checkout, but both flows resolve the same offer data server-side so that pricing and eligibility cannot be manipulated from the browser.

Pricing is now derived centrally for public resource views through `ficha-derivaciones`, while KH-11 v2 entitlements apply a frozen pilot policy with a default validity of 90 days, a minimum notice of 24 hours, and deterministic distribution ratios. The commercial offer lifecycle also supports paused offers that can be activated when their parent resource is published.

**Section sources**
- [schema.json:1-102](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L1-L102)
- [kh-resource-loader.ts:14-121](file://src/lib/kh-resource-loader.ts#L14-L121)
- [programas.ts:43-82](file://src/pages/api/public/programas.ts#L43-L82)
- [ficha-derivaciones.mjs:10-78](file://src/lib/ficha-derivaciones.mjs#L10-L78)
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)

## Core Business Flows

### Offer selection per program or brand

A learner request can identify a resource slug, a program slug, or both. The backend loads a resource bundle containing the resource, versions, assets, offers, and editions. Offer selection then follows a strict priority:

1. If an explicit `offerCode` is provided, the matching offer is selected.
2. If an edition code is provided, the offer linked to that edition is selected.
3. For free acquisition without an explicit offer, a free offer is preferred.
4. Otherwise, the first commercially available offer is used.
5. If no offer matches, the first stored offer is returned as a fallback.

```mermaid
flowchart TD
Start["Learner selects program or resource"] --> LoadBundle["Load resource bundle<br/>resource, versions, offers, editions"]
LoadBundle --> HasOfferCode{"Explicit offer code?"}
HasOfferCode --> |Yes| SelectByCode["Select offer by code"]
HasOfferCode --> |No| HasEdition{"Edition code provided?"}
HasEdition --> |Yes| SelectByEdition["Select offer linked to edition"]
HasEdition --> |No| PreferFree{"Free acquisition requested?"}
PreferFree --> |Yes| SelectFree["Select free offer if present"]
PreferFree --> |No| SelectAvailable["Select first available offer"]
SelectByCode --> Readiness["Evaluate release readiness"]
SelectByEdition --> Readiness
SelectFree --> Readiness
SelectAvailable --> Readiness
Readiness --> Eligible{"Eligible?"}
Eligible --> |No| Block["Return blockers and visible availability state"]
Eligible --> |Yes| Path{"Free or paid?"}
Path --> |Free| FreeFlow["Free acquisition flow"]
Path --> |Paid| PaidFlow["Paid checkout flow"]
```

**Diagram sources**
- [kh-resource-loader.ts:66-121](file://src/lib/kh-resource-loader.ts#L66-L121)
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

**Section sources**
- [kh-resource-loader.ts:66-121](file://src/lib/kh-resource-loader.ts#L66-L121)
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)

### Free acquisition flow

Free acquisition is intended for offers where `es_gratuita` is true and the effective price is zero. The flow validates identity, resource readiness, edition availability, and seat capacity before creating an access grant.

Key steps:

- Validate name, email, and optional phone.
- Load the resource bundle and select the offer.
- Reject presale-only offers.
- Evaluate release readiness.
- Confirm the offer is free.
- Resolve the open edition, if required.
- Check edition maximum capacity against active grants.
- Ensure the client exists in Reservas.
- Optionally reserve a slot for event-style resources.
- Create the access grant with origin `gratis`.
- Return a learning portal URL or verification link.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Formacion as "Formacion API"
participant Catalog as "Resource Bundle"
participant Reservas as "Reservas Hub"
participant Grants as "Access Grants"
Learner->>Formacion : POST /api/recursos/adquirir-gratis
Formacion->>Catalog : Load resource, versions, offers, editions
Catalog-->>Formacion : Loaded bundle
Formacion->>Formacion : Select offer and validate readiness
Formacion->>Reservas : Ensure client exists
Reservas-->>Formacion : Client reference
Formacion->>Reservas : Reserve slot when required
Reservas-->>Formacion : Slot or reservation code
Formacion->>Grants : Activate grant with origen gratis
Grants-->>Formacion : Grant or matricula code
Formacion-->>Learner : Learning URL or verification link
```

**Diagram sources**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

**Section sources**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-329](file://src/lib/free-acquisition-handler.ts#L22-L329)

### Paid checkout flow

Paid checkout is used when the selected offer is not free or has a positive price. It resolves the same offer data server-side, validates edition and slot requirements, creates or updates the student record, and forwards the purchase request to Reservas.

Key differences from free acquisition:

- The endpoint rejects free offers and redirects learners to the free acquisition endpoint.
- Event-style resources require a valid slot inside the edition window.
- Quantity is clamped between one and ten persons.
- A payment snapshot is sent upstream, including offer code, initial version, version scope, license type, and price.
- The response includes checkout URL, total price, currency, and portal URLs.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Checkout as "Checkout API"
participant Catalog as "Resource Bundle"
participant Reservas as "Reservas Hub"
participant Payment as "Payment Provider"
Learner->>Checkout : POST /api/checkout/iniciar
Checkout->>Catalog : Load resource, versions, offers, editions
Catalog-->>Checkout : Loaded bundle
Checkout->>Checkout : Validate offer, edition, slot, quantity
Checkout->>Reservas : Ensure client and validate slots
Reservas-->>Checkout : Client and slot status
Checkout->>Reservas : Create order or reservation
Reservas->>Payment : Initiate payment
Payment-->>Reservas : Checkout URL or error
Reservas-->>Checkout : Order or reservation result
Checkout-->>Learner : Checkout URL, price, currency, portal links
```

**Diagram sources**
- [iniciar.ts:23-293](file://src/pages/api/checkout/iniciar.ts#L23-L293)
- [kh-events-core.mjs:84-136](file://src/lib/kh-events-core.mjs#L84-L136)

**Section sources**
- [iniciar.ts:23-293](file://src/pages/api/checkout/iniciar.ts#L23-L293)

### Availability discovery for events

Before checkout, learners can discover available slots for event-style resources. The availability endpoint computes a date range from the edition or a default window, queries Reservas, filters out unavailable slots, and returns only slots with remaining capacity.

Business rules applied:

- The `recurso` parameter must be a valid lowercase slug.
- The day window is clamped between seven and 120 days.
- Slots outside the edition window are filtered when the edition defines explicit dates.
- Slots with zero or negative available capacity are excluded.

**Section sources**
- [disponibilidad.ts:8-69](file://src/pages/api/checkout/disponibilidad.ts#L8-L69)
- [kh-events-core.mjs:84-96](file://src/lib/kh-events-core.mjs#L84-L96)

## Feature Module List

### Commercial offer definition

An offer defines the commercial conditions for a resource or program. It stores the unique code, title, free flag, price, currency, commercial availability, version scope, validity period, entitlement requirement, Reservas mapping, commission override, sync status, and relations to editions and access grants.

Acceptance criteria:

- Every offer must have a unique code.
- Offers are linked to a knowledge resource and optionally to a cohort edition.
- Commercial availability controls whether the offer can be purchased or acquired.
- Version scope determines which future versions are included after activation.
- Time-boxed offers require a validity period and base version scope.
- Presale is disabled in V1.

**Section sources**
- [schema.json:13-100](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L13-L100)
- [ofertas.ts:21-83](file://src/pages/api/operacion/recursos/ofertas.ts#L21-L83)

### Offer management operation

Operations can create or update offers for a resource. The operation requires operator authentication, governance capability over the resource, and validation of availability and version scope. When an offer becomes available, release readiness must pass before the operation succeeds.

Business constraints:

- `preventa` is rejected at the operation layer.
- Commercial availability must be one of the allowed values.
- Version scope must be one of the supported scopes.
- Price is forced to zero when the offer is marked free.
- Commission override must be between zero and 100.
- Sync to Reservas is skipped for free offers unless a Reservas resource slug is configured.

**Section sources**
- [ofertas.ts:10-152](file://src/pages/api/operacion/recursos/ofertas.ts#L10-L152)

### Public program catalog filtering

The public program endpoint supports filtering by category, brand, modality, level, and payment requirement. Programs expose `requiere_pago`, `precio_cop`, and `moneda` for display, while the actual purchase decision remains server-side.

Business behavior:

- `gratis=true` filters programs requiring no payment.
- `gratis=false` filters programs requiring payment.
- Brand filtering limits results to the selected brand.
- Editions returned are restricted to open or in-progress states.

**Section sources**
- [programas.ts:26-144](file://src/pages/api/public/programas.ts#L26-L144)

### Release readiness and availability visibility

Release readiness combines editorial state, license definition, published version, commercial offer, private assets, and edition availability into a single eligibility result. It also computes a visible availability state for the user interface.

Rules enforced:

- The resource must be published.
- License type must be defined.
- A published and active version must exist.
- An offer must exist and must not be blocked by presale or non-available state.
- Downloadable types must include real private assets.
- Workshop, event, and activity types must have open editions.

**Section sources**
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)

### Edition capacity and event booking mode

Event-style resources include workshops, events, and activities. Their booking mode depends on resource type, delivery modality, and edition modality. When a slot is required, the system validates the selected slot against the edition window and available capacity.

Business rules:

- Virtual-only or downloadable resources do not require a Reservas slot.
- Presencial, hibrido, workshop, event, and activity resources may require a slot.
- Edition capacity considers both local grants and Reservas slot capacity.
- Blocked edition states such as full, finished, or canceled prevent new enrollments.

**Section sources**
- [kh-events-core.mjs:84-136](file://src/lib/kh-events-core.mjs#L84-L136)
- [kh-events-core.mjs:433-469](file://src/lib/kh-events-core.mjs#L433-L469)

### Centralized public ficha pricing and acquisition options

Public resource pages derive pricing, primary offer, free status, edition metadata, and acquisition options from a single central function instead of duplicating logic across panels and dialogs.

Behavior:

- `derivarFicha` normalizes presentation type, offers, primary offer, free status, and open editions.
- `precioFicha` returns a formatted price when present, `Acceso gratuito` when the primary offer is free, or the availability label otherwise.
- `derivarOpcionesAdquisicion` separates base offers from additional accompaniment offers, blocks implicit repurchase when access already exists, and reports exhausted sessions when rights balance is zero or less.
- UI status codes map to localized titles, messages, tones, and roles for enrollment outcomes.

This module does not replace backend offer resolution; it ensures the displayed price and enrollment panel agree with the same input data.

**Section sources**
- [ficha-derivaciones.mjs:10-78](file://src/lib/ficha-derivaciones.mjs#L10-L78)
- [ficha-derivaciones.mjs:149-159](file://src/lib/ficha-derivaciones.mjs#L149-L159)
- [ficha-derivaciones.d.mts:1-46](file://src/lib/ficha-derivaciones.d.mts#L1-L46)

### KH-11 v2 grant core and frozen pilot policy

KH-11 v2 entitlements translate signed Reservas webhook events into idempotent grant operations. The frozen pilot policy defines default validity, minimum notice, refund behavior, retention, distribution ratios, and meeting provider.

Policy defaults:

- Default validity is 90 days when `vigenciaDias` is missing, invalid, or below one.
- Minimum notice is 24 hours when `minNoticeHours` is missing or invalid.
- No-show and late cancellation liquidation are disabled for the pilot.
- Distribution ratios are 15% platform, 15% author, 20% ally, and 50% provider, totaling 10000 basis points.
- Partial refunds are limited to approved manual methods.
- Meeting provider defaults to Jitsi.

Activation behavior:

- `enrollment.paid` and `grant.activated` produce an `otorgar` operation.
- `enrollment.refunded`, `grant.revoked`, and `enrollment.cancelled` produce a `revocar` operation.
- Legacy or unsupported events return `null`.
- Validated payloads carry frozen conditions, including policy version, notice window, validity, splits, and refund methods.

```mermaid
flowchart TD
Webhook["Reservas webhook"] --> Identity{"identityVersion or schemaVersion is v2?"}
Identity --> |No| Ignore["Return null"]
Identity --> |Yes| Units{"unidades >= 1 and integer?"}
Units --> |No| Ignore
Units --> |Yes| Type{"eventType"}
Type --> |paid or activated| Grant["Compute vigenciaHasta using vigenciaDias or 90 days"]
Grant --> Notice["Apply minNoticeHours or 24 hours"]
Notice --> Frozen["Attach frozen pilot conditions"]
Frozen --> Otorgar["Return otorgar operation"]
Type --> |refunded, revoked, cancelled| Revoke["Return revocar operation"]
Type --> |other| Ignore
```

**Diagram sources**
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)
- [kh11-v2-grant-core.mjs:40-164](file://src/lib/kh11-v2-grant-core.mjs#L40-L164)

**Section sources**
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)
- [kh11-v2-grant-core.mjs:40-164](file://src/lib/kh11-v2-grant-core.mjs#L40-L164)
- [kh11-v2-grant-core.d.mts:1-28](file://src/lib/kh11-v2-grant-core.d.mts#L1-L28)

## Data & State

### Offer data model

The commercial offer model connects a resource to pricing, availability, version policy, and edition-specific terms. It also tracks synchronization with the Reservas system and maintains a relation to access grants created from the offer.

| Field | Purpose | Business meaning |
|---|---|---|
| `codigo` | Unique offer identifier | Used for explicit selection and audit references |
| `recurso` | Parent knowledge resource or program | Defines the commercial scope |
| `edicion` | Optional cohort edition | Limits the offer to a specific run |
| `titulo` | Human-readable label | Displayed in catalogs and receipts |
| `es_gratuita` | Free flag | Determines free acquisition eligibility |
| `precio_cop` | Price in Colombian pesos | Zero means free; positive means paid |
| `moneda` | Currency code | Default is COP |
| `disponibilidad_comercial` | Sales state | Controls purchase eligibility |
| `version_scope` | Version inclusion policy | Fixed, minor updates, all versions, or time-boxed |
| `version_scope_base` | Base scope for time-boxed offers | Applies when time-boxed is selected |
| `vigencia_dias` | Validity period | Required for time-boxed offers |
| `entitlement_requerido` | External entitlement tag | Used for subscription-based inclusion checks |
| `reservas_recurso_slug` | Reservas mapping | Links the offer to a commercial resource |
| `reservas_aliado_id` | Ally identifier | Inherited from brand when not overridden |
| `comision_override_pct` | Commission override | Allowed percentage between zero and 100 |
| `sincronizado_reservas_*` | Sync tracking | Records sync outcome and errors |
| `concesiones` | Access grants | One-to-many relation to activated grants |

**Section sources**
- [schema.json:13-100](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L13-L100)

### Offer selection state machine

Offer selection is deterministic and runs entirely on the backend. The state transitions from request input to resolved offer, then to readiness evaluation, and finally to either free acquisition or paid checkout.

```mermaid
stateDiagram-v2
[*] --> RequestReceived
RequestReceived --> BundleLoaded : "Load resource, versions, offers, editions"
BundleLoaded --> OfferSelected : "Match by code, edition, free preference, or availability"
OfferSelected --> ReadinessEvaluated : "Evaluate release readiness"
ReadinessEvaluated --> Blocked : "Missing publication, license, version, offer, assets, or edition"
ReadinessEvaluated --> FreePath : "Free offer selected"
ReadinessEvaluated --> PaidPath : "Paid offer selected"
FreePath --> GrantActivated : "Validate identity, edition, capacity, and Reservas client"
PaidPath --> ReservationCreated : "Validate edition, slot, quantity, and Reservas mapping"
GrantActivated --> [*]
ReservationCreated --> PaymentInitiated : "Forward to Reservas and payment provider"
PaymentInitiated --> [*]
Blocked --> [*]
```

**Diagram sources**
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)
- [kh-domain-core.mjs:215-289](file://src/lib/kh-domain-core.mjs#L215-L289)
- [free-acquisition-handler.ts:61-329](file://src/lib/free-acquisition-handler.ts#L61-L329)
- [iniciar.ts:63-293](file://src/pages/api/checkout/iniciar.ts#L63-L293)

### Version access and entitlement state

After activation, access is governed by grant state, expiration, and version scope. The system distinguishes fixed-version access, minor-update access, and all-versions access. Time-boxed grants require an expiration timestamp and apply their base scope when evaluated.

| Scope | Behavior |
|---|---|
| `fixed_version` | Access is granted only to the exact initial version |
| `minor_updates` | Access allows the same major version with equal or higher minor and patch levels |
| `all_versions` | Access allows any future version |
| `time_boxed` | Requires expiration and applies the configured base scope |

**Section sources**
- [kh-domain-core.mjs:111-159](file://src/lib/kh-domain-core.mjs#L111-L159)

## Key Constraints & Boundaries

### Pricing authority

Price, currency, free status, and version policy are authoritative only in the backend. Frontend displays are derived from loaded offer data and must never be trusted as the source of truth. Any attempt to bypass offer resolution is rejected by the free acquisition and checkout handlers.

Public ficha views use `ficha-derivaciones` to compute a single consistent price and acquisition option set. That derivation reads the same resource and offer fields used by the catalog projection, but it does not authorize purchases.

### Presale restriction

Presale is explicitly disabled in V1. Both the free acquisition handler, the paid checkout handler, and the operations endpoint reject presale offers.

### Edition boundaries

Editions define temporal and capacity boundaries for event-style resources. Open or in-progress editions allow enrollment; closed, full, finished, or canceled editions block new acquisitions. Capacity is computed across local grants and Reservas slots.

### Reservas integration boundary

Reservas owns slot inventory, client records, reservations, orders, and payment initiation. The Formacion service maps brands, resources, and offers to Reservas slugs, ensures the client exists, validates slot windows, and forwards purchase requests. Sync failures are recorded but do not always block offer persistence.

### Governance and brand scope

Offer changes require operator authentication and governance capability scoped to the resource. Audit records capture the previous and current editorial state, operator session, action, and metadata. Brand-level settings can supply default Reservas ally identifiers.

### Non-functional constraints

- Availability queries use short timeouts to avoid blocking the user experience.
- Public program responses are cached with a short TTL.
- Email failures during free acquisition do not roll back grant creation; they are logged as warnings.
- Identity conflicts return a clear conflict code instead of generic errors.

**Section sources**
- [free-acquisition-handler.ts:77-111](file://src/lib/free-acquisition-handler.ts#L77-L111)
- [iniciar.ts:83-117](file://src/pages/api/checkout/iniciar.ts#L83-L117)
- [ofertas.ts:29-39](file://src/pages/api/operacion/recursos/ofertas.ts#L29-L39)
- [programas.ts:34-41](file://src/pages/api/public/programas.ts#L34-L41)
- [kh-domain-core.mjs:235-246](file://src/lib/kh-domain-core.mjs#L235-L246)
- [ficha-derivaciones.mjs:10-78](file://src/lib/ficha-derivaciones.mjs#L10-L78)
- [kh11-v2-grant-core.mjs:3-21](file://src/lib/kh11-v2-grant-core.mjs#L3-L21)