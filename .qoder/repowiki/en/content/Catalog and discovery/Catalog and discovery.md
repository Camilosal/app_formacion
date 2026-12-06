# Catalog and discovery

<cite>
**Referenced Files in This Document**
- [src/pages/index.astro](file://src/pages/index.astro)
- [src/pages/explorar.astro](file://src/pages/explorar.astro)
- [src/pages/marca/[marca].astro](file://src/pages/marca/[marca].astro)
- [src/pages/p/[slug].astro](file://src/pages/p/[slug].astro)
- [src/pages/r/[slug].astro](file://src/pages/r/[slug].astro)
- [src/components/recurso/ResourceCard.astro](file://src/components/recurso/ResourceCard.astro)
- [src/components/recurso/ResourceHero.astro](file://src/components/recurso/ResourceHero.astro)
- [src/components/recurso/ResourceContents.astro](file://src/components/recurso/ResourceContents.astro)
- [src/components/recurso/ResourceVersions.astro](file://src/components/recurso/ResourceVersions.astro)
- [src/components/recurso/ResourceAccessPanel.astro](file://src/components/recurso/ResourceAccessPanel.astro)
- [src/components/recurso/ResourceCollectionsPanel.astro](file://src/components/recurso/ResourceCollectionsPanel.astro)
- [src/components/recurso/ResourceCommunityTabs.astro](file://src/components/recurso/ResourceCommunityTabs.astro)
- [src/components/recurso/ResourceMediaShowcase.astro](file://src/components/recurso/ResourceMediaShowcase.astro)
- [src/components/recurso/ResourceProvenance.astro](file://src/components/recurso/ResourceProvenance.astro)
- [src/components/recurso/ResourceRecommendations.astro](file://src/components/recurso/ResourceRecommendations.astro)
- [src/components/recurso/ResourceSharePanel.astro](file://src/components/recurso/ResourceSharePanel.astro)
- [src/lib/kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/categorias-marketplace.mjs](file://src/lib/categorias-marketplace.mjs)
- [src/lib/kh-domain-core.mjs](file://src/lib/kh-domain-core.mjs)
- [src/lib/ficha-derivaciones.mjs](file://src/lib/ficha-derivaciones.mjs)
- [src/pages/api/public/recursos/index.ts](file://src/pages/api/public/recursos/index.ts)
- [src/pages/api/public/programas.ts](file://src/pages/api/public/programas.ts)
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json)
</cite>

## Product Overview

The public catalog is the learner-facing entry point to Iwagé Conocimiento. It presents programs, modules, lessons, downloadable resources, workshops, events, and origin brands as a single searchable marketplace. Learners discover what fits them by topic, brand, resource type, delivery mode, access condition, availability, immediate need, use context, application objective, target actor, site anchor, or free-text search.

The catalog is not only a list. Each item carries:

- A clear presentation type: downloadable guide, protocol, format, plan, technical kit, applied course, learning path, microlesson, practical workshop, event, or on-site activity.
- A category from the Hub marketplace such as agroecology and native beekeeping, light architecture and furniture, specialty coffee and origin knowledge, regenerative tourism and nature, rural land and finance, or conscious technology and AI.
- An origin brand that may be the Hub itself or a curated or verified partner.
- A commercial offer with price, currency, version scope, and acquisition state.
- Cohort or session editions when relevant.
- A readiness signal that distinguishes available content, upcoming content, subscription-included content, paid content, and preparation.
- A canonical link for field QR stations and long-term sharing.
- Declared target actors and site anchors that connect the resource to specific audience roles and pages of the wider Iwagé app.

The home page introduces the ecosystem, categories, immediate needs, and featured items. The explore page provides full filtering and faceted counts. Brand pages group programs and resources by origin brand. Resource detail pages now render a modular ficha composed of a hero banner, media showcase, structured contents, provenance, cross-selling recommendations, community tabs, access panel, collections, share dialog, and version history. QR station pages provide quick field help while respecting private assets and grants.

Target users are learners, producers, allied institutions, and operators who need to find, compare, and acquire the right practical knowledge for field, workshop, office, or digital contexts.

**Section sources**
- [src/pages/index.astro:1-184](file://src/pages/index.astro#L1-L184)
- [src/pages/explorar.astro:1-291](file://src/pages/explorar.astro#L1-L291)
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)
- [src/pages/p/[slug].astro:1-394](file://src/pages/p/[slug].astro#L1-L394)
- [src/pages/r/[slug].astro:1-232](file://src/pages/r/[slug].astro#L1-L232)

## Core Business Flows

### Home landing flow

A visitor opens the home page. The loader retrieves published resources, versions, offers, cohort editions, relationships, and active brands. The page shows marketplace categories with counts, immediate need tags, available-now links, and up to twelve highlighted resources sorted so purchasable items appear first.

```mermaid
flowchart TD
Start["Visitor opens home page"] --> Load["Load public catalog data"]
Load --> Categories["Render marketplace categories with counts"]
Load --> Highlights["Sort and highlight available resources"]
Categories --> Explore["Link to explore by category"]
Highlights --> Cards["Show resource cards"]
Cards --> Detail["Open resource detail page"]
Detail --> EnrollOrReserve["Enroll, reserve, download, or view library"]
```

**Diagram sources**
- [src/pages/index.astro:1-184](file://src/pages/index.astro#L1-L184)
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)

### Explore and filter flow

A visitor opens the explore page. The loader returns all projected public resources and computed facets. The form submits query parameters for search, brand, category, type, modality, access condition, availability, moment of need, use context, application objective, target actor, and site anchor. The same filter function powers both the UI and the public JSON API.

```mermaid
sequenceDiagram
participant Visitor as "Visitor"
participant Explore as "Explore page"
participant Loader as "Catalog loader"
participant Filter as "Public filter"
participant Card as "Resource card"
Visitor->>Explore : Open /explorar
Explore->>Loader : Load public catalog
Loader-->>Explore : Items and facets
Explore->>Filter : Apply URL filters
Filter-->>Explore : Filtered items
Explore->>Card : Render matching cards
Visitor->>Explore : Change filters
Explore->>Filter : Reapply filters
Filter-->>Explore : Updated results
```

**Diagram sources**
- [src/pages/explorar.astro:1-291](file://src/pages/explorar.astro#L1-L291)
- [src/lib/kh-catalog-core.mjs:413-460](file://src/lib/kh-catalog-core.mjs#L413-L460)

### Brand landing flow

A visitor opens a brand page. The system loads the origin brand document, verifies it is public, fetches its producers, and loads published programs and catalog resources linked to that brand. If no public brand exists, the request redirects to the explore page.

Brand pages present the brand theme, producer profiles, and either resource cards or program cards depending on what is published.

```mermaid
flowchart TD
Start["Open /marca/:slug"] --> FetchBrand["Fetch origin brand"]
FetchBrand --> Public{"Brand public?"}
Public --> |No| Redirect["Redirect to explore"]
Public --> |Yes| FetchPrograms["Fetch programs by brand"]
FetchPrograms --> FetchResources["Filter catalog resources by brand"]
FetchResources --> Render["Render brand theme, producers, and cards"]
```

**Diagram sources**
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)

### Resource detail flow

A visitor opens a resource detail page. The loader resolves the published resource, optional draft preview for operators, versions, offers, cohort editions, relations, and associated program with modules and lessons. The page composes a modular ficha instead of a single adaptive component:

- `ResourceHero` renders operator banners, access warnings, breadcrumb navigation, title, subtitle, license, brand badge, availability, and owned-resource actions.
- `ResourceMediaShowcase` renders images, videos, posters, thumbnails, and an image lightbox.
- `ResourceContents` renders structured sections, description, deliverables, academic structure, contextual usage, and related classroom links.
- `ResourceProvenance` renders editorial brand, producers, original authorship, maturity, and license.
- `ResourceRecommendations` renders low-barrier alternatives, complementary resources, and other options.
- `ResourceCommunityTabs` renders real cases and clinic threads.
- `ResourceAccessPanel` renders price, acquisition options, owned-access actions, and open editions.
- `ResourceCollectionsPanel` renders favorites and collection navigation.
- `ResourceSharePanel` renders copyable links, social shares, and a field QR code.
- `ResourceVersions` renders current semver, change notes, and accessible version history.

```mermaid
sequenceDiagram
participant Visitor as "Visitor"
participant DetailPage as "Resource detail page"
participant Loader as "Public resource loader"
participant Strapi as "Strapi data"
participant Hero as "ResourceHero"
participant Showcase as "ResourceMediaShowcase"
participant Contents as "ResourceContents"
participant Provenance as "ResourceProvenance"
participant Recommendations as "ResourceRecommendations"
participant Community as "ResourceCommunityTabs"
participant Access as "ResourceAccessPanel"
participant Collections as "ResourceCollectionsPanel"
participant Share as "ResourceSharePanel"
participant Versions as "ResourceVersions"
Visitor->>DetailPage : Open /p/ : slug
DetailPage->>Loader : Load detail by slug
Loader->>Strapi : Fetch resource, versions, offers, editions, relations, program
Strapi-->>Loader : Raw data
Loader-->>DetailPage : Projected public resource
DetailPage->>Hero : Render banner and owned actions
DetailPage->>Showcase : Render visual preview
DetailPage->>Contents : Render description, structure, and deliverables
DetailPage->>Provenance : Render trust and production attribution
DetailPage->>Recommendations : Render cross-selling
DetailPage->>Community : Render cases and clinic tabs
DetailPage->>Access : Render price and enrollment
DetailPage->>Collections : Render favorites
DetailPage->>Share : Render share dialog and QR
DetailPage->>Versions : Render version history
Hero-->>Visitor : Title, badges, and primary actions
Showcase-->>Visitor : Media gallery
Contents-->>Visitor : Content and structure
Provenance-->>Visitor : Origin and license
Recommendations-->>Visitor : Alternatives and complements
Community-->>Visitor : Cases and questions
Access-->>Visitor : Acquisition and editions
Collections-->>Visitor : Favorites
Share-->>Visitor : Links and QR
Versions-->>Visitor : Version details
```

**Diagram sources**
- [src/pages/p/[slug].astro:1-394](file://src/pages/p/[slug].astro#L1-L394)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)
- [src/components/recurso/ResourceHero.astro:1-76](file://src/components/recurso/ResourceHero.astro#L1-L76)
- [src/components/recurso/ResourceMediaShowcase.astro:1-367](file://src/components/recurso/ResourceMediaShowcase.astro#L1-L367)
- [src/components/recurso/ResourceContents.astro:1-672](file://src/components/recurso/ResourceContents.astro#L1-L672)
- [src/components/recurso/ResourceProvenance.astro:1-21](file://src/components/recurso/ResourceProvenance.astro#L1-L21)
- [src/components/recurso/ResourceRecommendations.astro:1-195](file://src/components/recurso/ResourceRecommendations.astro#L1-L195)
- [src/components/recurso/ResourceCommunityTabs.astro:1-185](file://src/components/recurso/ResourceCommunityTabs.astro#L1-L185)
- [src/components/recurso/ResourceAccessPanel.astro:1-71](file://src/components/recurso/ResourceAccessPanel.astro#L1-L71)
- [src/components/recurso/ResourceCollectionsPanel.astro:1-48](file://src/components/recurso/ResourceCollectionsPanel.astro#L1-L48)
- [src/components/recurso/ResourceSharePanel.astro:1-183](file://src/components/recurso/ResourceSharePanel.astro#L1-L183)
- [src/components/recurso/ResourceVersions.astro:1-63](file://src/components/recurso/ResourceVersions.astro#L1-L63)

### QR station flow

A visitor scans a QR code. The short route resolves the station context, module, lesson, and physical station. It loads the resource, active versions, authorized assets, and access grants when a portal session exists. It emits a learning event for tracking and then shows quick steps, authorized materials, or a prompt to open the full resource detail.

```mermaid
flowchart TD
Scan["Scan QR code"] --> Resolve["Resolve station context"]
Resolve --> LoadResource["Load resource and versions"]
LoadResource --> CheckAccess{"Authorized assets?"}
CheckAccess --> |Yes| ShowAssets["Show authorized downloads"]
CheckAccess --> |No| PromptFull["Prompt full resource detail"]
ShowAssets --> Track["Track learning event"]
PromptFull --> Track
Track --> End["End or continue in classroom"]
```

**Diagram sources**
- [src/pages/r/[slug].astro:1-232](file://src/pages/r/[slug].astro#L1-L232)

## Feature Module List

### Home page

**Responsibility:** Introduce the ecosystem, surface marketplace categories, immediate needs, available-now shortcuts, and featured resources.

**User value:** A new learner can quickly choose a topic, see how many resources exist, jump to available items, or explore the full catalog.

**Acceptance criteria:**

- Category links include short names and counts.
- Immediate need links map to explore filters.
- Featured resources prioritize items marked as acquirable.
- Links to the full catalog and personal library remain visible.

**Section sources**
- [src/pages/index.astro:1-184](file://src/pages/index.astro#L1-L184)

### Explore page

**Responsibility:** Provide the complete public catalog with faceted filtering and result counts.

**User value:** Learners narrow thousands of items by exact business need, brand, format, modality, access condition, availability, context, objectives, target actor, and site anchor.

**Acceptance criteria:**

- Search matches title, subtitle, summary, brand name, category name, resource type label, application objectives, competency tags, target actors, and site anchors.
- Facets show only values present in the current dataset, including `actores` and `anclas`.
- Filters preserve existing parameters when navigating between categories.
- Empty states distinguish no catalog data, no matching results, and load errors.

**Section sources**
- [src/pages/explorar.astro:1-291](file://src/pages/explorar.astro#L1-L291)
- [src/lib/kh-catalog-core.mjs:373-407](file://src/lib/kh-catalog-core.mjs#L373-L407)

### Resource card

**Responsibility:** Present a compact, comparable card for every catalog item.

**User value:** Learners compare type, version, category, modality, title, summary, availability, price, brand, target actor, and site anchor at a glance.

**Acceptance criteria:**

- Card links go to the canonical resource detail page.
- Version badge appears when a published version exists.
- Availability badge reflects purchase eligibility, availability state, access condition, price, and currency.
- Brand name is shown even when missing from the resource.

**Section sources**
- [src/components/recurso/ResourceCard.astro:1-71](file://src/components/recurso/ResourceCard.astro#L1-L71)

### Resource detail page

**Responsibility:** Compose the authoritative public view of a resource through focused components rather than one monolithic adaptive component.

**Updated** The ficha no longer uses `AdaptiveResourceDetail.astro`. The page imports and arranges `ResourceHero`, `ResourceMediaShowcase`, `ResourceContents`, `ResourceProvenance`, `ResourceRecommendations`, `ResourceCommunityTabs`, `ResourceAccessPanel`, `ResourceCollectionsPanel`, `ResourceSharePanel`, and `ResourceVersions`. Presentation, modality, and acquisition decisions still come from `ficha-derivaciones.mjs` so panels and dialogs stay consistent with the page.

**User value:** Learners decide whether the resource fits their situation, understand license and update policy, see cohorts or sessions, enroll, reserve, download, save, share, or review versions.

**Acceptance criteria:**

- Draft previews are restricted to operators with brand permission.
- Missing or unpublished resources return a user-friendly 404 with navigation back to the catalog.
- Download buttons require an active grant or matricula.
- Free offers show “free access” instead of a price.
- Presencial or event resources expose cohort selection and reservation slots when available.
- Favorites and collections do not grant access; they only organize the learner’s library.
- Cross-selling recommendations, community tabs, and share dialog are optional and degrade gracefully when empty.
- Structured resource sections render a step navigator when two or more blueprint sections are active.

**Section sources**
- [src/pages/p/[slug].astro:1-394](file://src/pages/p/[slug].astro#L1-L394)
- [src/components/recurso/ResourceHero.astro:1-76](file://src/components/recurso/ResourceHero.astro#L1-L76)
- [src/components/recurso/ResourceMediaShowcase.astro:1-367](file://src/components/recurso/ResourceMediaShowcase.astro#L1-L367)
- [src/components/recurso/ResourceContents.astro:1-672](file://src/components/recurso/ResourceContents.astro#L1-L672)
- [src/components/recurso/ResourceProvenance.astro:1-21](file://src/components/recurso/ResourceProvenance.astro#L1-L21)
- [src/components/recurso/ResourceRecommendations.astro:1-195](file://src/components/recurso/ResourceRecommendations.astro#L1-L195)
- [src/components/recurso/ResourceCommunityTabs.astro:1-185](file://src/components/recurso/ResourceCommunityTabs.astro#L1-L185)
- [src/components/recurso/ResourceAccessPanel.astro:1-71](file://src/components/recurso/ResourceAccessPanel.astro#L1-L71)
- [src/components/recurso/ResourceCollectionsPanel.astro:1-48](file://src/components/recurso/ResourceCollectionsPanel.astro#L1-L48)
- [src/components/recurso/ResourceSharePanel.astro:1-183](file://src/components/recurso/ResourceSharePanel.astro#L1-L183)
- [src/components/recurso/ResourceVersions.astro:1-63](file://src/components/recurso/ResourceVersions.astro#L1-L63)
- [src/lib/ficha-derivaciones.mjs](file://src/lib/ficha-derivaciones.mjs)

### Brand landing page

**Responsibility:** Group programs and resources by origin brand and show producer attribution.

**User value:** Learners trust content by brand and explore everything published under a partner or the Hub.

**Acceptance criteria:**

- Non-public brands redirect to the explore page.
- Active producers are displayed with type, specialty, territory, and short biography.
- Program and resource cards use brand theme colors and consistent cover resolution.
- Empty brand pages inform the visitor without exposing drafts.

**Section sources**
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)

### QR station page

**Responsibility:** Deliver fast, field-friendly access to a resource or lesson step through a QR code.

**User value:** Field workers get immediate guidance without loading a full catalog.

**Acceptance criteria:**

- Unpublished or withdrawn resources show a clear unavailable message.
- Private assets require an AccessGrant or portal session.
- Learning events are emitted when identity is resolvable.
- Station checklists override generic quick steps when present.

**Section sources**
- [src/pages/r/[slug].astro:1-232](file://src/pages/r/[slug].astro#L1-L232)

### Public catalog JSON API

**Responsibility:** Expose filtered catalog data for trusted external origins.

**User value:** Partner sites can render their own listings using the same public projection and filters.

**Acceptance criteria:**

- Only allowed origins receive CORS headers.
- Query parameters match the UI filters, including `actor` and `ancla`.
- Response includes total filtered count, total catalog size, items, and facets.
- Errors return a structured error object.

**Section sources**
- [src/pages/api/public/recursos/index.ts:1-65](file://src/pages/api/public/recursos/index.ts#L1-L65)

### Programs public API

**Responsibility:** Expose published programs with category, brand, payment requirement, price, currency, editions, and cached response.

**User value:** External systems can list programs by category, brand, modality, level, and free-or-paid status.

**Acceptance criteria:**

- Cache key includes all filter dimensions.
- Editions returned are open or in progress.
- Error responses avoid leaking internal details.

**Section sources**
- [src/pages/api/public/programas.ts:1-144](file://src/pages/api/public/programas.ts#L1-L144)

## Data & State

### Core catalog entities

The public catalog projects knowledge resources into a safe, consumer-facing contract. Each projected item contains identification, branding, categorization, presentation type, delivery modality, license, maturity, editorial and production state, provenance, need moments, use contexts, target actors, site anchors, application objectives, competencies, version information, assets, offers, editions, relations, acquisition eligibility, availability state, access condition, price, currency, program linkage, certification hours, and open editions.

| Entity | Purpose | Key public fields | Ownership boundary |
|---|---|---|---|
| Knowledge resource | Canonical learning asset | Slug, title, summary, description, type, brand, category, modality, license, maturity, provenance, versions, assets, offers, editions, relations | Content owner and editor; public projection hides internal paths |
| Version | Published snapshot of a resource | Semver, title, change notes, publication date, active flag | Editor publishes; learner consumes latest eligible version |
| Asset | Deliverable file or external link | Title, format, size, role, visibility, download URL | Private storage requires verified access |
| Commercial offer | Purchase or free option | Code, title, price, currency, version scope, subscription flag, Reservas slug | Commercial team defines; loader excludes presale |
| Cohort edition | Time-bound offering | Code, title, type, modality, dates, location, instructor, capacity, agenda | Operator manages; only open or in-progress editions are public |
| Relation | Link between resources | Type, direction, destination slug, title, resource type | Curator defines; used for complementary or derived views |
| Origin brand | Publisher or partner identity | Slug, name, theme, type, curation state, trust level | Governance approves; only public brands appear |
| Program | Structured learning path | Slug, title, modules, lessons, price, certification, editions | Editorial team owns; modules and lessons gate classroom access |
| Target actor | Declared audience role | `cliente`, `titular`, `operador`, `anfitrion_guia`, `proveedor` | Content author declares; validated against `ACTORES_OBJETIVO` |
| Site anchor | Page where the resource solves a need | `marca/seccion` keys such as `cafe/menu` or `tierras/comprar` | Content author declares; validated against `ANCLAS_SITIO` |

### Projection and filtering rules

The loader groups versions, offers, editions, and relations by resource document identifier. It selects the active version, collects assets, merges resource-level and program-level editions, and projects each resource through the public projector. The projector removes presale offers, computes readiness, derives access condition, normalizes labels, sanitizes assets, sorts versions, and builds a stable public shape.

The filter function applies exact matches for brand, category, type, modality, access condition, and availability. It applies inclusive matches for moments, contexts, target actors, and site anchors. It performs case-insensitive substring search across title, subtitle, summary, brand name, category name, resource type label, application objectives, competency tags, target actors, and site anchors.

```mermaid
flowchart TD
Raw["Raw Strapi rows"] --> Group["Group by resource"]
Group --> Project["Project public resource"]
Project --> Facets["Build facets"]
Facets --> Filter["Apply URL filters"]
Filter --> Output["UI cards and JSON payload"]
```

**Diagram sources**
- [src/lib/kh-catalog-loader.ts:19-125](file://src/lib/kh-catalog-loader.ts#L19-L125)
- [src/lib/kh-catalog-core.mjs:169-460](file://src/lib/kh-catalog-core.mjs#L169-L460)

### Discovery state transitions

Discovery is mostly read-only for learners. The important state transitions happen around acquisition and access:

1. **Not found.** Resource is unpublished, draft without operator permission, or orphaned.
2. **Available but not owned.** Resource is acquirable; learner sees price, availability, and enrollment or reservation action.
3. **Owned or granted.** Learner has an active grant or matricula; downloads, classroom lessons, and agenda become accessible.
4. **Unavailable.** Resource is experimental, preliminary, preparing, temporarily unavailable, or not yet eligible for direct acquisition.
5. **QR limited.** QR page shows quick steps and authorized assets; protected files require login or purchase.
6. **Actor or anchor constrained.** Resources without declared target actors or site anchors remain visible from the brand vitrina but are excluded when a caller requests a specific actor or page anchor.

### Data ownership boundaries

- Content editors own resource metadata, versions, assets, editorial state, target actors, and site anchors.
- Commercial teams define offers, prices, currencies, and version scopes.
- Operators manage cohort editions and schedules.
- Governance controls brand publication, producer status, and operator permissions.
- Learners own favorites and collections; these never grant access.
- Private assets and evidence downloads are served through controlled endpoints, not public URLs.

**Section sources**
- [src/lib/kh-catalog-core.mjs:169-368](file://src/lib/kh-catalog-core.mjs#L169-L368)
- [src/lib/kh-catalog-loader.ts:127-301](file://src/lib/kh-catalog-loader.ts#L127-L301)
- [src/components/recurso/ResourceAccessPanel.astro:1-71](file://src/components/recurso/ResourceAccessPanel.astro#L1-L71)

## Key Constraints & Boundaries

### Public visibility constraints

Only resources with editorial state `publicado` or `en_actualizacion` are included in the public catalog. Resources whose brand is not a public partner brand are excluded. Offers with commercial availability `preventa` are excluded from the public projection. Draft resources are visible only to operators with brand permission.

### Actor and anchor validation constraints

`recurso-conocimiento.actores_objetivo` accepts a JSON array validated against `ACTORES_OBJETIVO`. `recurso-conocimiento.anclas_sitio` accepts a JSON array validated against `ANCLAS_SITIO`. Both default to empty arrays. An empty array is a legal state meaning the resource has no declared target actor or site anchor. Invalid values fail backend validation rather than being silently ignored.

### Access and privacy constraints

Private assets never expose physical storage paths. Downloads use signed or authenticated endpoints. QR stations emit learning events only when student identity can be resolved. Portfolio consent governs portfolio visibility outside this catalog section.

### Commercial and enrollment constraints

Acquisition routes depend on offer configuration. Free resources may enroll directly. Paid resources route to checkout. Subscription-included resources mark the subscription flag. Presencial and event resources may require cohort selection and slot availability from the Reservas system. When no slots are available, the enrollment control remains disabled until availability changes.

### Performance and caching constraints

The public catalog loader batches Strapi queries and groups results by resource identifier. The programs API caches filtered results by category, brand, modality, level, and free-or-paid flag. The public resources API uses short cache headers and stale-while-revalidate behavior. Both APIs restrict CORS to trusted origins.

### Integration boundaries

- Strapi holds source content types for resources, versions, offers, editions, relations, brands, programs, licenses, target actors, and site anchors.
- The Astro server renders pages and projects public contracts.
- The Reservas service provides availability, enrollment, and account redirection.
- Redis caches program listings.
- External domains may consume public JSON under allowed-origin rules.

### User experience constraints

Empty or failing catalog loads must not crash the page. The explore page shows retry, empty catalog, and no-match states. Resource detail pages return 404 or 503 with recovery links. Brand pages redirect when the brand is not public. Canonical slug redirects preserve search parameters.

**Section sources**
- [src/lib/kh-catalog-loader.ts:82-87](file://src/lib/kh-catalog-loader.ts#L82-L87)
- [src/pages/api/public/recursos/index.ts:5-23](file://src/pages/api/public/recursos/index.ts#L5-L23)
- [src/pages/api/public/programas.ts:6-24](file://src/pages/api/public/programas.ts#L6-L24)
- [src/pages/p/[slug].astro:74-84](file://src/pages/p/[slug].astro#L74-L84)
- [src/pages/marca/[marca].astro:46-48](file://src/pages/marca/[marca].astro#L46-L48)
- [src/lib/kh-domain-core.mjs:54-64](file://src/lib/kh-domain-core.mjs#L54-L64)
- [src/lib/kh-domain-core.mjs:322-332](file://src/lib/kh-domain-core.mjs#L322-L332)
- [strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json:145-152](file://strapi/src/api/recurso-conocimiento/content-types/recurso-conocimiento/schema.json#L145-L152)