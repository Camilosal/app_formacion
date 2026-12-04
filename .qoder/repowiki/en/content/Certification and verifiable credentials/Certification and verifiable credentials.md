# Certification and verifiable credentials

<cite>
**Referenced Files in This Document**
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [verificar page](file://src/pages/verificar/[codigo].astro)
- [certificado schema](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Product Overview

The certification capability of the Hub Iwagé training portal turns completed learning into a **publicly verifiable credential**. It serves four main audiences:

| Audience | What they get | Why it matters |
|---|---|---|
| Students | A unique verification code, a downloadable PDF certificate, and an Open Badges 3.0 JSON-LD badge when eligible | Proof of completion that can be shared on LinkedIn, included in a portfolio, or shown to employers |
| Employers and institutions | A public verification page and machine-readable Open Badges data | Independent confirmation that the credential is authentic, unrevoked, and tied to a real program |
| Editorial and operations teams | One-click issuance for individual enrollments and batch issuance for cohorts | Consistent rules, auditable hours, and rubric-based performance evidence |
| Third-party systems | A stable `badge.json` endpoint and verification URL | Interoperability with Open Badges infrastructure without exposing private student files |

The system does not treat certificates as decorative documents. Each certificate records who earned it, which program it belongs to, how many hours were verified, what competencies were validated, and whether the underlying enrollment has been revoked. The same record powers three outputs:

1. A human-friendly verification page.
2. A printable PDF with a QR code pointing to that page.
3. An Open Badges 3.0 assertion for interoperable credential exchange.

**Section sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [verificar page:26-117](file://src/pages/verificar/[codigo].astro#L26-L117)
- [certificado schema:14-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L14-L78)

## Core Business Flows

### Certificate issuance flow

Issuance starts from the operations interface. An operator requests issuance for a specific enrollment. The system loads the enrollment graph, including the program, brand, modules, lessons, submissions, and any existing certificate.

```mermaid
flowchart TD
Start["Operator requests issuance"] --> Auth["Validate admin session"]
Auth --> LoadEnrollment["Load enrollment with program, submissions, and student"]
LoadEnrollment --> Eligibility["Evaluate eligibility rules"]
Eligibility --> Eligible{"Eligible?"}
Eligible --> |No| Reject["Return missing reasons"]
Eligible --> |Yes| ComputeHours["Compute digital and practice minutes"]
ComputeHours --> D06Check{"D-06 hour reconciliation passes?"}
D06Check --> |No| Reject
D06Check --> |Yes| GenerateCode["Generate unique verification code"]
GenerateCode --> IntegrityHash["Compute integrity hash"]
IntegrityHash --> BuildOpenBadge["Build Open Badges 3.0 assertion"]
BuildOpenBadge --> Persist["Persist certificate record"]
Persist --> Notify["Send training event notification"]
Notify --> XAPI["Emit xAPI awarded_credential event"]
XAPI --> ReturnResult["Return verification URL, PDF URL, and Open Badge URL"]
```

**Diagram sources**
- [emitir.ts:6-49](file://src/pages/api/operacion/certificados/emitir.ts#L6-L49)
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)

Key business rules enforced during issuance:

- A certificate cannot be issued for an enrollment marked as revoked, expired, or pending payment.
- Programs marked as non-certifiable or delivered only as downloadable guides do not emit verifiable certificates.
- Eligibility checks progress percentage, confirmed attendance, approved practical submission, rubric thresholds, metacognitive reflection requirements, and D-06 hour reconciliation.
- If all rules pass, the enrollment state is updated to completed unless it already is.
- Issuance emits both a training notification and an xAPI `awarded_credential` event.

### Public verification flow

A third party verifies a certificate by opening its verification URL or calling the public badge endpoint. Both paths read the same Strapi certificate record and reject revoked credentials.

```mermaid
sequenceDiagram
participant ThirdParty as "Third Party"
participant VerifyPage as "Verification Page"
participant BadgeApi as "Public Badge API"
participant Strapi as "Strapi Certificates"
participant OpenBadgesCore as "Open Badges Core"
ThirdParty->>VerifyPage : GET /verificar/{codigo}
VerifyPage->>Strapi : Fetch certificate by codigo_verificacion
Strapi-->>VerifyPage : Certificate record
VerifyPage->>VerifyPage : Check revocation and compute eligibility
VerifyPage-->>ThirdParty : Human-readable verification result
ThirdParty->>BadgeApi : GET /api/public/certificados/{codigo}/badge.json
BadgeApi->>Strapi : Fetch certificate with matricula, programa, entregas
Strapi-->>BadgeApi : Certificate and enrollment graph
BadgeApi->>OpenBadgesCore : buildOpenBadge3Assertion(certificado, matricula, recurso, entregas)
OpenBadgesCore-->>BadgeApi : Open Badges 3.0 assertion or eligibility reason
BadgeApi-->>ThirdParty : JSON-LD credential or error response
```

**Diagram sources**
- [verificar page:9-24](file://src/pages/verificar/[codigo].astro#L9-L24)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)

### PDF download flow

The PDF endpoint is separate from the public badge endpoint. It returns a binary PDF document suitable for printing or embedding in a student’s portfolio.

```mermaid
flowchart TD
Request["GET /api/certificados/{codigo}/pdf"] --> Normalize["Normalize and validate codigo"]
Normalize --> Lookup["Lookup certificate by codigo_verificacion"]
Lookup --> Found{"Certificate found?"}
Found --> |No| NotFound["Return 404"]
Found --> |Yes| Revoked{"Revocado_at set?"}
Revoked --> |Yes| RevokedResponse["Return 410 revoked"]
Revoked --> |No| BuildPdf["Build PDF bytes with title, hours, rubric, and QR"]
BuildPdf --> Response["Return application/pdf with inline filename"]
```

**Diagram sources**
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)

## Feature Module List

### Certificate issuance engine

**Responsibility:** Decide whether an enrollment qualifies for a certificate and create the authoritative certificate record.

**User value:** Operators can issue certificates confidently because eligibility, hours, rubrics, and D-06 reconciliation are evaluated in one place.

**Acceptance criteria:**

- Returns an existing certificate when one is already attached to the enrollment.
- Rejects revoked, expired, or unpaid enrollments.
- Rejects non-certifiable programs and modalities.
- Reports concrete missing reasons instead of a generic failure.
- Persists the verification code, integrity hash, snapshot fields, hours breakdown, validated competencies, rubric level, and Open Badges metadata.
- Emits a training event and xAPI learning event.

**Section sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### PDF certificate generator

**Responsibility:** Produce a printable, branded PDF containing the holder name, program title, brand, certified hours, optional rubric summary, validation code, verification URL, and a scannable QR code.

**User value:** Students and institutions receive a professional document that points directly to the public verification page.

**Acceptance criteria:**

- Requires a valid verification code.
- Returns 404 when no certificate exists.
- Returns 410 when the certificate has been revoked.
- Produces a valid PDF starting with the standard PDF header.
- Sanitizes special characters so the PDF renders correctly across viewers.
- Includes the verification URL and QR code generated from the current application base URL.

**Section sources**
- [pdf.ts:5-50](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L50)
- [certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [certificates.test.mjs:34-83](file://tests/certificates.test.mjs#L34-L83)

### Open Badges 3.0 module

**Responsibility:** Build a standards-compliant Open Badges 3.0 assertion from the certificate record, enrollment graph, resource, and submissions.

**User value:** Third parties can consume a machine-readable credential that includes issuer identity, subject pseudonym, achievement alignment, and optional public evidence.

**Acceptance criteria:**

- Rejects missing or revoked certificates.
- Requires a rubric with at least level 3 execution score for Open Badges 3.0.
- Uses a hashed subject identifier when available; otherwise falls back to a certificate-scoped identifier.
- Includes only public evidence authorized by active consent and not anonymized or revoked.
- Returns a `HostedVerification` object pointing to the public verification page.
- Exposes a stable `badge.json` endpoint returning `application/ld+json`.

**Section sources**
- [kh-openbadges-core.mjs:4-120](file://src/lib/kh-openbadges-core.mjs#L4-L120)
- [badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)

### Public verification page

**Responsibility:** Show a clear, human-readable verification result and provide links to the PDF and Open Badges endpoint when eligible.

**User value:** Anyone with a verification code can confirm authenticity without logging in.

**Acceptance criteria:**

- Displays “not found” when no certificate matches the code.
- Shows “authentic and valid” or “revoked” based on the `revocado_at` field.
- Displays holder name, program, brand, certified hours, D-06 breakdown, rubric scores, validated competencies, and issue date.
- Provides a PDF download link for valid certificates.
- Provides an Open Badges 3.0 link only when the certificate meets Tier 6 eligibility.

**Section sources**
- [verificar page:9-117](file://src/pages/verificar/[codigo].astro#L9-L117)

### Operations issuance API

**Responsibility:** Protect certificate issuance behind admin authentication and delegate business logic to the issuance engine.

**User value:** Only authenticated operators can issue certificates, and errors are returned as structured JSON rather than raw exceptions.

**Acceptance criteria:**

- Requires a valid admin session token.
- Validates request body and requires `matriculaDocumentId`.
- Loads the enrollment with the full certificate population graph.
- Returns structured success or failure responses, including missing reasons.

**Section sources**
- [emitir.ts:6-49](file://src/pages/api/operacion/certificados/emitir.ts#L6-L49)
- [certificado-emision.ts:14-28](file://src/lib/certificado-emision.ts#L14-L28)

## Data & State

### Certificate record model

The certificate is stored as a dedicated collection type. Its most important fields are:

| Field | Purpose | Trust implication |
|---|---|---|
| `codigo_verificacion` | Unique verification code used in URLs and PDFs | Primary public identifier |
| `nombre_titular_snapshot` | Holder name at issuance time | Immutable snapshot |
| `titulo_programa_snapshot` | Program title at issuance time | Immutable snapshot |
| `marca_snapshot` | Brand or project name at issuance time | Immutable snapshot |
| `horas_certificadas` | Declared certified hours | Business rule output |
| `horas_digitales_minutos` | Verified digital minutes | D-06 reconciliation input |
| `horas_practica_minutos` | Verified practice minutes | D-06 reconciliation input |
| `desglose_horas_json` | Full hour reconciliation details | Audit trail |
| `competencias_validadas_json` | Validated competencies and levels | Performance evidence |
| `nivel_rubrica_alcanzado` | Best rubric evaluation | Open Badges eligibility gate |
| `emitido_at` | Issue timestamp | Non-repudiation anchor |
| `revocado_at` | Revocation timestamp | Public revocation signal |
| `hash_integridad` | SHA-256 integrity hash | Tamper detection |
| `open_badge_json` | Cached Open Badges 3.0 assertion | Optional interoperability artifact |
| `open_badge_emitido_at` | When the cached badge was built | Versioning hint |
| `open_badge_version` | Open Badages specification version | Compatibility marker |

**Section sources**
- [certificado schema:14-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L14-L78)

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Enrollment
Enrollment --> Eligible : "Progress, attendance, and submissions satisfy rules"
Eligible --> Issued : "issueCertificateForMatricula succeeds"
Issued --> Revoked : "revocado_at set"
Issued --> Completed : "enrollment state updated"
Revoked --> [*]
Completed --> [*]
```

The critical boundary is `revocado_at`. Once set, both the verification page and the Open Badges endpoint refuse to treat the credential as valid.

**Section sources**
- [certificado-emision.ts:57-59](file://src/lib/certificado-emision.ts#L57-L59)
- [pdf.ts:20-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L20-L22)
- [badge.json.ts:37-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L37-L42)
- [verificar page:22-23](file://src/pages/verificar/[codigo].astro#L22-L23)

### Ownership boundaries

- The **certificate record** is the source of truth for verification results.
- The **enrollment** remains the source of truth for access, progress, and revocation state.
- The **PDF** is a derived presentation artifact; it is not itself cryptographically signed, but it embeds the verification URL and QR code.
- The **Open Badges assertion** is rebuilt on demand from the certificate and enrollment graph, so it reflects recent consent and revocation changes even if a cached copy exists.
- Private evidence is never embedded in the Open Badges payload unless the submission explicitly allows public portfolio visibility.

**Section sources**
- [kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)
- [badge.json.ts:44-56](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L44-L56)

## Key Constraints & Boundaries

### Verification constraints

- A certificate must exist and must not have `revocado_at` set.
- The verification code is case-insensitive after normalization.
- The PDF endpoint returns 404 for missing records and 410 for revoked records.
- The Open Badges endpoint returns 400 for missing codes, 404 for missing certificates, 410 for revoked certificates, and 409 when the rubric threshold is not met.

**Section sources**
- [pdf.ts:5-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L22)
- [badge.json.ts:5-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L42)

### Open Badges eligibility constraint

Open Badges 3.0 is intentionally stricter than basic certificate issuance. A certificate must have a rubric with an execution score of at least 3 out of 4. This ensures the interoperable badge represents observable performance rather than mere participation.

**Section sources**
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [badge.json.ts:58-67](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L58-L67)

### D-06 hour reconciliation constraint

Certified hours are reconciled against actual lesson duration and verified practice minutes. If declared hours differ by more than 30 minutes, or if required declarations are missing, issuance fails under the D-06 enforcement rule.

**Section sources**
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [certificados-core.mjs:185-189](file://src/lib/certificados-core.mjs#L185-L189)

### Integration boundaries

- All certificate reads go through Strapi using the `certificados` collection.
- The public badge endpoint uses `no-store` cache headers, so third parties always receive fresh eligibility decisions.
- The PDF endpoint uses a short private cache header appropriate for browser downloads.
- The verification page is designed for direct sharing and third-party inspection.
- External Open Badges infrastructure consumes the `badge.json` endpoint and the hosted verification URL.

**Section sources**
- [badge.json.ts:69-80](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L69-L80)
- [pdf.ts:39-45](file://src/pages/api/certificados/[codigo]/pdf.ts#L39-L45)
- [kh-openbadges-core.mjs:82-119](file://src/lib/kh-openbadges-core.mjs#L82-L119)

### Security and privacy constraints

- Private evidence is filtered before inclusion in the Open Badges assertion.
- Subject identity is pseudonymized when a subject key exists.
- The integrity hash combines the verification code, normalized email, program title, issue time, and secret.
- Admin-only issuance prevents arbitrary certificate creation.

**Section sources**
- [kh-openbadges-core.mjs:57-60](file://src/lib/kh-openbadges-core.mjs#L57-L60)
- [kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)
- [certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)
- [emitir.ts:13-16](file://src/pages/api/operacion/certificados/emitir.ts#L13-L16)