# Personal space: library, portfolio and community

<cite>
**Referenced Files in This Document**
- [src/pages/mi-aprendizaje/index.astro](file://src/pages/mi-aprendizaje/index.astro)
- [src/pages/mi-aprendizaje/agenda.astro](file://src/pages/mi-aprendizaje/agenda.astro)
- [src/pages/mi-aprendizaje/licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [src/pages/mi-aprendizaje/proyectos.astro](file://src/pages/mi-aprendizaje/proyectos.astro)
- [src/pages/portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [src/pages/comunidad/index.astro](file://src/pages/comunidad/index.astro)
- [src/lib/mi-biblioteca-loader.ts](file://src/lib/mi-biblioteca-loader.ts)
- [src/lib/kh-events-core.mjs](file://src/lib/kh-events-core.mjs)
- [src/lib/kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [src/lib/kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
- [src/lib/kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts)
- [src/pages/api/comunidad/index.ts](file://src/pages/api/comunidad/index.ts)
- [src/pages/api/mi-aprendizaje/proyectos.ts](file://src/pages/api/mi-aprendizaje/proyectos.ts)
</cite>

## Product Overview

The learner’s personal area is the authenticated “Mi Aprendizaje” experience of the Iwagé Conocimiento training portal. It is not a generic dashboard; it is a consent-driven workspace where each learner owns their library, licenses, agenda, applied projects, portfolio visibility settings, and community participation.

Target users are learners enrolled through paid acquisition, free acquisition, institutional license, or partner cohort. The core value is that everything shown belongs to the authenticated learner, every public artifact requires explicit revocable consent, and private evidence never becomes public without approval plus authorization.

Applicable scenarios include:

- A learner opens “Mi Biblioteca y Aprendizaje” and sees only resources they can access, grouped by active rights, history, favorites, collections, agenda, projects, licenses and portfolio.
- A learner attends a workshop or event and presents a QR pass or exports an `.ics` calendar invitation.
- A learner creates a real-world project, records milestones and 30/60/90-day follow-up checks.
- A learner chooses whether practical evidence stays private, becomes anonymized, or is published with attribution.
- A learner contributes questions, field reports or solutions to the curated community and can revoke publication consent at any time.

This page describes capabilities, user flows and business rules rather than implementation details. Technical references are limited to file paths when needed for traceability.

**Section sources**
- [src/pages/mi-aprendizaje/index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [src/pages/mi-aprendizaje/agenda.astro:78-99](file://src/pages/mi-aprendizaje/agenda.astro#L78-L99)
- [src/pages/mi-aprendizaje/proyectos.astro:37-55](file://src/pages/mi-aprendizaje/proyectos.astro#L37-L55)
- [src/pages/portafolio/index.astro:25-46](file://src/pages/portafolio/index.astro#L25-L46)
- [src/pages/comunidad/index.astro:65-91](file://src/pages/comunidad/index.astro#L65-L91)

## Core Business Flows

### Library entry flow

The library is the central navigation point. After authentication, the learner sees active rights, historical rights, favorites and collections, links to agenda, projects, open portfolio and institutional licenses. Active items show origin, resource type, version scope, edition, progress and authorized downloads. Historical items show revoked or expired rights while preserving commercial history, academic progress and certificates.

```mermaid
flowchart TD
Start["Learner opens Mi Aprendizaje"] --> Auth["Portal session validated"]
Auth --> LoadLibrary["Load personal library by identity"]
LoadLibrary --> Split["Split into active and historical items"]
Split --> Active["Active rights view"]
Split --> History["Historical rights view"]
Active --> Collections["Favorites and collections view"]
Active --> Agenda["Agenda and QR passes"]
Active --> Projects["Projects and LTEM"]
Active --> Licenses["Institutional licenses"]
Active --> Portfolio["Open portfolio"]
```

**Diagram sources**
- [src/pages/mi-aprendizaje/index.astro:19-105](file://src/pages/mi-aprendizaje/index.astro#L19-L105)
- [src/pages/mi-aprendizaje/index.astro:107-221](file://src/pages/mi-aprendizaje/index.astro#L107-L221)

### Agenda and QR pass flow

The agenda unifies events from grants, legacy enrollments and reservations into one chronological schedule. Learners see current, upcoming, pending payment, completed and canceled entries. For eligible items, they can export an `.ics` calendar invitation and present a QR pass for check-in. Attendance confirmation is displayed when available.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant AgendaPage as "Agenda Page"
participant EventsCore as "Events Core"
participant Strapi as "Strapi Data"
Learner->>AgendaPage : Open Mi Agenda
AgendaPage->>Strapi : Load library and enrollments
AgendaPage->>EventsCore : Build personal agenda entries
EventsCore-->>AgendaPage : Unified chronological entries
AgendaPage->>AgendaPage : Generate QR codes and .ics URLs
Learner->>AgendaPage : Export calendar or present QR
```

**Diagram sources**
- [src/pages/mi-aprendizaje/agenda.astro:21-55](file://src/pages/mi-aprendizaje/agenda.astro#L21-L55)
- [src/lib/kh-events-core.mjs:532-694](file://src/lib/kh-events-core.mjs#L532-L694)

### Project and transfer flow

Projects represent real applications outside the classroom. Each project has a domain, configurable follow-up windows and milestones. Follow-up checks record whether transfer was autonomous, assisted or not achieved. The LTEM dashboard separates participation, comprehension, observable performance, transfer and documented impact so vanity metrics cannot be confused with competence.

```mermaid
flowchart TD
Create["Create personal project"] --> Milestones["Add executable milestones"]
Milestones --> Windows["Compute 30/60/90 day follow-up windows"]
Windows --> Checkins["Record field check-ins"]
Checkins --> Classification["Classify transfer as autonomous, assisted or not transferred"]
Classification --> Ltem["Update LTEM dashboard layers"]
Ltem --> PortfolioConsent["Evidence privacy remains revocable"]
```

**Diagram sources**
- [src/pages/mi-aprendizaje/proyectos.astro:138-316](file://src/pages/mi-aprendizaje/proyectos.astro#L138-L316)
- [src/lib/kh-projects-core.mjs:251-356](file://src/lib/kh-projects-core.mjs#L251-L356)

### Portfolio consent flow

Every practical delivery starts private. Only after rubric approval and explicit learner authorization does it become eligible for the open portfolio. The learner can revoke consent at any time, which hides the contribution even if it was previously approved.

```mermaid
stateDiagram-v2
[*] --> PrivateOwner
PrivateOwner --> AnonymizedPortfolio : "Approval + consent"
PrivateOwner --> AuthorizedAttributedPortfolio : "Approval + consent with alias"
AnonymizedPortfolio --> PrivateOwner : "Revoke consent"
AuthorizedAttributedPortfolio --> PrivateOwner : "Revoke consent"
```

**Diagram sources**
- [src/lib/kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [src/pages/mi-aprendizaje/proyectos.astro:322-369](file://src/pages/mi-aprendizaje/proyectos.astro#L322-L369)

### Community participation flow

Community contributions are linked to real published resources. They require explicit consent before moderation. Contributions enter moderation, then become public only when published or resolved. Learners can recognize useful contributions without self-recognition, and authors can revoke consent to hide their own contribution.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant CommunityPage as "Community Page"
participant Api as "Community API"
participant Strapi as "Strapi Data"
Learner->>CommunityPage : Submit question, report or solution
CommunityPage->>Api : POST create with consent
Api->>Strapi : Create contribution in moderation
Api-->>CommunityPage : Moderation queued
Learner->>CommunityPage : Recognize useful contribution
CommunityPage->>Api : POST recognize
Api->>Strapi : Update recognition count
Learner->>CommunityPage : Revoke consent
CommunityPage->>Api : POST revoke_consent
Api->>Strapi : Hide contribution
```

**Diagram sources**
- [src/pages/comunidad/index.astro:95-150](file://src/pages/comunidad/index.astro#L95-L150)
- [src/pages/api/comunidad/index.ts:77-163](file://src/pages/api/comunidad/index.ts#L77-L163)
- [src/pages/api/comunidad/index.ts:165-215](file://src/pages/api/comunidad/index.ts#L165-L215)

**Section sources**
- [src/pages/mi-aprendizaje/index.astro:107-221](file://src/pages/mi-aprendizaje/index.astro#L107-L221)
- [src/pages/mi-aprendizaje/agenda.astro:54-76](file://src/pages/mi-aprendizaje/agenda.astro#L54-L76)
- [src/pages/mi-aprendizaje/proyectos.astro:57-136](file://src/pages/mi-aprendizaje/proyectos.astro#L57-L136)
- [src/pages/comunidad/index.astro:158-225](file://src/pages/comunidad/index.astro#L158-L225)

## Feature Module List

### Library module

Responsibility: consolidate all access grants, enrollments, editions, versions and downloadable assets into a single learner-owned list.

User value: the learner sees what they can actually use right now, what is expiring or revoked, and how to reach the first lesson, resource card, calendar or certificate.

Acceptance criteria:

- Active rights are separated from revoked or expired rights.
- Resource type, brand, category, edition, version scope and license snapshot are visible.
- Academic progress is shown per enrollment when available.
- Authorized versions and files are listed with size and download link.
- Favorites and collections organize reading but do not grant protected access.

**Section sources**
- [src/pages/mi-aprendizaje/index.astro:29-113](file://src/pages/mi-aprendizaje/index.astro#L29-L113)
- [src/pages/mi-aprendizaje/index.astro:223-474](file://src/pages/mi-aprendizaje/index.astro#L223-L474)
- [src/lib/mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)

### Agenda module

Responsibility: build a unified personal agenda across grants, enrollments and reservations, compute temporal state, generate QR passes and `.ics` invitations.

User value: the learner knows what is happening now, what is coming, what needs payment or check-in, and how to add events to their calendar.

Acceptance criteria:

- Entries are classified as in progress, upcoming, pending payment, scheduled, completed or canceled.
- QR passes appear only when available.
- `.ics` export is available for eligible items.
- Attendance confirmation is displayed when recorded.
- Session agendas are shown when present.

**Section sources**
- [src/pages/mi-aprendizaje/agenda.astro:18-76](file://src/pages/mi-aprendizaje/agenda.astro#L18-L76)
- [src/pages/mi-aprendizaje/agenda.astro:101-256](file://src/pages/mi-aprendizaje/agenda.astro#L101-L256)
- [src/lib/kh-events-core.mjs:532-694](file://src/lib/kh-events-core.mjs#L532-L694)

### Institutional licenses module

Responsibility: allow redeeming institutional codes, showing assigned licenses and providing coordinator actions for seats, assignments and revocations.

User value: institutional beneficiaries activate access through codes, while coordinators manage seats and view aggregated cohort metrics.

Acceptance criteria:

- Redeem action validates code and assigns seat when valid.
- Assigned licenses show organization, status, code and linked resources.
- Coordinators can assign seats by email and name.
- Coordinators can revoke active seats.
- Cohort evidence query returns linked cohorts when available.

**Section sources**
- [src/pages/mi-aprendizaje/licencias.astro:21-60](file://src/pages/mi-aprendizaje/licencias.astro#L21-L60)
- [src/pages/mi-aprendizaje/licencias.astro:74-186](file://src/pages/mi-aprendizaje/licencias.astro#L74-L186)
- [src/pages/mi-aprendizaje/licencias.astro:189-279](file://src/pages/mi-aprendizaje/licencias.astro#L189-L279)

### Projects and LTEM module

Responsibility: manage personal applied projects, milestones, follow-up windows, transfer checks and privacy controls for practical evidence.

User value: the learner moves from learning to real application, tracks measurable follow-ups and keeps full control over portfolio visibility.

Acceptance criteria:

- Project title, domain, description and optional base resource are validated.
- Milestones support editable states and app origins.
- Follow-up days come from presets or normalized custom schedules.
- Transfer classification is restricted to allowed values.
- Evidence privacy defaults to owner-only and supports revocation.

**Section sources**
- [src/pages/mi-aprendizaje/proyectos.astro:138-316](file://src/pages/mi-aprendizaje/proyectos.astro#L138-L316)
- [src/pages/mi-aprendizaje/proyectos.astro:322-369](file://src/pages/mi-aprendizaje/proyectos.astro#L322-L369)
- [src/lib/kh-projects-core.mjs:77-249](file://src/lib/kh-projects-core.mjs#L77-L249)
- [src/lib/kh-projects-core.mjs:296-452](file://src/lib/kh-projects-core.mjs#L296-L452)

### Open portfolio module

Responsibility: render only approved, consented, publicly eligible practical deliveries.

User value: external viewers see real applications with rubric level, peer review count and optional public attachment, without exposing private data.

Acceptance criteria:

- Only deliveries with revision state approved and eligible privacy are shown.
- Revoked consent removes the contribution even if previously approved.
- Anonymous mode hides the author name.
- Authorized attribution shows the public alias when provided.
- Public attachments are served through a controlled endpoint.

**Section sources**
- [src/pages/portafolio/index.astro:8-23](file://src/pages/portafolio/index.astro#L8-L23)
- [src/pages/portafolio/index.astro:40-100](file://src/pages/portafolio/index.astro#L40-L100)
- [src/lib/kh-portfolio-core.mjs:74-129](file://src/lib/kh-portfolio-core.mjs#L74-L129)

### Community module

Responsibility: collect moderated contributions linked to resources, track white-hat recognition and enforce revocable publication consent.

User value: learners share field knowledge constructively without gamified points, and authors retain final control over publication.

Acceptance criteria:

- Contribution content length is between 10 and 3000 characters.
- Explicit consent is required before submission.
- Contributions enter moderation before becoming public.
- Authors cannot recognize their own contribution.
- Consent revocation hides the contribution.

**Section sources**
- [src/pages/comunidad/index.astro:95-150](file://src/pages/comunidad/index.astro#L95-L150)
- [src/pages/comunidad/index.astro:158-225](file://src/pages/comunidad/index.astro#L158-L225)
- [src/lib/kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [src/lib/kh-comunidad-core.mjs:111-142](file://src/lib/kh-comunidad-core.mjs#L111-L142)

## Data & State

### Ownership boundaries

| Area | Owner | Visibility rule |
|---|---|---|
| Library items | Authenticated learner | Loaded by subject key, student document ID or email |
| Agenda entries | Authenticated learner | Unified from grants, enrollments and reservations |
| Projects and milestones | Authenticated learner | Ownership validated before mutation |
| Practical evidence | Student titular | Starts private; public only after approval and consent |
| Portfolio cards | Public audience | Only approved and consented deliveries |
| Community contributions | Author | Moderated, then public only with consent |
| Institutional licenses | Organization and assigned beneficiary | Seat-based activation and coordination |

### Key state transitions

- Grant: granted → active → revoked or expired.
- Enrollment: active → completed or revoked.
- Event entry: upcoming → in progress → completed or canceled.
- Project: draft → active → paused → completed or archived.
- Milestone: pending → in progress → completed.
- Follow-up check: future → next → completed or overdue.
- Evidence: private → anonymized portfolio → authorized attributed portfolio → private on revocation.
- Community contribution: pending → published or resolved → hidden on revocation.

### Data ownership model

```mermaid
erDiagram
ESTUDIANTE ||--o{ CONCESION_ACCESO : receives
ESTUDIANTE ||--o{ MATRICULA : enrolls
ESTUDIANTE ||--o{ PROYECTO_USUARIO : owns
PROYECTO_USUARIO ||--o{ HITO_PROYECTO : contains
PROYECTO_USUARIO ||--o{ ENTREGA_PRACTICA : produces
LICENCIA_INSTITUCIONAL ||--o{ ASIENTO : assigns
ENTREGA_PRACTICA ||--|| ESTUDIANTE : belongs_to
PROYECTO_USUARIO ||--|| ESTUDIANTE : owned_by
```

**Diagram sources**
- [src/lib/mi-biblioteca-loader.ts:48-185](file://src/lib/mi-biblioteca-loader.ts#L48-L185)
- [src/lib/kh-projects-core.mjs:296-356](file://src/lib/kh-projects-core.mjs#L296-L356)
- [src/lib/kh-portfolio-core.mjs:74-89](file://src/lib/kh-portfolio-core.mjs#L74-L89)

**Section sources**
- [src/lib/mi-biblioteca-loader.ts:8-261](file://src/lib/mi-biblioteca-loader.ts#L8-L261)
- [src/lib/kh-projects-core.mjs:251-356](file://src/lib/kh-projects-core.mjs#L251-L356)
- [src/lib/kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [src/lib/kh-comunidad-core.mjs:28-41](file://src/lib/kh-comunidad-core.mjs#L28-L41)

## Key Constraints & Boundaries

### Consent-driven visibility

Private materials never have public URLs. Downloads use asset keys routed through controlled endpoints. Portfolio artifacts require both rubric approval and explicit revocable consent. Community contributions require explicit consent before moderation and remain hidden after revocation.

### Authentication boundary

Personal pages redirect unauthenticated requests to the reservation portal login. APIs return authentication errors when no portal session is present. Identity resolution uses subject key, student document ID or email.

### Privacy and legal constraint

Practical evidence remains private until the titular authorizes publication. The system records publication and revocation timestamps. Public portfolio queries filter by approved revision state and eligible privacy levels.

### Non-functional constraints

- Library loading uses parallel requests for library data and legacy enrollments.
- Agenda building deduplicates entries by stable keys.
- Recommendations are capped at three to avoid cognitive overload.
- Calendar generation follows RFC 5545 conventions.
- Error handling uses graceful fallbacks for failed data loads.

### Integration boundaries

- Library and agenda depend on Strapi content for grants, enrollments, editions, resources and assets.
- Projects and portfolio depend on Strapi user projects, milestones and practical deliveries.
- Community depends on Strapi contributions and knowledge resources.
- Agenda integrates with reservation references when present.
- Learning events are emitted for project creation, milestone completion, transfer follow-up, portfolio consent changes and community submissions.

**Section sources**
- [src/pages/mi-aprendizaje/index.astro:19-22](file://src/pages/mi-aprendizaje/index.astro#L19-L22)
- [src/pages/mi-aprendizaje/agenda.astro:13-16](file://src/pages/mi-aprendizaje/agenda.astro#L13-L16)
- [src/pages/mi-aprendizaje/licencias.astro:11-15](file://src/pages/mi-aprendizaje/licencias.astro#L11-L15)
- [src/pages/mi-aprendizaje/proyectos.astro:19-22](file://src/pages/mi-aprendizaje/proyectos.astro#L19-L22)
- [src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts:15-44](file://src/pages/api/mi-aprendizaje/evidencias/consentimiento.ts#L15-L44)
- [src/pages/api/comunidad/index.ts:57-68](file://src/pages/api/comunidad/index.ts#L57-L68)
- [src/pages/api/mi-aprendizaje/proyectos.ts:46-70](file://src/pages/api/mi-aprendizaje/proyectos.ts#L46-L70)