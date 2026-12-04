# PDF certificates

<cite>
**Referenced Files in This Document**
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [certificados-lote.ts](file://src/pages/api/operacion/cursos/certificados-lote.ts)
- [verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [kh05-studio-rubric-cert.test.mjs](file://tests/kh05-studio-rubric-cert.test.mjs)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The learner-facing certificate is a verifiable **Certificate of Participation and Approval** issued by the Hub Iwagé training portal. It confirms that a learner has completed a program according to its published rules, including digital hours, verified practice time, approved practical work, and (when required) a four-level rubric assessment and metacognitive reflection.

The certificate is:

- **Learner-facing**: learners can verify it, download the PDF, and share the verification link or Open Badges 3.0 JSON-LD badge.
- **Verifiable by third parties**: anyone with the verification code can check authenticity on the public verification page.
- **Tied to enrollment**: each certificate is linked to one enrollment record and cannot be issued for revoked, expired, or unpaid enrollments.
- **Programmable per program**: issuers configure minimum progress, attendance, practical approval, rubric thresholds, and D-06 hour reconciliation as business rules.

This document focuses on what the learner sees and the conditions under which the certificate is issued, not on implementation details.

## Core Business Flows

### Learner journey to receive a certificate

1. The learner completes the program’s modules, activities, and any required practical delivery.
2. The system evaluates eligibility against the program’s certificate rules.
3. If eligible, a certificate is created with a unique verification code, integrity hash, and optional Open Badges 3.0 assertion.
4. The learner can view the verification page and download the PDF certificate.

```mermaid
flowchart TD
Start(["Learner finishes program"]) --> Eligibility["Evaluate certificate eligibility"]
Eligibility --> Eligible{"Eligible?"}
Eligible --> |No| Deny["Show missing requirements"]
Eligible --> |Yes| Issue["Create certificate record"]
Issue --> Badge["Build Open Badges 3.0 assertion if eligible"]
Badge --> Notify["Send training event notification"]
Notify --> Complete(["Learner can verify and download PDF"])
Deny --> End(["End"])
Complete --> End
```

**Diagram sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### Verification flow

A verifier opens the verification URL or scans the QR code printed on the PDF. The system returns whether the certificate is authentic and valid, plus the holder name, program title, brand, certified hours, rubric level, validated competencies, and issuance date.

```mermaid
sequenceDiagram
participant Verifier as "Verifier"
participant VerifyPage as "Verification Page"
participant CertApi as "Certificate API"
participant Store as "Certificate Store"
Verifier->>VerifyPage : Open /verificar/{codigo}
VerifyPage->>Store : Lookup certificate by codigo_verificacion
Store-->>VerifyPage : Certificate data
VerifyPage->>VerifyPage : Check revocado_at
VerifyPage-->>Verifier : Valid or revoked status + details
Verifier->>CertApi : GET /api/certificados/{codigo}/pdf
CertApi->>Store : Lookup certificate
Store-->>CertApi : Certificate data
CertApi-->>Verifier : PDF bytes or revocation error
```

**Diagram sources**
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)

## Feature Module List

### Certificate issuance engine

**Responsibility**: Decide whether an enrollment qualifies for a certificate and create the certificate record when it does.

**User value**: Ensures only learners who meet the program’s published rules receive a certificate.

**Acceptance criteria**:
- Returns existing certificate information if one already exists for the enrollment.
- Rejects enrollments in revoked, expired, or pending-payment state.
- Rejects non-certifiable programs or modalities such as `guia_kit`.
- Applies program-specific certificate rules.
- Computes verified digital and practice minutes.
- Records integrity hash, issuance time, rubric level, and validated competencies.
- Creates an Open Badges 3.0 assertion when possible.
- Updates enrollment to completed when appropriate.
- Emits a training event and XAPI learning event.

**Section sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

### Eligibility evaluation

**Responsibility**: Evaluate certificate eligibility based on program rules, progress, attendance, practical delivery approval, rubric scores, metacognitive reflection, and D-06 hour reconciliation.

**User value**: Makes certification rules explicit and consistent across single and batch issuance.

**Acceptance criteria**:
- Enforces minimum progress percentage.
- Enforces mandatory in-person attendance when required.
- Enforces approved practical delivery when required.
- Enforces four-level rubric thresholds when required.
- Enforces metacognitive reflection length when required.
- Enforces D-06 hour reconciliation when enabled.
- Returns clear missing reasons instead of opaque failures.

**Section sources**
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [kh05-studio-rubric-cert.test.mjs:175-220](file://tests/kh05-studio-rubric-cert.test.mjs#L175-L220)

### Hour reconciliation (D-06)

**Responsibility**: Reconcile declared certified hours with verified digital lesson duration and verified field practice minutes.

**User value**: Prevents issuing certificates when declared hours do not match verifiable activity.

**Acceptance criteria**:
- Sums digital lesson durations from modules and lessons.
- Adds verified practice minutes.
- Compares total minutes with declared certified hours.
- Marks reconciliation failed when the gap exceeds 30 minutes.
- Marks downloadable-only resources as non-certifiable even if marked certificable.
- Requires at least 30 minutes of verifiable activity before recommending whole hours.

**Section sources**
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)

### PDF certificate document

**Responsibility**: Generate the learner-facing PDF certificate.

**User value**: Provides a printable, shareable, and scannable proof of completion.

**Acceptance criteria**:
- Displays the verification code.
- Displays the verification URL.
- Includes holder name, program title, brand, issuance date, and certified hours.
- Shows verified hour breakdown when available.
- Shows LTEM Tier 6 rubric performance when available.
- Shows up to three validated competencies when available.
- Embeds a QR code pointing to the verification URL.
- Returns HTTP 404 when the certificate is not found.
- Returns HTTP 410 when the certificate was revoked.
- Uses short private caching for generated PDFs.

**Section sources**
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

### Public verification page

**Responsibility**: Show certificate authenticity and details to learners and third-party verifiers.

**User value**: Allows anyone to confirm that a certificate is genuine and still valid.

**Acceptance criteria**:
- Looks up the certificate by verification code.
- Shows “certificate not found” when no record exists.
- Shows “authentic and valid” when no revocation timestamp exists.
- Shows “revoked” when a revocation timestamp exists.
- Displays holder name, program title, brand, certified hours, verified hour breakdown, rubric scores, validated competencies, issuance date, and integrity hash prefix.
- Links to the PDF download when valid.
- Links to the Open Badges 3.0 JSON-LD badge when eligible.

**Section sources**
- [verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)

### Batch certificate issuance

**Responsibility**: Allow authorized operators to issue certificates for many enrollments at once.

**User value**: Supports cohort operations without manual per-enrollment work.

**Acceptance criteria**:
- Requires admin session validation.
- Accepts program and optional cohort edition filters.
- Processes enrollments in order.
- Reports newly issued certificates.
- Reports already-certified enrollments.
- Reports ineligible enrollments with reasons.
- Reports enrollments skipped due to enrollment state.
- Reports errors per enrollment.

**Section sources**
- [certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)

## Data & State

### Certificate record model

The certificate stores a snapshot of the learner, program, brand, hours, rubric level, validated competencies, issuance time, integrity hash, revocation state, and Open Badges 3.0 metadata.

| Field | Meaning | Notes |
|---|---|---|
| `codigo_verificacion` | Unique verification code | Required and unique |
| `matricula` | Enrollment reference | One-to-one relation |
| `nombre_titular_snapshot` | Holder name snapshot | Required |
| `titulo_programa_snapshot` | Program title snapshot | Required |
| `marca_snapshot` | Brand or project name snapshot | Required |
| `horas_certificadas` | Certified hours | Integer ≥ 0 |
| `horas_digitales_minutos` | Verified digital minutes | Integer ≥ 0 |
| `horas_practica_minutos` | Verified practice minutes | Integer ≥ 0 |
| `desglose_horas_json` | Full hour reconciliation detail | JSON |
| `competencias_validadas_json` | Validated competencies | JSON |
| `nivel_rubrica_alcanzado` | Best rubric result | JSON |
| `emitido_at` | Issuance timestamp | Required |
| `revocado_at` | Revocation timestamp | Nullable |
| `hash_integridad` | Integrity hash | Required |
| `open_badge_json` | Open Badges 3.0 assertion | JSON |
| `open_badge_emitido_at` | Open Badges issuance time | DateTime |
| `open_badge_version` | Open Badges version | Default 3.0 |

**Section sources**
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> NotIssued
NotIssued --> Eligible : "Meets program rules"
NotIssued --> Ineligible : "Missing progress, attendance, practice, rubric, reflection, or D-06 reconciliation"
Eligible --> Issued : "Certificate created"
Issued --> Revoked : "Revocation recorded"
Revoked --> [*]
Issued --> [*]
```

**Diagram sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [pdf.ts:11-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L11-L22)
- [verificar/[codigo].astro:22-43](file://src/pages/verificar/[codigo].astro#L22-L43)

### Ownership boundaries

- The certificate belongs to the enrollment and learner; it is not freely editable through public endpoints.
- Batch issuance requires admin session validation.
- Verification is public but read-only.
- PDF generation depends on the stored certificate record and returns clear errors for missing or revoked records.

## Key Constraints & Boundaries

### Issuance constraints

- A certificate cannot be issued for enrollments in revoked, expired, or pending-payment state.
- Programs marked as `guia_kit` or explicitly non-certifiable cannot emit a verifiable certificate.
- Minimum progress must meet the program rule, defaulting to 100% when not configured.
- Attendance is required only when the program rule enables it.
- Practical delivery approval is required only when the program rule enables it.
- Four-level rubric thresholds are enforced only when the program rule enables them.
- Metacognitive reflection is required only when the program rule enables it and must meet the minimum length.
- D-06 hour reconciliation is enforced when enabled; a gap larger than 30 minutes blocks issuance.

**Section sources**
- [certificado-emision.ts:57-99](file://src/lib/certificado-emision.ts#L57-L99)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### Verification and trust constraints

- Verification checks both existence and revocation status.
- A revoked certificate returns HTTP 410 from the PDF endpoint.
- The PDF includes a verification URL and QR code so third parties can independently validate authenticity.
- The integrity hash ties the verification code, learner email, program title, and issuance time together.

**Section sources**
- [pdf.ts:11-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L11-L22)
- [certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)
- [verificar/[codigo].astro:22-43](file://src/pages/verificar/[codigo].astro#L22-L43)

### Operational constraints

- Batch issuance requires admin authentication.
- Batch results distinguish newly issued, already issued, ineligible, state-skipped, and errored enrollments.
- PDF responses use short private caching to avoid excessive regeneration while remaining fresh enough for normal use.

**Section sources**
- [certificados-lote.ts:13-90](file://src/pages/api/operacion/cursos/certificados-lote.ts#L13-L90)
- [pdf.ts:39-46](file://src/pages/api/certificados/[codigo]/pdf.ts#L39-L46)