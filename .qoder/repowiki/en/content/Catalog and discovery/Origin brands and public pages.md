# Origin brands and public pages

<cite>
**Referenced Files in This Document**
- [src/pages/marca/[marca].astro](file://src/pages/marca/[marca].astro)
- [src/lib/tema-marca.ts](file://src/lib/tema-marca.ts)
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [strapi/scripts/seed-marcas.mjs](file://strapi/scripts/seed-marcas.mjs)
- [strapi/scripts/seed-iwage-marcas-fase3.mjs](file://strapi/scripts/seed-iwage-marcas-fase3.mjs)
- [src/lib/kh-catalog-loader.ts](file://src/lib/kh-catalog-loader.ts)
- [src/lib/kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)
</cite>

## Product Overview

Origin brands are the public-facing identities behind the Formación Hub. Each origin brand represents a project or partner that publishes training programs, resources, cohorts, and producer profiles under its own visual identity while remaining discoverable from the shared catalog.

The main value for users is clarity: when a visitor lands on an origin brand page, they immediately see whose curriculum they are exploring, what the brand stands for, which producers are involved, and which published programs or resources belong to that brand. The page also links outward to the brand’s own website when one exists.

Target audiences include:

- Students and learners who want to explore programs by brand.
- Producers and allied institutions who need their brand presence to be accurate and consistent.
- Editorial and operations teams who publish and curate programs per brand.
- Visitors arriving from external marketing channels who expect a branded landing experience rather than a generic catalog entry.

Applicable scenarios include launching a new Iwagé vertical, publishing a partner’s curated learning path, presenting a personal brand such as the Camilo Saldarriaga portal, or surfacing marketplace resources grouped by origin brand.

## Core Business Flows

### Public brand landing flow

A visitor requests `/marca/<slug>`. The system loads the published `marca-origen` document matching that slug. If no published brand exists, or if the brand is not allowed to be public, the request redirects to the Explore page. When a brand is found, the page renders:

1. Brand name and description.
2. Optional link to the brand’s public domain.
3. Active producer cards when producers are linked and active.
4. A card grid showing either marketplace resources or programs belonging to the brand.
5. Price labels, delivery modality labels, cover images, and hover descriptions.

```mermaid
flowchart TD
Start["Visitor opens /marca/slug"] --> LoadBrand["Load published marca-origen by slug"]
LoadBrand --> Exists{"Published brand exists?"}
Exists --> |No| Redirect["Redirect to /explorar"]
Exists --> |Yes| CheckPublic{"Brand allowed to be public?"}
CheckPublic --> |No| Redirect
CheckPublic --> |Yes| LoadContent["Load programs and marketplace resources for the brand"]
LoadContent --> ResolveTheme["Resolve brand theme"]
ResolveTheme --> RenderPage["Render brand landing with cards"]
RenderPage --> End["User browses programs or resources"]
```

**Diagram sources**
- [src/pages/marca/[marca].astro:14-70](file://src/pages/marca/[marca].astro#L14-L70)
- [src/pages/marca/[marca].astro:72-169](file://src/pages/marca/[marca].astro#L72-L169)

### Theme resolution flow

Each brand can override its colors through a JSON theme stored in Strapi. The presentation layer resolves a base theme by slug and then merges any custom values. If no custom theme is present, the default Hub theme is used.

```mermaid
flowchart TD
Slug["Brand slug"] --> Lookup["Lookup BRAND_THEMES by slug"]
Lookup --> HasBase{"Base theme found?"}
HasBase --> |No| DefaultHub["Use DEFAULT_HUB_THEME"]
HasBase --> |Yes| UseBase["Use brand base theme"]
UseBase --> CustomTema{"Custom tema_json present?"}
DefaultHub --> CustomTema
CustomTema --> |No| FinalTheme["Final theme equals base"]
CustomTema --> |Yes| Merge["Merge custom fields over base fields"]
Merge --> FinalTheme
FinalTheme --> ApplyStyle["Apply primary, accent, surface, badgeText to page"]
```

**Diagram sources**
- [src/lib/tema-marca.ts:24-56](file://src/lib/tema-marca.ts#L24-L56)

### Data ownership boundaries

- **Strapi owns brand metadata.** The `marca-origen` content type stores name, slug, public domain, description, logo, theme JSON, webhook URL, activation state, brand type, curation status, trust level, and relations to producers, programs, and knowledge resources.
- **The Astro page owns presentation.** It decides whether to show programs, marketplace resources, producer cards, price text, and brand badges.
- **Catalog loader contributes marketplace resources.** Marketplace items are filtered by brand slug before being merged into the display list.
- **Seed scripts own initial data.** They create or update published brands and related programs without replacing editorial control.

**Section sources**
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [src/pages/marca/[marca].astro:14-70](file://src/pages/marca/[marca].astro#L14-L70)
- [src/lib/kh-catalog-loader.ts:51-60](file://src/lib/kh-catalog-loader.ts#L51-L60)
- [strapi/scripts/seed-marcas.mjs:16-89](file://strapi/scripts/seed-marcas.mjs#L16-L89)

## Feature Module List

### Origin brand content model

The `marca-origen` content type defines the business contract for an origin brand. It includes required identification fields, optional branding assets, activation and governance flags, and relations to producers, programs, and knowledge resources.

Key responsibilities:

- Identify each brand with a stable slug derived from its name.
- Store a human-readable name and description for public pages.
- Link to the brand’s external public site when applicable.
- Allow a JSON theme to customize primary color, accent, surface, and badge text.
- Distinguish Hub brands from allied brands.
- Track curation state and trust level for governance.
- Relate producers, programs, and knowledge resources to the brand.

Acceptance criteria:

- A published brand with a valid slug can be reached at `/marca/<slug>`.
- A non-published or non-public brand does not render its landing page.
- Theme overrides merge safely over built-in brand themes.
- Relations to producers, programs, and resources are available for public rendering.

**Section sources**
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)

### Public brand landing page

The `[marca].astro` page is the main public entry point for an origin brand. It fetches only published data, filters inactive producers, loads programs and marketplace resources, resolves the brand theme, and renders a structured landing section followed by a responsive card grid.

Responsibilities:

- Resolve the brand by slug from the URL.
- Reject unpublished or non-public brands.
- Show the brand name, description, and optional external site link.
- Display active producer cards with type labels and short bio.
- Prefer marketplace resources when available; otherwise fall back to programs.
- Format prices in Colombian pesos and label delivery modalities.
- Pass the resolved theme into the shared portal layout.

Acceptance criteria:

- Unknown slugs redirect to `/explorar`.
- Partner brands follow the same public visibility rules enforced by the aliado helper.
- Empty brands show a clear “no content yet” message.
- Cards link to `/p/<slug>` resource pages.

**Section sources**
- [src/pages/marca/[marca].astro:1-170](file://src/pages/marca/[marca].astro#L1-L170)
- [src/lib/kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)

### Brand theme resolver

The theme module centralizes brand colors and provides a deterministic resolution function. It exports a default Hub theme, a map of built-in brand themes, a merge function, and utility helpers for program category and cover resolution.

Responsibilities:

- Provide a consistent default theme for unknown brands.
- Map known brand slugs to their intended palette.
- Merge custom `tema_json` values over base values.
- Expose modality labels used across public cards.
- Reuse program category and cover logic shared with other parts of the catalog.

Acceptance criteria:

- Every seeded brand has a recognizable base theme.
- Custom theme values never crash the page when missing or malformed.
- Missing custom fields fall back to the base theme.
- Modality labels are readable for students and editors.

**Section sources**
- [src/lib/tema-marca.ts:1-65](file://src/lib/tema-marca.ts#L1-L65)

### Seed data for brands and programs

Two seed scripts support brand and program setup:

- `seed-marcas.mjs` idempotently creates or updates nine Hub brands with names, slugs, public domains, descriptions, and theme JSON.
- `seed-iwage-marcas-fase3.mjs` seeds real programs, modules, lessons, editions, and pricing for selected Iwagé brands.

Responsibilities:

- Keep development, staging, and testing environments aligned.
- Avoid duplicate records by checking existing documents.
- Publish created or updated records.
- Preserve editorial control by updating rather than deleting content.

Acceptance criteria:

- Running the script twice does not corrupt data.
- Brands referenced by programs exist before program seeding.
- Program titles, prices, modality, and certification rules match the seed payload.

**Section sources**
- [strapi/scripts/seed-marcas.mjs:1-138](file://strapi/scripts/seed-marcas.mjs#L1-L138)
- [strapi/scripts/seed-iwage-marcas-fase3.mjs:1-800](file://strapi/scripts/seed-iwage-marcas-fase3.mjs#L1-L800)

## Data & State

### Origin brand data model

The origin brand model combines identity, branding, governance, and relationships.

| Field | Purpose | Public impact |
|---|---|---|
| `nombre` | Human-readable brand name | Appears as the page heading and browser title. |
| `slug` | Stable URL identifier | Determines the `/marca/<slug>` route. |
| `dominio_publico` | External brand site | Renders an outbound link when present. |
| `descripcion` | Brand narrative | Shown below the heading. |
| `logo` | Visual asset | Available for future or internal use. |
| `tema_json` | Color and surface overrides | Controls primary, accent, surface, and badge text. |
| `activa` | Activation flag | Used alongside publication state. |
| `tipo_marca` | Hub or allied brand | Controls ally badge and visibility policy. |
| `reservas_aliado_id` | Reservation integration reference | Supports partner checkout flows. |
| `estado_curaduria` | Curation state | Supports editorial governance. |
| `nivel_confianza` | Trust level | Influences ally verification badge. |
| `productores` | One-to-many relation | Shows producer cards when active. |
| `programas` | One-to-many relation | Programs appear in the brand card grid. |
| `recursos_conocimiento` | One-to-many relation | Knowledge resources may be surfaced by brand. |

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Draft : "Create marca-origen"
Draft --> Published : "Publish brand"
Published --> Draft : "Unpublish or edit"
Published --> Suspended : "Curation blocks brand"
Suspended --> Published : "Restore after review"
Published --> [*] : "Delete brand"
```

### Data ownership boundaries

- **Brands** are authored in Strapi and consumed by the public page and operational interfaces.
- **Programs** belong to a brand but are rendered conditionally depending on whether marketplace resources already exist for that brand.
- **Marketplace resources** are loaded through the catalog loader and filtered by brand slug.
- **Producers** are shown only when linked and marked active.
- **Themes** are resolved server-side before HTML rendering, so clients receive final colors rather than raw theme JSON.

**Section sources**
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)
- [src/pages/marca/[marca].astro:25-70](file://src/pages/marca/[marca].astro#L25-L70)
- [src/lib/kh-catalog-loader.ts:51-60](file://src/lib/kh-catalog-loader.ts#L51-L60)

## Key Constraints & Boundaries

### Public visibility constraints

Only published brands are considered for the public landing page. Additionally, allied brands must pass the public partner check before being displayed. Unknown or rejected brands redirect visitors to the Explore page instead of showing an empty or private brand page.

### Theme constraints

The theme resolver requires a safe base theme. Custom `tema_json` values are merged field by field. Invalid or missing custom values do not replace the entire theme; they fall back to the base or default Hub theme. This prevents broken colors when content is incomplete.

### Content selection constraint

The landing page prefers marketplace resources when they exist for the brand. If none are found, it falls back to programs. This keeps the page useful even when a brand has not yet populated both catalogs.

### Integration boundary

The public page reads from Strapi and the public catalog loader. It does not write to Strapi directly. Seeding and administrative updates happen through separate scripts and operational endpoints, keeping the public route read-only during normal rendering.

### Business constraints

- Prices are displayed in Colombian pesos when present.
- Free or included resources show a friendly “Gratis / Incluido” label.
- Delivery modality labels come from a controlled mapping rather than raw database values.
- External brand sites open in a new tab with security attributes.
- Producer cards require an active state to appear publicly.

**Section sources**
- [src/pages/marca/[marca].astro:14-70](file://src/pages/marca/[marca].astro#L14-L70)
- [src/lib/tema-marca.ts:43-56](file://src/lib/tema-marca.ts#L43-L56)
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json:41-62](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L41-L62)