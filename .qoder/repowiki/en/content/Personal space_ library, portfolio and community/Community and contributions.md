# Community and contributions

<cite>
**Referenced Files in This Document**
- [kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [comunidad/index.astro](file://src/pages/comunidad/index.astro)
- [api/comunidad/index.ts](file://src/pages/api/comunidad/index.ts)
- [contribucion-comunidad schema.json](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json)
</cite>

## Product Overview

The community space is a curated, consent-driven practice area where learners contribute field questions, applied solutions, field failure reports, and answers linked to real learning resources. It supports the product’s core value of practical, evidence-based learning by turning learner experience into moderated, reusable knowledge without exposing private personal data or private portfolio content.

The intended audience includes:

- Learners who want to ask contextual questions, share useful field insights, report failures, answer peers, and recognize helpful contributions.
- Peer mentors, cultural mediators, and allies who can respond, resolve threads, and help moderate contributions.
- Operational and editorial teams who review submissions, publish approved content, and track participation quality.
- Institutions and partners who need predictable moderation, privacy, and verification rules for public community content.

Community contributions are not gamified points. Recognition is constructive White Hat appreciation, and every published contribution requires explicit, revocable consent. The space complements the marketplace catalog, classroom progress, deliverables, and verifiable certification by adding peer-to-peer problem solving grounded in real resources.

## Core Business Flows

### Contribution submission flow

A learner submits a question, applied solution, field report, or response through the community page. The system validates the resource link, content length, role, and explicit consent before creating a pending contribution. A unique contribution code is generated, and an XAPI learning event records the submission. The contribution remains hidden until a moderator publishes it.

```mermaid
flowchart TD
Start["Learner opens community page"] --> LoginCheck{"Authenticated?"}
LoginCheck --> |No| PromptLogin["Prompt login"]
LoginCheck --> |Yes| FillForm["Select resource, type, alias, content, consent"]
FillForm --> Validate["Validate input and consent"]
Validate --> Valid{"Valid?"}
Valid --> |No| ShowError["Show validation error"]
Valid --> |Yes| Create["Create pending contribution with unique code"]
Create --> EmitEvent["Emit learning event"]
EmitEvent --> Moderation["Moderator reviews"]
Moderation --> Publish{"Approved?"}
Publish --> |Yes| Public["Contribution becomes public"]
Publish --> |No| Hidden["Contribution stays hidden"]
```

**Diagram sources**
- [comunidad/index.astro:95-156](file://src/pages/comunidad/index.astro#L95-L156)
- [comunidad/index.astro:267-291](file://src/pages/comunidad/index.astro#L267-L291)
- [api/comunidad/index.ts:57-163](file://src/pages/api/comunidad/index.ts#L57-L163)
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)

### Public listing and filtering flow

Public contributions are loaded from Strapi, filtered by moderation state, sanitized, projected into a public shape, and optionally filtered by type or resource. The page also computes a participation ladder summary showing total published items, resolved items, open collaborator calls, active participants, regular contributors, and mentors or mediators.

```mermaid
sequenceDiagram
participant Browser as "Browser"
participant Page as "Comunidad Page"
participant API as "Community API"
participant Strapi as "Strapi"
participant Core as "Community Core"
Browser->>Page : Load /comunidad
Page->>Strapi : Fetch published contributions
Strapi-->>Page : Raw contributions
Page->>Core : Filter public contributions
Core-->>Page : Public items
Page->>Core : Summarize participation ladder
Core-->>Page : Summary metrics
Page-->>Browser : Render list with filters
```

**Diagram sources**
- [comunidad/index.astro:17-46](file://src/pages/comunidad/index.astro#L17-L46)
- [comunidad/index.astro:65-91](file://src/pages/comunidad/index.astro#L65-L91)
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [kh-comunidad-core.mjs:147-181](file://src/lib/kh-comunidad-core.mjs#L147-L181)

### Recognition flow

Authenticated learners can mark a public contribution as useful. The system prevents self-recognition, ensures the contribution is public, avoids duplicate recognition, and updates the count idempotently. No points are inflated; recognition signals constructive appreciation.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Page as "Comunidad Page"
participant API as "Community API"
participant Core as "Community Core"
participant Strapi as "Strapi"
Learner->>Page : Click "Useful"
Page->>API : POST action=recognize
API->>Core : Apply White Hat appreciation
Core-->>API : Outcome with new count
API->>Strapi : Update recognitions if changed
Strapi-->>API : Updated record
API-->>Page : Success response
Page-->>Learner : Reload updated count
```

**Diagram sources**
- [comunidad/index.astro:293-302](file://src/pages/comunidad/index.astro#L293-L302)
- [api/comunidad/index.ts:187-215](file://src/pages/api/comunidad/index.ts#L187-L215)
- [kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)

### Consent revocation flow

An author can revoke publication consent for their own contribution. The API verifies ownership, sets a revocation timestamp, and changes the moderation state to hidden. Revoked contributions no longer appear in public listings even if previously published.

```mermaid
flowchart TD
Author["Author clicks 'Revoke and hide'"] --> Request["POST action=revoke_consent with codigo"]
Request --> VerifyOwner{"Requester is owner?"}
VerifyOwner --> |No| Forbidden["Return 403 forbidden"]
VerifyOwner --> |Yes| Update["Set revocation timestamp and hidden state"]
Update --> Confirm["Return revoked confirmation"]
Confirm --> Refresh["List refresh hides contribution"]
```

**Diagram sources**
- [comunidad/index.astro:238-252](file://src/pages/comunidad/index.astro#L238-L252)
- [comunidad/index.astro:304-313](file://src/pages/comunidad/index.astro#L304-L313)
- [api/comunidad/index.ts:165-185](file://src/pages/api/comunidad/index.ts#L165-L185)

## Feature Module List

### Community contribution types

The system supports four contribution types: technical question, applied contribution, field failure report, and mentorship answer. Each type has a label and influences how the submission is recorded and reported. Field failure reports emit a different learning verb than general artifact submissions.

| Type | User meaning | Validation behavior | Learning event |
|---|---|---|---|
| Technical question | Ask a contextual question linked to a resource | Requires resource slug, valid type, content length, and consent | Submitted artifact |
| Applied contribution | Share a useful field insight | Same validation as other types | Submitted artifact |
| Field failure report | Report a field or EMT failure | Same validation as other types | Logged error |
| Mentorship answer | Answer or resolve another contribution | Same validation as other types | Submitted artifact |

**Section sources**
- [kh-comunidad-core.mjs:1-10](file://src/lib/kh-comunidad-core.mjs#L1-L10)
- [api/comunidad/index.ts:141-153](file://src/pages/api/comunidad/index.ts#L141-L153)

### Participation roles

Contributions carry a participant role that distinguishes learners, peer mentors, cultural mediators, and allies. Roles affect labels and participation ladder classification. Regular contributors are counted separately from mentors or mediators.

| Role | Label | Classification |
|---|---|---|
| Aprendiz | Learner | Regular contributor |
| Peer mentor | Peer Mentor | Mentor or mediator |
| Mediador | Cultural mediator | Mentor or mediator |
| Aliado | Ally / Master | Mentor or mediator |

**Section sources**
- [kh-comunidad-core.mjs:12-17](file://src/lib/kh-comunidad-core.mjs#L12-L17)
- [kh-comunidad-core.mjs:147-181](file://src/lib/kh-comunidad-core.mjs#L147-L181)

### Moderation states

Contributions move through moderation states controlled by moderators and authors. Only published and resolved contributions are considered public. Resolved status indicates a contribution has been addressed. Hidden status applies when consent is revoked or moderation rejects publication.

| State | Visibility | Meaning |
|---|---|---|
| Pendiente | Hidden | Pending moderator review |
| Publicada | Public | Approved and visible |
| Oculta | Hidden | Rejected or consent revoked |
| Resuelta | Public | Addressed or resolved |

**Section sources**
- [kh-comunidad-core.mjs:2](file://src/lib/kh-comunidad-core.mjs#L2)
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [api/comunidad/index.ts:165-185](file://src/pages/api/comunidad/index.ts#L165-L185)

### Public contribution projection

Raw Strapi records are transformed into a safe public representation. Email-like values are removed from public aliases, invalid types default to contribution, invalid roles default to learner, and metadata is normalized. Resource links, brand slugs, parent codes, and collaborator call flags are preserved only when present.

**Section sources**
- [kh-comunidad-core.mjs:19-26](file://src/lib/kh-comunidad-core.mjs#L19-L26)
- [kh-comunidad-core.mjs:43-69](file://src/lib/kh-comunidad-core.mjs#L43-L69)

### Input validation

Submission validation enforces business rules before persistence:

- Resource slug is required.
- Type must be one of the supported contribution types.
- Content must be between 10 and 3000 characters.
- Explicit public consent is required.
- Public alias is sanitized to remove email-like patterns and limited in length.

**Section sources**
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)

### Participation ladder summary

The participation ladder summarizes public contributions using a 90-9-1 style view focused on constructive participation rather than vanity metrics. It counts total published items, resolved items, open collaborator calls, active participants, regular contributors, and mentors or mediators.

**Section sources**
- [kh-comunidad-core.mjs:147-181](file://src/lib/kh-comunidad-core.mjs#L147-L181)

### Collaborator call flag

Contributions can be marked as a collaborator call, signaling that a project or field effort is seeking collaborators. This flag appears in public listings and contributes to the open collaborator call metric.

**Section sources**
- [comunidad/index.astro:119-124](file://src/pages/comunidad/index.astro#L119-L124)
- [comunidad/index.astro:185-189](file://src/pages/comunidad/index.astro#L185-L189)
- [api/comunidad/index.ts:136-138](file://src/pages/api/comunidad/index.ts#L136-L138)
- [kh-comunidad-core.mjs:66](file://src/lib/kh-comunidad-core.mjs#L66)

## Data & State

### Core data model

The community contribution model stores a unique code, resource relation, optional project or milestone relations, author identity, public alias, participant role, type, markdown content, moderation state, consent timestamps, moderator metadata, White Hat recognition count, recognizer list, and metadata.

```mermaid
erDiagram
RECURSO_CONOCIMIENTO {
string documentId PK
string slug UK
string titulo
string marca_slug
}
PROYECTO_USUARIO {
string documentId PK
string codigo UK
string subject_key
}
HITO_PROYECTO {
string documentId PK
string codigo UK
}
CONTRIBUCION_COMUNIDAD {
string codigo PK
string actor_subject_key
string autor_alias_publico
enum rol_participante
enum tipo
text contenido_md
enum estado_moderacion
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
string moderado_por
datetime moderado_at
int reconocimientos_white_hat
json reconocedores_subject_keys_json
json metadata_json
}
RECURSO_CONOCIMIENTO ||--o{ CONTRIBUCION_COMUNIDAD : "has many contributions"
PROYECTO_USUARIO ||--o{ CONTRIBUCION_COMUNIDAD : "optional project"
HITO_PROYECTO ||--o{ CONTRIBUCION_COMUNIDAD : "optional milestone"
CONTRIBUCION_COMUNIDAD ||--o{ CONTRIBUCION_COMUNIDAD : "parent thread"
```

**Diagram sources**
- [contribucion-comunidad schema.json:13-89](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L13-L89)

### Key state transitions

| Transition | Trigger | Result |
|---|---|---|
| Pendiente → Publicada | Moderator approval | Contribution becomes public |
| Pendiente → Oculta | Moderator rejection | Contribution stays hidden |
| Publicada → Oculta | Author revokes consent | Contribution hidden and marked revoked |
| Publicada → Resuelta | Moderator resolution | Contribution marked resolved |
| Oculta → Publicada | Moderator re-review after correction | Contribution republished |

**Section sources**
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [api/comunidad/index.ts:165-185](file://src/pages/api/comunidad/index.ts#L165-L185)

### Data ownership boundaries

- Author owns consent. Only the contributor whose `actor_subject_key` matches can revoke consent.
- Public visibility depends on moderation state plus valid consent timestamps and absence of a later revocation.
- Recognizers cannot recognize themselves, and duplicate recognition is idempotent.
- Resource linkage restricts contributions to published resources.
- Project linkage requires matching project code and subject key.

**Section sources**
- [api/comunidad/index.ts:165-185](file://src/pages/api/comunidad/index.ts#L165-L185)
- [api/comunidad/index.ts:187-215](file://src/pages/api/comunidad/index.ts#L187-L215)
- [kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)

## Key Constraints & Boundaries

### Privacy and consent constraints

Every public contribution requires explicit consent. Consent can be revoked at any time, and revocation hides the contribution. Public aliases are sanitized to remove email-like patterns. Private portfolio content and private downloads remain outside this public community surface.

**Section sources**
- [kh-comunidad-core.mjs:23-26](file://src/lib/kh-comunidad-core.mjs#L23-L26)
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)
- [kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [api/comunidad/index.ts:165-185](file://src/pages/api/comunidad/index.ts#L165-L185)

### Moderation boundary

Community contributions enter as pending and are not public until reviewed. The API returns only contributions with published or resolved moderation states. Moderators control visibility and resolution.

**Section sources**
- [comunidad/index.astro:17-34](file://src/pages/comunidad/index.astro#L17-L34)
- [api/comunidad/index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)

### Authentication and identity boundary

Only authenticated portal sessions can submit, recognize, or revoke consent. Anonymous access is rejected. Identity is resolved through the portal session and student subject key.

**Section sources**
- [api/comunidad/index.ts:57-68](file://src/pages/api/comunidad/index.ts#L57-L68)

### Recognition boundary

Recognition is constructive and non-inflationary. Self-recognition is forbidden, duplicate recognition is idempotent, and recognition requires a public contribution.

**Section sources**
- [kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)
- [api/comunidad/index.ts:187-215](file://src/pages/api/comunidad/index.ts#L187-L215)

### Integration boundary with resources and projects

Contributions must reference a published resource. Optional project linkage requires both project code and matching subject key. Optional milestone linkage is available but not required for basic community participation.

**Section sources**
- [api/comunidad/index.ts:89-116](file://src/pages/api/comunidad/index.ts#L89-L116)
- [contribucion-comunidad schema.json:19-34](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L19-L34)

### Performance and pagination characteristics

Community listings use a fixed page size of 100 for public queries and 30 for personal contributions. Filtering occurs client-side after loading public items. For large communities, consider server-side filtering by resource and type to reduce payload size.

**Section sources**
- [comunidad/index.astro:17-34](file://src/pages/comunidad/index.astro#L17-L34)
- [comunidad/index.astro:48-60](file://src/pages/comunidad/index.astro#L48-L60)
- [api/comunidad/index.ts:37-45](file://src/pages/api/comunidad/index.ts#L37-L45)