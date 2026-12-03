# Portfolio and consent

<cite>
**Referenced Files in This Document**
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [entrega-practica/schema.json](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [proyecto-usuario/schema.json](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json)
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs)
</cite>

## Product Overview

The portfolio is the learner-facing showcase of real, field-tested work produced inside the Iwagé Conocimiento learning portal. It is not an automatic gallery: every piece of evidence starts private, and only appears publicly when the learner explicitly chooses to share it.

This document explains how learner consent controls what becomes visible in the open portfolio, which details are shown, whether files can be downloaded, and how quickly a learner can withdraw that choice. The intended audience is business, product, and end users; implementation details are kept minimal and referenced by file path rather than quoted.

Key positioning for this feature:

- **Learner-owned visibility.** Every practical submission belongs to its owner. Only the owner can change whether it stays private, appears anonymously, or appears with attribution.
- **Default privacy.** A submission is private until the learner opts in.
- **Revocable consent.** A learner can revoke public sharing at any time, and public access stops immediately.
- **Controlled sharing.** Public cards may show program context, mission title, evaluation level, peer-review count, optional error reflection, and optional anonymous or attributed authorship. Private files are shared only when the learner grants explicit public permission.
- **No personal data leakage.** Email, phone numbers, identity documents, and other sensitive identifiers are never exposed through the public portfolio or its download endpoint.

**Section sources**
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:49-55](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L49-L55)
- [portafolio/index.astro:25-45](file://src/pages/portafolio/index.astro#L25-L45)

## Core Business Flows

### Consent decision flow

A learner decides how one practical submission should be shared. The system validates ownership, applies the chosen privacy level, records timestamps, and updates the record accordingly.

```mermaid
flowchart TD
Start["Learner opens portfolio privacy settings"] --> Authenticate["Portal session verifies learner identity"]
Authenticate --> LoadSubmission["Load the specific practical submission"]
LoadSubmission --> OwnershipCheck{"Is the current subject_key<br/>the owner?"}
OwnershipCheck --> |No| Deny["Return 403 Forbidden"]
OwnershipCheck --> |Yes| ChooseLevel["Choose privacy level:<br/>private, anonymous portfolio,<br/>or attributed portfolio"]
ChooseLevel --> ValidateLevel{"Is the level valid?"}
ValidateLevel --> |No| Reject["Return 400 Bad Request"]
ValidateLevel --> |Yes| ApplyPatch["Apply patch with timestamps<br/>and optional public alias"]
ApplyPatch --> Persist["Persist updated submission"]
Persist --> RecordEvent["Record xAPI consent event"]
RecordEvent --> Result["Return updated consent state"]
```

**Diagram sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

### Public portfolio listing flow

The open portfolio page loads approved submissions whose learner has opted into public sharing. Each card is filtered and projected so that only permitted fields are displayed.

```mermaid
sequenceDiagram
participant Browser as "Portfolio browser"
participant Page as "Portfolio page"
participant Strapi as "Strapi submissions"
participant Core as "Portfolio core logic"
participant Renderer as "Card renderer"
Browser->>Page : Open /portafolio
Page->>Strapi : Query approved submissions<br/>with anonymous or attributed visibility
Strapi-->>Page : Submission list
Page->>Core : Project each submission into a portfolio card
Core->>Core : Check approval, visibility, and consent timing
Core-->>Page : Card object or null
Page->>Renderer : Render allowed fields only
Renderer-->>Browser : Portfolio cards without personal data
```

**Diagram sources**
- [portafolio/index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [portafolio/index.astro:48-99](file://src/pages/portafolio/index.astro#L48-L99)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)

**Section sources**
- [portafolio/index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [portafolio/index.astro:48-99](file://src/pages/portafolio/index.astro#L48-L99)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)

### Public file download flow

A public link to a file is not a direct storage URL. Before serving the file, the system rechecks whether the submission is eligible for public portfolio display and whether the learner granted explicit public permission.

```mermaid
flowchart TD
Request["GET public file endpoint"] --> ReadId["Read submission ID"]
ReadId --> FetchSubmission["Fetch submission metadata"]
FetchSubmission --> Found{"Submission found?"}
Found --> |No| NotFound["Return 404 Not Found"]
Found --> |Yes| EligibilityCheck{"Approved and<br/>eligible for public portfolio?"}
EligibilityCheck --> |No| Forbidden["Return 403 Forbidden"]
EligibilityCheck --> |Yes| FileMode{"Private file path or upstream URL?"}
FileMode --> |Private path| ReadPrivate["Read from private storage"]
FileMode --> |Upstream URL| ProxyUpstream["Proxy through authorized request"]
ReadPrivate --> Serve["Serve with no-store headers"]
ProxyUpstream --> Serve
Serve --> End(["Response"])
```

**Diagram sources**
- [archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:88-90](file://src/lib/kh-portfolio-core.mjs#L88-L90)

**Section sources**
- [archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [kh-portfolio-core.mjs:88-90](file://src/lib/kh-portfolio-core.mjs#L88-L90)

## Feature Module List

### Consent update endpoint

**Responsibility:** Accept a learner’s consent decision for one practical submission, validate ownership, apply the correct patch, persist it, and emit a learning event.

**User value:** Learners can grant, modify, or revoke portfolio visibility in one controlled action.

**Acceptance criteria:**

- Requires a verified portal session.
- Requires both submission identifier and privacy level.
- Returns `401` when authentication is missing.
- Returns `403` when another learner tries to change the submission.
- Returns `400` when the privacy level is invalid.
- Records publication or revocation timestamps.
- Clears the public alias when revoking.
- Emits an xAPI event describing the consent action without exposing personal data.

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

### Portfolio eligibility and card projection

**Responsibility:** Decide whether a submission may appear in the open portfolio and project only permitted fields into a card.

**User value:** Learners see exactly what they authorized. Reviewers and visitors see evaluation context without seeing private files unless explicitly permitted.

**Acceptance criteria:**

- Only approved submissions are considered.
- Only anonymous or attributed visibility levels are eligible.
- A later revocation overrides an earlier grant.
- Anonymous mode shows “Hub learner (anonymous)” instead of the full name.
- Attributed mode uses the learner’s public alias or first name.
- Private files are linked only when the learner chose attributed public visibility.
- No email, phone, or identity document is included in the card.

**Section sources**
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)
- [portafolio/index.astro:48-99](file://src/pages/portafolio/index.astro#L48-L99)

### Public portfolio page

**Responsibility:** Load approved, consented submissions and render them as cards.

**User value:** Visitors see curated, learner-approved examples. Learners can navigate back to manage their own privacy.

**Acceptance criteria:**

- Uses `no-store` cache behavior for the page.
- Filters by approved status and allowed visibility values.
- Sorts by publication timestamp and review timestamp.
- Shows brand, program, lesson, rubric level, peer-review count, optional reflections, and optional public attachment link.
- Displays a clear message when no evidence is publicly shared.

**Section sources**
- [portafolio/index.astro:1-22](file://src/pages/portafolio/index.astro#L1-L22)
- [portafolio/index.astro:25-45](file://src/pages/portafolio/index.astro#L25-L45)
- [portafolio/index.astro:48-99](file://src/pages/portafolio/index.astro#L48-L99)

### Public file endpoint

**Responsibility:** Serve a submission’s private file only when the current consent state allows public access.

**User value:** Learners who authorize public files can share attachments safely. Revocation removes access immediately.

**Acceptance criteria:**

- Requires a valid submission ID.
- Returns `404` when the submission is missing.
- Returns `403` when the submission is private, not approved, or consent was revoked.
- Reads from private storage or proxies an authorized upstream URL.
- Always returns `Cache-Control: no-store`.
- Sanitizes filenames and sets safe content-type headers.

**Section sources**
- [archivo.ts:9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)

### Ownership and ACL helper

**Responsibility:** Resolve the learner’s subject key and decide whether a portal user or operator may access a submission.

**User value:** Prevents cross-user consent changes and restricts operator review to scoped permissions.

**Acceptance criteria:**

- Normalizes subject keys from student records.
- Allows the owner when document IDs or subject keys match.
- Allows scoped operators only when they have review permission and matching brand or program scope.
- Returns clear reasons for denied access.

**Section sources**
- [evidencias-acl.mjs:3-77](file://src/lib/evidencias-acl.mjs#L3-L77)

## Data & State

### Core data model

The practical submission record holds the evidence, evaluation state, consent state, and optional public authorship information.

| Field | Purpose | Privacy impact |
|---|---|---|
| `privacidad` | Current visibility level | Controls whether the submission is private, anonymous, or attributed |
| `estado_revision` | Peer-review and approval state | Only approved submissions enter the public portfolio |
| `consentimiento_publicacion_at` | Timestamp of the latest grant | Used to compare against revocation |
| `consentimiento_revocado_at` | Timestamp of the latest revocation | Overrides earlier grants when newer |
| `autor_alias_publico` | Optional public author name | Used only for attributed public visibility |
| `archivo_privado_ruta` | Path to the private file | Never served unless public permission is active |
| `archivo.url` | Upstream media reference | Proxied only after consent check |
| `matricula.estudiante.subject_key` | Owner identity | Enforced during consent validation |
| `proyecto.subject_key` | Alternative ownership path | Also enforced during consent validation |
| `revisiones_pares_json` | Peer-review results | Included in card metadata but not personal contact data |
| `rubrica_evaluacion_json` | Four-level rubric scores | Shown as summary metrics, not raw evaluator identities |

**Section sources**
- [entrega-practica/schema.json:13-107](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L13-L107)

### User project consent flag

The user project record also carries a boolean portfolio consent flag. This represents project-level consent separate from per-submission consent.

| Field | Type | Default | Meaning |
|---|---|---|---|
| `consentimiento_portafolio` | Boolean | `false` | Indicates whether the learner has given portfolio consent for the project |

**Section sources**
- [proyecto-usuario/schema.json:65-68](file://strapi/src/api/proyecto-usuario/content-types/proyecto-usuario/schema.json#L65-L68)

### Consent state transitions

```mermaid
stateDiagram-v2
[*] --> Private : "Submission created"
Private --> AnonymousPortfolio : "Learner chooses anonymous portfolio"
Private --> AttributedPortfolio : "Learner chooses attributed portfolio"
AnonymousPortfolio --> Private : "Learner revokes"
AttributedPortfolio --> Private : "Learner revokes"
AnonymousPortfolio --> AttributedPortfolio : "Learner upgrades to attributed"
AttributedPortfolio --> AnonymousPortfolio : "Learner downgrades to anonymous"
Private --> [*] : "Submission archived or deleted"
```

**Diagram sources**
- [kh-portfolio-core.mjs:48-72](file://src/lib/kh-portfolio-core.mjs#L48-L72)
- [entrega-practica/schema.json:51-55](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L51-L55)

### What is shared publicly

| Item | Shared when anonymous | Shared when attributed |
|---|---:|---:|
| Program name | Yes | Yes |
| Lesson or mission title | Yes | Yes |
| Evidence text | Yes | Yes |
| Error-from-mistake reflection | Yes | Yes |
| Metacognitive reflection | Yes | Yes |
| Rubric average | Yes | Yes |
| Peer-review count | Yes | Yes |
| Visible author label | Hub learner (anonymous) | Public alias or first name |
| Private file download | No | Only if explicitly granted |
| Email, phone, identity document | No | No |

**Section sources**
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)
- [portafolio/index.astro:48-99](file://src/pages/portafolio/index.astro#L48-L99)

## Key Constraints & Boundaries

### Legal and trust constraints

- Every evidence record begins private.
- Public appearance requires approval plus learner consent.
- Revocation is immediate and overrides prior grants.
- Personal contact and identity data are excluded from public views.
- Public portfolio behavior follows the platform’s privacy policy and applicable learner protection rules.

**Section sources**
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:49-55](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L49-L55)

### Ownership boundary

Only the learner associated with the submission’s enrollment or project may change its consent. Cross-user attempts return `403 Forbidden`.

**Section sources**
- [kh-portfolio-core.mjs:31-35](file://src/lib/kh-portfolio-core.mjs#L31-L35)
- [consentimiento.ts:36-44](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L36-L44)
- [ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md:51](file://docs/kh-00/adr/ADR-006-laboratorio-proyectos-evidencias-y-ecosistema-v3.md#L51)

### Time-based consent rule

A revocation timestamp that is equal to or newer than the publication timestamp makes the submission ineligible for public portfolio display.

**Section sources**
- [kh-portfolio-core.mjs:80-85](file://src/lib/kh-portfolio-core.mjs#L80-L85)

### File authorization boundary

Public file downloads are gated separately from portfolio card visibility. Even if a card exists, the file endpoint still enforces the same eligibility and explicit public permission before serving content.

**Section sources**
- [archivo.ts:30-35](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L30-L35)
- [kh-portfolio-core.mjs:88-90](file://src/lib/kh-portfolio-core.mjs#L88-L90)

### Testing and verification expectations

Tests verify that:

- Default private submissions do not appear in the public portfolio.
- Another learner cannot change another learner’s consent.
- Anonymous mode hides the real name and does not expose files.
- Attributed mode exposes the public alias and enables the public file link.
- Revocation removes portfolio presence and blocks file access.
- xAPI events record consent actions without leaking personal identifiers.

**Section sources**
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:119-186](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L119-L186)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:219-237](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L219-L237)