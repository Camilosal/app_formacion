# Data protection and privacy commitments

<cite>
**Referenced Files in This Document**
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [kh-grant-core.mjs](file://src/lib/kh-grant-core.mjs)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [security-headers.conf](file://nginx/security-headers.conf)
- [private-storage.test.mjs](file://tests/private-storage.test.mjs)
- [downloads-acl.test.mjs](file://tests/downloads-acl.test.mjs)
- [evidencias-acl.test.mjs](file://tests/evidencias-acl.test.mjs)
</cite>

## Product Overview

The Iwage training portal is a learning platform where learners discover programs, enroll through the Hub’s reservation system, complete practical missions, submit evidence, earn verifiable certificates, and manage their portfolio. Partners such as brands, institutions, and allies operate cohorts and licenses; governance roles review content and evidence under brand and program scope.

This document states the privacy and security commitments made to learners and partners in business terms. It explains what data is protected, who can see it, how access is granted and revoked, and how the product guarantees that private materials remain private even when shared or refunded.

The commitments are implemented today: private assets and evidence files are stored outside public directories, downloads require verified permission, Access Grants control revocation, partner access is scoped by brand and program, and learner portfolio visibility follows explicit consent.

## Core Business Flows

### Learner enrollment and download flow

A learner enrolls through the Hub reservation system. The formacion service does not store passwords, payment details, or checkout state. Instead, it receives an idempotent activation event and creates an Access Grant for the requested resource. When the learner requests a downloadable asset, the backend validates the session, checks the grant, verifies the file integrity, and returns the file with private cache headers.

```mermaid
sequenceDiagram
participant Learner as "Learner browser"
participant Portal as "Portal API"
participant Auth as "Session and identity"
participant Grants as "Access Grant records"
participant Storage as "Private file storage"
Learner->>Portal : "GET /api/assets/[assetKey]/download"
Portal->>Auth : "Validate portal session"
Auth-->>Portal : "Authenticated learner identity"
Portal->>Grants : "Check active grant for resource version"
Grants-->>Portal : "Grant allowed or denied"
alt "Grant allowed"
Portal->>Storage : "Read private file safely"
Storage-->>Portal : "File buffer and SHA-256"
Portal-->>Learner : "Downloaded file with private headers"
else "Grant denied"
Portal-->>Learner : "401 or 403 access denied"
end
```

**Diagram sources**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)

### Evidence submission and review flow

A learner submits a practical assignment. The file is written into a subject-scoped private directory. Only the owner, or an operator explicitly authorized for that brand or program, can read the file. Portfolio visibility is controlled by a separate consent decision.

```mermaid
flowchart TD
Start["Learner submits evidence"] --> Store["Write file under evidencias/subjectKey/entregaId"]
Store --> OwnerCheck{"Owner session?"}
OwnerCheck --> |Yes| AllowOwner["Allow owner download"]
OwnerCheck --> |No| OperatorCheck{"Authorized operator?"}
OperatorCheck --> |Brand or program match| AllowOperator["Allow scoped review"]
OperatorCheck --> |No| Deny["Deny access"]
AllowOwner --> End["Return private file"]
AllowOperator --> End
Deny --> End
```

**Diagram sources**
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [private-storage.mjs:154-169](file://src/lib/private-storage.mjs#L154-L169)

### Refund and revocation flow

When a refund, cancellation, or expiration event arrives, the system updates the Access Grant state. A revoked grant immediately blocks future downloads. Existing progress, evidence, and certificates are preserved according to business rules.

```mermaid
stateDiagram-v2
[*] --> Active
Active --> Revoked : "refund, cancellation, or explicit revocation"
Active --> Expired : "grant.expired"
Revoked --> [*]
Expired --> [*]
```

**Diagram sources**
- [kh-grant-core.mjs:218-282](file://src/lib/kh-grant-core.mjs#L218-L282)

## Feature Module List

### Private asset storage

Private learning assets are never served from a public upload directory. They are stored under a private base directory using sanitized segments, unique filenames, and strict path validation. Every write computes a SHA-256 hash, and every read rejects absolute paths, backslashes, null bytes, `..` traversal, and symbolic links.

Business meaning:
- Learners cannot share a direct URL and expect permanent access.
- Partners cannot bypass enrollment by guessing asset URLs.
- Refunds and revocations take effect immediately because access is checked at download time.

Acceptance criteria:
- Private files are written under `recursos/<recursoSlug>/<semver>` or `evidencias/<subjectKey>/<entregaId>`.
- Path resolution rejects traversal and symlinks.
- MIME type detection uses extension mapping with a safe fallback.
- Tests verify write, read, missing file, traversal, and symlink rejection.

**Section sources**
- [private-storage.mjs:1-170](file://src/lib/private-storage.mjs#L1-L170)
- [private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

### Asset download authorization

The asset download endpoint is the single entry point for private resources. It validates the asset key, loads the asset record, resolves the portal or operator session, queries Access Grants, evaluates version and grant state, reads the private file, and verifies the SHA-256 checksum before returning the response.

Business meaning:
- Download permission depends on an active, non-expired, non-revoked grant or a valid operator role.
- Draft or withdrawn versions are not available to learners.
- Integrity verification prevents serving corrupted or replaced files.

Acceptance criteria:
- Missing asset returns 404.
- Unauthenticated request returns 401.
- Invalid grant returns 403 with a clear code.
- Response includes `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff`, and an ETag based on the actual file hash.

**Section sources**
- [download.ts:10-133](file://src/pages/api/assets/[assetKey]/download.ts#L10-L133)
- [kh-grant-core.mjs:315-404](file://src/lib/kh-grant-core.mjs#L315-L404)

### Legacy download ACL

For resources still governed by legacy enrollment state, the download ACL allows access only when the enrollment status is `activa` or `completada`. Public resources do not require enrollment.

Business meaning:
- Pending, revoked, or expired enrollments cannot download restricted material.
- Free or public resources remain accessible without enrollment.

Acceptance criteria:
- `requiereMatricula = true` denies all states except `activa` and `completada`.
- `requiereMatricula = false` allows access regardless of enrollment state.

**Section sources**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [downloads-acl.test.mjs:5-13](file://tests/downloads-acl.test.mjs#L5-L13)

### Evidence access control

Evidence files are protected by owner identity and operator scope. The owner is matched by student document ID or subject key. Operators must have `canReviewEvidencias` enabled and must match either the brand slug or the program slug. Superadmins with review permission are allowed.

Business meaning:
- One learner cannot view another learner’s evidence.
- An operator can only review evidence within their assigned brand or program.
- Review access is a deliberate privilege, not automatic for every operator.

Acceptance criteria:
- No session returns 401.
- Wrong learner returns 403.
- Operator without review permission returns 403.
- Operator outside brand or program scope returns 403.
- Scoped reviewer or superadmin returns 200.

**Section sources**
- [evidencias-acl.mjs:1-77](file://src/lib/evidencias-acl.mjs#L1-L77)
- [archivo.ts:11-118](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L118)
- [evidencias-acl.test.mjs:24-84](file://tests/evidencias-acl.test.mjs#L24-L84)

### Identity and session boundaries

Identity, authentication, checkout, orders, reservations, and refunds live in the Hub reservation system. The training portal consumes identity through SSO payloads or magic links and stores only a portal session token in Redis. The session contains learner identifiers, name, email, entitlements, and source.

Business meaning:
- Learners keep one account experience across Hub and training.
- The training portal does not duplicate passwords, wallets, or payment state.
- Sessions expire after seven days and are destroyed on logout.

Acceptance criteria:
- Magic links are short-lived and consumed once.
- SSO login validates signature, nonce, and replay window.
- Identity conflicts between external IDs are rejected instead of silently merged.

**Section sources**
- [portal-auth.ts:10-48](file://src/lib/portal-auth.ts#L10-L48)
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)
- [portal-auth.ts:223-347](file://src/lib/portal-auth.ts#L223-L347)
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L1-L18)

### Consent-driven portfolio visibility

Portfolio visibility is learner-controlled. The consent endpoint requires a portal session, validates the learner identity, applies portfolio consent rules, persists the decision, and emits a learning event recording the action.

Business meaning:
- Learners decide whether their evidence appears publicly.
- The system records the decision and its outcome.
- Unauthorized changes are rejected.

Acceptance criteria:
- Unauthenticated request returns 401.
- Missing fields return 400.
- Identity verification failure returns 403.
- Valid update returns the applied action and persisted patch.

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)

### Partner and operator access

Partner operators can access resources and evidence only when their session includes matching brand or program scopes. For resources, operator access also respects draft and withdrawal state. For evidence, operator access requires explicit review permission plus brand or program scope.

Business meaning:
- Partners see only what their license or agreement covers.
- Content authors cannot accidentally expose drafts or withdrawn versions to learners.
- Governance reviewers cannot browse unrelated brands or programs.

Acceptance criteria:
- Operator without brand or program match is denied.
- Superadmin with review permission is allowed for evidence.
- Resource download honors version state and grant evaluation.

**Section sources**
- [kh-grant-core.mjs:406-423](file://src/lib/kh-grant-core.mjs#L406-L423)
- [evidencias-acl.mjs:51-72](file://src/lib/evidencias-acl.mjs#L51-L72)

## Data & State

### Core data models relevant to privacy

| Model | Business purpose | Privacy boundary |
|---|---|---|
| Student | Learner identity and linked external IDs | Linked by `reservas_user_id`, `reservas_cliente_id`, `iwagranja_user_id`, and email; conflicts are rejected |
| Access Grant | Right to access a specific resource version | Active grants allow downloads; revoked or expired grants block access |
| Enrollment | Cohort or program enrollment state | Preserves progress, evidence, and certificate when grants change |
| Practical delivery | Submission record linking learner, program, and private file | Owner-only download unless scoped operator has review permission |
| Private file | Stored binary under `recursos` or `evidencias` | Never public; accessed only through authenticated endpoints |
| Portal session | Short-lived Redis token carrying learner identity | Expires after seven days; destroyed on logout |

### Key state transitions

- **Grant activation**: new grant becomes active; pending grant activates; already active events are idempotent; out-of-order activations after revocation or expiration are ignored.
- **Grant revocation**: refund, cancellation, or explicit revocation marks the grant revoked; tombstone creation is supported if revocation arrives before activation.
- **Grant expiration**: explicit expiration moves an active grant to expired without creating a tombstone.
- **Enrollment recomputation**: after grant change, enrollment stays active or completed if another valid grant remains; otherwise it becomes `en_revision` if a certificate exists, or `revocada`.

### Data ownership boundaries

- **Learner owns** their identity link, portfolio consent, and evidence visibility preference.
- **Hub reservation system owns** password authentication, checkout, orders, reservations, and refunds.
- **Training portal owns** Access Grants, enrollment state, learning records, and private file references.
- **Partners own** brand and program scope; they receive only the minimum operator privileges required for their cohort.

```mermaid
erDiagram
STUDENT {
string documentId
string email
string reservas_user_id
string reservas_cliente_id
string iwagranja_user_id
json entitlements_json
}
ACCESS_GRANT {
string codigo
string estado
datetime otorgado_at
datetime expira_at
datetime revocado_at
string recurso_documentId
string subject_key
}
ENROLLMENT {
string documentId
string estado
string estudiante_documentId
string programa_documentId
}
PRACTICAL_DELIVERY {
string documentId
string estudiante_documentId
string programa_slug
string marca_slug
string archivo_privado_ruta
boolean privacidad_publica
}
PRIVATE_FILE {
string ruta_privada
string sha256
string mime_type
string filename
}
STUDENT ||--o{ ACCESS_GRANT : "receives"
STUDENT ||--o{ ENROLLMENT : "enrolled_in"
STUDENT ||--o{ PRACTICAL_DELIVERY : "submits"
PRACTICAL_DELIVERY ||--|| PRIVATE_FILE : "references"
ACCESS_GRANT ||--o{ PRACTICAL_DELIVERY : "controls_access_to_resource_versions"
```

**Diagram sources**
- [portal-auth.ts:15-25](file://src/lib/portal-auth.ts#L15-L25)
- [kh-grant-core.mjs:218-308](file://src/lib/kh-grant-core.mjs#L218-L308)
- [archivo.ts:34-44](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L34-L44)
- [private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)

## Key Constraints & Boundaries

### Non-functional security requirements

- All private responses use `Cache-Control: private, no-store`.
- Responses include `X-Content-Type-Options: nosniff`.
- Nginx sets `X-Frame-Options: SAMEORIGIN`, XSS protection, referrer policy, permissions policy, HSTS, and a restrictive Content Security Policy.
- Private file reads reject traversal, absolute paths, backslashes, null bytes, symlinks, and files outside the configured base directory.
- Downloads compute and compare SHA-256 hashes.
- Session tokens are random, short-lived, and stored in Redis.
- SSO payloads are signed and protected against replay with a nonce.

### External integration boundaries

- Authentication, checkout, payments, orders, reservations, and refunds remain in the Hub reservation system.
- Training portal identity comes from SSO or magic link flows.
- Access Grants are activated through idempotent events from reservations, free enrollment, administrative scholarships, or controlled IWAGranja subscription flows.
- Partner governance access is derived from brand and program mappings, not from local user accounts.

### Business constraints

- Private materials never have public URLs.
- Direct URL sharing does not guarantee access; access is rechecked per request.
- Refunds and cancellations revoke access immediately.
- Progress, evidence, and certificates are preserved according to grant-computation rules.
- Portfolio visibility requires explicit learner consent.
- Operator access is scoped by brand or program and requires explicit review permission for evidence.
- Draft and withdrawn resource versions are not available to learners.

These commitments protect learners’ personal data, evidence, and portfolio choices, and they protect partners’ branded content and cohort boundaries. They are enforced by code, tests, and configuration rather than by process alone.