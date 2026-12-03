# Catalog and discovery

<cite>
**Referenced Files in This Document**
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/pages/index.astro](file://src/pages/index.astro)
- [src/pages/explorar.astro](file://src/pages/explorar.astro)
- [src/pages/marca/[marca].astro](file://src/pages/marca/[marca].astro)
- [src/pages/p/[slug].astro](file://src/pages/p/[slug].astro)
- [src/pages/r/[slug].astro](file://src/pages/r/[slug].astro)
- [src/pages/go/[slug].astro](file://src/pages/go/[slug].astro)
- [src/components/recurso/ResourceCard.astro](file://src/components/recurso/ResourceCard.astro)
- [src/components/recurso/AdaptiveResourceDetail.astro](file://src/components/recurso/AdaptiveResourceDetail.astro)
- [src/pages/api/public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [src/pages/api/public/recursos/[slug].ts](file://src/pages/api/public/recursos/[slug].ts)
- [src/pages/api/public/programas.ts](file://src/pages/api/public/programas.ts)
</cite>

## Product Overview

The public catalog is the front door of the Iwagé Conocimiento learning marketplace. It presents programs, modules, lessons, downloadable resources, workshops, events, and origin brands so learners can quickly understand what exists, who produced it, how it fits their situation, and whether they can start now.

Learners are not forced into a single path. They can:

- Start at the home page to see curated categories, available items, and quick links by need.
- Use the Explore page to search and filter by brand, category, format, delivery mode, access type, availability, moment of need, use context, objective, or immediate help.
- Open a resource card to reach a detailed landing page that explains purpose, audience, version, license, price, editions, related materials, and next steps.
- Follow a short `/go` link from field stations, QR codes, or partner sites to a canonical destination.
- Use a compact QR station page for fast on-site checks when only a few steps or authorized files are needed.
- Browse an origin brand page when they want everything published under a specific producer or ally brand.

The catalog does not show private student data. Public pages expose only published content, public metadata, visible availability, and safe presentation information. Private downloads, evidence files, and personal progress remain behind verified access.

## Core Business Flows

### Learner finds a resource through the home page

```mermaid
flowchart TD
Home["Home page"] --> Categories["Explore by Hub area"]
Home --> AvailableNow["Available now"]
Home --> FullCatalog["Full catalog"]
Categories --> Explore["Explore page"]
AvailableNow --> Explore
FullCatalog --> Explore
Explore --> Card["Resource card"]
Card --> Detail["Public resource detail"]
```

**Diagram sources**
- [src/pages/index.astro:33-184](file://src/pages/index.astro#L33-L184)
- [src/pages/explorar.astro:71-271](file://src/pages/explorar.astro#L71-L271)
- [src/components/recurso/ResourceCard.astro:13-71](file://src/components/recurso/ResourceCard.astro#L13-L71)
- [src/pages/p/[slug].astro:114-139](file://src/pages/p/[slug].astro#L114-L139)

### Learner filters the catalog

The Explore page loads the full public catalog once, computes facets, and applies query parameters without inventing empty options. A learner can combine search text with brand, category, type, delivery mode, access condition, availability, moment of need, use context, objective, and immediate help. The UI shows counts so learners can compare options before selecting them.

```mermaid
flowchart TD
Params["URL query parameters"] --> Loader["Load public catalog"]
Loader --> Facets["Compute facets from existing data"]
Facets --> Filter["Apply strict filters"]
Filter --> Results["Show matching cards"]
Results --> Detail["Open resource detail"]
```

**Diagram sources**
- [src/pages/explorar.astro:8-41](file://src/pages/explorar.astro#L8-L41)
- [src/lib/kh-catalog-core.mjs:368-453](file://src/lib/kh-catalog-core.mjs#L368-L453)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

### Learner opens a resource detail page

The detail page resolves the public projection of the resource, its active version, offers, open editions, program structure, and assets. If the learner is logged in, it also checks for an active grant or enrollment and favorite collections. For presencial or hybrid experiences, it may fetch nearby available slots from the reservations system.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Page as "Resource detail page"
participant Loader as "Catalog loader"
participant Strapi as "Strapi"
participant Reservas as "Reservations service"
Browser->>Page : GET /p/slug
Page->>Loader : Load public resource detail
Loader->>Strapi : Fetch resource, versions, offers, editions, relations
Strapi-->>Loader : Raw catalog data
Loader-->>Page : Projected public resource
Page->>Page : Resolve theme, access, and user collections
Page->>Reservas : Optional availability for presencial slots
Reservas-->>Page : Initial slots
Page-->>Browser : Adaptive resource detail
```

**Diagram sources**
- [src/pages/p/[slug].astro:13-107](file://src/pages/p/[slug].astro#L13-L107)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)
- [src/components/recurso/AdaptiveResourceDetail.astro:42-78](file://src/components/recurso/AdaptiveResourceDetail.astro#L42-L78)

### Learner uses a QR or field station shortcut

A short `/go` route validates the slug, checks that the resource is not retired or archived, and redirects to either the compact QR station page or the full resource detail. The QR station page evaluates station access, emits a learning event when possible, and shows only authorized quick steps and assets.

```mermaid
flowchart TD
Go["GET /go/slug"] --> Validate["Clean slug and check editorial state"]
Validate --> RedirectQR{"QR or station context?"}
RedirectQR --> |Yes| Station["GET /r/slug"]
RedirectQR --> |No| Detail["GET /p/slug?origen=qr"]
Station --> Access["Evaluate station access"]
Access --> Show["Show quick steps and authorized assets"]
```

**Diagram sources**
- [src/pages/go/[slug].astro:4-33](file://src/pages/go/[slug].astro#L4-L33)
- [src/pages/r/[slug].astro:11-90](file://src/pages/r/[slug].astro#L11-L90)

### Learner browses an origin brand

The brand page loads the origin brand document, verifies that it is public, lists active producers, and displays programs and catalog resources under that brand. If no public brand document exists, the visitor is redirected back to the Explore page.

```mermaid
flowchart TD
BrandUrl["GET /marca/slug"] --> FetchBrand["Fetch published origin brand"]
FetchBrand --> PublicCheck{"Is partner brand public?"}
PublicCheck --> |No| Explore["Redirect to Explore"]
PublicCheck --> |Yes| Programs["Fetch programs"]
Programs --> Resources["Filter catalog resources by brand"]
Resources --> Display["Display brand cards"]
```

**Diagram sources**
- [src/pages/marca/[marca].astro:8-70](file://src/pages/marca/[marca].astro#L8-L70)

## Feature Module List

### Home page

- Shows the marketplace positioning, Hub areas, available-now entry point, and featured resources.
- Links directly to filtered Explore views by category, moment of need, and format.
- Uses the same public catalog loader as the Explore page so counts and highlights stay consistent.

**Section sources**
- [src/pages/index.astro:1-184](file://src/pages/index.astro#L1-L184)

### Explore page

- Loads the full public catalog and computes facets from real items.
- Supports search and filtering by brand, category, type, delivery mode, access condition, availability, moment of need, use context, objective, and immediate help.
- Preserves other filters when navigating between categories.
- Displays a JSON API link for developers and integrators.

**Section sources**
- [src/pages/explorar.astro:1-271](file://src/pages/explorar.astro#L1-L271)
- [src/lib/kh-catalog-core.mjs:368-453](file://src/lib/kh-catalog-core.mjs#L368-L453)

### Resource card

- Presents title, category badge, delivery mode, summary, cover image, version, availability, access condition, price, and brand name.
- Always links to the canonical `/p/slug` detail page.
- Avoids exposing private download URLs or internal identifiers.

**Section sources**
- [src/components/recurso/ResourceCard.astro:1-71](file://src/components/recurso/ResourceCard.astro#L1-L71)

### Public resource detail

- Adapts presentation for downloadable resources, academic programs, and events.
- Shows value proposition, target audience, expected results, requirements, license, technical maturity, brand, producers, and relationships.
- Displays modules and lessons, marking free previews where allowed.
- Shows open editions, agenda, and logistics for presencial or hybrid experiences.
- Integrates acquisition, free enrollment, favorites, collections, and direct download only when access is granted.
- Generates a QR code pointing to the canonical `/go` route.

**Section sources**
- [src/pages/p/[slug].astro:1-139](file://src/pages/p/[slug].astro#L1-L139)
- [src/components/recurso/AdaptiveResourceDetail.astro:1-800](file://src/components/recurso/AdaptiveResourceDetail.astro#L1-L800)

### Origin brand page

- Displays the brand description, public domain link, and active producers.
- Lists programs and catalog resources belonging to the brand.
- Applies brand theme and trust labels such as curated ally or verified autonomous ally.
- Redirects to Explore when the brand is not public.

**Section sources**
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)

### QR and field station routes

- `/go/slug` provides a stable, short redirect compatible with field stations and partner sites.
- `/r/slug` shows a compact, mobile-friendly view with quick verification steps and authorized assets.
- Emits a learning event when a portal session is present.
- Returns 404 when the resource is missing or access is denied.

**Section sources**
- [src/pages/go/[slug].astro:1-34](file://src/pages/go/[slug].astro#L1-L34)
- [src/pages/r/[slug].astro:1-171](file://src/pages/r/[slug].astro#L1-L171)

### Public APIs

- `/api/public/recursos` returns filtered catalog items and facets using the same rules as the Explore page.
- `/api/public/recursos/[slug]` returns a safe public projection of one resource without private download URLs.
- `/api/public/programas` returns programs, categories, brands, and open editions with CORS restricted to approved origins.
- All public endpoints include short cache headers and error responses.

**Section sources**
- [src/pages/api/public/recursos/index.ts:1-60](file://src/pages/api/public/recursos/index.ts#L1-L60)
- [src/pages/api/public/recursos/[slug].ts:1-58](file://src/pages/api/public/recursos/[slug].ts#L1-L58)
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)

## Data & State

### Public catalog projection

The catalog loader gathers knowledge resources, resource versions, commercial offers, cohort editions, resource relations, and active origin brands. It groups related data by resource, selects the active version, computes open editions, and projects each item into a safe public contract.

Key projected fields include:

- Identifier and presentation: `documentId`, `slug`, `titulo`, `presentacion`.
- Category and brand: `categoria`, `marca`, `productores`.
- Type and delivery: `tipoRecurso`, `modalidadEntrega`.
- Access and purchase: `condicionAcceso`, `adquirible`, `ofertas`, `precioCop`, `moneda`.
- Availability and readiness: `estadoDisponibilidadVisible`, `disponibilidadLabel`.
- Versioning: `versionVigente`, `versionesPublicadas`, `versionScopeLabel`.
- Program linkage: `programaSlug`, `horasCertificadas`, `certificable`, `modulos`.
- Contextual discovery: `momentosNecesidad`, `contextosUso`, `objetivosAplicacion`, `modalidadAyudaInmediata`.
- Assets and relations: `activosResumen`, `relaciones`.

```mermaid
classDiagram
class KnowledgeResource {
+string documentId
+string slug
+string titulo
+string tipo_recurso
+string estado_editorial
+object marca
+object programa_aprendizaje
}
class ResourceVersion {
+string semver
+string estado
+boolean es_vigente
+array activos
}
class CommercialOffer {
+string codigo
+number precio_cop
+boolean es_gratuita
+string version_scope
}
class CohortEdition {
+string codigo
+string estado
+string fecha_inicio
+string ubicacion_o_url
}
class PublicResource {
+string slug
+string titulo
+object categoria
+object marca
+string condicionAcceso
+boolean adquirible
+object versionVigente
+array ofertas
+array edicionesAbiertas
+array relaciones
}
KnowledgeResource --> ResourceVersion : "has versions"
KnowledgeResource --> CommercialOffer : "has offers"
KnowledgeResource --> CohortEdition : "linked or grouped by program"
PublicResource --> KnowledgeResource : "projected from"
PublicResource --> ResourceVersion : "active version"
PublicResource --> CommercialOffer : "selected offer"
PublicResource --> CohortEdition : "open editions"
```

**Diagram sources**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:166-366](file://src/lib/kh-catalog-core.mjs#L166-L366)

### Discovery facets

Facets are computed strictly from existing items. There is no synthetic empty option generation. Each facet includes a value, label, and count. Supported facets are:

- Brands
- Categories
- Resource types
- Delivery modalities
- Access conditions
- Availability states
- Moments of need
- Use contexts
- Application objectives
- Immediate help modes

**Section sources**
- [src/lib/kh-catalog-core.mjs:368-404](file://src/lib/kh-catalog-core.mjs#L368-L404)

### Filtering rules

Filters are applied after projection. Search matches title, subtitle, summary, brand name, category name, resource type label, application objectives, and competency tags. Other filters match exact values on brand slug, category slug, resource type, delivery mode, access condition, and visibility state. Multi-value fields such as moments of need, use contexts, and objectives require an exact match within the stored array.

**Section sources**
- [src/lib/kh-catalog-core.mjs:406-453](file://src/lib/kh-catalog-core.mjs#L406-L453)

### Ownership boundaries

- **Knowledge resources** are the primary public catalog items.
- **Programs** provide structured curricula with modules and lessons.
- **Versions** control published material and active assets.
- **Offers** define price, currency, scope, and acquisition eligibility.
- **Cohort editions** define open sessions, schedules, capacity, and logistics.
- **Origin brands** group producers and apply brand themes and trust signals.
- **User collections and grants** belong to learners and control personal organization and access; they are not part of the public catalog projection.

**Section sources**
- [src/lib/kh-catalog-loader.ts:19-301](file://src/lib/kh-catalog-loader.ts#L19-L301)
- [src/pages/p/[slug].astro:36-79](file://src/pages/p/[slug].astro#L36-L79)

## Key Constraints & Boundaries

### Publication and brand constraints

- Only resources with a published or updating editorial state appear in the public catalog.
- Resources linked to a non-public partner brand are excluded.
- Draft resources are hidden unless an operator preview is explicitly requested and authorized.
- Retired or archived resources do not resolve through the canonical `/go` route.

**Section sources**
- [src/lib/kh-catalog-loader.ts:82-87](file://src/lib/kh-catalog-loader.ts#L82-L87)
- [src/lib/kh-catalog-loader.ts:151-166](file://src/lib/kh-catalog-loader.ts#L151-L166)
- [src/pages/go/[slug].astro:13-32](file://src/pages/go/[slug].astro#L13-L32)

### Availability and acquisition constraints

- Availability is derived from release readiness, active offers, and open editions.
- Presale offers are excluded from public acquisition paths.
- Free, subscription, and paid access are distinguished by offer attributes and readiness.
- Presencial or hybrid resources may require a reservations slot when acquiring without an active grant.

**Section sources**
- [src/lib/kh-catalog-core.mjs:155-244](file://src/lib/kh-catalog-core.mjs#L155-L244)
- [src/pages/p/[slug].astro:81-107](file://src/pages/p/[slug].astro#L81-L107)

### Privacy and security constraints

- Private assets never receive public URLs. Downloads go through a protected endpoint or external URL governed by access grants.
- QR station pages emit learning events but do not expose private file contents.
- Public APIs restrict CORS to approved origins and return short-lived cached responses.
- User favorites and collections are loaded only when a portal session exists.

**Section sources**
- [src/lib/kh-catalog-loader.ts:278-290](file://src/lib/kh-catalog-loader.ts#L278-L290)
- [src/pages/r/[slug].astro:44-73](file://src/pages/r/[slug].astro#L44-L73)
- [src/pages/api/public/recursos/index.ts:5-23](file://src/pages/api/public/recursos/index.ts#L5-L23)
- [src/pages/api/public/programas.ts:6-24](file://src/pages/api/public/programas.ts#L6-L24)

### Performance characteristics

- The Explore page loads the full catalog once per request and filters client-side after server rendering.
- Facets are computed from the loaded items rather than queried separately.
- Public APIs use short cache headers and Redis-backed caching for program queries.
- Graceful fallbacks prevent blank pages when Strapi or external services are unavailable.

**Section sources**
- [src/pages/explorar.astro:19-28](file://src/pages/explorar.astro#L19-L28)
- [src/pages/api/public/programas.ts:26-41](file://src/pages/api/public/programas.ts#L26-L41)
- [src/pages/api/public/programas.ts:132-142](file://src/pages/api/public/programas.ts#L132-L142)

### Integration boundaries

- Programs, resources, versions, offers, editions, relations, and brands come from Strapi.
- Reservations integration is used for availability and checkout flows, not for catalog publication.
- External partner domains can consume public program and resource APIs through allowed-origin CORS.
- Canonical `/go` links keep field QR codes stable even if the final destination changes.

**Section sources**
- [src/lib/kh-catalog-loader.ts:24-57](file://src/lib/kh-catalog-loader.ts#L24-L57)
- [src/pages/p/[slug].astro:81-107](file://src/pages/p/[slug].astro#L81-L107)
- [src/pages/api/public/recursos/[slug].ts:4-22](file://src/pages/api/public/recursos/[slug].ts#L4-L22)
- [src/pages/go/[slug].astro:13-32](file://src/pages/go/[slug].astro#L13-L32)