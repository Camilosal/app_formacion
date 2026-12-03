# Data protection and privacy commitments

<cite>
**Referenced Files in This Document**
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
- [auth.ts](file://src/lib/auth.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [kh-governance-audit.ts](file://src/lib/kh-governance-audit.ts)
- [security-headers.conf](file://nginx/security-headers.conf)
</cite>

## Product Overview

The Iwage training portal is a learning platform where learners discover programs, enroll through the Hub’s reservation system, complete practical missions, submit evidence, receive verifiable certificates, and manage their portfolio. Partners such as brands, institutions, and editorial teams operate cohorts, publish resources, review evidence, and license access at scale.

This document states the privacy and security commitments made to learners and partners in business terms. It explains what data is protected, who can see it, how access is granted and revoked, and how trust is verified by third parties. The goal is to make these commitments understandable for business, product, and end-user audiences while still pointing to the concrete controls that enforce them.

The core trust promises are:

- Learner identity and enrollment rights live in the Hub’s reservation system; the training portal does not create parallel user accounts or payment flows.
- Private learner materials, including course downloads and practice evidence, are never publicly linkable and are served only after verified permission.
- Portfolio visibility is governed by explicit learner consent.
- Certificates carry machine-verifiable integrity so employers, institutions, and auditors can confirm authenticity without contacting support.
- Operational access is role-scoped by brand and program, with audit records for governance-sensitive actions.
- Network traffic uses strong transport protections and restrictive browser security headers.

These commitments protect learners’ personal information, academic progress, and work products, while giving partners predictable, auditable control over their own brands, programs, and cohorts.

## Core Business Flows

### Enrollment and access grant flow

Learners do not create passwords or carts inside the training portal. Identity, checkout, reservations, refunds, and account pages remain in the Hub reservation application. When enrollment succeeds, the Hub activates an `AccessGrant` record that becomes the single source of truth for learning access. The portal consumes this entitlement through secure integration channels and creates the corresponding academic enrollment when required.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Reservas as "Hub Reservation System"
participant Formacion as "Training Portal"
participant Storage as "Private File Store"
Learner->>Reservas : "Enroll in program or resource"
Reservas-->>Formacion : "Idempotent enrollment event"
Formacion->>Formacion : "Create AccessGrant and enrollment"
Note over Formacion : "AccessGrant is the single source of learning rights"
Learner->>Formacion : "Open lesson or download material"
Formacion->>Formacion : "Check enrollment status"
Formacion->>Storage : "Serve private asset only if authorized"
Storage-->>Formacion : "File bytes with safe filename and MIME type"
Formacion-->>Learner : "Downloaded content"
```

**Diagram sources**
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md:7-17](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L7-L17)
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Private download flow

Course assets marked as private are stored outside public upload directories. Downloads go through a controlled endpoint that validates the current session, checks enrollment or grant status, prevents path traversal, and returns files with safe names and correct MIME types. If access is denied, no file contents are returned.

```mermaid
flowchart TD
Start["Download request"] --> Auth["Validate portal session"]
Auth --> SessionOk{"Session valid?"}
SessionOk --> |No| DenyAuth["Return 401"]
SessionOk --> |Yes| CheckEntitlement["Check enrollment or AccessGrant"]
CheckEntitlement --> Entitled{"Active or completed enrollment?"}
Entitled --> |No| DenyAccess["Return 403"]
Entitled --> |Yes| ResolvePath["Resolve private path safely"]
ResolvePath --> PathValid{"Path inside private directory?"}
PathValid --> |No| DenyPath["Return 403"]
PathValid --> |Yes| ReadFile["Read file from private store"]
ReadFile --> Sanitize["Sanitize filename and detect MIME type"]
Sanitize --> Return["Return file with private cache policy"]
DenyAuth --> End(["End"])
DenyAccess --> End
DenyPath --> End
Return --> End
```

**Diagram sources**
- [private-storage.mjs:49-109](file://src/lib/private-storage.mjs#L49-L109)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:8-17](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L8-L17)

### Evidence ownership and operator review flow

Practice evidence belongs to the learner who submitted it. Only that learner, or an authorized operator with the correct scope, may view the underlying file. Operators must have explicit review permission and must match the brand or program associated with the submission. Super administrators have broader review capability, but scoped reviewers are limited to their assigned brands and programs.

```mermaid
flowchart TD
Request["Evidence access request"] --> HasSession{"Portal or operator session?"}
HasSession --> |No| Unauthenticated["Return 401"]
HasSession --> |Portal| OwnerCheck["Compare owner student identity"]
OwnerCheck --> IsOwner{"Requester is owner?"}
IsOwner --> |Yes| AllowOwner["Allow owner access"]
IsOwner --> |No| OperatorCheck["Check operator permissions"]
HasSession --> |Operator| ReviewPermission{"Has review permission?"}
ReviewPermission --> |No| NoReview["Return 403"]
ReviewPermission --> |Yes| ScopeCheck{"Brand or program matches?"}
ScopeCheck --> |No| OutOfScope["Return 403"]
ScopeCheck --> |Yes| AllowReviewer["Allow scoped review"]
AllowOwner --> End(["End"])
AllowReviewer --> End
Unauthenticated --> End
NoReview --> End
OutOfScope --> End
```

**Diagram sources**
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [auth.ts:12-19](file://src/lib/auth.ts#L12-L19)

### Portfolio consent flow

Learners decide whether their evidence appears in their public portfolio. The consent update requires a valid portal session, validated student identity, and a permitted privacy decision. The change is persisted on the delivery record and emitted as a learning event so the action is traceable without exposing sensitive file contents.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Portal as "Learning Portal API"
participant Delivery as "Delivery Record"
participant XAPI as "Learning Event Stream"
Learner->>Portal : "Update evidence privacy and author alias"
Portal->>Portal : "Validate session and student identity"
Portal->>Delivery : "Apply allowed privacy patch"
Delivery-->>Portal : "Updated record"
Portal->>XAPI : "Emit consent action event"
XAPI-->>Portal : "Event recorded"
Portal-->>Learner : "Consent result"
```

**Diagram sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)

## Feature Module List

### Identity and enrollment boundary

The training portal delegates identity, password authentication, checkout, orders, availability, and reservations to the Hub reservation system. It receives enrollment events idempotently and creates a unified `AccessGrant` as the master right for accessing knowledge resources. Academic enrollment is created alongside the grant when a resource belongs to a learning program.

Business value:

- Learners keep one account and one purchase history across Hub services.
- Refunds and cancellations revoke access consistently because the grant is the single source of truth.
- Partners do not need to implement separate commerce logic for training access.

Acceptance criteria:

- The training portal does not maintain its own password-based user database or shopping cart.
- Enrollment changes arrive through the documented integration channel.
- A grant exists before private downloads or program access are allowed.

**Section sources**
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md:7-17](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L7-L17)

### Private storage and download control

Private binary assets are written under a dedicated private directory with sanitized filenames, unique identifiers, safe directory segments, and restricted file modes. Downloads are served only through a backend-controlled endpoint that rejects absolute paths, backslashes, null bytes, parent-directory traversal, symlinks, and non-file targets.

Business value:

- Learners’ downloaded materials and submissions cannot be guessed or shared by copying a URL.
- Revocation is immediate when access rights change.
- Content type and filename handling reduce browser security risks.

Acceptance criteria:

- Private resources are not stored in public upload folders.
- Every download validates session, entitlement, and path safety.
- Responses use private cache policies and safe content metadata.

**Section sources**
- [private-storage.mjs:23-109](file://src/lib/private-storage.mjs#L23-L109)
- [private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:8-17](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L8-L17)

### Evidence access control

Evidence access distinguishes three cases:

1. The owning learner accesses their own submission.
2. An operator with review permission accesses evidence within their brand or program scope.
3. All other requests are rejected.

Subject keys are derived from explicit subject identifiers, document identifiers, or numeric IDs, then sanitized into stable directory segments. This keeps file paths deterministic but not human-readable or guessable.

Business value:

- Learners retain exclusive ownership of their practice files.
- Reviewers see only what they are contractually allowed to review.
- Audits can distinguish owner access from operator review.

Acceptance criteria:

- Missing or invalid delivery records return not found.
- Unauthenticated requests return unauthorized.
- Operators without review permission or out-of-scope access return forbidden.

**Section sources**
- [evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

### Portfolio consent

Portfolio consent is a first-class learner decision. The consent endpoint validates the requester, verifies student identity, applies only permitted privacy updates, persists the change, and emits a learning event. Public aliases are optional and must be explicitly provided by the learner.

Business value:

- Learners control whether their work is visible to others.
- The system refuses invalid privacy values or mismatched identities.
- Consent changes are observable through learning events without exposing file contents.

Acceptance criteria:

- Requests without a portal session are rejected.
- Invalid JSON or missing fields return a client error.
- Identity resolution failures return forbidden rather than leaking information.
- Successful updates return the applied action and updated fields.

**Section sources**
- [consentimiento.ts:15-86](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L86)

### Verifiable certificates

Certificates include a generated verification code, issuer information, certified hours, and a QR code pointing to a verification URL. Integrity is computed from certificate code, normalized email, program title, issuance date, and a secret. Eligibility checks enforce progress, attendance, approved practical delivery, rubric thresholds, reflection requirements, and hour reconciliation rules when configured.

Business value:

- Employers and institutions can verify certificates independently.
- Certificates reflect actual learning outcomes, not just registration.
- Invalid combinations, such as downloadable-only content being treated as certificable, are rejected during eligibility evaluation.

Acceptance criteria:

- Certificate codes are generated deterministically from the supported alphabet.
- Integrity hashes combine all critical certificate fields.
- Eligibility returns clear missing reasons instead of ambiguous pass/fail results.
- PDF generation sanitizes text for standard fonts and includes verification instructions.

**Section sources**
- [certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### Operator authentication and session management

Operator sessions are issued after credential verification and stored as short-lived tokens. Sessions carry role, editorial roles, brand scope, program scope, and evidence-review permission. Cookies are HttpOnly, scoped to the application path, and marked Secure when the application URL uses HTTPS. Sessions expire after a fixed time and can be destroyed on logout.

Business value:

- Operational staff access is limited to their assigned brands and programs.
- Sensitive operations require explicit credentials and an active session.
- Default fallback behavior is conservative and auditable.

Acceptance criteria:

- Unknown operators return no session.
- Passwords are compared against stored hashes when available.
- Session creation stores a token with expiration.
- Session retrieval normalizes roles and scopes.
- Logout removes the stored session.

**Section sources**
- [auth.ts:6-24](file://src/lib/auth.ts#L6-L24)
- [auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [auth.ts:104-128](file://src/lib/auth.ts#L104-L128)
- [auth.ts:130-209](file://src/lib/auth.ts#L130-L209)

### Governance audit

Governance audit functions build structured payloads and persist editorial records. Querying audit logs filters by resource, brand, action, and operator scope, and enforces brand matching before returning entries. Audit logging is designed to fail open in non-strict mode unless explicitly configured otherwise.

Business value:

- Editors and operators can be held accountable for changes to published resources.
- Brand isolation remains enforced even when listing audit records.
- Compliance reviews can retrieve recent, paginated, sorted records.

Acceptance criteria:

- Audit payloads are built through a single builder function.
- Creation errors are reported without crashing the calling operation in non-strict mode.
- Listing respects operator brand and resource scope.
- Results are sorted by occurrence time and creation time.

**Section sources**
- [kh-governance-audit.ts:33-47](file://src/lib/kh-governance-audit.ts#L33-L47)
- [kh-governance-audit.ts:49-87](file://src/lib/kh-governance-audit.ts#L49-L87)

### Transport and browser security headers

The reverse proxy adds security headers that limit framing, prevent MIME sniffing, block cross-site scripting where possible, restrict referrer leakage, disable unnecessary device permissions, enforce HTTPS with HSTS preload, and define a strict content security policy.

Business value:

- Learners’ browsers are protected against common web attacks.
- Media and scripts load only from trusted origins.
- Frames and forms are restricted to same-origin or explicitly allowed partners.

Acceptance criteria:

- Clickjacking is prevented by same-origin framing.
- Content-Type sniffing is disabled.
- HTTPS is enforced with a long HSTS max age and preload.
- Content Security Policy limits default sources and explicitly allows only necessary external domains.

**Section sources**
- [security-headers.conf:1-8](file://nginx/security-headers.conf#L1-L8)

## Data & State

### Principal data subjects

| Subject | Role | Privacy expectation |
|---|---|---|
| Learner | Consumer of training content | Owns identity, enrollment rights, progress, evidence, portfolio consent, and certificates. |
| Operator | Editorial, reviewer, or administrator | Sees only configured brands, programs, and permitted actions. |
| Partner brand or institution | License holder or program owner | Controls cohort access and sees only scoped operational data. |
| Third-party verifier | Employer, auditor, or partner system | Can verify certificate authenticity without receiving private learner data. |

### Ownership boundaries

- **Identity and commerce:** owned by the Hub reservation system.
- **Access rights:** represented by `AccessGrant`, synchronized from the reservation system and used as the authoritative right for learning access.
- **Academic enrollment:** linked to grants when a resource belongs to a learning program.
- **Private assets:** stored under a private directory with sanitized names and resolved paths.
- **Evidence files:** stored under a per-subject and per-delivery path derived from sanitized identifiers.
- **Portfolio consent:** stored on the delivery record and accompanied by a learning event.
- **Certificates:** generated with integrity hash and verification URL.
- **Audit records:** stored as editorial records filtered by brand and resource scope.

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Enrolled : "Reservation webhook"
Enrolled --> Active : "AccessGrant activated"
Active --> Completed : "Program completion"
Active --> Revoked : "Refund or cancellation"
Completed --> Revoked : "Refund or cancellation"
Revoked --> [*] : "Access denied"
```

**Diagram sources**
- [ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md:7-17](file://docs/kh-00/adr/v1-kh00/ADR-002-concesion-acceso-y-matricula-sin-identidad-paralela.md#L7-L17)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:15-17](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L15-L17)

### Data minimization and separation

The design separates public course metadata from private learner data. Public catalogs, slug routes, and badge metadata are intended for discovery and verification. Private downloads, evidence files, operator sessions, and consent decisions are protected by authentication, authorization, path validation, and scoped queries.

## Key Constraints & Boundaries

### Non-functional privacy constraints

- Private files are never served directly from public upload directories.
- Download URLs cannot be reused without a valid session and entitlement.
- Path traversal, symlinks, absolute paths, and non-file targets are rejected.
- Filenames are sanitized and truncated to safe lengths.
- Operator sessions expire and can be destroyed.
- Cookies are HttpOnly and scoped to the application path.
- HTTPS is enforced with HSTS and preload.
- Content Security Policy restricts scripts, styles, images, frames, forms, and base URIs.
- Device permissions such as camera, microphone, and geolocation are disabled unless explicitly allowed.

### Integration boundaries

- Identity, checkout, reservations, and refunds stay in the Hub reservation system.
- The training portal consumes enrollment events idempotently.
- Access grants are the single source of learning rights.
- Verification endpoints expose only certificate verification data, not private learner records.
- Audit queries respect brand and resource scope.

### Business constraints

- Free acquisition, paid enrollment, scholarships, and institutional licenses all converge on the same access-grant model.
- Refunds immediately remove access to private content.
- Portfolio visibility requires explicit learner consent.
- Operators without review permission cannot access evidence.
- Scoped reviewers cannot access brands or programs outside their assignment.
- Certificates require eligible progress, attendance, approvals, rubric thresholds, and hour reconciliation when those rules apply.

### Risk summary

| Risk | Commitment | Control |
|---|---|---|
| Leaked private files | Never public | Private directory, ACL check, path validation |
| Shared or guessed download links | Single-use permission | Session + grant check per request |
| Unauthorized operator access | Role and brand scoping | Operator session, brand/program filters |
| Portfolio exposure without consent | Learner-owned visibility | Consent endpoint and validation |
| Fake certificates | Verifiable integrity | Hash, code, QR, verification URL |
| Cross-site attacks | Browser hardening | Security headers and CSP |
| Credential theft | Secure sessions | Hashed comparison, HttpOnly cookies, expiry |

These commitments are intended to be auditable, enforceable, and understandable to learners, partners, and compliance reviewers. They protect personal data, academic work, and commercial access while preserving verifiable proof of learning outcomes.