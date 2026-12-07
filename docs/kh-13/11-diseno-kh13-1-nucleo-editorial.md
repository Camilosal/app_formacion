# KH-13.1 — Diseño del núcleo editorial + KH-13.7.01/7.03

**Estado:** diseño aprobado para implementación por Dirección (ver [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) E-13E-12, 2026-12-06). Rector: [ADR-011](ADR-011-arquitectura-editorial-orientacion-confianza-transparencia.md). Fundamentos: [07 matriz de reutilización](07-matriz-reutilizacion-y-brechas.md), [09 diseño técnico mínimo](09-diseno-tecnico-minimo.md), [10 línea base de regresión](10-linea-base-regresion.md).

**Naturaleza de esta aprobación:** es **aprobación de desarrollo** del primer ciclo de KH-13.1. **NO** autoriza publicación informativa (GN-3), comercialización (GN-4) ni despliegue a producción. Toda publicación queda deshabilitada por defecto mediante flag.

## 1. Alcance del ciclo

### Dentro del alcance
| Tarea | Contenido |
|---|---|
| KH-13.1.01 | Taxonomía editorial y claves/URLs estables (familias ayuda/institucional/glosario/política/novedad; diccionario AY/INS/GLO/CF). |
| KH-13.1.02 | Persistencia mínima: decisión física **DA-02 = Opción A** (dos colecciones aditivas), esquemas, índices/unicidad, migración staging y fixtures sintéticos. |
| KH-13.1.03 | Proyección pública: lector exclusivo de revisiones aprobadas/publicadas, paginación, validación de slugs, saneamiento HTML/Markdown y resolución de enlaces. **Gated por flag, por defecto apagado.** |
| KH-13.1.04 | Componentes compartidos: reutilizar layout, tipografía, tarjetas, breadcrumbs; contratos de presentación y estados vacío/error. |
| KH-13.1.05 | Semillas y migración: importador idempotente por clave editorial, dry-run, informe de conflictos, sin publicación automática. |
| KH-13.7.01 | Permisos/ACL: roles editoriales (autor, **un solo `revisor`** que concentra la revisión técnica/pedagógica/jurídica y la publicación, y `superadmin`), denegación por defecto, pruebas de escalamiento. |
| KH-13.7.03 | Workflow y auditoría: transiciones, hash, autor/revisor/aprobador, fechas y motivo; bloqueo optimista de edición concurrente; impedir autoaprobación indebida. |

### Fuera del alcance (ciclos posteriores)
- KH-13.7.02 (UX editorial completa de Studio), KH-13.7.04 (revisión periódica), KH-13.7.05 (control de importación avanzado: attachments/SSR/token hardening).
- KH-13.2/13.3 (Centro de Ayuda y búsqueda), KH-13.4 (Confianza y políticas versionadas con anexos/vigencia/precedencia), KH-13.5 (contratación bilateral), KH-13.6/13.8/13.9/13.10/13.11/13.12.
- Publicación informativa (GN-3), comercialización (GN-4), despliegue a producción.
- Modificación o retiro de enums `programa_ruta`/`kit_tecnico` (pertenece al dueño de ADR-010/KH-12).
- Integración con Chatwoot, Qdrant, n8n o Iwagé Conecta.

## 2. DA-02 — Modelo físico de persistencia (Opción A)

Dos colecciones nuevas en `strapi/src/api/`, más extensión aditiva de `registro-editorial`. Se replica el patrón ya probado `recurso-conocimiento` (identidad) + `version-recurso` (versión inmutable con `es_vigente`).

### 2.1 `articulo-editorial` (identidad y taxonomía)
`kind: collectionType`, `collectionName: articulos_editoriales`, `options.draftAndPublish: false`.

| Atributo | Tipo | Regla |
|---|---|---|
| `clave` | string, required, unique | ID estable canónico (`AY-042`, `INS-003`, `GLO-118`, `CF-007`). Inmutable tras creación. |
| `familia` | enumeration `ayuda\|institucional\|glosario\|politica\|novedad`, required | Determina prefijo de clave y validación. |
| `idioma` | string, default `es` | Código de idioma. |
| `slug` | uid (targetField `titulo`), required | Único por familia+idioma (validado en core). |
| `titulo` | string, required | Título canónico del documento (identidad, no de revisión). |
| `alias_json` | json | Lista de alias/slugs históricos para redirección y búsqueda. |
| `audiencia` | json | Audiencias objetivo (visitante, estudiante, operador, aliado, institucional). |
| `contexto_json` | json | Contextos/pantallas/roles de ayuda asociados (mapeo KH-13.1.01). |
| `propietario` | string | Dueño responsable de la pieza (rol/username). |
| `estado_documento` | enumeration `activo\|archivado`, default `activo` | Estado del documento-identidad (no de la revisión). |
| `revisiones` | relation oneToMany → `revision-articulo` (mappedBy `articulo`) | Historial de revisiones. |
| `revision_vigente` | relation oneToOne → `revision-articulo` (nullable) | Puntero a la revisión vigente publicada (opcional, redundante con `es_vigente`). |

**Nota:** `draftAndPublish:false` porque el ciclo de vida lo gobierna el core (máquina de estados propia), no el draft/publish nativo de Strapi.

### 2.2 `revision-articulo` (contenido inmutable versionado)
`kind: collectionType`, `collectionName: revisiones_articulo`, `options.draftAndPublish: false`.

| Atributo | Tipo | Regla |
|---|---|---|
| `articulo` | relation manyToOne → `articulo-editorial` (inversedBy `revisiones`), required | Documento padre. |
| `numero` | integer, required | Secuencial por artículo (1, 2, 3…). Único por (articulo, numero). |
| `titulo` | string | Título de la revisión (puede diferir del de identidad). |
| `resumen` | text | Resumen/extracto. |
| `cuerpo` | richtext, required | Cuerpo sanitizado (ver §7). |
| `fuentes_json` | json | Fuentes verificadas y fecha de revisión. |
| `estado` | enumeration `borrador\|en_revision\|aprobada\|publicada\|archivada`, default `borrador` | Estado de la revisión (un solo paso de revisión; ver §4). |
| `es_vigente` | boolean, default false | Única revisión vigente por artículo (misma semántica que `version-recurso`). |
| `digest` | string | sha256 del cuerpo canónico (ver §7). Inmutable una vez aprobada. |
| `aprobador` | string, nullable | Actor que aprobó (username). |
| `autor` | string, required | Actor que creó la revisión. |
| `publicada_at` | datetime, nullable | Fecha de publicación (solo con flag activo). |
| `motivo` | text | Motivo de la revisión/transición. |
| `lock_version` | integer, default 0 | Token de concurrencia optimista (ver §5.3). |

**Inmutabilidad:** una revisión en estado `publicada` (o `aprobada` con `digest` fijado) **no se edita ni se borra**. Corregir = crear una revisión nueva con `numero` siguiente y transicionarla. El core y el lifecycle de Strapi rechazan `update`/`delete` sobre revisiones publicadas.

### 2.3 `registro-editorial` (auditoría append-only) — extensión aditiva
Se amplía el enum `accion` con valores específicos de artículo, **sin** alterar los existentes:
`transicion_articulo`, `creacion_articulo`, `creacion_revision`, `aprobacion_articulo`, `publicacion_articulo`, `retiro_articulo`, `archivo_articulo`.

El registro de un artículo usa `recurso_slug = <clave del artículo>` y **sin** relación `recurso` (la relación ya es opcional en el schema), evitando crear recursos ficticios (cumple U-03). Campos `actor_username`, `actor_role`, `editorial_role`, `estado_editorial_anterior/nuevo`, `observaciones` (= motivo), `metadata_json` (incluye `digest`, `numero` de revisión, `lock_version`) y `ocurrido_at` se reutilizan tal cual.

**Decisión de diseño:** la auditoría de transiciones es **estricta** (si falla la escritura del `registro-editorial`, la transición se revierte/falla). No es un side effect fire-and-forget.

## 3. Roles, actores y capacidades (KH-13.7.01)

### 3.1 Catálogo de actores (username = nombre de rol)
Se crea **una identidad operativa por cada rol**, con el nombre del rol como `username` y `editorialRoles` igual a ese rol. La separación de funciones se aplica **por identidad**: cada "sombrero" es un actor distinto en la auditoría, aunque una sola persona (solopreneur) posea todas las credenciales. En equipos pequeños la revisión la hace una misma persona, así que **no se modelan revisores separados por dimensión**: un único rol `revisor` concentra la revisión técnica, pedagógica y jurídica en un solo paso (la dimensión jurídica queda como *attest* dentro de la aprobación, no como identidad ni estado).

| username | editorialRoles | Función en el flujo de artículos |
|---|---|---|
| `autor_productor` | `autor_productor` | Crea borradores y revisiones; las envía a revisión. No aprueba ni publica lo propio. |
| `revisor` | `revisor` (nuevo) | Aprueba/devuelve la revisión (ateste técnico+pedagógico+jurídico en un solo paso); publica (solo con flag activo) y archiva. |
| `superadmin` | `superadmin` | Transversal; todas las capabilities, con motivo reforzado. |

`EDITORIAL_ROLES` ya contiene `autor_productor` y `superadmin`; solo se **añade** `revisor`. Los roles `revisor_tecnico`/`revisor_editorial` (preexistentes) y `revisor_juridico`/`publicador` (descartados en esta revisión) **no** se usan como identidades del flujo de artículos. Estos usuarios-rol se definen en la configuración de operadores (`OPERADORES_JSON_B64`) de staging/laboratorio y en los fixtures sintéticos de las pruebas; **no** se crean identidades ni perfiles paralelos (respeta U-07).

### 3.2 Capabilities
Se reutiliza `src/lib/kh-governance-core.mjs`:
- **Adición aditiva a `EDITORIAL_ROLES`:** `revisor`, con su `EDITORIAL_ROLE_LABELS`. `normalizeEditorialRoles` y `deriveBaseRoleFromEditorialRoles` siguen retrocompatibles.
- **NO se modifica `ROLE_CAPABILITIES_MATRIX`** (usada por la gobernanza de recursos). Las capabilities y la matriz de roles de artículos viven en el módulo nuevo `kh13-editorial-core.mjs`, para no ampliar la superficie de regresión de flujos existentes (ver §11, riesgo R1).

`kh13-editorial-core.mjs` define:
```
ARTICLE_CAPABILITIES = {
  CREATE_DRAFT, EDIT_DRAFT, SUBMIT_REVISION, APPROVE,
  RETURN, PUBLISH, ARCHIVE, VIEW_PRIVATE
}
ARTICLE_ROLE_CAPABILITIES = {
  autor_productor:[CREATE_DRAFT, EDIT_DRAFT, SUBMIT_REVISION, VIEW_PRIVATE],
  revisor:[APPROVE, RETURN, PUBLISH, ARCHIVE, VIEW_PRIVATE],
  superadmin:[todas]
}
```
ACL con **denegación por defecto**: si el rol no tiene la capability explícita, se rechaza (403). `superadmin` conserva todas.

### 3.3 Separación de funciones y anti-autoaprobación
- Un actor **no puede aprobar ni publicar una revisión cuyo `autor` es ese mismo username** (regla explícita en el core, probada). Como `autor_productor` y `revisor` son usernames distintos, el flujo borrador→revisión→aprobación exige cambiar de identidad, y la auditoría registra cada cambio de sombrero.
- **Sin excepción:** ningún username (tampoco `superadmin`) puede ser autor y aprobador/publicador de la misma revisión. Para aprobar hay que actuar con la identidad `revisor` (distinta del autor). `superadmin` conserva todas las capabilities, pero la regla autor≠aprobador se le aplica igual.
- **Riesgo residual aceptado (solopreneur):** una sola persona controla las credenciales de `autor_productor` y `revisor`, por lo que la segregación es un control técnico-procedimental, no una separación real de personas. Dirección lo acepta como excepción documentada mientras no exista equipo; se revisa al incorporar colaboradores (ver §11, R8).

## 4. Máquina de estados / workflow (KH-13.7.03)

Transiciones válidas de `revision-articulo.estado` (un solo paso de revisión; la dimensión jurídica es un *attest* dentro de `APPROVE`, no un estado):
```
borrador → en_revision        (SUBMIT_REVISION, autor_productor)
en_revision → aprobada        (APPROVE, revisor, motivo)   [fija digest]
en_revision → borrador        (RETURN, revisor, motivo)
aprobada → publicada          (PUBLISH, revisor) [solo si KH13_EDITORIAL_PUBLIC_ENABLED=true]
publicada → archivada         (ARCHIVE, revisor/superadmin)
aprobada → archivada          (ARCHIVE, revisor/superadmin)
```
Cada transición: (1) valida capability del actor; (2) exige `motivo` en APPROVE/RETURN/PUBLISH/ARCHIVE; (3) valida que la transición existe en el mapa (si no, 409); (4) aplica bloqueo optimista (§5.3); (5) anti-autoaprobación en APPROVE/PUBLISH (actor ≠ autor, §3.3); (6) graba `registro-editorial` (estricto); (7) al publicar, marca `es_vigente=true` en la revisión y `es_vigente=false`+`estado=archivada` en la vigente anterior (transición atómica a nivel de core, con idempotencia).

**Revisión jurídica como attest:** al no existir identidad `revisor_juridico`, el `revisor` registra en `APPROVE` si contó con apoyo/consulta jurídica (campo de attest en `metadata_json`/`fuentes_json`). En producción la publicación sigue gated por `KH13_EDITORIAL_PUBLIC_ENABLED=false`, y la condición 2 del gate (designación formal de titular jurídico) y el dictamen (condición 8) **permanecen abiertos y se exigen en GN-3/GN-4**: registrar un attest en el código **no equivale** a designar titular ni a dictamen jurídico.

## 5. Persistencia, concurrencia y proyección

### 5.1 Cores (`src/lib/`)
- `kh13-editorial-taxonomia.mjs` (+`.d.mts`): diccionario de familias, prefijos de clave, validación de `clave`/`slug`/`alias`, normalización de audiencia/contexto, generación de URL canónica. Exporta p.ej. `validarClaveEditorial`, `familiaDeClave`, `canonicalUrl`, `normalizarAudiencia`.
- `kh13-editorial-core.mjs` (+`.d.mts`): máquina de estados, capabilities, sanitización, `digest`, bloqueo optimista, reglas de inmutabilidad, creación de borrador/revisión, transiciones, y helper de auditoría estricta.

Ambos siguen la convención del repo: business logic en `.mjs` con `.d.mts` escrito a mano, result objects `{ ok, ... } | { ok:false, status, error, code? }`, sin throw para condiciones recuperables.

### 5.2 Flujo de datos
Studio (operador autenticado) → endpoints `api/operacion/editorial/*` → `kh13-editorial-core` → `strapi.ts` (REST) → colecciones Strapi + `registro-editorial`. Lector público → `api/public/articulos/[familia]/[slug]` → core (solo `publicada`+`es_vigente`, solo si flag) → Strapi.

### 5.3 Concurrencia optimista
El cliente envía el `lock_version` leído. El core compara contra el valor persistido; si difiere → `409 { ok:false, code:'conflicto_concurrencia' }`. En cada escritura exitosa, `lock_version++`. Alternativa evaluada: usar `updatedAt` de Strapi; se descarta por granularidad/ambigüedad — se usa campo explícito `lock_version`.

### 5.4 Proyección pública (KH-13.1.03)
Endpoint/página lectora que **solo** sirve revisiones `estado=publicada` y `es_vigente=true`, y **solo** si `KH13_EDITORIAL_PUBLIC_ENABLED=true`. Con flag apagado (default) devuelve 404 + `Cache-Control: no-store`. Borradores/privados **nunca** son accesibles por ID, filtro ni búsqueda (pruebas explícitas). Canonical/sitemap restringidos quedan para KH-13.8 (fuera de alcance).

## 6. Endpoints API (`src/pages/api/`)

Studio (todos con `requireOperator` + `assertArticleCapability`, `no-store`):
- `operacion/editorial/articulos.ts` (GET listar, POST crear borrador)
- `operacion/editorial/articulos/[clave].ts` (GET detalle privado con revisiones)
- `operacion/editorial/articulos/[clave]/revisiones.ts` (POST nueva revisión)
- `operacion/editorial/revisiones/[id].ts` (PUT editar borrador — solo estado `borrador`)
- `operacion/editorial/revisiones/[id]/transicion.ts` (POST transición con `{ accion, motivo, lock_version }`)

Público:
- `public/articulos/[familia]/[slug].ts` (GET lector, gated por flag)

Todos devuelven el envelope `{ ok, ... }` / `{ ok:false, error, code? }` con status del repo.

## 7. Sanitización y digest

- **Sanitización de `cuerpo`:** el rich-text/Markdown entrante se sanea para eliminar script/event handlers/URLs peligrosas antes de persistir. Se evalúa reutilizar la lógica de saneamiento ya presente en el repo (rich-text-core / validaciones de `kh-lifecycles.ts`); si no cubre, se añade un saneador explícito en `kh13-editorial-core`. Nunca se confía en el HTML del navegador.
- **`digest`:** sha256 sobre una **codificación canónica** del cuerpo (normalización de whitespace/orden estable) para que dos cuerpos semánticamente idénticos produzcan el mismo hash. Se fija al aprobar y no cambia.

## 8. Componentes compartidos (KH-13.1.04)

Reutilizar `PortalLayout`, primitivas `src/components/ui/` (Button, Container, Field, Icon, StatusBadge) y breadcrumbs. Nuevos componentes de presentación de artículo bajo `src/components/editorial/` (p.ej. `ArticleView.astro`, `ArticleCard.astro`, `RevisionBadge.astro`). Sin nuevas apps ni frameworks cliente (respeta ADR de congelación de runtime). Estados vacío/error definidos.

## 9. Semillas y migración (KH-13.1.05)

- Script `scripts/kh13-importar-editorial.mjs`: idempotente por `clave`, soporta `--dry-run`, genera informe de conflictos (clave existente, slug colisionado, digest distinto), **no publica automáticamente** (crea en `borrador`), preserva cambios manuales y estados.
- Migraciones **aditivas y reversibles**: solo creación de colecciones nuevas y extensión de enum. Sin `DROP`, sin alteración de tablas existentes, sin backfill de datos reales.
- Fixtures **sintéticos** en `tests/` y seeds de laboratorio; nunca datos reales como fixtures.

## 10. Configuración (`.env.example`)

Nuevo flag documentado en `.env.example` y en el core con default seguro:
- `KH13_EDITORIAL_PUBLIC_ENABLED` (default `false`) — habilita el lector público. Sin esto, ninguna pieza se expone.

**Usuarios-rol para laboratorio/staging:** el catálogo de §3.1 se provisiona vía `OPERADORES_JSON_B64` (cada entrada con `username` = nombre de rol, `editorialRoles` = `[rol]`, credencial sintética). Esto permite ejercitar la segregación por identidad sin crear cuentas reales ni tocar producción.

No se añaden Redis/PostgreSQL/Qdrant/colas/servicios nuevos (cumple 09 §2: solo persistencia donde los modelos existentes no garantizan autoridad/inmutabilidad).

## 11. Riesgos y mitigaciones

| ID | Riesgo | Mitigación |
|---|---|---|
| R1 | Extender `kh-governance-core.mjs` (archivo tratado como *frozen* por un ADR de UX) puede afectar gobernanza de recursos. | Solo **adición** de roles a `EDITORIAL_ROLES`; capabilities/transiciones de artículos en módulo KH-13 separado. Regresión proporcional: correr `kh07-governance-audit.test.mjs` y `kh10-roles-reflejo.test.mjs` (condición 4/5 del gate). |
| R2 | Fuga de borradores/privados a proyección pública, caché o SEO. | Lector gated por flag (default off) y filtro estricto `publicada`+`es_vigente`; `no-store` en privado; pruebas explícitas de no-acceso por ID/filtro/búsqueda. |
| R3 | Publicación accidental o despliegue no autorizado. | Flag default off; ninguna ruta de deploy en este ciclo; aprobación registrada es solo de desarrollo (E-13E-12). |
| R4 | Autoaprobación indebida / escalamiento de rol. | Anti-autoaprobación en core; ACL denegación por defecto; pruebas de escalamiento (KH-13.7.01). |
| R5 | Conflicto de concurrencia no detectado (dos editores). | Bloqueo optimista con `lock_version` → 409; pruebas de carrera. |
| R6 | Romper compatibilidad de `registro-editorial`. | Extensión **aditiva** del enum; no se tocan valores ni campos existentes; `recurso` ya es opcional. |
| R7 | Modificación accidental de enums legacy `programa_ruta`/`kit_tecnico`. | Fuera de alcance explícito; no se toca `recurso-conocimiento` ni su taxonomía. |
| R8 | Solopreneur: una sola persona posee todas las credenciales de rol, así que la segregación de funciones es técnico-procedimental, no real entre personas. | Username=rol fuerza cambio de identidad y deja traza por actor; anti-autoaprobación **estricta** en core (autor≠aprobador, sin excepción ni para `superadmin`). **Riesgo residual aceptado por Dirección** mientras no haya equipo; se revisa al incorporar colaboradores. |

## 12. Estrategia de pruebas (TDD) y criterio de aceptación

Pruebas unitarias `node --test tests/*.test.mjs`, HTTP con Strapi/Redis simulados (patrón `kh11-r1-hardening-endpoints.test.mjs`):
- `tests/kh13-editorial-taxonomia.test.mjs` — claves estables únicas, familias, validación de slug/alias, canonical URL.
- `tests/kh13-editorial-core.test.mjs` — sanitización, digest canónico e inmutable, inmutabilidad de publicadas, creación de borrador/revisión.
- `tests/kh13-workflow-acl.test.mjs` — transiciones válidas/inválidas (409), capabilities por rol, denegación por defecto, anti-autoaprobación (mismo username autor+aprobador), segregación por identidad con usuarios-rol (`autor_productor`/`revisor`), bloqueo optimista (409), auditoría estricta append-only.
- `tests/kh13-proyeccion-publica.test.mjs` — flag off → 404/no-store; flag on → solo publicada+vigente; borradores nunca accesibles por ID/filtro/búsqueda.
- Regresión proporcional: `kh07-governance-audit.test.mjs`, `kh10-roles-reflejo.test.mjs`.

**Criterio de aceptación del gate (bloqué núcleo):** IDs estables únicos; borradores privados no accesibles; ACL con denegación por defecto y prueba de escalamiento; concurrencia (409 con `lock_version`); auditoría trazable append-only; transición inválida rechazada; publicación deshabilitada por flag. Sin dependencia aislada el resultado es BLOCKED, no PASS.

## 13. Inventario de archivos

**Crear (Strapi):**
- `strapi/src/api/articulo-editorial/{content-types/articulo-editorial/schema.json, content-types/articulo-editorial/lifecycles.ts, controllers/articulo-editorial.ts, services/articulo-editorial.ts, routes/articulo-editorial.ts}`
- `strapi/src/api/revision-articulo/{content-types/revision-articulo/schema.json, content-types/revision-articulo/lifecycles.ts, controllers/revision-articulo.ts, services/revision-articulo.ts, routes/revision-articulo.ts}`

**Modificar (Strapi):**
- `strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json` (extensión aditiva del enum `accion`).

**Crear (Astro):**
- `src/lib/kh13-editorial-taxonomia.mjs` + `.d.mts`
- `src/lib/kh13-editorial-core.mjs` + `.d.mts`
- `src/pages/api/operacion/editorial/articulos.ts`
- `src/pages/api/operacion/editorial/articulos/[clave].ts`
- `src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts`
- `src/pages/api/operacion/editorial/revisiones/[id].ts`
- `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts`
- `src/pages/api/public/articulos/[familia]/[slug].ts`
- `src/components/editorial/{ArticleView.astro, ArticleCard.astro, RevisionBadge.astro}`
- `scripts/kh13-importar-editorial.mjs`
- `tests/kh13-editorial-taxonomia.test.mjs`, `tests/kh13-editorial-core.test.mjs`, `tests/kh13-workflow-acl.test.mjs`, `tests/kh13-proyeccion-publica.test.mjs`

**Modificar (Astro):**
- `src/lib/kh-governance-core.mjs` (adición del rol `revisor` a `EDITORIAL_ROLES` + mapeo mínimo).
- `.env.example` (documentar `KH13_EDITORIAL_PUBLIC_ENABLED`).

## 14. Siguiente paso

Con este diseño aprobado, se invoca la skill `writing-plans` para generar el plan de implementación detallado y ordenado (TDD), que a su vez alimentará la ejecución. La aprobación de diseño **no** equivale a permiso de despliegue ni a GN-3/GN-4.

## 15. Diferimientos aceptados del gate de entrada

Dirección aceptó (2026-12-07, [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) E-13E-13; detalle en [12](12-brief-decisiones-gate-pendientes.md)) las siguientes disposiciones como **diferimientos justificados**, no como cierres. Ninguna exime GN-2/GN-3/GN-4:
- **Cond.4 (laboratorio):** línea base proporcional = unitarias + HTTP aisladas (ya PASS) + pruebas KH-13 (TDD) + regresión de gobernanza (`kh07-governance-audit`, `kh10-roles-reflejo`). Las 4 suites de navegador (que en la corrida raíz dan **5 pruebas canceladas**, porque `tests/e2e-studio-playwright.test.mjs` declara dos) y los 2 escenarios Strapi/PG BLOCKED se registran como **defecto aceptado diferido** (KH-13.1 no modifica esos flujos); vuelven a ser bloqueantes en KH-13.7.02 y KH-13.8.
- **Cond.5 (procedencia):** no se toca producción. Al aceptar este diferimiento la procedencia imagen↔commit estaba **no acreditada**; quedó **acreditada con el límite (i)** en `119a9e1` (fila E-13E-18): la corrida ejecutó el **snapshot** del árbol con las imágenes como toolchain, así que hay trazabilidad *commit→snapshot*, no una imagen inmutable con el código dentro. El límite sigue abierto como trabajo futuro y **no** equivale a «cumplida sin más».
- **Cond.6 (Wompi):** **decidida por Dirección el 2026-12-07, opción A** — se conserva el interruptor como está porque el guard real es la credencial: con `pub_test_` el checkout enruta a `sandbox.wompi.co` (`app_reservas/src/lib/wompi.ts:71-77`) y `isWompiOnlineEnabled()` sigue activo por defecto (`:93-95`); el riesgo residual es un cambio a `pub_prod_` sin fijar el flag, que convierte el cobro en autorización expresa de GN-4. Fuera del alcance de KH-13.1; verificación read-only hecha (checkout anónimo a nivel de app, clave test, online activo por defecto); decisión del flag diferida a GN-4; sin cambios de env en producción sin autorización + backup.
- **Cond.7 (rollback):** **decidida por Dirección el 2026-12-07, opción A (tema cerrado)** — rollback aditivo simple; los datos nuevos son borradores de baja criticidad; backup/restauración formal exigible en GN-4.
- **Cond.8/DN:** **decidida por Dirección el 2026-12-07, opción A (tema cerrado)** — el entorno de pruebas debe operar como el real y los protocolos estrictos se aplican en producción; se aplica solo el subconjunto técnico ya cubierto por este diseño (ACL default-deny, `no-store` en privado, saneamiento, auditoría append-only, minimización, no-indexación de borradores); el dictamen de los 64 controles y las DN se difiere a GN-3/GN-4.

**Diferidos abiertos por la corrida del paso 3** (`paso3-lab-report.md`, evidencia en E-13E-19; dueño **Dirección** salvo donde se indique lo contrario, gate señalado en cada caso; ninguno cierra condición ni autoriza despliegue):
- **RH-13-12 — la relación `revision_vigente` no la mantiene nadie.** `promoverVigenteArticulo` escribe la columna denormalizada `es_vigente` en una transacción (`strapi/src/api/revision-articulo/controllers/revision-articulo.ts:26-42`, con `knex.transaction` abierto en `:26` y las dos sentencias de actualización en `:36-42`) y no toca `articulos_editoriales_revision_vigente_lnk`; medido: `lnk = 0` filas con un vigente activo (§3.4, `/tmp/paso3-fase3b.out:31,34-35`). Hoy **no hay lector** de esa relación en el repo: `grep -rn "revision_vigente" src strapi/src` devuelve solo la declaración (`strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json:36`), así que no hay lectura incorrecta demostrada en este código; la exposición es un lector futuro que la pueble, o toda escritura desde el editor de relaciones de Studio (**no probado**). *Decisión pendiente:* mantener `es_vigente` como fuente de verdad y retirar la declaración, o poblar la relación. No se hace en este tramo porque tocar la relación **cambia el `hash` del esquema** y por tanto el comportamiento del despliegue (runbook §1). Gate: ciclo del lector público.
- **RH-13-13 — la puerta `verify-kh13-staging.mjs` es fail-fast.** Tiene un único `catch` al final del `run()` (`:532-535`) y ninguno por comprobación, así que corta en la primera aserción (`:347` para los índices) y un rojo reporta **una** causa: en la mutación medida se retiraron **dos** índices (`uq_revisiones_articulo_numero` y `uq_revisiones_articulo_unica_vigente`, `/tmp/paso3-fase5b.out:1-3`) y la puerta nombró **uno** solo —el otro ausente no llegó a reportarse—, de modo que con índices ausentes no se sabe si los datos estaban limpios (§5.1; el corte está en `/tmp/paso3-fase5b.err.gate` y en stdout solo quedaron 3 líneas `PASS` antes de abortar, `/tmp/paso3-fase5b.out.gate:1-3`). *Decisión pendiente:* agregar comprobaciones para informar todas las causas en una pasada, o conservar el corte inmediato —que es lo que hoy sostiene el «rojo = algo real falta»—. Dueño del agregado: técnica (este repo); del criterio de informe: Dirección. Gate: siguiente edición de la puerta.
- **RH-13-14 — la rama que traduce la carrera perdida a `409` no se ejecutó en trayectoria real.** La rama existe (`src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts:85-95`) y su único disparador es `FIRMA_DUPLICADO` (`:43`, solo casa texto crudo de PostgreSQL); en 9 `POST` por la ruta real de una base poblada con los 3 índices puestos dio **0** resultados `409` (`/tmp/paso3-fase4b.out:7-11,38`: `201/201/500/500/500`, y `/tmp/paso3-fase4.out:28,41-43`: 500 los cuatro). **No está probado que sea inalcanzable**: es no ejecutada en un único perfil de temporización sobre un artículo. *Decisión pendiente:* señalar el `23505` en el lifecycle/controlador de `revision-articulo` para que la firma llegue al BFF, o documentar el 500 como síntoma esperado y retirar la rama. La integridad no depende de esto: la sostuvo el índice `uq_revisiones_articulo_numero`. Gate: ciclo del lector público.

Recordatorio: **RH-13-11** sigue abierto —`error: err?.message` en las ramas 500, convención transversal del repo según lo registró E-13E-18, diferida sin limpiar a medias—, con responsable Dirección como el resto de diferimientos de esta sección. Ninguno de estos puntos abre GN-2/GN-3/GN-4 ni autoriza el despliegue; este diseño sigue siendo documentación de preparación.
