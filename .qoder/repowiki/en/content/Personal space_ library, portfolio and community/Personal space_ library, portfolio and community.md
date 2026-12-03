# Personal space: library, portfolio and community

<cite>
**Referenced Files in This Document**
- [src/pages/mi-aprendizaje/index.astro](file://src/pages/mi-aprendizaje/index.astro)
- [src/pages/mi-aprendizaje/agenda.astro](file://src/pages/mi-aprendizaje/agenda.astro)
- [src/pages/mi-aprendizaje/licencias.astro](file://src/pages/mi-aprendizaje/licencias.astro)
- [src/pages/mi-aprendizaje/proyectos.astro](file://src/pages/mi-aprendizaje/proyectos.astro)
- [src/pages/portafolio/index.astro](file://src/pages/portafolio/index.astro)
- [src/pages/comunidad/index.astro](file://src/pages/comunidad/index.astro)
- [src/lib/kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [src/lib/kh-projects-core.mjs](file://src/lib/kh-projects-core.mjs)
- [src/lib/kh-licencias-core.mjs](file://src/lib/kh-licencias-core.mjs)
- [src/lib/kh-comunidad-core.mjs](file://src/lib/kh-comunidad-core.mjs)
</cite>

## Product Overview

The learner’s personal area is the authenticated “Mi Aprendizaje” experience of the Iwagé Conocimiento training portal. It is not a generic profile page; it is a consent-driven workspace where a learner manages what they have learned, what they can still access, what they are working on, when they must act, and how their real-world evidence may be shared.

The personal area serves four main situations:

| Situation | What the learner does | Why it matters |
|---|---|---|
| Library | See active rights, historical records, downloads, QR passes, collections and certificates. | The library is the entry point to learning, not just a list of purchased items. |
| Agenda | Confirm upcoming events, export calendar entries and present a QR pass for check-in. | Presence at workshops, field days or cohort sessions is recorded separately from course progress. |
| Licenses | Redeem an institutional code, see assigned seats and, if authorized, manage an organization’s cohort. | Institutional access is quota-based, time-bound and auditable by coordinator. |
| Projects and portfolio | Create applied projects, track milestones, record 30/60/90-day transfer checks and control visibility of practical evidence. | Real competence is demonstrated outside the classroom and only becomes public with revocable consent. |
| Community | Ask questions, share field reports, recognize useful contributions and revoke publication consent. | Community participation is curated, resource-linked and White Hat: no vanity points, no self-recognition. |

The design intent is that every visible outcome in this area comes from a verifiable action: enrollment, grant activation, attendance confirmation, rubric approval or explicit consent. Nothing is presented as proof of competence without its pedagogical layer.

## Core Business Flows

### Learner journey through the personal area

```mermaid
flowchart TD
Start["Authenticated learner opens Mi Aprendizaje"] --> Library["Mi Biblioteca: derechos vigentes, historial y colecciones"]
Library --> Decision{"Need agenda, license, project or portfolio?"}
Decision --> |"Events"| Agenda["Agenda: próximos eventos, .ics y pase QR"]
Decision --> |"Institutional access"| Licenses["Licencias: canjear código o panel de coordinador"]
Decision --> |"Applied work"| Projects["Proyectos: hitos, transferencia y consentimiento"]
Decision --> |"Public showcase"| Portfolio["Portafolio Abierto: evidencias aprobadas con consentimiento"]
Decision --> |"Peer exchange"| Community["Comunidad: aportes moderados y reconocimiento White Hat"]
Agenda --> Library
Licenses --> Library
Projects --> Portfolio
Portfolio --> Community
Community --> Library
```

This diagram shows user-facing navigation and business flow rather than server implementation details.

### Library flow

1. The learner authenticates through the portal session.
2. The system loads the personal library, legacy enrollments and private collections.
3. Active grants are separated from revoked or expired history.
4. Each item shows origin, version scope, edition, academic progress, downloadable versions and available actions.
5. Collections organize reading but do not replace access control.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant Portal as "Mi Biblioteca page"
participant Loader as "Personal library loader"
participant Strapi as "Strapi data"
participant Auth as "Portal session"
Learner->>Portal : Open /mi-aprendizaje
Portal->>Auth : Validate session
Auth-->>Portal : Subject key, document id, email
Portal->>Loader : Load library by identity
Loader->>Strapi : Fetch grants, enrollments, collections
Strapi-->>Loader : Items, matriculas, colecciones
Loader-->>Portal : Normalized library view
Portal-->>Learner : Active rights, history, favorites and collections
```

### Agenda flow

1. The agenda aggregates events derived from the library and extra enrollments.
2. Entries are classified as current, upcoming, pending scheduling, payment pending, completed or canceled.
3. A QR pass is generated when available.
4. The learner exports `.ics` calendar files and sees confirmation status.

```mermaid
flowchart TD
Entry["Library + enrollments"] --> Build["Build personal agenda entries"]
Build --> Classify["Classify temporal state"]
Classify --> Active["Active or upcoming"]
Classify --> History["Completed or canceled"]
Active --> Pass["Generate QR pass when available"]
Active --> Calendar["Export .ics calendar entry"]
History --> Archive["Show past or revoked history"]
```

### License redemption and coordination flow

1. The learner submits an institutional code.
2. The system validates license state, validity window and seat availability.
3. If already assigned, the request is idempotent.
4. If capacity allows, a seat is created.
5. Authorized coordinators can assign seats, revoke them and view aggregated cohort metrics.

```mermaid
sequenceDiagram
participant Learner as "Learner or Coordinator"
participant Page as "Licencias page"
participant Core as "Institutional license core"
participant Data as "Enrollments and certificates"
Learner->>Page : Submit institutional code
Page->>Core : Evaluate seat availability
Core->>Data : Read licenses, matriculas, certificates
Data-->>Core : Aggregated data
Core-->>Page : Available, idempotent or error
Page-->>Learner : Success, quota exceeded or inactive license
Note over Core : Coordinators can assign, revoke and summarize cohorts
```

### Project and portfolio consent flow

1. The learner creates a private applied project.
2. Milestones are tracked per application source.
3. Transfer follow-ups are recorded at configured days.
4. Practical evidence starts private.
5. After rubric approval and explicit consent, evidence appears in the open portfolio.
6. Consent can be revoked at any time.

```mermaid
stateDiagram-v2
[*] --> Private
Private --> Approved : "Rubric evaluation"
Approved --> Private : "Consent revoked"
Approved --> PublicAnonymized : "Anonymous sharing"
Approved --> PublicAttributed : "Attributed sharing"
PublicAnonymized --> Private : "Consent revoked"
PublicAttributed --> Private : "Consent revoked"
```

### Community participation flow

1. A learner selects a resource, contribution type and optional public alias.
2. Explicit consent is required before submission.
3. Moderation filters out non-public content.
4. Other learners can mark contributions useful without inflating scores.
5. The author can revoke consent and hide the contribution.

```mermaid
flowchart TD
Draft["Draft contribution"] --> Consent["Explicit consent checkbox"]
Consent --> Submission["Submit to moderation"]
Submission --> Public["Published or resolved"]
Public --> Recognition["White Hat recognition"]
Public --> Revocation["Author revokes consent"]
Revocation --> Hidden["Contribution hidden"]
```

## Feature Module List

### Library and collections

**Responsibility:** Show what the learner currently has access to, what changed, what can be downloaded and what they saved privately.

**User value:**
- Clear distinction between active rights and historical records.
- Visible origin, version scope, edition and expiration.
- Academic progress per enrollment.
- Download links for authorized assets.
- Private collections for organization, not access control.

**Acceptance criteria:**
- Active grants are separated from revoked or expired items.
- Collections cannot grant protected downloads.
- Legacy enrollments are shown alongside modern library items.
- QR passes are displayed when available.
- Certificates are linked when issued.

**Section sources**
- [src/pages/mi-aprendizaje/index.astro:19-105](file://src/pages/mi-aprendizaje/index.astro#L19-L105)
- [src/pages/mi-aprendizaje/index.astro:125-221](file://src/pages/mi-aprendizaje/index.astro#L125-L221)
- [src/pages/mi-aprendizaje/index.astro:223-474](file://src/pages/mi-aprendizaje/index.astro#L223-L474)
- [src/pages/mi-aprendizaje/index.astro:476-566](file://src/pages/mi-aprendizaje/index.astro#L476-L566)

### Agenda and QR passes

**Responsibility:** Present upcoming events, editions, schedules, calendar exports and QR passes.

**User value:**
- One place for all scheduled activities.
- Clear status badges for current, upcoming, pending and completed events.
- Attendance confirmation indicator.
- `.ics` export for external calendars.
- QR pass for check-in.

**Acceptance criteria:**
- Events are built from library items and extra enrollments.
- Completed or canceled events move to history.
- QR passes are only shown when a token exists.
- Dates are formatted in local timezone context.

**Section sources**
- [src/pages/mi-aprendizaje/agenda.astro:13-55](file://src/pages/mi-aprendizaje/agenda.astro#L13-L55)
- [src/pages/mi-aprendizaje/agenda.astro:78-116](file://src/pages/mi-aprendizaje/agenda.astro#L78-L116)
- [src/pages/mi-aprendizaje/agenda.astro:117-231](file://src/pages/mi-aprendizaje/agenda.astro#L117-L231)
- [src/pages/mi-aprendizaje/agenda.astro:234-257](file://src/pages/mi-aprendizaje/agenda.astro#L234-L257)

### Institutional licenses

**Responsibility:** Activate institutional access, show assigned seats and provide coordinator controls.

**User value:**
- Simple code redemption form.
- Visible active licenses and associated resources.
- Quota-aware assignment.
- Coordinator summary of usage, progress and certificates.
- Seat assignment and revocation for authorized users.

**Acceptance criteria:**
- Inactive, not started or expired licenses return clear errors.
- Existing assignments are idempotent.
- Quota limits are enforced.
- Only coordinators or operators see management controls.
- Progress averages and certificate counts are computed from matched enrollments.

**Section sources**
- [src/pages/mi-aprendizaje/licencias.astro:11-59](file://src/pages/mi-aprendizaje/licencias.astro#L11-L59)
- [src/pages/mi-aprendizaje/licencias.astro:62-123](file://src/pages/mi-aprendizaje/licencias.astro#L62-L123)
- [src/pages/mi-aprendizaje/licencias.astro:125-186](file://src/pages/mi-aprendizaje/licencias.astro#L125-L186)
- [src/lib/kh-licencias-core.mjs:66-142](file://src/lib/kh-licencias-core.mjs#L66-L142)
- [src/lib/kh-licencias-core.mjs:144-242](file://src/lib/kh-licencias-core.mjs#L144-L242)

### Projects, milestones and transfer tracking

**Responsibility:** Support applied projects, milestone updates and 30/60/90-day transfer follow-ups.

**User value:**
- Private project workspace.
- Configurable follow-up windows.
- Milestone states tied to application source.
- Transfer classification into autonomous, assisted or not transferred.
- LTEM dashboard layers that separate participation, comprehension, performance and impact.

**Acceptance criteria:**
- Project titles are validated and normalized.
- Domains are restricted to allowed values.
- Follow-up days are normalized and bounded.
- Transfer checks validate day range, classification and minimum evidence text.
- Next-step recommendations are capped at three.
- Participation and performance metrics are never mixed as equivalent competence.

**Section sources**
- [src/pages/mi-aprendizaje/proyectos.astro:19-35](file://src/pages/mi-aprendizaje/proyectos.astro#L19-L35)
- [src/pages/mi-aprendizaje/proyectos.astro:37-136](file://src/pages/mi-aprendizaje/proyectos.astro#L37-L136)
- [src/pages/mi-aprendizaje/proyectos.astro:138-319](file://src/pages/mi-aprendizaje/proyectos.astro#L138-L319)
- [src/lib/kh-projects-core.mjs:77-141](file://src/lib/kh-projects-core.mjs#L77-L141)
- [src/lib/kh-projects-core.mjs:194-284](file://src/lib/kh-projects-core.mjs#L194-L284)
- [src/lib/kh-projects-core.mjs:358-452](file://src/lib/kh-projects-core.mjs#L358-L452)
- [src/lib/kh-projects-core.mjs:454-577](file://src/lib/kh-projects-core.mjs#L454-L577)

### Portfolio with consent-driven visibility

**Responsibility:** Display only approved, consented practical evidence.

**User value:**
- Public cards show program, lesson, evidence, rubric level and peer review count.
- Anonymized and attributed options are clearly distinguished.
- Private attachments are only served when explicitly authorized.
- Learners can manage privacy directly from the project workspace.

**Acceptance criteria:**
- Only deliveries with `aprobada` revision state are considered.
- Only `compartible_anonimizada` or `publicable_autorizada` privacy levels are shown.
- Revoked consent removes the card even after prior approval.
- Public file URLs are generated per delivery and require authorization.

**Section sources**
- [src/pages/portafolio/index.astro:8-23](file://src/pages/portafolio/index.astro#L8-L23)
- [src/pages/portafolio/index.astro:25-101](file://src/pages/portafolio/index.astro#L25-L101)
- [src/lib/kh-portfolio-core.mjs:4-14](file://src/lib/kh-portfolio-core.mjs#L4-L14)
- [src/lib/kh-portfolio-core.mjs:16-89](file://src/lib/kh-portfolio-core.mjs#L16-L89)
- [src/lib/kh-portfolio-core.mjs:92-129](file://src/lib/kh-portfolio-core.mjs#L92-L129)

### Community participation

**Responsibility:** Curate resource-linked questions, field reports, answers and project calls.

**User value:**
- Contributions are grouped by type and resource.
- Public aliases protect personal contact information.
- White Hat recognition avoids score inflation.
- Authors can revoke consent and hide their own contributions.
- Moderation keeps the space safe and useful.

**Acceptance criteria:**
- Contribution type and content length are validated.
- Explicit consent is mandatory.
- Self-recognition is forbidden.
- Only published or resolved contributions appear publicly.
- Participation ladder summarizes regular contributors and mentors without vanity metrics.

**Section sources**
- [src/pages/comunidad/index.astro:17-62](file://src/pages/comunidad/index.astro#L17-L62)
- [src/pages/comunidad/index.astro:65-156](file://src/pages/comunidad/index.astro#L65-L156)
- [src/pages/comunidad/index.astro:158-253](file://src/pages/comunidad/index.astro#L158-L253)
- [src/lib/kh-comunidad-core.mjs:23-41](file://src/lib/kh-comunidad-core.mjs#L23-L41)
- [src/lib/kh-comunidad-core.mjs:71-106](file://src/lib/kh-comunidad-core.mjs#L71-L106)
- [src/lib/kh-comunidad-core.mjs:111-182](file://src/lib/kh-comunidad-core.mjs#L111-L182)

## Data & State

### Core learner data models

```mermaid
erDiagram
ESTUDIANTE {
string subject_key PK
string document_id
string email
string nombre
}
MATRICULA {
string document_id PK
string codigo
string estudiante_document_id FK
string programa_document_id FK
number progreso_pct
string certificado_codigo_verificacion
datetime asistencia_confirmada_at
}
LICENCIA_INSTITUCIONAL {
string codigo PK
string organizacion_nombre
string estado
json asientos_json
number cupo_maximo
datetime vigencia_desde
datetime vigencia_hasta
}
PROYECTO_USUARIO {
string document_id PK
string codigo
string subject_key FK
string titulo
string dominio
string estado
json seguimiento_dias_json
json seguimiento_checks_json
json impacto_json
boolean consentimiento_portafolio
}
ENTREGA_PRACTICA {
string document_id PK
string estado_revision
string privacidad
string evidencia_texto
json rubrica_evaluacion_json
json revisiones_pares_json
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
}
CONTRIBUCION_COMUNIDAD {
string codigo PK
string actor_subject_key FK
string tipo
string contenido_md
string estado_moderacion
json metadata_json
datetime consentimiento_publicacion_at
datetime consentimiento_revocado_at
}
ESTUDIANTE ||--o{ MATRICULA : "enrolls_in"
ESTUDIANTE ||--o{ PROYECTO_USUARIO : "owns"
ESTUDIANTE ||--o{ ENTREGA_PRACTICA : "submits"
ESTUDIANTE ||--o{ CONTRIBUCION_COMUNIDAD : "creates"
LICENCIA_INSTITUCIONAL ||--o{ MATRICULA : "grants_access"
```

### Key state transitions

| Model | Important states | Transition rule |
|---|---|---|
| Library grant | Active, revoked, expired | Access depends on grant origin, version scope and expiration. |
| Agenda entry | Current, upcoming, pending, payment pending, completed, canceled | Status reflects edition dates, payment and check-in. |
| Institutional license | Active, paused, expired, revoked | Activation requires valid window and available seats. |
| Project | Draft, active, paused, completed, archived | Milestones and follow-ups drive progress. |
| Milestone | Pending, in progress, completed | Completion date is recorded when marked completed. |
| Delivery privacy | Private, anonymized, authorized public | Owner can change consent at any time. |
| Community contribution | Pending, published, hidden, resolved | Publication requires consent and moderation. |

### Ownership boundaries

- **Learner owns:** library items under their identity, projects, deliverables, privacy choices and community contributions.
- **System owns:** access decisions, event aggregation, license validation, quota enforcement and moderation filters.
- **Coordinator owns:** seat assignment and revocation within their licensed organization.
- **Public audience owns:** read-only access to anonymized or authorized portfolio cards and moderated community posts.

## Key Constraints & Boundaries

### Privacy and consent constraints

- Practical evidence starts private.
- Portfolio visibility requires rubric approval plus explicit, revocable consent.
- Anonymous sharing hides the name; attributed sharing uses a sanitized public alias.
- Revoked consent removes public portfolio and community visibility.
- Personal emails are not exposed in public aliases or community cards.

### Access and security constraints

- Library, agenda, licenses and project pages require a valid portal session.
- Protected downloads and portfolio attachments are served through authorization endpoints.
- Institutional codes are hashed and validated against license state and quotas.
- Peer reviews forbid self-evaluation and require eligible enrollment.
- Community recognition forbids self-recognition.

### Pedagogical constraints

- Participation and quiz scores do not equal observable performance.
- Performance is tied to approved practical evidence and rubric levels.
- Transfer is measured at configured intervals, not only at completion.
- Impact is documented separately from execution.
- Next steps are limited to three concrete recommendations.

### Integration boundaries

- The personal area reads library, enrollments, collections, licenses, projects, deliveries and community data from Strapi-backed services.
- Agenda generation depends on library items and extra enrollments.
- Institutional license logic depends on seats, validity windows and operator roles.
- Portfolio rendering depends on delivery revision state, privacy and consent timestamps.
- Community rendering depends on moderation state and consent timestamps.

### Non-functional expectations

- Pages fail gracefully when backend calls are unavailable.
- Empty states guide the learner toward catalog exploration, enrollment or project creation.
- Feedback messages distinguish success from error.
- Public portfolio responses disable caching to respect consent changes.
- Labels use business terms such as active rights, edition, progress, transfer and consent instead of technical identifiers.