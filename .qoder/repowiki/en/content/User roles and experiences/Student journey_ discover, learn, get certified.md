# Student journey: discover, learn, get certified

<cite>
**Referenced Files in This Document**
- [explorar.astro](file://src/pages/explorar.astro)
- [aula-programa-leccion.astro](file://src/pages/aula/[programa]/[leccion].astro)
- [inscribir-gratis.ts](file://src/pages/api/aula/inscribir-gratis.ts)
- [free-acquisition-handler.ts](file://src/lib/free-acquisition-handler.ts)
- [mi-aprendizaje-index.astro](file://src/pages/mi-aprendizaje/index.astro)
- [mi-aprendizaje-agenda.astro](file://src/pages/mi-aprendizaje/agenda.astro)
- [mi-aprendizaje-proyectos.astro](file://src/pages/mi-aprendizaje/proyectos.astro)
- [mi-aprendizaje-licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [portafolio-index.astro](file://src/pages/portafolio/index.astro)
- [verificar-codigo.astro](file://src/pages/verificar/[codigo].astro)
- [auth-login.astro](file://src/pages/auth/login.astro)
- [auth-magic.astro](file://src/pages/auth/magic.astro)
- [kh-catalog-core.mjs](file://src/lib/kh-catalog-core.mjs)
- [mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [portal-auth.ts](file://src/lib/portal-auth.ts)
- [kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
</cite>

## Product Overview

The Formación Hub is the learning and certification portal of the Iwagé ecosystem. It helps producers, technicians, students, and institutional coordinators discover practical knowledge resources, enroll in programs or workshops, complete hands-on lessons, submit field evidence, earn verifiable certificates, and optionally share approved work in a public portfolio.

The student experience covered here has four main stages:

1. **Public discovery:** browse and filter the catalog without logging in.
2. **Enrollment:** acquire free access, start checkout for paid offers, or activate an institutional license.
3. **Classroom and practice:** read lessons, take quizzes, submit evidence, receive feedback, and track progress.
4. **Personal space and certification:** view active rights, agenda, projects, transfer follow-ups, open portfolio, and verified certificates.

The product is already delivered as V3 with implemented KH-01 through KH-09 capabilities. The pages analyzed here implement public discovery, enrollment entry points, classroom rendering, personal library, agenda, applied projects, portfolio consent, and certificate verification.

**Section sources**
- [explorar.astro:1-291](file://src/pages/explorar.astro#L1-L291)
- [auth-login.astro:1-176](file://src/pages/auth/login.astro#L1-L176)
- [mi-aprendizaje-index.astro:1-629](file://src/pages/mi-aprendizaje/index.astro#L1-L629)

## Core Business Flows

### Public discovery flow

A visitor opens the Explore page. The page loads the public catalog, computes facets such as brand, type, modality, access condition, availability, moment of need, context, and application objective, then filters results client-side. Each card links to the resource detail page where the student can see price, edition, version scope, and acquisition options.

```mermaid
flowchart TD
Visitor["Visitor"] --> Explore["Explore Catalog Page"]
Explore --> LoadCatalog["Load Public Catalog"]
LoadCatalog --> Facets["Compute Facets"]
Facets --> Filter["Apply Search and Filters"]
Filter --> Cards["Render Resource Cards"]
Cards --> Detail["Open Resource Detail"]
```

**Diagram sources**
- [explorar.astro:23-44](file://src/pages/explorar.astro#L23-L44)
- [explorar.astro:251-287](file://src/pages/explorar.astro#L251-L287)
- [kh-catalog-core.mjs:169-244](file://src/lib/kh-catalog-core.mjs#L169-L244)

**Section sources**
- [explorar.astro:8-44](file://src/pages/explorar.astro#L8-L44)
- [explorar.astro:116-249](file://src/pages/explorar.astro#L116-L249)
- [kh-catalog-core.mjs:5-101](file://src/lib/kh-catalog-core.mjs#L5-L101)

### Enrollment flow

Enrollment begins at the resource detail or classroom page. For free resources, the student submits name and email, optionally phone number, and requests free acquisition. The handler validates identity, loads the resource bundle, selects the offer, checks publication readiness, verifies that the offer is free, resolves the open edition when required, enforces edition capacity, ensures the customer exists in Reservas, creates a reservation slot when applicable, and activates a grant. Paid offers are redirected to checkout instead of completing free acquisition.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Classroom as "Classroom Page"
participant FreeAPI as "Free Acquisition API"
participant Bundle as "Resource Loader"
participant Reservas as "Reservas System"
participant Strapi as "Strapi Grants and Matriculas"
Student->>Classroom : Click Enroll
Classroom->>FreeAPI : POST free acquisition request
FreeAPI->>Bundle : Load resource bundle
Bundle-->>FreeAPI : Resource, versions, editions, offers
FreeAPI->>FreeAPI : Validate name, email, offer, edition
FreeAPI->>Reservas : Ensure client and optional reservation slot
Reservas-->>FreeAPI : Client or reservation code
FreeAPI->>Strapi : Activate grant and create matricula
Strapi-->>FreeAPI : Grant result
FreeAPI-->>Student : Success, redirect, or error
```

**Diagram sources**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:22-260](file://src/lib/free-acquisition-handler.ts#L22-L260)

**Section sources**
- [inscribir-gratis.ts:1-7](file://src/pages/api/aula/inscribir-gratis.ts#L1-L7)
- [free-acquisition-handler.ts:32-111](file://src/lib/free-acquisition-handler.ts#L32-L111)
- [free-acquisition-handler.ts:113-168](file://src/lib/free-acquisition-handler.ts#L113-L168)
- [free-acquisition-handler.ts:170-248](file://src/lib/free-acquisition-handler.ts#L170-L248)

### Authentication and session flow

Students authenticate through the shared Iwagé user account. The login page detects existing portal sessions, shows SSO errors, and provides both direct redirection to Mi Cuenta and a magic-link form. The magic link endpoint consumes a short-lived token, upserts the estudiante record, creates a portal session, and sets a secure cookie. Personal pages redirect unauthenticated visitors back to the Reservas learning account.

```mermaid
sequenceDiagram
participant Student as "Student"
participant Login as "Login Page"
participant Magic as "Magic Link Endpoint"
participant Auth as "Portal Auth"
participant Redis as "Redis Session Store"
participant Browser as "Browser Cookie"
Student->>Login : Open login page
Login->>Auth : Check existing portal session
alt Existing session
Auth-->>Login : Session found
Login-->>Student : Redirect to learning area
else No session
Student->>Login : Submit email
Login->>Auth : Request magic link
Auth->>Redis : Store temporary magic token
Auth-->>Login : Magic URL
Student->>Magic : Open magic URL
Magic->>Auth : Consume magic token
Auth->>Redis : Create portal session
Auth-->>Magic : Session token and redirect
Magic->>Browser : Set portal cookie
Magic-->>Student : Redirect to personal space
end
```

**Diagram sources**
- [auth-login.astro:6-31](file://src/pages/auth/login.astro#L6-L31)
- [auth-login.astro:131-174](file://src/pages/auth/login.astro#L131-L174)
- [auth-magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [portal-auth.ts:147-221](file://src/lib/portal-auth.ts#L147-L221)

**Section sources**
- [auth-login.astro:6-31](file://src/pages/auth/login.astro#L6-L31)
- [auth-login.astro:34-82](file://src/pages/auth/login.astro#L34-L82)
- [auth-magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [portal-auth.ts:35-48](file://src/lib/portal-auth.ts#L35-L48)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)

### Classroom flow

The classroom page loads the program, lesson, blocks, and student matricula. Access is granted if the student has an active or completed matricula, the lesson is a free preview, or an operator is previewing a draft. The page renders rich text, external video, downloadable assets, checklists, quizzes, field application blocks, and the practical submission form. Progress, saved checklist state, quiz score, and existing evidence are loaded from the learner’s matricula.

```mermaid
flowchart TD
Start["Open Lesson URL"] --> LoadProgram["Load Program and Modules"]
LoadProgram --> LoadLesson["Load Published or Draft Lesson"]
LoadLesson --> CheckAccess{"Has Active Matricula,<br/>Free Preview, or Operator?"}
CheckAccess --> |No| RedirectDetail["Redirect to Resource Detail"]
CheckAccess --> |Yes| RenderBlocks["Render Blocks"]
RenderBlocks --> Checklist["Checklist State"]
RenderBlocks --> Quiz["Quiz Evaluation"]
RenderBlocks --> Downloads["Protected Downloads"]
RenderBlocks --> Submission["Practical Submission"]
Submission --> Feedback["Instructor Feedback and Rubric"]
```

**Diagram sources**
- [aula-programa-leccion.astro:60-181](file://src/pages/aula/[programa]/[leccion].astro#L60-L181)
- [aula-programa-leccion.astro:291-577](file://src/pages/aula/[programa]/[leccion].astro#L291-L577)
- [aula-programa-leccion.astro:580-750](file://src/pages/aula/[programa]/[leccion].astro#L580-L750)

**Section sources**
- [aula-programa-leccion.astro:44-90](file://src/pages/aula/[programa]/[leccion].astro#L44-L90)
- [aula-programa-leccion.astro:123-181](file://src/pages/aula/[programa]/[leccion].astro#L123-L181)
- [aula-programa-leccion.astro:231-280](file://src/pages/aula/[programa]/[leccion].astro#L231-L280)
- [aula-programa-leccion.astro:328-344](file://src/pages/aula/[programa]/[leccion].astro#L328-L344)
- [aula-programa-leccion.astro:369-446](file://src/pages/aula/[programa]/[leccion].astro#L369-L446)
- [aula-programa-leccion.astro:580-750](file://src/pages/aula/[programa]/[leccion].astro#L580-L750)

### Personal space flow

After authentication, the personal library aggregates grants, matriculas, collections, QR passes, and first-lesson shortcuts. It separates active rights from historical records, shows academic progress, authorized downloads, calendar integration, and certificate download when available. The agenda view builds event entries, QR passes, and .ics export. Projects show LTEM layers, recommendations, milestones, 30/60/90-day follow-up windows, and revocable privacy controls.

```mermaid
flowchart TD
Auth["Authenticated Student"] --> Library["Personal Library"]
Library --> ActiveRights["Active Rights"]
Library --> History["Historical and Expired Rights"]
Library --> Collections["Favorites and Private Collections"]
Library --> Agenda["Agenda and QR Passes"]
Library --> Projects["Projects and Transfer Follow-up"]
ActiveRights --> Classroom["Enter Classroom"]
ActiveRights --> Downloads["Download Authorized Assets"]
ActiveRights --> Calendar["Export .ics Calendar"]
ActiveRights --> Certificate["Download PDF Certificate"]
Projects --> Consent["Update Evidence Privacy"]
Consent --> Portfolio["Open Portfolio Eligibility"]
```

**Diagram sources**
- [mi-aprendizaje-index.astro:19-105](file://src/pages/mi-aprendizaje/index.astro#L19-L105)
- [mi-aprendizaje-index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [mi-aprendizaje-index.astro:240-428](file://src/pages/mi-aprendizaje/index.astro#L240-L428)
- [mi-aprendizaje-agenda.astro:21-55](file://src/pages/mi-aprendizaje/agenda.astro#L21-L55)
- [mi-aprendizaje-proyectos.astro:24-35](file://src/pages/mi-aprendizaje/proyectos.astro#L24-L35)

**Section sources**
- [mi-aprendizaje-index.astro:19-105](file://src/pages/mi-aprendizaje/index.astro#L19-L105)
- [mi-aprendizaje-index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [mi-aprendizaje-index.astro:240-428](file://src/pages/mi-aprendizaje/index.astro#L240-L428)
- [mi-aprendizaje-agenda.astro:78-259](file://src/pages/mi-aprendizaje/agenda.astro#L78-L259)
- [mi-aprendizaje-proyectos.astro:37-136](file://src/pages/mi-aprendizaje/proyectos.astro#L37-L136)
- [mi-aprendizaje-proyectos.astro:138-319](file://src/pages/mi-aprendizaje/proyectos.astro#L138-L319)
- [mi-aprendizaje-proyectos.astro:322-369](file://src/pages/mi-aprendizaje/proyectos.astro#L322-L369)

### Portfolio and certification flow

Approved practical submissions become eligible for the open portfolio only after review approval and explicit, revocable consent. The portfolio page loads approved submissions with anonymized or attributed visibility and optional public file access through a protected endpoint. Verification pages look up certificates by verification code, show validity, rubric scores, validated competencies, hour breakdown, and Open Badges 3.0 eligibility.

```mermaid
flowchart TD
Submission["Submitted Practical Evidence"] --> Review["Instructor Review"]
Review --> Approved{"Approved?"}
Approved --> |No| Revision["Request Adjustments"]
Approved --> |Yes| Consent["Student Sets Privacy Level"]
Consent --> Eligible{"Eligible for Public Portfolio?"}
Eligible --> |No| Private["Remains Private or Anonymized"]
Eligible --> |Yes| Portfolio["Open Portfolio Card"]
Portfolio --> Badge["Open Badges 3.0 Assertion"]
Portfolio --> Verify["Verification Page"]
Verify --> PDF["PDF Certificate Download"]
```

**Diagram sources**
- [portafolio-index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [portafolio-index.astro:25-101](file://src/pages/portafolio/index.astro#L25-L101)
- [verificar-codigo.astro:6-23](file://src/pages/verificar/[codigo].astro#L6-L23)
- [verificar-codigo.astro:26-118](file://src/pages/verificar/[codigo].astro#L26-L118)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)

**Section sources**
- [portafolio-index.astro:8-22](file://src/pages/portafolio/index.astro#L8-L22)
- [portafolio-index.astro:25-101](file://src/pages/portafolio/index.astro#L25-L101)
- [verificar-codigo.astro:6-23](file://src/pages/verificar/[codigo].astro#L6-L23)
- [verificar-codigo.astro:26-118](file://src/pages/verificar/[codigo].astro#L26-L118)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)

## Feature Module List

| Module | Responsibility | User Value | Acceptance Criteria |
|---|---|---|---|
| Public catalog and filters | Loads public resources, computes facets, and applies search and category filters. | Students find relevant courses, protocols, plans, kits, and workshops quickly. | Filters update counts; empty or failed catalog states render gracefully; cards link to resource details. |
| Resource presentation | Classifies resources into downloadable, academic, or event types and projects safe public fields. | Students understand format, modality, access condition, price, and availability without seeing internal paths. | Downloadable types are not shown as courses; presale offers are excluded from public projection. |
| Free acquisition | Validates identity, bundle readiness, free offer, edition capacity, and activates grants. | Students can enroll in free resources without payment friction. | Invalid JSON, missing email, presale, unreadiness, paid offer, closed edition, full edition, and review-required cases return clear errors. |
| Classroom lesson | Renders blocks, progress, quizzes, downloads, and practical submission. | Students consume content, test understanding, and submit real-field evidence. | Unenrolled users without preview or operator access are redirected; existing checklist, quiz, and evidence state load correctly. |
| Personal library | Aggregates grants, matriculas, collections, QR tokens, and first-lesson navigation. | Students see what they can access now, what expired, and how to continue learning. | Active and historical views separate correctly; collections do not grant access to restricted materials. |
| Agenda and QR passes | Builds event entries, QR passes, and .ics calendar exports. | Students attend workshops with a verifiable pass and calendar reminder. | Active events exclude finalized or canceled entries; history shows past or canceled events. |
| Institutional licenses | Redeems codes, lists assigned seats, assigns seats, and revokes seats. | Institutions and coordinators manage cohort access and report aggregate progress. | Only coordinator identities see coordination actions; seat operations require valid license codes and emails. |
| Applied projects and LTEM dashboard | Creates projects, milestones, follow-up windows, and tracks transfer classification. | Students move from classroom learning to measurable field impact. | Recommendations are limited; milestone updates and follow-up records persist per project. |
| Portfolio consent | Validates ownership and updates revocable privacy levels. | Students control whether their approved evidence appears publicly. | Non-owners cannot change consent; revoked consent removes portfolio eligibility. |
| Certificate verification | Looks up verification codes, shows status, rubric scores, competencies, and Open Badges 3.0 eligibility. | Third parties can verify authenticity and performance level. | Revoked certificates show invalid status; badges require non-revoked Tier 6 execution score. |

**Section sources**
- [explorar.astro:23-44](file://src/pages/explorar.astro#L23-L44)
- [kh-catalog-core.mjs:107-112](file://src/lib/kh-catalog-core.mjs#L107-L112)
- [kh-catalog-core.mjs:169-244](file://src/lib/kh-catalog-core.mjs#L169-L244)
- [free-acquisition-handler.ts:22-111](file://src/lib/free-acquisition-handler.ts#L22-L111)
- [aula-programa-leccion.astro:174-181](file://src/pages/aula/[programa]/[leccion].astro#L174-L181)
- [mi-aprendizaje-index.astro:107-116](file://src/pages/mi-aprendizaje/index.astro#L107-L116)
- [mi-aprendizaje-agenda.astro:54-64](file://src/pages/mi-aprendizaje/agenda.astro#L54-L64)
- [mi-aprendizaje-licencias.astro:37-59](file://src/pages/mi-aprendizaje/licencias.astro#L37-L59)
- [mi-aprendizaje-proyectos.astro:114-136](file://src/pages/mi-aprendizaje/proyectos.astro#L114-L136)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [verificar-codigo.astro:22-23](file://src/pages/verificar/[codigo].astro#L22-L23)

## Data & State

### Core data models used by the student journey

| Model | Role in Student Journey | Key Fields Observed | Ownership Boundary |
|---|---|---|---|
| Estudiante | Learner identity linked across Reservas, IwaGranja, and Formation. | Email, name, subject key, entitlements, external user IDs. | Owned by shared identity resolution; Formation stores a normalized profile. |
| Concesión de acceso | Proof of right to use a resource, edition, or slot. | Code, origin, version scope, expiration, revocation, QR token, matricula reference. | Granted by system or admin action; evaluated per subject key or student document ID. |
| Matricula | Academic enrollment with progress and certificate linkage. | Code, state, progress percentage, QR token, certificate code, edition code. | Tied to a program and student; drives classroom access and personal library display. |
| Programa and Lección | Curriculum structure and lesson content. | Slug, modules, lessons, blocks, duration, preview flag. | Editorial content; classroom access depends on matricula, preview, or operator role. |
| Entrega práctica | Practical evidence submission and review artifact. | Text, private file, revision state, rubric scores, peer reviews, privacy, consent timestamps. | Owned by the titular; public portfolio requires approval plus explicit consent. |
| Proyecto and Hito | Applied project workspace and milestone tracking. | Title, domain, state, milestones, follow-up windows, transfer classification. | Private student workspace; follow-up records support 30/60/90-day transfer measurement. |
| Certificado | Verifiable completion record. | Verification code, holder snapshot, program title, hours, rubric level, competencies, integrity hash. | Issued after completion rules; revocation changes verification status. |
| Colección de usuario | Private bookmark organization. | Name, description, favorite flag, resource references. | Private to the authenticated user; does not grant access to restricted resources. |

**Section sources**
- [mi-biblioteca-loader.ts:8-61](file://src/lib/mi-biblioteca-loader.ts#L8-L61)
- [mi-biblioteca-loader.ts:67-185](file://src/lib/mi-biblioteca-loader.ts#L67-L185)
- [mi-biblioteca-loader.ts:187-259](file://src/lib/mi-biblioteca-loader.ts#L187-L259)
- [kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)
- [verificar-codigo.astro:38-89](file://src/pages/verificar/[codigo].astro#L38-L89)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Discovered : "Public catalog"
Discovered --> Enrolling : "Free acquisition or checkout"
Enrolling --> ActiveGrant : "Grant activated"
ActiveGrant --> Classroom : "Open lesson"
Classroom --> Submitted : "Submit practical evidence"
Submitted --> UnderReview : "Pending instructor review"
UnderReview --> Approved : "Rubric evaluation"
Approved --> PrivateEvidence : "Privacy set to private"
Approved --> PublicPortfolio : "Consent granted"
PublicPortfolio --> PrivateEvidence : "Consent revoked"
Approved --> Certified : "Certificate issued"
Certified --> Verified : "Third-party verification"
ActiveGrant --> Historical : "Revoked or expired"
```

**Diagram sources**
- [free-acquisition-handler.ts:113-168](file://src/lib/free-acquisition-handler.ts#L113-L168)
- [free-acquisition-handler.ts:220-248](file://src/lib/free-acquisition-handler.ts#L220-L248)
- [mi-biblioteca-loader.ts:114-139](file://src/lib/mi-biblioteca-loader.ts#L114-L139)
- [kh-portfolio-core.mjs:74-89](file://src/lib/kh-portfolio-core.mjs#L74-L89)
- [verificar-codigo.astro:22-23](file://src/pages/verificar/[codigo].astro#L22-L23)

### Data ownership boundaries

- Identity and session data live in the portal session store and estudiante profile.
- Access rights are derived from concesiones de acceso evaluated against subject key or student document ID.
- Academic progress belongs to the matricula linked to a program and student.
- Practical evidence belongs to the titular; public visibility requires both approval and current consent.
- Certificates are issued records; revocation affects verification but preserves auditability.
- Private collections organize reading but never override access control.

**Section sources**
- [portal-auth.ts:50-115](file://src/lib/portal-auth.ts#L50-L115)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [mi-biblioteca-loader.ts:43-61](file://src/lib/mi-biblioteca-loader.ts#L43-L61)
- [kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)

## Key Constraints & Boundaries

### Access and security constraints

- Classroom access requires an active or completed matricula, a free preview lesson, or operator preview mode.
- Protected downloads and portfolio files are accessed through API endpoints, not public storage URLs.
- Magic links are short-lived and single-use; portal sessions expire after seven days.
- SSO payloads include nonce anti-replay protection.
- Portfolio consent can be revoked at any time by the titular.
- Peer review forbids self-review and requires eligible enrollment in the same program.

**Section sources**
- [aula-programa-leccion.astro:174-181](file://src/pages/aula/[programa]/[leccion].astro#L174-L181)
- [auth-magic.astro:1-21](file://src/pages/auth/magic.astro#L1-L21)
- [portal-auth.ts:10-12](file://src/lib/portal-auth.ts#L10-L12)
- [portal-auth.ts:147-168](file://src/lib/portal-auth.ts#L147-L168)
- [portal-auth.ts:229-260](file://src/lib/portal-auth.ts#L229-L260)
- [kh-portfolio-core.mjs:131-177](file://src/lib/kh-portfolio-core.mjs#L131-L177)

### Commercial and enrollment constraints

- Presale offers are rejected by free acquisition.
- Readiness checks block enrollment when publication conditions are not met.
- Free acquisition requires a free offer; paid offers must go through checkout.
- Edition capacity is enforced by counting active grants and distinct subjects.
- Events require an open edition before enrollment.
- Institutional seats can be assigned and revoked by coordinators.

**Section sources**
- [free-acquisition-handler.ts:77-100](file://src/lib/free-acquisition-handler.ts#L77-L100)
- [free-acquisition-handler.ts:102-111](file://src/lib/free-acquisition-handler.ts#L102-L111)
- [free-acquisition-handler.ts:143-168](file://src/lib/free-acquisition-handler.ts#L143-L168)
- [mi-aprendizaje-licencias.astro:155-183](file://src/pages/mi-aprendizaje/licencias.astro#L155-L183)

### Pedagogical and certification constraints

- Quizzes measure comprehension and do not replace practical performance.
- Certification relies on observable performance, rubric scoring, and validated competencies.
- Open Badges 3.0 assertions require a non-revoked certificate and minimum execution level.
- Public portfolio evidence must be approved and explicitly authorized.
- Transfer follow-up uses configurable windows such as 30/60/90 days.

**Section sources**
- [aula-programa-leccion.astro:369-446](file://src/pages/aula/[programa]/[leccion].astro#L369-L446)
- [verificar-codigo.astro:64-89](file://src/pages/verificar/[codigo].astro#L64-L89)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)
- [mi-aprendizaje-proyectos.astro:263-315](file://src/pages/mi-aprendizaje/proyectos.astro#L263-L315)

### Integration boundaries

- Authentication integrates with the shared Reservas user account and optional IwaGranja identity.
- Free acquisition may create reservations in the Reservas system when slots apply.
- Content, grants, matriculas, certificates, and portfolio artifacts are stored in Strapi.
- Portal sessions are stored in Redis with defined TTLs.
- External video providers are embedded through allowed embed URLs.

**Section sources**
- [auth-login.astro:13-20](file://src/pages/auth/login.astro#L13-L20)
- [free-acquisition-handler.ts:170-218](file://src/lib/free-acquisition-handler.ts#L170-L218)
- [mi-biblioteca-loader.ts:18-33](file://src/lib/mi-biblioteca-loader.ts#L18-L33)
- [portal-auth.ts:117-145](file://src/lib/portal-auth.ts#L117-L145)
- [aula-programa-leccion.astro:192-199](file://src/pages/aula/[programa]/[leccion].astro#L192-L199)