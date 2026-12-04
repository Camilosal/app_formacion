# Programs, modules and lessons

<cite>
**Referenced Files in This Document**
- [schema.json](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [texto-enriquecido.json](file://strapi/src/components/leccion/texto-enriquecido.json)
- [video-externo.json](file://strapi/src/components/leccion/video-externo.json)
- [recurso-descargable.json](file://strapi/src/components/leccion/recurso-descargable.json)
- [checklist.json](file://strapi/src/components/leccion/checklist.json)
- [quiz.json](file://strapi/src/components/leccion/quiz.json)
- [campo-10-pasos.json](file://strapi/src/components/leccion/campo-10-pasos.json)
- [referencia-externa.json](file://strapi/src/components/leccion/referencia-externa.json)
- [bloques-builder-core.mjs](file://src/lib/bloques-builder-core.mjs)
- [bloques-builder.test.mjs](file://tests/bloques-builder.test.mjs)
- [campo-10-pasos-schema.test.mjs](file://tests/campo-10-pasos-schema.test.mjs)
</cite>

## Table of Contents
- [Product Overview](#product-overview)
- [Core Business Flows](#core-business-flows)
- [Feature Module List](#feature-module-list)
- [Data & State](#data-and-state)
- [Key Constraints & Boundaries](#key-constraints-and-boundaries)

## Product Overview

The learning content hierarchy is organized as **Programs → Modules → Lessons → Blocks**. A program groups related training. A module organizes a thematic section. A lesson is the smallest unit a learner completes, and it is built from an ordered list of blocks. Each block has a specific purpose: explain content, show a video, provide downloadable material, guide practice, check understanding, or connect to external references.

This structure supports the Hub Iwage training portal experience where learners discover programs, enroll, study lessons with mixed media, complete practical tasks, submit evidence, and earn verifiable certificates. The block system lets editors compose rich, pedagogically consistent lessons without hard-coding layouts.

The most important idea for users is that a lesson is not a single document. It is a sequence of blocks that can mix reading, watching, checking, practicing, and downloading. The 10-step field is a specialized block used by Escuela IwaGranja-style field lessons to keep questions, explanations, examples, checklists, practice tasks, and editorial metadata together.

**Section sources**
- [schema.json:3-8](file://strapi/src/api/leccion/content-types/leccion/schema.json#L3-L8)
- [schema.json:57-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L57-L68)

## Core Business Flows

A learner’s journey through learning content follows this flow:

```mermaid
flowchart TD
Start["Learner opens a lesson"] --> ReadBlocks["Read lesson blocks in order"]
ReadBlocks --> TextBlock["Text block explains concept"]
ReadBlocks --> VideoBlock["Video block shows demonstration"]
ReadBlocks --> ResourceBlock["Downloadable resource provides template or guide"]
ReadBlocks --> ChecklistBlock["Checklist guides verification steps"]
ReadBlocks --> QuizBlock["Quiz checks understanding"]
ReadBlocks --> TenStepBlock["10-step field structures field practice"]
ReadBlocks --> ExternalRef["External reference links to living documentation"]
TextBlock --> NextBlock["Continue to next block"]
VideoBlock --> NextBlock
ResourceBlock --> NextBlock
ChecklistBlock --> NextBlock
QuizBlock --> NextBlock
TenStepBlock --> NextBlock
ExternalRef --> NextBlock
NextBlock --> LessonComplete["Lesson completed"]
LessonComplete --> Evidence["Submit practical evidence"]
Evidence --> Certificate["Earn verifiable certificate"]
```

[No sources needed since this diagram shows conceptual workflow, not actual code structure]

The key interaction points are:

1. **Lesson ordering.** Lessons have an `orden` value so they appear in a predictable sequence inside a module.
2. **Access levels.** Lessons carry an access level such as essential, capsule, free intro, microlesson, route, or cohort. Some lessons also allow a free preview.
3. **Block validation.** When lessons are imported or edited, blocks are validated before being published. Invalid blocks produce clear errors instead of silently breaking the lesson.
4. **Private resources.** Downloadable resources can require enrollment. Private files are never exposed through public URLs; access is controlled at download time.
5. **Pedagogical consistency.** The 10-step field enforces required pedagogical fields, checklist items, insight families, network categories, and editorial metadata.

**Section sources**
- [schema.json:23-47](file://strapi/src/api/leccion/content-types/leccion/schema.json#L23-L47)
- [bloques-builder-core.mjs:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)
- [bloques-builder.test.mjs:117-150](file://tests/bloques-builder.test.mjs#L117-L150)

## Feature Module List

### Program

A program is the top-level container for a curriculum. It groups modules and defines the overall learning path. Learners browse programs in the catalog, while editors create and publish programs through the operation studio.

**User value:** Clear navigation from catalog to module to lesson.

**Acceptance criteria:**
- A program contains one or more modules.
- A module belongs to exactly one program.
- A lesson belongs to exactly one module.

### Module

A module groups related lessons around a theme. It provides context and keeps lessons focused.

**User value:** Learners understand what topic each section covers.

**Acceptance criteria:**
- A module has a title and slug.
- A module exposes its lessons in a stable order.

### Lesson

A lesson is a modular learning unit with a title, slug, optional duration, access level, and an ordered dynamic zone of blocks.

**User value:** Learners receive a complete, self-contained learning experience with mixed media and practice.

**Acceptance criteria:**
- A lesson has a required title and slug.
- A lesson has an integer order starting at 1.
- A lesson may declare duration in minutes.
- A lesson declares an access level.
- A lesson may be marked as free preview.
- A lesson holds an ordered list of supported block components.

**Section sources**
- [schema.json:13-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L68)

### Block Types

#### Enriched text block

An enriched text block carries a title and rich content. It can store plain text or markdown-like content. The builder normalizes HTML-like content and rejects empty content.

**User value:** Editors can write structured explanations, instructions, and notes.

**Acceptance criteria:**
- Title is optional.
- Content is required.
- Empty content is rejected during normalization.

**Section sources**
- [texto-enriquecido.json:1-18](file://strapi/src/components/leccion/texto-enriquecido.json#L1-L18)
- [bloques-builder-core.mjs:162-174](file://src/lib/bloques-builder-core.mjs#L162-L174)

#### External video block

An external video block stores a provider, video identifier, optional duration, and optional transcript. Supported providers include YouTube, Vimeo, Bunny, and Cloudflare Stream. The builder extracts clean identifiers from full URLs.

**User value:** Learners watch hosted videos without the platform needing to host every file itself.

**Acceptance criteria:**
- Provider must be one of the allowed values.
- Video ID or URL must be provided.
- Duration must be zero or greater when present.
- Full URLs are normalized into provider plus video ID.

**Section sources**
- [video-externo.json:1-30](file://strapi/src/components/leccion/video-externo.json#L1-L30)
- [bloques-builder-core.mjs:83-136](file://src/lib/bloques-builder-core.mjs#L83-L136)
- [bloques-builder-core.mjs:176-201](file://src/lib/bloques-builder-core.mjs#L176-L201)
- [bloques-builder.test.mjs:5-30](file://tests/bloques-builder.test.mjs#L5-L30)

#### Downloadable resource block

A downloadable resource block represents a protected file such as a PDF, DXF drawing, template, guide, ZIP archive, or other type. It can link to a Strapi media asset or a private path. It can require enrollment.

**User value:** Learners get official templates, guides, and plans only when authorized.

**Acceptance criteria:**
- Title is required.
- File type defaults to PDF when invalid.
- Enrollment requirement defaults to true.
- Private paths are validated against the private storage root.
- Traversal attempts are rejected.

**Section sources**
- [recurso-descargable.json:1-39](file://strapi/src/components/leccion/recurso-descargable.json#L1-L39)
- [bloques-builder-core.mjs:203-242](file://src/lib/bloques-builder-core.mjs#L203-L242)
- [bloques-builder.test.mjs:138-150](file://tests/bloques-builder.test.mjs#L138-L150)

#### Interactive checklist block

A checklist block carries a title and a list of verifiable items. Items are trimmed and empty entries are removed. At least one item is required.

**User value:** Learners actively verify steps instead of passively reading them.

**Acceptance criteria:**
- Title is required.
- At least one non-empty item is required.
- String items and object labels are both accepted and normalized.

**Section sources**
- [checklist.json:1-19](file://strapi/src/components/leccion/checklist.json#L1-L19)
- [bloques-builder-core.mjs:244-262](file://src/lib/bloques-builder-core.mjs#L244-L262)
- [bloques-builder.test.mjs:117-121](file://tests/bloques-builder.test.mjs#L117-L121)

#### Quiz block

A quiz block carries a title, minimum passing score, and questions. Each question needs a statement, at least two options, and a valid correct option index. Optional explanations can accompany answers.

**User value:** Learners receive short assessments with clear passing thresholds and feedback.

**Acceptance criteria:**
- Title is required.
- Minimum score is clamped between 0 and 100.
- At least one question is required.
- Each question requires a statement.
- Each question requires at least two options.
- Correct option index must be within bounds.

**Section sources**
- [quiz.json:1-25](file://strapi/src/components/leccion/quiz.json#L1-L25)
- [bloques-builder-core.mjs:264-315](file://src/lib/bloques-builder-core.mjs#L264-L315)
- [bloques-builder.test.mjs:122-131](file://tests/bloques-builder.test.mjs#L122-L131)

#### 10-step field block

The 10-step field block is a pedagogical template aligned with Escuela IwaGranja. It groups ten logical sections: lesson key, purposes, species, field question, learning benefit, plain explanation, species-stage example, checklist, practice task, practice module link, follow-up insight family, network category, safety warning, frequent error note, brand context, and editorial metadata.

**User value:** Field lessons stay consistent across producers, cohorts, and brands while still allowing contextual variation.

**Acceptance criteria:**
- Required fields include lesson key and blocks 1 through 7.
- Block 5 checklist must contain at least one item.
- Block 8 must use a valid insight family.
- Block 9 must use a valid network category.
- Editorial metadata includes version and optional norm code, app guide slug, and sources.

**Section sources**
- [campo-10-pasos.json:1-99](file://strapi/src/components/leccion/campo-10-pasos.json#L1-L99)
- [bloques-builder-core.mjs:317-390](file://src/lib/bloques-builder-core.mjs#L317-L390)
- [campo-10-pasos-schema.test.mjs:9-59](file://tests/campo-10-pasos-schema.test.mjs#L9-L59)

#### External reference block

An external reference block links to a living node such as a Digital Garden entry, IWAGE logbook, Spaces logbook, IwaGranja guide, or another source. It does not duplicate text.

**User value:** Lessons point to authoritative, up-to-date references instead of maintaining stale copies.

**Acceptance criteria:**
- Title is required.
- Source must be one of the allowed values.
- URL must start with `https://`, `http://`, or `/`.
- JavaScript-style URLs are rejected.

**Section sources**
- [referencia-externa.json:1-33](file://strapi/src/components/leccion/referencia-externa.json#L1-L33)
- [bloques-builder-core.mjs:392-412](file://src/lib/bloques-builder-core.mjs#L392-L412)
- [bloques-builder.test.mjs:132-137](file://tests/bloques-builder.test.mjs#L132-L137)

## Data & State

### Learning content hierarchy

```mermaid
erDiagram
PROGRAMA {
string id
string titulo
string slug
}
MODULO {
string id
string titulo
string slug
string programa_id
}
LECCION {
string id
string titulo
string slug
int orden
int duracion_minutos
enum nivel_acceso
boolean es_preview_gratis
string modulo_id
}
BLOQUE {
string __component
string titulo
json contenido
json preguntas_json
json items_json
json block5_checklist_json
json block10_editorial_meta_json
}
RECURSO_DESCARGABLE {
string titulo
string descripcion
int archivo
string ruta_privada
string activo_key
enum tipo_archivo
boolean requiere_matricula
}
VIDEO_EXTERNO {
string titulo
enum proveedor
string video_id
int duracion_seg
string transcripcion
}
LECCION ||--o{ BLOQUE : "contains"
MODULO ||--o{ LECCION : "groups"
PROGRAMA ||--o{ MODULO : "organizes"
```

**Diagram sources**
- [schema.json:13-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L68)
- [texto-enriquecido.json:8-16](file://strapi/src/components/leccion/texto-enriquecido.json#L8-L16)
- [video-externo.json:8-27](file://strapi/src/components/leccion/video-externo.json#L8-L27)
- [recurso-descargable.json:8-36](file://strapi/src/components/leccion/recurso-descargable.json#L8-L36)
- [checklist.json:8-16](file://strapi/src/components/leccion/checklist.json#L8-L16)
- [quiz.json:8-22](file://strapi/src/components/leccion/quiz.json#L8-L22)
- [campo-10-pasos.json:8-96](file://strapi/src/components/leccion/campo-10-pasos.json#L8-L96)
- [referencia-externa.json:8-30](file://strapi/src/components/leccion/referencia-externa.json#L8-L30)

### Key state transitions

| Entity | Important states or flags | Meaning |
|---|---|---|
| Lesson | `nivel_acceso` | Controls whether a lesson is essential, capsule, free intro, microlesson, route, or cohort. |
| Lesson | `es_preview_gratis` | Allows a free preview even when the lesson would otherwise require enrollment. |
| Lesson | `orden` | Determines display order inside a module. |
| Downloadable resource | `requiere_matricula` | Defaults to true, meaning the file is available only to enrolled learners unless explicitly changed. |
| Downloadable resource | `archivo` or `ruta_privada` | Points to a managed asset or a validated private path. |
| External video | `proveedor` | Selects how the player resolves the video. |
| 10-step field | `block8_follow_up_insight_family` | Connects the lesson to a domain insight family. |
| 10-step field | `block9_network_category` | Connects the lesson to a stakeholder network category. |
| 10-step field | `block10_editorial_meta_json.version` | Tracks the pedagogical template version. |

**Section sources**
- [schema.json:28-47](file://strapi/src/api/leccion/content-types/leccion/schema.json#L28-L47)
- [recurso-descargable.json:28-36](file://strapi/src/components/leccion/recurso-descargable.json#L28-L36)
- [video-externo.json:12-27](file://strapi/src/components/leccion/video-externo.json#L12-L27)
- [campo-10-pasos.json:47-96](file://strapi/src/components/leccion/campo-10-pasos.json#L47-L96)

### Data ownership boundaries

- **Editors own lesson content.** They define titles, blocks, access levels, and durations.
- **Validation owns data quality.** The block builder rejects incomplete quizzes, empty checklists, invalid video providers, unsafe URLs, and traversal paths.
- **Storage owns private assets.** Private downloadable resources are resolved through a private storage resolver rather than direct public URLs.
- **Tests own contract parity.** Tests assert that the 10-step schema matches expected required fields and enum values.

**Section sources**
- [bloques-builder-core.mjs:143-416](file://src/lib/bloques-builder-core.mjs#L143-L416)
- [bloques-builder.test.mjs:32-115](file://tests/bloques-builder.test.mjs#L32-L115)
- [campo-10-pasos-schema.test.mjs:9-59](file://tests/campo-10-pasos-schema.test.mjs#L9-L59)

## Key Constraints & Boundaries

### Allowed block components

Only the following block types can appear in a lesson:

- Enriched text
- External video
- Downloadable resource
- Interactive checklist
- Quiz
- 10-step field
- External reference

Any other component is rejected during normalization.

**Section sources**
- [bloques-builder-core.mjs:4-22](file://src/lib/bloques-builder-core.mjs#L4-L22)
- [schema.json:57-68](file://strapi/src/api/leccion/content-types/leccion/schema.json#L57-L68)

### Validation constraints

| Block | Constraint |
|---|---|
| Enriched text | Content cannot be empty after trimming and sanitization. |
| External video | Provider must be allowed; video ID or URL must exist; duration must be non-negative. |
| Downloadable resource | Title is required; file type must be allowed; private path must resolve safely; traversal is blocked. |
| Checklist | Title is required; at least one non-empty item is required. |
| Quiz | Title is required; at least one question is required; each question needs a statement, at least two options, and a valid correct index. |
| 10-step field | Required pedagogical fields must be filled; checklist must have at least one item; insight family and network category must be valid. |
| External reference | Title is required; source must be allowed; URL must be safe. |

**Section sources**
- [bloques-builder-core.mjs:162-412](file://src/lib/bloques-builder-core.mjs#L162-L412)
- [bloques-builder.test.mjs:117-150](file://tests/bloques-builder.test.mjs#L117-L150)

### Security and trust constraints

- Private downloadable resources are accessed through a controlled download endpoint, not through public file URLs.
- Private paths are resolved under a fixed base directory.
- External reference URLs are validated to prevent unsafe schemes.
- Rich HTML content is sanitized before normalization.

**Section sources**
- [bloques-builder-core.mjs:219-225](file://src/lib/bloques-builder-core.mjs#L219-L225)
- [bloques-builder-core.mjs:399-404](file://src/lib/bloques-builder-core.mjs#L399-L404)
- [bloques-builder.test.mjs:138-150](file://tests/bloques-builder.test.mjs#L138-L150)

### Pedagogical boundary

The 10-step field is not a generic form. It is a teaching template with fixed pedagogical roles: question, benefit, explanation, example, checklist, practice task, practice link, insight family, network category, and editorial metadata. Changing these roles breaks the intended field-learning flow.

**Section sources**
- [campo-10-pasos.json:4-96](file://strapi/src/components/leccion/campo-10-pasos.json#L4-L96)
- [campo-10-pasos-schema.test.mjs:14-59](file://tests/campo-10-pasos-schema.test.mjs#L14-L59)