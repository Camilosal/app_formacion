# Agenda, events and attendance

<cite>
**Referenced Files in This Document**
- [kh-events-core.mjs](file://src/lib/kh-events-core.mjs)
- [agenda.astro](file://src/pages/mi-aprendizaje/agenda.astro)
- [codigo.ics.ts](file://src/pages/api/agenda/[codigo].ics.ts)
- [checkin.ts](file://src/pages/api/operacion/asistencia/checkin.ts)
- [asistencia.astro](file://src/pages/operacion/asistencia.astro)
- [kh06-events-agenda-checkin.test.mjs](file://tests/kh06-events-agenda-checkin.test.mjs)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-state)
- [Key Constraints & Boundaries](#key-constraints-boundaries)

## Product Overview

This page explains how learners and operators experience learning events, personal agendas, calendar invitations, and check-in or attendance confirmation in the Iwagé Conocimiento training portal. The system supports three kinds of scheduled experiences: workshops, events, and site activities. Learners can see their upcoming sessions, add them to a personal calendar, present a QR pass at an in-person session, and later view completed or cancelled history. Operators can confirm attendance for direct event enrollments and program cohort enrollments, view rosters by edition, and track confirmed versus pending participants.

The agenda is not only a list of dates. It also carries the operational state of each enrollment: whether payment is pending, whether the session is in progress, whether it has ended, or whether it was cancelled. Attendance confirmation updates that state and produces audit-friendly records without exposing private evidence files or learner data publicly.

## Core Business Flows

### Learner journey: discover, attend, and export

A learner opens **Mi Agenda**. The page authenticates the learner, loads their personal library, extra cohort enrollments, and any reservations linked to the same resource or grant. It then builds one unified chronological agenda that includes:

- Direct event grants from the access-grant record.
- Legacy cohort enrollments with an edition.
- Shared reservations when they match the same resource or external reservation reference.

Each agenda entry shows its temporal state, such as upcoming, in progress, scheduled but unconfirmed, payment pending, completed, or cancelled. If the learner has a QR token, the page renders a small QR pass and offers an **.ics** calendar download. If the session has already been attended, the card shows “Attendance confirmed”.

```mermaid
flowchart TD
Start["Learner opens Mi Agenda"] --> Auth["Portal session validated"]
Auth --> Load["Load personal library, cohort enrollments, and reservations"]
Load --> Build["Build unified chronological agenda entries"]
Build --> Active{"Active or upcoming?"}
Active --> |Yes| ShowActive["Show active cards with status, schedule, and QR if available"]
Active --> |No| ShowHistory["Show past or cancelled history"]
ShowActive --> Calendar["Optional .ics calendar export"]
ShowActive --> Attend["Present QR or code at the event"]
ShowHistory --> End["Agenda read-only history"]
Calendar --> End
Attend --> End
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

### Operator journey: select edition, scan or click, confirm attendance

An operator logs into the operations panel and opens the **Asistencia** page. The page lists published editions and cohorts. When an edition is selected, the operator sees:

- Total active enrollees.
- Number of confirmed attendees.
- Number still pending.
- A per-participant row with name, email, enrollment code, optional QR token, and confirmation time.

The operator can either paste or scan a QR token, type an enrollment code, or use the one-click button next to a pending participant. On success, the system marks attendance, returns a short confirmation, refreshes the roster, and emits both a notification and a learning event.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant UI as "Asistencia page"
participant API as "Check-in API"
participant DB as "Enrollment and grant records"
participant Notify as "Notification service"
participant XAPI as "Learning event emitter"
Operator->>UI : Open Asistencia
UI->>API : GET editions and current roster
API->>DB : Query editions, grants, and matriculas
DB-->>API : Edition list and participants
API-->>UI : Roster and summary
Operator->>UI : Submit QR or enrollment code
UI->>API : POST check-in payload
API->>DB : Find matricula or concesion
DB-->>API : Record found
API->>DB : Mark asistencia_confirmada_at
API->>Notify : Send asistencia.confirmada notification
API->>XAPI : Emit verified_field_check learning event
API-->>UI : Success with alreadyChecked flag
UI->>UI : Refresh roster and summary
```

**Diagram sources**
- [asistencia.astro:67-191](file://src/pages/operacion/asistencia.astro#L67-L191)
- [checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [checkin.ts:125-318](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L318)

**Section sources**
- [agenda.astro:13-55](file://src/pages/mi-aprendizaje/agenda.astro#L13-L55)
- [agenda.astro:117-256](file://src/pages/mi-aprendizaje/agenda.astro#L117-L256)
- [asistencia.astro:13-64](file://src/pages/operacion/asistencia.astro#L13-L64)
- [asistencia.astro:67-191](file://src/pages/operacion/asistencia.astro#L67-L191)
- [checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [checkin.ts:125-318](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L318)

## Feature Module List

### Personal agenda for learners

**Responsibility:** Present one unified schedule across direct event grants, legacy cohort enrollments, and shared reservations.

**User value:** Learners see what is coming up, where it is held, who is facilitating, whether payment is pending, and whether they have already attended. They can also export a calendar invitation for the specific enrollment or cohort.

**Acceptance criteria:**
- Active items are separated from completed or cancelled history.
- Temporal states include in progress, upcoming, scheduled but unconfirmed, payment pending, completed, and cancelled.
- QR passes appear only when a token exists.
- Calendar links work only for records owned by the authenticated learner.
- Session blocks from the edition agenda are shown when present.

**Section sources**
- [agenda.astro:13-55](file://src/pages/mi-aprendizaje/agenda.astro#L13-L55)
- [agenda.astro:57-75](file://src/pages/mi-aprendizaje/agenda.astro#L57-L75)
- [agenda.astro:117-256](file://src/pages/mi-aprendizaje/agenda.astro#L117-L256)

### Agenda session validation and normalization

**Responsibility:** Validate structured session blocks for events and normalize times, titles, facilitators, locations, types, and ordering.

**User value:** Operators create predictable, readable agendas. Sessions are sorted by order, hours must be valid, and invalid input fails early with clear errors.

**Acceptance criteria:**
- Each session requires a title.
- Start and end times must follow HH:MM format.
- Invalid JSON or non-array input is rejected.
- Session types are restricted to approved values.
- Output is normalized and sorted by order.

**Section sources**
- [kh-events-core.mjs:87-139](file://src/lib/kh-events-core.mjs#L87-L139)
- [kh06-events-agenda-checkin.test.mjs:37-68](file://tests/kh06-events-agenda-checkin.test.mjs#L37-L68)

### Availability and slot configuration for events

**Responsibility:** Decide whether an event needs slot booking through the reservations system and build availability configuration from the edition.

**User value:** In-person and hybrid events can share capacity between the formación edition and app_reservas slots. Virtual-only events do not require slot booking.

**Acceptance criteria:**
- Resource type and edition modality determine whether slots are required.
- Explicit availability configuration is validated and normalized.
- Fallback availability uses edition start and end times, opening and closing hours, and maximum capacity.
- Capacity snapshots combine local enrollment counts and available reservation slots.

**Section sources**
- [kh-events-core.mjs:47-85](file://src/lib/kh-events-core.mjs#L47-L85)
- [kh-events-core.mjs:141-202](file://src/lib/kh-events-core.mjs#L141-L202)
- [kh-events-core.mjs:295-372](file://src/lib/kh-events-core.mjs#L295-L372)
- [kh-events-core.mjs:374-413](file://src/lib/kh-events-core.mjs#L374-L413)
- [kh06-events-agenda-checkin.test.mjs:16-35](file://tests/kh06-events-agenda-checkin.test.mjs#L16-L35)
- [kh06-events-agenda-checkin.test.mjs:70-107](file://tests/kh06-events-agenda-checkin.test.mjs#L70-L107)

### Event edition creation and validation

**Responsibility:** Validate and build an event edition payload attached to a knowledge resource or learning program.

**User value:** Operators can create editions for workshops, cohorts, events, days, and activities with controlled codes, states, modalities, capacity, dates, and agenda sessions.

**Acceptance criteria:**
- Edition code is required and normalized.
- State, event type, and modality are validated.
- Start date cannot be after end date.
- Agenda sessions and availability configuration are validated before saving.
- Creation requires a resource document ID or program document ID.

**Section sources**
- [kh-events-core.mjs:204-293](file://src/lib/kh-events-core.mjs#L204-L293)
- [kh06-events-agenda-checkin.test.mjs:37-68](file://tests/kh06-events-agenda-checkin.test.mjs#L37-L68)

### Calendar invitation export

**Responsibility:** Generate an RFC 5545-compliant **.ics** file for a grant or enrollment.

**User value:** Learners add their event to a personal calendar with title, description, location, URL, start time, and end time. The endpoint enforces ownership so another user cannot download someone else’s calendar file.

**Acceptance criteria:**
- Unauthorized requests return 401.
- Missing code returns 400.
- Unknown record returns 404.
- Non-owner request returns 403.
- Output is a text/calendar attachment with safe filename and no-store cache control.

**Section sources**
- [codigo.ics.ts:8-58](file://src/pages/api/agenda/[codigo].ics.ts#L8-L58)
- [codigo.ics.ts:60-113](file://src/pages/api/agenda/[codigo].ics.ts#L60-L113)
- [kh-events-core.mjs:415-470](file://src/lib/kh-events-core.mjs#L415-L470)
- [kh06-events-agenda-checkin.test.mjs:109-122](file://tests/kh06-events-agenda-checkin.test.mjs#L109-L122)

### Check-in and attendance confirmation

**Responsibility:** Confirm attendance for a matricula or a direct access grant using a QR token or enrollment code.

**User value:** Operators quickly verify identity, avoid double confirmation, and get immediate feedback. Attendance updates visible statistics and produces notifications and learning events.

**Acceptance criteria:**
- Only authenticated operators can call the endpoint.
- Either `qrToken` or `codigo` must be provided.
- Matricula in revoked, expired, or payment-pending state is rejected.
- Grant must be active.
- First confirmation writes `asistencia_confirmada_at`.
- Already-checked records return `alreadyChecked` without rewriting the timestamp.
- Notification and learning event emission are attempted even if they fail silently.
- Roster query returns merged grants and matriculas with confirmation status.

**Section sources**
- [checkin.ts:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [checkin.ts:125-318](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L318)
- [asistencia.astro:67-191](file://src/pages/operacion/asistencia.astro#L67-L191)

## Data & State

### Core models involved in agenda and attendance

| Model | Role in agenda and attendance | Key fields used by this feature | Ownership boundary |
|---|---|---|---|
| Event resource or edition | Defines whether something is a workshop, event, or activity, and whether it needs slot booking | Resource type, delivery modality, edition type, modality, start and end dates, maximum capacity, agenda sessions, availability configuration | Created by editorial or operations; consumed by learners and operators |
| Access grant | Represents direct event access without a full program | Code, subject key, student reference, QR token, state, confirmation timestamp, external reservation reference | Owned by the student; downloadable calendar is restricted to owner |
| Matricula | Represents program enrollment with an edition | Code, QR token, state, confirmation timestamp, program and edition references | Owned by the student; checked by operators during attendance |
| Reservation | Optional shared slot booking for physical or hybrid events | Code, state, reservation date, start and end times, person count | Linked to resource or grant reference; affects available capacity |
| Agenda session | Structured block inside an event edition | Order, title, start time, end time, facilitator, location, session type, description | Controlled by edition authoring |

```mermaid
erDiagram
EVENT_RESOURCE ||--o{ EVENT_EDITION : "has"
LEARNING_PROGRAM ||--o{ EVENT_EDITION : "can host"
EVENT_EDITION ||--o{ AGENDA_SESSION : "contains"
ACCESS_GRANT ||--|| STUDENT : "belongs to"
MATRICULA ||--|| STUDENT : "belongs to"
ACCESS_GRANT ||--o{ EVENT_EDITION : "references"
MATRICULA ||--o{ EVENT_EDITION : "references"
RESERVATION }o--|| EVENT_RESOURCE : "booked for"
```

[No sources needed since this diagram shows conceptual relationships among domain concepts rather than exact Strapi schema definitions]

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> PendingPayment : "enrolled or granted"
PendingPayment --> Upcoming : "payment accepted or free access"
Upcoming --> InProgress : "start time reached"
InProgress --> Completed : "end time reached"
Upcoming --> Cancelled : "edition cancelled or grant revoked"
InProgress --> Cancelled : "session cancelled"
Completed --> [*]
Cancelled --> [*]
```

[No sources needed since this diagram shows conceptual lifecycle states, not implementation details]

### Data ownership boundaries

- Learner-owned data includes the QR token, enrollment code, and confirmation timestamp.
- The `.ics` endpoint verifies that the requesting session matches the record owner by subject key or student document ID.
- Operators can read and update attendance for enrolled participants, but they do not own the learner’s personal agenda or private evidence.
- Attendance confirmation is idempotent: repeated check-ins do not overwrite the first confirmation timestamp.

**Section sources**
- [codigo.ics.ts:50-58](file://src/pages/api/agenda/[codigo].ics.ts#L50-L58)
- [checkin.ts:158-198](file://src/pages/api/operacion/asistencia/checkin.ts#L158-L198)
- [checkin.ts:237-293](file://src/pages/api/operacion/asistencia/checkin.ts#L237-L293)

## Key Constraints & Boundaries

### Identity and authorization

- The learner agenda requires a portal session. Unauthenticated users are redirected to the learning account page.
- The `.ics` endpoint requires authentication, validates the code, checks ownership, and returns 401, 400, 403, or 404 as appropriate.
- The check-in API requires an admin session and validates it before reading or writing enrollment data.

**Section sources**
- [agenda.astro:13-16](file://src/pages/mi-aprendizaje/agenda.astro#L13-L16)
- [codigo.ics.ts:8-20](file://src/pages/api/agenda/[codigo].ics.ts#L8-L20)
- [codigo.ics.ts:50-58](file://src/pages/api/agenda/[codigo].ics.ts#L50-L58)
- [checkin.ts:15-19](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L19)
- [checkin.ts:125-130](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L130)

### Input and business rules

- Agenda sessions require titles and valid HH:MM times.
- Edition creation requires a valid code, state, event type, modality, and parent resource or program.
- Availability configuration requires at least one valid weekday, valid opening and closing times, and a positive slot capacity.
- Event booking mode distinguishes virtual-only resources from those requiring reservation slots.
- Capacity snapshots combine local enrollment counts and available reservation slots.

**Section sources**
- [kh-events-core.mjs:87-139](file://src/lib/kh-events-core.mjs#L87-L139)
- [kh-events-core.mjs:141-202](file://src/lib/kh-events-core.mjs#L141-L202)
- [kh-events-core.mjs:204-293](file://src/lib/kh-events-core.mjs#L204-L293)
- [kh-events-core.mjs:295-413](file://src/lib/kh-events-core.mjs#L295-L413)

### Error handling and resilience

- Agenda loading uses graceful fallbacks so the page still renders when background calls fail.
- Calendar generation returns explicit error responses for unauthorized, missing, forbidden, unknown, or server errors.
- Check-in rejects invalid JSON, missing identifiers, inactive grants, and invalid matricula states.
- Notifications and learning events are attempted but failures do not break the primary attendance confirmation flow.

**Section sources**
- [agenda.astro:44-52](file://src/pages/mi-aprendizaje/agenda.astro#L44-L52)
- [codigo.ics.ts:8-20](file://src/pages/api/agenda/[codigo].ics.ts#L8-L20)
- [codigo.ics.ts:46-58](file://src/pages/api/agenda/[codigo].ics.ts#L46-L58)
- [codigo.ics.ts:108-113](file://src/pages/api/agenda/[codigo].ics.ts#L108-L113)
- [checkin.ts:132-143](file://src/pages/api/operacion/asistencia/checkin.ts#L132-L143)
- [checkin.ts:158-160](file://src/pages/api/operacion/asistencia/checkin.ts#L158-L160)
- [checkin.ts:237-239](file://src/pages/api/operacion/asistencia/checkin.ts#L237-L239)
- [checkin.ts:261-292](file://src/pages/api/operacion/asistencia/checkin.ts#L261-L292)

### Performance and integration notes

- The personal agenda merges multiple data sources and deduplicates by resource plus edition or grant code.
- QR images are generated client-side only when a token exists, avoiding unnecessary network calls.
- Roster queries load editions, grants, and matriculas together and compute summaries on the server.
- Availability configuration can fall back to edition dates and hours when explicit slot configuration is absent.

**Section sources**
- [agenda.astro:21-52](file://src/pages/mi-aprendizaje/agenda.astro#L21-L52)
- [kh-events-core.mjs:476-638](file://src/lib/kh-events-core.mjs#L476-L638)
- [checkin.ts:58-123](file://src/pages/api/operacion/asistencia/checkin.ts#L58-L123)
- [kh-events-core.mjs:295-372](file://src/lib/kh-events-core.mjs#L295-L372)