# Portfolio and consent

<cite>
**Referenced Files in This Document**
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [index.astro](file://src/pages/portafolio/index.astro)
- [archivo.ts](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [schema.json (entrega-practica)](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs)
</cite>

## Product Overview

The portfolio is the learner-facing showcase of real, field-tested work produced through the Hub Iwagé training portal. It lets learners share approved practical submissions with peers, collaborators, employers, or the wider community while keeping everything else private by default.

The core value for learners is control: every submission starts private, and only the learner who owns it can decide whether to show it publicly, how their name appears, and whether attached files are visible. Consent is revocable at any time, so a learner can withdraw visibility immediately without losing their own record.

This document explains what governs portfolio visibility, what exactly is shared under each option, and how the system enforces those rules across the user interface, the consent API, and the file-serving endpoint.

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
- [index.astro:10-22](file://src/pages/portafolio/index.astro#L10-L22)
- [kh-portfolio-core.mjs:74-86](file://src/lib/kh-portfolio-core.mjs#L74-L86)

**Section sources**
- [index.astro:25-46](file://src/pages/portafolio/index.astro#L25-L46)
- [kh-portfolio-core.mjs:74-86](file://src/lib/kh-portfolio-core.mjs#L74-L86)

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
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)

### Public portfolio listing filters by consent and approval

The portfolio page requests only approved submissions whose privacy level is one of the two public options. Each item is then transformed into a card that hides private fields unless the learner has explicitly allowed them. If nothing matches, the page shows a message explaining that submissions stay private until authorized.

```mermaid
flowchart TD
Request["Load portfolio page"] --> Query["Query approved submissions<br/>with public privacy levels"]
Query --> Transform["Transform each submission into a card"]
Transform --> Eligible{"Approved and consent valid?"}
Eligible --> |No| Skip["Skip from public card"]
Eligible --> |Yes| Card["Build public card"]
Card --> ShowFiles{"Public authorization with attachment?"}
ShowFiles --> |Yes| FileLink["Include authorized file link"]
ShowFiles --> |No| NoFile["Hide raw file link"]
```

**Diagram sources**
- [index.astro:10-22](file://src/pages/portafolio/index.astro#L10-L22)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)

**Section sources**
- [index.astro:10-22](file://src/pages/portafolio/index.astro#L10-L22)
- [index.astro:40-99](file://src/pages/portafolio/index.astro#L40-L99)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)

### File access requires explicit public authorization

Even when a portfolio card is visible, the actual file is served only if the submission is approved, has a valid public consent, and uses the authorized-public level. Anonymous sharing never exposes the raw file.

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
- [kh-portfolio-core.mjs:88-90](file://src/lib/kh-portfolio-core.mjs#L88-L90)

**Section sources**
- [archivo.ts:9-94](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L94)
- [kh-portfolio-core.mjs:88-90](file://src/lib/kh-portfolio-core.mjs#L88-L90)

## Feature Module List

### Privacy levels

| Level | What changes | Who sees it | What is shown publicly |
|---|---|---|---|
| `privada_titular` | Revokes public consent and clears the public alias | Owner and authorized reviewers only | Nothing from the portfolio |
| `compartible_anonimizada` | Grants anonymous portfolio visibility | Anyone viewing the portfolio | Program, lesson, evidence text, reflection, peer-review summary, anonymous label |
| `publicable_autorizada` | Grants attributed portfolio visibility and allows file access | Anyone viewing the portfolio | Everything in anonymous mode plus the chosen public alias and authorized file link |

The three levels are enforced by the portfolio core module, and the labels presented to learners describe the effect rather than technical fields.

**Section sources**
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [kh-portfolio-core.mjs:48-72](file://src/lib/kh-portfolio-core.mjs#L48-L72)

### Ownership validation

Only the learner who owns the submission can change its consent. Ownership is resolved from both the enrollment student key and the project subject key. A different learner receives a forbidden response instead of being able to alter another person’s portfolio settings.

**Section sources**
- [kh-portfolio-core.mjs:26-35](file://src/lib/kh-portfolio-core.mjs#L26-L35)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:139-146](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L139-L146)

### Consent validity window

Public visibility depends on timestamps, not just the current privacy label. A later revocation overrides an earlier grant. This means consent is genuinely revocable and cannot be bypassed by changing only the label.

**Section sources**
- [kh-portfolio-core.mjs:80-85](file://src/lib/kh-portfolio-core.mjs#L80-L85)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:177-185](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L177-L185)

### Public card content

The public card includes program title, brand, lesson or mission, evidence text, observed-error learning notes, metacognitive reflection, rubric score, peer-review count, and consent timestamp. Personal email and other private identifiers are not included in the card.

**Section sources**
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)
- [index.astro:48-99](file://src/pages/portafolio/index.astro#L48-L99)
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
- [kh-portfolio-core.mjs:48-72](file://src/lib/kh-portfolio-core.mjs#L48-L72)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:148-185](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L148-L185)

### Data ownership boundaries

- The learner owns the consent decision for their submission.
- The system enforces ownership through enrollment and project keys.
- The portfolio card intentionally omits email and other direct identifiers.
- The public alias is optional and limited in length.
- Timestamps record when consent was granted and when it was revoked.
- Learning events record the consent action but do not include personal identifiers.

**Section sources**
- [kh-portfolio-core.mjs:26-46](file://src/lib/kh-portfolio-core.mjs#L26-L46)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)
- [consentimiento.ts:64-75](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L64-L75)

## Key Constraints & Boundaries

### Non-functional requirements

- Portfolio pages disable caching so consent changes are reflected promptly.
- File responses use strict cache and content-type controls.
- Private files are read through a safe storage helper rather than exposed as direct URLs.
- Invalid JSON, missing IDs, unauthenticated requests, invalid privacy levels, and non-owner requests return explicit error responses.

**Section sources**
- [index.astro:6](file://src/pages/portafolio/index.astro#L6)
- [archivo.ts:49-54](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L49-L54)
- [archivo.ts:62-80](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L62-L80)
- [consentimiento.ts:8-13](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L8-L13)
- [consentimiento.ts:15-34](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L34)

### Integration boundaries

- Consent updates go through the portal authentication layer before touching Strapi.
- Strapi stores the privacy label, timestamps, and public alias.
- The portfolio page queries Strapi for approved, consent-enabled submissions.
- The file endpoint re-evaluates authorization independently of the listing.
- xAPI learning events capture the consent action without carrying personal identifiers.

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)
- [index.astro:10-22](file://src/pages/portafolio/index.astro#L10-L22)
- [archivo.ts:18-35](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L18-L35)

### Business constraints

- Approval alone does not make a submission public.
- Anonymous sharing never exposes private files.
- Attribution requires an explicit public alias.
- Consent is revocable and takes immediate effect.
- Only the submission owner can change consent.
- Portfolio visibility is based on current consent state, not historical actions.

These constraints are verified by tests covering default privacy, ownership checks, anonymous and attributed modes, immediate revocation, and file access behavior.

**Section sources**
- [kh08-v3-projects-portfolio-ecosistema.test.mjs:119-185](file://tests/kh08-v3-projects-portfolio-ecosistema.test.mjs#L119-L185)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)