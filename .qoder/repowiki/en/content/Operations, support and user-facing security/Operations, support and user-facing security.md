# Operations, support and user-facing security

<cite>
**Referenced Files in This Document**
- [index.astro](file://src/pages/operacion/index.astro)
- [OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [auth.ts](file://src/lib/auth.ts)
- [login.ts](file://src/pages/api/operacion/login.ts)
- [logout.ts](file://src/pages/api/operacion/logout.ts)
- [sync-reservas.ts](file://src/pages/api/operacion/sync-reservas.ts)
- [subir-recurso.ts](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts)
- [subir-imagen.ts](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts)
- [private-storage.mjs](file://src/lib/private-storage.mjs)
- [downloads-acl.mjs](file://src/lib/downloads-acl.mjs)
- [evidencias-acl.mjs](file://src/lib/evidencias-acl.mjs)
- [operacion-help.mjs](file://src/lib/operacion-help.mjs)
- [HelpSectionCard.astro](file://src/components/HelpSectionCard.astro)
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md)
</cite>

## Product Overview

The editorial operations panel is the daily control center for the Iwage Formation Hub portal. It lets curriculum designers, content editors, marketing staff, field facilitators, academic secretaries and support operators create programs, edit lessons, publish cohorts, track attendance, review practical evidence, issue verifiable certificates and synchronize course capacity with the reservation system.

For users, the panel communicates three trust commitments:

- Private materials are never public. Student evidence files and protected downloads are stored under a private directory and served only after verified access.
- Access is verified per actor. Students can only see their own evidence; operators need explicit review permissions scoped to brands or programs.
- Data protection is enforced by design. Sessions expire, cookies are secure and HTTP-only, file paths are sanitized, uploads are whitelisted and size-limited, and sensitive synchronization endpoints require an additional token.

The panel is intentionally role-oriented. Each workflow stage shows which team owns it, what it achieves and where to go next. Contextual help is embedded directly in the interface so business and product teams can operate without developer assistance.

**Section sources**
- [index.astro:41-94](file://src/pages/operacion/index.astro#L41-L94)
- [index.astro:97-203](file://src/pages/operacion/index.astro#L97-L203)
- [operacion-help.mjs:1-20](file://src/lib/operacion-help.mjs#L1-L20)

## Core Business Flows

### Editorial creation and publication

A curriculum designer creates a program, defines its brand, category, pricing and certification rules, then builds modules and lessons. Lessons use a visual block builder that supports text, video, checklists, quizzes, downloadable resources and guided practice fields. When ready, the program is published to the marketplace catalog.

```mermaid
flowchart TD
Start["Curriculum Designer opens Catalog"] --> Create["Create Program in Draft"]
Create --> Master["Configure Master Card<br/>Brand, Price, Certification Rules"]
Master --> Curriculum["Build Modules and Lessons"]
Curriculum --> Blocks["Design Lesson Blocks Visually"]
Blocks --> Publish{"Ready for Public View?"}
Publish --> |No| Review["Preview as Operator"]
Review --> Blocks
Publish --> |Yes| Published["Published in Marketplace Catalog"]
```

**Diagram sources**
- [index.astro:41-62](file://src/pages/operacion/index.astro#L41-L62)
- [operacion-help.mjs:56-73](file://src/lib/operacion-help.mjs#L56-L73)
- [operacion-help.mjs:109-127](file://src/lib/operacion-help.mjs#L109-L127)

### Cohort scheduling and reservation synchronization

Marketing and sales manage editions and cohorts. Before paid workshops appear in checkout, the operator synchronizes available slots with the reservation system. The operation returns counts of synchronized slots, skipped free or non-presential courses and errors.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant Panel as "Operations Panel"
participant SyncAPI as "Sync Reservations API"
participant Reservation as "Reservation System"
Operator->>Panel : Click "Sync → Reservations"
Panel->>SyncAPI : POST with admin session cookie
SyncAPI->>SyncAPI : Validate admin session
SyncAPI->>SyncAPI : Compare sync token when configured
SyncAPI->>Reservation : Synchronize published programs and editions
Reservation-->>SyncAPI : Result summary
SyncAPI-->>Panel : Synced, skipped and error counts
Panel-->>Operator : Status message with results
```

**Diagram sources**
- [index.astro:170-198](file://src/pages/operacion/index.astro#L170-L198)
- [index.astro:211-225](file://src/pages/operacion/index.astro#L211-L225)
- [sync-reservas.ts:11-35](file://src/pages/api/operacion/sync-reservas.ts#L11-L35)

### Attendance, evidence review and certification

Field facilitators record in-person attendance using QR codes or manual enrollment codes. Academic secretaries and reviewers examine student submissions, approve them or request adjustments, and emit verifiable certificates once students meet the program’s progress, attendance and practical requirements.

```mermaid
flowchart TD
Enrollment["Student enrolled via payment, grant or scholarship"] --> Classroom["Student completes lessons and uploads evidence"]
Classroom --> Evidence["Evidence stored privately"]
Evidence --> Review["Operator reviews evidence"]
Review --> Decision{"Approved?"}
Decision --> |No| RequestAdjustment["Request adjustments"]
RequestAdjustment --> Classroom
Decision --> |Yes| Eligibility["Check progress, attendance and certificate rules"]
Eligibility --> Certificate["Emit verifiable certificate"]
Certificate --> Verification["Third-party verification page"]
```

**Diagram sources**
- [index.astro:73-93](file://src/pages/operacion/index.astro#L73-L93)
- [operacion-help.mjs:91-108](file://src/lib/operacion-help.mjs#L91-L108)
- [operacion-help.mjs:161-177](file://src/lib/operacion-help.mjs#L161-L177)

## Feature Module List

### Operational dashboard

The dashboard shows key operational metrics such as brands, programs, students, enrollments, practical submissions and inbox events. It also presents the five-stage workflow map and provides quick actions for creating courses, opening the resource studio, syncing reservations, checking attendance and reviewing evidence.

User value: one screen to understand current scale and jump to the right tool for each lifecycle stage.

Acceptance criteria:

- Metrics load gracefully even if backend queries fail.
- Workflow stages show owner roles and primary actions.
- Logout clears the operational session.

**Section sources**
- [index.astro:22-39](file://src/pages/operacion/index.astro#L22-L39)
- [index.astro:97-146](file://src/pages/operacion/index.astro#L97-L146)
- [index.astro:205-225](file://src/pages/operacion/index.astro#L205-L225)

### Left navigation by flow and role

The sidebar groups every operation into Creation, Pedagogical Editing, Promotion and Capacity, Tracking and Field, and Certification and Closure. Each item shows its role badge, active state and contextual hint. A collapsible layout keeps editing space available on small screens.

User value: predictable navigation aligned with real teams rather than technical modules.

Acceptance criteria:

- Active route highlights correctly.
- External links open safely in new tabs.
- Sidebar collapse state persists during the session.

**Section sources**
- [OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [OperacionSidebar.astro:240-354](file://src/components/OperacionSidebar.astro#L240-L354)
- [OperacionSidebar.astro:356-429](file://src/components/OperacionSidebar.astro#L356-L429)

### Course catalog and studio

The catalog lists all programs, including drafts and published items. From there, operators open the course studio to configure the master card, curriculum, editions and student grades. Markdown import converts existing scripts into modules, lessons and blocks without editing JSON manually.

User value: curriculum authors can build complete courses through guided UIs instead of database records.

Acceptance criteria:

- Drafts remain editable while hidden from the public catalog.
- Preview links allow operators to test lessons before publishing.
- Import validates structure before writing data.

**Section sources**
- [operacion-help.mjs:21-37](file://src/lib/operacion-help.mjs#L21-L37)
- [operacion-help.mjs:56-73](file://src/lib/operacion-help.mjs#L56-L73)

### Resource and mission studio

The resource studio manages versions, assets and relationships. Protected downloadable resources can be uploaded directly to private storage and linked to lessons. Images used in rich text are uploaded to Strapi media, while large or sensitive files go to the private volume.

User value: editorial teams keep public images separate from private learning assets.

Acceptance criteria:

- Private uploads validate extension, size and admin session.
- Returned metadata includes private path, size, MIME type and SHA-256 hash.
- Image uploads validate MIME or extension and size limit.

**Section sources**
- [subir-recurso.ts:35-93](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L93)
- [subir-imagen.ts:28-62](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L28-L62)

### Attendance and practical evidence

Attendance is recorded through QR scanning or manual code entry. Practical evidence is reviewed globally or per course. Approving evidence enables certificate eligibility; requesting adjustments allows resubmission.

User value: field staff can work offline-friendly and academically accurate without exposing student files.

Acceptance criteria:

- Attendance recording is idempotent.
- Evidence review requires either ownership or scoped operator permission.
- Feedback is captured and routed to downstream systems.

**Section sources**
- [operacion-help.mjs:128-143](file://src/lib/operacion-help.mjs#L128-L143)
- [operacion-help.mjs:161-177](file://src/lib/operacion-help.mjs#L161-L177)

### Enrollments, scholarships and certificates

Operators can manually enroll users, grant scholarships, audit HMAC inbox events and emit certificates in bulk. Bulk emission is idempotent and reports why eligible students still cannot receive a certificate.

User value: administrative workflows stay auditable and repeatable.

Acceptance criteria:

- Manual enrollments record their origin.
- Certificate emission does not duplicate existing records.
- Audit table exposes recent webhook events.

**Section sources**
- [operacion-help.mjs:144-160](file://src/lib/operacion-help.mjs#L144-L160)
- [operacion-help.mjs:583-598](file://src/lib/operacion-help.mjs#L583-L598)

### Contextual help

Every major section has a collapsible help card explaining how to use it, which variables matter and what tips apply. Tooltips and chips expose field definitions without leaving the page.

User value: training time decreases because guidance travels with the interface.

Acceptance criteria:

- Help content is keyed by section and field.
- Examples are shown when available.
- Variables render as hoverable chips.

**Section sources**
- [operacion-help.mjs:610-619](file://src/lib/operacion-help.mjs#L610-L619)
- [HelpSectionCard.astro:1-80](file://src/components/HelpSectionCard.astro#L1-L80)

## Data & State

### Operator session model

An operator session carries username, base role, editorial roles, allowed brands, allowed programs and whether the operator may review evidence. Roles include superadmin, revisor and operador. Sessions are stored in Redis with a 24-hour TTL and cleared on logout.

```mermaid
classDiagram
class OperatorSession {
+string username
+string role
+string[] editorialRoles
+string[] marcas
+string[] programas
+boolean canReviewEvidencias
}
class AuthLibrary {
+verifyOperatorCredentials(user, pass)
+createAdminSession(operator)
+getAdminSession(token)
+validateAdminSession(token)
+destroyAdminSession(token)
+adminSessionCookie(token)
+clearAdminCookie()
}
class LoginAPI {
+POST(request)
}
class LogoutAPI {
+POST(request)
}
LoginAPI --> AuthLibrary : "validates and creates session"
LogoutAPI --> AuthLibrary : "destroys session and clears cookie"
AuthLibrary --> OperatorSession : "returns"
```

**Diagram sources**
- [auth.ts:12-24](file://src/lib/auth.ts#L12-L24)
- [auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [auth.ts:147-209](file://src/lib/auth.ts#L147-L209)
- [login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)

### Private storage model

Private files are written under a configurable private directory. Paths are normalized, sanitized and validated against traversal attacks. Resources are organized by resource slug and semantic version; evidence files are organized by subject key and delivery identifier. Each write computes a SHA-256 hash and returns safe metadata.

```mermaid
flowchart TD
Upload["Admin upload request"] --> Validate["Validate session, size and extension"]
Validate --> Sanitize["Sanitize slug, version or subject key"]
Sanitize --> Resolve["Resolve target inside private directory"]
Resolve --> CheckTraversal{"Path escapes base?"}
CheckTraversal --> |Yes| Deny["Return 403 invalid path"]
CheckTraversal --> |No| Write["Write file with restricted mode"]
Write --> Hash["Compute SHA-256"]
Hash --> Return["Return private path and metadata"]
```

**Diagram sources**
- [private-storage.mjs:49-74](file://src/lib/private-storage.mjs#L49-L74)
- [private-storage.mjs:112-135](file://src/lib/private-storage.mjs#L112-L135)
- [private-storage.mjs:137-169](file://src/lib/private-storage.mjs#L137-L169)

### Download access control

Downloadable resources can require an active or completed enrollment. If a resource does not require enrollment, anyone can access it. This rule is applied at the access-control layer rather than only in the UI.

User-facing meaning: a student who has not paid or been granted access cannot download protected materials.

**Section sources**
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)

### Evidence access control

Evidence access checks first determine whether the requester is authenticated. A student can access only their own evidence, matched by document ID or subject key. An operator can access evidence only if they have review permission and belong to the relevant brand or program scope. Superadmins have broad review access; scoped reviewers are limited by configuration.

```mermaid
flowchart TD
Request["Evidence access request"] --> Authenticated{"Portal session or operator session?"}
Authenticated --> |No| Unauthenticated["Return 401 unauthenticated"]
Authenticated --> Owner{"Portal session matches owner?"}
Owner --> |Yes| AllowOwner["Allow as owner"]
Owner --> |No| Operator{"Operator session present?"}
Operator --> |No| NotOwner["Return 403 not owner"]
Operator --> ReviewPermission{"canReviewEvidencias enabled?"}
ReviewPermission --> |No| NoPermission["Return 403 operator without review permission"]
ReviewPermission --> |Yes| Scope{"Superadmin or scoped match?"}
Scope --> |Yes| AllowScoped["Allow as scoped reviewer"]
Scope --> |No| OutOfScope["Return 403 operator out of scope"]
```

**Diagram sources**
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)

### Ownership boundaries

- Students own their evidence and can view only their own files.
- Operators can review evidence only when explicitly permitted.
- Private resource paths are owned by the application and must never be guessed or shared publicly.
- Certificates are issued per eligible enrollment and can be verified by third parties.
- Operational sessions are tenant-scoped by configured brands and programs.

**Section sources**
- [evidencias-acl.mjs:3-19](file://src/lib/evidencias-acl.mjs#L3-L19)
- [evidencias-acl.mjs:51-73](file://src/lib/evidencias-acl.mjs#L51-L73)
- [auth.ts:45-102](file://src/lib/auth.ts#L45-L102)

## Key Constraints & Boundaries

### Authentication and session constraints

- Admin login requires both username and password.
- Invalid credentials return a generic authentication failure.
- Successful login sets a secure, HTTP-only cookie with a 24-hour expiration.
- Logout destroys the server-side session and clears the cookie.
- Session validation is required for dashboard access and protected APIs.

**Section sources**
- [login.ts:15-33](file://src/pages/api/operacion/login.ts#L15-L33)
- [auth.ts:6-11](file://src/lib/auth.ts#L6-L11)
- [auth.ts:130-145](file://src/lib/auth.ts#L130-L145)
- [auth.ts:187-209](file://src/lib/auth.ts#L187-L209)
- [logout.ts:8-19](file://src/pages/api/operacion/logout.ts#L8-L19)

### File upload constraints

- Private resource uploads accept a maximum of 15 MB.
- Allowed extensions include PDF, DXF, ZIP, XLSX, CSV, DOCX, TXT, common images and audio formats.
- Image uploads accept a maximum of 8 MB and restrict MIME types or extensions.
- Unauthorized requests are rejected before parsing form data.
- Errors return structured JSON responses rather than raw stack traces.

**Section sources**
- [subir-recurso.ts:5-20](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L5-L20)
- [subir-recurso.ts:35-63](file://src/pages/api/operacion/cursos/lecciones/subir-recurso.ts#L35-L63)
- [subir-imagen.ts:5-13](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L5-L13)
- [subir-imagen.ts:28-54](file://src/pages/api/operacion/cursos/lecciones/subir-imagen.ts#L28-L54)

### Private storage and path safety

- Path resolution rejects absolute paths, null bytes, backslashes and parent-directory traversal.
- Symbolic links are rejected.
- Final real paths must remain inside the resolved private base directory.
- Files are written with restrictive directory and file modes.
- Read operations verify existence, type and containment before returning content.

**Section sources**
- [private-storage.mjs:28-47](file://src/lib/private-storage.mjs#L28-L47)
- [private-storage.mjs:49-74](file://src/lib/private-storage.mjs#L49-L74)
- [private-storage.mjs:76-110](file://src/lib/private-storage.mjs#L76-L110)
- [private-storage.mjs:112-135](file://src/lib/private-storage.mjs#L112-L135)

### Synchronization boundary

The reservation synchronization endpoint accepts either a valid admin session or a matching `x-sync-token` header. When both are missing, the request is unauthorized. This protects batch synchronization from accidental or malicious browser calls.

**Section sources**
- [sync-reservas.ts:6-9](file://src/pages/api/operacion/sync-reservas.ts#L6-L9)
- [sync-reservas.ts:18-27](file://src/pages/api/operacion/sync-reservas.ts#L18-L27)

### Trust commitments visible to users

- Private materials never become public URLs. Protected assets are stored under a private directory and accessed only through controlled endpoints.
- Verified access is required. Students see only their own evidence; operators need review permission and brand or program scope.
- Data protection is enforced through session expiry, secure cookies, input sanitization, extension whitelisting, size limits and path traversal prevention.
- Certificates are verifiable by third parties, and enrollment status controls access to paid or protected resources.

These commitments are backed by the private storage implementation, evidence ACL, download ACL, operator session model and the architectural decision that reserves public uploads only for public covers while keeping deliverables private.

**Section sources**
- [ADR-003-almacenamiento-privado-y-descarga-segura-activos.md:1-18](file://docs/kh-00/adr/v1-kh00/ADR-003-almacenamiento-privado-y-descarga-segura-activos.md#L1-L18)
- [private-storage.mjs:1-5](file://src/lib/private-storage.mjs#L1-L5)
- [evidencias-acl.mjs:26-77](file://src/lib/evidencias-acl.mjs#L26-L77)
- [downloads-acl.mjs:1-5](file://src/lib/downloads-acl.mjs#L1-L5)
- [auth.ts:195-209](file://src/lib/auth.ts#L195-L209)