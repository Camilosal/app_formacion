# Enrollment, eligibility and checkout

<cite>
**Referenced Files in This Document**
- [iniciar.ts](file://src/pages/api/checkout/iniciar.ts)
- [disponibilidad.ts](file://src/pages/api/checkout/disponibilidad.ts)
- [adquirir-gratis.ts](file://src/pages/api/recursos/adquirir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [reservas-grant-handler.ts](file://src/lib/reservas-grant-handler.ts)
- [kh11-commerce-core.mjs](file://src/lib/kh11-commerce-core.mjs)
- [kh11-entitlements-core.mjs](file://src/lib/kh11-entitlements-core.mjs)
- [enrollment.ts](file://src/pages/api/integrations/reservas/enrollment.ts)
- [access-grant.ts](file://src/pages/api/integrations/reservas/access-grant.ts)
- [mi-biblioteca.ts](file://src/pages/api/integrations/reservas/mi-biblioteca.ts)
- [mis-cursos.ts](file://src/pages/api/integrations/reservas/mis-cursos.ts)
- [kh-resource-loader.ts](file://src/lib/kh-resource-loader.ts)
- [reservas-sync.ts](file://src/lib/reservas-sync.ts)
- [acompanamiento.ts](file://src/pages/api/mi-aprendizaje/acompanamiento.ts)
- [oferta-comercial schema.json](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json)
- [matricula schema.json](file://strapi/src/api/matricula/content-types/matricula/schema.json)
- [concesion-acceso schema.json](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json)
</cite>

## Product Overview

The enrollment experience is the entry point of the Iwagé Hub learning portal. A learner discovers a resource or program, checks whether it is available for them, selects an offer, pays through the Hub reservations system when required, and receives access to their personal library, courses, progress, submissions, and certificates.

The product serves four audiences:

- **Learners**, who discover, enroll, learn, submit evidence, and verify certifications.
- **Editorial and operations teams**, who publish resources, manage cohorts, review submissions, and operate cohorts.
- **Allies and institutions**, who obtain institutional licenses and cohort-based access.
- **Governance roles**, who control editorial permissions by brand and program.

Enrollment combines three business rules:

1. **Eligibility**: a resource must be published, have a valid active version, assets, and an offer that is commercially available.
2. **Commercial offer**: pricing, currency, free acquisition, edition scope, and reservation mapping are resolved server-side from the commercial offer.
3. **Access grant**: payment or free acquisition produces an access grant and, when applicable, a matriculation record with a verifiable QR token.

The current implementation is delivered as V3. Paid checkout uses the Hub reservations system; free acquisition creates an access grant directly; event-style cohorts can require a reserved time slot. KH-11 introduces signed acquisition snapshots, entitlement receiver v2, and Saga-style orchestration for specialized accompanamiento purchases while preserving legacy paid flows for standard content.

Specialized accompanamiento bookings now enforce stricter availability validation before committing units. The endpoint validates specialist eligibility against the resource, requires exact duration matching with contracted minutes, checks entitlement validity periods, and applies complex blocking rules including explicit blocks, date exceptions, and weekly availability windows expressed in IANA timezone format. Rebooking and cancellation paths reuse these validations so learners receive granular error codes such as `specialist_not_eligible`, `invalid_booking_duration`, `outside_specialist_availability`, `specialist_blocked_slot`, and `entitlement_expired`.

**Section sources**
- [iniciar.ts:79-130](file://src/pages/api/checkout/iniciar.ts#L79-L130)
- [free-acquisition-handler.ts:72-123](file://src/lib/free-acquisition-handler.ts#L72-L123)
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)
- [acompanamiento.ts:61-97](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L61-L97)
- [acompanamiento.ts:156-229](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L156-L229)
- [acompanamiento.ts:445-510](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L445-L510)
- [acompanamiento.ts:768-796](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L768-L796)

## Core Business Flows

### Paid enrollment flow

A paid learner starts checkout by providing name, email, phone, and either a resource slug, program slug, optional offer code, and optional edition code. The backend resolves the bundle, selects the offer, validates readiness, maps the resource to the reservations system, ensures the client exists, and forwards the request to the reservations API.

For KH-11 accompanamiento resources enabled by `KH11_CHECKOUT_ENABLED`, the endpoint also builds a signed `kh11.quote.v1` snapshot containing immutable SKU identity, beneficiary subject key, version reference, service units, and HMAC signature before sending the order or reservation request.

```mermaid
flowchart TD
Start["Learner submits checkout"] --> Validate["Validate name, email, phone, resource or program"]
Validate --> LoadBundle["Load resource bundle, versions, offers, editions"]
LoadBundle --> SelectOffer["Select offer by code, edition, or default"]
SelectOffer --> Readiness{"Resource ready?"}
Readiness --> |No| Block["Return eligibility blockers"]
Readiness --> |Yes| FreeCheck{"Free or zero price?"}
FreeCheck --> |Yes| RedirectFree["Redirect to free acquisition endpoint"]
FreeCheck --> |No| MapReservas["Map resource to Reservas slug"]
MapReservas --> SlotCheck{"Presencial requires slot?"}
SlotCheck --> |Yes| ValidateSlot["Validate selected slot and capacity"]
SlotCheck --> |No| EnsureClient["Ensure client in Reservas"]
ValidateSlot --> EnsureClient
EnsureClient --> Kh11Check{"KH-11 accompanamiento enabled?"}
Kh11Check --> |Yes| BuildSnapshot["Build signed kh11.quote.v1 snapshot"]
Kh11Check --> |No| Upstream["Create order or reservation in Reservas"]
BuildSnapshot --> Upstream
Upstream --> Response["Return checkout URL, total price, currency, and snapshot"]
```

**Diagram sources**
- [iniciar.ts:37-130](file://src/pages/api/checkout/iniciar.ts#L37-L130)
- [iniciar.ts:141-200](file://src/pages/api/checkout/iniciar.ts#L141-L200)
- [iniciar.ts:237-296](file://src/pages/api/checkout/iniciar.ts#L237-L296)
- [kh11-commerce-core.mjs:434-558](file://src/lib/kh11-commerce-core.mjs#L434-L558)

### Availability check flow

Before checkout, the frontend can ask which slots are available for a resource and edition. The availability endpoint reads the cohort edition, computes the allowed date window, calls the reservations system, filters out unavailable slots, and returns only slots with remaining capacity.

```mermaid
sequenceDiagram
participant Frontend as "Frontend"
participant Availability as "Availability API"
participant Strapi as "Strapi Editions"
participant Reservas as "Reservas System"
Frontend->>Availability : GET disponibilidad?recurso&edicion&dias
Availability->>Strapi : Fetch published edition
Strapi-->>Availability : Edition metadata
Availability->>Reservas : GET availability window
Reservas-->>Availability : Slots with capacity
Availability-->>Frontend : Valid slots within edition window
```

**Diagram sources**
- [disponibilidad.ts:8-40](file://src/pages/api/checkout/disponibilidad.ts#L8-L40)
- [disponibilidad.ts:44-68](file://src/pages/api/checkout/disponibilidad.ts#L44-L68)

### Free acquisition flow

Free acquisition is used when the selected offer is marked free and has no positive price. It validates the same bundle and offer logic, enforces edition capacity when present, optionally reserves a time slot, activates an access grant, and sends a verification email if the learner does not already have an active session.

KH-11 accompanamiento acquisitions remain blocked unless `KH11_CHECKOUT_ENABLED` is true, returning a dedicated error instead of allowing direct free enrollment.

```mermaid
flowchart TD
Start["Submit free acquisition"] --> Validate["Validate resource, offer, name, email"]
Validate --> Bundle["Load bundle and select free offer"]
Bundle --> Readiness{"Ready and eligible?"}
Readiness --> |No| Block["Return blockers"]
Readiness --> |Yes| Edition{"Edition open?"}
Edition --> |No| Block
Edition --> |Yes| Capacity{"Cupo reached?"}
Capacity --> |Yes| Full["Reject as full"]
Capacity --> |No| Client["Ensure client in Reservas"]
Client --> Slot{"Has availability ID?"}
Slot --> |Yes| Reserve["Reserve slot in Reservas"]
Slot --> |No| Grant["Activate access grant"]
Reserve --> Grant
Grant --> Session{"Active portal session?"}
Session --> |Yes| ReturnLibrary["Return library and QR token"]
Session --> |No| Email["Send magic link and welcome email"]
Email --> ReturnVerification["Return verification required response"]
```

**Diagram sources**
- [free-acquisition-handler.ts:22-123](file://src/lib/free-acquisition-handler.ts#L22-L123)
- [free-acquisition-handler.ts:125-230](file://src/lib/free-acquisition-handler.ts#L125-L230)
- [free-acquisition-handler.ts:232-337](file://src/lib/free-acquisition-handler.ts#L232-L337)

### Access confirmation flow after payment

After the reservations system completes payment, it notifies the formation portal through a webhook. The webhook verifies its signature, processes the event into an access grant or matriculation, sends a welcome email when appropriate, emits a formation event for downstream systems, and applies entitlement receiver v2 operations for accompanamiento rights.

```mermaid
sequenceDiagram
participant Reservas as "Reservas System"
participant Webhook as "Access Grant Webhook"
participant Strapi as "Strapi Grants"
participant Entitlements as "Entitlement Receiver v2"
participant Mail as "Email Service"
participant Events as "Formation Events"
Reservas->>Webhook : POST access-grant with HMAC headers
Webhook->>Webhook : Verify timestamp and signature
Webhook->>Strapi : Process grant event
Strapi-->>Webhook : Grant result and enrollment status
Webhook->>Entitlements : Plan and apply otorgar or revocar operation
Entitlements-->>Webhook : Entitlement operation result
Webhook->>Mail : Send welcome email when active
Webhook->>Events : Emit activation or revocation event
Webhook-->>Reservas : Acknowledge result
```

**Diagram sources**
- [reservas-grant-handler.ts:8-44](file://src/lib/reservas-grant-handler.ts#L8-L44)
- [reservas-grant-handler.ts:46-85](file://src/lib/reservas-grant-handler.ts#L46-L85)
- [reservas-grant-handler.ts:87-164](file://src/lib/reservas-grant-handler.ts#L87-L164)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)

### Specialized accompanamiento booking validation

Specialized accompanamiento bookings use the `mi-aprendizaje/acompanamiento` endpoint to reserve, reschedule, cancel, or reconcile prepaid sessions. Before any unit is committed, the endpoint performs layered validation:

1. **Entitlement validity**: the right must be active, not yet expired, and currently within its `vigencia_desde` and `vigencia_hasta` window. Expired or inactive rights return `entitlement_expired` or `entitlement_not_yet_valid`.
2. **Duration matching**: the requested start and end times must match the contracted duration stored in `condiciones_congeladas_json.duracion_minutos` or the resource’s `acompanamiento_json.duracion_minutos`. Mismatches return `invalid_booking_duration`.
3. **Specialist eligibility**: the selected operational provider must have an active habilitation that matches the resource, subtipo, and modality. Non-matching providers return `specialist_not_eligible`.
4. **Timezone-aware availability**: the endpoint converts ISO timestamps to local time using the specialist’s IANA timezone, then evaluates explicit agenda blocks, single-date exceptions, and recurring weekly blocks.
5. **Explicit blocks**: overlapping specialist blocks return `specialist_blocked_slot`.
6. **Date exceptions**: a non-available exception returns `outside_specialist_availability`; an available exception restricts the session to the configured hourly window.
7. **Weekly windows**: sessions must start and finish on the same weekday inside a configured block. Cross-day or off-window requests return `outside_specialist_availability`.

Rebooking reuses the same eligibility, duration, and availability checks against the persisted reservation. Cancellation uses the entitlement’s notice window and economic policy but still validates ownership and consumption state before updating the ledger.

```mermaid
flowchart TD
Request["POST action=reservar o reprogramar"] --> Ownership["Verify derechoDocumentId and beneficiary ownership"]
Ownership --> Validity["Validate estado, vigencia_desde, vigencia_hasta"]
Validity --> Duration["Match requested minutes to contracted duration"]
Duration --> Specialist["Resolve active habilitation for recurso, subtipo, modalidad"]
Specialist --> Timezone["Convert ISO start and end to specialist IANA timezone"]
Timezone --> ExplicitBlocks["Check bloqueos overlap"]
ExplicitBlocks --> DateExceptions["Check excepciones for date or hourly override"]
DateExceptions --> WeeklyWindows["Check bloques_disponibilidad weekday and hour range"]
WeeklyWindows --> Saga["Execute hold, reserve, commit, or release saga"]
Saga --> Result["Return confirmed, rejected, pending reconciliation, or granular error"]
```

**Diagram sources**
- [acompanamiento.ts:61-97](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L61-L97)
- [acompanamiento.ts:133-229](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L133-L229)
- [acompanamiento.ts:242-277](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L242-L277)
- [acompanamiento.ts:445-510](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L445-L510)
- [acompanamiento.ts:697-796](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L697-L796)

**Section sources**
- [acompanamiento.ts:61-97](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L61-L97)
- [acompanamiento.ts:133-229](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L133-L229)
- [acompanamiento.ts:242-277](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L242-L277)
- [acompanamiento.ts:445-510](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L445-L510)
- [acompanamiento.ts:697-796](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L697-L796)

## Feature Module List

### Checkout initiation

Creates a paid purchase request, validates identity fields, resolves the correct commercial offer, checks resource readiness, validates presencial slots, ensures the client exists in the reservations system, and forwards the request to the reservations API.

For KH-11 accompanamiento resources enabled by `KH11_CHECKOUT_ENABLED`, checkout additionally constructs a signed acquisition quote snapshot with immutable SKU identity, beneficiary subject key, version reference, service units, expiration, and HMAC signature before sending the upstream order or reservation request.

Key responsibilities:

- Accept `recursoSlug`, `programaSlug`, `offerCode`, `edicionCodigo`, `disponibilidadId`, `nombre`, `email`, `telefono`, and `cantidadPersonas`.
- Reject presale mode in this version.
- Route free or zero-price requests to the free acquisition endpoint.
- Resolve the reservations resource slug from edition, offer, or resource.
- For presencial bookings, validate the selected slot against the edition window and available capacity.
- Persist the learner’s student record and link it to the reservations client.
- Build a signed KH-11 snapshot for enabled accompanamiento purchases.
- Return a checkout URL, total price, currency, offer code, initial version, license type, and portal URLs.

Acceptance criteria:

- A valid paid offer returns a checkout URL or payment error without creating a grant before payment.
- A free offer returns a redirect to the free acquisition endpoint.
- A presencial booking requires a valid slot with sufficient capacity.
- Missing reservations mapping returns a clear configuration error.
- Enabled KH-11 accompanamiento includes a signed `kh11.quote.v1` snapshot in the upstream request.
- Disabled KH-11 accompanamiento returns `kh11_acompanamiento_sale_disabled`.

**Section sources**
- [iniciar.ts:23-88](file://src/pages/api/checkout/iniciar.ts#L23-L88)
- [iniciar.ts:90-164](file://src/pages/api/checkout/iniciar.ts#L90-L164)
- [iniciar.ts:166-228](file://src/pages/api/checkout/iniciar.ts#L166-L228)
- [iniciar.ts:237-338](file://src/pages/api/checkout/iniciar.ts#L237-L338)
- [kh11-commerce-core.mjs:434-558](file://src/lib/kh11-commerce-core.mjs#L434-L558)

### Availability query

Returns available time slots for a resource and edition within a bounded window. It limits the day range between 7 and 120 days, defaults to 60 days, and filters slots with zero capacity.

Acceptance criteria:

- Invalid or missing resource slug returns a validation error.
- Only published editions are considered.
- Returned slots respect the computed edition window.
- Unreachable reservations service returns a 502 error.

**Section sources**
- [disponibilidad.ts:8-40](file://src/pages/api/checkout/disponibilidad.ts#L8-L40)
- [disponibilidad.ts:44-68](file://src/pages/api/checkout/disponibilidad.ts#L44-L68)

### Free acquisition

Handles non-paid enrollment. It reuses the same bundle loading, offer selection, and readiness evaluation as paid checkout, but routes successful results to the access grant processor instead of the reservations payment flow.

KH-11 accompanamiento acquisitions are gated behind `KH11_CHECKOUT_ENABLED`; otherwise they return a 409 error indicating that specialized accompanamiento acquisition is disabled in this phase.

Acceptance criteria:

- Free offers activate an access grant.
- Paid offers return an error directing the user to paid checkout.
- Edition capacity is enforced when configured.
- Presencial free acquisitions can reserve a slot.
- Non-authenticated learners receive a verification email and login URL.
- Disabled KH-11 accompanamiento returns `kh11_acompanamiento_sale_disabled`.

**Section sources**
- [adquirir-gratis.ts:1-7](file://src/pages/api/recursos/adquirir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-123](file://src/lib/free-acquisition-handler.ts#L22-L123)
- [free-acquisition-handler.ts:125-230](file://src/lib/free-acquisition-handler.ts#L125-L230)
- [free-acquisition-handler.ts:232-337](file://src/lib/free-acquisition-handler.ts#L232-L337)

### Signed KH-11 acquisition snapshot

KH-11 commerce core provides deterministic quote building, component pricing, canonical JSON serialization, HMAC signing, and verification for acquisition snapshots sent to the reservations system.

The checkout flow uses `buildSignedOfferSnapshotForCheckout` to produce a `kh11.quote.v1` object containing:

- Immutable SKU derived from resource slug, offer code, and commercial revision.
- Beneficiary subject key derived from portal session or created student record.
- Component line with resource identifier, version reference, service units, unit price in minor currency units, discount, tax, and zero-amount authorization flag.
- Issued and expired timestamps clamped to a safe TTL window.
- Deterministic totals recalculated during verification.
- HMAC-SHA256 signature over canonical unsigned payload.

Verification rejects unsupported schema versions, unauthorized emisor or destino, missing signatures, expired quotes, mismatched signatures, inconsistent components, and mismatched totals.

```mermaid
flowchart TD
Input["Bundle, offer, edicion, subject key, HMAC secret"] --> Validate["Validate inputs and beneficiary format"]
Validate --> Sku["Build immutable SKU from resource, offer, and revision"]
Sku --> Units["Resolve accompanamiento or content service units"]
Units --> Quote["Build kh11.quote.v1 with validated lines and totals"]
Quote --> Sign["Sign canonical unsigned snapshot with HMAC-SHA256"]
Sign --> Output["Return signed snapshot for Reservas order or reservation"]
```

**Diagram sources**
- [kh11-commerce-core.mjs:22-34](file://src/lib/kh11-commerce-core.mjs#L22-L34)
- [kh11-commerce-core.mjs:116-203](file://src/lib/kh11-commerce-core.mjs#L116-L203)
- [kh11-commerce-core.mjs:224-326](file://src/lib/kh11-commerce-core.mjs#L224-L326)
- [kh11-commerce-core.mjs:328-428](file://src/lib/kh11-commerce-core.mjs#L328-L428)
- [kh11-commerce-core.mjs:434-558](file://src/lib/kh11-commerce-core.mjs#L434-L558)

**Section sources**
- [kh11-commerce-core.mjs:1-559](file://src/lib/kh11-commerce-core.mjs#L1-L559)
- [iniciar.ts:250-275](file://src/pages/api/checkout/iniciar.ts#L250-L275)

### Entitlement receiver v2 and Saga orchestration

Entitlement receiver v2 defines entitlement origins, types, states, movement types, idempotency keys, base operation resolution, movement correlation, state transitions, and balance reconciliation.

The reservations webhook uses `planV2EntitlementOperationFromWebhook` to map incoming events into entitlement operations. On activation, it grants rights linked to the access grant document. On revocation, it reduces available balance when possible and records skipped revocations when no balance remains.

Saga-style orchestration is expressed through:

- Hold, commit, and release semantics for reservations.
- Required commitment references for consumption, penalties, and restitutions.
- Administrative override support for specific restoration paths.
- Balance invariant validation across granted, available, held, committed, consumed, penalized, revoked, and expired units.
- Reconciliation between stored balances and replayed movement history.

Acceptance criteria:

- Movement correlation validates holds, commitments, and referenced reservations.
- Consumption and penalties require explicit commitment references unless administratively overridden.
- Restitutions restore from committed, penalized, or consumed balances according to metadata.
- Balance invariants reject invalid transitions.
- Reconciliation reports discrepancies between actual and expected entitlement counts.

**Section sources**
- [kh11-entitlements-core.mjs:1-531](file://src/lib/kh11-entitlements-core.mjs#L1-L531)
- [reservas-grant-handler.ts:46-85](file://src/lib/reservas-grant-handler.ts#L46-L85)

### Reservations integration webhooks

Two public endpoints expose the same webhook handler for enrollment and access-grant events. They verify HMAC signatures, normalize the origin, process the event through the access grant engine, send welcome emails, emit formation events, and apply entitlement receiver v2 operations.

Acceptance criteria:

- Requests without valid HMAC headers are rejected.
- Duplicate or out-of-order events are acknowledged without creating duplicate grants.
- Successful activations send a welcome email when the learner email is present.
- Revocations emit a revocation event.
- Accompanamiento entitlements are granted or revoked through entitlement receiver v2.

**Section sources**
- [reservas-grant-handler.ts:8-169](file://src/lib/reservas-grant-handler.ts#L8-L169)
- [access-grant.ts:1-7](file://src/pages/api/integrations/reservas/access-grant.ts#L1-L7)
- [enrollment.ts:1-7](file://src/pages/api/integrations/reservas/enrollment.ts#L1-L7)

### Personal library and course listing for external clients

These endpoints allow the reservations system or allied clients to read a learner’s personal library and enrolled programs. Both use HMAC authentication and return curated data rather than raw database records.

Acceptance criteria:

- Unauthorized requests return 401.
- Library lookup accepts `subjectKey` or a validated email.
- Course listing returns matriculas with program metadata, edition details, certificate information, and recommendations.

**Section sources**
- [mi-biblioteca.ts:5-44](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L5-L44)
- [mis-cursos.ts:6-152](file://src/pages/api/integrations/reservas/mis-cursos.ts#L6-L152)

## Data & State

### Commercial offer model

A commercial offer defines what a learner buys. It includes a unique code, linked resource, optional edition, title, free flag, price in Colombian pesos, currency, commercial availability, version scope, validity days, entitlement requirement, reservations mapping, commission override, commercial conditions, synchronization state, and relation to access grants.

Key fields relevant to enrollment:

| Field | Purpose | Enrollment impact |
|---|---|---|
| `codigo` | Stable offer identifier | Used for snapshots, deduplication, and reporting |
| `es_gratuita` | Free acquisition flag | Routes to free acquisition instead of paid checkout |
| `precio_cop` | Price in COP | Determines whether payment is required |
| `moneda` | Currency | Returned in checkout response and snapshots |
| `disponibilidad_comercial` | Sale state | Blocks presale and unavailable offers |
| `version_scope` | Version entitlement | Captured in the access grant snapshot |
| `reservas_recurso_slug` | Reservation mapping | Required for paid checkout |
| `sincronizado_reservas_estado` | Sync audit | Shows sync success, error, or omission |
| `condiciones_comerciales_json.sku_revision` | Snapshot SKU revision | Used by KH-11 immutable SKU construction |
| `condiciones_comerciales_json.sesiones_incluidas` | Service units | Used by KH-11 accompanamiento component pricing |

**Section sources**
- [oferta-comercial schema.json:14-100](file://strapi/src/api/oferta-comercial/content-types/oferta-comercial/schema.json#L14-L100)

### Matriculation model

A matriculation represents enrollment in a program or edition. It links a student, program, edition, and optional certificate, tracks state, origin, progress, attendance, completion, QR token, and relations to progress, submissions, certificates, and access grants.

Relevant states:

- `pendiente_pago`: created before payment completes.
- `activa`: learner can access content.
- `completada`: learning path completed.
- `expirada`: access expired.
- `revocada`: access revoked.
- `en_revision`: under manual review.

Relevant origins:

- `gratis`: free acquisition.
- `pago_reservas`: paid through the reservations system.
- `suscripcion_iwagranja`: subscription source.
- `codigo_bono`: bonus code.
- `beca_admin`: administrative scholarship.

**Section sources**
- [matricula schema.json:14-105](file://strapi/src/api/matricula/content-types/matricula/schema.json#L14-L105)

### Access grant model

An access grant is the authoritative right to access a resource. It is independent of matriculation and stores an immutable snapshot of the offer, version, license, and edition at the moment of activation.

Important fields:

| Field | Meaning |
|---|---|
| `codigo` | Unique grant identifier |
| `subject_key` | Identity key used by integrations |
| `estudiante` | Linked learner |
| `recurso` | Resource granted |
| `oferta` | Commercial offer snapshot |
| `version_inicial_ref` | Initial version reference |
| `matricula` | Optional one-to-one enrollment |
| `edicion` | Cohort edition |
| `qr_token` | Verifiable QR token |
| `estado` | Current grant state |
| `origen_activacion` | Activation source |
| `origin_dedup_key` | Idempotency key |
| `version_scope` | Entitlement scope |
| `licencia_snapshot` | License snapshot |
| `otorgado_at` | Activation timestamp |
| `expira_at` | Expiration timestamp |
| `revocado_at` | Revocation timestamp |
| `condiciones_comerciales_json` | Commercial conditions snapshot |

Grant states:

- `pendiente`: created but not yet active.
- `activo`: learner has access.
- `expirado`: expired.
- `suspendido`: temporarily suspended.
- `revocado`: permanently revoked.

**Section sources**
- [concesion-acceso schema.json:14-135](file://strapi/src/api/concesion-acceso/content-types/concesion-acceso/schema.json#L14-L135)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Pending : "Checkout initiated"
Pending --> Active : "Payment confirmed or free acquisition"
Pending --> Pending : "Payment pending"
Active --> Completed : "Learning path finished"
Active --> Expired : "Access expires"
Active --> Revoked : "License or policy revocation"
Active --> Suspended : "Temporary suspension"
Completed --> Expired : "Time box ends"
Expired --> [*]
Revoked --> [*]
Suspended --> Active : "Suspension lifted"
```

[No diagram sources needed since this diagram shows conceptual enrollment states, not specific file mappings]

### Data ownership boundaries

- **Formation portal**: owns resource bundles, offers, editions, students, matriculas, access grants, progress, submissions, and certificates.
- **Reservations system**: owns clients, orders, reservations, slots, payments, and checkout URLs.
- **Integration boundary**: the formation portal never exposes raw student PII to external clients. External clients receive filtered library and course data behind HMAC authentication.
- **Snapshot ownership**: access grants capture offer code, initial version, version scope, license type, and edition at activation time so later catalog changes do not alter past entitlements.
- **KH-11 snapshot ownership**: signed acquisition quotes preserve immutable SKU, beneficiary subject key, version reference, service units, and totals for auditable checkout records.

**Section sources**
- [kh-resource-loader.ts:4-12](file://src/lib/kh-resource-loader.ts#L4-L12)
- [kh-resource-loader.ts:123-150](file://src/lib/kh-resource-loader.ts#L123-L150)
- [reservas-sync.ts:14-35](file://src/lib/reservas-sync.ts#L14-L35)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)
- [mi-biblioteca.ts:29-44](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L29-L44)
- [kh11-commerce-core.mjs:22-34](file://src/lib/kh11-commerce-core.mjs#L22-L34)
- [kh11-commerce-core.mjs:434-558](file://src/lib/kh11-commerce-core.mjs#L434-L558)

## Key Constraints & Boundaries

### Eligibility constraints

A learner cannot complete enrollment until:

- The resource exists and is published.
- An active version exists.
- Required assets are attached to the active version.
- The selected offer is commercially available.
- Presale mode is disabled in this version.
- For free acquisition, the offer is free and has no positive price.
- For event-style cohorts, an open edition exists.
- For presencial bookings, a valid slot with sufficient capacity exists.
- The resource has a reservations mapping.
- For KH-11 accompanamiento, `KH11_CHECKOUT_ENABLED` must be true.

Specialized accompanamiento bookings add entitlement-level eligibility:

- The `derecho` must be active and within its validity window.
- The requested duration must exactly match contracted minutes.
- The selected specialist must have an active habilitation for the resource, subtipo, and modality.
- The requested slot must not overlap explicit blocks.
- Single-date exceptions must permit the requested interval.
- Recurring weekly blocks must cover the entire session in the specialist’s IANA timezone.

**Section sources**
- [kh-resource-loader.ts:152-163](file://src/lib/kh-resource-loader.ts#L152-L163)
- [iniciar.ts:79-119](file://src/pages/api/checkout/iniciar.ts#L79-L119)
- [iniciar.ts:128-148](file://src/pages/api/checkout/iniciar.ts#L128-L148)
- [free-acquisition-handler.ts:72-123](file://src/lib/free-acquisition-handler.ts#L72-L123)
- [acompanamiento.ts:61-97](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L61-L97)
- [acompanamiento.ts:445-510](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L445-L510)
- [acompanamiento.ts:768-796](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L768-L796)

### Pricing and currency constraints

Pricing is resolved exclusively on the backend. The frontend must not compute prices. The checkout response includes the resolved price, currency, offer code, initial version, and license type. If the offer is free or zero-priced, the endpoint rejects paid checkout and redirects to free acquisition.

KH-11 snapshots express prices in minor currency units, enforce non-negative discounts and taxes, prevent discounts larger than subtotals, and require explicit zero-amount authorization.

**Section sources**
- [iniciar.ts:77-130](file://src/pages/api/checkout/iniciar.ts#L77-L130)
- [iniciar.ts:220-231](file://src/pages/api/checkout/iniciar.ts#L220-L231)
- [iniciar.ts:273-288](file://src/pages/api/checkout/iniciar.ts#L273-L288)
- [kh11-commerce-core.mjs:116-203](file://src/lib/kh11-commerce-core.mjs#L116-L203)
- [kh11-commerce-core.mjs:224-326](file://src/lib/kh11-commerce-core.mjs#L224-L326)

### Reservations system constraints

- The reservations API URL comes from environment configuration.
- Client creation uses a sync token and returns whether the client was created and whether a portal account already exists.
- Presencial bookings require a slot inside the edition window with enough capacity.
- Orders and reservations are sent to different upstream paths depending on booking mode.
- Webhooks require HMAC timestamp and signature verification.
- Synchronization failures are persisted on offers and editions for operational visibility.
- KH-11 accompanamiento checkout includes a signed acquisition snapshot when enabled.

**Section sources**
- [reservas-sync.ts:9-12](file://src/lib/reservas-sync.ts#L9-L12)
- [reservas-sync.ts:37-79](file://src/lib/reservas-sync.ts#L37-L79)
- [reservas-sync.ts:93-110](file://src/lib/reservas-sync.ts#L93-L110)
- [reservas-sync.ts:134-170](file://src/lib/reservas-sync.ts#L134-L170)
- [reservas-sync.ts:172-321](file://src/lib/reservas-sync.ts#L172-L321)
- [reservas-grant-handler.ts:14-30](file://src/lib/reservas-grant-handler.ts#L14-L30)
- [iniciar.ts:250-296](file://src/pages/api/checkout/iniciar.ts#L250-L296)

### Security and privacy constraints

- Student emails and names are validated before enrollment.
- Magic-link verification is used for non-authenticated free acquisitions.
- External library and course endpoints require HMAC authentication.
- Private materials and evidence downloads are not exposed through public URLs.
- Certificates are verifiable by third parties.
- Learner portfolio visibility is governed by consent.
- KH-11 snapshots require `FORMACION_RESERVAS_HMAC_SECRET` and reject email addresses as beneficiary subject keys.
- Snapshot verification uses constant-time comparison and recomputes totals independently.

**Section sources**
- [iniciar.ts:44-61](file://src/pages/api/checkout/iniciar.ts#L44-L61)
- [iniciar.ts:250-275](file://src/pages/api/checkout/iniciar.ts#L250-L275)
- [free-acquisition-handler.ts:49-59](file://src/lib/free-acquisition-handler.ts#L49-L59)
- [free-acquisition-handler.ts:298-315](file://src/lib/free-acquisition-handler.ts#L298-L315)
- [kh11-commerce-core.mjs:343-428](file://src/lib/kh11-commerce-core.mjs#L343-L428)
- [mi-biblioteca.ts:12-33](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L12-L33)
- [mis-cursos.ts:13-33](file://src/pages/api/integrations/reservas/mis-cursos.ts#L13-L33)

### Error handling behavior

| Scenario | Expected behavior |
|---|---|
| Invalid JSON | Return 400 with invalid JSON error |
| Missing resource or program | Return 404 |
| Resource not ready | Return 409 with blockers and visible availability state |
| Presale enabled | Return 409 with presale disabled code |
| Free offer used in paid checkout | Return 400 with redirect to free acquisition |
| Edition not open | Return 409 |
| Slot outside edition window or insufficient capacity | Return 409 |
| Missing reservations mapping | Return 409 |
| Reservas availability unreachable | Return 502 |
| Reservas order creation fails | Return upstream status with error and existing-code hint |
| Webhook signature invalid | Return 401 |
| Webhook processing fails | Return 503 |
| Disabled KH-11 accompanamiento | Return 409 with `kh11_acompanamiento_sale_disabled` |
| Missing KH-11 HMAC secret | Return 503 with snapshot build error |
| Invalid KH-11 snapshot | Return 409 with snapshot validation code |
| Inactive or expired accompanamiento right | Return 409 with `entitlement_*` or `entitlement_expired` |
| Requested duration differs from contracted minutes | Return 422 with `invalid_booking_duration` |
| Selected specialist lacks habilitation | Return 403 with `specialist_not_eligible` |
| Slot overlaps explicit agenda block | Return 422 with `specialist_blocked_slot` |
| Date exception forbids the day or exceeds hourly window | Return 422 with `outside_specialist_availability` |
| Session crosses days or falls outside weekly blocks | Return 422 with `outside_specialist_availability` |

**Section sources**
- [iniciar.ts:31-61](file://src/pages/api/checkout/iniciar.ts#L31-L61)
- [iniciar.ts:69-119](file://src/pages/api/checkout/iniciar.ts#L69-L119)
- [iniciar.ts:124-184](file://src/pages/api/checkout/iniciar.ts#L124-L184)
- [iniciar.ts:250-296](file://src/pages/api/checkout/iniciar.ts#L250-L296)
- [iniciar.ts:298-338](file://src/pages/api/checkout/iniciar.ts#L298-L338)
- [disponibilidad.ts:15-18](file://src/pages/api/checkout/disponibilidad.ts#L15-L18)
- [disponibilidad.ts:44-68](file://src/pages/api/checkout/disponibilidad.ts#L44-L68)
- [reservas-grant-handler.ts:17-30](file://src/lib/reservas-grant-handler.ts#L17-L30)
- [reservas-grant-handler.ts:122-125](file://src/lib/reservas-grant-handler.ts#L122-L125)
- [free-acquisition-handler.ts:72-81](file://src/lib/free-acquisition-handler.ts#L72-L81)
- [kh11-commerce-core.mjs:434-558](file://src/lib/kh11-commerce-core.mjs#L434-L558)
- [acompanamiento.ts:61-97](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L61-L97)
- [acompanamiento.ts:156-229](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L156-L229)
- [acompanamiento.ts:445-510](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L445-L510)
- [acompanamiento.ts:768-796](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L768-L796)

### What access the learner receives

After successful enrollment, the learner receives:

- An access grant with a stable code and QR token.
- A matriculation record when applicable, including program, edition, origin, progress, and certificate relation.
- A personal library view showing granted resources.
- A course list showing enrolled programs, first lesson, edition details, and certificate status.
- A welcome email with a magic link for non-authenticated learners.
- A checkout URL for paid purchases and a final learning portal URL after activation.
- For activated KH-11 accompanamiento entitlements, an entitlement receiver v2 operation result linked to the access grant.
- For successful accompanamiento bookings, a Saga state, reservation reference, and reconciliation guidance when remote confirmation is uncertain.

**Section sources**
- [free-acquisition-handler.ts:283-295](file://src/lib/free-acquisition-handler.ts#L283-L295)
- [free-acquisition-handler.ts:298-337](file://src/lib/free-acquisition-handler.ts#L298-L337)
- [reservas-grant-handler.ts:67-85](file://src/lib/reservas-grant-handler.ts#L67-L85)
- [reservas-grant-handler.ts:100-164](file://src/lib/reservas-grant-handler.ts#L100-L164)
- [mis-cursos.ts:77-126](file://src/pages/api/integrations/reservas/mis-cursos.ts#L77-L126)
- [mi-biblioteca.ts:35-40](file://src/pages/api/integrations/reservas/mi-biblioteca.ts#L35-L40)
- [acompanamiento.ts:595-618](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L595-L618)
- [acompanamiento.ts:885-923](file://src/pages/api/mi-aprendizaje/acompanamiento.ts#L885-L923)