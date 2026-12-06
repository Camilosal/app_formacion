# Peer review and evidence

<cite>
**Referenced Files in This Document**
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [revisar.ts](file://src/pages/api/operacion/entregas/revisar.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [archivo.ts (evidencias)](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [archivo.ts (portafolio público)](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [schema.json (entrega-practica)](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json)
- [StudioEstudiantesTab.astro](file://src/components/operacion/studio/StudioEstudiantesTab.astro)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-state)
- [Key Constraints & Boundaries](#key-constraints-boundaries)

## Product Overview

This page explains how a learner’s practical submission is reviewed, how the attached evidence stays private, and what outcomes the learner sees. It covers three roles:

1. **Learner.** Submits an evidence artifact, chooses its privacy level, receives peer feedback, and later sees whether an operator approved it or requested adjustments.
2. **Peer reviewer.** A fellow enrolled participant reviews another learner’s anonymized or authorized public submission using a four-level rubric and constructive comment.
3. **Operator or authorized reviewer.** Reviews the same evidence with access to the owner’s identity when needed, applies the official four-level rubric, and records the final outcome.

The system keeps private files out of public URLs. Only the evidence owner, an authorized operator, or a verified public portfolio link can read the file. The learner’s consent controls whether their work appears publicly and whether the attachment is downloadable by others.

Private storage now supports versioned resource paths and safer inline previews. Evidence artifacts are stored under subject-scoped directories, while resource assets use `recursos/<slug>/<semver>` paths. Asset downloads accept an optional `disposicion=inline` parameter but still enforce authentication, grant checks, and SHA-256 integrity verification before serving the file. Only safe preview formats such as PDFs, images, plain text, and CSV are allowed to render inline; everything else becomes a download even if the client asked for inline display.

## Core Business Flows

### Learner submission and privacy choice

A learner submits a practical delivery through the classroom experience. The record stores the text explanation, optional reflection, optional error learning note, and either a private file path or a media reference. The learner also selects one of three privacy levels:

| Privacy level | Who can see it | Private file visible? | Public portfolio |
|---|---|---:|---:|
| `privada_titular` | Owner and authorized operators only | Yes for owner and scoped reviewers | No |
| `compartible_anonimizada` | Other peers and anonymous portfolio readers | No | Yes, without name or file |
| `publicable_autorizada` | Authorized portfolio viewers | Yes if explicitly allowed | Yes, with attribution and optional file |

The learner can grant or revoke publication consent at any time. Revocation takes effect immediately.

```mermaid
flowchart TD
Start(["Learner submits delivery"]) --> Store["Store text, optional reflection,<br/>optional error learning note,<br/>and private file reference"]
Store --> Consent{"Choose privacy level"}
Consent --> |Privada| Private["Only owner and authorized operators"]
Consent --> |Anonimizada| Anonymous["Anonymous portfolio card<br/>without private file"]
Consent --> |Publicable| Public["Attributed portfolio card<br/>with optional file"]
Private --> Waiting["Waiting for peer and operator review"]
Anonymous --> Waiting
Public --> Waiting
Waiting --> Outcome(["Learner sees peer feedback<br/>and operator outcome"])
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Peer review flow

A peer reviewer must be enrolled in the same program as the target delivery. Self-reviews are forbidden. The reviewer provides scores for each rubric dimension and a constructive comment of at least 15 characters. The system validates the rubric, appends or updates the reviewer’s entry, and emits a learning event.

```mermaid
sequenceDiagram
participant Peer as "Enrolled peer"
participant API as "Peer review endpoint"
participant Validator as "Peer review validator"
participant Rubric as "Four-level rubric"
participant Store as "Delivery record"
participant Events as "Learning events"
Peer->>API : "Submit rubric scores and comment"
API->>Validator : "Validate ownership, enrollment, and input"
Validator-->>API : "Valid or rejection reason"
API->>Rubric : "Evaluate dimensions"
Rubric-->>API : "Scores, average, suggested approval"
API->>Store : "Append or update peer review entry"
API->>Events : "Record peer_reviewed event"
API-->>Peer : "Review result and total peer reviews"
```

**Diagram sources**
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Operator review flow

An authenticated operator with permission to review evidence can approve a delivery or request adjustments. If the program requires the four-level rubric, the operator must provide valid scores. If the rubric does not meet the program’s thresholds, the system rejects approval and suggests `ajustes_solicitados`.

```mermaid
sequenceDiagram
participant Operator as "Authorized operator"
participant ReviewAPI as "Operator review endpoint"
participant ACL as "Evidence ACL"
participant Rubric as "Four-level rubric"
participant Store as "Delivery record"
participant Notify as "Notifications"
participant Events as "Learning events"
Operator->>ReviewAPI : "Request aprobada or ajustes_solicitados"
ReviewAPI->>ACL : "Check operator scope"
ACL-->>ReviewAPI : "Allowed or denied"
ReviewAPI->>Rubric : "Evaluate required rubric"
Rubric-->>ReviewAPI : "Scores and pass/fail"
ReviewAPI->>Store : "Update state, feedback, timestamps, rubric"
ReviewAPI->>Notify : "Send entrega.revisada notification"
ReviewAPI->>Events : "Emit completed or diagnosed event"
ReviewAPI-->>Operator : "Final state and rubric summary"
```

**Diagram sources**
- [revisar.ts:9-150](file://src/pages/api/operacion/entregas/revisar.ts#L9-L150)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Evidence download flows

Two endpoints serve evidence files:

- **Authenticated evidence download.** Requires a portal session or an authorized operator session. The owner always has access. Operators need explicit review permission and must match the brand or program scope.
- **Public portfolio evidence download.** Requires that the delivery is approved, has public portfolio eligibility, and is set to `publicable_autorizada`. Anonymized evidence can appear in the portfolio but cannot expose the private file.

Resource asset downloads now share the same security model as evidence downloads but add version-aware grant evaluation and controlled inline preview behavior. The endpoint accepts `disposicion=inline`, but only safe MIME types are rendered inside the page. All other formats remain downloads. Authentication, grant validation, and SHA-256 integrity checks run regardless of the requested disposition.

```mermaid
flowchart TD
Request["GET evidence file"] --> Auth{"Portal session or operator session?"}
Auth --> |No| Deny401["Return 401"]
Auth --> |Yes| Load["Load delivery and owner context"]
Load --> ACL{"Owner or scoped operator?"}
ACL --> |No| Deny403["Return 403"]
ACL --> |Yes| ReadPrivate["Read private file safely"]
ReadPrivate --> Serve["Serve with safe filename and no-store headers"]
Request2["GET public portfolio evidence"] --> PublicEligible{"Approved and public portfolio eligible?"}
PublicEligible --> |No| Deny403Pub["Return 403"]
PublicEligible --> |Yes| FileAuth{"File explicitly authorized?"}
FileAuth --> |No| Deny403File["Return 403"]
FileAuth --> |Yes| ReadPrivate2["Read private file safely"]
ReadPrivate2 --> Serve2["Serve inline with safe filename and no-store headers"]
Request3["GET resource asset"] --> SessionOrGrant{"Portal session or operator grant?"}
SessionOrGrant --> |No| Deny401Asset["Return 401 or 403"]
SessionOrGrant --> |Yes| VersionLoad["Load activo, version, recurso, grants"]
VersionLoad --> AccessCheck{"evaluateAssetDownloadAccess passes?"}
AccessCheck --> |No| Deny403Asset["Return access-denied response"]
AccessCheck --> |Yes| Integrity["Verify SHA-256 against stored hash"]
Integrity --> |Mismatch| IntegrityError["Return integrity_mismatch"]
Integrity --> |Match| Disposition{"disposicion=inline and safe MIME?"}
Disposition --> |No| Download["attachment download"]
Disposition --> |Yes| Inline["inline preview"]
Download --> SafeHeaders["Safe filename, no-store, nosniff, ETag"]
Inline --> SafeHeaders
```

**Diagram sources**
- [archivo.ts (evidencias):11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [archivo.ts (portafolio público):9-93](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L9-L93)
- [download.ts:21-132](file://src/pages/api/assets/[assetKey]/download.ts#L21-L132)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

## Feature Module List

### Peer review submission module

**Responsibility.** Accept peer review submissions, validate the reviewer, evaluate the rubric, persist the review entry, and emit a learning event.

**User value.** Peers receive structured feedback opportunities while preventing self-evaluation and restricting participation to learners enrolled in the relevant program.

**Acceptance criteria.**
- Rejects authentication failures with `auth_required`.
- Rejects self-reviews with `self_review_forbidden`.
- Rejects non-enrolled peers with `peer_not_enrolled`.
- Requires at least 15 characters of constructive comment.
- Validates all four rubric dimensions.
- Appends or updates the reviewer’s entry.
- Returns the individual review, updated list, and total peer review count.

**Section sources**
- [peer-review.ts:16-169](file://src/pages/api/aula/peer-review.ts#L16-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

### Operator review module

**Responsibility.** Apply the official four-level rubric, enforce program-specific thresholds, record the final state, notify the learner, and emit a learning event.

**User value.** Operators make consistent, auditable decisions between approval and adjustment requests based on observable performance rather than participation alone.

**Acceptance criteria.**
- Requires admin session and evidence-scoped permissions.
- Enforces program rules requiring the four-level rubric.
- Rejects approval when rubric thresholds are not met.
- Records `aprobada` or `ajustes_solicitados`.
- Stores instructor feedback, rubric result, and review timestamp.
- Emits `completed` for approval and `diagnosed` otherwise.

**Section sources**
- [revisar.ts:9-150](file://src/pages/api/operacion/entregas/revisar.ts#L9-L150)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Evidence access control module

**Responsibility.** Decide whether a portal user or operator may access a specific evidence file.

**User value.** The owner always accesses their own evidence. Operators access only within granted brand or program scope. Unauthorized users never receive files.

**Acceptance criteria.**
- Returns `401` without any session.
- Grants owner access by document ID or subject key.
- Requires operator `canReviewEvidencias`.
- Allows `superadmin` access.
- Allows scoped reviewers by brand or program slug.
- Returns `403` for other students and out-of-scope operators.

**Section sources**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [evidencias-acl.test.mjs:1-85](file://tests/evidencias-acl.test.mjs#L1-L85)

### Private storage and asset download module

**Responsibility.** Sanitize filenames and segments, resolve safe relative paths, prevent directory traversal, reject symlinks, read only files inside the configured private directory, compute MIME types, and generate safe `Content-Disposition` headers. Resource asset downloads also authenticate the caller, validate active grants, verify the stored SHA-256 hash, and support controlled inline previews for safe MIME types.

**User value.** Private evidence and resource assets are stored under controlled directories and served with safe filenames, strict cache headers, integrity verification, and predictable download or preview behavior.

**Acceptance criteria.**
- Rejects absolute paths, null bytes, backslashes, parent-directory traversal, symbolic links, and non-files.
- Verifies resolved target remains inside the base directory.
- Detects MIME type from extension and falls back to binary.
- Writes unique private filenames with SHA-256 metadata.
- Stores resources under `recursos/<slug>/<semver>` and evidence under `evidencias/<subject>/<entrega>`.
- Serves resource assets only after successful portal or operator grant evaluation.
- Honors `disposicion=inline` only for safe preview MIME types.
- Falls back to `attachment` for unsafe or unsupported formats.
- Includes `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and an `ETag` derived from the file content.

**Section sources**
- [private-storage.mjs:23-59](file://src/lib/private-storage.mjs#L23-L59)
- [private-storage.mjs:82-143](file://src/lib/private-storage.mjs#L82-L143)
- [private-storage.mjs:170-202](file://src/lib/private-storage.mjs#L170-L202)
- [download.ts:21-132](file://src/pages/api/assets/[assetKey]/download.ts#L21-L132)

### Portfolio privacy and public visibility module

**Responsibility.** Define privacy levels, validate consent changes, determine portfolio eligibility, and decide whether a public portfolio card may include the private file.

**User value.** Learners control whether their work is private, anonymous, or attributed. They can revoke publication consent at any time.

**Acceptance criteria.**
- Supports `privada_titular`, `compartible_anonimizada`, and `publicable_autorizada`.
- Requires the owner to change consent.
- Sets publication and revocation timestamps correctly.
- Excludes revoked or unapproved deliveries from public portfolio cards.
- Allows anonymous portfolio cards without private files.
- Allows attributed portfolio cards with private files only when explicitly authorized.

**Section sources**
- [kh-portfolio-core.mjs:4-129](file://src/lib/kh-portfolio-core.mjs#L4-L129)

### Four-level rubric module

**Responsibility.** Validate and evaluate the four performance dimensions, compute averages, detect critical safety failures, and suggest revision states.

**User value.** Evaluation focuses on observable performance across diagnosis, execution, error management, and documentation.

**Acceptance criteria.**
- Accepts integer scores from 1 to 4 for each dimension.
- Applies default minimums unless overridden by program rules.
- Marks failure when critical safety gaps exist.
- Suggests `aprobada` only when all thresholds pass.
- Otherwise suggests `ajustes_solicitados`.

**Section sources**
- [kh-competencias-rubrica.mjs:9-146](file://src/lib/kh-competencias-rubrica.mjs#L9-L146)

## Data & State

### Delivery data model

The practical delivery record holds the learner relationship, lesson context, origin, evidence text, optional private file metadata, privacy level, revision state, instructor feedback, reflection, error learning notes, rubric evaluation, peer reviews, and consent timestamps.

| Field group | Purpose |
|---|---|
| `matricula` | Links delivery to learner and program |
| `leccion` | Identifies the lesson or mission step |
| `origen` | Tracks whether submission came from web, app, partner space, or in-person |
| `evidencia_texto` | Learner’s written evidence |
| `archivo` | Optional Strapi media reference |
| `archivo_privado_ruta`, `archivo_privado_nombre`, `archivo_privado_mime`, `archivo_privado_sha256` | Secure private file location and integrity metadata |
| `privacidad` | `privada_titular`, `compartible_anonimizada`, or `publicable_autorizada` |
| `estado_revision` | `pendiente`, `aprobada`, or `ajustes_solicitados` |
| `feedback_instructor` | Operator feedback |
| `reflexion_metacognitiva` | Individual learner reflection |
| `error_observado_emt` | Error-based learning note |
| `rubrica_evaluacion_json` | Official four-level rubric evaluation |
| `revisiones_pares_json` | Ordered peer review entries |
| `consentimiento_publicacion_at` | Publication consent timestamp |
| `consentimiento_revocado_at` | Consent revocation timestamp |
| `autor_alias_publico` | Public attribution alias when applicable |

**Section sources**
- [schema.json (entrega-practica):1-108](file://strapi/src/api/entrega-practica/content-types/entrega-practica/schema.json#L1-L108)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Pendiente : "Entrega creada"
Pendiente --> Aprobada : "Rúbrica cumple y operador aprueba"
Pendiente --> AjustesSolicitados : "Rúbrica insuficiente o operador solicita ajustes"
AjustesSolicitados --> Pendiente : "Learner resubmits"
AjustesSolicitados --> Aprobada : "Rúbrica cumple y operador aprueba"
Aprobada --> Pendiente : "Resubmission replaces previous pending state"
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Ownership and data boundaries

- The evidence owner can always access their own file.
- Operators can access evidence only when they have `canReviewEvidencias` and match the brand or program scope.
- Superadmins bypass brand and program scoping.
- Public portfolio visibility depends on approval, privacy level, and active consent.
- Private files are never exposed through public URLs; every download passes through an access check.
- Resource asset downloads depend on the active `version`, linked `recurso`, and evaluated grants.
- Inline previews do not weaken authentication, grant checks, or SHA-256 verification.

**Section sources**
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [archivo.ts (evidencias):54-60](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L54-L60)
- [archivo.ts (portafolio público):30-35](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L30-L35)
- [download.ts:31-99](file://src/pages/api/assets/[assetKey]/download.ts#L31-L99)

## Key Constraints & Boundaries

### Privacy and security constraints

- Private evidence files live outside public upload directories.
- Filenames and segments are sanitized before use.
- Path resolution prevents directory traversal, absolute paths, null bytes, and symlinks.
- Downloads use `Cache-Control: private, no-store` or `no-store`.
- Content-Type detection uses extension mapping and falls back to binary.
- Public portfolio files require both portfolio eligibility and explicit authorization.
- Resource asset downloads require a valid portal session, operator grant, or equivalent access.
- SHA-256 mismatches return an integrity error instead of serving the file.
- Only safe preview MIME types are allowed to render inline.
- Unsafe formats become downloads even when `disposicion=inline` is requested.

**Section sources**
- [private-storage.mjs:28-59](file://src/lib/private-storage.mjs#L28-L59)
- [private-storage.mjs:82-143](file://src/lib/private-storage.mjs#L82-L143)
- [archivo.ts (evidencias):62-111](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L62-L111)
- [archivo.ts (portafolio público):37-81](file://src/pages/api/portafolio/evidencias/[entregaId]/archivo.ts#L37-L81)
- [download.ts:21-132](file://src/pages/api/assets/[assetKey]/download.ts#L21-L132)

### Peer review constraints

- Self-review is forbidden.
- Only learners with active or completed enrollment in the target program may review.
- Comments must contain at least 15 characters.
- All four rubric dimensions must be valid integers from 1 to 4.
- Each reviewer’s entry is appended or updated by subject key.

**Section sources**
- [kh-portfolio-core.mjs:148-213](file://src/lib/kh-portfolio-core.mjs#L148-L213)

### Operator review constraints

- Admin session is required.
- Operator must have `canReviewEvidencias`.
- Brand or program scoping applies unless the operator is a superadmin.
- Program rules may require the four-level rubric before approval.
- Approval fails when rubric thresholds are not met.
- Final state becomes `ajustes_solicitados` when the rubric fails even if the operator requested approval.

**Section sources**
- [revisar.ts:52-95](file://src/pages/api/operacion/entregas/revisar.ts#L52-L95)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Learner outcomes

After review, the learner sees:

- Peer review count and per-reviewer scores.
- Average score and whether the peer review suggested approval.
- Constructive comment from each peer.
- Operator feedback.
- Official rubric evaluation when applied.
- Final revision state: `pendiente`, `aprobada`, or `ajustes_solicitados`.
- Whether the delivery qualifies for public portfolio display and whether the file is available through the authorized public link.

The operations interface displays the current revision state, rubric scores, and a direct link to view the private evidence for authorized operators.

**Section sources**
- [peer-review.ts:55-79](file://src/pages/api/aula/peer-review.ts#L55-L79)
- [peer-review.ts:160-165](file://src/pages/api/aula/peer-review.ts#L160-L165)
- [revisar.ts:94-146](file://src/pages/api/operacion/entregas/revisar.ts#L94-L146)
- [StudioEstudiantesTab.astro:193-217](file://src/components/operacion/studio/StudioEstudiantesTab.astro#L193-L217)