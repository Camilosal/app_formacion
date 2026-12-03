# Open Badges and public verification

<cite>
**Referenced Files in This Document**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts](file://src/pages/api/public/certificados/[codigo]/badge.json.ts)
- [src/lib/kh-openbadges-core.mjs](file://src/lib/kh-openbadges-core.mjs)
- [src/pages/verificar/[codigo].astro](file://src/pages/verificar/[codigo].astro)
- [src/pages/api/certificados/[codigo]/pdf.ts](file://src/pages/api/certificados/[codigo]/pdf.ts)
- [strapi/src/api/certificado/content-types/certificado/schema.json](file://strapi/src/api/certificado/content-types/certificado/schema.json)
- [src/lib/kh-portfolio-core.mjs](file://src/lib/kh-portfolio-core.mjs)
- [tests/kh09-aliados-licencias-comunidad.test.mjs](file://tests/kh09-aliados-licencias-comunidad.test.mjs)
</cite>

## Product Overview

This document explains how verifiable badges work for employers, institutions, and other third parties who need to confirm that a learner has completed a Formación Hub program. The system issues **Open Badges 3.0** credentials only when the learner’s practical performance meets a defined rubric threshold. Anyone with the certificate code can open a public verification page; eligible certificates also expose an Open Badges JSON-LD asset that credential wallets and employer systems can consume.

The user-facing value is simple:

- Employers receive a stable verification URL and, when eligible, a machine-readable badge.
- Institutions can audit whether a credential is authentic, current, and tied to observable practical performance.
- Learners keep control of which evidence artifacts are visible in the badge through consent-based portfolio settings.

The relevant experiences are:

| User | What they do | What they get |
|---|---|---|
| Employer or institution | Paste or scan a certificate code | A human-readable verification page and, if eligible, an Open Badges 3.0 JSON-LD credential |
| Learner | Shares a certificate link or badge file | Proof of completion plus optional public evidence |
| Operations team | Emits certificates after D-06 reconciliation and peer review | Verifiable PDFs and OB3 assets linked to verified hours and rubric scores |

**Section sources**
- [src/pages/verificar/[codigo].astro:26-117](file://src/pages/verificar/[codigo].astro#L26-L117)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/kh-openbadges-core.mjs:14-120](file://src/lib/kh-openbadges-core.mjs#L14-L120)

## Core Business Flows

### Public verification flow

An employer or institution does not need an account. They use the certificate verification code printed on the PDF or shared by the learner.

```mermaid
flowchart TD
Start["Employer opens /verificar/{codigo}"] --> Lookup["System looks up certificado by codigo_verificacion"]
Lookup --> Found{"Certificate exists?"}
Found --> |No| NotFound["Show 'certificate not found'"]
Found --> |Yes| Revoked{"revocado_at set?"}
Revoked --> |Yes| Invalid["Show 'certificate revoked'"]
Revoked --> |No| Valid["Show authenticated and active status"]
Valid --> Eligible{"Tier 6 execution score >= 3?"}
Eligible --> |No| PdfOnly["Offer downloadable PDF"]
Eligible --> |Yes| Badge["Offer Open Badges 3.0 JSON-LD"]
PdfOnly --> End(["Verification complete"])
Badge --> End
NotFound --> End
Invalid --> End
```

**Diagram sources**
- [src/pages/verificar/[codigo].astro:10-24](file://src/pages/verificar/[codigo].astro#L10-L24)
- [src/pages/verificar/[codigo].astro:29-112](file://src/pages/verificar/[codigo].astro#L29-L112)

### Open Badges 3.0 issuance flow

The badge endpoint does not return cached data. It reads the latest certificate record, checks revocation, recomputes eligibility, and builds the assertion from live enrollment and delivery data. This design ensures that a recent withdrawal of portfolio consent can immediately remove public evidence from the generated badge.

```mermaid
sequenceDiagram
participant Employer as "Employer or Institution"
participant BadgeApi as "Public badge endpoint"
participant Strapi as "Strapi certificados"
participant Core as "Open Badges core logic"
participant Portfolio as "Portfolio eligibility"
Employer->>BadgeApi : GET /api/public/certificados/{codigo}/badge.json
BadgeApi->>Strapi : Find certificado by codigo_verificacion
Strapi-->>BadgeApi : Certificado with matricula and entregas
BadgeApi->>BadgeApi : Check revocado_at
BadgeApi->>Core : buildOpenBadge3Assertion(certificado, matricula, recurso, entregas)
Core->>Core : isOpenBadge3Eligible()
Core->>Portfolio : Filter entregas with public consent
Portfolio-->>Core : Public evidences only
Core-->>BadgeApi : Credential or eligibility reason
BadgeApi-->>Employer : application/ld+json or error response
```

**Diagram sources**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:5-82](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L82)
- [src/lib/kh-openbadges-core.mjs:38-120](file://src/lib/kh-openbadges-core.mjs#L38-L120)
- [src/lib/kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)

### Verification page actions

Once the verification page confirms that a certificate is valid, it offers two actions:

1. Download the official PDF certificate.
2. Open the Open Badges 3.0 JSON-LD asset, but only when the certificate meets the Tier 6 rubric threshold.

The PDF endpoint performs its own lookup and revocation check before generating the document. It embeds the verification URL so a recipient can re-check the same code later.

**Section sources**
- [src/pages/verificar/[codigo].astro:91-112](file://src/pages/verificar/[codigo].astro#L91-L112)
- [src/pages/api/certificados/[codigo]/pdf.ts:5-46](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L46)

## Feature Module List

| Module | Responsibility | User value | Acceptance criteria |
|---|---|---|---|
| Public verification page | Loads certificate by code, shows authenticity status, program details, hours, rubric scores, competencies, and issuer information | Employers see a clear, trustworthy summary without logging in | Unknown codes show “not found”; revoked certificates show “revoked”; valid certificates show authentication status and available actions |
| PDF certificate endpoint | Generates a printable certificate using verified snapshot fields and includes the verification URL | Institutions receive a formal, shareable document | Missing code returns 400; missing certificate returns 404; revoked certificate returns 410 |
| Open Badges 3.0 endpoint | Builds a W3C-compatible `VerifiableCredential` with `OpenBadgeCredential` type, issuer, subject, achievement, criteria, optional evidence, and hosted verification metadata | Credential wallets and employer systems can consume a standard badge | Returns `application/ld+json`; includes both Open Badges contexts; rejects revoked certificates with 410; rejects non-eligible rubric results with 409 |
| Open Badges eligibility engine | Enforces the business rule that only certificates with sufficient practical execution performance qualify for OB3 | Prevents low-evidence badges from being issued | Requires non-revoked certificate, present rubric object, and execution score at least 3 out of 4 |
| Portfolio evidence filter | Includes only approved deliveries with active publication consent | Protects learner privacy while allowing meaningful proof | Excludes private, anonymized-only, self-revoked, or unapproved submissions |
| Subject pseudonymization | Creates a stable but non-obvious identifier for the credential subject | Reduces direct personal exposure in the credential | Uses learner subject key when available; otherwise falls back to certificate code |

**Section sources**
- [src/pages/verificar/[codigo].astro:1-118](file://src/pages/verificar/[codigo].astro#L1-L118)
- [src/pages/api/certificados/[codigo]/pdf.ts:1-51](file://src/pages/api/certificados/[codigo]/pdf.ts#L1-L51)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:1-83](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L1-L83)
- [src/lib/kh-openbadges-core.mjs:1-121](file://src/lib/kh-openbadges-core.mjs#L1-L121)
- [src/lib/kh-portfolio-core.mjs:1-103](file://src/lib/kh-portfolio-core.mjs#L1-L103)

## Data & State

### Certificate data model

The certificate record is the source of truth for public verification. It stores snapshots of the learner name, program title, brand, validated competencies, rubric result, time breakdown, and integrity hash.

| Field group | Purpose | Relevance to verification |
|---|---|---|
| `codigo_verificacion` | Unique public code used by learners and employers | Primary lookup key for both verification page and badge endpoint |
| `nombre_titular_snapshot`, `titulo_programa_snapshot`, `marca_snapshot` | Immutable snapshot of identity and issuer context | Displayed on verification page and embedded in badge issuer and achievement metadata |
| `horas_certificadas`, `horas_digitales_minutos`, `horas_practica_minutos`, `desglose_horas_json` | Verified learning intensity | Shown on verification page and referenced in badge description |
| `competencias_validadas_json` | Validated skills with labels | Included as alignment targets in the badge when present |
| `nivel_rubrica_alcanzado` | Four-level rubric result including execution score | Determines OB3 eligibility |
| `emitido_at` | Issuance timestamp | Used as `validFrom` in the credential |
| `hash_integridad` | Integrity marker | Short prefix included in badge verification metadata |
| `revocado_at` | Revocation state | Blocks both PDF and badge generation |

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
}
MATRICULA {
string documentId PK
string estado
}
ENTREGA {
string documentId PK
string estado_revision
string privacidad
string evidencia_texto
json rubrica_evaluacion_json
}
CERTIFICADO ||--|| MATRICULA : "links to"
MATRICULA ||--o{ ENTREGA : "contains"
```

**Diagram sources**
- [strapi/src/api/certificado/content-types/certificado/schema.json:13-62](file://strapi/src/api/certificado/content-types/certificado/schema.json#L13-L62)

### Key state transitions

| State | Meaning | Effect on verification |
|---|---|---|
| Not found | No certificate matches the code | Verification page shows “certificate not found” |
| Active | Certificate exists and `revocado_at` is empty | Verification page shows “authentic and active” |
| Revoked | `revocado_at` is set | Both PDF and badge endpoints reject access; verification page shows “revoked” |
| Rubric below threshold | Execution score is less than 3 or rubric data is missing | PDF remains available; Open Badges endpoint returns 409 |
| Rubric eligible | Execution score is at least 3 and rubric data is present | Open Badges endpoint returns `application/ld+json` |
| Evidence authorized | Delivery is approved and consent is active | Evidence may be included in the badge |
| Evidence revoked | Consent was withdrawn after grant | Live rebuild excludes the evidence even if older records exist |

```mermaid
stateDiagram-v2
[*] --> NotFound
NotFound --> Active : "Valid code found"
NotFound --> Revoked : "Code exists but revoked"
Active --> Revoked : "revocado_at set"
Active --> RubricIneligible : "Execution score < 3"
RubricIneligible --> Active : "Rubric updated above threshold"
Active --> RubricEligible : "Execution score >= 3"
RubricEligible --> Active : "Revocation or rubric change"
Revoked --> [*]
```

**Diagram sources**
- [src/pages/verificar/[codigo].astro:22-24](file://src/pages/verificar/[codigo].astro#L22-L24)
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:37-67](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L37-L67)
- [src/lib/kh-openbadges-core.mjs:14-36](file://src/lib/kh-openbadges-core.mjs#L14-L36)

### Data ownership boundaries

- The **learner** owns portfolio consent. Only the learner’s subject key can authorize or revoke public visibility.
- The **system** owns certificate issuance, revocation, and public verification endpoints.
- The **issuer brand** is represented by the certificate snapshot and the resolved program or resource brand.
- **Evidence files** remain private unless the delivery is explicitly marked as publicly authorized and passes portfolio eligibility.

**Section sources**
- [src/lib/kh-portfolio-core.mjs:16-72](file://src/lib/kh-portfolio-core.mjs#L16-L72)
- [src/lib/kh-portfolio-core.mjs:74-90](file://src/lib/kh-portfolio-core.mjs#L74-L90)
- [src/lib/kh-openbadges-core.mjs:52-80](file://src/lib/kh-openbadges-core.mjs#L52-L80)

## Key Constraints & Boundaries

### Non-functional requirements

- Verification responses must not be broadly cached. Both the verification page and badge endpoint use cache-control headers appropriate for sensitive, live data.
- The badge endpoint returns `application/ld+json` and includes both the W3C credentials context and the Open Badges 3.0 context.
- Errors are explicit: missing code, not found, revoked, ineligible rubric, and server errors each have distinct responses.
- The PDF endpoint uses short-lived private caching suitable for document downloads.

### Business constraints

- Open Badges 3.0 requires a minimum execution score of 3 out of 4 within the four-level LTEM rubric.
- Certificates marked as revoked cannot produce PDFs or badges.
- Public evidence is included only when the delivery is approved and consent is currently active.
- Anonymized portfolio mode allows public cards but does not authorize private file access.
- Self-review and unauthorized peer review are rejected by portfolio logic, protecting the integrity of the rubric data that feeds certification.

### Integration boundaries

- All certificate lookups go through Strapi’s `certificados` collection.
- The badge endpoint depends on enrollment, program, resource, brand, and delivery data populated from the certificate relation.
- Portfolio eligibility is enforced by the portfolio core module rather than duplicated in the badge builder.
- Tests assert that the badge endpoint returns the expected credential types and content type header, providing a baseline contract for external consumers.

**Section sources**
- [src/pages/api/public/certificados/[codigo]/badge.json.ts:69-80](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L69-L80)
- [src/pages/api/certificados/[codigo]/pdf.ts:39-48](file://src/pages/api/certificados/[codigo]/pdf.ts#L39-L48)
- [src/lib/kh-openbadges-core.mjs:4-8](file://src/lib/kh-openbadges-core.mjs#L4-L8)
- [tests/kh09-aliados-licencias-comunidad.test.mjs:641-644](file://tests/kh09-aliados-licencias-comunidad.test.mjs#L641-L644)