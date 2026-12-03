# Programs, modules and lessons

<cite>
**Referenced Files in This Document**
- [programa schema](file://strapi/src/api/programa/content-types/programa/schema.json)
- [modulo schema](file://strapi/src/api/modulo/content-types/modulo/schema.json)
- [leccion schema](file://strapi/src/api/leccion/content-types/leccion/schema.json)
- [texto-enriquecido block](file://strapi/src/components/leccion/texto-enriquecido.json)
- [video-externo block](file://strapi/src/components/leccion/video-externo.json)
- [recurso-descargable block](file://strapi/src/components/leccion/recurso-descargable.json)
- [checklist block](file://strapi/src/components/leccion/checklist.json)
- [quiz block](file://strapi/src/components/leccion/quiz.json)
- [campo-10-pasos block](file://strapi/src/components/leccion/campo-10-pasos.json)
- [learner lesson page](file://src/pages/aula/[programa]/[leccion].astro)
- [lesson editor defaults](file://src/pages/operacion/cursos/[slug]/lecciones/[leccionId].astro)
</cite>

## Product Overview

This document explains the learning content hierarchy used by the Iwage training portal and the lesson blocks a learner sees while studying a program. The portal is the public and authenticated training experience of the Hub: learners discover programs, enroll when required, study lessons with mixed media, complete practical tasks, and earn verifiable credentials. Editors and operators create and publish programs, modules, lessons, and their blocks; institutions and allies manage licenses and cohorts; governance controls editorial permissions by brand and program.

The learning hierarchy has four levels:

| Level | Purpose for the learner | Example |
|---|---|---|
| Program | A course, workshop, micro-lesson path, cohort, or guide that can be free, paid, or licensed. | “Escuela IwaGranja”, a certification-ready course, or a guided micro-lesson route. |
| Module | A thematic grouping inside a program that organizes related lessons. | “Seedbed management”, “Nutrition planning”, or “Market sales”. |
| Lesson | A single unit of learning with a title, estimated duration, access level, and ordered list of blocks. | “Inspect eggs under light”, “Record feed intake”, or “Prepare a sales sheet”. |
| Block | One piece of content or activity inside a lesson. | Text, video, downloadable resource, checklist, quiz, external reference, or 10-step field template. |

A learner navigates from the program page into its modules, then into lessons, then through the blocks in order. The same structure is also visible to editors in the studio, where they add, reorder, preview, and save blocks.

**Section sources**
- [programa schema:7-8](file://strapi/src/api/programa/content-types/programa/schema.json#L7-L8)
- [modulo schema:7-8](file://strapi/src/api/modulo/content-types/modulo/schema.json#L7-L8)
- [leccion schema:5-8](file://strapi/src/api/leccion/content-types/leccion/schema.json#L5-L8)

## Core Business Flows

### Learning flow

```mermaid
flowchart TD
Start["Learner opens a program"] --> ProgramPage["Program page shows description, price, and modules"]
ProgramPage --> ModuleList["Modules are shown in published order"]
ModuleList --> LessonList["Lessons are listed under each module"]
LessonList --> AccessCheck{"Lesson requires enrollment?"}
AccessCheck --> |No| OpenLesson["Open lesson"]
AccessCheck --> |Yes| Enrollment["Enroll or verify license"]
Enrollment --> OpenLesson
OpenLesson --> Blocks["Blocks render in lesson order"]
Blocks --> Checklist["Checklist items can be marked"]
Blocks --> Quiz["Quiz can be evaluated against minimum score"]
Blocks --> Download["Downloadable resources require permission"]
Blocks --> TenStep["10-step field guides link practice and tracking"]
Checklist --> Progress["Progress saves partial state"]
Quiz --> Progress
TenStep --> Progress
Progress --> Complete["Mark lesson completed"]
Complete --> Next["Move to next lesson or certificate step"]
```

The learner’s journey is driven by program metadata, module ordering, lesson ordering, and block composition. Free previews, active enrollments, operator previews, and draft previews change what is visible, but the block types remain the same.

### Editorial flow

```mermaid
flowchart TD
Editor["Editor opens a lesson in the studio"] --> ChooseBlock["Choose a block type"]
ChooseBlock --> FillFields["Fill block fields"]
FillFields --> Reorder["Reorder blocks"]
Reorder --> Preview["Preview lesson as learner would see it"]
Preview --> Save["Save draft or publish"]
Save --> Published["Published lesson appears in the learner view"]
```

The editor interface creates default values for each block so authors can start quickly. The learner interface then renders those same blocks without exposing authoring details.

**Section sources**
- [learner lesson page:251-520](file://src/pages/aula/[programa]/[leccion].astro#L251-L520)
- [lesson editor defaults:319-351](file://src/pages/operacion/cursos/[slug]/lecciones/[leccionId].astro#L319-L351)

## Feature Module List

### Program

A program is the top-level learning offering. It carries a title, slug, short and rich descriptions, cover image, brand, teaching mode, difficulty level, access level, pricing, currency, entitlement rules, optional external source, certification flags, certified hours, field practice minutes, certification rules, and relations to modules, editions, enrollments, and knowledge resources.

For learners, the most important attributes are:

| Attribute | Learner meaning |
|---|---|
| Title and subtitle | What the program is called and how it is described. |
| Description | Public explanation of the program. |
| Mode | Whether it is a micro-lesson route, asynchronous course, in-person workshop, hybrid cohort, or guide kit. |
| Difficulty | Basic, intermediate, advanced, or all levels. |
| Access level | Free essential, capsule, free intro, micro-lesson, route, or cohort. |
| Requires payment | Whether enrollment or purchase is needed. |
| Price and currency | Commercial offer when applicable. |
| Certification | Whether the program can issue a certificate and how many hours count. |

**Section sources**
- [programa schema:13-137](file://strapi/src/api/programa/content-types/programa/schema.json#L13-L137)

### Module

A module groups lessons thematically within a program. It has an ordered position and a relation back to its program. Lessons belong to one module, and the learner navigation lists modules first, then lessons under each module.

For learners, a module answers: “What topic am I working on now?” For editors, it answers: “Where does this lesson belong in the curriculum?”

**Section sources**
- [modulo schema:13-38](file://strapi/src/api/modulo/content-types/modulo/schema.json#L13-L38)

### Lesson

A lesson is the main learning unit. It has a title, slug, order, estimated duration, access level, optional free preview flag, optional external lesson key, module relation, and a dynamic zone of blocks.

Key learner-facing properties:

| Property | Meaning |
|---|---|
| Title | The lesson name shown in the sidebar and header. |
| Order | Position among lessons in the module. |
| Duration | Estimated time in minutes. |
| Access level | Which enrollment or role can open it. |
| Free preview | Whether an unenrolled learner can read it. |
| Blocks | Ordered list of text, video, downloads, checklists, quizzes, references, and 10-step fields. |

The lesson page loads the program, the current lesson, the learner’s enrollment, saved progress, checklist marks, quiz scores, and any existing practical submission before rendering blocks.

**Section sources**
- [leccion schema:13-69](file://strapi/src/api/leccion/content-types/leccion/schema.json#L13-L69)
- [learner lesson page:26-150](file://src/pages/aula/[programa]/[leccion].astro#L26-L150)

### Lesson blocks

A lesson contains an ordered sequence of blocks. Each block has a component identifier and its own fields. The learner view renders each block according to its type.

#### Text block

The rich-text block stores a title and required rich content. It is used for explanations, instructions, definitions, and narrative content. In the learner view, the title is optional and the content is rendered as styled HTML suitable for the classroom context.

| Field | Learner meaning |
|---|---|
| Title | Optional heading above the text. |
| Content | Required rich text or markdown content. |

**Section sources**
- [texto-enriquecido block:3-17](file://strapi/src/components/leccion/texto-enriquecido.json#L3-L17)
- [learner lesson page:256-265](file://src/pages/aula/[programa]/[leccion].astro#L256-L265)

#### Video block

The external video block embeds a video hosted by Bunny, Cloudflare Stream, YouTube, or Vimeo. It includes a title, provider, video identifier, optional duration, and optional transcript. The learner view builds an embed URL from the provider and identifier, shows the player, and optionally reveals a transcript or notes section.

| Field | Learner meaning |
|---|---|
| Title | Optional heading. |
| Provider | Hosting service. |
| Video ID | Identifier used to build the embed URL. |
| Duration | Optional duration in seconds. |
| Transcript | Optional notes or transcript shown below the player. |

**Section sources**
- [video-externo block:3-29](file://strapi/src/components/leccion/video-externo.json#L3-L29)
- [learner lesson page:152-159](file://src/pages/aula/[programa]/[leccion].astro#L152-L159)
- [learner lesson page:267-286](file://src/pages/aula/[programa]/[leccion].astro#L267-L286)

#### Downloadable resource block

The downloadable resource block offers a protected file such as a PDF, DXF plan, template, guide, ZIP, or other file type. It can require enrollment and may point to a private path or asset key rather than a public URL. The learner view shows the title, optional description, and a download button that routes through a controlled endpoint.

| Field | Learner meaning |
|---|---|
| Title | Resource name. |
| Description | Short explanation of the file. |
| File | Optional uploaded media. |
| Private path | Optional internal path for protected files. |
| Asset key | Optional key used by the storage layer. |
| File type | Category such as PDF, DXF, template, guide, ZIP, or other. |
| Requires enrollment | Whether only enrolled learners can download. |

**Section sources**
- [recurso-descargable block:3-38](file://strapi/src/components/leccion/recurso-descargable.json#L3-L38)
- [learner lesson page:288-303](file://src/pages/aula/[programa]/[leccion].astro#L288-L303)

#### Checklist block

The checklist block provides an interactive verification list for the learner. It stores a title and an array of items. Items can be strings or objects with labels. The learner view renders checkboxes, preserves previously checked items, and saves partial progress when the learner changes selections.

| Field | Learner meaning |
|---|---|
| Title | Heading for the checklist. |
| Items | Array of checklist entries. |

Behavior:

- Each item becomes a checkbox.
- Checked items persist per lesson and enrollment.
- Changes are saved asynchronously after a short delay.
- Saved keys are combined with the block index and item index.

**Section sources**
- [checklist block:3-18](file://strapi/src/components/leccion/checklist.json#L3-L18)
- [learner lesson page:305-327](file://src/pages/aula/[programa]/[leccion].astro#L305-L327)
- [learner lesson page:805-839](file://src/pages/aula/[programa]/[leccion].astro#L805-L839)

#### Quiz block

The quiz block is a short assessment with a configurable minimum passing score and an array of questions. Questions support multiple formats for question text, options, correct answer, and explanation. The learner view displays questions, allows selection, evaluates answers, shows feedback, and records the latest score.

| Field | Learner meaning |
|---|---|
| Title | Assessment heading. |
| Minimum score | Passing percentage, default 70. |
| Questions | JSON array of questions and options. |

Behavior:

- Default minimum score is 70 percent.
- Question text supports several common property names.
- Options support both string arrays and object arrays with labels.
- Correct answer supports several common index fields.
- Explanation is shown as feedback when available.
- Latest score is loaded from lesson progress and displayed when present.

**Section sources**
- [quiz block:3-24](file://strapi/src/components/leccion/quiz.json#L3-L24)
- [learner lesson page:329-406](file://src/pages/aula/[programa]/[leccion].astro#L329-L406)
- [learner lesson page:841-848](file://src/pages/aula/[programa]/[leccion].astro#L841-L848)

#### External reference block

The external reference block links to an outside resource. It shows the source label, title, optional summary, and an external link. It is useful for standards, regulations, tools, or partner materials that should not be duplicated inside the lesson.

| Field | Learner meaning |
|---|---|
| Source | Label identifying the external origin. |
| Title | Resource name. |
| Summary | Optional short description. |
| URL | External destination. |

**Section sources**
- [leccion schema:57-67](file://strapi/src/api/leccion/content-types/leccion/schema.json#L57-L67)
- [learner lesson page:408-425](file://src/pages/aula/[programa]/[leccion].astro#L408-L425)

#### 10-step field block

The 10-step field block is a pedagogical template aligned with the Escuela IwaGranja approach. It structures a practical lesson around ten numbered sections, including a field question, operational benefit, direct explanation, species-stage example, field checklist, practice task, practice module link, follow-up insight family, network category, and editorial metadata.

| Section | Purpose |
|---|---|
| 1 | Field question that frames the problem. |
| 2 | Operational benefit of applying the lesson. |
| 3 | Direct explanation. |
| 4 | Practical example linked to a species or stage. |
| 5 | Field checklist embedded in the block. |
| 6 | Practice task for the learner’s project. |
| 7 | Link to the practice module in the app. |
| 8 | Follow-up insight family for operational tracking. |
| 9 | Territorial network category. |
| 10 | Editorial metadata, version, norm code, sources, and app guide link. |

Additional fields include a lesson key, purposes, species, brand context, frequent error diagnosis, and safety warning. The learner view presents these sections as clearly labeled cards and links to the practice app and optional IwaGranja manual.

**Section sources**
- [campo-10-pasos block:3-98](file://strapi/src/components/leccion/campo-10-pasos.json#L3-L98)
- [learner lesson page:427-520](file://src/pages/aula/[programa]/[leccion].astro#L427-L520)

## Data & State

### Hierarchy relationships

```mermaid
erDiagram
PROGRAMA {
string titulo
string slug
string modalidad
string nivel_acceso
boolean requiere_pago
decimal precio_cop
string moneda
boolean certificable
integer horas_certificadas
}
MODULO {
string titulo
string descripcion
integer orden
}
LECCION {
string titulo
string slug
integer orden
integer duracion_minutos
string nivel_acceso
boolean es_preview_gratis
string external_lesson_key
}
BLOQUE_TEXTO {
string titulo
richtext contenido
}
BLOQUE_VIDEO {
string titulo
string proveedor
string video_id
integer duracion_seg
text transcripcion
}
BLOQUE_DESCARGA {
string titulo
text descripcion
string ruta_privada
string activo_key
string tipo_archivo
boolean requiere_matricula
}
BLOQUE_CHECKLIST {
string titulo
json items_json
}
BLOQUE_QUIZ {
string titulo
integer puntaje_minimo
json preguntas_json
}
BLOQUE_10_PASOS {
string lesson_key
json purposes_json
json species_json
json block5_checklist_json
string block7_practice_module_href
string marca_contexto
json block10_editorial_meta_json
}
PROGRAMA ||--o{ MODULO : "contains"
MODULO ||--o{ LECCION : "contains"
LECCION ||--o{ BLOQUE_TEXTO : "has"
LECCION ||--o{ BLOQUE_VIDEO : "has"
LECCION ||--o{ BLOQUE_DESCARGA : "has"
LECCION ||--o{ BLOQUE_CHECKLIST : "has"
LECCION ||--o{ BLOQUE_QUIZ : "has"
LECCION ||--o{ BLOQUE_10_PASOS : "has"
```

**Diagram sources**
- [programa schema:114-137](file://strapi/src/api/programa/content-types/programa/schema.json#L114-L137)
- [modulo schema:26-38](file://strapi/src/api/modulo/content-types/modulo/schema.json#L26-L38)
- [leccion schema:51-67](file://strapi/src/api/leccion/content-types/leccion/schema.json#L51-L67)
- [texto-enriquecido block:8-16](file://strapi/src/components/leccion/texto-enriquecido.json#L8-L16)
- [video-externo block:8-27](file://strapi/src/components/leccion/video-externo.json#L8-L27)
- [recurso-descargable block:8-36](file://strapi/src/components/leccion/recurso-descargable.json#L8-L36)
- [checklist block:8-16](file://strapi/src/components/leccion/checklist.json#L8-L16)
- [quiz block:8-22](file://strapi/src/components/leccion/quiz.json#L8-L22)
- [campo-10-pasos block:8-97](file://strapi/src/components/leccion/campo-10-pasos.json#L8-L97)

### Lesson progress state

```mermaid
stateDiagram-v2
[*] --> NotStarted
NotStarted --> InProgress : "Open lesson"
InProgress --> InProgress : "Mark checklist items"
InProgress --> InProgress : "Evaluate quiz"
InProgress --> Completed : "Mark lesson completed"
Completed --> Completed : "Review or continue"
```

State ownership:

- Program, module, and lesson content are owned by editors and stored in Strapi.
- Enrollment and access decisions are enforced by the lesson page and backend APIs.
- Checklist marks, quiz scores, and completion status are stored per enrollment and lesson.
- Downloads and evidence files are protected and accessed only with verified permission.

**Section sources**
- [learner lesson page:83-128](file://src/pages/aula/[programa]/[leccion].astro#L83-L128)
- [learner lesson page:779-839](file://src/pages/aula/[programa]/[leccion].astro#L779-L839)

## Key Constraints & Boundaries

### Access constraints

- Lessons can be free essentials, capsules, free intros, micro-lessons, routes, or cohorts.
- Some lessons are marked as free previews for unenrolled learners.
- Enrolled learners see full lessons according to their enrollment status.
- Operators can preview drafts without an enrollment.
- Downloadable resources can require enrollment and use private paths or asset keys instead of public URLs.

### Ordering constraints

- Programs contain modules.
- Modules have an order.
- Modules contain lessons.
- Lessons have an order.
- Lessons contain an ordered list of blocks.
- The learner sidebar lists modules and lessons in ascending order.

### Block constraints

| Block | Required fields | Important constraint |
|---|---|---|
| Rich text | Title optional, content required | Content is rendered as rich HTML for the classroom view. |
| Video | Title optional, provider required, video ID required | Embed URL depends on provider and identifier. |
| Download | Title required, file optional | Can require enrollment and uses protected delivery. |
| Checklist | Title required, items required | Items are checked per lesson and enrollment. |
| Quiz | Title required, minimum score optional, questions required | Default minimum score is 70 percent. |
| External reference | Fields vary by implementation | Opens an external destination safely. |
| 10-step field | Many fields required | Aligns with Escuela IwaGranja practice workflow. |

### Integration boundaries

- Videos come from external providers, not necessarily from the platform’s own storage.
- Downloadable resources may use private storage and must go through the download API.
- The 10-step field can link to an external practice application and to an app guide.
- Progress, checklist marks, quiz scores, and completion actions call the classroom progress API.
- Brand theme and program metadata influence colors and navigation.

**Section sources**
- [leccion schema:32-47](file://strapi/src/api/leccion/content-types/leccion/schema.json#L32-L47)
- [recurso-descargable block:22-36](file://strapi/src/components/leccion/recurso-descargable.json#L22-L36)
- [learner lesson page:138-159](file://src/pages/aula/[programa]/[leccion].astro#L138-L159)
- [learner lesson page:215-240](file://src/pages/aula/[programa]/[leccion].astro#L215-L240)
- [learner lesson page:812-839](file://src/pages/aula/[programa]/[leccion].astro#L812-L839)