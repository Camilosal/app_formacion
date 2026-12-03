# Certification and verifiable credentials

<cite>
**Referenced Files in This Document**
- [certificado-emision.ts](file://src/lib/certificado-emision.ts)
- [certificados-core.mjs](file://src/lib/certificados-core.mjs)
- [kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [emitir.ts](file://src/pages/api/operacion/certificados/emitir.ts)
- [pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [verificar-[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [06-interoperabilidad-y-tecnologia.md](file://docs/kh-ped-01/06-interoperabilidad-y-tecnologia.md)
- [VOCABULARIO-Y-ESTADOS.md](file://docs/kh-00/VOCABULARIO-Y-ESTADOS.md)
- [PLAN-PROMOCION-PRODUCCION-V2.md](file://docs/kh-00/PLAN-PROMOCION-PRODUCCION-V2.md)
- [PLAN-PROMOCION-PRODUCCION-V3.md](file://docs/kh-00/PLAN-PROMOCION-PRODUCCION-V3.md)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The certification subsystem of the Hub Iwagé training portal turns completed learning into **trustworthy, third-party-verifiable proof**. It supports three complementary outputs for each eligible learner:

1. A **human-readable PDF certificate** with a verification code and QR code that points to the public verification page.
2. A **machine-readable Open Badges 3.0 JSON-LD assertion** (a Verifiable Credential) that can be consumed by wallets, employers, or partner systems.
3. A **public verification page** (`/verificar/[codigo]`) where anyone — including recruiters, auditors, or automated hiring tools — can confirm whether a certificate is authentic and still valid.

This capability belongs to the student experience (“learn, submit evidence, get certified, showcase your portfolio”) and to institutional partners who need portable, interoperable proof of competence. The system deliberately keeps the traditional PDF alive for rural workflows and users without digital wallets, while adding Open Badges 3.0 as a portable complement rather than a replacement.

**Section sources**
- [06-interoperabilidad-y-tecnologia.md:66-74](file://docs/kh-ped-01/06-interoperabilidad-y-tecnologia.md#L66-L74)

## Core Business Flows

### Certificate issuance flow

A certificate is issued only when the learner’s enrollment satisfies the program’s rules. The operational entry point is an admin-only endpoint that accepts a `matriculaDocumentId` and optionally a `forzar` flag. Internally it:

- Loads the enrollment with its program, modules, lessons, submissions, and existing certificate.
- Computes the reconciled hours between declared course intensity and verified digital + practice minutes (rule D-06).
- Evaluates eligibility against configurable rules: minimum progress, confirmed attendance, approved practical submission, required rubric level, metacognitive reflection, and D-06 reconciliation.
- Generates a unique verification code, computes an integrity hash over the code, holder email, program title, and issue timestamp, and builds the Open Badges 3.0 assertion if the rubric threshold is met.
- Persists the certificate record, updates the enrollment to `completada`, emits a learning event, and returns both the verification URL and the PDF URL.

```mermaid
flowchart TD
Start(["Admin calls emit certificate"]) --> Auth["Validate admin session"]
Auth --> LoadMat["Load enrollment with program, modules, submissions"]
LoadMat --> Hours["Compute reconciled hours (D-06)"]
Hours --> Eligible{"Eligible?"}
Eligible --> |No| Reject["Return missing reasons / status 422"]
Eligible --> |Yes| Code["Generate HUB-CERT code + integrity hash"]
Code --> Badge{"Open Badges 3.0 eligible?"}
Badge --> |Yes| BuildOB["Build OB3 assertion"]
Badge --> |No| SkipOB["Skip badge generation"]
BuildOB --> Persist["Persist certificate record"]
SkipOB --> Persist
Persist --> UpdateEnrollment["Set enrollment to completada"]
UpdateEnrollment --> Notify["Emit learning event + notification"]
Notify --> Return(["Return verifyUrl + pdfUrl + optional openBadgeUrl"])
```

**Diagram sources**
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)

### Public verification flow

Third parties do not need credentials to verify a certificate. They use the public verification page or the public badge endpoint:

- `/verificar/[codigo]` loads the certificate record, checks that it is not revoked, and renders a human-friendly summary with the holder name, program, brand, hours breakdown, rubric scores, validated competencies, issue date, and integrity hash prefix. If eligible, it exposes buttons to download the PDF and to fetch the Open Badges 3.0 JSON-LD.
- `/api/public/certificados/[codigo]/badge.json` returns the live-built Open Badges 3.0 assertion in `application/ld+json`. It re-evaluates eligibility on every request so that recent consent revocations are respected, and returns HTTP 410 for revoked certificates and HTTP 409 when the rubric threshold is not met.
- `/api/certificados/[codigo]/pdf` returns the generated PDF bytes with `Content-Disposition: inline` and a short private cache header. Revoked certificates return HTTP 410.

```mermaid
sequenceDiagram
participant ThirdParty as "Third party verifier"
participant VerifyPage as "/verificar/[codigo]"
participant BadgeApi as "/api/public/certificados/[codigo]/badge.json"
participant PdfApi as "/api/certificados/[codigo]/pdf"
participant Strapi as "Strapi certificados"
ThirdParty->>VerifyPage : GET /verificar/HUB-CERT-XXXXXX
VerifyPage->>Strapi : Find certificate by codigo_verificacion
Strapi-->>VerifyPage : Certificate record
VerifyPage-->>ThirdParty : HTML verification page (valid or revoked)
ThirdParty->>BadgeApi : GET /api/public/certificados/HUB-CERT-XXXXXX/badge.json
BadgeApi->>Strapi : Find certificate + matricula + entregas + programa
Strapi-->>BadgeApi : Enriched data
BadgeApi->>BadgeApi : Rebuild OB3 assertion live
BadgeApi-->>ThirdParty : application/ld+json (or 409/410)
ThirdParty->>PdfApi : GET /api/certificados/HUB-CERT-XXXXXX/pdf
PdfApi->>Strapi : Find certificate
Strapi-->>PdfApi : Certificate record
PdfApi-->>ThirdParty : application/pdf (or 410)
```

**Diagram sources**
- [verificar-[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)

### Open Badges 3.0 eligibility gate

Not every certificate qualifies for the portable badge. The system requires:

- A non-null `nivel_rubrica_alcanzado` object.
- An execution score (`B_ejecucion`) of at least 3 out of 4.
- The certificate must not be revoked.

If these conditions are not met, the badge endpoint returns a structured error instead of a credential, which prevents invalid credentials from circulating in wallets or employer systems.

```mermaid
flowchart TD
Cert["Certificate record"] --> CheckRevoked{"revocado_at set?"}
CheckRevoked --> |Yes| NotEligible["Not eligible: certificate_revoked"]
CheckRevoked --> |No| CheckRubric{"nivel_rubrica_alcanzado present?"}
CheckRubric --> |No| NotEligible
CheckRubric --> |Yes| CheckExec{"B_ejecucion >= 3?"}
CheckExec --> |No| NotEligible
CheckExec --> |Yes| Eligible["Eligible for Open Badges 3.0"]
```

**Diagram sources**
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)

**Section sources**
- [verificar-[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Certificate issuance API (`/api/operacion/certificados/emitir`) | Admin-only endpoint that evaluates eligibility, generates codes and hashes, persists certificates, and returns URLs. | Operational staff can issue certificates reliably and idempotently. | Returns `ok: true` with `codigo_verificacion`, `verifyUrl`, and `pdfUrl`; returns `missingReasons` and appropriate HTTP status when ineligible; rejects revoked/expired/pending-payment enrollments. |
| Eligibility engine (`evaluateCertificateEligibility`) | Applies program rules: progress, attendance, approved submission, rubric thresholds, metacognitive reflection, and D-06 reconciliation. | Guarantees that only learners meeting documented criteria receive a certificate. | Produces a boolean `eligible`, a list of `missingReasons`, and the best rubric snapshot. |
| Hours reconciliation (`computeConciliatedProgramHours`) | Sums lesson durations, adds verified practice minutes, compares with declared intensity, and flags D-06 gaps larger than 30 minutes. | Ensures reported hours match verified activity. | Returns `digitalMinutes`, `practiceMinutes`, `totalMinutes`, `horasRecomendadas`, `gapMinutes`, and `conciliadoD06`. |
| Integrity hash (`computeIntegrityHash`) | SHA-256 over code, normalized email, program title, and issue timestamp using a secret. | Enables offline or server-side verification of certificate authenticity. | Deterministic for identical inputs; normalizes email casing and whitespace. |
| PDF generator (`buildCertificatePdfBytes`) | Renders an A4 landscape certificate with borders, titles, holder name, program, brand, hours breakdown, rubric performance, validated competencies, verification code, verification URL, and a QR code. | Provides a printable, official-looking document for administrative and rural use cases. | Output starts with `%PDF-`; handles accented characters, quotes, and emojis safely. |
| Open Badges 3.0 builder (`buildOpenBadge3Assertion`) | Builds a W3C Verifiable Credentials / Open Badges 3.0 JSON-LD assertion with issuer profile, subject pseudonym, achievement, alignment, criteria, optional public evidence, and hosted verification metadata. | Makes credentials portable across wallets and employer systems. | Returns `{ ok: true, badge }` when eligible; otherwise `{ ok: false, reason }`. |
| Public badge endpoint (`/api/public/certificados/[codigo]/badge.json`) | Serves live-built OB3 assertions as `application/ld+json`, enforcing revocation and rubric gates. | Third parties can programmatically consume verifiable credentials. | Returns 200 with LD+JSON, 409 when below Tier 6 threshold, 410 when revoked, 404 when not found. |
| Verification page (`/verificar/[codigo]`) | Human-readable public page showing validity, holder, program, brand, hours, rubric scores, competencies, issue date, hash prefix, and action buttons. | Anyone can visually confirm a certificate’s authenticity. | Shows “Certificado auténtico y vigente” or “Certificado revocado”; links to PDF and OB3 JSON-LD when eligible. |
| PDF endpoint (`/api/certificados/[codigo]/pdf`) | Serves the generated PDF with inline disposition and short private cache. | Recruiters and learners can download the official document. | Returns 200 PDF, 404 when missing, 410 when revoked. |
| Strapi certificate schema | Stores verification code, snapshots, hours, rubric, competencies, issue/revocation timestamps, integrity hash, and Open Badges payload. | Single source of truth for all certificate artifacts. | Unique `codigo_verificacion`; required `hash_integridad` and `emitido_at`; optional `revocado_at`. |

**Section sources**
- [emitir.ts:1-50](file://src/pages/api/operacion/certificados/emitir.ts#L1-L50)
- [certificados-core.mjs:22-35](file://src/lib/certificados-core.mjs#L22-L35)
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [certificados-core.mjs:198-369](file://src/lib/certificados-core.mjs#L198-L369)
- [kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [schema.json:1-81](file://strapi/src/api/certificado/content-types/certificado/schema.json#L1-L81)

## Data & State

### Core certificate model

The certificate record is the authoritative artifact. It stores snapshots of the holder’s name, program title, and brand at issue time, the certified hours, the detailed digital/practice breakdown, validated competencies, the achieved rubric level, the issue timestamp, the integrity hash, and the Open Badges payload when applicable.

```mermaid
erDiagram
CERTIFICADO {
string codigo_verificacion PK
string nombre_titular_snapshot
string titulo_programa_snapshot
string marca_snapshot
integer horas_certificadas
integer horas_digitales_minutos
integer horas_practica_minutos
json desglose_horas_json
json competencias_validadas_json
json nivel_rubrica_alcanzado
datetime emitido_at
datetime revocado_at
string hash_integridad
json open_badge_json
datetime open_badge_emitido_at
string open_badge_version
}
MATRICULA {
string documentId PK
string estado
datetime completada_at
json certificado
}
CERTIFICADO ||--|| MATRICULA : "oneToOne matricula"
```

**Diagram sources**
- [schema.json:13-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L13-L78)

### Key state transitions

- **Issuance**: When eligibility passes, the system creates a certificate record, sets the enrollment to `completada`, and records the Open Badges version and emission timestamp when the badge was built.
- **Revocation**: A certificate becomes invalid when `revocado_at` is set. Both the PDF and badge endpoints reject revoked certificates with HTTP 410, and the verification page shows “Certificado revocado”.
- **Open Badges eligibility**: Even if a certificate exists, the JSON-LD is only emitted when the rubric threshold is met; otherwise the endpoint returns 409 with a reason code.

```mermaid
stateDiagram-v2
[*] --> Emitido
Emitido --> Completada : "enrollment updated"
Emitido --> Revocado : "revocado_at set"
Completada --> Revocado : "revocado_at set"
Revocado --> [*]
```

**Diagram sources**
- [certificado-emision.ts:153-158](file://src/lib/certificado-emision.ts#L153-L158)
- [pdf.ts:20-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L20-L22)
- [badge.json.ts:37-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L37-L42)

### Data ownership boundaries

- **Holder identity**: The certificate stores a snapshot of the holder’s name at issue time. The Open Badges subject uses a pseudonym derived from the learner’s subject key when available, falling back to a certificate-holder URN.
- **Public evidence**: Evidence artifacts are included in the Open Badges assertion only when the submission has `privacidad === 'publicable_autorizada'` and passes the portfolio eligibility check. Consent revocation is respected on every badge request.
- **Hours and rubric**: The reconciled hours and best rubric snapshot travel with the certificate, ensuring the printed PDF and the machine-readable badge describe the same evaluation outcome.

**Section sources**
- [kh-openbadges-core.mjs:57-80](file://src/lib/kh-openbadges-core.mjs#L57-L80)
- [certificado-emision.ts:122-136](file://src/lib/certificado-emision.ts#L122-L136)

## Key Constraints & Boundaries

### Non-functional requirements

- **Public verification without authentication**: Anyone can call `/verificar/[codigo]`, `/api/public/certificados/[codigo]/badge.json`, and `/api/certificados/[codigo]/pdf`. No admin token is required for verification.
- **Revocation enforcement**: All public certificate endpoints check `revocado_at` and return HTTP 410 for revoked records.
- **Open Badges threshold**: Only certificates with `B_ejecucion >= 3` produce a valid JSON-LD credential; otherwise the endpoint returns 409.
- **Private content protection**: Evidences and downloads remain behind permission checks; only submissions explicitly authorized for publication appear in the badge.
- **Deterministic integrity hash**: The hash is computed over normalized inputs, making it reproducible for verification scripts.

### Dependencies and integration boundaries

- **Strapi**: All certificate reads go through `strapiFetch` against the `certificados` collection.
- **PDF library**: PDF generation uses `pdf-lib` with standard Helvetica fonts and embedded PNG QR codes.
- **QR generation**: Verification URLs are encoded as QR images inside the PDF.
- **Learning events**: Issuance emits an `awarded_credential` XAPI event and a formation notification, decoupled from the core issuance path.
- **Environment configuration**: The base URL comes from `APP_URL` (defaulting to `https://formacion.iwage.co`), and the integrity secret falls back to `FORMACION_CACHE_SECRET`, then `FORMACION_RESERVAS_HMAC_SECRET`, then a hardcoded default.

### Business constraints

- **D-06 reconciliation**: Programs that declare certified hours must reconcile them with verified digital and practice minutes within a 30-minute tolerance; otherwise issuance is blocked unless forced.
- **Downloadable resources**: `guia_kit` modalities are not certifiable even when marked certificable.
- **Rubric requirements**: Programs may require an approved practical submission, a four-level rubric, and a metacognitive reflection of at least 15 characters.
- **Open Badges evolution**: The current PDF certificate remains the primary artifact for print and administrative workflows; Open Badges 3.0 is a portable complement introduced in KH-09, not a replacement.

**Section sources**
- [certificados-core.mjs:37-97](file://src/lib/certificados-core.mjs#L37-L97)
- [certificados-core.mjs:99-196](file://src/lib/certificados-core.mjs#L99-L196)
- [kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [06-interoperabilidad-y-tecnologia.md:66-74](file://docs/kh-ped-01/06-interoperabilidad-y-tecnologia.md#L66-L74)
- [PLAN-PROMOCION-PRODUCCION-V2.md:125-136](file://docs/kh-00/PLAN-PROMOCION-PRODUCCION-V2.md#L125-L136)
- [PLAN-PROMOCION-PRODUCCION-V3.md:110-120](file://docs/kh-00/PLAN-PROMOCION-PRODUCCION-V3.md#L110-L120)