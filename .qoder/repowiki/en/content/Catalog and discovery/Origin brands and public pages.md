# Origin brands and public pages

<cite>
**Referenced Files in This Document**
- [src/pages/marca/[marca].astro](file://src/pages/marca/[marca].astro)
- [src/pages/explorar.astro](file://src/pages/explorar.astro)
- [src/lib/tema-marca.ts](file://src/lib/tema-marca.ts)
- [src/lib/kh-aliados-core.mjs](file://src/lib/kh-aliados-core.mjs)
- [src/lib/biocorral-brand.ts](file://src/lib/biocorral-brand.ts)
- [src/lib/kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [src/lib/portal-auth.ts](file://src/lib/portal-auth.ts)
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json)
- [strapi/scripts/seed-marcas.mjs](file://strapi/scripts/seed-marcas.mjs)
- [scripts/renombrar-marca-biocorral.sql](file://scripts/renombrar-marca-biocorral.sql)
- [scripts/consolidar-rutas-biocorral.sql](file://scripts/consolidar-rutas-biocorral.sql)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

Origin brands are the public identities behind the training portal. Each origin brand represents a project, partner, or institutional program that publishes formation content under its own name, description, visual identity, and trusted status. The portal uses these brands to shape landing pages, catalog filters, course presentation, and trust signals so visitors can discover offerings by brand while keeping the Hub’s overall experience coherent.

The current public identity for the field school is **BioCorral**, with `escuela-operacion-biocorral` as the canonical slug. Legacy references such as `escuela-operacion-iwagranja`, `IwaGranja`, and related application names remain supported through bidirectional slug resolution and environment variable fallbacks so existing URLs, integrations, grants, and deployments can continue during transition. Governance, editorial teams, allied institutions, and students all rely on this stable public surface while internal identifiers may still carry legacy values.

Applicable scenarios include:
- A visitor navigating from `/explorar` into the BioCorral brand landing page.
- An allied institution publishing resources and programs under its own slug and theme.
- A student filtering the catalog by brand before enrolling or downloading a resource.
- Governance reviewing whether a brand should be active, verified, or suspended.
- Zero-downtime deployment where both new and legacy environment variables resolve the same access rules.
- Database migration where visible brand names update without breaking relational identifiers or published links.

## Core Business Flows

### Brand landing page flow

A user opens a brand landing page at `/[slug]`. The page loads the published origin brand record, checks whether it is publicly allowed, and then renders the brand header, optional external site link, producers, and cards for related programs or knowledge resources. If no public brand matches, the request redirects to the main catalog.

```mermaid
flowchart TD
Start["Open /[slug]"] --> LoadBrand["Load published marca-origen by slug"]
LoadBrand --> PublicCheck{"Public and active?"}
PublicCheck --> |No| Redirect["Redirect to /explorar"]
PublicCheck --> |Yes| LoadContent["Load programs and catalog items for the brand"]
LoadContent --> ResolveTheme["Resolve brand theme"]
ResolveTheme --> RenderPage["Render brand header, producers, and cards"]
RenderPage --> End(["User sees branded landing page"])
```

**Diagram sources**
- [src/pages/marca/[marca].astro:8-50](file://src/pages/marca/[marca].astro#L8-L50)
- [src/lib/kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)

### Catalog filtering by brand

The explore page loads the full public catalog and exposes a brand filter. When a user selects a brand, the URL receives a `marca` parameter and the filtered results show only resources associated with that brand. Facets also list available brands with counts so users can compare options before narrowing.

```mermaid
sequenceDiagram
participant User as "Visitor"
participant Explore as "/explorar"
participant Catalog as "Public catalog loader"
participant Filter as "Resource filter"
participant Card as "Resource card"
User->>Explore : Open explore page
Explore->>Catalog : Load public catalog
Catalog-->>Explore : Items and facets
Explore->>Filter : Apply marca parameter
Filter-->>Explore : Filtered items
Explore->>Card : Render matching resources
Card-->>User : Show brand-aware cards
```

**Diagram sources**
- [src/pages/explorar.astro:8-44](file://src/pages/explorar.astro#L8-L44)
- [src/pages/explorar.astro:130-139](file://src/pages/explorar.astro#L130-L139)
- [src/pages/explorar.astro:260-287](file://src/pages/explorar.astro#L260-L287)

### Theme resolution across public pages

Brand themes are resolved from the brand slug and optional custom theme object. If a brand has no explicit theme, the default Hub theme is used. The resolved theme supplies primary, accent, surface, and badge text values that style buttons, links, backgrounds, and badges consistently on the brand landing page, catalog, and other public surfaces.

```mermaid
flowchart TD
Slug["Brand slug"] --> Lookup["Lookup built-in brand theme"]
Custom["Custom tema_json"] --> Merge["Merge over base theme"]
Lookup --> Base["Base theme"]
Base --> Merge
Merge --> Output["Resolved MarcaTheme"]
Output --> StyleVars["CSS variables for UI"]
```

**Diagram sources**
- [src/lib/tema-marca.ts:17-56](file://src/lib/tema-marca.ts#L17-L56)

### Bidirectional slug resolution for BioCorral and legacy IwaGranja slugs

Public-facing slugs must remain stable because they form URLs, bookmarks, QR codes, and integration contracts. The BioCorral school slug is now canonical, but Strapi records, access grants, and `part_of` relations may still use the legacy slug. Two helper functions translate between them:

- `resolveBioCorralSchoolSlug(slug)` converts the public BioCorral slug back to the legacy slug when reading internal identifiers.
- `toPublicBioCorralSlug(slug)` converts the legacy slug forward to the public BioCorral slug when generating outward links.

This symmetry preserves backward compatibility while allowing new content, catalogs, and public routes to use `escuela-operacion-biocorral`.

```mermaid
flowchart LR
Public["Public slug: escuela-operacion-biocorral"] --> Resolve["resolveBioCorralSchoolSlug"]
Legacy["Legacy slug: escuela-operacion-iwagranja"] --> Resolve
Resolve --> Internal["Internal Strapi or grant identifier"]
Internal --> ToPublic["toPublicBioCorralSlug"]
ToPublic --> Public
```

**Diagram sources**
- [src/lib/biocorral-brand.ts:1-13](file://src/lib/biocorral-brand.ts#L1-L13)

### Environment variable fallback for zero-downtime deployment

During the rename, deployment configurations may still reference legacy environment variables. Access control and SSO flows accept new and legacy names so services can rotate configuration without downtime:

- `BIOCORRAL_INCLUDED_SLUGS` falls back to `IWAGRANJA_INCLUDED_SLUGS`.
- `FORMACION_BIOCORRAL_SSO_SECRET` falls back to `FORMACION_IWAGRANJA_SSO_SECRET`.
- `BIOCORRAL_PROJECT_HMAC_SECRET` falls back to `IWAGRANJA_PROJECT_HMAC_SECRET`.

The effective slug set is normalized, deduplicated, lowercased, and translated through `resolveBioCorralSchoolSlug` before granting access. This means both `escuela-operacion-biocorral` and `escuela-operacion-iwagranja` can activate the same resource during transition, while future environments should prefer the new variable names.

```mermaid
flowchart TD
Env["Environment variables"] --> New["BIOCORRAL_*"]
Env --> Legacy["IWAGRANJA_*"]
New --> Fallback["Fallback resolver"]
Legacy --> Fallback
Fallback --> Normalize["Lowercase, trim, deduplicate"]
Normalize --> Translate["resolveBioCorralSchoolSlug"]
Translate --> Allowed["Allowed slug set for grants"]
```

**Diagram sources**
- [src/lib/portal-auth.ts:224-228](file://src/lib/portal-auth.ts#L224-L228)
- [src/lib/portal-auth.ts:275-284](file://src/lib/portal-auth.ts#L275-L284)
- [src/lib/kh-grant-core.mjs:103-111](file://src/lib/kh-grant-core.mjs#L103-L111)

## Feature Module List

### Brand landing page module

**Responsibility:** Present one origin brand as a public entry point to its programs and resources. It shows the brand name, description, optional external domain, producer profiles, and cards for related content.

**User value:** Visitors immediately understand which brand owns the content, what kind of learning it offers, who produced it, and where to go next.

**Acceptance criteria:**
- A published brand with an active curation state renders its name, description, and cards.
- A non-public or suspended brand redirects to the catalog instead of showing partial data.
- Cards display either knowledge resources or programs depending on what is available for the brand.
- Prices and labels come from the underlying resource or program data.
- The page uses the resolved brand theme for colors and accents.

**Section sources**
- [src/pages/marca/[marca].astro:8-50](file://src/pages/marca/[marca].astro#L8-L50)
- [src/pages/marca/[marca].astro:50-78](file://src/pages/marca/[marca].astro#L50-L78)
- [src/pages/marca/[marca].astro:79-169](file://src/pages/marca/[marca].astro#L79-L169)

### Catalog brand filter module

**Responsibility:** Allow visitors to filter the public catalog by brand while preserving other search parameters such as category, type, modality, access condition, availability, moment, context, and objective.

**User value:** Users can quickly narrow the marketplace to a trusted brand without losing broader discovery options.

**Acceptance criteria:**
- The explore page reads the `marca` query parameter.
- The brand filter dropdown lists available brands from catalog facets.
- Filtering updates the result grid and preserves other active filters.
- Empty or invalid states return clear messages rather than broken layouts.

**Section sources**
- [src/pages/explorar.astro:8-44](file://src/pages/explorar.astro#L8-L44)
- [src/pages/explorar.astro:130-139](file://src/pages/explorar.astro#L130-L139)
- [src/pages/explorar.astro:236-247](file://src/pages/explorar.astro#L236-L247)
- [src/pages/explorar.astro:260-287](file://src/pages/explorar.astro#L260-L287)

### Brand theme module

**Responsibility:** Provide a predictable brand theme system with a default Hub theme, built-in brand themes, and optional per-brand overrides.

**User value:** Each brand can keep its visual identity while remaining recognizable as part of the same portal.

**Acceptance criteria:**
- A known brand slug resolves to its built-in theme when present.
- A missing or invalid custom theme falls back to the base theme.
- Custom theme fields override only the provided values.
- Resolved theme values are exposed as CSS variables for consistent styling.

**Section sources**
- [src/lib/tema-marca.ts:17-56](file://src/lib/tema-marca.ts#L17-L56)

### Partner brand validation module

**Responsibility:** Normalize, validate, and expose brand metadata used by public pages and governance flows. It defines brand types, curation states, trust levels, producer types, and public visibility rules.

**User value:** Only curated, active brands appear publicly. Governance and ally flows receive normalized brand data instead of raw records.

**Acceptance criteria:**
- A brand is considered public only when active and in the active curation state.
- Brand type, curation state, and trust level are validated against allowed values.
- Ally brands require a linked reservation identifier.
- Producer profiles are serialized and filtered to active producers.

**Section sources**
- [src/lib/kh-aliados-core.mjs:1-10](file://src/lib/kh-aliados-core.mjs#L1-L10)
- [src/lib/kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)
- [src/lib/kh-aliados-core.mjs:61-91](file://src/lib/kh-aliados-core.mjs#L61-L91)
- [src/lib/kh-aliados-core.mjs:93-139](file://src/lib/kh-aliados-core.mjs#L93-L139)

### Slug translation module

**Responsibility:** Keep public URLs stable while translating between the canonical BioCorral slug and legacy IwaGranja identifiers used internally.

**User value:** Existing links, QR codes, grants, and integrations continue working while new content uses the canonical brand slug.

**Acceptance criteria:**
- `escuela-operacion-biocorral` translates to `escuela-operacion-iwagranja` when resolving internal identifiers.
- `escuela-operacion-iwagranja` translates to `escuela-operacion-biocorral` when generating public links.
- Unknown slugs pass through unchanged.
- Translation is symmetric and does not mutate original input.

**Section sources**
- [src/lib/biocorral-brand.ts:1-13](file://src/lib/biocorral-brand.ts#L1-L13)

### Environment fallback and included-slug module

**Responsibility:** Accept new and legacy environment variables, normalize the included slug list, and apply it to subscription-based access control and SSO auto-grants.

**User value:** Environments can rotate configuration without downtime, and BioCorral subscriptions grant access only to configured resources.

**Acceptance criteria:**
- `BIOCORRAL_INCLUDED_SLUGS` takes precedence over `IWAGRANJA_INCLUDED_SLUGS`.
- Values are trimmed, lowercased, and deduplicated.
- Empty or malformed input returns the default legacy slug set.
- Included slugs are translated through `resolveBioCorralSchoolSlug` before granting access.
- SSO auto-grant targets match route prefixes or configured slugs.

**Section sources**
- [src/lib/kh-grant-core.mjs:103-111](file://src/lib/kh-grant-core.mjs#L103-L111)
- [src/lib/kh-grant-core.mjs:117-140](file://src/lib/kh-grant-core.mjs#L117-L140)
- [src/lib/portal-auth.ts:224-228](file://src/lib/portal-auth.ts#L224-L228)
- [src/lib/portal-auth.ts:275-284](file://src/lib/portal-auth.ts#L275-L284)

### Seed data module

**Responsibility:** Create or update origin brand records idempotently during provisioning. It sets names, slugs, public domains, descriptions, themes, and activation flags for known Hub brands.

**User value:** Environments can be initialized with representative brands without manual database work.

**Acceptance criteria:**
- Existing brands are updated rather than duplicated.
- New brands are created and published.
- Missing tokens produce a clear error.
- Final output reports created and updated counts.

**Section sources**
- [strapi/scripts/seed-marcas.mjs:1-15](file://strapi/scripts/seed-marcas.mjs#L1-L15)
- [strapi/scripts/seed-marcas.mjs:16-89](file://strapi/scripts/seed-marcas.mjs#L16-L89)
- [strapi/scripts/seed-marcas.mjs:109-137](file://strapi/scripts/seed-marcas.mjs#L109-L137)

### Brand rename and route consolidation migration modules

**Responsibility:** Update visible brand names and consolidate legacy practice routes into master lessons without breaking relational identifiers, published links, or enrollment history.

**User value:** The public brand becomes BioCorral, duplicate practice cards are removed, and legacy routes are marked retired while their content remains recoverable.

**Acceptance criteria:**
- Visible text fields in 16 tables replace legacy brand names with `BioCorral`.
- Relational IDs, slugs, and integration values remain unchanged unless explicitly migrated.
- Consolidation requires exactly eight published legacy resources and eight draft programs.
- Grants, enrollments, and cohort editions block consolidation until reviewed.
- Retired resources are renamed with a `retirado-` prefix and their commercial offers are withdrawn.
- Published legacy programs are deleted; draft programs stay recoverable.

**Section sources**
- [scripts/renombrar-marca-biocorral.sql:1-37](file://scripts/renombrar-marca-biocorral.sql#L1-L37)
- [scripts/consolidar-rutas-biocorral.sql:1-111](file://scripts/consolidar-rutas-biocorral.sql#L1-L111)

## Data & State

### Origin brand model

The origin brand content type stores the public identity and governance state for each brand. Key fields include name, slug, public domain, description, logo, custom theme JSON, webhook URL, activation flag, brand type, curation state, trust level, and relations to producers, programs, and knowledge resources.

| Field | Purpose | Public impact |
|---|---|---|
| `nombre` | Display name of the brand | Appears in titles, headers, and navigation |
| `slug` | Stable URL segment | Determines `/[slug]` landing page |
| `dominio_publico` | External brand website | Renders an outbound link when present |
| `descripcion` | Brand summary | Shown below the brand title |
| `logo` | Brand image asset | Available for branding surfaces |
| `tema_json` | Optional color overrides | Merges with built-in or default theme |
| `activa` | Activation flag | Required for public visibility |
| `tipo_marca` | Hub or ally brand | Changes governance and ally behavior |
| `estado_curaduria` | Pending, active, suspended | Active brands are public |
| `nivel_confianza` | Curated or verified autonomous | Adds trust label on public pages |
| `productores` | Relation to producer profiles | Shows producer cards on the brand page |
| `programas` | Relation to programs | Programs appear as brand cards |
| `recursos_conocimiento` | Relation to knowledge resources | Resources appear as brand cards |

**Section sources**
- [strapi/src/api/marca-origen/content-types/marca-origen/schema.json:1-83](file://strapi/src/api/marca-origen/content-types/marca-origen/schema.json#L1-L83)

### Public visibility state

A brand becomes publicly visible when it is active and its curation state is active. The public check is applied before rendering the brand landing page. If the brand is not public, the page redirects to the catalog instead of exposing incomplete or restricted information.

```mermaid
stateDiagram-v2
[*] --> Draft
Draft --> Published : "published"
Published --> Active : "estado_curaduria = activo"
Active --> Suspended : "estado_curaduria = suspendido"
Suspended --> Active : "re-approved"
Active --> Inactive : "activa = false"
Inactive --> Active : "reactivated"
Active --> Public : "visible to visitors"
Inactive --> NotPublic : "redirects to catalog"
Suspended --> NotPublic : "redirects to catalog"
```

**Diagram sources**
- [src/lib/kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)
- [src/pages/marca/[marca].astro:14-48](file://src/pages/marca/[marca].astro#L14-L48)

### Theme state

Theme resolution follows a simple precedence rule. First, the brand slug is checked against built-in brand themes. If no match exists, the default Hub theme is used. Then, any valid custom theme object from the brand merges over the base values. Missing custom fields fall back to the base theme.

| Source | Priority | Result |
|---|---|---|
| Built-in brand theme | High | Used when slug matches a known brand |
| Default Hub theme | Medium | Fallback when no built-in theme exists |
| Custom `tema_json` | Low | Overrides only provided fields |

**Section sources**
- [src/lib/tema-marca.ts:24-52](file://src/lib/tema-marca.ts#L24-L52)

### Ownership boundaries

- **Brand identity** belongs to the origin brand record.
- **Programs and resources** belong to their respective content types but may reference a brand.
- **Producers** belong to producer profiles and are linked to a brand.
- **Public presentation** is controlled by brand activation, curation state, and trust level.
- **Theme ownership** is shared between built-in defaults and brand-specific overrides.
- **Slug identity** is split between public-facing slugs and internal Strapi or grant identifiers during transition.
- **Environment configuration** supports both new and legacy variable names until deployment rotation completes.

## Key Constraints & Boundaries

### Non-functional requirements

- Public brand pages must not render restricted or suspended brands.
- Brand slugs must remain stable because they form public URLs.
- Themes must always resolve to a complete set of values; partial overrides are allowed.
- Catalog filtering must preserve other active filters when brand selection changes.
- Empty brand pages must show a friendly message instead of failing silently.
- Slug translation must be symmetric and never mutate caller input.
- Environment fallbacks must allow zero-downtime rotation between legacy and new variable names.
- Database migrations must preserve relational identifiers and published links unless explicitly designed to change them.

### Dependencies

- Brand landing pages depend on the Strapi `marcas-origen` collection.
- Catalog filtering depends on the public catalog loader and resource filter logic.
- Theme resolution depends on the brand slug and optional custom theme object.
- Public visibility depends on brand activation and curation state.
- Seed data depends on environment variables for the Strapi URL and token.
- Slug translation depends on the canonical BioCorral slug and legacy IwaGranja slug constants.
- Included-slug parsing depends on environment variables and normalization logic.
- SSO auto-granting depends on Redis, Strapi actions, and email notification helpers.
- Migration scripts depend on exact table and column names in the public schema.

### Integration boundaries

- The brand landing page is a presentation boundary: it reads brand data and renders cards but does not perform enrollment or payment directly.
- The catalog page is a discovery boundary: it filters public resources and delegates detail navigation to resource or program pages.
- Theme resolution is a styling boundary: it returns values consumed by layout and component styles.
- Validation and normalization are business-rule boundaries: they enforce allowed brand types, curation states, trust levels, and producer states.
- Slug translation is a compatibility boundary: it maps public slugs to internal identifiers and vice versa.
- Included-slug evaluation is an access-control boundary: it limits subscription grants to configured resources.
- SSO secret resolution is a security boundary: it accepts new and legacy secrets without changing nonce or grant keys during transition.
- Migration scripts are a data-integrity boundary: they validate prerequisites before renaming, consolidating, or retiring content.

### Business constraints

- Only brands with `activa` true and `estado_curaduria` equal to `activo` are shown publicly.
- Ally brands require a linked reservation identifier.
- Trust levels determine the public trust label shown on ally brand pages.
- Producers are displayed only when their state is active.
- Program and resource cards use price and modality labels from their source data rather than duplicating business rules in the brand page.
- BioCorral is the canonical public brand name and slug; legacy names remain supported for compatibility.
- Subscription-based access grants only to configured slugs or explicit route entitlements.
- Legacy practice routes are consolidated into master lessons and marked retired after validation.
- Renaming visible text does not automatically rewrite relational IDs, published URLs, or integration payloads unless the migration script explicitly targets those columns.

**Section sources**
- [src/lib/kh-aliados-core.mjs:33-38](file://src/lib/kh-aliados-core.mjs#L33-L38)
- [src/lib/kh-aliados-core.mjs:93-139](file://src/lib/kh-aliados-core.mjs#L93-L139)
- [src/pages/marca/[marca].astro:22-48](file://src/pages/marca/[marca].astro#L22-L48)
- [src/pages/explorar.astro:33-44](file://src/pages/explorar.astro#L33-L44)
- [src/lib/tema-marca.ts:43-52](file://src/lib/tema-marca.ts#L43-L52)
- [src/lib/biocorral-brand.ts:1-13](file://src/lib/biocorral-brand.ts#L1-L13)
- [src/lib/kh-grant-core.mjs:103-140](file://src/lib/kh-grant-core.mjs#L103-L140)
- [src/lib/portal-auth.ts:224-228](file://src/lib/portal-auth.ts#L224-L228)
- [src/lib/portal-auth.ts:275-284](file://src/lib/portal-auth.ts#L275-L284)
- [scripts/renombrar-marca-biocorral.sql:1-37](file://scripts/renombrar-marca-biocorral.sql#L1-L37)
- [scripts/consolidar-rutas-biocorral.sql:1-111](file://scripts/consolidar-rutas-biocorral.sql#L1-L111)