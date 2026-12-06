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
- [insignia-emitida schema](file://strapi/src/api/insignia-emitida/content-types/insignia-emitida/schema.json)
- [badges-pulse-core.mjs](file://src/lib/badges-pulse-core.mjs)
- [badges-sync.ts](file://src/lib/badges-sync.ts)
- [insignias API](file://src/pages/api/mi-aprendizaje/insignias.ts)
- [pdf-preview-generator.mjs](file://src/lib/pdf-preview-generator.mjs)
- [certificates.test.mjs](file://tests/certificates.test.mjs)
</cite>

## Product Overview

The certification capability of the Hub Iwagé training portal turns completed learning into **publicly verifiable credentials**. It now supports two complementary credential families:

| Credential family | Primary purpose | Verification model |
|---|---|---|
| Program certificates | Prove completion, verified hours, and rubric performance for a program | Public verification page, printable PDF with QR code, and Open Badges 3.0 assertion |
| Unlockable IWAGE-VER badges | Record specific practice-based achievements and control public visibility per badge | Private-by-default verification URL controlled by the badge holder |

The system serves four main audiences:

| Audience | What they get | Why it matters |
|---|---|---|
| Students | A unique verification code, downloadable PDF certificate, Open Badges 3.0 JSON-LD badge when eligible, and unlockable badges with configurable privacy | Proof of completion that can be shared on LinkedIn, included in a portfolio, or shown to employers |
| Employers and institutions | A public verification page, machine-readable Open Badges data, and IWAGE-VER badge verification results | Independent confirmation that the credential is authentic, unrevoked, and tied to a real program or achievement |
| Editorial and operations teams | One-click issuance for individual enrollments, batch issuance for cohorts, and badge synchronization | Consistent rules, auditable hours, rubric-based performance evidence, and automatic unlockable badge creation |
| Third-party systems | A stable `badge.json` endpoint, verification URLs, and IWAGE-VER badge verification endpoints | Interoperability with Open Badges infrastructure without exposing private student files |

Certificates are not decorative documents. Each certificate records who earned it, which program it belongs to, how many hours were verified, what competencies were validated, and whether the underlying enrollment has been revoked. The same record powers three outputs:

1. A human-friendly verification page.
2. A printable PDF with a QR code pointing to that page.
3. An Open Badges 3.0 assertion for interoperable credential exchange.

Unlockable badges are separate from program certificates. They represent discrete achievements such as using BioCorral ration calculation, completing a VAP feasibility diagnosis, passing a practical submission, or sustaining project follow-up beyond 30 days. Each badge receives an `IWAGE-VER-` verification code and defaults to private visibility so the holder decides whether the QR result reveals their identity.

**Section sources**
- [certificado-emision.ts:30-208](file://src/lib/certificado-emision.ts#L30-L208)
- [verificar page:26-117](file://src/pages/verificar/[codigo].astro#L26-L117)
- [certificado schema:14-78](file://strapi/src/api/certificado/content-types/certificado/schema.json#L14-L78)
- [insignia-emitida schema:14-65](file://strapi/src/api/insignia-emitida/content-types/insignia-emitida/schema.json#L14-L65)
- [badges-pulse-core.mjs:6-35](file://src/lib/badges-pulse-core.mjs#L6-L35)
- [badges-pulse-core.mjs:312-351](file://src/lib/badges-pulse-core.mjs#L312-L351)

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

### Unlockable badge issuance and sync flow

Unlockable badges are created through a subject-keyed sync operation rather than direct operator action. The sync function gathers progress, practical submissions, and project follow-up data, evaluates eligibility against the badge catalog, and persists new badges only when the subject does not already hold them.

```mermaid
flowchart TD
Request["Client calls /api/mi-aprendizaje/insignias?action=sync"] --> Auth["Validate portal session"]
Auth --> Identity["Resolve subject key and estudiante document ID"]
Identity --> FetchData["Fetch progresos, entregas, and proyectos"]
FetchData --> Evaluate["evaluateBadgeEligibilities"]
Evaluate --> Existing["Query existing insignias-emitidas by subject_key"]
Existing --> Iterate{"Eligible badge already exists?"}
Iterate --> |Yes| Skip["Skip duplicate badge"]
Iterate --> |No| Create["Create insignia-emitida with IWAGE-VER code"]
Create --> Email["Optionally send insignia.emitida notification"]
Email --> Refresh["Refresh issued badge list"]
Refresh --> Response["Return insignias and newly issued count"]
```

**Diagram sources**
- [insignias API:17-53](file://src/pages/api/mi-aprendizaje/insignias.ts#L17-L53)
- [badges-sync.ts:5-111](file://src/lib/badges-sync.ts#L5-L111)
- [badges-pulse-core.mjs:158-238](file://src/lib/badges-pulse-core.mjs#L158-L238)

Eligible badges include:

| Badge code | Achievement trigger | Evidence reference |
|---|---|---|
| `formulador_biocorral` | At least one BioCorral ration calculator scenario | `simulador:biocorral_racion` |
| `evaluador_vap` | Completed physical, legal, regulatory, and environmental feasibility diagnosis | `simulador:vap_matrix` |
| `practica_validada` | Approved practical submission under a four-level rubric | `entrega:{documentId}` or `entrega:aprobada` |
| `implementacion_30d` | 30+ day follow-up check or completed milestone at 30+ days | `proyecto:{codigo}` or `proyecto:seguimiento_30d` |

Badges default to `es_publica = false`. The holder can toggle visibility through the same API, and the verification view changes accordingly.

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

### IWAGE-VER badge verification flow

IWAGE-VER badges use the same `/verificar/{codigo}` route but render a different result based on the `insignia-emitida` record. When the badge is public, the result shows the badge name, holder snapshot, criterion fulfilled, issue date, and evidence reference. When the badge is private, the result confirms that the credential was issued and verified by the Hub but intentionally hides personal details because the holder chose private mode.

```mermaid
flowchart TD
Scan["QR or URL contains IWAGE-VER-{code}"] --> Lookup["Lookup insignia-emitida by codigo_verificacion"]
Lookup --> Found{"Record found?"}
Found --> |No| NotFound["Return not found"]
Found --> |Yes| Public{"es_publica?"}
Public --> |No| Private["Return private verification result"]
Public --> |Yes| PublicView["Return public verification result"]
Private --> ShowTitle["Show 'Credencial válida en modo privado por decisión del titular'"]
PublicView --> ShowDetails["Show badge name, holder, criterion, issue date, and evidence"]
```

**Diagram sources**
- [badges-pulse-core.mjs:312-351](file://src/lib/badges-pulse-core.mjs#L312-L351)
- [insignia-emitida schema:14-46](file://strapi/src/api/insignia-emitida/content-types/insignia-emitida/schema.json#L14-L46)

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

### PDF preview generation flow

PDF previews are generated separately from full PDF downloads. The preview generator converts the first pages of a PDF buffer into PNG images using `pdftoppm`, sanitizes filenames, and never throws when the external binary is unavailable. This allows UI components to show thumbnail previews without blocking delivery of the complete PDF.

```mermaid
flowchart TD
Input["Receive PDF buffer and options"] --> Validate{"Buffer valid?"}
Validate --> |No| Empty["Return ok=false with empty warning"]
Validate --> |Yes| Temp["Create temporary work directory"]
Temp --> Write["Write source.pdf"]
Write --> Render["Run pdftoppm with dpi and page limits"]
Render --> Read["Read generated page-PNG files"]
Read --> Clean["Sanitize filenames and return page objects"]
Clean --> Cleanup["Remove temporary directory"]
Render --> Error["Return ok=false with warning if rendering fails"]
Cleanup --> Done["Done"]
Error --> Cleanup
```

**Diagram sources**
- [pdf-preview-generator.mjs:14-76](file://src/lib/pdf-preview-generator.mjs#L14-L76)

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

### PDF preview generator

**Responsibility:** Convert the first pages of a PDF buffer into PNG previews without blocking the caller when `pdftoppm` is unavailable.

**User value:** Portfolios and resource previews can show representative pages while keeping PDF delivery resilient.

**Acceptance criteria:**

- Returns `ok: false` for empty buffers.
- Limits preview pages between 1 and 5, defaulting to 3.
- Clamps DPI between 72 and 200, defaulting to 140.
- Sanitizes slug segments before generating PNG filenames.
- Returns page objects with page number, sanitized filename, buffer, and MIME type.
- Cleans up temporary directories even when rendering fails.

**Section sources**
- [pdf-preview-generator.mjs:14-76](file://src/lib/pdf-preview-generator.mjs#L14-L76)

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

### Unlockable badge evaluation and pulse

**Responsibility:** Translate learning activity into discrete badge eligibility and weekly engagement signals.

**User value:** Learners earn meaningful micro-credentials tied to tools, approvals, and sustained implementation rather than passive participation.

**Acceptance criteria:**

- Generates `IWAGE-VER-` codes with a safe alphanumeric suffix.
- Validates codes against the expected prefix and length.
- Groups activity by ISO week keys.
- Counts tool usage, quiz scores, lesson completion, approved submissions, follow-up checks, and milestones.
- Returns `constancia_activa`, `construyendo_ritmo`, or `sin_actividad` pulse levels.
- Unlocks advanced material when a practical submission is approved or the `practica_validada` badge exists.
- Grants priority seat eligibility after three active weeks or an approved practical submission.

**Section sources**
- [badges-pulse-core.mjs:37-60](file://src/lib/badges-pulse-core.mjs#L37-L60)
- [badges-pulse-core.mjs:62-156](file://src/lib/badges-pulse-core.mjs#L62-L156)
- [badges-pulse-core.mjs:158-310](file://src/lib/badges-pulse-core.mjs#L158-L310)

### Badge synchronization service

**Responsibility:** Reconcile learner activity with the `insignias-emitidas` collection and issue new badges idempotently.

**User value:** Operations and client flows can request a consistent badge list without duplicating awards.

**Acceptance criteria:**

- Requires a subject key.
- Fetches progress, submissions, and projects when not supplied.
- Skips badges already present for the subject.
- Creates badges with `IWAGE-VER-` codes, snapshots, and optional relations.
- Sends an `insignia.emitida` notification when email is available.
- Handles concurrent collisions gracefully.

**Section sources**
- [badges-sync.ts:5-111](file://src/lib/badges-sync.ts#L5-L111)

### Public badge visibility toggle

**Responsibility:** Allow the authenticated badge owner to switch a badge between private and public verification modes.

**User value:** Holders retain control over whether their badge verification reveals personal information.

**Acceptance criteria:**

- Requires a valid portal session.
- Accepts `sync` or `toggle_visibility` actions.
- Validates `insigniaDocumentId` and boolean `esPublica` for visibility changes.
- Rejects modifications to badges owned by another subject.
- Returns the updated badge document ID, verification code, and visibility flag.

**Section sources**
- [insignias API:17-91](file://src/pages/api/mi-aprendizaje/insignias.ts#L17-L91)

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

### Unlockable badge record model

The `insignia-emitida` collection stores each IWAGE-VER badge. Unlike certificates, badges are private by default and carry a fixed verification-code prefix.

| Field | Purpose | Trust implication |
|---|---|---|
| `codigo_verificacion` | Unique `IWAGE-VER-` code used in QR codes and verification URLs | Primary public identifier for the badge |
| `insignia_codigo` | Catalog badge code such as `practica_validada` | Defines the achievement definition |
| `nombre_insignia` | Human-readable badge name | Display label |
| `criterio_cumplido` | Criterion text describing the achievement | Verifiable claim |
| `titular_nombre_snapshot` | Holder name at issuance time | Immutable snapshot |
| `subject_key` | Pseudonymous learner identity | Ownership boundary |
| `es_publica` | Whether the badge verification reveals personal details | Privacy control |
| `emitida_at` | Issue timestamp | Non-repudiation anchor |
| `evidencia_ref` | Reference to simulator, submission, or project evidence | Traceable achievement |
| `estudiante` | Relation to the enrolled learner | Operational linkage |
| `entrega` | Relation to an approved practical submission | Achievement evidence |
| `proyecto` | Relation to a project with 30+ day follow-up | Achievement evidence |

**Section sources**
- [insignia-emitida schema:14-65](file://strapi/src/api/insignia-emitida/content-types/insignia-emitida/schema.json#L14-L65)
- [badges-pulse-core.mjs:3-48](file://src/lib/badges-pulse-core.mjs#L3-L48)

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

- The **certificate record** is the source of truth for program verification results.
- The **enrollment** remains the source of truth for access, progress, and revocation state.
- The **PDF** is a derived presentation artifact; it is not itself cryptographically signed, but it embeds the verification URL and QR code.
- The **Open Badges assertion** is rebuilt on demand from the certificate and enrollment graph, so it reflects recent consent and revocation changes even if a cached copy exists.
- Private evidence is never embedded in the Open Badges payload unless the submission explicitly allows public portfolio visibility.
- The **unlockable badge record** is the source of truth for IWAGE-VER badge verification.
- The **`es_publica` flag** controls whether badge verification reveals personal details.
- The **badge verification code** is scoped to the badge, not the entire program.

**Section sources**
- [kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)
- [badge.json.ts:44-56](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L44-L56)
- [badges-pulse-core.mjs:312-351](file://src/lib/badges-pulse-core.mjs#L312-L351)
- [insignias API:55-84](file://src/pages/api/mi-aprendizaje/insignias.ts#L55-L84)

## Key Constraints & Boundaries

### Verification constraints

- A certificate must exist and must not have `revocado_at` set.
- The verification code is case-insensitive after normalization.
- The PDF endpoint returns 404 for missing records and 410 for revoked records.
- The Open Badges endpoint returns 400 for missing codes, 404 for missing certificates, 410 for revoked certificates, and 409 when the rubric threshold is not met.
- IWAGE-VER badge codes must match the `IWAGE-VER-[A-Z0-9]{4,12}` pattern.
- Private badges return a successful verification result without revealing holder details.

**Section sources**
- [pdf.ts:5-22](file://src/pages/api/certificados/[codigo]/pdf.ts#L5-L22)
- [badge.json.ts:5-42](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L5-L42)
- [badges-pulse-core.mjs:46-48](file://src/lib/badges-pulse-core.mjs#L46-L48)
- [badges-pulse-core.mjs:321-336](file://src/lib/badges-pulse-core.mjs#L321-L336)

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

### Badge eligibility constraint

Unlockable badges require concrete activity, not just enrollment. Tool usage, approved submissions, and project follow-up are checked against explicit checklist entries, revision states, and milestone dates.

**Section sources**
- [badges-pulse-core.mjs:158-238](file://src/lib/badges-pulse-core.mjs#L158-L238)

### Integration boundaries

- All certificate reads go through Strapi using the `certificados` collection.
- The public badge endpoint uses `no-store` cache headers, so third parties always receive fresh eligibility decisions.
- The PDF endpoint uses a short private cache header appropriate for browser downloads.
- The verification page is designed for direct sharing and third-party inspection.
- External Open Badges infrastructure consumes the `badge.json` endpoint and the hosted verification URL.
- Badge synchronization fetches related data lazily when callers do not supply progress, submissions, or projects.
- Badge visibility updates are scoped to the authenticated subject’s own records.
- PDF preview rendering depends on the external `pdftoppm` binary but degrades gracefully.

**Section sources**
- [badge.json.ts:69-80](file://src/pages/api/public/certificados/[codigo]/badge.json.ts#L69-L80)
- [pdf.ts:39-45](file://src/pages/api/certificados/[codigo]/pdf.ts#L39-L45)
- [kh-openbadges-core.mjs:82-119](file://src/lib/kh-openbadges-core.mjs#L82-L119)
- [badges-sync.ts:26-44](file://src/lib/badges-sync.ts#L26-L44)
- [pdf-preview-generator.mjs:10-13](file://src/lib/pdf-preview-generator.mjs#L10-L13)

### Security and privacy constraints

- Private evidence is filtered before inclusion in the Open Badges assertion.
- Subject identity is pseudonymized when a subject key exists.
- The integrity hash combines the verification code, normalized email, program title, issue time, and secret.
- Admin-only issuance prevents arbitrary certificate creation.
- Unlockable badges default to private visibility.
- Only the badge owner can toggle badge visibility.
- Badge verification distinguishes between public and private modes without leaking private data.
- PDF preview generation isolates temporary files and removes them after rendering.

**Section sources**
- [kh-openbadges-core.mjs:57-60](file://src/lib/kh-openbadges-core.mjs#L57-L60)
- [kh-openbadges-core.mjs:72-80](file://src/lib/kh-openbadges-core.mjs#L72-L80)
- [certificados-core.mjs:31-35](file://src/lib/certificados-core.mjs#L31-L35)
- [emitir.ts:13-16](file://src/pages/api/operacion/certificados/emitir.ts#L13-L16)
- [insignia-emitida schema:37-40](file://strapi/src/api/insignia-emitida/content-types/insignia-emitida/schema.json#L37-L40)
- [insignias API:69-76](file://src/pages/api/mi-aprendizaje/insignias.ts#L69-L76)
- [pdf-preview-generator.mjs:65-75](file://src/lib/pdf-preview-generator.mjs#L65-L75)