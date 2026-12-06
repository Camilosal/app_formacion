# Applied Knowledge Routes: Route Aggregation System

<cite>
**Referenced Files in This Document**
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md)
- [kh12-routes-core.mjs](file://src/lib/kh12-routes-core.mjs)
- [kh12-routes-loader.ts](file://src/lib/kh12-routes-loader.ts)
- [kh12-personal-routes.ts](file://src/lib/kh12-personal-routes.ts)
- [rutas/index.astro](file://src/pages/rutas/index.astro)
- [rutas/[slug].astro](file://src/pages/rutas/[slug].astro)
- [mi-aprendizaje/rutas.ts](file://src/pages/api/mi-aprendizaje/rutas.ts)
- [checkout/ruta.ts](file://src/pages/api/checkout/ruta.ts)
- [ruta-conocimiento/schema.json](file://strapi/src/api/ruta-conocimiento/content-types/ruta-conocimiento/schema.json)
- [etapa-ruta/schema.json](file://strapi/src/api/etapa-ruta/content-types/etapa-ruta/schema.json)
- [nodo-ruta/schema.json](file://strapi/src/api/nodo-ruta/content-types/nodo-ruta/schema.json)
</cite>

## Product Overview

Applied Knowledge Routes are goal-oriented collections that help learners achieve a tangible field or implementation result rather than consuming isolated courses, guides, protocols, workshops, or downloads. The system aggregates Formation resources, specialized accompaniment, physical goods and services from the ecosystem store, field milestones, and final achievement closure into one coherent journey.

The product serves four main audiences:

| Audience | Primary value | Typical scenario |
|---|---|---|
| Learner | Clear path from diagnosis to verified application and optional public recognition | Implement an apiary, launch a rural hospitality service, or apply a regenerative land practice |
| Editorial and operations team | Curate reusable routes without duplicating content or prices | Build a route by referencing existing Formation resources and classified ecosystem items |
| Allies and institutions | Offer cohort-aligned journeys with institutional licenses and follow-up rights | Provide a branded learning pathway for partner organizations |
| Governance | Enforce editorial readiness, privacy, and pedagogical rigor | Prevent false certification from purchases alone and protect portfolio consent |

The core value is **one destination per objective**: what the route offers, what the learner already has, what still needs acquisition, how progress is derived from real sources, and where achievements can be published with explicit consent.

**Section sources**
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md:24-81](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md#L24-L81)
- [rutas/index.astro:11-69](file://src/pages/rutas/index.astro#L11-L69)

## Core Business Flows

### Public route discovery and reading flow

A visitor opens `/rutas`, browses published routes, and enters a specific route page. The page loads the route definition, its ordered stages and nodes, external store catalog data, public projects, and community clinic questions. If the visitor is authenticated, it also hydrates personal status and next actions.

```mermaid
flowchart TD
Visitor["Visitor"] --> Catalog["Published routes list"]
Catalog --> Detail["Route detail page"]
Detail --> Loader["Load route, stages, nodes"]
Loader --> ExternalCatalog["Load ecosystem store catalog"]
ExternalCatalog --> Hydration["Hydrate personal status if logged in"]
Hydration --> Tabs["Map, Projects, Clinic"]
Tabs --> Actions["Open resource, schedule accompaniment, buy item, register evidence"]
```

**Diagram sources**
- [rutas/index.astro:6-69](file://src/pages/rutas/index.astro#L6-L69)
- [rutas/[slug].astro:19-111](file://src/pages/rutas/[slug].astro#L19-L111)
- [kh12-routes-loader.ts:90-278](file://src/lib/kh12-routes-loader.ts#L90-L278)

### Personal route activation and milestone creation flow

When a learner starts a route, the system creates or reuses a user project linked to the route, generates initial milestone templates from `hito_aplicacion` nodes, avoids duplicate milestones, and returns project metadata. Progress remains derived; starting a route does not certify completion.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Page as "Route page"
participant API as "Mi aprendizaje routes API"
participant Strapi as "Strapi"
participant Core as "Route core logic"
Learner->>Page : Click "Start route"
Page->>API : POST iniciar_ruta with rutaSlug
API->>Strapi : Load route detail
API->>Core : Generate milestone templates
API->>Strapi : Create or reuse user project
API->>Strapi : Create missing milestone templates
API-->>Page : Project created with hitosCreados
Page-->>Learner : Reload with active project
```

**Diagram sources**
- [rutas/[slug].astro:659-681](file://src/pages/rutas/[slug].astro#L659-L681)
- [mi-aprendizaje/rutas.ts:91-170](file://src/pages/api/mi-aprendizaje/rutas.ts#L91-L170)
- [kh12-routes-core.mjs:236-262](file://src/lib/kh12-routes-core.mjs#L236-L262)

### Incremental package checkout flow

For paid or free missing Formation items, the route computes a quote, excludes already owned items, supports free activation when applicable, signs a snapshot, and forwards a purchase request to the Reservas system. Physical goods and services remain managed by their own stores; only traceable links and context travel back to Formation.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Page as "Route page"
participant Checkout as "Checkout route API"
participant Quote as "Quote engine"
participant Reservas as "Reservas order service"
Learner->>Page : Submit name, email, phone
Page->>Checkout : POST rutaSlug with contact data
Checkout->>Quote : Compute incremental quote
Quote-->>Checkout : Included, missing, excluded, totals
alt Free-only missing items
Checkout->>Checkout : Grant free route items
Checkout-->>Page : freeActivated
else Paid or mixed package
Checkout->>Reservas : Create order with signed snapshot
Reservas-->>Checkout : Order code and checkout URL
Checkout-->>Page : Redirect or show payment result
end
```

**Diagram sources**
- [rutas/[slug].astro:697-763](file://src/pages/rutas/[slug].astro#L697-L763)
- [checkout/ruta.ts:147-399](file://src/pages/api/checkout/ruta.ts#L147-L399)

### Achievement closure flow

Achievement closure is strictly governed by PED-01. Consuming resources, buying items, or attending sessions never completes a route by itself. Mandatory applied milestones must have verified evidence before the learner can consolidate and optionally publish the achievement.

```mermaid
flowchart TD
Start["Learner reaches closure node"] --> CheckProject{"Active project exists?"}
CheckProject --> |No| Block["Block until project is started"]
CheckProject --> |Yes| CheckMilestones{"All mandatory milestones verified?"}
CheckMilestones --> |No| ShowProgress["Show required milestone count"]
CheckMilestones --> |Yes| AllowClosure["Allow summary and portfolio consent"]
AllowClosure --> Save["Save completed state and publication choice"]
Save --> Publish{"Consent granted?"}
Publish --> |Yes| PublicGallery["Include in route gallery"]
Publish --> |No| PrivateCompletion["Keep private completion"]
```

**Diagram sources**
- [kh12-routes-core.mjs:608-657](file://src/lib/kh12-routes-core.mjs#L608-L657)
- [mi-aprendizaje/rutas.ts:240-306](file://src/pages/api/mi-aprendizaje/rutas.ts#L240-L306)
- [rutas/[slug].astro:550-575](file://src/pages/rutas/[slug].astro#L550-L575)

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Published route catalog | Load published `ruta-conocimiento` records with normalized stages and nodes | Browse goal-oriented collections instead of isolated resources | Returns published routes sorted by update time with stage and node counts |
| Route detail page | Render header, personal status, incremental package box, map, projects, and clinic tabs | See what is available, what is missing, and what comes next | Shows 404 when no route exists and degrades gracefully when external catalog fails |
| Route structure validation | Normalize ordering, enforce required fields, block invalid node types, prevent v1 nesting, validate external classification | Prevent broken or misleading routes from publishing | Returns blockers and warnings with zero tolerance for required invariants |
| Personal hydration | Combine concessions, accompaniment rights, enrollments, lesson progress, projects, milestones, and deliveries | Show accurate progress without duplicating source counters | Computes percentage from mandatory nodes and separates consumption from achievement |
| External node state tracking | Store declared status for physical goods and services inside the user project metadata | Let learners track acquisitions and reservations without changing store inventory | Validates allowed states per node type and enforces ownership |
| Milestone generation | Convert `hito_aplicacion` nodes into initial project milestones | Give learners a structured evidence workflow | Skips existing node codes and preserves template metadata |
| Incremental quote | Identify included, missing, excluded, and free items while respecting prior rights | Avoid double charging and show transparent totals | Excludes external store items from Formation package pricing |
| Ecosystem catalog integration | Fetch eligible store resources with memory, Redis, and stale fallback | Display reference price, availability, and traceable links | Marks degraded responses and keeps public route map usable |
| Community clinic aggregation | Aggregate moderated contributions linked to the route or its internal resources | Consolidate practical questions and answers | Filters by resource slug and respects revocation timestamps |

**Section sources**
- [kh12-routes-core.mjs:3-25](file://src/lib/kh12-routes-core.mjs#L3-L25)
- [kh12-routes-core.mjs:58-198](file://src/lib/kh12-routes-core.mjs#L58-L198)
- [kh12-routes-core.mjs:267-679](file://src/lib/kh12-routes-core.mjs#L267-L679)
- [kh12-routes-loader.ts:15-88](file://src/lib/kh12-routes-loader.ts#L15-L88)
- [kh12-routes-loader.ts:90-278](file://src/lib/kh12-routes-loader.ts#L90-L278)
- [kh12-personal-routes.ts:17-79](file://src/lib/kh12-personal-routes.ts#L17-L79)
- [mi-aprendizaje/rutas.ts:39-64](file://src/pages/api/mi-aprendizaje/rutas.ts#L39-L64)
- [mi-aprendizaje/rutas.ts:173-238](file://src/pages/api/mi-aprendizaje/rutas.ts#L173-L238)
- [checkout/ruta.ts:41-100](file://src/pages/api/checkout/ruta.ts#L41-L100)
- [checkout/ruta.ts:102-145](file://src/pages/api/checkout/ruta.ts#L102-L145)

## Data & State

### Core domain model

The route model separates the aggregator from atomic knowledge elements. A route contains ordered stages, and each stage contains ordered nodes. Nodes reference either Formation resources or external ecosystem items.

```mermaid
erDiagram
RUTA_CONOCIMIENTO ||--|{ ETAPA_RUTA : "contains"
ETAPA_RUTA ||--|{ NODO_RUTA : "groups"
NODO_RUTA }o--o| RECURSO_CONOCIMIENTO : "references internal resource"
RUTA_CONOCIMIENTO ||--o{ PROYECTO_USUARIO : "inspires"
PROYECTO_USUARIO ||--o{ HITO_PROYECTO : "tracks milestones"
```

**Diagram sources**
- [ruta-conocimiento/schema.json:1-127](file://strapi/src/api/ruta-conocimiento/content-types/ruta-conocimiento/schema.json#L1-L127)
- [etapa-ruta/schema.json:1-56](file://strapi/src/api/etapa-ruta/content-types/etapa-ruta/schema.json#L1-L56)
- [nodo-ruta/schema.json:1-78](file://strapi/src/api/nodo-ruta/content-types/nodo-ruta/schema.json#L1-L78)

### Node types and business meaning

| Node type | Source | Completion rule |
|---|---|---|
| `recurso_interno` | Formation resource | Enrollment, lesson progress, or download license |
| `acompanamiento` | Formation accompaniment resource | Consumed units under ADR-009; consumption does not certify achievement |
| `bien_fisico_tienda` | Ecosystem store physical good | Declared state such as pending, in management, acquired, or already owned |
| `servicio_fisico_tienda` | Ecosystem store physical service | Declared state such as pending, reserved, completed, or not applicable |
| `hito_aplicacion` | Project milestone | Verified delivery or completed milestone state |
| `cierre_logro` | Project and credential state | Allowed only after mandatory milestones are verified and portfolio consent is handled |

**Section sources**
- [kh12-routes-core.mjs:3-25](file://src/lib/kh12-routes-core.mjs#L3-L25)
- [kh12-routes-core.mjs:476-602](file://src/lib/kh12-routes-core.mjs#L476-L602)
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md:144-154](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md#L144-L154)

### Key state transitions

| State transition | Trigger | Effect |
|---|---|---|
| Draft to published | Editorial review | Route becomes discoverable through the published catalog |
| Route started | Learner clicks start | Creates or reuses user project and initializes milestones |
| External node updated | Learner selects new store/service state | Persists declared state in project metadata |
| Milestone verified | Delivery approved or milestone completed | Increases mandatory verification count |
| Closure enabled | All mandatory milestones verified | Allows summary and portfolio consent submission |
| Closure saved | Learner submits summary and consent | Marks project completed and records publication preference |

**Section sources**
- [mi-aprendizaje/rutas.ts:91-170](file://src/pages/api/mi-aprendizaje/rutas.ts#L91-L170)
- [mi-aprendizaje/rutas.ts:173-238](file://src/pages/api/mi-aprendizaje/rutas.ts#L173-L238)
- [mi-aprendizaje/rutas.ts:240-306](file://src/pages/api/mi-aprendizaje/rutas.ts#L240-L306)
- [kh12-routes-core.mjs:608-657](file://src/lib/kh12-routes-core.mjs#L608-L657)

### Data ownership boundaries

| Data owner | Boundary |
|---|---|
| Formation | Route definition, stages, nodes, Formation resources, enrollments, lesson progress, projects, milestones, deliveries, community contributions |
| Learner | Declared external node state stored in project metadata and portfolio publication consent |
| Ecosystem store | Physical goods, physical services, stock, cart, logistics, and reservation state |
| Reservas | Orders, clients, payments, and checkout URLs |
| Governance | Editorial status, brand governance, privacy, and audit rules |

External store references carry traceability parameters such as `utm_source`, `utm_medium`, `ruta_slug`, and `nodo_codigo`. Inventory, pricing authority, and fulfillment stay outside Formation.

**Section sources**
- [kh12-routes-loader.ts:15-79](file://src/lib/kh12-routes-loader.ts#L15-L79)
- [kh12-routes-core.mjs:476-555](file://src/lib/kh12-routes-core.mjs#L476-L555)
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md:74-81](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md#L74-L81)

## Key Constraints & Boundaries

### Pedagogical constraints

- Payment, purchase, attendance, or session consumption never equals achievement.
- Mandatory applied milestones require verified evidence before closure.
- Accompaniment units may be consumed without completing the route.
- Portfolio publication is voluntary and revocable.

**Section sources**
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md:78-81](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md#L78-L81)
- [kh12-routes-core.mjs:608-657](file://src/lib/kh12-routes-core.mjs#L608-L657)
- [mi-aprendizaje/rutas.ts:277-285](file://src/pages/api/mi-aprendizaje/rutas.ts#L277-L285)

### Structural and editorial constraints

- A route requires a title, central objective, expected result, at least one stage, and at least one node per stage.
- Each node must explain its role in the route.
- Internal nodes must reference a valid Formation resource.
- V1 forbids nesting another route inside a route node.
- External nodes must match their declared ecosystem classification.
- A route cannot publish if mandatory child resources are unpublished.

**Section sources**
- [kh12-routes-core.mjs:58-198](file://src/lib/kh12-routes-core.mjs#L58-L198)
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md:217-222](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md#L217-L222)

### Integration constraints

- External store catalog calls use a short timeout and fall back to memory cache, Redis cache, or stale Redis cache.
- Degraded catalog responses do not hide the route map or academic progress.
- Package checkout requires the KH11 checkout flag when creating a signed snapshot.
- Identity conflicts return a clear conflict code instead of silently failing.
- External store items are excluded from Formation package pricing but keep traceable links.

**Section sources**
- [kh12-routes-loader.ts:15-79](file://src/lib/kh12-routes-loader.ts#L15-L79)
- [rutas/[slug].astro:132-136](file://src/pages/rutas/[slug].astro#L132-L136)
- [checkout/ruta.ts:250-259](file://src/pages/api/checkout/ruta.ts#L250-L259)
- [checkout/ruta.ts:288-291](file://src/pages/api/checkout/ruta.ts#L288-L291)
- [checkout/ruta.ts:325-335](file://src/pages/api/checkout/ruta.ts#L325-L335)

### Performance characteristics

- Route listing uses a single Strapi query with populated stages and nodes.
- Route detail performs parallel queries for the route, ecosystem catalog, public projects, and community clinic.
- External catalog uses memory cache, Redis cache, and stale fallback to reduce upstream load.
- Personal hydration batches concessions, rights, enrollments, projects, and deliveries.
- Next actions are limited to three recommendations to avoid visual saturation.

**Section sources**
- [kh12-routes-loader.ts:9-13](file://src/lib/kh12-routes-loader.ts#L9-L13)
- [kh12-routes-loader.ts:203-238](file://src/lib/kh12-routes-loader.ts#L203-L238)
- [kh12-personal-routes.ts:30-57](file://src/lib/kh12-personal-routes.ts#L30-L57)
- [kh12-routes-core.mjs:389-399](file://src/lib/kh12-routes-core.mjs#L389-L399)

### Risk and degradation guidance

| Risk | Observed mitigation |
|---|---|
| Missing external catalog response | Return degraded flag and render cached or stale catalog |
| Archived or unavailable child resource | Mark node temporarily unavailable and preserve historical progression |
| Invalid external classification | Block publication and require formalization under ADR-009 |
| False sense of completion | Separate access, input, session, and milestone states |
| Unauthenticated mutation | Require portal session and validate project ownership |

**Section sources**
- [kh12-routes-loader.ts:32-62](file://src/lib/kh12-routes-loader.ts#L32-L62)
- [ADR-010-rutas-conocimiento-aplicado-como-agregadores.md:217-239](file://docs/ADR/ADR-010-rutas-conocimiento-aplicado-como-agregadores.md#L217-L239)
- [mi-aprendizaje/rutas.ts:39-70](file://src/pages/api/mi-aprendizaje/rutas.ts#L39-L70)
- [mi-aprendizaje/rutas.ts:183-209](file://src/pages/api/mi-aprendizaje/rutas.ts#L183-L209)