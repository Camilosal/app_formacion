# Portfolio and consent

<cite>
**Referenced Files in This Document**
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [index.astro](file://src/pages/portafolio/index.astro)
- [detail page](file://src/pages/portafolio/[id].astro)
- [archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [resource-showcase-core.mjs](file://src/lib/resource-showcase-core.mjs)
- [resource-recommendations-core.mjs](file://src/lib/resource-recommendations-core.mjs)
- [schema.json (entrega-practica)](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [portafolio-catalogo-detalle.test.mjs](file://tests/portafolio-catalogo-detalle.test.mjs)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs)
</cite>

## Product Overview

The portfolio is the learner-facing showcase of real, field-tested work produced through the Hub Iwagé training portal. It lets learners share approved practical submissions with peers, collaborators, employers, or the wider community while keeping everything else private by default.

The core value for learners is control: every submission starts private, and only the learner who owns it can decide whether to show it publicly, how their name appears, and whether attached files are visible. Consent is revocable at any time, so a learner can withdraw visibility immediately without losing their own record.

This document explains what governs portfolio visibility, what exactly is shared under each option, and how the system enforces those rules across the catalog listing, the new detail page, the consent API, the file-serving endpoint, and the supporting recommendation and media utilities.

## Core Business Flows

### Default privacy: nothing is public until the learner says otherwise

Every practical submission begins in the private state. The portfolio page does not list it, and no file link is exposed. The page itself tells users that all submissions remain private until the owner authorizes them to appear.

```mermaid
flowchart TD
Start["Learner submits practical evidence"] --> Private["Submission is private by default"]
Private --> Review["Peer review and rubric evaluation"]
Review --> Approved{"Is the submission approved?"}
Approved --> |No| Private
Approved --> |Yes| VisibleInPortfolio{"Has the learner granted public consent?"}
VisibleInPortfolio --> |No| Private
VisibleInPortfolio --> |Yes| PublicCard["Public portfolio card may appear"]
```

**Diagram sources**
- [index.astro:29-42](file://src/pages/portafolio/index.astro#L29-L42)
- [kh-portfolio-core.mjs:75-86](file://src/lib/kh-portfolio-core.mjs#L75-L86)

**Section sources**
- [index.astro:29-42](file://src/pages/portafolio/index.astro#L29-L42)
- [kh-portfolio-core.mjs:75-86](file://src/lib/kh-portfolio-core.mjs#L75-L86)

### Learner grants or revokes consent

A logged-in learner updates consent through a single protected endpoint. The endpoint verifies the session, resolves the learner identity, loads the specific submission, validates ownership, applies the requested privacy level, persists the change, and records an xAPI learning event describing the action without exposing personal data.

```mermaid
sequenceDiagram
participant Learner as "Learner browser"
participant ConsentApi as "Consent API"
participant Auth as "Portal session"
participant Strapi as "Strapi delivery"
participant Xapi as "Learning event"
Learner->>ConsentApi : POST consent update
ConsentApi->>Auth : Verify portal session
Auth-->>ConsentApi : Session or error
ConsentApi->>Strapi : Load submission
Strapi-->>ConsentApi : Submission data
ConsentApi->>ConsentApi : Validate ownership and privacy level
ConsentApi->>Strapi : Persist consent patch
ConsentApi->>Xapi : Emit learning event without PII
ConsentApi-->>Learner : Updated consent result
```

**Diagram sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:17-72](file://src/lib/kh-portfolio-core.mjs#L17-L72)

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:17-72](file://src/lib/kh-portfolio-core.mjs#L17-L72)

### Public portfolio catalog filters by consent, approval, brand, program, attachment, and sort mode

The portfolio index page requests only approved submissions whose privacy level is one of the two public options. It then transforms each submission into a card, computes facets, and applies search, brand, program, featured-only, attachment-only, and sort filters. If nothing matches, the page shows a message explaining that submissions stay private until authorized.

```mermaid
flowchart TD
Request["Load portfolio index"] --> Query["Query approved submissions<br/>with public privacy levels"]
Query --> Transform["Transform each submission into a card"]
Transform --> Facets["Compute total, featured, attachment, brand, and program facets"]
Facets --> Filter["Apply search, brand, program, featured, and attachment filters"]
Filter --> Sort["Sort by featured, recency, or rubric score"]
Sort --> Render["Render filtered cards with Open detailed case links"]
```

**Diagram sources**
- [index.astro:19-54](file://src/pages/portafolio/index.astro#L19-L54)
- [kh-portfolio-core.mjs:239-351](file://src/lib/kh-portfolio-core.mjs#L239-L351)

**Section sources**
- [index.astro:19-54](file://src/pages/portafolio/index.astro#L19-L54)
- [index.astro:76-172](file://src/pages/portafolio/index.astro#L76-L172)
- [kh-portfolio-core.mjs:239-351](file://src/lib/kh-portfolio-core.mjs#L239-L351)

### Detail page renders a consent-gated case view

The new `portafolio/[id]` route loads a single approved, publicly eligible submission by its document identifier. It returns a 404 when the submission is missing, not approved, or has revoked consent. When present, it displays the program title, visible author, lesson or mission, documented evidence, error-based learning notes, metacognitive reflection, rubric summary, peer-review count, formatted publication date, and an authorized file link when applicable.

```mermaid
flowchart TD
DetailRequest["GET /portafolio/:id"] --> Resolve["Resolve documentId from URL"]
Resolve --> Fetch["Fetch approved, publicly eligible submission"]
Fetch --> Eligible{"Approved + valid public consent?"}
Eligible --> |No| NotFound["Return 404 and empty state"]
Eligible --> |Yes| Card["Build public portfolio card"]
Card --> Render["Render hero, status badges, evidence sections, rubric, and authorized file link"]
```

**Diagram sources**
- [detail page:14-37](file://src/pages/portafolio/[id].astro#L14-L37)
- [detail page:53-197](file://src/pages/portafolio/[id].astro#L53-L197)
- [kh-portfolio-core.mjs:93-131](file://src/lib/kh-portfolio-core.mjs#L93-L131)

**Section sources**
- [detail page:14-37](file://src/pages/portafolio/[id].astro#L14-L37)
- [detail page:53-197](file://src/pages/portafolio/[id].astro#L53-L197)
- [kh-portfolio-core.mjs:93-131](file://src/lib/kh-portfolio-core.mjs#L93-L131)

### File access requires explicit public authorization

Even when a portfolio card or detail page is visible, the actual file is served only if the submission is approved, has a valid public consent, and uses the authorized-public level. Anonymous sharing never exposes the raw file.

```mermaid
flowchart TD
FileRequest["GET portfolio file"] --> Load["Load submission"]
Load --> Authorized{"Approved + valid public consent<br/>+ authorized-public level?"}
Authorized --> |No| Forbidden["Return 403"]
Authorized --> |Yes| ReadPrivate["Read private storage safely"]
ReadPrivate --> Serve["Serve file with safe headers"]
```

**Diagram sources**
- [archivo.ts:9-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L94)
- [kh-portfolio-core.mjs:89-90](file://src/lib/kh-portfolio-core.mjs#L89-L90)

**Section sources**
- [archivo.ts:9-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L94)
- [kh-portfolio-core.mjs:89-90](file://src/lib/kh-portfolio-core.mjs#L89-L90)

### Visual showcase and cross-selling utilities support richer portfolio-related experiences

Two new utility modules extend how visual media and related resources can be validated and projected for portfolio-adjacent pages.

The showcase module normalizes up to twelve visual items, including images, tool captures, sample documents, and videos from YouTube, Vimeo, Bunny, or Cloudflare Stream. It rejects unsafe URLs, unsupported types, oversized titles, and invalid video identifiers.

The recommendations module builds three lanes of related resources: lower-barrier alternatives, complementary resources, and affinity-based alternatives. Affinity considers matching category, brand, need moments, and usage contexts. Manual relations receive a higher base affinity, and paid-or-unavailable current resources can surface free or cheaper alternatives.

```mermaid
flowchart TD
ShowcaseInput["Raw visual gallery"] --> Validate["Validate type, URL, title, poster, and video provider"]
Validate --> Normalize["Normalize IDs, labels, alt text, and order"]
Normalize --> ShowcaseItems["Safe visual items"]
RecommendationInput["Current resource + catalog + manual relations"] --> Affinity["Compute category, brand, moment, and context affinity"]
Affinity --> Lanes["Build low-barrier, complementary, and alternative lanes"]
Lanes --> RecommendationItems["Projected recommendation items"]
```

**Diagram sources**
- [resource-showcase-core.mjs:52-180](file://src/lib/resource-showcase-core.mjs#L52-L180)
- [resource-recommendations-core.mjs:31-112](file://src/lib/resource-recommendations-core.mjs#L31-L112)
- [resource-recommendations-core.mjs:120-277](file://src/lib/resource-recommendations-core.mjs#L120-L277)

**Section sources**
- [resource-showcase-core.mjs:4-180](file://src/lib/resource-showcase-core.mjs#L4-L180)
- [resource-recommendations-core.mjs:1-277](file://src/lib/resource-recommendations-core.mjs#L1-L277)

## Feature Module List

### Privacy levels

| Level | What changes | Who sees it | What is shown publicly |
|---|---|---|---|
| `privada_titular` | Revokes public consent and clears the public alias | Owner and authorized reviewers only | Nothing from the portfolio |
| `compartible_anonimizada` | Grants anonymous portfolio visibility | Anyone viewing the portfolio | Program, lesson, evidence text, reflection, peer-review summary, anonymous label |
| `publicable_autorizada` | Grants attributed portfolio visibility and allows file access | Anyone viewing the portfolio | Everything in anonymous mode plus the chosen public alias and authorized file link |

The three levels are enforced by the portfolio core module, and the labels presented to learners describe the effect rather than technical fields.

**Section sources**
- [kh-portfolio-core.mjs:5-15](file://src/lib/kh-portfolio-core.mjs#L5-L15)
- [kh-portfolio-core.mjs:49-72](file://src/lib/kh-portfolio-core.mjs#L49-L72)

### Ownership validation

Only the learner who owns the submission can change its consent. Ownership is resolved from both the enrollment student key and the project subject key. A different learner receives a forbidden response instead of being able to alter another person’s portfolio settings.

**Section sources**
- [kh-portfolio-core.mjs:27-36](file://src/lib/kh-portfolio-core.mjs#L27-L36)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:139-146](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L139-L146)

### Consent validity window

Public visibility depends on timestamps, not just the current privacy label. A later revocation overrides an earlier grant. This means consent is genuinely revocable and cannot be bypassed by changing only the label.

**Section sources**
- [kh-portfolio-core.mjs:81-86](file://src/lib/kh-portfolio-core.mjs#L81-L86)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:177-185](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L177-L185)

### Catalog filtering and sorting

The catalog supports:

- Free-text search across program, lesson, brand, visible author, evidence text, reflection, and error notes.
- Brand filter by slug or label.
- Program filter by slug or title.
- Featured-only toggle.
- Attachment-only toggle.
- Three sort modes: featured first, most recent, and highest rubric score.

Search is normalized to remove accents and compare case-insensitively. Sorting falls back to featured-first recency when no other discriminator applies.

**Section sources**
- [index.astro:19-54](file://src/pages/portafolio/index.astro#L19-L54)
- [index.astro:76-172](file://src/pages/portafolio/index.astro#L76-L172)
- [kh-portfolio-core.mjs:218-351](file://src/lib/kh-portfolio-core.mjs#L218-L351)

### Detail page content

The detail page renders:

- Hero with program title and open-portfolio context.
- Status badges for featured cases, approved practice, brand, and attribution mode.
- Formatted publication date.
- Visible author and optional lesson or mission.
- Program link.
- Documented evidence block.
- Error-based learning note.
- Metacognitive reflection.
- Rubric average, execution level, and peer-review count.
- Authorized file link when available.
- Footer noting revocable consent and a link to manage evidence.

It returns 404 when the case is unavailable, not approved, or has been made private.

**Section sources**
- [detail page:14-37](file://src/pages/portafolio/[id].astro#L14-L37)
- [detail page:53-197](file://src/pages/portafolio/[id].astro#L53-L197)

### Visual showcase normalization

The showcase module accepts image, tool capture, sample document, and video entries. It enforces:

- Maximum twelve items.
- Valid object format per item.
- Supported media type.
- Safe HTTP or relative URLs for images.
- Required video URL or ID.
- Recognized providers: YouTube, Vimeo, Bunny, and Cloudflare Stream.
- Optional poster URL validation.
- Title, caption, alt text, and ID length limits.
- Stable ordering.

Invalid input returns structured errors instead of rendering unsafe or malformed media.

**Section sources**
- [resource-showcase-core.mjs:4-180](file://src/lib/resource-showcase-core.mjs#L4-L180)

### Cross-selling recommendation lanes

The recommendation module projects up to six items per lane and avoids duplicates across lanes.

| Lane | Selection rule | Relation label |
|---|---|---|
| Lower barrier | Only when the current resource is paid or not acquirable; selects free or cheaper acquirable resources | Free entry option or cheaper alternative |
| Complementary | Manual relations first, then cross-selling from a different resource type | Complement, next step, prerequisite, linked edition, or alternative |
| Alternatives | Resources with positive affinity by category, brand, need moment, or usage context | Related alternative |

Each projected item includes slug, title, summary, cover URL, resource type, brand, category, access condition, price, currency, acquisition flag, availability label, relation metadata, and computed affordability flags.

**Section sources**
- [resource-recommendations-core.mjs:1-277](file://src/lib/resource-recommendations-core.mjs#L1-L277)

### Public card content

The public card includes program title, brand, lesson or mission, evidence text, observed-error learning notes, metacognitive reflection, rubric score, peer-review count, consent timestamp, featured flag, brand slug, attachment flag, and authorized file URL. Personal email and other private identifiers are not included in the card.

**Section sources**
- [kh-portfolio-core.mjs:93-131](file://src/lib/kh-portfolio-core.mjs#L93-L131)
- [index.astro:182-238](file://src/pages/portafolio/index.astro#L182-L238)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:159-162](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L159-L162)

### File authorization boundary

The file endpoint performs its own authorization check. It does not trust the portfolio page or the presence of a link. If consent is revoked, the file endpoint returns a forbidden response even if the card was previously rendered.

**Section sources**
- [archivo.ts:18-35](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L18-L35)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:343-366](file://scripts/verify-kh08-staging.mjs#L343-L366)

## Data & State

### Core data model

The practical submission carries the consent-related fields that govern portfolio visibility.

```mermaid
erDiagram
ENTREGA_PRACTICA {
string documentId PK
enum estado_revision
enum privacidad
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string autor_alias_publico
string evidencia_texto
string error_observado_emt
string reflexion_metacognitiva
json rubrica_evaluacion_json
json revisiones_pares_json
string archivo_privado_ruta
}
MATRICULA {
string estudiante_subject_key
string programa_document_id
}
ESTUDIANTE {
string subject_key PK
string nombre
string email
}
PROGRAMA {
string documentId PK
string titulo
string slug
}
MARCA {
string nombre
}
PROYECTO {
string subject_key
string titulo
}
LECCION {
string titulo
}
ENTREGA_PRACTICA ||--|| MATRICULA : "belongs to"
MATRICULA ||--|| ESTUDIANTE : "enrolls"
MATRICULA ||--|| PROGRAMA : "references"
PROGRAMA ||--|| MARCA : "has brand"
ENTREGA_PRACTICA ||--o{ PROYECTO : "may reference"
ENTREGA_PRACTICA ||--o{ LECCION : "may reference"
```

**Diagram sources**
- [schema.json (entrega-practica):51-100](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L51-L100)

### Key state transitions

| Current state | Action | Resulting state | Portfolio effect |
|---|---|---|---|
| Any | Set `privada_titular` | Revoked, clear public alias | Removed from public portfolio; file access denied |
| Private | Set `compartible_anonimizada` | Granted, no public alias | Anonymous card appears; no file link |
| Anonymous | Set `publicable_autorizada` with alias | Granted, public alias stored | Attributed card appears; authorized file link available |
| Public | Set `privada_titular` | Revoked after grant | Immediately removed from portfolio and file access |

**Section sources**
- [kh-portfolio-core.mjs:49-72](file://src/lib/kh-portfolio-core.mjs#L49-L72)
- [kh-portfolio-core.mjs:75-90](file://src/lib/kh-portfolio-core.mjs#L75-L90)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:148-185](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L148-L185)

### Data ownership boundaries

- The learner owns the consent decision for their submission.
- The system enforces ownership through enrollment and project keys.
- The portfolio card intentionally omits email and other direct identifiers.
- The public alias is optional and limited in length.
- Timestamps record when consent was granted and when it was revoked.
- Learning events record the consent action but do not include personal identifiers.

**Section sources**
- [kh-portfolio-core.mjs:27-46](file://src/lib/kh-portfolio-core.mjs#L27-L46)
- [kh-portfolio-core.mjs:93-131](file://src/lib/kh-portfolio-core.mjs#L93-L131)
- [consentimiento.ts:64-75](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L64-L75)

## Key Constraints & Boundaries

### Non-functional requirements

- Portfolio pages disable caching so consent changes are reflected promptly.
- File responses use strict cache and content-type controls.
- Private files are read through a safe storage helper rather than exposed as direct URLs.
- Invalid JSON, missing IDs, unauthenticated requests, invalid privacy levels, and non-owner requests return explicit error responses.
- The detail page returns 404 when the approved, publicly eligible case cannot be resolved.
- Visual galleries reject unsafe URLs, unsupported types, oversized inputs, and unrecognized video providers.
- Recommendation lanes avoid duplicate slugs and cap output per lane.

**Section sources**
- [index.astro:17](file://src/pages/portafolio/index.astro#L17)
- [detail page:12](file://src/pages/portafolio/[id].astro#L12)
- [detail page:35-37](file://src/pages/portafolio/[id].astro#L35-L37)
- [archivo.ts:49-54](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L49-L54)
- [archivo.ts:62-80](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L62-L80)
- [consentimiento.ts:8-13](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L8-L13)
- [consentimiento.ts:15-34](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L34)
- [resource-showcase-core.mjs:52-180](file://src/lib/resource-showcase-core.mjs#L52-L180)
- [resource-recommendations-core.mjs:120-277](file://src/lib/resource-recommendations-core.mjs#L120-L277)

### Integration boundaries

- Consent updates go through the portal authentication layer before touching Strapi.
- Strapi stores the privacy label, timestamps, and public alias.
- The portfolio index queries Strapi for approved, consent-enabled submissions and applies client-side facets and filters.
- The detail page queries Strapi for a single approved, consent-enabled submission by document identifier.
- The file endpoint re-evaluates authorization independently of the listing.
- xAPI learning events capture the consent action without carrying personal identifiers.
- Visual showcase and recommendation utilities normalize and validate data before presentation.

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [index.astro:29-54](file://src/pages/portafolio/index.astro#L29-L54)
- [detail page:17-33](file://src/pages/portafolio/[id].astro#L17-L33)
- [archivo.ts:18-35](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L18-L35)
- [resource-showcase-core.mjs:163-180](file://src/lib/resource-showcase-core.mjs#L163-L180)
- [resource-recommendations-core.mjs:120-277](file://src/lib/resource-recommendations-core.mjs#L120-L277)

### Business constraints

- Approval alone does not make a submission public.
- Anonymous sharing never exposes private files.
- Attribution requires an explicit public alias.
- Consent is revocable and takes immediate effect.
- Only the submission owner can change consent.
- Portfolio visibility is based on current consent state, not historical actions.
- The detail page requires an approved, publicly eligible case; otherwise it returns 404.
- Gallery items must pass validation before display.
- Recommendations exclude the current resource and avoid duplicates across lanes.

These constraints are verified by tests covering default privacy, ownership checks, anonymous and attributed modes, immediate revocation, file access behavior, catalog facets, search, sorting, and the new detail page contract.

**Section sources**
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:119-185](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L119-L185)
- [portafolio-catalogo-detalle.test.mjs:61-199](file://tests/portafolio-catalogo-detalle.test.mjs#L61-L199)
- [kh-portfolio-core.mjs:75-90](file://src/lib/kh-portfolio-core.mjs#L75-L90)
- [detail page:35-37](file://src/pages/portafolio/[id].astro#L35-L37)