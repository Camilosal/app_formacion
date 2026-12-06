# Operations, support and user-facing security

<cite>
**Referenced Files in This Document**
- [src/pages/operacion/index.astro](file://src/pages/operacion/index.astro)
- [src/components/OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [src/lib/operacion-help.mjs](file://src/lib/operacion-help.mjs)
- [src/lib/auth.ts](file://src/lib/auth.ts)
- [src/pages/api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [src/pages/api/operacion/logout.ts](file://src/pages/api/operacion/logout.ts)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts)
- [src/pages/api/evidencias/[entregaId]/archivo.ts](file://src/pages/api/evidencias/[entregaId]/archivo.ts)
- [src/pages/api/assets/[assetKey]/download.ts](file://src/pages/api/assets/[assetKey]/download.ts)
- [src/lib/private-storage.mjs](file://src/lib/private-storage.mjs)
- [src/lib/evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [src/lib/downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [src/pages/api/operacion/cursos/lecciones/subir-recurso.ts](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts)
- [src/pages/api/operacion/cursos/lecciones/subir-imagen.ts](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts)
- [src/pages/api/integrations/reservas/booking-event.ts](file://src/pages/api/integrations/reservas/booking-event.ts)
- [src/lib/kh11-booking-saga.mjs](file://src/lib/kh11-booking-saga.mjs)
- [src/lib/hmac.mjs](file://src/lib/hmac.mjs)
- [src/lib/kh11-reservas-client.ts](file://src/lib/kh11-reservas-client.ts)
- [tests/private-storage.test.mjs](file://tests/private-storage.test.mjs)
</cite>

## Product Overview

The operations panel is the daily control center for the Formación Hub editorial and support teams. It lets curriculum designers create programs, authors build lessons with rich blocks, marketing schedule cohorts and sync seat capacity, field tutors record attendance and review practical evidence, and academic secretaries issue verifiable certificates and audit access events.

For learners, the product promises that private materials are never public: downloadable resources and student evidence files are served only through authenticated or operator endpoints, validated against active enrollment, grants, brand scope, or ownership. Certificates are publicly verifiable by code, while portfolio visibility remains governed by learner consent.

This document focuses on three user-facing concerns:

1. The editorial operations panel layout, workflow stages and help system.
2. Support flows for login, cohort synchronization, attendance, evidence review, certificate issuance and durable Reservas booking lifecycle updates.
3. Trust commitments visible to users: verified access, private storage, integrity checks, HMAC webhook authentication and data protection boundaries.

**Section sources**
- [src/pages/operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [src/lib/operacion-help.mjs:1-20](file://src/lib/operacion-help.mjs#L1-L20)

## Core Business Flows

### Editorial operations flow

The operations dashboard presents five lifecycle stages mapped to roles:

| Stage | Responsible role | Primary actions |
|---|---|---|
| Creation and structure | Curriculum design | Create programs, import Markdown, open the course studio and resource catalog. |
| Pedagogical editing | Author or content editor | Configure program metadata, modules, lessons and visual block layouts. |
| Promotion and seats | Marketing or sales | Manage editions and cohorts, synchronize availability with Reservas Hub, verify the public catalog. |
| Tracking and field support | Tutor or field facilitator | Record QR attendance, review practical submissions, monitor progress per student. |
| Certification and governance | Academic secretary or support | Grant manual enrollments or scholarships, emit verifiable certificates, audit HMAC inbox events and durable booking events. |

The dashboard also shows KPIs for brands, published programs, students, enrollments, practical submissions and inbox events. Superadmins can refresh an operational diagnostics view and trigger Qdrant reindexing.

```mermaid
flowchart TD
Start["Open /operacion"] --> AuthCheck["Validate admin session cookie"]
AuthCheck --> SessionValid{"Session valid?"}
SessionValid --> |No| RedirectLogin["Redirect to /operacion/login"]
SessionValid --> |Yes| LoadStats["Load brands, programs, students, enrollments, submissions, inbox counts"]
LoadStats --> Dashboard["Show KPIs, workflow stages and superadmin diagnostics"]
Dashboard --> ActionChoice{"Operator action"}
ActionChoice --> CourseStudio["Open course studio"]
ActionChoice --> Attendance["Open QR attendance"]
ActionChoice --> Submissions["Open practical submissions"]
ActionChoice --> SyncReservas["Sync Reservas Hub"]
ActionChoice --> Certificates["Manage enrollments and certificates"]
CourseStudio --> End["Edit curriculum and publish"]
Attendance --> End
Submissions --> End
SyncReservas --> End
Certificates --> End
```

**Diagram sources**
- [src/pages/operacion/index.astro:8-41](file://src/pages/operacion/index.astro#L8-L41)
- [src/pages/operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [src/pages/operacion/index.astro:152-176](file://src/pages/operacion/index.astro#L152-L176)

**Section sources**
- [src/pages/operacion/index.astro:8-41](file://src/pages/operacion/index.astro#L8-L41)
- [src/pages/operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [src/pages/operacion/index.astro:103-148](file://src/pages/operacion/index.astro#L103-L148)
- [src/pages/operacion/index.astro:178-230](file://src/pages/operacion/index.astro#L178-L230)

### Sidebar navigation flow

The left sidebar groups every operation by stage and role. It highlights the current path, supports collapse state persistence, provides inline help tooltips, and exposes global actions such as synchronizing Reservas Hub and logging out.

```mermaid
flowchart LR
Sidebar["OperacionSidebar"] --> Summary["Summary and Control"]
Sidebar --> Creation["Creation and Structure"]
Sidebar --> Editing["Pedagogical Editing"]
Sidebar --> Promotion["Promotion and Seats"]
Sidebar --> Tracking["Tracking and Field"]
Sidebar --> Certification["Certification and Closure"]
Creation --> Catalog["Course Catalog"]
Creation --> Resources["Resources and Missions"]
Creation --> NewCourse["+ New Course"]
Creation --> Curriculum["Curriculum Tree"]
Editing --> Metadata["Metadata and Category"]
Editing --> BlockBuilder["Block Builder"]
Promotion --> Editions["Editions and Cohorts"]
Promotion --> Sync["Sync → Reservas"]
Tracking --> Attendance["QR Attendance"]
Tracking --> Deliveries["Practical Deliveries"]
Tracking --> Community["Community and Mediation"]
Tracking --> Assistant["AI Copilot Assistant"]
Certification --> Enrollments["Enrollments and Certificates"]
Certification --> Governance["Editorial Governance"]
Certification --> Partners["Partners and Licenses"]
```

**Diagram sources**
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)

**Section sources**
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [src/components/OperacionSidebar.astro:240-354](file://src/components/OperacionSidebar.astro#L240-L354)
- [src/components/OperacionSidebar.astro:356-429](file://src/components/OperacionSidebar.astro#L356-L429)

### Login and session flow

Operators authenticate through a dedicated endpoint. On success, the server issues a Redis-backed session token and sets an HttpOnly cookie. Logout destroys the session and clears the cookie.

```mermaid
sequenceDiagram
participant Operator as "Operator Browser"
participant LoginAPI as "/api/operacion/login"
participant AuthLib as "auth.ts"
participant Redis as "Redis Session Store"
participant Panel as "/operacion"
Operator->>LoginAPI : POST user and password
LoginAPI->>AuthLib : verifyOperatorCredentials(user, pass)
AuthLib-->>LoginAPI : OperatorSession or null
alt Credentials valid
LoginAPI->>AuthLib : createAdminSession(operator)
AuthLib->>Redis : store token payload with TTL
AuthLib-->>LoginAPI : token
LoginAPI-->>Operator : ok + Set-Cookie
Operator->>Panel : GET /operacion
Panel->>AuthLib : getAdminSession(token)
AuthLib->>Redis : read session
Redis-->>AuthLib : OperatorSession
AuthLib-->>Panel : OperatorSession
Panel-->>Operator : Dashboard
else Credentials invalid
LoginAPI-->>Operator : 401 invalid credentials
end
```

**Diagram sources**
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [src/lib/auth.ts:147-185](file://src/lib/auth.ts#L147-L185)

**Section sources**
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [src/lib/auth.ts:147-185](file://src/lib/auth.ts#L147-L185)
- [src/pages/api/operacion/logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)

### Cohort synchronization flow

Marketing operators can synchronize paid or presential programs and their editions with the Reservas Hub. The dashboard and sidebar both expose this action, disable the button during execution, and display synced, skipped and error counts.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Dashboard as "Operations Dashboard"
participant Sidebar as "Sidebar"
participant API as "/api/operacion/sync-reservas"
participant Reservas as "Reservas Hub"
Operator->>Dashboard : Click "Sync → Reservas"
Dashboard->>API : POST sync request
API->>Reservas : Create or update offers and time slots
Reservas-->>API : Sync results
API-->>Dashboard : {synced, skipped, errors}
Dashboard-->>Operator : Status message
Operator->>Sidebar : Click "Sync → Reservas"
Sidebar->>API : POST sync request
API-->>Sidebar : {synced, skipped, errors}
Sidebar-->>Operator : Inline status message
```

**Diagram sources**
- [src/pages/operacion/index.astro:239-253](file://src/pages/operacion/index.astro#L239-L253)
- [src/components/OperacionSidebar.astro:400-422](file://src/components/OperacionSidebar.astro#L400-L422)

**Section sources**
- [src/pages/operacion/index.astro:239-253](file://src/pages/operacion/index.astro#L239-L253)
- [src/components/OperacionSidebar.astro:400-422](file://src/components/OperacionSidebar.astro#L400-L422)

### Durable Reservas booking event reception

Reservas sends durable lifecycle events over an HMAC-secured webhook. The Formación service validates the signature, enforces an allow-list of seven booking events, verifies monotonic versioning, prevents duplicate processing and applies idempotent ledger updates to the entitlement movement history.

Allowed events are:

| Event | Meaning | Ledger effect when an open commitment exists |
|---|---|---|
| `reserva.confirmada` | Beneficiary session confirmed | Converts a matching pending hold into a committed unit. |
| `reserva.reprogramada` | Session rescheduled | Updates Reservas correlation without changing entitlement balance. |
| `reserva.cancelada_beneficiario` | Beneficiary cancellation | Applies a restitución or penalización based on frozen notice policy. |
| `reserva.cancelada_especialista` | Specialist cancellation | Restitutes the held unit automatically. |
| `reserva.no_show` | Registered no-show | Penalizes the held unit. |
| `reserva.prestada` | Session delivered | Consumes one unit. |
| `reserva.sustituida` | Specialist substitution | Optionally updates the assigned specialist projection. |

```mermaid
flowchart TD
Webhook["POST /api/integrations/reservas/booking-event"] --> ReadBody["Read raw body and URL"]
ReadBody --> VerifyHMAC["verifyCanonicalRequest using FORMACION_RESERVAS_HMAC_SECRET"]
VerifyHMAC --> Valid{"Signature, timestamp and headers valid?"}
Valid --> |No| Unauthorized["Return 401 unauthorized"]
Valid --> |Yes| ParseJSON["Parse JSON payload"]
ParseJSON --> ValidateFields["Validate eventId, eventType, reservationCodigo, derechoId, beneficiarioSubjectKey, versionMonotonica >= 1"]
ValidateFields --> Allowed{"eventType in allowed set?"}
Allowed --> |No| InvalidPayload["Return 400 invalid_booking_event_payload"]
Allowed --> |Yes| FetchEntitlement["Fetch derechos-acompanamiento with movimientos"]
FetchEntitlement --> Found{"Entitlement found?"}
Found --> |No| NotFound["Return 404 entitlement_not_found"]
Found --> |Yes| MatchBeneficiary{"beneficiario_subject_key matches?"}
MatchBeneficiary --> |No| Mismatch["Return 403 beneficiary_entitlement_mismatch"]
MatchBeneficiary --> |Yes| Idempotency{"Already processed or existing operacion_id?"}
Idempotency --> |Yes| Duplicate["Return ok with duplicate flag"]
Idempotency --> |No| Monotonic{"validateMonotonicBookingEvent accepts version?"}
Monotonic --> |No| OutOfOrder["Return ignoredOutOfOrder with reviewRequired"]
Monotonic --> |Yes| Dispatch{"Dispatch by eventType"}
Dispatch --> Confirmada["reserva.confirmada: commit pending hold"]
Dispatch --> CanceladaEspecialista["reserva.cancelada_especialista: restituir"]
Dispatch --> NoShow["reserva.no_show: penalizar"]
Dispatch --> CanceladaBeneficiario["reserva.cancelada_beneficiario: evaluateCancellationPolicy"]
Dispatch --> Prestada["reserva.prestada: consumir"]
Dispatch --> Sustituida["reserva.sustituida: update specialist projection"]
Confirmada --> Persist["Persist processed_booking_events and booking_versions"]
CanceladaEspecialista --> Persist
NoShow --> Persist
CanceladaBeneficiario --> Persist
Prestada --> Persist
Sustituida --> Persist
Persist --> OptionalExpediente["Optionally patch expediente_acompanamiento projection"]
OptionalExpendiente --> Success["Return ok, eventId, nextVersion and ledgerOutcome"]
```

**Diagram sources**
- [src/pages/api/integrations/reservas/booking-event.ts:8-16](file://src/pages/api/integrations/reservas/booking-event.ts#L8-L16)
- [src/pages/api/integrations/reservas/booking-event.ts:39-75](file://src/pages/api/integrations/reservas/booking-event.ts#L39-L75)
- [src/pages/api/integrations/reservas/booking-event.ts:77-126](file://src/pages/api/integrations/reservas/booking-event.ts#L77-L126)
- [src/pages/api/integrations/reservas/booking-event.ts:128-225](file://src/pages/api/integrations/reservas/booking-event.ts#L128-L225)
- [src/pages/api/integrations/reservas/booking-event.ts:227-282](file://src/pages/api/integrations/reservas/booking-event.ts#L227-L282)
- [src/lib/kh11-booking-saga.mjs:216-260](file://src/lib/kh11-booking-saga.mjs#L216-L260)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

**Section sources**
- [src/pages/api/integrations/reservas/booking-event.ts:8-16](file://src/pages/api/integrations/reservas/booking-event.ts#L8-L16)
- [src/pages/api/integrations/reservas/booking-event.ts:39-75](file://src/pages/api/integrations/reservas/booking-event.ts#L39-L75)
- [src/pages/api/integrations/reservas/booking-event.ts:77-126](file://src/pages/api/integrations/reservas/booking-event.ts#L77-L126)
- [src/pages/api/integrations/reservas/booking-event.ts:128-225](file://src/pages/api/integrations/reservas/booking-event.ts#L128-L225)
- [src/pages/api/integrations/reservas/booking-event.ts:227-282](file://src/pages/api/integrations/reservas/booking-event.ts#L227-L282)
- [src/lib/kh11-booking-saga.mjs:216-260](file://src/lib/kh11-booking-saga.mjs#L216-L260)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Private download flow

Downloadable lesson resources and knowledge assets are never served from public file paths. Every download route validates authentication, enrollment or grant status, resolves a safe private path, reads the file from the protected directory and returns it with restrictive cache headers.

```mermaid
flowchart TD
Request["GET /api/descargas/[leccionId]/[bloqueIndex]"] --> ValidateParams["Validate lesson ID and block index"]
ValidateParams --> FetchLesson["Fetch published lesson; allow draft for operators"]
FetchLesson --> CheckBlock{"Is block a downloadable resource?"}
CheckBlock --> |No| NotFound["Return 404"]
CheckBlock --> |Yes| ResolveAccess["Resolve portal session and operator session"]
ResolveAccess --> LegacyOrGrant{"Legacy resource or AccessGrant asset?"}
LegacyOrGrant --> |AccessGrant| EvaluateGrant["Evaluate asset download access"]
EvaluateGrant --> GrantAllowed{"Grant allowed?"}
GrantAllowed --> |No| Deny["Return 401 or 403"]
GrantAllowed --> |Yes| ReadPrivate["Read private file safely"]
LegacyOrGrant --> |Legacy| CheckMatricula["Check active or completed enrollment"]
CheckMatricula --> MatriculaAllowed{"Active enrollment?"}
MatriculaAllowed --> |No| Deny
MatriculaAllowed --> |Yes| ReadPrivate
ReadPrivate --> Integrity{"SHA-256 matches stored hash?"}
Integrity --> |No| IntegrityError["Return integrity error"]
Integrity --> |Yes| Serve["Serve attachment with private cache headers"]
```

**Diagram sources**
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:14-115](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L115)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:117-173](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L117-L173)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

**Section sources**
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:14-115](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L14-L115)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:117-173](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L117-L173)
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)

### Evidence access flow

Student evidence files are private by default. Only the owning student or an authorized operator may access them. Operators must have explicit permission to review evidence and must match the brand or program scope unless they are a superadmin.

```mermaid
flowchart TD
Request["GET /api/evidencias/[entregaId]/archivo"] --> ValidateID["Validate entrega ID"]
ValidateID --> Sessions["Load portal session and operator session"]
Sessions --> BothMissing{"Both missing?"}
BothMissing --> |Yes| Unauthenticated["Return 401"]
BothMissing --> |No| FetchEntrega["Fetch delivery with matricula and archivo"]
FetchEntrega --> Found{"Delivery found?"}
Found --> |No| NotFound["Return 404"]
Found --> |Yes| ACL["Run canAccessEvidencia"]
ACL --> Owner{"Portal owner match?"}
Owner --> |Yes| Allowed["Allow access"]
Owner --> |No| OperatorCheck{"Operator session present?"}
OperatorCheck --> |No| NotOwner["Return 403 not_owner"]
OperatorCheck --> |Yes| ReviewPerm{"canReviewEvidencias true?"}
ReviewPerm --> |No| NoPermission["Return 403 without review permission"]
ReviewPerm --> |Yes| Scope{"Superadmin or scoped by marca/programa?"}
Scope --> |Yes| Allowed
Scope --> |No| OutOfScope["Return 403 out of scope"]
Allowed --> ReadFile["Read private file safely"]
ReadFile --> Serve["Serve attachment with private cache headers"]
```

**Diagram sources**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-60](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L60)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

**Section sources**
- [src/pages/api/evidencias/[entregaId]/archivo.ts:11-60](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L11-L60)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

### Asset download flow

Knowledge assets identified by `assetKey` follow the same trust model: the asset is resolved, access is evaluated against grants and operator brand scope, the private file is read safely, and SHA-256 integrity is verified before serving.

```mermaid
sequenceDiagram
participant Client as "Client"
participant AssetAPI as "/api/assets/[assetKey]/download"
participant Strapi as "Strapi activos-conocimiento"
participant Grants as "concesiones-acceso"
participant Storage as "Private Storage"
Client->>AssetAPI : GET assetKey
AssetAPI->>Strapi : Fetch activo with version and recurso
Strapi-->>AssetAPI : Activo metadata
AssetAPI->>Grants : Query grants for subject or estudiante
Grants-->>AssetAPI : Grant records
AssetAPI->>AssetAPI : evaluateAssetDownloadAccess
alt Access denied
AssetAPI-->>Client : JSON error with code
else Access allowed
AssetAPI->>Storage : readPrivateFileSafe(ruta_privada)
Storage-->>AssetAPI : Buffer, MIME, size
AssetAPI->>AssetAPI : Verify SHA-256
AssetAPI-->>Client : File attachment with ETag
end
```

**Diagram sources**
- [src/pages/api/assets/[assetKey]/download.ts:10-96](file://src/pages/api/assets/[assetKey]/download.ts#L10-L96)
- [src/pages/api/assets/[assetKey]/download.ts:98-128](file://src/pages/api/assets/[assetKey]/download.ts#L98-L128)

**Section sources**
- [src/pages/api/assets/[assetKey]/download.ts:10-96](file://src/pages/api/assets/[assetKey]/download.ts#L10-L96)
- [src/pages/api/assets/[assetKey]/download.ts:98-128](file://src/pages/api/assets/[assetKey]/download.ts#L98-L128)

## Feature Module List

### Operations dashboard

The dashboard authenticates the operator, loads six KPIs, renders workflow stages and exposes superadmin diagnostics. It also includes logout, cohort synchronization and Qdrant reindexing controls.

| Responsibility | User value | Acceptance criteria |
|---|---|---|
| Show KPIs for brands, programs, students, enrollments, submissions and inbox events | Quick operational awareness | Counts load gracefully even if one source fails. |
| Render workflow stages by role | Clear next action per team | Each stage links to its primary tool. |
| Provide superadmin diagnostics | Detect platform, third-party and configuration issues | Diagnostics refresh on demand and show degraded states. |
| Expose logout and sync buttons | Safe session handling and batch operations | Logout clears the session; sync reports synced, skipped and error counts. |

**Section sources**
- [src/pages/operacion/index.astro:8-41](file://src/pages/operacion/index.astro#L8-L41)
- [src/pages/operacion/index.astro:103-148](file://src/pages/operacion/index.astro#L103-L148)
- [src/pages/operacion/index.astro:152-176](file://src/pages/operacion/index.astro#L152-L176)
- [src/pages/operacion/index.astro:233-345](file://src/pages/operacion/index.astro#L233-L345)

### Sidebar navigation

The sidebar organizes operations into summary, creation, editing, promotion, tracking and certification blocks. It highlights the active page, supports collapsible state, and attaches contextual help attributes.

| Responsibility | User value | Acceptance criteria |
|---|---|---|
| Group actions by lifecycle stage and role | Predictable navigation | Active item reflects current path and tab parameters. |
| Provide global sync and logout actions | Consistent behavior across pages | Sync updates inline status; logout redirects to login. |
| Persist collapsed state | Usability on small screens | Collapse preference survives reload via local storage. |

**Section sources**
- [src/components/OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [src/components/OperacionSidebar.astro:240-354](file://src/components/OperacionSidebar.astro#L240-L354)
- [src/components/OperacionSidebar.astro:356-429](file://src/components/OperacionSidebar.astro#L356-L429)

### Help system

Help text is centralized and attached to UI elements through `helpAttrs`. It explains panels, fields, variables and workflows without exposing implementation details.

| Responsibility | User value | Acceptance criteria |
|---|---|---|
| Provide section summaries and steps | Self-service guidance | Each section has title, summary, steps and optional tips. |
| Explain fields and variables | Accurate configuration | Variables include names, descriptions and examples where relevant. |
| Attach help metadata to components | Contextual tooltips | Components receive `data-help-title`, `data-help-text` and optional example attributes. |

**Section sources**
- [src/lib/operacion-help.mjs:1-20](file://src/lib/operacion-help.mjs#L1-L20)
- [src/lib/operacion-help.mjs:180-223](file://src/lib/operacion-help.mjs#L180-L223)
- [src/lib/operacion-help.mjs:610-618](file://src/lib/operacion-help.mjs#L610-L618)

### Private file storage

Private storage sanitizes filenames and segments, rejects traversal attempts and symlinks, computes SHA-256 hashes, detects MIME types and writes files under controlled directories.

| Responsibility | User value | Acceptance criteria |
|---|---|---|
| Sanitize input paths and filenames | Prevent path traversal | Invalid, absolute, backslash, null-byte or parent-directory paths return 403. |
| Resolve real paths | Prevent symlink escapes | Symlinks outside the base directory are rejected. |
| Compute SHA-256 on write | File integrity baseline | Saved objects include `rutaPrivada`, `sha256`, `sizeBytes` and `mimeType`. |
| Detect MIME by extension | Correct download type | Unknown extensions fall back to `application/octet-stream`. |

**Section sources**
- [src/lib/private-storage.mjs:23-47](file://src/lib/private-storage.mjs#L23-47)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/lib/private-storage.mjs:112-169](file://src/lib/private-storage.mjs#L112-L169)
- [tests/private-storage.test.mjs:13-68](file://tests/private-storage.test.mjs#L13-L68)

### Resource upload endpoints

Editors upload large resources to private storage and images to Strapi. Both endpoints require a valid admin session, validate size and format, and return structured results.

| Responsibility | User value | Acceptance criteria |
|---|---|---|
| Upload lesson resources | Store PDFs, DXF, ZIP, spreadsheets, documents, text, images and audio | Maximum 15 MB; extension whitelist enforced. |
| Upload lesson images | Add media to rich content | Maximum 8 MB; image MIME and extension whitelist enforced. |
| Require admin session | Restrict uploads to operators | Unauthorized requests return 401. |

**Section sources**
- [src/pages/api/operacion/cursos/lecciones/subir-recurso.ts:35-93](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L93)
- [src/pages/api/operacion/cursos/lecciones/subir-imagen.ts:28-62](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L28-L62)

### Durable Reservas webhook receiver

The `/api/integrations/reservas/booking-event` endpoint is the durable integration boundary between Reservas and the Formación entitlement ledger. It is not an operator-facing page; it is an internal service-to-service channel secured by HMAC and guarded by strict payload validation.

| Responsibility | User value | Acceptance criteria |
|---|---|---|
| Authenticate webhook origin | Prevent replay or spoofed booking events | Rejects missing or expired timestamps, wrong signatures and unknown secrets. |
| Allow only known lifecycle events | Limit side effects to approved booking transitions | Rejects any `eventType` outside the seven supported values. |
| Enforce monotonic versions | Avoid regressions from reordered or retried events | Returns `ignoredOutOfOrder` and `reviewRequired` instead of mutating state. |
| Deduplicate events | Guarantee exactly-once ledger semantics | Reuses `processed_booking_events` and existing `operacion_id` movements. |
| Apply cancellation policy | Honor frozen notice windows | Uses `evaluateCancellationPolicy` for beneficiary cancellations. |
| Update pedagogical projections | Keep expedientes consistent | Patches `estado_prestacion`, consumption flags and specialist assignment when applicable. |

**Section sources**
- [src/pages/api/integrations/reservas/booking-event.ts:8-16](file://src/pages/api/integrations/reservas/booking-event.ts#L8-L16)
- [src/pages/api/integrations/reservas/booking-event.ts:39-75](file://src/pages/api/integrations/reservas/booking-event.ts#L39-L75)
- [src/pages/api/integrations/reservas/booking-event.ts:77-126](file://src/pages/api/integrations/reservas/booking-event.ts#L77-L126)
- [src/pages/api/integrations/reservas/booking-event.ts:128-225](file://src/pages/api/integrations/reservas/booking-event.ts#L128-L225)
- [src/pages/api/integrations/reservas/booking-event.ts:227-282](file://src/pages/api/integrations/reservas/booking-event.ts#L227-L282)
- [src/lib/kh11-booking-saga.mjs:216-260](file://src/lib/kh11-booking-saga.mjs#L216-L260)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

## Data & State

### Operator session model

The operator session carries username, role, editorial roles, brand scope, program scope and evidence-review permission. Sessions are stored in Redis with a 24-hour TTL and accessed through cookies.

| Field | Meaning | Security impact |
|---|---|---|
| `username` | Operator identity | Used for auditing and defaults when tokens are malformed. |
| `role` | `superadmin`, `revisor` or `operador` | Controls broad capabilities and default evidence-review permission. |
| `editorialRoles` | Normalized editorial permissions | Derives effective role when no explicit role is set. |
| `marcas` | Allowed brand slugs | Limits operator access to specific brands. |
| `programas` | Allowed program slugs | Limits operator access to specific programs. |
| `canReviewEvidencias` | Explicit evidence-review flag | Required before brand or program scoping applies. |

**Section sources**
- [src/lib/auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [src/lib/auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/auth.ts:147-185](file://src/lib/auth.ts#L147-L185)
- [src/lib/auth.ts:195-208](file://src/lib/auth.ts#L195-L208)

### Enrollment and grant state

Downloads check either legacy enrollment state or an AccessGrant record. For migrated resources, revoked, expired or suspended grants cannot be bypassed by legacy enrollment logic.

| State | Effect on downloads |
|---|---|
| `activa` | Allows downloads when required. |
| `completada` | Allows downloads when required. |
| Any other state or missing grant | Returns 403 or 401 depending on authentication. |

**Section sources**
- [src/lib/downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:131-168](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L131-L168)

### Evidence ownership and operator scope

Evidence access distinguishes three actors:

| Actor | Condition | Result |
|---|---|---|
| Student owner | Portal session matches delivery owner by document ID or subject key | Allowed. |
| Superadmin operator | Has `canReviewEvidencias` | Allowed. |
| Scoped operator | Has `canReviewEvidencias` and matches brand or program slug | Allowed. |
| Other operator | Missing review permission or out of scope | Denied. |
| Anonymous caller | No portal or operator session | Denied. |

**Section sources**
- [src/lib/evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)

### Private file path ownership

Private files are written under deterministic but randomized subdirectories:

| Write function | Directory pattern | Purpose |
|---|---|---|
| `writePrivateResourceFile` | `recursos/<recursoSlug>/<semver>/<uuid>-<sanitizedName>` | Lesson and knowledge resources. |
| `writePrivateEvidenciaFile` | `evidencias/<subjectKey>/<entregaId>/<uuid>-<sanitizedName>` | Student practice evidence. |

**Section sources**
- [src/lib/private-storage.mjs:112-135](file://src/lib/private-storage.mjs#L112-L135)
- [src/lib/private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)

### Entitlement booking event state

Durable booking events are recorded inside the entitlement’s frozen conditions. Two maps protect idempotency and ordering:

| Field | Location | Purpose |
|---|---|---|
| `processed_booking_events` | `condiciones_congeladas_json.processed_booking_events` | Maps `eventId` to processed metadata so repeated webhooks do not mutate the ledger twice. |
| `booking_versions` | `condiciones_congeladas_json.booking_versions` | Tracks the highest accepted monotonic version per `reservationCodigo`. |
| `movimientos` | `derecho.movimientos` | Stores each consumed, committed, restituted or penalized unit with `operacion_id`, `reserva_ref` and `metadata_json`. |

The endpoint treats an already processed event or an existing movement with the same `evt_<eventId>` operation identifier as a successful duplicate. Out-of-order events are acknowledged but marked `ignoredOutOfOrder` and `reviewRequired` instead of being silently applied.

**Section sources**
- [src/pages/api/integrations/reservas/booking-event.ts:93-126](file://src/pages/api/integrations/reservas/booking-event.ts#L93-L126)
- [src/pages/api/integrations/reservas/booking-event.ts:213-225](file://src/pages/api/integrations/reservas/booking-event.ts#L213-L225)
- [src/lib/kh11-booking-saga.mjs:242-260](file://src/lib/kh11-booking-saga.mjs#L242-L260)

## Key Constraints & Boundaries

### Authentication and authorization boundaries

- The operations panel requires a valid admin session cookie.
- Login validates operator credentials and stores a short-lived Redis session.
- Logout destroys the session and clears the cookie.
- Download endpoints accept both portal sessions and operator sessions, but enforce different rules.
- Evidence endpoints require either ownership or scoped operator review permission.
- The Reservas webhook endpoint requires a valid HMAC signature, fresh timestamp and matching `FORMACION_RESERVAS_HMAC_SECRET`.

**Section sources**
- [src/pages/operacion/index.astro:8-12](file://src/pages/operacion/index.astro#L8-L12)
- [src/pages/api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [src/pages/api/operacion/logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)
- [src/lib/auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [src/pages/api/integrations/reservas/booking-event.ts:42-54](file://src/pages/api/integrations/reservas/booking-event.ts#L42-L54)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)

### Private material boundary

Private materials are never exposed through public URLs. All private files are served through API routes that:

1. Validate authentication or operator scope.
2. Resolve a sanitized relative path.
3. Reject traversal, symlinks and out-of-root targets.
4. Return `private, no-store` cache headers.
5. Include `X-Content-Type-Options: nosniff`.
6. Optionally verify SHA-256 integrity.

**Section sources**
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:96-114](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L96-L114)
- [src/pages/api/descargas/[leccionId]/[bloqueIndex].ts:175-194](file://src/pages/api/descargas/[leccionId]/[bloqueIndex].ts#L175-L194)
- [src/pages/api/evidencias/[entregaId]/archivo.ts:62-80](file://src/pages/api/evidencias/[entregaId]/archivo.ts#L62-L80)
- [src/pages/api/assets/[assetKey]/download.ts:98-128](file://src/pages/api/assets/[assetKey]/download.ts#L98-L128)

### Webhook and durable event boundary

The Reservas webhook is a service-to-service channel, not a browser endpoint. Its trust boundary is defined by:

- A shared `FORMACION_RESERVAS_HMAC_SECRET`.
- Canonical signing over method, path, query and raw body.
- Timestamp skew validation.
- Timing-safe signature comparison.
- Strict allow-list of seven booking lifecycle events.
- Mandatory monotonic versioning per reservation.
- Idempotent deduplication by event identifier and movement operation identifier.
- Frozen cancellation policy evaluation.
- Audit entries recorded through `buildExpedienteAuditEntry`.

**Section sources**
- [src/pages/api/integrations/reservas/booking-event.ts:42-54](file://src/pages/api/integrations/reservas/booking-event.ts#L42-L54)
- [src/pages/api/integrations/reservas/booking-event.ts:63-75](file://src/pages/api/integrations/reservas/booking-event.ts#L63-L75)
- [src/pages/api/integrations/reservas/booking-event.ts:104-126](file://src/pages/api/integrations/reservas/booking-event.ts#L104-L126)
- [src/pages/api/integrations/reservas/booking-event.ts:181-193](file://src/pages/api/integrations/reservas/booking-event.ts#L181-L193)
- [src/pages/api/integrations/reservas/booking-event.ts:257-268](file://src/pages/api/integrations/reservas/booking-event.ts#L257-L268)
- [src/lib/hmac.mjs:10-56](file://src/lib/hmac.mjs#L10-L56)
- [src/lib/kh11-booking-saga.mjs:216-260](file://src/lib/kh11-booking-saga.mjs#L216-L260)

### Data protection commitments

| Commitment | Implementation boundary |
|---|---|
| Private materials never public | Downloads and evidence access go through authenticated API endpoints. |
| Verified access | Portal sessions, operator sessions, enrollment state, AccessGrant records and brand/program scopes are checked. |
| File integrity | SHA-256 is computed on write and verified on selected downloads. |
| Path safety | Input sanitization, root containment and symlink rejection protect the private directory. |
| Limited operator scope | Operators can be restricted by brand, program and explicit evidence-review permission. |
| Session hygiene | Admin sessions use HttpOnly cookies, Redis storage and a 24-hour TTL. |
| Durable webhook authenticity | HMAC canonical signing, timestamp skew limits and timing-safe comparison protect booking events. |
| Exactly-once ledger updates | Processed event identifiers and monotonic reservation versions prevent duplicate or regressive mutations. |
| Policy-bound cancellations | Frozen `min_notice_hours` determine whether beneficiary cancellations restitute or penalize. |
| Auditable projections | Booking events append structured audit entries to related expedientes when available. |

**Section sources**
- [src/lib/auth.ts:6-10](file://src/lib/auth.ts#L6-L10)
- [src/lib/auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [src/lib/auth.ts:187-208](file://src/lib/auth.ts#L187-L208)
- [src/lib/private-storage.mjs:28-47](file://src/lib/private-storage.mjs#L28-L47)
- [src/lib/private-storage.mjs:49-110](file://src/lib/private-storage.mjs#L49-L110)
- [src/lib/evidencias-acl.mjs:26-76](file://src/lib/evidencias-acl.mjs#L26-L76)
- [src/pages/api/assets/[assetKey]/download.ts:107-111](file://src/pages/api/assets/[assetKey]/download.ts#L107-L111)
- [src/pages/api/integrations/reservas/booking-event.ts:42-54](file://src/pages/api/integrations/reservas/booking-event.ts#L42-L54)
- [src/pages/api/integrations/reservas/booking-event.ts:104-126](file://src/pages/api/integrations/reservas/booking-event.ts#L104-L126)
- [src/pages/api/integrations/reservas/booking-event.ts:181-193](file://src/pages/api/integrations/reservas/booking-event.ts#L181-L193)
- [src/pages/api/integrations/reservas/booking-event.ts:257-268](file://src/pages/api/integrations/reservas/booking-event.ts#L257-L268)
- [src/lib/hmac.mjs:21-56](file://src/lib/hmac.mjs#L21-L56)
- [src/lib/kh11-booking-saga.mjs:216-260](file://src/lib/kh11-booking-saga.mjs#L216-L260)