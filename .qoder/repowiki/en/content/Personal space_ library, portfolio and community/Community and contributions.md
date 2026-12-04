# Community and contributions

<cite>
**Referenced Files in This Document**
- [src/pages/comunidad/index.astro](file://src/pages/comunidad/index.astro)
- [src/pages/api/comunidad/index.ts](file://src/pages/api/comunidad/index.ts)
- [src/pages/api/operacion/comunidad.ts](file://src/pages/api/operacion/comunidad.ts)
- [src/lib/kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json)
- [tests/kh09-aliados-licencias-comunidad.test.mjs](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The community space is the curated practice area of the Iwagé Conocimiento learning portal. It lets learners, peer mentors, cultural mediators, allies, and masters contribute real field questions, applied solutions, field failure reports, and answers around published resources. Contributions are moderated before they become visible, consent is explicit and revocable, and recognition is constructive rather than gamified.

The intended audience for this page is business, product, and end users. The implementation details below describe what learners can do, how moderation works, and which data is public — not internal content-type names or endpoint paths.

### Target users and roles

| User role | What they can do in the community |
|---|---|
| Learner | Submit questions, field reports, and applied contributions linked to a resource; acknowledge useful posts; revoke consent for their own submissions. |
| Peer mentor | Help resolve questions and validate practical solutions. |
| Cultural mediator | Moderate contributions within their brand scope and mark items as resolved. |
| Ally or master | Share guidance and recognized expertise through higher participant roles. |
| Operator | Review pending contributions, approve or hide them, assign mentor or mediator roles, and audit moderation actions. |

### Core value

- Practical knowledge exchange anchored to real resources and projects.
- Curated visibility: nothing is public without valid consent and moderator approval.
- Constructive recognition: White Hat appreciation counts unique helpers, not self-votes or vanity points.
- Clear participation ladder: regular contributors, mentors, and mediators are distinguished without punitive rankings.

## Core Business Flows

### Learner contribution flow

```mermaid
flowchart TD
Start(["Learner opens Comunidad"]) --> Login{"Authenticated?"}
Login --> |No| ShowLogin["Prompt login"]
Login --> |Yes| FillForm["Select resource, type, alias, content, consent"]
FillForm --> Validate["Validate length, type, consent, and resource"]
Validate --> |Invalid| ShowError["Show validation error"]
Validate --> |Valid| Create["Create contribution with code COM-YYYY-..."]
Create --> EmitEvent["Emit learning event submitted_artifact or logged_error"]
EmitEvent --> Queue["Queue as pendiente"]
Queue --> Moderation["Operator reviews and approves"]
Moderation --> Published["Estado becomes publicada or resuelta"]
Published --> Public["Public view shows alias, content, and White Hat count"]
Public --> Recognize["Other learners click Útil"]
Recognize --> UpdateCount["Update recognitions without self-vote"]
```

**Diagram sources**
- [src/pages/comunidad/index.astro:95-156](file://src/pages/comunidad/index.astro#L95-L156)
- [src/pages/api/comunidad/index.ts:57-162](file://src/pages/api/comunidad/index.ts#L57-L162)
- [src/lib/kh-comunidad-core.mjs:71-142](file://src/lib/kh-comunidad-core.mjs#L71-L142)

### Public contribution listing

The public community page loads only contributions whose moderation state is `publicada` or `resuelta`, filters by resource and type when requested, applies consent checks, and summarizes participation metrics such as total published items, resolved items, open collaborator calls, active participants, regular contributors, and mentors or mediators.

```mermaid
sequenceDiagram
participant Browser as "Community Page"
participant API as "/api/comunidad"
participant Strapi as "contribuciones-comunidad"
participant Core as "kh-comunidad-core"
Browser->>API : GET recursoSlug + tipo
API->>Strapi : Fetch published/resolved contributions
Strapi-->>API : Raw records with parent and resource
API->>Core : Filter by isContributionPublic
Core-->>API : Public-only items
API->>Core : projectPublicContribution + summarizeParticipationLadder
Core-->>API : Sanitized public model and summary
API-->>Browser : { ok, items, resumenCoP }
```

**Diagram sources**
- [src/pages/comunidad/index.astro:17-46](file://src/pages/comunidad/index.astro#L17-L46)
- [src/pages/api/comunidad/index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [src/lib/kh-comunidad-core.mjs:23-41](file://src/lib/kh-comunidad-core.mjs#L23-L41)
- [src/lib/kh-comunidad-core.mjs:43-69](file://src/lib/kh-comunidad-core.mjs#L43-L69)
- [src/lib/kh-comunidad-core.mjs:147-181](file://src/lib/kh-comunidad-core.mjs#L147-L181)

### Moderator workflow

Operators authenticate, list contributions filtered by moderation state, enforce brand scope, validate allowed state and role transitions, check that consent is still valid before publishing, record moderation metadata, and write a governance audit entry.

```mermaid
sequenceDiagram
participant Operator as "Operación UI"
participant OperAPI as "/api/operacion/comunidad"
participant Strapi as "contribuciones-comunidad"
participant Audit as "Governance audit"
Operator->>OperAPI : GET estado filter
OperAPI->>Strapi : Fetch contributions with resource and parent
Strapi-->>OperAPI : Records
OperAPI->>OperAPI : Brand scope and consentVigente
OperAPI-->>Operator : Scoped moderation queue
Operator->>OperAPI : PATCH codigo + estado_moderacion + rol_participante
OperAPI->>Strapi : Update moderation fields
OperAPI->>Audit : Record moderacion_comunidad
Audit-->>OperAPI : Audit recorded
OperAPI-->>Operator : Updated item
```

**Diagram sources**
- [src/pages/api/operacion/comunidad.ts:12-44](file://src/pages/api/operacion/comunidad.ts#L12-L44)
- [src/pages/api/operacion/comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

### Consent revocation

A learner can revoke consent for their own contribution. The system verifies ownership, hides the contribution, sets the revocation timestamp, and prevents further public display.

```mermaid
flowchart TD
Click["Learner clicks Revocar y ocultar"] --> Call["POST action revoke_consent with codigo"]
Call --> Find["Find contribution by codigo"]
Find --> Owner{"Actor matches requester?"}
Owner --> |No| Forbidden["Return 403: only the owner can revoke"]
Owner --> |Yes| Revoke["Set consentimiento_revocado_at and estado_moderacion oculta"]
Revoke --> Hidden["Contribution removed from public views"]
```

**Diagram sources**
- [src/pages/api/comunidad/index.ts:165-184](file://src/pages/api/comunidad/index.ts#L165-L184)
- [src/lib/kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)

## Feature Module List

### Public community page

**Responsibility:** Display curated contributions, allow filtering by type and resource, show participation metrics, and provide submission and recognition controls for authenticated learners.

**User value:** Learners see real questions, field reports, and solutions connected to the resources they are studying, plus clear signals for collaborators and resolved issues.

**Acceptance criteria:**
- Only contributions with moderation state `publicada` or `resuelta` appear.
- Consent must be present and not revoked.
- Public alias must be sanitized and limited to 60 characters.
- Content must be between 10 and 3000 characters.
- Type must be one of question, contribution, field report, or answer.
- Participation ladder shows total published, resolved, open collaborator calls, active participants, regular contributors, and mentors or mediators.

**Section sources**
- [src/pages/comunidad/index.astro:17-63](file://src/pages/comunidad/index.astro#L17-L63)
- [src/pages/comunidad/index.astro:95-156](file://src/pages/comunidad/index.astro#L95-L156)
- [src/pages/comunidad/index.astro:158-253](file://src/pages/comunidad/index.astro#L158-L253)
- [src/lib/kh-comunidad-core.mjs:23-41](file://src/lib/kh-comunidad-core.mjs#L23-L41)
- [src/lib/kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [src/lib/kh-comunidad-core.mjs:147-181](file://src/lib/kh-comunidad-core.mjs#L147-L181)

### Contribution submission API

**Responsibility:** Authenticate the learner, validate input, link the contribution to a published resource, optionally attach a parent contribution or user project, generate a stable contribution code, emit a learning event, and queue the item for moderation.

**User value:** Learners submit meaningful contributions tied to actual learning materials while keeping personal data out of public views until consent and moderation allow publication.

**Acceptance criteria:**
- Authentication is required.
- Resource slug is mandatory and must point to a published resource.
- Type must be valid.
- Content length must be between 10 and 3000 characters.
- Explicit public consent is required.
- New contributions start as `pendiente`.
- Field reports use the `logged_error` learning verb; other submissions use `submitted_artifact`.
- Response includes sanitized public contribution data and a message explaining moderation.

**Section sources**
- [src/pages/api/comunidad/index.ts:57-162](file://src/pages/api/comunidad/index.ts#L57-L162)
- [src/lib/kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)

### Recognition and White Hat appreciation

**Responsibility:** Allow authenticated learners to recognize another learner’s public contribution once, prevent self-recognition, preserve idempotency, and update the recognition count and recognizer list.

**User value:** Useful contributions gain constructive visibility without inflated scores or self-voting.

**Acceptance criteria:**
- Actor identity is required.
- Self-recognition returns conflict status.
- Non-public contributions cannot be recognized.
- Duplicate recognition is idempotent.
- Recognition updates both the numeric count and the list of recognizer subject keys.

**Section sources**
- [src/pages/api/comunidad/index.ts:187-214](file://src/pages/api/comunidad/index.ts#L187-L214)
- [src/lib/kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)
- [tests/kh09-aliados-licencias-comunidad.test.mjs:252-277](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L252-L277)

### Operator moderation API

**Responsibility:** Provide an authenticated operator interface to list contributions by moderation state, enforce brand scope, validate allowed state and role changes, require valid consent before publishing, record moderation metadata, and log a governance audit.

**User value:** Operators maintain quality, safety, and relevance of community content while respecting brand boundaries and auditability.

**Acceptance criteria:**
- Operator authentication is required.
- Moderation state must be one of pending, published, hidden, or resolved.
- Participant role must be one of learner, peer mentor, cultural mediator, or ally/master.
- Publishing requires a non-null consent timestamp and no revocation.
- Brand scope is enforced against the linked resource.
- Governance audit records operator username, action, observation, and previous/new states.

**Section sources**
- [src/pages/api/operacion/comunidad.ts:12-44](file://src/pages/api/operacion/comunidad.ts#L12-L44)
- [src/pages/api/operacion/comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)

## Data & State

### Core contribution model

The community contribution model links a contributor to a resource, optional project milestone, optional user project, optional parent contribution, and moderation lifecycle. Public visibility depends on moderation state and consent timestamps.

| Field | Purpose |
|---|---|
| `codigo` | Stable unique contribution identifier used in responses and learning events. |
| `recurso` | Linked knowledge resource with brand context. |
| `hito` | Optional project milestone reference. |
| `proyecto` | Optional user project reference. |
| `parent_contribucion` | Optional parent contribution for replies or threaded discussions. |
| `actor_subject_key` | Internal actor identity used for ownership and recognition. |
| `autor_alias_publico` | Sanitized public alias shown to readers. |
| `rol_participante` | Learner, peer mentor, cultural mediator, or ally/master. |
| `tipo` | Question, contribution, field report, or answer. |
| `contenido_md` | Markdown content with minimum and maximum length rules. |
| `estado_moderacion` | Pending, published, hidden, or resolved. |
| `consentimiento_publicacion_at` | Timestamp of explicit publication consent. |
| `consentimiento_revocado_at` | Timestamp when consent was withdrawn. |
| `moderado_por` | Operator who last moderated. |
| `moderado_at` | Last moderation timestamp. |
| `reconocimientos_white_hat` | Count of unique constructive recognitions. |
| `reconocedores_subject_keys_json` | List of recognizer identities. |
| `metadata_json` | Extra flags such as open collaborator call. |

**Section sources**
- [strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json:13-90](file://strapi/src/api/contribucion-comunidad/content-types/contribucion-comunidad/schema.json#L13-L90)

### Public visibility rule

A contribution is public only when its moderation state is `publicada` or `resuelta`, it has a valid publication consent timestamp, and either no revocation exists or the revocation timestamp is earlier than the publication consent timestamp.

```mermaid
flowchart TD
Start(["Check contribution"]) --> State{"Moderation state is publicada or resuelta?"}
State --> |No| NotPublic["Not public"]
State --> |Yes| Consent{"Publication consent timestamp exists?"}
Consent --> |No| NotPublic
Consent --> |Yes| Revoked{"Revocation timestamp exists?"}
Revoked --> |No| Public["Public"]
Revoked --> |Yes| Compare{"Revocation older than publication consent?"}
Compare --> |No| NotPublic
Compare --> |Yes| Public
```

**Diagram sources**
- [src/lib/kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)

### Participation ladder

The participation summary groups public contributions by actor, counts resolved items, tracks open collaborator calls, and separates regular contributors from mentors or mediators. This supports the 90-9-1 community pattern without vanity scoring.

```mermaid
flowchart TD
Items(["Public contributions"]) --> Group["Group by actor"]
Group --> Count["Count contributions per actor"]
Count --> Role{"Role is peer_mentor, mediador, or aliado?"}
Role --> |Yes| Mentor["Count as mentor or mediator"]
Role --> |No| Regular["Count as regular contributor"]
Count --> Resolved["Count resolved contributions"]
Count --> Open["Count open collaborator calls"]
Resolved --> Summary["Summary totals"]
Open --> Summary
Mentor --> Summary
Regular --> Summary
```

**Diagram sources**
- [src/lib/kh-comunidad-core.mjs:147-181](file://src/lib/kh-comunidad-core.mjs#L147-L181)

### Ownership and access boundaries

- Learners can only revoke consent for contributions where their actor identity matches the stored `actor_subject_key`.
- Operators can only moderate contributions whose linked resource belongs to their authorized brand scope.
- Public listings never include hidden, pending, or revoked contributions.
- Recognition cannot be applied to non-public contributions or by the same actor who authored the contribution.

**Section sources**
- [src/pages/api/comunidad/index.ts:165-184](file://src/pages/api/comunidad/index.ts#L165-L184)
- [src/pages/api/operacion/comunidad.ts:33-38](file://src/pages/api/operacion/comunidad.ts#L33-L38)
- [src/pages/api/operacion/comunidad.ts:78-89](file://src/pages/api/operacion/comunidad.ts#L78-L89)
- [src/lib/kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)

## Key Constraints & Boundaries

### Business constraints

- Contributions must be linked to a published resource.
- Content must be at least 10 characters and at most 3000 characters.
- Explicit public consent is required before submission.
- Publication requires moderator approval.
- Consent can be revoked at any time by the original author.
- Recognition is constructive and does not allow self-voting.
- Participation metrics distinguish regular contributors from mentors or mediators.
- Field reports are tracked as learning errors; other contributions are tracked as submitted artifacts.

### Integration boundaries

- Community data is stored in the `contribuciones-comunidad` collection.
- Resource linkage uses the knowledge resource relation.
- Learning events are emitted through the XAPI-style learning event helper.
- Operator moderation writes governance audit records.
- Public pages and APIs share the same sanitization, validation, and public visibility logic.

### Operational constraints

- Public queries default to `publicada` and `resuelta` moderation states.
- Operator queries support filtering by all moderation states but still enforce brand scope.
- Pagination limits protect performance: 100 items for public reads and 150 for operator reads.
- Validation errors return structured codes such as missing consent or invalid type.
- Recognition updates are idempotent to avoid duplicate counts.

**Section sources**
- [src/pages/api/comunidad/index.ts:22-55](file://src/pages/api/comunidad/index.ts#L22-L55)
- [src/pages/api/comunidad/index.ts:71-106](file://src/pages/api/comunidad/index.ts#L71-L106)
- [src/pages/api/comunidad/index.ts:187-214](file://src/pages/api/comunidad/index.ts#L187-L214)
- [src/pages/api/operacion/comunidad.ts:12-44](file://src/pages/api/operacion/comunidad.ts#L12-L44)
- [src/pages/api/operacion/comunidad.ts:46-118](file://src/pages/api/operacion/comunidad.ts#L46-L118)
- [src/lib/kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [src/lib/kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)
- [tests/kh09-aliados-licencias-comunidad.test.mjs:252-277](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L252-L277)