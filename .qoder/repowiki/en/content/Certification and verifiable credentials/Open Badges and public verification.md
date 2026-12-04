# Open Badges and public verification

<cite>
**Referenced Files in This Document**
- [src/pages/verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [src/lib/kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [src/lib/certificado-emision.ts](file://src/lib/certificado-emision.ts)
</cite>

## Product Overview

This page explains how verifiable badges work for employers, institutions, and other third parties who need to confirm that a credential issued by the Formación Hub is authentic, current, and aligned with the program’s performance criteria.

The system issues **verifiable certificates** when a learner completes an eligible program. Each certificate has:

- A unique verification code.
- A human-readable verification page.
- An optional **Open Badges 3.0 JSON-LD assertion** when the learner meets the required rubric threshold.
- A PDF download link from the verification page.

Employers or institutions can use either the verification page or the Open Badges 3.0 endpoint to validate a credential without needing login credentials. The verification result is based on live data stored in the Formación Hub, not on a static file.

**Section sources**
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/certificado-emision.ts:1-209](file://src/lib/certificado-emision.ts#L1-L209)

## Core Business Flows

### Public verification flow

An employer or institution receives a verification code from a learner. They open the public verification URL and the system returns a clear status:

```mermaid
flowchart TD
Start["Employer opens verification page"] --> CodeInput["System reads verification code"]
CodeInput --> Lookup["Look up certificate record"]
Lookup --> Found{"Certificate found?"}
Found --> |No| NotFound["Show 'certificate not found'"]
Found --> |Yes| Revoked{"Certificate revoked?"}
Revoked --> |Yes| Invalid["Show 'certificate revoked'"]
Revoked --> |No| Valid["Show 'authentic and valid'"]
Valid --> Actions["Offer PDF download"]
Valid --> Ob3Check{"Meets Open Badges 3.0 threshold?"}
Ob3Check --> |Yes| Ob3Link["Show Open Badges 3.0 JSON-LD link"]
Ob3Check --> |No| NoOb3["Do not show Open Badges 3.0 link"]
NotFound --> End(["Verification ends"])
Invalid --> End
Actions --> End
Ob3Link --> End
NoOb3 --> End
```

**Diagram sources**
- [src/pages/verificar/[codigo].astro:6-24](file://src/pages/verificar/[codigo].astro#L6-L24)
- [src/pages/verificar/[codigo].astro:26-117](file://src/pages/verificar/[codigo].astro#L26-L117)

### Open Badges 3.0 public endpoint flow

When a caller requests the Open Badges 3.0 JSON-LD assertion, the API performs the same core checks as the verification page, plus additional eligibility rules:

```mermaid
sequenceDiagram
participant Employer as "Employer or Institution"
participant BadgeApi as "Public badge JSON API"
participant Strapi as "Certificate database"
participant BadgeCore as "Open Badges 3.0 builder"
Employer->>BadgeApi : GET /api/public/certificados/{code}/badge.json
BadgeApi->>Strapi : Find certificate by verification code
Strapi-->>BadgeApi : Certificate record
BadgeApi->>BadgeApi : Check code present
BadgeApi->>BadgeApi : Check certificate exists
BadgeApi->>BadgeApi : Check certificate not revoked
BadgeApi->>BadgeCore : Build Open Badges 3.0 assertion
BadgeCore-->>BadgeApi : Eligible or ineligible
BadgeApi-->>Employer : 200 JSON-LD, 400, 404, 409, 410, or 500
```

**Diagram sources**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [src/lib/kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)

### Issuance context relevant to verification

Although this page focuses on verification, it is important to understand what makes a badge verifiable in the first place. A certificate is created only after the system evaluates program rules, hours, practice approval, and competency evaluation. When issuance succeeds, the system also stores the Open Badges 3.0 assertion metadata so the public endpoint can serve it later.

```mermaid
flowchart TD
Matricula["Learner enrollment"] --> Rules["Evaluate certificate rules"]
Rules --> Eligible{"Eligible?"}
Eligible --> |No| Reject["Return eligibility error"]
Eligible --> |Yes| Generate["Generate verification code and integrity hash"]
Generate --> BuildOB3["Build Open Badges 3.0 assertion"]
BuildOB3 --> Persist["Persist certificate and Open Badges metadata"]
Persist --> Notify["Send completion notification"]
Notify --> Available["Certificate becomes publicly verifiable"]
```

**Diagram sources**
- [src/lib/certificado-emision.ts:30-99](file://src/lib/certificado-emision.ts#L30-L99)
- [src/lib/certificado-emision.ts:101-151](file://src/lib/certificado-emision.ts#L101-L151)
- [src/lib/certificado-emision.ts:153-208](file://src/lib/certificado-emision.ts#L153-L208)

## Feature Module List

### Public verification page

**Responsibility:**  
Display whether a certificate is authentic, valid, revoked, or missing. It shows the holder name, program title, brand, issued date, verified hours breakdown, rubric level, validated competencies, and integrity hash prefix.

**User value:**  
Employers and institutions can quickly confirm whether a credential belongs to the Formación Hub and whether it is still active.

**Acceptance criteria:**

- A missing code returns a “certificate not found” state.
- A revoked certificate returns a “certificate revoked” state.
- A valid certificate returns “authentic and valid.”
- Only valid certificates expose the PDF download button.
- Only certificates that meet the Open Badges 3.0 threshold expose the JSON-LD badge link.
- The page uses the cleaned, uppercase verification code consistently.

**Section sources**
- [src/pages/verificar/[codigo].astro:6-24](file://src/pages/verificar/[codigo].astro#L6-L24)
- [src/pages/verificar/[codigo].astro:26-117](file://src/pages/verificar/[codigo].astro#L26-L117)

### Open Badges 3.0 public JSON-LD endpoint

**Responsibility:**  
Serve a machine-readable Open Badges 3.0 Verifiable Credential when the certificate exists, is not revoked, and meets the rubric threshold.

**User value:**  
Institutions, HR systems, and digital wallets can consume structured credential data instead of parsing HTML.

**Acceptance criteria:**

- Missing code returns HTTP 400.
- Unknown certificate returns HTTP 404.
- Revoked certificate returns HTTP 410.
- Certificate does not meet Open Badges 3.0 threshold returns HTTP 409.
- Internal errors return HTTP 500.
- Successful response returns `application/ld+json`.
- Response headers include `no-store` cache control.

**Section sources**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)

### Open Badges 3.0 eligibility and assertion builder

**Responsibility:**  
Decide whether a certificate qualifies for Open Badges 3.0 and build the credential object with issuer, subject, achievement, alignment, evidence, and verification fields.

**User value:**  
Ensures that only credentials meeting the Tier 6 execution threshold are exposed as Open Badges 3.0 assertions.

**Acceptance criteria:**

- Missing certificate returns ineligible.
- Revoked certificate returns ineligible.
- Missing rubric tier returns ineligible.
- Execution score below 3 returns ineligible.
- Eligible assertions include verification URL pointing to the public verification page.
- Subject identity is pseudonymized when a subject key exists.
- Public evidence is included only when consent and portfolio permissions allow it.

**Section sources**
- [src/lib/kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [src/lib/kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)

### Certificate issuance integration

**Responsibility:**  
Compute eligibility, generate the verification code, compute the integrity hash, build the Open Badges 3.0 assertion, persist the certificate, and return URLs used by both the verification page and the Open Badges endpoint.

**User value:**  
Guarantees that every verifiable certificate has consistent metadata, including the Open Badges version and emission timestamp when applicable.

**Acceptance criteria:**

- Existing certificate returns existing code and URLs.
- Non-certifiable modalities return D-06 eligibility error.
- Integrity hash is computed from code, email, program title, and emission time.
- Open Badges metadata is persisted when issuance is successful.
- Completion notification includes verification and PDF URLs.

**Section sources**
- [src/lib/certificado-emision.ts:30-99](file://src/lib/certificado-emision.ts#L30-L99)
- [src/lib/certificado-emision.ts:101-151](file://src/lib/certificado-emision.ts#L101-L151)
- [src/lib/certificado-emision.ts:153-208](file://src/lib/certificado-emision.ts#L153-L208)

## Data & State

### Core verification data model

The verification experience depends on a certificate record containing:

| Field | Purpose | Verification impact |
|---|---|---|
| `codigo_verificacion` | Unique verification code | Primary lookup key |
| `nombre_titular_snapshot` | Holder name shown to verifier | Human confirmation |
| `titulo_programa_snapshot` | Program title | Achievement context |
| `marca_snapshot` | Brand or project | Issuer context |
| `emitido_at` | Emission timestamp | Validity display |
| `revocado_at` | Revocation timestamp | Determines validity |
| `hash_integridad` | Integrity hash | Trust anchor |
| `horas_certificadas` | Certified hours | Hours summary |
| `horas_digitales_minutos` | Digital minutes | Verified breakdown |
| `horas_practica_minutos` | Practice minutes | Verified breakdown |
| `nivel_rubrica_alcanzado` | Best rubric tier | Open Badges 3.0 eligibility |
| `competencias_validadas_json` | Validated competencies | Alignment data |
| `open_badge_version` | Open Badges specification version | Interoperability signal |
| `open_badge_emitido_at` | Open Badges emission timestamp | Assertion provenance |

### Key state transitions

```mermaid
stateDiagram-v2
[*] --> Pending : "Enrollment completed"
Pending --> Issued : "Eligible and issued"
Issued --> Valid : "Publicly verifiable"
Valid --> Revoked : "Revocation recorded"
Revoked --> Invalid : "Verifier sees revoked status"
Valid --> NotFound : "Unknown code"
NotFound --> [*]
Invalid --> [*]
```

**Diagram sources**
- [src/pages/verificar/[codigo].astro:22-24](file://src/pages/verificar/[codigo].astro#L22-L24)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:37-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L37-L42)

### Data ownership boundaries

- The Formación Hub owns the certificate record and its verification state.
- Employers and institutions are consumers; they do not modify certificate state through the public endpoints.
- Open Badges 3.0 assertions reference the issuer profile and the public verification URL, but the authoritative state remains in the Formación Hub.
- Public evidence inside the Open Badges assertion is filtered by portfolio consent and revocation state.

**Section sources**
- [src/lib/kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)
- [src/lib/kh-openbadges-core.mjs:82-117](file://src/lib/kh-openbadges-core.mjs#L82-L117)

## Key Constraints & Boundaries

### Verification constraints

- A verification code must be present and non-empty.
- The code is normalized to uppercase before lookup.
- A missing certificate returns a clear “not found” message.
- A revoked certificate is treated as invalid.
- The Open Badges 3.0 endpoint enforces stricter eligibility than the verification page.

### Open Badges 3.0 constraints

- The certificate must exist.
- The certificate must not be revoked.
- The rubric tier must be present.
- The execution score must be at least 3 out of 4.
- The assertion includes a hosted verification URL pointing to the public verification page.
- Evidence is included only when explicitly authorized and not anonymized or revoked.

### Integration boundaries

- The public verification page queries the certificate store directly.
- The Open Badges 3.0 endpoint also queries the certificate store and then builds the assertion dynamically.
- Both flows avoid caching sensitive or mutable credential state by using `no-store` headers where appropriate.
- The Open Badges 3.0 endpoint returns structured HTTP status codes suitable for automated verification tools.

### Business constraints

- Only programs and modalities allowed to issue certificates produce verification pages.
- Open Badges 3.0 is a complementary credential layer tied to observable performance, not every certificate automatically becomes an Open Badges 3.0 assertion.
- Verification results reflect current database state, including recent revocations.

**Section sources**
- [src/pages/verificar/[codigo].astro:6-24](file://src/pages/verificar/[codigo].astro#L6-L24)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L42)
- [src/lib/kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)
- [src/lib/certificado-emision.ts:73-99](file://src/lib/certificado-emision.ts#L73-L99)