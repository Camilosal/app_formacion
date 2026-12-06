# User roles and experiences

<cite>
**Referenced Files in This Document**
- [auth.ts](file://src/lib/auth.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [kh-governance-core.mjs](file://src/lib/kh-governance-core.mjs)
- [roles-reflejo.ts](file://src/lib/roles-reflejo.ts)
- [sync-reservas.ts](file://src/pages/api/operacion/sync-reservas.ts)
- [PortalLayout.astro](file://src/components/PortalLayout.astro)
- [ShellFrame.astro](file://src/components/shells/ShellFrame.astro)
- [PublicShell.astro](file://src/components/shells/PublicShell.astro)
- [AuthShell.astro](file://src/components/shells/AuthShell.astro)
- [LearningShell.astro](file://src/components/shells/LearningShell.astro)
- [OperationsShell.astro](file://src/components/shells/OperationsShell.astro)
- [Button.astro](file://src/components/ui/Button.astro)
- [Alert.astro](file://src/components/ui/Alert.astro)
- [Container.astro](file://src/components/ui/Container.astro)
- [Field.astro](file://src/components/ui/Field.astro)
- [Hero.astro](file://src/components/ui/Hero.astro)
- [Icon.astro](file://src/components/ui/Icon.astro)
- [tokens.css](file://src/styles/tokens.css)
- [tema-contraste.mjs](file://src/lib/tema-contraste.mjs)
- [operacion/index.astro](file://src/pages/operacion/index.astro)
- [OperacionSidebar.astro](file://src/components/OperacionSidebar.astro)
- [explorar.astro](file://src/pages/explorar.astro)
- [mi-aprendizaje/index.astro](file://src/pages/mi-aprendizaje/index.astro)
- [comunidad/index.astro](file://src/pages/comunidad/index.astro)
- [api/operacion/login.ts](file://src/pages/api/operacion/login.ts)
- [api/auth/magic-request.ts](file://src/pages/api/auth/magic-request.ts)
</cite>

## Product Overview

The Formación Hub is the public learning portal of the Iwagé Hub. It offers a public catalog of courses, missions, guides, workshops, and institutional licenses; paid enrollment through the Hub’s reservation system; an online classroom with progress, practical submissions, peer review, and verifiable certificates; a curated community space; and operational tools for editorial, teaching, and governance teams.

Four differentiated user experiences are supported:

| Experience | Primary goal | Typical entry point | Main value |
|---|---|---|---|
| Student | Discover, enroll, learn, submit evidence, and verify achievements | Public catalog, magic link, or SSO from Reservas / IwaGranja | Personal library, agenda, portfolio, and verified credentials |
| Editorial and operations team | Create, publish, operate cohorts, track attendance, review submissions, and issue certificates | `/operacion` after operator login | End-to-end course lifecycle, cohort management, and academic support |
| Partners and institutions | Manage brand-aligned content, cohorts, access grants, and institutional licenses | Partner SSO into the portal and operation panel | Controlled access for their members without sharing student data |
| Governance | Approve production states, enforce pedagogical gates, audit transitions, and limit scope by brand or program | Governance pages inside the operation panel | Quality, safety, compliance, and separation between author and reviewer |

The product does not treat these roles as separate applications. Instead, one portal renders different navigation, actions, and data visibility depending on whether the visitor is anonymous, authenticated as a student, authenticated as an operator, or authenticated as a partner with limited governance scope.

A new shell system now wraps every page with a consistent chrome. `PublicShell`, `AuthShell`, `LearningShell`, and `OperationsShell` delegate rendering to `ShellFrame`, which selects header, mobile menu, sidebar, and footer behavior based on the active shell. The same shell selection logic also drives the operator-only navigation shown by `PortalLayout`.

Partner brands can also receive synchronized role metadata from the Reservas system. The operation panel triggers this synchronization during global Reservas sync, so partner roles remain close to the authoritative source while still being available locally for auditing and filtering.

**Section sources**
- [PortalLayout.astro:34-45](file://src/components/PortalLayout.astro#L34-L45)
- [ShellFrame.astro:12-49](file://src/components/shells/ShellFrame.astro#L12-L49)
- [PublicShell.astro:1-6](file://src/components/shells/PublicShell.astro#L1-L6)
- [AuthShell.astro:1-6](file://src/components/shells/AuthShell.astro#L1-L6)
- [LearningShell.astro:1-6](file://src/components/shells/LearningShell.astro#L1-L6)
- [OperationsShell.astro:1-6](file://src/components/shells/OperationsShell.astro#L1-L6)
- [operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [explorar.astro:74-88](file://src/pages/explorar.astro#L74-L88)
- [mi-aprendizaje/index.astro:19-22](file://src/pages/mi-aprendizaje/index.astro#L19-L22)
- [sync-reservas.ts:74-77](file://src/pages/api/operacion/sync-reservas.ts#L74-L77)

## Core Business Flows

### Student discovery and enrollment flow

An anonymous visitor can explore the public catalog, filter by brand, category, type, modality, access condition, availability, moment of need, context, and objective. When a resource requires enrollment, the student is directed to the Hub’s reservation system. After purchase or free acquisition, the student receives access through a grant that appears in their personal library.

```mermaid
flowchart TD
Anonymous["Anonymous Visitor"] --> Catalog["Public Catalog"]
Catalog --> Filter["Filter by Brand, Category, Type, Modality, Access, Availability"]
Filter --> Resource["Resource Detail"]
Resource --> Enrollment["Hub Reservation Checkout or Free Acquisition"]
Enrollment --> Library["Personal Library"]
Library --> Classroom["Aula with Progress and Lessons"]
Classroom --> Submission["Practical Submission"]
Submission --> Review["Peer or Facilitator Review"]
Review --> Certificate["Verifiable Certificate"]
```

[No diagram sources needed since this diagram shows a conceptual student journey rather than a single code path.]

### Magic-link and SSO student authentication

Students can request a passwordless magic link or log in through a signed SSO payload from Reservas or IwaGranja. The system creates or updates the student record, merges entitlements, issues a seven-day session, and optionally activates controlled resources when the request comes from IwaGranja.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Portal as "Portal Login"
participant Auth as "Portal Authentication"
participant Database as "Strapi Estudiantes"
participant Grants as "Access Grants"
Student->>Portal : "Request magic link or SSO login"
Portal->>Auth : "Validate email, signature, nonce, and redirect"
Auth->>Database : "Upsert student by email or external ID"
Database-->>Auth : "Student document"
Auth->>Grants : "Activate eligible resources when required"
Grants-->>Auth : "Enrollment status and codes"
Auth-->>Student : "Session token and redirect"
```

**Diagram sources**
- [portal-auth.ts:147-220](file://src/lib/portal-auth.ts#L147-L220)
- [portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)

**Section sources**
- [api/auth/magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [portal-auth.ts:50-125](file://src/lib/portal-auth.ts#L50-L125)
- [portal-auth.ts:184-220](file://src/lib/portal-auth.ts#L184-L220)
- [portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)

### Editorial and operations workflow

The operation panel presents five stages: curriculum creation, pedagogical editing, publication and capacity synchronization, field tracking, and certification and governance. Each stage is associated with a responsible role and links to the corresponding tool.

```mermaid
flowchart TD
Creation["Curriculum Creation"] --> Editing["Pedagogical Editing"]
Editing --> Publication["Editions, Cohorts, and Capacity Sync"]
Publication --> Tracking["Attendance, Submissions, and Community Mediation"]
Tracking --> Certification["Manual Enrollment, Certificates, and Governance"]
```

**Diagram sources**
- [operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)

**Section sources**
- [operacion/index.astro:8-12](file://src/pages/operacion/index.astro#L8-L12)
- [operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)

### Partner and institution access flow

A partner can authenticate through the Hub’s reservation SSO. If they request operation access, the system resolves which brands belong to them, validates that the partner is allowed, and creates a limited operator session scoped to those brands. The partner cannot see or edit resources outside their authorized scope.

```mermaid
sequenceDiagram
participant Partner as "Partner User"
participant Reservas as "Reservas SSO"
participant Portal as "Portal SSO Consumer"
participant Governance as "Ally Governance Resolver"
participant Operator as "Operator Session"
Partner->>Reservas : "Sign-in from partner account"
Reservas->>Portal : "Signed payload with role, aliadoId, and redirect"
Portal->>Governance : "Resolve brands and allowed role"
Governance-->>Portal : "Allowed brands, username, and editorial roles"
Portal->>Operator : "Create scoped operator session"
Operator-->>Partner : "Operation panel restricted to partner brands"
```

**Diagram sources**
- [portal-auth.ts:313-339](file://src/lib/portal-auth.ts#L313-339)

**Section sources**
- [portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)

### Partner role synchronization flow

Partner roles are synchronized from the Reservas administration endpoint into local `marca-origen` records. The operation panel calls the global Reservas synchronization endpoint, which then fetches each partner’s roles, normalizes them against allowed values, compares them with existing local roles, and writes only when the set has changed.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant SyncAPI as "Sync Reservas API"
participant RolesReflejo as "Role Reflection"
participant Reservas as "Reservas Admin API"
participant Strapi as "Strapi Marcas Origen"
Operator->>SyncAPI : "POST global sync"
SyncAPI->>RolesReflejo : "Synchronize partner roles"
RolesReflejo->>Strapi : "Read marcas with aliado id"
loop For each marca
RolesReflejo->>Reservas : "GET roles for aliado"
Reservas-->>RolesReflejo : "Normalized roles"
RolesReflejo->>RolesReflejo : "Compare with local aliado_roles"
alt Roles changed
RolesReflejo->>Strapi : "Write aliado_roles and timestamp"
else Roles unchanged
RolesReflejo->>RolesReflejo : "Skip write"
end
end
SyncAPI-->>Operator : "Sync result plus roles summary"
```

**Diagram sources**
- [sync-reservas.ts:74-77](file://src/pages/api/operacion/sync-reservas.ts#L74-L77)
- [roles-reflejo.ts:17-57](file://src/lib/roles-reflejo.ts#L17-L57)

**Section sources**
- [sync-reservas.ts:15-81](file://src/pages/api/operacion/sync-reservas.ts#L15-L81)
- [roles-reflejo.ts:5-57](file://src/lib/roles-reflejo.ts#L5-L57)

### Governance and editorial transition flow

Governance enforces nine editorial roles, a capability matrix, production states, and editorial transitions. Some transitions require technical approval, pedagogical gate criteria, observations, or separation between author and reviewer. Superadmin and director de marca have broad capabilities; other roles receive only the capabilities required for their responsibility.

```mermaid
flowchart TD
Draft["Draft"] --> TechnicalReview["Technical Review"]
TechnicalReview --> EditorialReview["Editorial Review"]
EditorialReview --> Published["Published"]
Published --> Updating["Updating"]
Updating --> Published
Published --> Archived["Archived"]
Archived --> Draft
Published --> Retired["Retired"]
```

**Diagram sources**
- [kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)

**Section sources**
- [kh-governance-core.mjs:16-41](file://src/lib/kh-governance-core.mjs#L16-L41)
- [kh-governance-core.mjs:43-118](file://src/lib/kh-governance-core.mjs#L43-L118)
- [kh-governance-core.mjs:207-293](file://src/lib/kh-governance-core.mjs#L207-L293)
- [kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)

## Shell System and Visual Design

The UI redesign replaces ad hoc layout markup with four focused shells and a shared frame. `ShellFrame` owns the sticky header, skip link, primary navigation, mobile drawer, optional operator sidebar, main content region, and footer. It derives visible navigation items from the `navigation` object passed by `PortalLayout`, hides the operator label except in the operations shell, and exposes a compact secondary navigation bar for the learning shell.

| Shell | Intended audience | Header behavior | Sidebar | Footer |
|---|---|---|---|---|
| `public` | Anonymous and authenticated students | Shows logo, primary links, and mobile menu | None | Always present |
| `auth` | Users signing in | Minimal header without primary navigation | None | Hidden |
| `learning` | Enrolled students | Logo, lesson-focused secondary navigation, and mobile menu | None | Hidden |
| `operations` | Operators and partners | Logo, top-level operation links, inline help toggle, and logout button | Full `OperacionSidebar` | Hidden |

The design tokens layer defines semantic color, typography, spacing, radius, shadow, container width, control height, and motion variables. Components consume semantic tokens such as `--color-surface`, `--color-text`, `--color-brand`, and `--color-border` instead of hard-coded colors. A contrast helper computes readable foreground text and derived brand tokens so dark brand backgrounds keep white text and light surfaces keep dark text.

Reusable components now standardize common interactions:

| Component | Purpose | Accessibility note |
|---|---|---|
| `Button` | Primary, secondary, and ghost action buttons | Delegates all attributes to the native `<button>` element |
| `Alert` | Info, success, warning, and danger messages | Uses `role="alert"` for danger and `role="status"` otherwise |
| `Container` | Consistent page, small, medium, large, and extra-large widths | Renders the requested HTML tag with a CSS variable width |
| `Field` | Labelled form fields with optional hint text | Generates stable IDs and associates labels with inputs |
| `Hero` | Eyebrow, title, description, image or video background, and actions | Treats media as decorative and exposes accessible title slots |
| `Icon` | Decorative stroke icons resolved by registered name | Omits empty SVG output when no icon is found |

**Updated** Added shell routing, shared chrome, semantic tokens, contrast helpers, and reusable UI components.

**Section sources**
- [ShellFrame.astro:1-77](file://src/components/shells/ShellFrame.astro#L1-L77)
- [PortalLayout.astro:34-64](file://src/components/PortalLayout.astro#L34-L64)
- [PublicShell.astro:1-6](file://src/components/shells/PublicShell.astro#L1-L6)
- [AuthShell.astro:1-6](file://src/components/shells/AuthShell.astro#L1-L6)
- [LearningShell.astro:1-6](file://src/components/shells/LearningShell.astro#L1-L6)
- [OperationsShell.astro:1-6](file://src/components/shells/OperationsShell.astro#L1-L6)
- [tokens.css:1-75](file://src/styles/tokens.css#L1-L75)
- [tema-contraste.mjs:1-21](file://src/lib/tema-contraste.mjs#L1-L21)
- [Button.astro:1-7](file://src/components/ui/Button.astro#L1-L7)
- [Alert.astro:1-9](file://src/components/ui/Alert.astro#L1-L9)
- [Container.astro:1-7](file://src/components/ui/Container.astro#L1-L7)
- [Field.astro:1-11](file://src/components/ui/Field.astro#L1-L11)
- [Hero.astro:1-64](file://src/components/ui/Hero.astro#L1-L64)
- [Icon.astro:1-12](file://src/components/ui/Icon.astro#L1-L12)

## Feature Module List

### Student experience

| Capability | What the student sees | What the student can do | Acceptance criteria |
|---|---|---|---|
| Public catalog | Resources filtered by brand, category, type, modality, access condition, availability, moment of need, context, and objective | Search, filter, and open resource details | Only published resources appear; filters return matching items without exposing private data |
| Passwordless login | Email form and confirmation message | Request a magic link and sign in | Rate limiting protects repeated requests; expired or used tokens are rejected |
| SSO login | Automatic redirection after Reservas or IwaGranja verification | Sign in without entering a password | Signature, nonce, and identity conflict checks prevent replay and duplicate identities |
| Personal library | Active rights, history, collections, agenda, projects, licenses, and portfolio links | Open enrolled programs, view progress, download authorized assets, manage favorites | Access depends on active grants; collections do not create downloads |
| Classroom | First lesson link, resource detail, calendar, and certificate when available | Start learning, submit work, and view verifiable outputs | Lesson entry requires valid enrollment; certificate PDF requires issued certificate code |
| Community | Curated contributions, filters, recognition buttons, and my contributions | Submit moderated contributions, recognize useful answers, revoke consent | Contributions require moderation state; consent revocation hides the contribution |

**Section sources**
- [explorar.astro:8-44](file://src/pages/explorar.astro#L8-L44)
- [explorar.astro:74-88](file://src/pages/explorar.astro#L74-L88)
- [explorar.astro:116-248](file://src/pages/explorar.astro#L116-L248)
- [explorar.astro:260-288](file://src/pages/explorar.astro#L260-L288)
- [api/auth/magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [mi-aprendizaje/index.astro:19-22](file://src/pages/mi-aprendizaje/index.astro#L19-L22)
- [mi-aprendizaje/index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [mi-aprendizaje/index.astro:223-430](file://src/pages/mi-aprendizaje/index.astro#L223-L430)
- [mi-aprendizaje/index.astro:433-566](file://src/pages/mi-aprendizaje/index.astro#L433-L566)
- [comunidad/index.astro:17-62](file://src/pages/comunidad/index.astro#L17-L62)
- [comunidad/index.astro:65-156](file://src/pages/comunidad/index.astro#L65-L156)
- [comunidad/index.astro:158-316](file://src/pages/comunidad/index.astro#L158-L316)

### Editorial and operations team experience

| Capability | What the operator sees | What the operator can do | Acceptance criteria |
|---|---|---|---|
| Operation dashboard | KPIs for brands, programs, students, enrollments, submissions, and inbox events | Navigate workflow stages and run diagnostics | Unauthenticated users are redirected to the operation login |
| Curriculum creation | Course catalog, new course form, resource studio, curriculum tree, and Markdown import | Create programs, define structure, and import content | Navigation groups responsibilities by stage |
| Pedagogical editing | Course ficha, block builder, and marketplace preview | Edit cover, modules, lessons, formulas, images, checklists, and quizzes | Preview links to public marketplace; editing stays inside operation scope |
| Editions and capacity | Edition and cohort controls | Program dates, seats, locations, and sync with reservations | Sync returns success, skipped, and error counts |
| Field tracking | Attendance QR, practical submissions, community mediation, AI assistant, and grades | Record presence, evaluate submissions, mediate contributions, and inspect per-course performance | Tools are grouped under “Tracking and Field” |
| Certification and governance | Enrollments, certificates, editorial governance, partners, HMAC audit, and Strapi CMS | Issue certificates, manage editorial transitions, and inspect integrations | Governance and audit links are part of the final workflow stage |
| Global Reservas synchronization | Sync endpoint response including partner role synchronization results | Trigger full Formación-to-Reservas sync and receive updated partner role counts | Requires superadmin session or matching sync token; individual resource retries use narrower capability checks |

**Section sources**
- [operacion/index.astro:8-12](file://src/pages/operacion/index.astro#L8-L12)
- [operacion/index.astro:15-41](file://src/pages/operacion/index.astro#L15-L41)
- [operacion/index.astro:43-96](file://src/pages/operacion/index.astro#L43-L96)
- [operacion/index.astro:99-148](file://src/pages/operacion/index.astro#L99-L148)
- [operacion/index.astro:152-176](file://src/pages/operacion/index.astro#L152-L176)
- [operacion/index.astro:178-227](file://src/pages/operacion/index.astro#L178-L227)
- [OperacionSidebar.astro:38-237](file://src/components/OperacionSidebar.astro#L38-L237)
- [api/operacion/login.ts:8-33](file://src/pages/api/operacion/login.ts#L8-L33)
- [sync-reservas.ts:15-81](file://src/pages/api/operacion/sync-reservas.ts#L15-L81)

### Partners and institutions experience

| Capability | What the partner sees | What the partner can do | Acceptance criteria |
|---|---|---|---|
| Partner SSO | Same portal header and navigation as other users | Log in through Reservas or IwaGranja | Payload signature and source-specific secret are validated |
| Limited operation access | Operation sidebar and pages when requested | View and operate only within resolved partner brands | `aliado_brand_forbidden` blocks access when no brand resolution succeeds |
| Brand-scoped governance | Governance actions limited to assigned brands | Edit drafts, manage versions, curate relations, operate editions, and approve transitions within scope | `operatorMatchesResourceBrand` rejects cross-brand changes |
| Institutional access | Grants, licenses, and cohort-related entries visible through operation tools | Activate or manage access for their members | Access is derived from grants, not from unrestricted admin privileges |
| Localized role metadata | `aliado_roles` and synchronization timestamp stored on the brand record | Use synchronized roles for auditing, filtering, or downstream processes | Roles are normalized, compared before writing, and include a fallback when the Reservas token is missing |

**Section sources**
- [portal-auth.ts:313-339](file://src/lib/portal-auth.ts#L313-L339)
- [kh-governance-core.mjs:253-293](file://src/lib/kh-governance-core.mjs#L253-L293)
- [roles-reflejo.ts:17-57](file://src/lib/roles-reflejo.ts#L17-L57)

### Governance experience

| Capability | What governance sees | What governance can do | Acceptance criteria |
|---|---|---|---|
| Editorial roles | Nine roles including superadmin, director de marca, autor/productor, coautor, revisor técnico, revisor editorial, curador de catálogo, facilitador/mediador, and auditor de lectura | Assign capabilities based on role | Role normalization supports legacy base roles and modern editorial roles |
| Capability matrix | Per-role capability list | Restrict actions such as editing drafts, managing offers, curating relations, operating editions, submitting reviews, approving reviews, archiving, retiring, updating maturity, and updating production state | Superadmin has all capabilities; others have explicit subsets |
| Production states | Identified, recovering, in production, under technical review, under editorial review, prepared, published, updating, retired | Move resources through defined states | Invalid target states return validation errors |
| Editorial transitions | Allowed transitions from current state to target state | Submit for technical review, approve technical review, return to draft, approve pedagogical gate and publish, start update cycle, archive, retire | Transitions require correct capability, optional observations, technical criteria, and pedagogical gate |
| Pedagogical gate | Criteria covering behavioral purpose, need classification, cognitive load, neuromyths, real errors, mobile accessibility, safety, and observable verification | Require complete gate before publishing | Gate evaluation reports passed count, missing criteria, and forbidden patterns |
| Maturity control | Technical maturity level | Update maturity with observations | Maturity change never mutates editorial state or commercial availability |
| Audit trail | Operator, action, previous and new states, maturity, production state, observations, timestamp, and snapshot | Record every governance action | Audit payload includes normalized roles and timestamps |

**Section sources**
- [kh-governance-core.mjs:16-41](file://src/lib/kh-governance-core.mjs#L16-L41)
- [kh-governance-core.mjs:43-118](file://src/lib/kh-governance-core.mjs#L43-L118)
- [kh-governance-core.mjs:120-164](file://src/lib/kh-governance-core.mjs#L120-L164)
- [kh-governance-core.mjs:207-293](file://src/lib/kh-governance-core.mjs#L207-L293)
- [kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)
- [kh-governance-core.mjs:514-563](file://src/lib/kh-governance-core.mjs#L514-L563)
- [kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [kh-governance-core.mjs:743-780](file://src/lib/kh-governance-core.mjs#L743-L780)
- [kh-governance-core.mjs:782-800](file://src/lib/kh-governance-core.mjs#L782-L800)

## Data & State

### Identity and session ownership

| Entity | Owner | Visibility | Key rule |
|---|---|---|---|
| Student record | System | Private | Upserted by email or external IDs; conflicts are rejected |
| Portal session | Student | Cookie plus Redis | Seven-day TTL; destroyed on logout |
| Operator session | Operator | Cookie plus Redis | Twenty-four-hour TTL; carries role, editorial roles, marcas, programas, and evidence-review flag |
| Partner governance scope | Partner | Derived from brand resolution | Cannot exceed configured brands |
| Student entitlements | Student | Merged into student record | New entitlements are added without removing existing ones |

**Section sources**
- [portal-auth.ts:15-25](file://src/lib/portal-auth.ts#L15-L25)
- [portal-auth.ts:50-125](file://src/lib/portal-auth.ts#L50-L125)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [auth.ts:12-19](file://src/lib/auth.ts#L12-L19)
- [auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [auth.ts:147-193](file://src/lib/auth.ts#L147-L193)

### Editorial and governance state

| State or model | Purpose | Boundary |
|---|---|---|
| Editorial roles | Define who can perform governance actions | Normalized from base role, editorial role, or editorial roles array |
| Capabilities | Fine-grained permissions per role | Superadmin bypasses brand scoping; other roles must match resource brand |
| Production states | Describe resource lifecycle | Validated before any transition |
| Editorial transitions | Define legal moves between states | Require capability, observations, technical criteria, or pedagogical gate |
| Pedagogical gate | Enforce pedagogical quality | Must pass before approved publication |
| Maturity | Track technical readiness | Independent from editorial state and commercial availability |
| Audit payload | Record governance decisions | Includes actor, action, old and new values, and timestamp |

**Section sources**
- [kh-governance-core.mjs:16-41](file://src/lib/kh-governance-core.mjs#L16-L41)
- [kh-governance-core.mjs:43-118](file://src/lib/kh-governance-core.mjs#L43-L118)
- [kh-governance-core.mjs:207-293](file://src/lib/kh-governance-core.mjs#L207-L293)
- [kh-governance-core.mjs:298-450](file://src/lib/kh-governance-core.mjs#L298-L450)
- [kh-governance-core.mjs:514-563](file://src/lib/kh-governance-core.mjs#L514-L563)
- [kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [kh-governance-core.mjs:743-780](file://src/lib/kh-governance-core.mjs#L743-L780)
- [kh-governance-core.mjs:782-800](file://src/lib/kh-governance-core.mjs#L782-L800)

### Partner role reflection state

| Field | Source | Behavior | Boundary |
|---|---|---|---|
| `reservas_aliado_id` | Brand record | Identifies the partner in Reservas | Required before fetching roles |
| `aliado_roles` | Reservas `/api/admin/aliados/roles?aliado={id}` | Normalized, deduplicated, and persisted only when different from existing values | Values are filtered against allowed partner roles |
| `sincronizado_reservas_roles_at` | Local timestamp | Records when the last successful role reflection was written | Updated together with `aliado_roles` |
| Sync result | Operation sync endpoint | Returns updated, omitted, configuration-missing, and first-error information | Network failures and HTTP errors increment omit counts instead of aborting the whole batch |

```mermaid
flowchart TD
Start["Global Reservas sync"] --> ReadBrands["Read marcas with aliado id"]
ReadBrands --> FetchRoles["Fetch roles from Reservas admin API"]
FetchRoles --> Normalize["Normalize and validate roles"]
Normalize --> Compare{"Roles differ from local aliado_roles?"}
Compare --> |"Yes"| Write["Write aliado_roles and timestamp"]
Compare --> |"No"| Skip["Skip write"]
Write --> CountUpdated["Increment updated counter"]
Skip --> CountOmitted["Increment omitted counter"]
FetchRoles --> Error{"Network or HTTP failure?"}
Error --> |"Yes"| CountOmitted
Error --> |"No"| Normalize
```

**Diagram sources**
- [roles-reflejo.ts:17-57](file://src/lib/roles-reflejo.ts#L17-L57)

**Section sources**
- [roles-reflejo.ts:5-57](file://src/lib/roles-reflejo.ts#L5-L57)
- [sync-reservas.ts:74-77](file://src/pages/api/operacion/sync-reservas.ts#L74-L77)

### Student data boundaries

| Boundary | Rule |
|---|---|
| Portfolio visibility | Governed by student consent |
| Private materials | Never exposed through public URLs; access requires verified permission |
| Certificates | Verifiable by third parties |
| Collections | Organize reading but do not grant access or protected downloads |
| History | Revoked or expired commercial rights are recorded while academic progress and certifications remain |

**Section sources**
- [mi-aprendizaje/index.astro:476-566](file://src/pages/mi-aprendizaje/index.astro#L476-L566)
- [mi-aprendizaje/index.astro:433-474](file://src/pages/mi-aprendizaje/index.astro#L433-L474)

## Key Constraints & Boundaries

### Authentication boundaries

- Students use magic links or signed SSO from Reservas or IwaGranja.
- Operators use username and password stored as plain or hashed values, with fallback to a default administrator if no operator list is configured.
- Partner operation access is granted only after brand resolution succeeds.
- Sessions are stored in Redis with fixed TTLs and cleared on logout.
- Global partner role synchronization accepts either a valid operator session or a matching `x-sync-token`.

**Section sources**
- [api/auth/magic-request.ts:7-48](file://src/pages/api/auth/magic-request.ts#L7-L48)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [portal-auth.ts:229-347](file://src/lib/portal-auth.ts#L229-L347)
- [auth.ts:45-102](file://src/lib/auth.ts#L45-L102)
- [auth.ts:104-145](file://src/lib/auth.ts#L104-L145)
- [auth.ts:147-193](file://src/lib/auth.ts#L147-L193)
- [sync-reservas.ts:22-31](file://src/pages/api/operacion/sync-reservas.ts#L22-L31)

### Authorization boundaries

- The portal layout detects both operator and portal sessions and shows the operation navigation only when appropriate.
- Operation pages require a valid operator session.
- Governance functions validate operator session, brand scope, capability, state validity, observations, technical criteria, and pedagogical gate.
- Self-approval is blocked when strict author-reviewer separation applies.
- Global partner role synchronization requires superadmin unless a matching sync token is provided.
- Individual resource synchronization requires the operator’s brand-scoped offer-management capability.

**Section sources**
- [PortalLayout.astro:34-45](file://src/components/PortalLayout.astro#L34-L45)
- [operacion/index.astro:8-12](file://src/pages/operacion/index.astro#L8-L12)
- [kh-governance-core.mjs:253-293](file://src/lib/kh-governance-core.mjs#L253-L293)
- [kh-governance-core.mjs:617-737](file://src/lib/kh-governance-core.mjs#L617-L737)
- [sync-reservas.ts:43-72](file://src/pages/api/operacion/sync-reservas.ts#L43-L72)

### Integration boundaries

- Enrollment and payment flow through the Hub’s reservation system.
- Partner SSO uses source-specific secrets and nonces to prevent replay.
- Operation diagnostics report Strapi, Redis, private files, reservations API, sync status, outbox/inbox, Qdrant RAG, SMTP, n8n webhook, Home Assistant, and bridge integrations.
- Community contributions are moderated and linked to published resources.
- Partner role reflection reads from Reservas with a four-second network timeout and treats partial failures as omitted records rather than failing the entire batch.

**Section sources**
- [portal-auth.ts:223-227](file://src/lib/portal-auth.ts#L223-L227)
- [portal-auth.ts:250-259](file://src/lib/portal-auth.ts#L250-L259)
- [operacion/index.astro:152-176](file://src/pages/operacion/index.astro#L152-L176)
- [operacion/index.astro:274-321](file://src/pages/operacion/index.astro#L274-L321)
- [comunidad/index.astro:17-62](file://src/pages/comunidad/index.astro#L17-L62)
- [roles-reflejo.ts:17-57](file://src/lib/roles-reflejo.ts#L17-L57)

### Non-functional constraints

- Private evidence and downloadable assets are accessed only with verified permission.
- Certificates are verifiable by third parties.
- Student portfolio visibility follows consent.
- Catalog loading failures return a service-unavailable response instead of leaking partial data.
- Magic-link requests include rate limiting by email.
- SSO requests reject replayed nonces.
- Partner role synchronization is idempotent: unchanged roles are skipped, preventing unnecessary writes.
- Partner role synchronization uses a short network timeout and records the first encountered error without stopping subsequent brand processing.
- All shells expose a skip link, keyboard-trapped mobile menus, focusable navigation items, and consistent semantic tokens.
- Brand themes derive accessible foreground, soft, border, and focus-ring tokens from the configured primary color.

**Section sources**
- [explorar.astro:23-31](file://src/pages/explorar.astro#L23-L31)
- [api/auth/magic-request.ts:23-34](file://src/pages/api/auth/magic-request.ts#L23-L34)
- [portal-auth.ts:250-259](file://src/lib/portal-auth.ts#L250-L259)
- [mi-aprendizaje/index.astro:476-566](file://src/pages/mi-aprendizaje/index.astro#L476-L566)
- [roles-reflejo.ts:17-57](file://src/lib/roles-reflejo.ts#L17-L57)
- [ShellFrame.astro:12-76](file://src/components/shells/ShellFrame.astro#L12-L76)
- [tokens.css:1-75](file://src/styles/tokens.css#L1-L75)
- [tema-contraste.mjs:1-21](file://src/lib/tema-contraste.mjs#L1-L21)