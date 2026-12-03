# Peer review and evidence

<cite>
**Referenced Files in This Document**
- [peer-review.ts](file://src/pages/api/aula/peer-review.ts)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [kh-competencias-rubrica.mjs](file://src/lib/kh-competencias-rubrica.mjs)
- [VOCABULARIO-Y-ESTADOS.md](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data--state)
- [Key Constraints & Boundaries](#key-constraints--boundaries)

## Product Overview

This page explains how learners submit practical work, how peers and authorized reviewers evaluate it, how evidence files stay private, and what outcomes the learner receives. It is written for business, product, and end users rather than developers.

The Hub Iwagé training portal supports four user experiences: learners (discover, learn, certify, build a portfolio), editorial and operations teams (create programs, operate cohorts, review evidence), partners and institutions (institutional licenses and cohorts), and governance (superadmin/reviewer/operator roles with scoped permissions). The pedagogical model behind submissions is “living missions”: hands-on practice with deliverables, evidence, and peer review.

For this topic, the relevant value is trust and learning quality:

- Submissions are reviewed by qualified peers or authorized operators, not self-assessed.
- Evidence files are never publicly linked; access requires verified permission.
- Learners receive clear feedback, scores, and a review outcome that can be approved, require adjustments, or remain pending.
- Learners control whether their work appears in an open portfolio, and they can revoke consent at any time.

## Core Business Flows

### Submission and peer review flow

```mermaid
flowchart TD
Start(["Learner submits practical delivery"]) --> Store["Store text evidence<br/>and optional private file"]
Store --> Status["Set revision status to 'pending'"]
Status --> PeerList["Enrolled peers discover anonymized or attributed deliveries"]
PeerList --> Review["Peer submits rubric scores + comment"]
Review --> Validate["Validate reviewer enrollment,<br/>self-review rule, comment length"]
Validate --> Rubric["Evaluate 4-level rubric"]
Rubric --> Persist["Append review entry to delivery"]
Persist --> Outcome{"Rubric passes thresholds?"}
Outcome --> |Yes| Approved["Suggest 'approved'"]
Outcome --> |No| Adjustments["Suggest 'adjustments requested'"]
Approved --> Notify["Notify learner via learning events"]
Adjustments --> Notify
Notify --> End(["Learner sees feedback and outcome"])
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Private evidence download flow

```mermaid
sequenceDiagram
participant Learner as "Learner browser"
participant API as "Evidence file endpoint"
participant ACL as "Access control"
participant Storage as "Private storage"
participant Strapi as "Delivery record"
Learner->>API : GET /api/evidencias/{entregaId}/archivo
API->>Strapi : Fetch delivery with matricula and archivo
API->>ACL : canAccessEvidencia(portalSession, operatorSession)
ACL-->>API : allowed + actor
alt Owner or authorized operator
API->>Storage : readPrivateFileSafe(rutaPrivada)
Storage-->>API : buffer + mime + filename
API-->>Learner : File download with private headers
else Unauthorized
API-->>Learner : 401 or 403
end
```

**Diagram sources**
- [archivo.ts:11-60](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L60)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

### Consent and portfolio visibility flow

```mermaid
flowchart TD
Delivery["Delivery exists with privacy level"] --> Choice{"Learner chooses privacy"}
Choice --> |Keep private| Private["privacy = 'privada_titular'<br/>not visible in open portfolio"]
Choice --> |Anonymous open| Anonymous["privacy = 'compartible_anonimizada'<br/>visible without name or private file"]
Choice --> |Attributed open| Attributed["privacy = 'publicable_autorizada'<br/>visible with alias and optional file"]
Anonymous --> Portfolio["Open portfolio card if approved"]
Attributed --> Portfolio
Private --> NoPortfolio["Not eligible for open portfolio"]
Portfolio --> Revoke{"Learner revokes consent"}
Revoke --> |Yes| Private
Revoke --> |No| Portfolio
```

**Diagram sources**
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [consentimiento.ts:51-82](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L51-L82)

## Feature Module List

### Peer review submission module

**Responsibility:** Allow enrolled peers to review another learner’s delivery using the official 4-level rubric and a constructive comment.

**User value:** Learners receive meaningful feedback from peers who are part of the same program cohort, while preventing self-evaluation and unqualified reviews.

**Acceptance criteria:**

- Only learners with an active or completed enrollment in the same program may submit a peer review.
- Self-review is forbidden.
- Comments must contain at least 15 constructive characters.
- Rubric scores must be integers from 1 to 4 across all dimensions.
- Each reviewer can update their own review entry without duplicating it.
- The system records the reviewer label, scores, average, approval suggestion, comment, and timestamp.
- A learning event is emitted so progress tracking can reflect the peer review.

**Section sources**
- [peer-review.ts:85-169](file://src/pages/api/aula/peer-review.ts#L85-L169)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Privacy and consent module

**Responsibility:** Let the delivery owner decide whether evidence stays private, appears anonymously in the open portfolio, or appears with attribution.

**User value:** Learners retain ownership and control over their portfolio visibility. Consent can be granted or revoked at any time.

**Acceptance criteria:**

- Only the delivery owner can change consent.
- Valid privacy levels are `privada_titular`, `compartible_anonimizada`, and `publicable_autorizada`.
- Revoking consent sets the delivery back to private and clears public attribution.
- Granting publication records the grant timestamp and clears the revocation timestamp.
- An attributed alias is limited to 80 characters.
- The decision is persisted and recorded as a learning event.

**Section sources**
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)

### Private evidence access module

**Responsibility:** Serve evidence files only to authenticated owners or authorized operators, never through public URLs.

**User value:** Evidence files remain confidential unless the owner explicitly allows them into the open portfolio. Even then, downloads still pass through access control.

**Acceptance criteria:**

- Unauthenticated requests return 401.
- Owners can always access their own evidence.
- Operators need explicit review permission and must be in scope by brand or program.
- Superadmins have broad review access.
- Out-of-scope operators receive 403.
- Private files are read from the secure private directory, not from public uploads.
- Path traversal, symlinks, and out-of-directory paths are rejected.
- Responses include `Cache-Control: private, no-store` and `X-Content-Type-Options: nosniff`.

**Section sources**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:8-17](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L8-L17)

### Open portfolio eligibility module

**Responsibility:** Decide whether a delivery can appear in the open portfolio and whether its private file can be downloaded from the portfolio endpoint.

**User value:** Learners see which of their approved works are visible to others, and they understand why some files are not downloadable from the public portfolio view.

**Acceptance criteria:**

- Only deliveries with revision status `aprobada` are eligible.
- Only `compartible_anonimizada` or `publicable_autorizada` privacy levels are eligible.
- A later revocation cancels earlier publication consent.
- Public portfolio cards hide email addresses.
- Private files are downloadable from the portfolio only when privacy is `publicable_autorizada` and a file reference exists.

**Section sources**
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)

## Data & State

### Delivery privacy levels

| Level | Meaning | Portfolio visibility | Private file exposure |
|---|---|---|---|
| `privada_titular` | Private by default | Not visible | Only owner or authorized operator |
| `compartible_anonimizada` | Open portfolio, anonymous | Visible without name | Not exposed in open portfolio |
| `publicable_autorizada` | Open portfolio with attribution | Visible with alias | Downloadable from portfolio when present |

**Section sources**
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [VOCABULARIO-Y-ESTADOS.md:96](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md#L96)

### Revision states

| State | Meaning |
|---|---|
| `pendiente` | Waiting for evaluation |
| `aprobada` | Meets rubric thresholds |
| `ajustes_solicitados` | Needs improvements |

**Section sources**
- [VOCABULARIO-Y-ESTADOS.md:97](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md#L97)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Pendiente : "Entrega creada"
Pendiente --> Aprobada : "Rúbrica cumple umbrales"
Pendiente --> AjustesSolicitados : "Rúbrica no cumple umbrales"
Aprobada --> Pendiente : "Revisión posterior puede sugerir ajustes"
AjustesSolicitados --> Aprobada : "Mejoras y nueva evaluación"
Aprobada --> Aprobada : "Múltiples revisiones pares se acumulan"
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Ownership and access boundaries

- **Owner access:** The delivery owner can always access their own evidence.
- **Operator access:** Operators need `canReviewEvidencias` enabled and must match by brand or program scope.
- **Superadmin access:** Superadmins can review regardless of brand or program scope.
- **Peer access:** Peers can only review if they have an active or completed enrollment in the same program.
- **Self-review:** Forbidden.
- **Portfolio consent:** Only the delivery owner can change consent.

**Section sources**
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)

### Rubric dimensions and thresholds

| Dimension | Code | Default minimum | Meaning |
|---|---|---|---|
| Diagnosis and technical criterion | `A_diagnostico` | 2 | Recognizes context, constraints, safety, and trade-offs |
| Execution of artifact or procedure | `B_ejecucion` | 3 | Functional, safe, complete, and reproducible |
| Error management and iteration | `C_gestion_errores` | 2 | Documents real failures, root cause, and correction |
| Documentation and transfer potential | `D_documentacion` | 2 | Step-by-step documentation and next application |

The rubric returns:

- Per-dimension scores from 1 to 4.
- Average score.
- Approval decision.
- Suggested revision state: `aprobada` or `ajustes_solicitados`.
- Reasons for non-approval when thresholds are not met.
- Critical safety failure flag.

**Section sources**
- [kh-competencias-rubrica.mjs:9-63](file://src/lib/kh-competencias-rubrica.mjs#L9-L63)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

## Key Constraints & Boundaries

### Security and privacy constraints

- Private evidence files are stored under a secure private directory, never in public uploads.
- Downloads go through a controlled endpoint that validates session identity or operator scope.
- Path traversal, absolute paths, null bytes, backslashes, and symbolic links are blocked.
- Responses use private cache headers and content-type sniffing protection.
- Public portfolio pages never expose learner email addresses.
- Consent revocation immediately removes portfolio eligibility.

**Section sources**
- [private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [archivo.ts:54-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L54-L118)
- [kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:8-17](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L8-L17)

### Peer review constraints

- Reviewers must be enrolled in the same program with an active or completed status.
- Self-review is rejected with a specific error code.
- Comments shorter than 15 characters are rejected.
- Rubric scores outside 1–4 are rejected.
- A reviewer can replace their previous review instead of creating duplicates.
- Learning events capture the average, approval suggestion, and per-dimension scores.

**Section sources**
- [kh-portfolio-core.mjs:131-213](file://src/lib/kh-portfolio-core.mjs#L131-L213)
- [peer-review.ts:127-169](file://src/pages/api/aula/peer-review.ts#L127-L169)
- [kh-competencias-rubrica.mjs:75-146](file://src/lib/kh-competencias-rubrica.mjs#L75-L146)

### Operational constraints

- Operations staff can review evidence only when explicitly permitted and within their brand or program scope.
- Superadmins bypass brand and program scoping but still require review permission.
- Deliveries remain eligible for peer review even while in `pendiente` status, as long as the reviewer belongs to the same program.
- Portfolio visibility depends on both approval and consent; neither alone is sufficient.

**Section sources**
- [evidencias-acl.mjs:51-76](file://src/lib/evidencias-acl.mjs#L51-L76)
- [kh-portfolio-core.mjs:158-177](file://src/lib/kh-portfolio-core.mjs#L158-L177)
- [kh-portfolio-core.mjs:74-89](file://src/lib/kh-portfolio-core.mjs#L74-L89)

### What the learner receives

After a peer review, the learner can expect:

- A new review entry attached to their delivery.
- Scores for each rubric dimension.
- An average score.
- Whether the review suggests approval or adjustments.
- A constructive comment from the peer.
- A learning event recorded for progress tracking.

If the rubric meets thresholds, the suggested outcome is `aprobada`. If not, the suggested outcome is `ajustes_solicitados`. The final operational state may still require an authorized operator decision, depending on program policy.

**Section sources**
- [kh-portfolio-core.mjs:184-213](file://src/lib/kh-portfolio-core.mjs#L184-L213)
- [kh-competencias-rubrica.mjs:123-146](file://src/lib/kh-competencias-rubrica.mjs#L123-L146)
- [peer-review.ts:140-165](file://src/pages/api/aula/peer-review.ts#L140-L165)