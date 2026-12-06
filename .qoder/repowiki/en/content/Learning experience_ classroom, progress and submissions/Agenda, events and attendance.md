# Agenda, events and attendance

<cite>
**Referenced Files in This Document**
- [kh-events-core.mjs](file://src/lib/kh-events-core.mjs)
- [agenda.astro](file://src/pages/mi-aprendizaje/agenda.astro)
- [.ics API route](file://src/pages/api/agenda/[codigo].ics.ts)
- [checkin API route](file://src/pages/api/operacion/asistencia/checkin.ts)
- [Attendance UI](file://src/pages/operacion/asistencia.astro)
- [Learning event schema](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json)
- [KH-06 test suite](file://tests/kh06-events-agenda-checkin.test.mjs)
- [recordatorios internal endpoint](file://src/pages/api/internal/recordatorios.ts)
- [recordatorios core](file://src/lib/recordatorios-core.mjs)
- [notification dispatcher](file://src/lib/notificar.ts)
- [KH-11 booking saga](file://src/lib/kh11-booking-saga.mjs)
- [Jitsi meeting notification tests](file://tests/kh11-jitsi-meeting-notifications.test.mjs)
- [KH-11 accompaniment core](file://src/lib/kh11-mi-acompanamiento-core.mjs)
</cite>

## Product Overview

This document explains how learners see their learning events, personal agenda, QR passes and calendar invitations, and how operators confirm physical or hybrid check-in. It also covers SMTP-native reminders, KH-11 prepaid booking saga integration, and Jitsi meeting notifications as part of the learner and operator experience.

The Hub Iwagé training portal offers a public catalog of programs, live workshops, cohorts and activities. Learners enroll through paid checkout, free acquisition or institutional licenses. When an offering is a workshop, cohort, event or activity with physical or hybrid attendance, the system creates an **EventEdition** that can include sessions, location, instructor, capacity and slot availability. Attendance is recorded by scanning the learner’s QR pass or entering its enrollment code.

The agenda experience answers three questions for learners:

1. What events am I enrolled in?
2. When are they, where are they and what sessions will happen?
3. How do I present my QR pass and add the event to my calendar?

The operator experience answers:

1. Who is enrolled in this edition or event?
2. Who has already checked in?
3. How do I record attendance without losing data if the same person is scanned twice?
4. How do scheduled reminders, booking saga reconciliation and meeting notifications affect what learners receive before and during an event?

The system supports two main enrollment paths:

- **Program matriculas**: enrollment linked to a LearningProgram and CohortEdition.
- **Direct access grants**: enrollment linked directly to a KnowledgeResource EventEdition without a full program.

Both paths can show up in the learner agenda and both can be used for check-in.

**Section sources**
- [kh-events-core.mjs:8-11](file://src/lib/kh-events-core.mjs#L8-L11)
- [kh-events-core.mjs:98-136](file://src/lib/kh-events-core.mjs#L98-L136)
- [agenda.astro:78-99](file://src/pages/mi-aprendizaje/agenda.astro#L78-L99)
- [checkin API route:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)

## Core Business Flows

### Learner agenda flow

A learner opens **Mi Agenda**. The page authenticates them, loads their personal library and matching matriculas, then builds one unified chronological list of events.

```mermaid
flowchart TD
Start["Learner opens Mi Agenda"] --> Auth["Validate portal session"]
Auth --> LoadLibrary["Load personal library items"]
LoadLibrary --> LoadMatriculas["Load student matriculas"]
LoadMatriculas --> BuildAgenda["Build unified agenda entries"]
BuildAgenda --> Classify["Classify each entry as active or history"]
Classify --> ShowActive["Show upcoming, in progress and pending payments"]
Classify --> ShowHistory["Show completed or cancelled events"]
ShowActive --> Actions["Add .ics calendar invitation<br/>View resource card<br/>Show QR pass when available"]
```

**Diagram sources**
- [agenda.astro:13-55](file://src/pages/mi-aprendizaje/agenda.astro#L13-L55)
- [agenda.astro:117-229](file://src/pages/mi-aprendizaje/agenda.astro#L117-L229)
- [kh-events-core.mjs:532-694](file://src/lib/kh-events-core.mjs#L532-L694)

Key rules visible to learners:

- Active entries include events that are not yet finished or cancelled.
- History includes completed and cancelled events.
- Events can be classified as pending payment, scheduled but without a date, upcoming, in progress, completed or cancelled.
- A QR pass is shown when the grant or matricula carries a QR token.
- A `.ics` calendar link is generated from the access code or matricula code.
- Session agendas are displayed when the EventEdition contains structured sessions.

### Calendar invitation flow

When a learner clicks **Add to calendar**, the system generates an RFC 5545 `.ics` file. The endpoint requires a portal session and verifies that the requester owns the referenced access grant or matricula.

```mermaid
sequenceDiagram
participant Learner as "Learner"
participant AgendaPage as "Mi Agenda"
participant IcsApi as ".ics API route"
participant Strapi as "Strapi"
participant Calendar as "External calendar app"
Learner->>AgendaPage : Open agenda
AgendaPage->>IcsApi : GET /api/agenda/{codigo}.ics
IcsApi->>IcsApi : Validate portal session
IcsApi->>Strapi : Find access grant or matricula
Strapi-->>IcsApi : Record with owner identity
IcsApi->>IcsApi : Verify ownership
IcsApi->>Calendar : Return .ics calendar file
Calendar-->>Learner : Event added to calendar
```

**Diagram sources**
- [.ics API route:8-58](file://src/pages/api/agenda/[codigo].ics.ts#L8-L58)
- [.ics API route:60-107](file://src/pages/api/agenda/[codigo].ics.ts#L60-L107)
- [kh-events-core.mjs:483-526](file://src/lib/kh-events-core.mjs#L483-L526)

Business rules for the calendar file:

- Unauthorized requests return `401`.
- Missing codes return `400`.
- Unknown records return `404`.
- Non-owners receive `403`.
- The description includes the access code, schedule, facilitator, optional QR line and external reference.
- The event URL points to the resource card or the learner agenda.

### Operator check-in flow

An operator opens the attendance page, selects an edition or event, and scans or enters a QR pass or enrollment code. The backend first checks matriculas, then direct access grants. If attendance is not already recorded, it updates the record, emits a learning event and sends a notification.

```mermaid
sequenceDiagram
participant Operator as "Operator"
participant AttendanceUi as "Asistencia UI"
participant CheckinApi as "Check-in API"
participant Strapi as "Strapi"
participant Xapi as "Learning events"
participant Notify as "Notifications"
Operator->>AttendanceUi : Select edition
AttendanceUi->>CheckinApi : GET roster
CheckinApi->>Strapi : Load ediciones, concesiones y matriculas
Strapi-->>CheckinApi : Roster and summary
CheckinApi-->>AttendanceUi : Attendees and counts
Operator->>CheckinApi : POST qrToken or codigo
CheckinApi->>Strapi : Find matricula or grant
alt Already checked in
CheckinApi-->>Operator : Already registered
else First time
CheckinApi->>Strapi : Update asistencia_confirmada_at
CheckinApi->>Xapi : Emit verified_field_check
CheckinApi->>Notify : Send confirmation notification
CheckinApi-->>Operator : Attendance confirmed
end
```

**Diagram sources**
- [checkin API route:125-199](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L199)
- [checkin API route:222-293](file://src/pages/api/operacion/asistencia/checkin.ts#L222-L293)
- [Attendance UI:75-96](file://src/pages/operacion/asistencia.astro#L75-L96)
- [Attendance UI:164-190](file://src/pages/operacion/asistencia.astro#L164-L190)

Important operator behaviors:

- Only authenticated admin sessions can read or write attendance.
- Matriculas in revoked, expired or pending-payment states cannot be checked in.
- Direct access grants must be active.
- Duplicate scans are idempotent: the timestamp is preserved and the operator sees “already registered”.
- The operation returns whether the check-in was new or already recorded.
- Notifications and xAPI learning events are sent even if the update fails later; failures are logged but do not block the response.

### Event classification and booking mode

Not every resource is an event. The system distinguishes resources such as workshops, events and activities from static resources. For events, it also decides whether a reservation slot is required.

| Resource or edition signal | Expected behavior |
|---|---|
| Workshop, event or activity resource type | Treated as an event. |
| Edition type workshop, cohort, event, day or activity | Treated as an event. |
| Virtual-only delivery or asynchronous/downloadable resource | No reservation slot required. |
| Physical or hybrid modalities | Reservation slot may be required. |
| Explicit availability configuration | Used instead of generic defaults. |
| No explicit configuration | Slot availability is derived from edition start and end times. |

**Section sources**
- [kh-events-core.mjs:8-11](file://src/lib/kh-events-core.mjs#L8-L11)
- [kh-events-core.mjs:98-136](file://src/lib/kh-events-core.mjs#L98-L136)
- [kh-events-core.mjs:346-428](file://src/lib/kh-events-core.mjs#L346-L428)
- [kh06-events-agenda-checkin.test.mjs:18-37](file://tests/kh06-events-agenda-checkin.test.mjs#L18-L37)

### Prepaid booking saga and reservation reconciliation

For events requiring reservations, the KH-11 prepaid booking saga coordinates local unit retention, reservation creation, commitment or release, and reconciliation when the outcome is ambiguous.

```mermaid
flowchart TD
Hold["Retain unit locally"] --> Reserve["Create reservation in Reservas"]
Reserve --> Confirm{"Reservation confirmed?"}
Confirm --> |Yes| Commit["Commit unit with reservation reference"]
Commit --> Success["Booking confirmed"]
Confirm --> |No and rejected| Release["Release retained unit"]
Release --> Released["Released after rejection"]
Reserve --> |Timeout or error| Pending["Pending reconciliation"]
Commit --> |Failure| Pending
Release --> |Failure| Pending
```

**Diagram sources**
- [KH-11 booking saga:8-119](file://src/lib/kh11-booking-saga.mjs#L8-L119)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)

Key behaviors:

- A failed local hold returns `hold_failed` without creating a reservation.
- A timeout or ambiguous reservation result returns `pending_reconciliation` and keeps the local hold until durable state is resolved.
- A confirmed reservation triggers a commit using the reservation reference.
- A definitive rejection releases the retained unit.
- Failed commits or releases after a durable reservation state move the operation back into reconciliation.
- Reconciliation queries the durable reservation state with a tombstone-aware close and only releases when the reservation is closed absent.
- Cancellation policy distinguishes specialist-initiated restitutions, late beneficiary cancellations, no-show penalties and unrecognized reasons.
- Monotonic booking events prevent out-of-order consumption and mark non-confirmed events as not consuming a unit.

**Section sources**
- [KH-11 booking saga:8-119](file://src/lib/kh11-booking-saga.mjs#L8-L119)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)
- [KH-11 booking saga:216-261](file://src/lib/kh11-booking-saga.mjs#L216-L261)

### SMTP-native reminders via internal recordatorios endpoint

Reminders are now dispatched through an internal cron-compatible endpoint that uses SMTP-native transactional email through the existing notification pipeline. The endpoint validates a bearer token, fetches open or in-progress editions and active projects, computes candidates, and dispatches reminder events.

```mermaid
sequenceDiagram
participant Cron as "Internal scheduler"
participant Recordatorios as "POST /internal/recordatorios"
participant Strapi as "Strapi"
participant Core as "recordatorios-core"
participant Notify as "SMTP notification dispatcher"
Cron->>Recordatorios : Bearer token + scheduled run
Recordatorios->>Recordatorios : Validate authorization token
Recordatorios->>Strapi : Fetch published editions and active projects
Strapi-->>Recordatorios : Editions with matriculas and projects
Recordatorios->>Core : Compute 24-hour edition reminders
Recordatorios->>Core : Compute follow-up reminders
Core-->>Recordatorios : Candidate reminder payloads
Recordatorios->>Notify : Dispatch encuentro.recordatorio_24h
Recordatorios->>Notify : Dispatch seguimiento.recordatorio
Notify-->>Recordatorios : Dispatched, skipped or failed
Recordatorios-->>Cron : Summary with evaluatedAt, candidates and sent counts
```

**Diagram sources**
- [recordatorios internal endpoint:22-102](file://src/pages/api/internal/recordatorios.ts#L22-L102)
- [recordatorios core:3-42](file://src/lib/recordatorios-core.mjs#L3-L42)
- [recordatorios core:44-87](file://src/lib/recordatorios-core.mjs#L44-L87)
- [notification dispatcher:30-67](file://src/lib/notificar.ts#L30-L67)

Operational rules:

- The endpoint accepts a `Bearer` token validated against `FORMACION_INTERNAL_CRON_SECRET`, falling back to `FORMACION_CACHE_SECRET`.
- Unauthorized calls return `401`.
- Edition reminders target editions with status `abierta` or `en_curso` whose start time is within a configurable window, defaulting to 26 hours ahead.
- Follow-up reminders target active projects whose scheduled follow-up day is past but still inside a grace window, defaulting to 10 days.
- Each candidate receives a stable `eventId` so duplicate scheduling runs can be deduplicated by the notification layer.
- Reminders use `encuentro.recordatorio_24h` and `seguimiento.recordatorio` event types.
- Successful dispatch increments counters; skipped or failed dispatches are counted separately.
- Errors return `500` with a message while preserving a JSON body.

**Section sources**
- [recordatorios internal endpoint:10-33](file://src/pages/api/internal/recordatorios.ts#L10-L33)
- [recordatorios internal endpoint:35-102](file://src/pages/api/internal/recordatorios.ts#L35-L102)
- [recordatorios core:3-42](file://src/lib/recordatorios-core.mjs#L3-L42)
- [recordatorios core:44-87](file://src/lib/recordatorios-core.mjs#L44-L87)
- [notification dispatcher:5-15](file://src/lib/notificar.ts#L5-L15)
- [notification dispatcher:17-28](file://src/lib/notificar.ts#L17-L28)
- [notification dispatcher:30-67](file://src/lib/notificar.ts#L30-L67)

### Jitsi meeting notifications and safe access

Virtual and hybrid meetings integrate with Jitsi through opaque room URLs and safe notification payloads. Learners never receive a direct Jitsi link in email or notification text; they access the meeting through the portal session and agenda context.

```mermaid
flowchart TD
Meeting["Virtual or hybrid session"] --> Url["Generate opaque Jitsi URL with high entropy"]
Url --> Gate["Evaluate meeting link access"]
Gate --> Allowed{"Actor authorized and within time window?"}
Allowed --> |Yes| Portal["Portal renders meeting link"]
Allowed --> |No| Blocked["Access denied"]
Notification["Session notification"] --> Action["Action URL points to mi-aprendizaje/acompanamiento"]
Action --> Portal
```

**Diagram sources**
- [KH-11 accompaniment core:398-430](file://src/lib/kh11-mi-acompanamiento-core.mjs#L398-L430)
- [KH-11 accompaniment core:436-461](file://src/lib/kh11-mi-acompanamiento-core.mjs#L436-L461)
- [Jitsi meeting notification tests:9-67](file://tests/kh11-jitsi-meeting-notifications.test.mjs#L9-L67)

Key constraints:

- Opaque Jitsi URLs are generated only for virtual, hybrid or similar synchronous modalities.
- HTTP base URLs are rejected; HTTPS is required.
- Room tokens must have sufficient entropy and are sanitized.
- Default safety flags mute audio and video, disable deep linking, and disable file recordings and live streaming.
- Notification payloads never contain a direct Jitsi URL.
- Learner action URLs point to the portal agenda or accompanimiento page rather than the meeting provider.
- Meeting link access is evaluated against actor identity, session state and the allowed time window.

**Section sources**
- [KH-11 accompaniment core:398-430](file://src/lib/kh11-mi-acompanamiento-core.mjs#L398-L430)
- [KH-11 accompaniment core:436-461](file://src/lib/kh11-mi-acompanamiento-core.mjs#L436-L461)
- [Jitsi meeting notification tests:9-67](file://tests/kh11-jitsi-meeting-notifications.test.mjs#L9-L67)

## Feature Module List

### Personal agenda

**Responsibility:** Present one chronological view of all learning events tied to the current learner.

**User value:** Learners see upcoming events, past events, session details, location, instructor, QR pass and calendar export in one place.

**Acceptance criteria:**

- The page redirects unauthenticated users to the learning account page.
- Library items, extra matriculas and reservations are merged into a single list.
- Entries are sorted by start time.
- Completed and cancelled events move to history.
- Pending payment and unscheduled events remain visible with appropriate labels.
- `.ics` links are generated only when a valid access code or matricula code exists.
- QR images are generated only when a QR token exists.

**Section sources**
- [agenda.astro:13-55](file://src/pages/mi-aprendizaje/agenda.astro#L13-L55)
- [agenda.astro:57-75](file://src/pages/mi-aprendizaje/agenda.astro#L57-L75)
- [agenda.astro:117-229](file://src/pages/mi-aprendizaje/agenda.astro#L117-L229)
- [kh-events-core.mjs:532-694](file://src/lib/kh-events-core.mjs#L532-L694)

### Calendar export

**Responsibility:** Generate a secure, owner-verified `.ics` calendar invitation for an access grant or matricula.

**User value:** Learners can add events to external calendars while keeping access control on the server side.

**Acceptance criteria:**

- Unauthorized requests return `401`.
- Missing codes return `400`.
- Unknown codes return `404`.
- Non-owners receive `403`.
- The output is RFC 5545 compliant.
- Time values use UTC timestamps.
- Description includes access code, schedule, facilitator and optional QR or external reference.

**Section sources**
- [.ics API route:8-58](file://src/pages/api/agenda/[codigo].ics.ts#L8-L58)
- [.ics API route:60-107](file://src/pages/api/agenda/[codigo].ics.ts#L60-L107)
- [kh-events-core.mjs:483-526](file://src/lib/kh-events-core.mjs#L483-L526)
- [kh06-events-agenda-checkin.test.mjs:121-134](file://tests/kh06-events-agenda-checkin.test.mjs#L121-L134)

### Check-in and attendance

**Responsibility:** Confirm physical or hybrid attendance for matriculas and direct access grants.

**User value:** Operators can quickly confirm who attended an edition or event, avoid duplicate records and see real-time counts.

**Acceptance criteria:**

- Admin authentication is required.
- Both QR tokens and enrollment codes are accepted.
- Matriculas in revoked, expired or pending-payment states are rejected.
- Direct access grants must be active.
- First-time check-in writes the confirmation timestamp.
- Duplicate check-ins preserve the original timestamp.
- Notifications and learning events are emitted for successful check-ins.
- Roster endpoints return total enrolled, confirmed and pending counts.

**Section sources**
- [checkin API route:15-123](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L123)
- [checkin API route:125-199](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L199)
- [checkin API route:222-314](file://src/pages/api/operacion/asistencia/checkin.ts#L222-L314)
- [Attendance UI:24-64](file://src/pages/operacion/asistencia.astro#L24-L64)
- [Attendance UI:98-162](file://src/pages/operacion/asistencia.astro#L98-L162)

### Event edition validation and agenda sessions

**Responsibility:** Validate EventEdition payloads, agenda sessions and availability configuration.

**User value:** Operators create reliable editions with correct dates, modalities, capacities and session schedules.

**Acceptance criteria:**

- Edition codes must meet minimum length rules.
- Edition state, event type and modality must be allowed values.
- End date cannot be earlier than start date.
- Sessions require titles and allow validated `HH:MM` start and end times.
- Availability configuration validates days, opening hours, slot duration and capacity.
- Explicit availability overrides generic defaults.
- Availability can be derived from edition dates when no explicit configuration exists.

**Section sources**
- [kh-events-core.mjs:138-190](file://src/lib/kh-events-core.mjs#L138-L190)
- [kh-events-core.mjs:192-253](file://src/lib/kh-events-core.mjs#L192-L253)
- [kh-events-core.mjs:255-344](file://src/lib/kh-events-core.mjs#L255-L344)
- [kh06-events-agenda-checkin.test.mjs:39-70](file://tests/kh06-events-agenda-checkin.test.mjs#L39-L70)
- [kh06-events-agenda-checkin.test.mjs:72-119](file://tests/kh06-events-agenda-checkin.test.mjs#L72-L119)

### Capacity snapshot

**Responsibility:** Compute shared capacity across local edition enrollment and reservation slots.

**User value:** Learners and operators see consistent availability when enrollment and reservation systems share capacity.

**Acceptance criteria:**

- Local remaining capacity is computed from maximum capacity minus active participants.
- Available reservation slots are summed.
- When slots exist, effective availability is the minimum of local remaining capacity and total slot capacity.
- Closed, full or cancelled edition states block new enrollment.
- Zero or negative effective availability marks the edition as full.

**Section sources**
- [kh-events-core.mjs:430-469](file://src/lib/kh-events-core.mjs#L430-L469)
- [kh06-events-agenda-checkin.test.mjs:104-119](file://tests/kh06-events-agenda-checkin.test.mjs#L104-L119)

### Internal reminder dispatch

**Responsibility:** Provide a cron-compatible endpoint that evaluates upcoming editions and pending follow-ups and dispatches SMTP-native reminder emails.

**User value:** Learners receive timely reminders about upcoming encounters and follow-up milestones without exposing internal implementation details.

**Acceptance criteria:**

- Authorization requires a configured bearer token.
- Published editions in `abierta` or `en_curso` state are considered for 24-hour reminders.
- Active projects are considered for follow-up reminders based on normalized schedules and grace windows.
- Candidates are grouped by stable event identifiers.
- Reminder event types are `encuentro.recordatorio_24h` and `seguimiento.recordatorio`.
- Dispatch results report candidates, sent, skipped and errors.
- Invalid or missing credentials return `401`.
- Execution errors return `500` with a diagnostic message.

**Section sources**
- [recordatorios internal endpoint:10-33](file://src/pages/api/internal/recordatorios.ts#L10-L33)
- [recordatorios internal endpoint:35-102](file://src/pages/api/internal/recordatorios.ts#L35-L102)
- [recordatorios core:3-42](file://src/lib/recordatorios-core.mjs#L3-L42)
- [recordatorios core:44-87](file://src/lib/recordatorios-core.mjs#L44-L87)
- [notification dispatcher:30-67](file://src/lib/notificar.ts#L30-L67)

### Booking saga acceptance and reconciliation

**Responsibility:** Coordinate prepaid reservation lifecycle and reconcile uncertain operations without releasing units prematurely.

**User value:** Operators and learners get deterministic outcomes for reservations, with clear recovery paths when remote reservation services are unavailable or ambiguous.

**Acceptance criteria:**

- Hold failure returns `hold_failed` without creating a reservation.
- Confirmed reservations commit the local unit with the reservation reference.
- Definitive rejections release the retained unit.
- Ambiguous reservation results enter `pending_reconciliation`.
- Reconciliation resolves committed or released states only after durable query confirms the outcome.
- Tombstone-based absence prevents automatic release without durable evidence.
- Cancellation policy applies restitution or penalty movements based on actor and notice timing.
- Monotonic version validation rejects out-of-order booking events.

**Section sources**
- [KH-11 booking saga:8-119](file://src/lib/kh11-booking-saga.mjs#L8-L119)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)
- [KH-11 booking saga:216-261](file://src/lib/kh11-booking-saga.mjs#L216-L261)

### Jitsi meeting access and notification safety

**Responsibility:** Generate opaque Jitsi meeting URLs and build safe notification payloads that keep meeting access under portal control.

**User value:** Learners receive safe, actionable notifications and can join virtual or hybrid meetings only when authorized and within the allowed time window.

**Acceptance criteria:**

- Opaque Jitsi URLs are generated only for supported virtual or hybrid modalities.
- Insecure HTTP base URLs are rejected.
- Low-entropy room tokens are rejected.
- Default safety flags mute media and disable recording and live streaming.
- Notification payloads never expose direct Jitsi URLs.
- Action URLs point to the portal agenda or accompanimiento page.
- Meeting link access depends on actor identity, session state and time window.

**Section sources**
- [KH-11 accompaniment core:398-430](file://src/lib/kh11-mi-acompanamiento-core.mjs#L398-L430)
- [KH-11 accompaniment core:436-461](file://src/lib/kh11-mi-acompanamiento-core.mjs#L436-L461)
- [Jitsi meeting notification tests:9-67](file://tests/kh11-jitsi-meeting-notifications.test.mjs#L9-L67)

## Data & State

### Core models involved in agenda and attendance

| Model | Role in agenda or attendance | Ownership boundary |
|---|---|---|
| AccessGrant | Direct enrollment to a KnowledgeResource EventEdition; holds QR token, access code and confirmation timestamp. | Owned by the student identity and the granting record. |
| Matricula | Program enrollment; holds QR token, enrollment code and confirmation timestamp. | Owned by the student identity and the enrollment record. |
| EventEdition | Defines event type, modality, dates, capacity, sessions and availability. | Owned by the resource or program authoring context. |
| LearningEvent | Append-only Actor-Verb-Object-Result-Context record for audit and analytics. | Owned by the platform; linked to subject key and object identity. |
| ProjectFollowup | Tracks active projects, follow-up schedules and completion checkpoints used by reminder evaluation. | Owned by the project and student context. |
| ReservationSagaState | Tracks hold, reserve, commit, release and reconciliation phases for prepaid bookings. | Owned by the operation ledger and reservation correlation. |

```mermaid
erDiagram
ESTUDIANTE ||--o{ CONCESION_ACESO : "owns"
ESTUDIANTE ||--o{ MATRICULA : "enrolls_in"
RECURSO_CONOCIMIENTO ||--o{ EDICION_COHORTE : "has_event_edition"
PROGRAMA ||--o{ EDICION_COHORTE : "has_cohort_edition"
CONCESION_ACESO }o--|| EDICION_COHORTE : "references"
MATRICULA }o--|| EDICION_COHORTE : "references"
CONCESION_ACESO ||--o{ EVENTO_APRENDIZAJE : "emits"
MATRICULA ||--o{ EVENTO_APRENDIZAJE : "emits"
PROYECTO_USUARIO ||--o{ EVENTO_APRENDIZAJE : "triggers follow-up reminders"
EDICION_COHORTE ||--o{ EVENTO_APRENDIZAJE : "triggers 24-hour reminders"
```

**Diagram sources**
- [Learning event schema:13-103](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L13-L103)
- [checkin API route:145-199](file://src/pages/api/operacion/asistencia/checkin.ts#L145-L199)
- [checkin API route:222-293](file://src/pages/api/operacion/asistencia/checkin.ts#L222-L293)
- [recordatorios internal endpoint:38-64](file://src/pages/api/internal/recordatorios.ts#L38-L64)
- [recordatorios core:3-42](file://src/lib/recordatorios-core.mjs#L3-L42)
- [recordatorios core:44-87](file://src/lib/recordatorios-core.mjs#L44-L87)

### Key state transitions

#### Learner agenda state

```mermaid
stateDiagram-v2
[*] --> Por_programar : "No start time yet"
Por_programar --> Proximo : "Start time reached"
Proximo --> En_curso : "Within event window"
En_curso --> Finalizado : "End time passed"
Proximo --> Pendiente_pago : "Payment pending"
Pendiente_pago --> Cancelado : "Revoked or cancelled"
En_curso --> Cancelado : "Revoked or cancelled"
Finalizado --> [*]
```

**Diagram sources**
- [kh-events-core.mjs:542-552](file://src/lib/kh-events-core.mjs#L542-L552)
- [agenda.astro:54-64](file://src/pages/mi-aprendizaje/agenda.astro#L54-L64)

#### Check-in state

```mermaid
stateDiagram-v2
[*] --> Sin_confirmar : "Enrolled but no attendance"
Sin_confirmar --> Confirmada : "QR or code accepted"
Confirmada --> Confirmada : "Duplicate scan preserves timestamp"
Sin_confirmar --> Rechazada : "Invalid enrollment state"
Rechazada --> Sin_confirmar : "Operator retries with valid record"
```

**Diagram sources**
- [checkin API route:157-167](file://src/pages/api/operacion/asistencia/checkin.ts#L157-L167)
- [checkin API route:237-258](file://src/pages/api/operacion/asistencia/checkin.ts#L237-L258)

#### Reminder evaluation state

```mermaid
stateDiagram-v2
[*] --> Evaluating : "Scheduled run"
Evaluating --> Candidates : "Editions or projects match filters"
Candidates --> Dispatched : "SMTP notification dispatched"
Candidates --> Skipped : "Template skip, duplicate eventId or send failure"
Dispatched --> Done : "Summary returned"
Skipped --> Done
Done --> [*]
```

**Diagram sources**
- [recordatorios internal endpoint:35-102](file://src/pages/api/internal/recordatorios.ts#L35-L102)
- [notification dispatcher:30-67](file://src/lib/notificar.ts#L30-L67)

#### Booking saga state

```mermaid
stateDiagram-v2
[*] --> Hold
Hold --> Reserve : "Hold succeeded"
Hold --> HoldFailed : "Hold failed"
Reserve --> Commit : "Reservation confirmed"
Reserve --> PendingReconciliation : "Timeout or ambiguous result"
Reserve --> ReleasedAfterRejection : "Definitive rejection"
Commit --> Committed : "Local unit committed"
Commit --> PendingReconciliation : "Commit failed after reservation"
ReleasedAfterRejection --> Released : "Unit released"
ReleasedAfterRejection --> PendingReconciliation : "Release failed"
Committed --> [*]
Released --> [*]
PendingReconciliation --> [*]
HoldFailed --> [*]
```

**Diagram sources**
- [KH-11 booking saga:8-119](file://src/lib/kh11-booking-saga.mjs#L8-L119)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)

### Data ownership boundaries

- Learners own their agenda entries through their portal session and student identity.
- Operators do not own learner data; they validate and update attendance fields.
- Calendar downloads are restricted to the record owner.
- Learning events are append-only audit records linked to subject keys and object identities.
- Attendance timestamps are preserved on duplicate scans to keep a single authoritative moment of arrival.
- Reminder candidates are derived from Strapi editions and projects but are not owned by the internal endpoint; they are transformed into notification events.
- Booking saga state is reconciled against durable reservation state and should not be released without explicit tombstone evidence.

**Section sources**
- [.ics API route:50-58](file://src/pages/api/agenda/[codigo].ics.ts#L50-L58)
- [checkin API route:162-167](file://src/pages/api/operacion/asistencia/checkin.ts#L162-L167)
- [checkin API route:241-253](file://src/pages/api/operacion/asistencia/checkin.ts#L241-L253)
- [Learning event schema:13-103](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L13-L103)
- [recordatorios internal endpoint:22-33](file://src/pages/api/internal/recordatorios.ts#L22-L33)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)

## Key Constraints & Boundaries

### Authentication and authorization

- The learner agenda requires a valid portal session.
- The `.ics` endpoint requires a portal session and verifies ownership of the requested access grant or matricula.
- The check-in API requires a valid admin session.
- The internal reminder endpoint requires a bearer token validated against configured secrets.
- Operators can only act on published editions and valid enrollment records.

**Section sources**
- [agenda.astro:13-16](file://src/pages/mi-aprendizaje/agenda.astro#L13-L16)
- [.ics API route:8-15](file://src/pages/api/agenda/[codigo].ics.ts#L8-L15)
- [.ics API route:50-58](file://src/pages/api/agenda/[codigo].ics.ts#L50-L58)
- [checkin API route:15-19](file://src/pages/api/operacion/asistencia/checkin.ts#L15-L19)
- [checkin API route:125-130](file://src/pages/api/operacion/asistencia/checkin.ts#L125-L130)
- [recordatorios internal endpoint:22-33](file://src/pages/api/internal/recordatorios.ts#L22-L33)

### Time and timezone constraints

- Date parts and availability ranges are computed in `America/Bogota`.
- ISO timestamps are used for storage and calendar generation.
- Session times are validated as `HH:MM`.
- Edition availability windows are bounded to safe day ranges when no edition dates exist.
- Reminder windows use configurable hours and days around edition start or project follow-up schedules.

**Section sources**
- [kh-events-core.mjs:47-73](file://src/lib/kh-events-core.mjs#L47-L73)
- [kh-events-core.mjs:83-96](file://src/lib/kh-events-core.mjs#L83-L96)
- [kh-events-core.mjs:161-168](file://src/lib/kh-events-core.mjs#L161-L168)
- [kh06-events-agenda-checkin.test.mjs:91-98](file://tests/kh06-events-agenda-checkin.test.mjs#L91-L98)
- [recordatorios core:3-42](file://src/lib/recordatorios-core.mjs#L3-L42)
- [recordatorios core:44-87](file://src/lib/recordatorios-core.mjs#L44-L87)

### Capacity and booking constraints

- Virtual-only events do not require reservation slots.
- Physical and hybrid events may require slots.
- Explicit availability configuration overrides generic defaults.
- Effective availability combines local enrollment capacity and reservation slot capacity.
- Closed, full or cancelled editions block new enrollment.
- Prepaid booking saga retains units locally before reserving and only commits or releases after durable outcomes.
- Ambiguous reservation outcomes require reconciliation before finalizing capacity changes.

**Section sources**
- [kh-events-core.mjs:107-136](file://src/lib/kh-events-core.mjs#L107-L136)
- [kh-events-core.mjs:346-428](file://src/lib/kh-events-core.mjs#L346-L428)
- [kh-events-core.mjs:430-469](file://src/lib/kh-events-core.mjs#L430-L469)
- [KH-11 booking saga:8-119](file://src/lib/kh11-booking-saga.mjs#L8-L119)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)

### Error handling and user-facing behavior

- Unauthorized calendar requests return `401`.
- Missing codes return `400`.
- Unknown records return `404`.
- Non-owner calendar requests return `403`.
- Invalid JSON check-in payloads return `400`.
- Invalid enrollment states return `409`.
- Missing QR or code returns `400`.
- Network or database errors return `500` with a message.
- The learner agenda degrades gracefully when library or matricula loading fails.
- Unauthorized reminder endpoint calls return `401`.
- Reminder execution errors return `500` with a diagnostic message.
- Notification dispatch failures are reported as skipped or failed without blocking the caller unless a higher-level handler requires success.

**Section sources**
- [.ics API route:8-20](file://src/pages/api/agenda/[codigo].ics.ts#L8-L20)
- [.ics API route:46-58](file://src/pages/api/agenda/[codigo].ics.ts#L46-L58)
- [.ics API route:108-112](file://src/pages/api/agenda/[codigo].ics.ts#L108-L112)
- [checkin API route:132-143](file://src/pages/api/operacion/asistencia/checkin.ts#L132-L143)
- [checkin API route:157-160](file://src/pages/api/operacion/asistencia/checkin.ts#L157-L160)
- [checkin API route:234-239](file://src/pages/api/operacion/asistencia/checkin.ts#L234-L239)
- [agenda.astro:50-52](file://src/pages/mi-aprendizaje/agenda.astro#L50-L52)
- [recordatorios internal endpoint:22-33](file://src/pages/api/internal/recordatorios.ts#L22-L33)
- [recordatorios internal endpoint:99-102](file://src/pages/api/internal/recordatorios.ts#L99-L102)
- [notification dispatcher:30-67](file://src/lib/notificar.ts#L30-L67)

### Auditability and trust commitments

- Check-in emits a learning event with verb `verified_field_check`.
- The learning event model stores actor, verb, object, result and context.
- Channel values distinguish portal, classroom, QR station, operational studio and other channels.
- Attendance timestamps are stored on both matriculas and direct access grants when applicable.
- Duplicate check-ins preserve the first confirmation timestamp.
- Reminder dispatches use stable event identifiers and SMTP-native transactional email.
- Booking saga outcomes are reconciled against durable reservation state before changing capacity.
- Jitsi meeting URLs are opaque and never exposed in notification text.

**Section sources**
- [checkin API route:182-197](file://src/pages/api/operacion/asistencia/checkin.ts#L182-L197)
- [checkin API route:276-292](file://src/pages/api/operacion/asistencia/checkin.ts#L276-L292)
- [Learning event schema:13-103](file://strapi/src/api/evento-aprendizaje/content-types/evento-aprendizaje/schema.json#L13-L103)
- [recordatorios internal endpoint:35-102](file://src/pages/api/internal/recordatorios.ts#L35-L102)
- [KH-11 booking saga:125-211](file://src/lib/kh11-booking-saga.mjs#L125-L211)
- [KH-11 accompaniment core:398-461](file://src/lib/kh11-mi-acompanamiento-core.mjs#L398-L461)

### Operational guidance

For learners:

- Keep your QR pass visible in **Mi Agenda**.
- Use the `.ics` link to add events to your personal calendar.
- Bring the QR pass or enrollment code to physical or hybrid events.
- If an event shows pending payment, complete checkout before attending.
- Watch for reminder emails about upcoming encounters or follow-up milestones.
- Join virtual or hybrid meetings through the portal agenda or accompanimiento page rather than sharing direct meeting links.

For operators:

- Always select the intended edition before loading the roster.
- Prefer QR scanning when available; fall back to enrollment codes when needed.
- Treat “already registered” as success, not failure.
- Do not assume a missing QR token means the learner is not enrolled.
- Use the summary counters to track total enrolled, confirmed and pending attendees.
- Configure the internal reminder secret and ensure the cron scheduler can call `/internal/recordatorios`.
- Monitor reminder summaries for skipped or failed dispatches.
- Treat `pending_reconciliation` as a signal to retry durable reservation queries before releasing capacity.
- Never release a reserved unit without confirming closed-absent state during reconciliation.

[No sources needed since this section summarizes operational guidance without analyzing specific files]