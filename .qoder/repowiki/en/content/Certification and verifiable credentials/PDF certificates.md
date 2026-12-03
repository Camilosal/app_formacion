# PDF certificates

<cite>
**Referenced Files in This Document**
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [StudioFichaTab.astro](file://src/components/operacion/studio/StudioFichaTab.astro)
- [certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Product Overview

A learner-facing certificate is a verifiable, printable record that confirms a student completed an Iwagé Formación program according to the rules defined for that program. It is not just a decorative document: it carries a unique verification code, a human-readable integrity hash, and optional Open Badges 3.0 metadata so employers, institutions, or third parties can independently confirm its authenticity.

The certificate experience has three user-facing parts:

1. **Issuance.** An operator or automated workflow requests a certificate for a specific enrollment. The system checks whether the learner satisfies the program’s certification rules before creating a record.
2. **Verification page.** Anyone with the verification code can open a public page that shows who received the certificate, for which program, when it was issued, how many hours were certified, what competencies were validated, and whether the certificate is still valid.
3. **PDF download.** A verified certificate can be downloaded as an A4 landscape PDF containing the learner name, program title, brand, intensity, issue date, verification URL, verification code, and a scannable QR code.

This capability belongs to the learner journey of discovering, completing, and proving learning outcomes through the Hub Iwagé Formación portal. It also supports institutional reporting because the same record exposes hours, rubric performance, and validated competencies.

**Section sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [verificar/[codigo].astro:26-117](file://src/pages/verificar/[codigo].astro#L26-L117)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

## Core Business Flows

### Certificate issuance flow

```mermaid
flowchart TD
Start["Operator or automation calls emit endpoint"] --> Auth["Validate administrative session"]
Auth --> LoadEnrollment["Load enrollment with program, student, and submissions"]
LoadEnrollment --> EnrollmentValid{"Enrollment active?"}
EnrollmentValid --> |No| RejectStatus["Reject revoked, expired, or unpaid enrollment"]
EnrollmentValid --> |Yes| ProgramCheck{"Program certifiable?"}
ProgramCheck --> |No| RejectD06["Reject non-certifiable format or resource"]
ProgramCheck --> |Yes| Hours["Compute digital and practice hours"]
Hours --> Eligibility["Evaluate progress, attendance, submission, rubric, reflection, and D-06 reconciliation"]
Eligibility --> Eligible{"Meets all configured rules?"}
Eligible --> |No| ReturnMissing["Return missing reasons without issuing"]
Eligible --> |Yes| CreateRecord["Create certificate record with verification code and integrity hash"]
CreateRecord --> Badge["Build Open Badges 3.0 assertion if eligible"]
Badge --> UpdateEnrollment["Mark enrollment completed when appropriate"]
UpdateEnrollment --> Notify["Send training event and XAPI credential award"]
Notify --> Result["Return verification URL, PDF URL, and badge URL"]
```

**Diagram sources**
- [emitir.ts:6-49](file://src/pages/api/operacion/certificados/emitir.ts#L6-L49)
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### Verification and download flow

```mermaid
sequenceDiagram
participant User as "Verifier"
participant VerifyPage as "Verification Page"
participant PdfApi as "Certificate PDF API"
participant BadgeApi as "Open Badges JSON API"
participant Database as "Certificate Record"
User->>VerifyPage : Open verification page with code
VerifyPage->>Database : Load certificate by verification code
Database-->>VerifyPage : Certificate data or not found
VerifyPage-->>User : Show validity, learner, program, hours, rubric, competencies
User->>PdfApi : Request PDF with verification code
PdfApi->>Database : Load certificate by verification code
Database-->>PdfApi : Certificate data
PdfApi-->>User : A4 landscape PDF with QR code
User->>BadgeApi : Request Open Badges 3.0 JSON-LD
BadgeApi->>Database : Load certificate with enrollment context
Database-->>BadgeApi : Certificate and enrollment data
BadgeApi-->>User : JSON-LD badge or eligibility error
```

**Diagram sources**
- [verificar/[codigo].astro:6-24](file://src/pages/verificar/[codigo].astro#L6-L24)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)

### Issuance conditions

The system does not automatically issue every completed course. Issuance depends on program configuration and learner evidence.

| Condition | What it means | Where it is evaluated |
|---|---|---|
| Active enrollment | Revoked, expired, or unpaid enrollments cannot receive a new certificate. | Enrollment state check during issuance. |
| Certifiable program | Download-only formats and programs explicitly marked non-certifiable cannot issue a verifiable certificate. | Program mode and `certificable` flag. |
| Declared hours reconciliation | For certificable programs, declared hours must reconcile with verified digital minutes and practice minutes within the allowed tolerance. | Hour reconciliation logic. |
| Minimum progress | By default, learners must reach full program progress unless the program sets a lower threshold. | Progress rule evaluation. |
| Attendance confirmation | If required, the learner must have confirmed in-person attendance. | Attendance rule evaluation. |
| Approved practical submission | If required, at least one practical submission must be approved. | Submission review state evaluation. |
| Rubric threshold | If required, the best approved submission must meet minimum scores across diagnosis, execution, error management, documentation, and security. | Rubric evaluation. |
| Metacognitive reflection | If required, an approved submission must include a meaningful individual reflection. | Reflection length check. |
| D-06 enforcement | When enabled, hour reconciliation failures block issuance. | Reconciliation result. |

**Section sources**
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [StudioFichaTab.astro:319-348](file://src/components/operacion/studio/StudioFichaTab.astro#L319-L348)

## Feature Module List

### Certificate issuance service

**Responsibility:** Decide whether an enrollment qualifies for a certificate, generate a unique verification code, compute an integrity hash, build Open Badges 3.0 metadata when possible, persist the certificate record, update enrollment status, and emit downstream events.

**User value:** Operators can issue certificates confidently because eligibility is checked against program rules rather than ad hoc assumptions. Learners receive a single verification code that unlocks both the verification page and the downloadable PDF.

**Acceptance criteria:**

- Returns an existing certificate when one is already attached to the enrollment.
- Rejects revoked, expired, or unpaid enrollments.
- Rejects non-certifiable programs with a clear reason.
- Reports missing eligibility reasons instead of silently issuing.
- Generates a deterministic integrity hash from verification code, learner email, program title, issue time, and secret.
- Persists certificate data including snapshot fields, hours breakdown, validated competencies, rubric level, and Open Badges metadata.
- Updates enrollment completion when appropriate.
- Emits a training event and XAPI credential award even when notification or telemetry fails.

**Section sources**
- [certificado-emision.ts:14-208](file://src/lib/certificado-emision.ts#L14-L208)

### Certificate core library

**Responsibility:** Provide reusable business logic for certificate codes, integrity hashing, hour reconciliation, eligibility evaluation, and PDF generation.

**User value:** The same rules are applied consistently whether a certificate is issued manually, automatically, or tested.

**Acceptance criteria:**

- Certificate codes follow the expected prefix and character set.
- Integrity hashes are stable for normalized inputs.
- Digital minutes are computed from module lesson durations.
- Practice minutes come from field practice configuration.
- Recommended hours are derived from total verified minutes.
- Reconciliation detects missing duration, undeclared hours, and excessive deviation.
- Eligibility evaluates progress, attendance, approved submissions, rubric thresholds, reflection, and D-06 constraints.
- PDF output is a valid PDF document with safe text normalization.

**Section sources**
- [certificados-core.mjs:1-369](file://src/lib/certificados-core.mjs#L1-L369)
- [certificates.test.mjs:11-83](file://tests/certificates.test.mjs#L11-L83)

### Administrative emission endpoint

**Responsibility:** Protect certificate issuance behind an administrative session, parse the request, load the enrollment graph, and delegate issuance to the certificate service.

**User value:** Only authenticated operators can trigger certificate creation, reducing accidental or unauthorized issuance.

**Acceptance criteria:**

- Requires a valid administrative session token.
- Rejects invalid JSON.
- Requires the enrollment identifier.
- Returns structured errors with HTTP status codes.
- Delegates eligibility decisions to the issuance service.

**Section sources**
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)

### Public PDF endpoint

**Responsibility:** Serve the learner-facing PDF for a given verification code.

**User value:** Learners and verifiers can obtain a printable certificate without logging in.

**Acceptance criteria:**

- Requires a verification code.
- Returns not found when no certificate exists.
- Returns revoked status when the certificate has been revoked.
- Builds the PDF from persisted certificate data.
- Returns a private, short-lived cache response.

**Section sources**
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

### Public Open Badges 3.0 endpoint

**Responsibility:** Expose a machine-readable Open Badges 3.0 assertion for verifiable credentials.

**User value:** Institutions and credential wallets can consume standardized metadata about the learner, program, issue time, and performance.

**Acceptance criteria:**

- Normalizes and validates the verification code.
- Loads certificate and enrollment context.
- Rejects revoked certificates.
- Rebuilds the badge dynamically to respect recent consent revocations.
- Returns a compatibility error when the rubric threshold for Open Badges 3.0 is not met.

**Section sources**
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)

### Public verification page

**Responsibility:** Render a human-friendly verification result for any certificate code.

**User value:** Third parties can confirm authenticity without technical knowledge. The page shows validity, learner name, program, brand, hours, rubric performance, validated competencies, issue date, and a partial integrity hash.

**Acceptance criteria:**

- Handles missing codes gracefully.
- Shows authentic and valid when a certificate exists and is not revoked.
- Shows revoked when the certificate has been revoked.
- Links to the PDF download.
- Optionally links to Open Badges 3.0 JSON-LD when eligible.

**Section sources**
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)

### Program certification rules UI

**Responsibility:** Allow editorial and operational users to configure whether attendance, approved practice, LTEM Tier 6 rubric thresholds, and metacognitive reflection are required.

**User value:** Certification policy is configurable per program instead of being hard-coded, supporting different pedagogical models and institutional requirements.

**Acceptance criteria:**

- Exposes checkboxes for attendance, approved practice, and Tier 6 rubric requirements.
- Stores configuration used by eligibility evaluation.

**Section sources**
- [StudioFichaTab.astro:319-348](file://src/components/operacion/studio/StudioFichaTab.astro#L319-L348)

## Data & State

### Certificate record

The certificate record is the authoritative source of truth for a learner’s verified achievement. It stores snapshot values so the document remains readable even if later program or student data changes.

| Field group | Meaning | Ownership boundary |
|---|---|---|
| Verification code | Unique identifier used for PDF download and public verification. | Generated by issuance logic. |
| Enrollment reference | Link back to the original enrollment. | Owned by enrollment lifecycle. |
| Learner snapshot | Name captured at issue time. | Snapshot; does not mutate with profile updates. |
| Program snapshot | Title captured at issue time. | Snapshot; does not mutate with program updates. |
| Brand snapshot | Project or brand name captured at issue time. | Snapshot. |
| Certified hours | Declared or recommended hours shown on the certificate. | Derived from program configuration and hour reconciliation. |
| Digital minutes | Verified digital learning minutes. | Computed from module lesson durations. |
| Practice minutes | Verified field practice minutes. | Configured per program. |
| Hours breakdown | Full reconciliation details for auditability. | Internal record. |
| Validated competencies | Competency summary derived from target competencies and rubric performance. | Computed from program rules and best submission. |
| Rubric level | Best LTEM Tier 6 rubric result included when available. | Computed from approved submissions. |
| Issue timestamp | When the certificate was created. | System-generated. |
| Integrity hash | SHA-256-based signature over code, email, program title, issue time, and secret. | Computed by issuance logic. |
| Open Badges metadata | Versioned Open Badges 3.0 assertion when eligible. | Generated by badge builder. |

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> NotEligible : "Enrollment active but rules not met"
NotEligible --> Eligible : "Progress, attendance, submission, rubric, reflection, and hours satisfy rules"
Eligible --> Issued : "Certificate record created"
Issued --> Revoked : "Administrative revocation"
Issued --> Downloadable : "Public PDF requested"
Issued --> Verifiable : "Public verification page requested"
Revoked --> Downloadable : "PDF returns revoked status"
Revoked --> Verifiable : "Verification page shows revoked"
```

**Diagram sources**
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)
- [pdf.ts:11-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L11-L22)
- [verificar/[codigo].astro:22-23](file://src/pages/verificar/[codigo].astro#L22-L23)

### Data ownership boundaries

- **Enrollment owns learning progress, attendance, submissions, and final status.** The certificate references the enrollment but captures snapshot values so the document stays consistent after later edits.
- **Program owns certification policy.** Rules such as minimum progress, attendance, approved practice, rubric thresholds, and reflection requirements belong to program configuration.
- **Certificate owns verification artifacts.** The verification code, integrity hash, issue timestamp, and Open Badges metadata are part of the certificate record.
- **Verification endpoints own presentation.** The public page and APIs render current validity and links but do not alter certificate state except through administrative revocation flows outside this scope.

**Section sources**
- [certificado-emision.ts:122-151](file://src/lib/certificado-emision.ts#L122-L151)
- [certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)
- [verificar/[codigo].astro:46-89](file://src/pages/verificar/[codigo].astro#L46-L89)

## Key Constraints & Boundaries

### Non-functional requirements

- **Verifiability.** Every certificate includes a verification code and integrity hash so third parties can confirm authenticity.
- **Revocation support.** A revoked certificate is rejected by the PDF endpoint and clearly marked as revoked on the verification page.
- **Privacy-preserving downloads.** The PDF endpoint serves certificate content based on a verification code rather than exposing internal enrollment identifiers in URLs.
- **Deterministic integrity.** The integrity hash is reproducible for the same code, normalized email, program title, issue time, and secret.
- **Resilient notifications.** Training events and XAPI credential awards are attempted even if they fail, so issuance is not blocked by downstream services.

### Integration boundaries

- **Strapi certificate store.** Certificate records are created and queried through Strapi.
- **Open Badges 3.0.** Badge assertions are built when eligibility allows and exposed through a public JSON-LD endpoint.
- **XAPI learning events.** Credential awards are emitted for analytics and interoperability when a subject key is available.
- **Notification service.** A training event is emitted for operational visibility.

### Business constraints

- **Not all resources are certifiable.** Download-only formats and programs explicitly marked non-certifiable cannot issue verifiable certificates.
- **Hours must reconcile.** Certificable programs require reconciled digital and practice minutes against declared hours within the allowed tolerance.
- **Rubric thresholds protect quality.** Programs requiring LTEM Tier 6 rubrics enforce minimum scores across multiple dimensions.
- **Consent-aware badges.** Open Badges 3.0 metadata is rebuilt dynamically to respect recent consent revocations.
- **Default completion is strict.** Without explicit program rules, full progress is required.

**Section sources**
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)
- [certificado-emision.ts:153-196](file://src/lib/certificado-emision.ts#L153-L196)
- [certificados-core.mjs:61-97](file://src/lib/certificados-core.mjs#L61-L97)
- [certificados-core.mjs:150-196](file://src/lib/certificados-core.mjs#L150-L196)
- [badge.json.ts:49-67](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L49-L67)
- [pdf.ts:20-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L20-L22)