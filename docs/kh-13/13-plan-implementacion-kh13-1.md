# KH-13.1 Núcleo editorial + KH-13.7.01/7.03 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir el núcleo editorial aditivo de KH-13 (dos colecciones Strapi + cores `.mjs` + endpoints Studio/lector) con workflow de revisión por identidad, ACL de denegación por defecto, anti-autoaprobación estricta, concurrencia optimista y auditoría append-only, con la publicación deshabilitada por defecto.

**Architecture:** Lógica de negocio en módulos `src/lib/*.mjs` (con `.d.mts` escrito a mano) que devuelven *result objects* `{ ok, ... }` / `{ ok:false, status, error, code? }` sin `throw` para condiciones recuperables. Los endpoints Astro (`src/pages/api/...`) son BFF delgados que autentican con `requireOperator`, delegan en el core y persisten vía `src/lib/strapi.ts`. La persistencia replica el patrón probado `recurso-conocimiento` (identidad) + `version-recurso` (versión inmutable con `es_vigente`), reutilizando `registro-editorial` para auditoría.

**Tech Stack:** Astro (SSR `@astrojs/node`), TypeScript para endpoints, Node ESM `.mjs` para cores, Strapi 5 (content-types + lifecycles + factories), PostgreSQL, `node --test tests/*.test.mjs`.

**Spec:** [docs/kh-13/11-diseno-kh13-1-nucleo-editorial.md](11-diseno-kh13-1-nucleo-editorial.md). Aprobación de desarrollo: [GATE-KH-13-EVIDENCIAS.md](GATE-KH-13-EVIDENCIAS.md) E-13E-12 / E-13E-13. Rector: ADR-011.

## Global Constraints

- **Aprobación = desarrollo.** NO se autoriza publicación informativa (GN-3), comercialización (GN-4) ni despliegue a producción (spec §1, §11 R3).
- **Publicación gated:** flag `KH13_EDITORIAL_PUBLIC_ENABLED`, default `false`. Con flag off, el lector devuelve 404 + `Cache-Control: no-store` (spec §5.4).
- **Trabajo aditivo:** crear colecciones nuevas y **extender aditivamente** el enum `accion` de `registro-editorial`. Sin `DROP`, sin alterar tablas/campos/valores existentes, sin backfill de datos reales (spec §9, §11 R6).
- **NO modificar `ROLE_CAPABILITIES_MATRIX`** en `kh-governance-core.mjs`; las capabilities de artículos viven en `kh13-editorial-core.mjs` (spec §3.2, §11 R1).
- **NO tocar enums legacy** `programa_ruta`/`kit_tecnico` ni `recurso-conocimiento` (spec §11 R7).
- **username = nombre de rol**: una identidad operativa por rol; separación de funciones por identidad (spec §3.1).
- **Anti-autoaprobación sin excepción:** ningún username (tampoco `superadmin`) puede ser `autor` y `aprobador` de la misma revisión (spec §3.3, §11 R8).
- **Envelope de respuesta** del repo: `{ ok:true, ... }` o `{ ok:false, error, code? }` con status 400/401/403/404/409/422/500; usar `opJson` (que ya fija `Cache-Control: no-store`).
- **Convención de cores:** `.mjs` + `.d.mts` a mano; *result objects*; sin dependencias nuevas (Redis/PG/Qdrant/colas) (spec §10).
- **Regresión proporcional obligatoria** al añadir roles: `tests/kh07-governance-audit.test.mjs` y `tests/kh10-roles-reflejo.test.mjs` (spec §12, §15 Cond.4).
- **Fixtures sintéticos** en `tests/`; nunca datos reales (spec §9).

---

## File Structure

**Crear (Strapi):**
- `strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json` — identidad/taxonomía del documento.
- `strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts` — `clave` inmutable/única, `slug` único por familia+idioma.
- `strapi/src/api/articulo-editorial/{controllers,services,routes}/articulo-editorial.ts` — factories core.
- `strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json` — revisión inmutable.
- `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts` — inmutabilidad de publicada/aprobada+digest, única vigente.
- `strapi/src/api/revision-articulo/{controllers,services,routes}/revision-articulo.ts` + `routes/custom-revision-articulo.ts` — factories + acción `promover-vigente`.

**Modificar (Strapi):**
- `strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json` — extensión aditiva del enum `accion`.

**Crear (Astro):**
- `src/lib/kh13-editorial-taxonomia.mjs` + `kh13-editorial-taxonomia.d.mts` — familias, prefijos, validación clave/slug/alias, canonical URL.
- `src/lib/kh13-editorial-core.mjs` + `kh13-editorial-core.d.mts` — capabilities/ACL, transiciones, sanitización, digest, concurrencia, inmutabilidad, auditoría estricta.
- `src/lib/editorial-auth.ts` — `assertArticleCapability` (default-deny) reutilizando `requireOperator`/`opJson`.
- `src/pages/api/operacion/editorial/articulos.ts`, `articulos/[clave].ts`, `articulos/[clave]/revisiones.ts`, `revisiones/[id].ts`, `revisiones/[id]/transicion.ts`.
- `src/pages/api/public/articulos/[familia]/[slug].ts`.
- `src/components/editorial/{ArticleView.astro, ArticleCard.astro, RevisionBadge.astro}`.
- `scripts/kh13-importar-editorial.mjs`.
- `tests/kh13-editorial-taxonomia.test.mjs`, `tests/kh13-editorial-core.test.mjs`, `tests/kh13-workflow-acl.test.mjs`, `tests/kh13-proyeccion-publica.test.mjs`, `tests/kh13-importador.test.mjs`.

**Modificar (Astro):**
- `src/lib/kh-governance-core.mjs` — añadir el rol `revisor` a `EDITORIAL_ROLES` + label.
- `.env.example` — documentar `KH13_EDITORIAL_PUBLIC_ENABLED` y usuarios-rol de laboratorio.

---

## Task 1: Rol editorial aditivo (`revisor`)

**Files:**
- Modify: `src/lib/kh-governance-core.mjs:19-43` (arrays `EDITORIAL_ROLES` y `EDITORIAL_ROLE_LABELS`)
- Test: `tests/kh13-editorial-taxonomia.test.mjs` (se crea aquí con el primer bloque de asserts de roles)

**Interfaces:**
- Produces: `EDITORIAL_ROLES` incluye `'revisor'` (rol único que concentra la revisión técnica/pedagógica/jurídica y la publicación del flujo de artículos); `EDITORIAL_ROLE_LABELS.revisor`. `normalizeEditorialRoles` y `deriveBaseRoleFromEditorialRoles` siguen aceptando el rol sin cambios de firma.
- Consumes: nada nuevo.

- [ ] **Step 1: Write the failing test**

Crear `tests/kh13-editorial-taxonomia.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EDITORIAL_ROLES,
  EDITORIAL_ROLE_LABELS,
  normalizeEditorialRoles,
} from '../src/lib/kh-governance-core.mjs';

test('KH-13: EDITORIAL_ROLES incluye revisor', () => {
  assert.ok(EDITORIAL_ROLES.includes('revisor'));
  assert.equal(typeof EDITORIAL_ROLE_LABELS.revisor, 'string');
});

test('KH-13: normalizeEditorialRoles acepta el rol nuevo y sigue retrocompatible', () => {
  assert.deepEqual(normalizeEditorialRoles({ editorialRoles: ['revisor'] }), ['revisor']);
  // roles previos intactos
  assert.ok(EDITORIAL_ROLES.includes('autor_productor'));
  assert.ok(EDITORIAL_ROLES.includes('superadmin'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-editorial-taxonomia.test.mjs`
Expected: FAIL — `EDITORIAL_ROLES.includes('revisor')` es `false`.

- [ ] **Step 3: Write minimal implementation**

En `src/lib/kh-governance-core.mjs`, dentro del array `EDITORIAL_ROLES`, añadir al final (tras `'auditor_lectura'`) el rol unificado `revisor`:

```js
  'auditor_lectura',
  'revisor',
```

En `EDITORIAL_ROLE_LABELS` añadir:

```js
  revisor: 'Revisor Editorial Integral',
```

NO modificar `ROLE_CAPABILITIES_MATRIX` ni ninguna otra exportación. (Los roles preexistentes `revisor_tecnico`/`revisor_editorial` quedan intactos para la gobernanza de recursos; el flujo de artículos usa solo `revisor`.)

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-editorial-taxonomia.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 5: Regresión proporcional de gobernanza**

Run: `node --test tests/kh07-governance-audit.test.mjs tests/kh10-roles-reflejo.test.mjs`
Expected: PASS (sin regresión por la adición de roles).

- [ ] **Step 6: Commit**

```bash
git add src/lib/kh-governance-core.mjs tests/kh13-editorial-taxonomia.test.mjs
git commit -m "feat(kh13): añadir rol editorial unificado revisor"
```

---

## Task 2: Núcleo de taxonomía editorial (KH-13.1.01)

**Files:**
- Create: `src/lib/kh13-editorial-taxonomia.mjs`
- Create: `src/lib/kh13-editorial-taxonomia.d.mts`
- Test: `tests/kh13-editorial-taxonomia.test.mjs` (ampliar)

**Interfaces:**
- Produces:
  - `FAMILIAS_EDITORIALES: string[]` = `['ayuda','institucional','glosario','politica','novedad']`
  - `PREFIJO_POR_FAMILIA: Record<string,string>` = `{ ayuda:'AY', institucional:'INS', glosario:'GLO', politica:'CF', novedad:'NV' }`
  - `familiaDeClave(clave: string): string | null`
  - `validarClaveEditorial(clave: string, familia?: string): { ok:true; clave:string; familia:string } | { ok:false; error:string }`
  - `validarSlugEditorial(slug: string): { ok:true; slug:string } | { ok:false; error:string }`
  - `canonicalUrl({ familia, slug }: { familia:string; slug:string }): string` → `/articulos/{familia}/{slug}`
  - `normalizarAudiencia(raw: unknown): string[]`
- Consumes: nada.

- [ ] **Step 1: Write the failing test**

Añadir a `tests/kh13-editorial-taxonomia.test.mjs`:

```js
import {
  FAMILIAS_EDITORIALES,
  PREFIJO_POR_FAMILIA,
  familiaDeClave,
  validarClaveEditorial,
  validarSlugEditorial,
  canonicalUrl,
  normalizarAudiencia,
} from '../src/lib/kh13-editorial-taxonomia.mjs';

test('taxonomía: familias y prefijos estables', () => {
  assert.deepEqual(FAMILIAS_EDITORIALES, ['ayuda','institucional','glosario','politica','novedad']);
  assert.equal(PREFIJO_POR_FAMILIA.ayuda, 'AY');
  assert.equal(PREFIJO_POR_FAMILIA.politica, 'CF');
});

test('taxonomía: familiaDeClave y validarClaveEditorial', () => {
  assert.equal(familiaDeClave('AY-042'), 'ayuda');
  assert.equal(familiaDeClave('CF-007'), 'politica');
  assert.equal(familiaDeClave('XX-001'), null);
  assert.equal(validarClaveEditorial('AY-042', 'ayuda').ok, true);
  assert.equal(validarClaveEditorial('AY-42').ok, false);      // formato inválido
  assert.equal(validarClaveEditorial('INS-003', 'ayuda').ok, false); // prefijo no coincide
});

test('taxonomía: slug, canonical URL y audiencia', () => {
  assert.equal(validarSlugEditorial('como-sembrar-cafe').ok, true);
  assert.equal(validarSlugEditorial('Con Espacios').ok, false);
  assert.equal(canonicalUrl({ familia: 'ayuda', slug: 'como-sembrar-cafe' }), '/articulos/ayuda/como-sembrar-cafe');
  assert.deepEqual(normalizarAudiencia('  Agricultor, CAFICULTOR '), ['agricultor','caficultor']);
  assert.deepEqual(normalizarAudiencia(null), []);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-editorial-taxonomia.test.mjs`
Expected: FAIL — módulo `kh13-editorial-taxonomia.mjs` no existe.

- [ ] **Step 3: Write minimal implementation**

Crear `src/lib/kh13-editorial-taxonomia.mjs`:

```js
export const FAMILIAS_EDITORIALES = ['ayuda', 'institucional', 'glosario', 'politica', 'novedad'];

export const PREFIJO_POR_FAMILIA = {
  ayuda: 'AY',
  institucional: 'INS',
  glosario: 'GLO',
  politica: 'CF',
  novedad: 'NV',
};

const FAMILIA_POR_PREFIJO = Object.fromEntries(
  Object.entries(PREFIJO_POR_FAMILIA).map(([fam, pref]) => [pref, fam]),
);

const CLAVE_RE = /^([A-Z]{2,3})-(\d{3})$/;
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function clean(v) {
  return typeof v === 'string' ? v.trim() : '';
}

export function familiaDeClave(clave) {
  const m = CLAVE_RE.exec(clean(clave).toUpperCase());
  if (!m) return null;
  return FAMILIA_POR_PREFIJO[m[1]] || null;
}

export function validarClaveEditorial(clave, familia) {
  const c = clean(clave).toUpperCase();
  const m = CLAVE_RE.exec(c);
  if (!m) return { ok: false, error: 'clave inválida; usa formato PREFIJO-NNN (ej. AY-042)' };
  const famDerivada = FAMILIA_POR_PREFIJO[m[1]];
  if (!famDerivada) return { ok: false, error: `prefijo desconocido en clave "${c}"` };
  if (familia && clean(familia).toLowerCase() !== famDerivada) {
    return { ok: false, error: `la clave "${c}" no corresponde a la familia "${familia}"` };
  }
  return { ok: true, clave: c, familia: famDerivada };
}

export function validarSlugEditorial(slug) {
  const s = clean(slug).toLowerCase();
  if (!SLUG_RE.test(s)) return { ok: false, error: 'slug inválido; usa minúsculas, dígitos y guiones simples' };
  return { ok: true, slug: s };
}

export function canonicalUrl({ familia, slug }) {
  return `/articulos/${encodeURIComponent(clean(familia).toLowerCase())}/${encodeURIComponent(clean(slug).toLowerCase())}`;
}

export function normalizarAudiencia(raw) {
  if (Array.isArray(raw)) {
    return Array.from(new Set(raw.map((x) => clean(x).toLowerCase()).filter(Boolean))).sort();
  }
  const s = clean(raw).toLowerCase();
  if (!s) return [];
  return Array.from(new Set(s.split(',').map((x) => x.trim()).filter(Boolean))).sort();
}
```

Crear `src/lib/kh13-editorial-taxonomia.d.mts`:

```ts
export const FAMILIAS_EDITORIALES: string[];
export const PREFIJO_POR_FAMILIA: Record<string, string>;
export function familiaDeClave(clave: string): string | null;
export function validarClaveEditorial(clave: string, familia?: string):
  | { ok: true; clave: string; familia: string }
  | { ok: false; error: string };
export function validarSlugEditorial(slug: string):
  | { ok: true; slug: string }
  | { ok: false; error: string };
export function canonicalUrl(input: { familia: string; slug: string }): string;
export function normalizarAudiencia(raw: unknown): string[];
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-editorial-taxonomia.test.mjs`
Expected: PASS (todos los tests de taxonomía).

- [ ] **Step 5: Commit**

```bash
git add src/lib/kh13-editorial-taxonomia.mjs src/lib/kh13-editorial-taxonomia.d.mts tests/kh13-editorial-taxonomia.test.mjs
git commit -m "feat(kh13): núcleo de taxonomía editorial (claves, familias, slugs, canonical URL)"
```

---

## Task 3: Capabilities y ACL de denegación por defecto (KH-13.7.01)

**Files:**
- Create: `src/lib/kh13-editorial-core.mjs`
- Create: `src/lib/kh13-editorial-core.d.mts`
- Test: `tests/kh13-workflow-acl.test.mjs` (se crea aquí)

**Interfaces:**
- Produces:
  - `ARTICLE_CAPABILITIES` (objeto constante con claves `CREATE_DRAFT, EDIT_DRAFT, SUBMIT_REVISION, APPROVE, RETURN, PUBLISH, ARCHIVE, VIEW_PRIVATE`)
  - `ARTICLE_ROLE_CAPABILITIES: Record<string,string[]>` para `autor_productor, revisor, superadmin`
  - `hasArticleCapability(roles: string[], capability: string): boolean` (default-deny; `superadmin` = todas)
- Consumes: `EDITORIAL_ROLES` (Task 1) para validar que los roles del mapa existen.

- [ ] **Step 1: Write the failing test**

Crear `tests/kh13-workflow-acl.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARTICLE_CAPABILITIES,
  ARTICLE_ROLE_CAPABILITIES,
  hasArticleCapability,
} from '../src/lib/kh13-editorial-core.mjs';

const C = ARTICLE_CAPABILITIES;

test('ACL: denegación por defecto para rol sin capability', () => {
  assert.equal(hasArticleCapability(['autor_productor'], C.APPROVE), false);
  assert.equal(hasArticleCapability(['revisor'], C.CREATE_DRAFT), false);
  assert.equal(hasArticleCapability([], C.VIEW_PRIVATE), false);
  assert.equal(hasArticleCapability(['rol_inventado'], C.PUBLISH), false);
});

test('ACL: capabilities esperadas por rol', () => {
  assert.equal(hasArticleCapability(['autor_productor'], C.CREATE_DRAFT), true);
  assert.equal(hasArticleCapability(['autor_productor'], C.SUBMIT_REVISION), true);
  assert.equal(hasArticleCapability(['revisor'], C.APPROVE), true);
  assert.equal(hasArticleCapability(['revisor'], C.RETURN), true);
  assert.equal(hasArticleCapability(['revisor'], C.PUBLISH), true);
  assert.equal(hasArticleCapability(['revisor'], C.ARCHIVE), true);
});

test('ACL: superadmin conserva todas las capabilities', () => {
  for (const cap of Object.values(C)) {
    assert.equal(hasArticleCapability(['superadmin'], cap), true, `superadmin debe tener ${cap}`);
  }
});

test('ACL: todos los roles del mapa son roles editoriales válidos', async () => {
  const { EDITORIAL_ROLES } = await import('../src/lib/kh-governance-core.mjs');
  for (const rol of Object.keys(ARTICLE_ROLE_CAPABILITIES)) {
    assert.ok(EDITORIAL_ROLES.includes(rol), `${rol} debe existir en EDITORIAL_ROLES`);
  }
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-workflow-acl.test.mjs`
Expected: FAIL — módulo `kh13-editorial-core.mjs` no existe.

- [ ] **Step 3: Write minimal implementation**

Crear `src/lib/kh13-editorial-core.mjs` (primer bloque):

```js
export const ARTICLE_CAPABILITIES = {
  CREATE_DRAFT: 'create_draft',
  EDIT_DRAFT: 'edit_draft',
  SUBMIT_REVISION: 'submit_revision',
  APPROVE: 'approve',
  RETURN: 'return',
  PUBLISH: 'publish',
  ARCHIVE: 'archive',
  VIEW_PRIVATE: 'view_private',
};

const C = ARTICLE_CAPABILITIES;

export const ARTICLE_ROLE_CAPABILITIES = {
  autor_productor: [C.CREATE_DRAFT, C.EDIT_DRAFT, C.SUBMIT_REVISION, C.VIEW_PRIVATE],
  revisor: [C.APPROVE, C.RETURN, C.PUBLISH, C.ARCHIVE, C.VIEW_PRIVATE],
  superadmin: Object.values(C),
};

function normalizeRoles(roles) {
  if (!Array.isArray(roles)) return [];
  return roles.map((r) => String(r || '').trim().toLowerCase()).filter(Boolean);
}

export function hasArticleCapability(roles, capability) {
  if (!capability) return false;
  const list = normalizeRoles(roles);
  if (list.length === 0) return false;
  // Denegación por defecto: solo si algún rol tiene la capability explícita.
  return list.some((r) => (ARTICLE_ROLE_CAPABILITIES[r] || []).includes(capability));
}
```

Crear `src/lib/kh13-editorial-core.d.mts` (primer bloque):

```ts
export const ARTICLE_CAPABILITIES: {
  CREATE_DRAFT: string; EDIT_DRAFT: string; SUBMIT_REVISION: string;
  APPROVE: string; RETURN: string; PUBLISH: string; ARCHIVE: string; VIEW_PRIVATE: string;
};
export const ARTICLE_ROLE_CAPABILITIES: Record<string, string[]>;
export function hasArticleCapability(roles: string[], capability: string): boolean;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-workflow-acl.test.mjs`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/kh13-editorial-core.mjs src/lib/kh13-editorial-core.d.mts tests/kh13-workflow-acl.test.mjs
git commit -m "feat(kh13): capabilities de artículo y ACL de denegación por defecto"
```

---

## Task 4: Sanitización y digest canónico (KH-13.7.03 / spec §7)

**Files:**
- Modify: `src/lib/kh13-editorial-core.mjs` (añadir funciones)
- Modify: `src/lib/kh13-editorial-core.d.mts`
- Test: `tests/kh13-editorial-core.test.mjs` (se crea aquí)

**Interfaces:**
- Produces:
  - `sanitizeCuerpo(raw: string): string` — elimina `<script>`, `on*=` handlers y URLs `javascript:`/`data:`.
  - `canonicalBody(cuerpo: string): string` — normaliza whitespace (colapsa espacios en blanco y recorta) y estabiliza para hashing.
  - `computeDigest(cuerpo: string): string` — sha256 hex sobre `canonicalBody(cuerpo)`.
- Consumes: `node:crypto`.

- [ ] **Step 1: Write the failing test**

Crear `tests/kh13-editorial-core.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCuerpo, canonicalBody, computeDigest } from '../src/lib/kh13-editorial-core.mjs';

test('sanitize: elimina script, handlers y URLs peligrosas', () => {
  const dirty = '<p onclick="alert(1)">Hola</p><script>alert(2)</script><a href="javascript:x">x</a>';
  const clean = sanitizeCuerpo(dirty);
  assert.ok(!/<script/i.test(clean));
  assert.ok(!/onclick=/i.test(clean));
  assert.ok(!/javascript:/i.test(clean));
  assert.ok(/Hola/.test(clean));
});

test('digest: canónico e idéntico para cuerpos semánticamente iguales', () => {
  const a = 'Sembrar   café\n\ncon sombra.';
  const b = 'Sembrar café con sombra.';
  assert.equal(computeDigest(a), computeDigest(b));
  assert.equal(computeDigest(a).length, 64);
  assert.notEqual(computeDigest(a), computeDigest('Otra cosa.'));
});

test('canonicalBody: colapsa whitespace y recorta', () => {
  assert.equal(canonicalBody('  a   b \n\n c '), 'a b c');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-editorial-core.test.mjs`
Expected: FAIL — `sanitizeCuerpo` no exportado.

- [ ] **Step 3: Write minimal implementation**

Añadir a `src/lib/kh13-editorial-core.mjs`:

```js
import { createHash } from 'node:crypto';

export function sanitizeCuerpo(raw) {
  let s = typeof raw === 'string' ? raw : '';
  // Elimina elementos <script>...</script> y <style>...</style> con contenido.
  s = s.replace(/<\s*(script|style)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, '');
  // Elimina cualquier etiqueta script/style huérfana.
  s = s.replace(/<\s*\/?\s*(script|style)\b[^>]*>/gi, '');
  // Elimina atributos de evento on*="...".
  s = s.replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Neutraliza URLs peligrosas en href/src.
  s = s.replace(/(href|src)\s*=\s*("|')?\s*(javascript|data)\s*:[^"'>\s]*("|')?/gi, '$1="#"');
  return s.trim();
}

export function canonicalBody(cuerpo) {
  const s = typeof cuerpo === 'string' ? cuerpo : '';
  return s.replace(/\s+/g, ' ').trim();
}

export function computeDigest(cuerpo) {
  return createHash('sha256').update(canonicalBody(cuerpo), 'utf8').digest('hex');
}
```

Añadir a `src/lib/kh13-editorial-core.d.mts`:

```ts
export function sanitizeCuerpo(raw: string): string;
export function canonicalBody(cuerpo: string): string;
export function computeDigest(cuerpo: string): string;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-editorial-core.test.mjs`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/kh13-editorial-core.mjs src/lib/kh13-editorial-core.d.mts tests/kh13-editorial-core.test.mjs
git commit -m "feat(kh13): sanitización de cuerpo y digest canónico sha256"
```

---

## Task 5: Máquina de estados, anti-autoaprobación y concurrencia (KH-13.7.03)

**Files:**
- Modify: `src/lib/kh13-editorial-core.mjs`
- Modify: `src/lib/kh13-editorial-core.d.mts`
- Test: `tests/kh13-workflow-acl.test.mjs` (ampliar)

**Interfaces:**
- Produces:
  - `ARTICLE_TRANSITIONS: Array<{ from:string; to:string; accion:string; capability:string; requiresMotivo:boolean }>`
  - `findTransition(estado: string, accion: string): transition | null`
  - `checkConcurrency(lockVersion: number, persistedLockVersion: number): { ok:true } | { ok:false; status:409; code:'conflicto_concurrencia'; error:string }`
  - `assertNotSelfApproval(actorUsername: string, autorUsername: string): { ok:true } | { ok:false; status:403; code:'autoaprobacion_prohibida'; error:string }`
  - `validateTransition(input): { ok:true; transition; nextEstado:string } | { ok:false; status:number; code?:string; error:string }` donde `input = { estado, accion, actorRoles, actorUsername, autorUsername, motivo, lockVersion, persistedLockVersion, publicEnabled }`.
- Consumes: `ARTICLE_CAPABILITIES`, `hasArticleCapability` (Task 3).

- [ ] **Step 1: Write the failing test**

Añadir a `tests/kh13-workflow-acl.test.mjs`:

```js
import {
  ARTICLE_TRANSITIONS,
  findTransition,
  checkConcurrency,
  assertNotSelfApproval,
  validateTransition,
} from '../src/lib/kh13-editorial-core.mjs';

test('transiciones: mapa cubre el flujo simplificado', () => {
  assert.ok(findTransition('borrador', 'SUBMIT_REVISION'));
  assert.ok(findTransition('en_revision', 'APPROVE'));
  assert.ok(findTransition('en_revision', 'RETURN'));
  assert.ok(findTransition('aprobada', 'PUBLISH'));
  assert.equal(findTransition('borrador', 'PUBLISH'), null);
});

test('validateTransition: transición inexistente → 409', () => {
  const r = validateTransition({
    estado: 'borrador', accion: 'APPROVE',
    actorRoles: ['revisor'], actorUsername: 'revisor',
    autorUsername: 'autor_productor', motivo: 'ok',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 409);
});

test('validateTransition: feliz camino autor→revisor', () => {
  const r = validateTransition({
    estado: 'borrador', accion: 'SUBMIT_REVISION',
    actorRoles: ['autor_productor'], actorUsername: 'autor_productor',
    autorUsername: 'autor_productor', motivo: 'listo',
    lockVersion: 3, persistedLockVersion: 3, publicEnabled: false,
  });
  assert.equal(r.ok, true);
  assert.equal(r.nextEstado, 'en_revision');
});

test('validateTransition: sin capability → 403', () => {
  const r = validateTransition({
    estado: 'en_revision', accion: 'APPROVE',
    actorRoles: ['autor_productor'], actorUsername: 'autor_productor',
    autorUsername: 'otro', motivo: 'x',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 403);
});

test('anti-autoaprobación: mismo username autor y revisor → 403, sin excepción', () => {
  const r = assertNotSelfApproval('superadmin', 'superadmin');
  assert.equal(r.ok, false);
  assert.equal(r.code, 'autoaprobacion_prohibida');
  // Aprobar siendo el autor (mismo username) se rechaza aunque tenga capability
  const rt = validateTransition({
    estado: 'en_revision', accion: 'APPROVE',
    actorRoles: ['superadmin'], actorUsername: 'superadmin',
    autorUsername: 'superadmin', motivo: 'auto',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(rt.ok, false);
  assert.equal(rt.status, 403);
});

test('concurrencia: lock_version distinto → 409', () => {
  assert.equal(checkConcurrency(2, 3).ok, false);
  assert.equal(checkConcurrency(2, 3).code, 'conflicto_concurrencia');
  assert.equal(checkConcurrency(3, 3).ok, true);
});

test('publicación exige flag activo', () => {
  const off = validateTransition({
    estado: 'aprobada', accion: 'PUBLISH',
    actorRoles: ['revisor'], actorUsername: 'revisor',
    autorUsername: 'autor_productor', motivo: 'salida',
    lockVersion: 0, persistedLockVersion: 0, publicEnabled: false,
  });
  assert.equal(off.ok, false);
  assert.equal(off.code, 'publicacion_deshabilitada');
  const on = validateTransition({ ...off, publicEnabled: true });
  assert.equal(on.ok, true);
  assert.equal(on.nextEstado, 'publicada');
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-workflow-acl.test.mjs`
Expected: FAIL — `ARTICLE_TRANSITIONS`/`validateTransition` no exportados.

- [ ] **Step 3: Write minimal implementation**

Añadir a `src/lib/kh13-editorial-core.mjs`:

```js
export const ARTICLE_TRANSITIONS = [
  { from: 'borrador', to: 'en_revision', accion: 'SUBMIT_REVISION', capability: C.SUBMIT_REVISION, requiresMotivo: false },
  { from: 'en_revision', to: 'aprobada', accion: 'APPROVE', capability: C.APPROVE, requiresMotivo: true },
  { from: 'en_revision', to: 'borrador', accion: 'RETURN', capability: C.RETURN, requiresMotivo: true },
  { from: 'aprobada', to: 'publicada', accion: 'PUBLISH', capability: C.PUBLISH, requiresMotivo: true, requiresPublicFlag: true },
  { from: 'publicada', to: 'archivada', accion: 'ARCHIVE', capability: C.ARCHIVE, requiresMotivo: true },
  { from: 'aprobada', to: 'archivada', accion: 'ARCHIVE', capability: C.ARCHIVE, requiresMotivo: true },
];

export function findTransition(estado, accion) {
  const e = String(estado || '').trim().toLowerCase();
  const a = String(accion || '').trim().toUpperCase();
  return ARTICLE_TRANSITIONS.find((t) => t.from === e && t.accion === a) || null;
}

export function checkConcurrency(lockVersion, persistedLockVersion) {
  const lv = Number(lockVersion);
  const pv = Number(persistedLockVersion);
  if (!Number.isFinite(lv) || lv !== pv) {
    return { ok: false, status: 409, code: 'conflicto_concurrencia', error: 'El documento cambió desde tu última lectura. Recarga y reintenta.' };
  }
  return { ok: true };
}

export function assertNotSelfApproval(actorUsername, autorUsername) {
  const actor = String(actorUsername || '').trim().toLowerCase();
  const autor = String(autorUsername || '').trim().toLowerCase();
  if (actor && actor === autor) {
    return { ok: false, status: 403, code: 'autoaprobacion_prohibida', error: 'Un actor no puede aprobar una revisión que él mismo autoró (sin excepción).' };
  }
  return { ok: true };
}

const ACCIONES_DE_APROBACION = new Set([
  'APPROVE', 'PUBLISH',
]);

export function validateTransition({
  estado, accion, actorRoles, actorUsername, autorUsername,
  motivo, lockVersion, persistedLockVersion, publicEnabled = false,
}) {
  const transition = findTransition(estado, accion);
  if (!transition) {
    return { ok: false, status: 409, code: 'transicion_invalida', error: `Transición inválida: ${accion} desde ${estado}.` };
  }
  if (!hasArticleCapability(actorRoles, transition.capability)) {
    return { ok: false, status: 403, code: 'capability_denegada', error: `Tu rol no tiene permiso (${transition.capability}).` };
  }
  if (transition.requiresMotivo && !String(motivo || '').trim()) {
    return { ok: false, status: 422, code: 'motivo_requerido', error: 'Esta transición exige un motivo.' };
  }
  if (ACCIONES_DE_APROBACION.has(transition.accion)) {
    const self = assertNotSelfApproval(actorUsername, autorUsername);
    if (!self.ok) return self;
  }
  if (transition.requiresPublicFlag && publicEnabled !== true) {
    return { ok: false, status: 403, code: 'publicacion_deshabilitada', error: 'La publicación está deshabilitada (KH13_EDITORIAL_PUBLIC_ENABLED=false).' };
  }
  const conc = checkConcurrency(lockVersion, persistedLockVersion);
  if (!conc.ok) return conc;
  return { ok: true, transition, nextEstado: transition.to };
}
```

Añadir a `src/lib/kh13-editorial-core.d.mts`:

```ts
export interface ArticleTransition {
  from: string; to: string; accion: string; capability: string;
  requiresMotivo: boolean; requiresPublicFlag?: boolean;
}
export const ARTICLE_TRANSITIONS: ArticleTransition[];
export function findTransition(estado: string, accion: string): ArticleTransition | null;
export function checkConcurrency(lockVersion: number, persistedLockVersion: number):
  | { ok: true }
  | { ok: false; status: 409; code: 'conflicto_concurrencia'; error: string };
export function assertNotSelfApproval(actorUsername: string, autorUsername: string):
  | { ok: true }
  | { ok: false; status: 403; code: 'autoaprobacion_prohibida'; error: string };
export function validateTransition(input: {
  estado: string; accion: string; actorRoles: string[]; actorUsername: string;
  autorUsername: string; motivo?: string; lockVersion: number;
  persistedLockVersion: number; publicEnabled?: boolean;
}):
  | { ok: true; transition: ArticleTransition; nextEstado: string }
  | { ok: false; status: number; code?: string; error: string };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-workflow-acl.test.mjs`
Expected: PASS (todos los tests).

- [ ] **Step 5: Commit**

```bash
git add src/lib/kh13-editorial-core.mjs src/lib/kh13-editorial-core.d.mts tests/kh13-workflow-acl.test.mjs
git commit -m "feat(kh13): máquina de estados, anti-autoaprobación y concurrencia optimista"
```

---

## Task 6: Creación de borrador/revisión, inmutabilidad y auditoría estricta

**Files:**
- Modify: `src/lib/kh13-editorial-core.mjs`
- Modify: `src/lib/kh13-editorial-core.d.mts`
- Test: `tests/kh13-editorial-core.test.mjs` (ampliar)

**Interfaces:**
- Produces:
  - `ESTADOS_REVISION = ['borrador','en_revision','aprobada','publicada','archivada']`
  - `esRevisionInmutable(revision): boolean` — `true` si `estado==='publicada'` o (`estado==='aprobada'` y `digest` fijado).
  - `buildNuevaRevision({ articuloClave, numero, titulo, resumen, cuerpo, autorUsername }): { ok:true; data } | { ok:false; status; error }` — sanea `cuerpo`, estado `borrador`, `lock_version:0`.
  - `buildEdicionBorrador({ actual, campos, lockVersion }): { ok:true; data; nextLockVersion } | { ok:false; status; code?; error }` — rechaza si `esRevisionInmutable(actual)` o estado ≠ `borrador`; valida concurrencia; re-sanea `cuerpo` si cambia.
  - `buildAuditEntry({ accion, actorUsername, actorRole, clave, estadoAnterior, estadoNuevo, motivo, metadata }): { event_key, recurso_slug, accion, actor_username, actor_role, editorial_role, estado_editorial_anterior, estado_editorial_nuevo, observaciones, metadata_json, ocurrido_at }`.
  - `ACCIONES_AUDIT_ARTICULO: string[]` (los valores nuevos del enum `accion`).
- Consumes: `sanitizeCuerpo`, `computeDigest`, `checkConcurrency` (Tasks 4-5).

- [ ] **Step 1: Write the failing test**

Añadir a `tests/kh13-editorial-core.test.mjs`:

```js
import {
  ESTADOS_REVISION,
  esRevisionInmutable,
  buildNuevaRevision,
  buildEdicionBorrador,
  buildAuditEntry,
  ACCIONES_AUDIT_ARTICULO,
} from '../src/lib/kh13-editorial-core.mjs';

test('inmutabilidad: publicada y aprobada+digest no se editan', () => {
  assert.equal(esRevisionInmutable({ estado: 'publicada' }), true);
  assert.equal(esRevisionInmutable({ estado: 'aprobada', digest: 'abc' }), true);
  assert.equal(esRevisionInmutable({ estado: 'aprobada' }), false);
  assert.equal(esRevisionInmutable({ estado: 'borrador' }), false);
  assert.ok(ESTADOS_REVISION.includes('en_revision'));
});

test('buildNuevaRevision: sanea cuerpo, estado borrador, lock 0', () => {
  const r = buildNuevaRevision({
    articuloClave: 'AY-042', numero: 1, titulo: 'Sembrar café',
    resumen: 'guía', cuerpo: '<p onclick="x()">ok</p><script>bad()</script>',
    autorUsername: 'autor_productor',
  });
  assert.equal(r.ok, true);
  assert.equal(r.data.estado, 'borrador');
  assert.equal(r.data.lock_version, 0);
  assert.equal(r.data.autor, 'autor_productor');
  assert.ok(!/<script/i.test(r.data.cuerpo));
  assert.ok(!/onclick=/i.test(r.data.cuerpo));
});

test('buildEdicionBorrador: rechaza inmutables y conflicto de lock', () => {
  const inm = buildEdicionBorrador({
    actual: { estado: 'publicada', lock_version: 5 },
    campos: { titulo: 'x' }, lockVersion: 5,
  });
  assert.equal(inm.ok, false);
  assert.equal(inm.code, 'revision_inmutable');

  const conflicto = buildEdicionBorrador({
    actual: { estado: 'borrador', lock_version: 5, cuerpo: 'a' },
    campos: { titulo: 'x' }, lockVersion: 4,
  });
  assert.equal(conflicto.ok, false);
  assert.equal(conflicto.code, 'conflicto_concurrencia');

  const okEdit = buildEdicionBorrador({
    actual: { estado: 'borrador', lock_version: 5, cuerpo: 'a' },
    campos: { titulo: 'Nuevo', cuerpo: '<b>b</b>' }, lockVersion: 5,
  });
  assert.equal(okEdit.ok, true);
  assert.equal(okEdit.nextLockVersion, 6);
  assert.equal(okEdit.data.titulo, 'Nuevo');
});

test('buildAuditEntry: append-only con clave como recurso_slug y metadata', () => {
  const e = buildAuditEntry({
    accion: 'aprobacion_articulo', actorUsername: 'revisor',
    actorRole: 'revisor', clave: 'AY-042',
    estadoAnterior: 'en_revision', estadoNuevo: 'aprobada',
    motivo: 'aprobado', metadata: { digest: 'x', numero: 1, lock_version: 2 },
  });
  assert.equal(e.recurso_slug, 'AY-042');
  assert.equal(e.actor_username, 'revisor');
  assert.equal(e.estado_editorial_nuevo, 'aprobada');
  assert.equal(typeof e.event_key, 'string');
  assert.ok(e.event_key.length > 0);
  assert.equal(e.metadata_json.numero, 1);
  assert.ok(ACCIONES_AUDIT_ARTICULO.includes('aprobacion_articulo'));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-editorial-core.test.mjs`
Expected: FAIL — funciones no exportadas.

- [ ] **Step 3: Write minimal implementation**

Añadir a `src/lib/kh13-editorial-core.mjs`:

```js
import { randomUUID } from 'node:crypto';

export const ESTADOS_REVISION = [
  'borrador', 'en_revision', 'aprobada', 'publicada', 'archivada',
];

export const ACCIONES_AUDIT_ARTICULO = [
  'transicion_articulo', 'creacion_articulo', 'creacion_revision',
  'aprobacion_articulo', 'publicacion_articulo',
  'retiro_articulo', 'archivo_articulo',
];

export function esRevisionInmutable(revision) {
  if (!revision) return false;
  const estado = String(revision.estado || '').toLowerCase();
  if (estado === 'publicada') return true;
  if (estado === 'aprobada' && String(revision.digest || '').trim()) return true;
  return false;
}

export function buildNuevaRevision({ articuloClave, numero, titulo, resumen, cuerpo, autorUsername }) {
  if (!String(articuloClave || '').trim()) return { ok: false, status: 400, error: 'articuloClave requerido' };
  if (!String(autorUsername || '').trim()) return { ok: false, status: 400, error: 'autorUsername requerido' };
  const n = Number(numero);
  if (!Number.isInteger(n) || n < 1) return { ok: false, status: 400, error: 'numero debe ser entero >= 1' };
  return {
    ok: true,
    data: {
      numero: n,
      titulo: String(titulo || '').trim(),
      resumen: resumen === undefined ? null : String(resumen),
      cuerpo: sanitizeCuerpo(cuerpo),
      estado: 'borrador',
      es_vigente: false,
      autor: String(autorUsername).trim().toLowerCase(),
      lock_version: 0,
    },
  };
}

export function buildEdicionBorrador({ actual, campos, lockVersion }) {
  if (!actual) return { ok: false, status: 404, error: 'Revisión no encontrada' };
  if (esRevisionInmutable(actual)) {
    return { ok: false, status: 409, code: 'revision_inmutable', error: 'Las revisiones publicadas/aprobadas con digest son inmutables. Crea una revisión nueva.' };
  }
  if (String(actual.estado || '').toLowerCase() !== 'borrador') {
    return { ok: false, status: 409, code: 'solo_borrador_editable', error: 'Solo se editan revisiones en estado borrador.' };
  }
  const conc = checkConcurrency(lockVersion, actual.lock_version);
  if (!conc.ok) return conc;
  const data = {};
  if (campos.titulo !== undefined) data.titulo = String(campos.titulo || '').trim();
  if (campos.resumen !== undefined) data.resumen = campos.resumen === null ? null : String(campos.resumen);
  if (campos.cuerpo !== undefined) data.cuerpo = sanitizeCuerpo(campos.cuerpo);
  if (campos.motivo !== undefined) data.motivo = String(campos.motivo || '');
  data.lock_version = Number(actual.lock_version) + 1;
  return { ok: true, data, nextLockVersion: data.lock_version };
}

export function buildAuditEntry({ accion, actorUsername, actorRole, clave, estadoAnterior, estadoNuevo, motivo, metadata }) {
  const ocurrido = new Date().toISOString();
  return {
    event_key: `kh13:${clave}:${accion}:${ocurrido}:${randomUUID()}`,
    recurso_slug: String(clave || ''),
    accion: String(accion || ''),
    actor_username: String(actorUsername || ''),
    actor_role: String(actorRole || actorUsername || ''),
    editorial_role: String(actorRole || ''),
    estado_editorial_anterior: estadoAnterior === undefined ? null : estadoAnterior,
    estado_editorial_nuevo: estadoNuevo === undefined ? null : estadoNuevo,
    observaciones: motivo ? String(motivo) : null,
    metadata_json: metadata && typeof metadata === 'object' ? metadata : {},
    ocurrido_at: ocurrido,
  };
}
```

Añadir a `src/lib/kh13-editorial-core.d.mts`:

```ts
export const ESTADOS_REVISION: string[];
export const ACCIONES_AUDIT_ARTICULO: string[];
export function esRevisionInmutable(revision: Record<string, any> | null | undefined): boolean;
export function buildNuevaRevision(input: {
  articuloClave: string; numero: number; titulo?: string; resumen?: string | null;
  cuerpo?: string; autorUsername: string;
}): { ok: true; data: Record<string, any> } | { ok: false; status: number; error: string };
export function buildEdicionBorrador(input: {
  actual: Record<string, any> | null; campos: Record<string, any>; lockVersion: number;
}):
  | { ok: true; data: Record<string, any>; nextLockVersion: number }
  | { ok: false; status: number; code?: string; error: string };
export function buildAuditEntry(input: {
  accion: string; actorUsername: string; actorRole?: string; clave: string;
  estadoAnterior?: string | null; estadoNuevo?: string | null;
  motivo?: string | null; metadata?: Record<string, any>;
}): Record<string, any>;
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-editorial-core.test.mjs`
Expected: PASS (todos los tests de core).

- [ ] **Step 5: Commit**

```bash
git add src/lib/kh13-editorial-core.mjs src/lib/kh13-editorial-core.d.mts tests/kh13-editorial-core.test.mjs
git commit -m "feat(kh13): creación/edición de revisiones, inmutabilidad y auditoría estricta"
```

---


## Task 7: Colección Strapi `articulo-editorial` (identidad/taxonomía)

**Files:**
- Create: `strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json`
- Create: `strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts`
- Create: `strapi/src/api/articulo-editorial/controllers/articulo-editorial.ts`
- Create: `strapi/src/api/articulo-editorial/services/articulo-editorial.ts`
- Create: `strapi/src/api/articulo-editorial/routes/articulo-editorial.ts`

**Interfaces:**
- Produces: content-type `api::articulo-editorial.articulo-editorial`, `collectionName: articulos_editoriales`, atributos según spec §2.1 (`clave` unique, `familia` enum, `idioma`, `slug` uid, `titulo`, `alias_json`, `audiencia`, `contexto_json`, `propietario`, `estado_documento`, `revisiones` oneToMany, `revision_vigente`). `draftAndPublish:false`.
- Consumes: `revision-articulo` (Task 8) como target de la relación `revisiones`.

- [ ] **Step 1: Crear el schema**

`strapi/src/api/articulo-editorial/content-types/articulo-editorial/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "articulos_editoriales",
  "info": {
    "singularName": "articulo-editorial",
    "pluralName": "articulos-editoriales",
    "displayName": "Artículo Editorial",
    "description": "Identidad y taxonomía de un documento editorial (KH-13.1). Versionado en revision-articulo."
  },
  "options": { "draftAndPublish": false },
  "attributes": {
    "clave": { "type": "string", "required": true, "unique": true },
    "familia": {
      "type": "enumeration",
      "enum": ["ayuda", "institucional", "glosario", "politica", "novedad"],
      "required": true
    },
    "idioma": { "type": "string", "default": "es" },
    "slug": { "type": "uid", "targetField": "titulo", "required": true },
    "titulo": { "type": "string", "required": true },
    "alias_json": { "type": "json" },
    "audiencia": { "type": "string" },
    "contexto_json": { "type": "json" },
    "propietario": { "type": "string" },
    "estado_documento": {
      "type": "enumeration",
      "enum": ["activo", "archivado"],
      "default": "activo"
    },
    "revisiones": {
      "type": "relation",
      "relation": "oneToMany",
      "target": "api::revision-articulo.revision-articulo",
      "mappedBy": "articulo"
    },
    "revision_vigente": {
      "type": "relation",
      "relation": "oneToOne",
      "target": "api::revision-articulo.revision-articulo"
    }
  }
}
```

- [ ] **Step 2: Crear el lifecycle (invariantes de identidad)**

`strapi/src/api/articulo-editorial/content-types/articulo-editorial/lifecycles.ts`:

```ts
import { throwValidation } from '../../../../utils/kh-lifecycles';

const UID = 'api::articulo-editorial.articulo-editorial';
const CLAVE_RE = /^([A-Z]{2,3})-(\d{3})$/;
const PREFIJO_POR_FAMILIA: Record<string, string> = {
  ayuda: 'AY', institucional: 'INS', glosario: 'GLO', politica: 'CF', novedad: 'NV',
};

export default {
  async beforeCreate(event: any) {
    const data = event.params?.data || {};
    const clave = String(data.clave || '').trim().toUpperCase();
    const familia = String(data.familia || '').trim().toLowerCase();
    if (!CLAVE_RE.test(clave)) throwValidation(`clave inválida ("${clave}"). Usa PREFIJO-NNN.`);
    if (PREFIJO_POR_FAMILIA[familia] && !clave.startsWith(`${PREFIJO_POR_FAMILIA[familia]}-`)) {
      throwValidation(`La clave "${clave}" no corresponde a la familia "${familia}".`);
    }
    data.clave = clave;
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    // clave es inmutable tras la creación.
    if ('clave' in data) {
      const current = await strapi.db.query(UID).findOne({ where: event.params.where, select: ['clave'] });
      if (current && String(data.clave).trim().toUpperCase() !== String(current.clave).toUpperCase()) {
        throwValidation('La clave editorial es inmutable.');
      }
    }
  },
};
```

- [ ] **Step 3: Crear controllers/services/routes (factories)**

`controllers/articulo-editorial.ts`:

```ts
import { factories } from '@strapi/strapi';
export default factories.createCoreController('api::articulo-editorial.articulo-editorial');
```

`services/articulo-editorial.ts`:

```ts
import { factories } from '@strapi/strapi';
export default factories.createCoreService('api::articulo-editorial.articulo-editorial');
```

`routes/articulo-editorial.ts`:

```ts
import { factories } from '@strapi/strapi';
export default factories.createCoreRouter('api::articulo-editorial.articulo-editorial');
```

- [ ] **Step 4: Validar que Strapi levanta con el nuevo content-type**

Run: `cd strapi && npm run build && cd ..`
Expected: build sin errores de esquema (relación resuelta contra `revision-articulo`, que se crea en Task 8; si se ejecuta antes que Task 8, hacer Task 8 primero y volver). Nota: Tasks 7 y 8 deben commitearse juntos para que la relación bilateral resuelva.

- [ ] **Step 5: Commit**

```bash
git add strapi/src/api/articulo-editorial
git commit -m "feat(kh13): colección Strapi articulo-editorial (identidad y taxonomía)"
```

---

## Task 8: Colección Strapi `revision-articulo` (inmutable)

**Files:**
- Create: `strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json`
- Create: `strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts`
- Create: `strapi/src/api/revision-articulo/controllers/revision-articulo.ts`
- Create: `strapi/src/api/revision-articulo/services/revision-articulo.ts`
- Create: `strapi/src/api/revision-articulo/routes/revision-articulo.ts`

**Interfaces:**
- Produces: content-type `api::revision-articulo.revision-articulo`, `collectionName: revisiones_articulo`, atributos según spec §2.2 (`articulo` manyToOne, `numero`, `titulo`, `resumen`, `cuerpo` richtext, `fuentes_json`, `estado` enum, `es_vigente`, `digest`, `aprobador`, `autor`, `publicada_at`, `motivo`, `lock_version`). `draftAndPublish:false`.
- Consumes: `articulo-editorial` (Task 7).

- [ ] **Step 1: Crear el schema**

`strapi/src/api/revision-articulo/content-types/revision-articulo/schema.json`:

```json
{
  "kind": "collectionType",
  "collectionName": "revisiones_articulo",
  "info": {
    "singularName": "revision-articulo",
    "pluralName": "revisiones-articulo",
    "displayName": "Revisión de Artículo",
    "description": "Revisión inmutable de un artículo editorial con única vigente (KH-13.1). Refleja version-recurso."
  },
  "options": { "draftAndPublish": false },
  "attributes": {
    "articulo": {
      "type": "relation",
      "relation": "manyToOne",
      "target": "api::articulo-editorial.articulo-editorial",
      "inversedBy": "revisiones"
    },
    "articulo_document_id": { "type": "string" },
    "numero": { "type": "integer", "required": true },
    "titulo": { "type": "string" },
    "resumen": { "type": "text" },
    "cuerpo": { "type": "richtext", "required": true },
    "fuentes_json": { "type": "json" },
    "estado": {
      "type": "enumeration",
      "enum": ["borrador", "en_revision", "aprobada", "publicada", "archivada"],
      "default": "borrador"
    },
    "es_vigente": { "type": "boolean", "default": false },
    "digest": { "type": "string" },
    "aprobador": { "type": "string" },
    "autor": { "type": "string", "required": true },
    "publicada_at": { "type": "datetime" },
    "motivo": { "type": "text" },
    "lock_version": { "type": "integer", "default": 0 }
  }
}
```

- [ ] **Step 2: Crear el lifecycle (inmutabilidad + única vigente)**

`strapi/src/api/revision-articulo/content-types/revision-articulo/lifecycles.ts`:

```ts
import { throwValidation } from '../../../../utils/kh-lifecycles';

const UID = 'api::revision-articulo.revision-articulo';

async function loadCurrent(event: any) {
  if (!event.params?.where) return null;
  return strapi.db.query(UID).findOne({ where: event.params.where });
}

function isInmutable(row: any) {
  if (!row) return false;
  const estado = String(row.estado || '').toLowerCase();
  if (estado === 'publicada') return true;
  if (estado === 'aprobada' && String(row.digest || '').trim()) return true;
  return false;
}

export default {
  async beforeCreate(event: any) {
    const data = event.params?.data || {};
    if (!String(data.autor || '').trim()) throwValidation('revision-articulo requiere autor.');
    // única vigente por artículo
    if (Boolean(data.es_vigente) && data.articulo_document_id) {
      const otras = await strapi.db.query(UID).findMany({
        where: { articulo_document_id: data.articulo_document_id, es_vigente: true },
        select: ['id'], limit: 1,
      });
      if (otras.length) throwValidation('Ya existe una revisión vigente para este artículo.');
    }
  },
  async beforeUpdate(event: any) {
    const data = event.params?.data || {};
    const current = await loadCurrent(event);
    // Inmutabilidad estricta: no se editan publicadas ni aprobadas con digest.
    if (isInmutable(current)) {
      const mut = Object.keys(data).some((k) => !['es_vigente', 'estado', 'lock_version'].includes(k));
      if (mut) throwValidation('Las revisiones publicadas/aprobadas con digest son inmutables.');
    }
    // única vigente por artículo
    if (data.es_vigente === true && data.articulo_document_id) {
      const otras = await strapi.db.query(UID).findMany({
        where: { articulo_document_id: data.articulo_document_id, es_vigente: true },
        select: ['id', 'documentId'], limit: 2,
      });
      const conflicto = otras.find((r: any) => !current || r.documentId !== current.documentId);
      if (conflicto) throwValidation('Ya existe una revisión vigente para este artículo.');
    }
  },
};
```

- [ ] **Step 3: Crear controllers/services/routes (factories)**

Mismo patrón que Task 7 con UID `api::revision-articulo.revision-articulo`:

`controllers/revision-articulo.ts`:
```ts
import { factories } from '@strapi/strapi';
export default factories.createCoreController('api::revision-articulo.revision-articulo');
```
`services/revision-articulo.ts`:
```ts
import { factories } from '@strapi/strapi';
export default factories.createCoreService('api::revision-articulo.revision-articulo');
```
`routes/revision-articulo.ts`:
```ts
import { factories } from '@strapi/strapi';
export default factories.createCoreRouter('api::revision-articulo.revision-articulo');
```

- [ ] **Step 4: Build de Strapi con ambas colecciones**

Run: `cd strapi && npm run build && cd ..`
Expected: build OK; relación bilateral `articulo-editorial.revisiones` ↔ `revision-articulo.articulo` resuelta.

- [ ] **Step 5: Commit**

```bash
git add strapi/src/api/revision-articulo
git commit -m "feat(kh13): colección Strapi revision-articulo (inmutable, única vigente)"
```

---

## Task 9: Extensión aditiva de `registro-editorial` + acción `promover-vigente` de artículo

**Files:**
- Modify: `strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json:36-56` (enum `accion`)
- Create: `strapi/src/api/revision-articulo/controllers/revision-articulo.ts` (ampliar con `promoverVigenteArticulo`)
- Create: `strapi/src/api/revision-articulo/routes/custom-revision-articulo.ts`

**Interfaces:**
- Produces: enum `accion` de `registro-editorial` ampliado **aditivamente** con `ACCIONES_AUDIT_ARTICULO` (Task 6). Ruta `POST /revisiones-articulo/promover-vigente` manejada por `revision-articulo.promoverVigenteArticulo`, que marca `es_vigente=true` en la revisión publicada y archiva la vigente anterior (transacción con `FOR UPDATE`).
- Consumes: `ACCIONES_AUDIT_ARTICULO` (Task 6); patrón de `version-recurso` `promoverVigente`.

- [ ] **Step 1: Extender el enum `accion` (solo añadir, sin tocar existentes)**

En `strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json`, dentro del array `enum` de `accion`, **añadir al final** (tras `"moderacion_comunidad"`):

```json
        "moderacion_comunidad",
        "transicion_articulo",
        "creacion_articulo",
        "creacion_revision",
        "aprobacion_articulo",
        "publicacion_articulo",
        "retiro_articulo",
        "archivo_articulo"
```

NO eliminar ni renombrar valores existentes.

- [ ] **Step 2: Añadir la acción de proyección atómica al controller**

Reescribir `strapi/src/api/revision-articulo/controllers/revision-articulo.ts`:

```ts
import { factories } from '@strapi/strapi';

const UID: any = 'api::revision-articulo.revision-articulo';

export default factories.createCoreController(UID, ({ strapi }) => ({
  /**
   * Promueve atómicamente la revisión publicada como única vigente y archiva la
   * vigente anterior. Transacción PostgreSQL con FOR UPDATE (nunca 0 ni 2 vigentes).
   */
  async promoverVigenteArticulo(ctx) {
    const body = (ctx.request.body || {}) as Record<string, any>;
    const articuloDocumentId = String(body.articuloDocumentId || '').trim();
    const revisionDocumentId = String(body.revisionDocumentId || '').trim();
    if (!articuloDocumentId || !revisionDocumentId) {
      ctx.status = 400;
      ctx.body = { ok: false, error: 'articuloDocumentId y revisionDocumentId son obligatorios' };
      return;
    }
    const knex = strapi?.db?.connection;
    if (!knex) {
      ctx.status = 500;
      ctx.body = { ok: false, error: 'Conexión de base de datos no disponible' };
      return;
    }
    try {
      const result = await knex.transaction(async (trx: any) => {
        const rows = await trx('revisiones_articulo')
          .select('id', 'document_id', 'estado', 'es_vigente')
          .where({ articulo_document_id: articuloDocumentId })
          .forUpdate();
        const target = rows.find((r: any) => r.document_id === revisionDocumentId);
        if (!target) return { status: 404, body: { ok: false, error: 'Revisión no encontrada' } };
        if (String(target.estado) !== 'publicada') {
          return { status: 409, body: { ok: false, error: 'Solo una revisión publicada puede ser vigente' } };
        }
        await trx('revisiones_articulo')
          .update({ es_vigente: false, estado: 'archivada' })
          .where({ articulo_document_id: articuloDocumentId, es_vigente: true })
          .whereNot({ document_id: revisionDocumentId });
        await trx('revisiones_articulo')
          .update({ es_vigente: true })
          .where({ document_id: revisionDocumentId });
        return { status: 200, body: { ok: true, documentId: revisionDocumentId } };
      });
      ctx.status = result.status;
      ctx.body = result.body;
    } catch (err: any) {
      ctx.status = 500;
      ctx.body = { ok: false, error: err?.message || 'Error promoviendo revisión vigente' };
    }
  },
}));
```

- [ ] **Step 3: Registrar la ruta custom**

`strapi/src/api/revision-articulo/routes/custom-revision-articulo.ts`:

```ts
export default {
  routes: [
    {
      method: 'POST',
      path: '/revisiones-articulo/promover-vigente',
      handler: 'api::revision-articulo.revision-articulo.promoverVigenteArticulo',
    },
  ],
};
```

- [ ] **Step 4: Build de Strapi**

Run: `cd strapi && npm run build && cd ..`
Expected: build OK; enum ampliado y ruta custom registrada.

- [ ] **Step 5: Commit**

```bash
git add strapi/src/api/registro-editorial/content-types/registro-editorial/schema.json strapi/src/api/revision-articulo
git commit -m "feat(kh13): enum aditivo de auditoría + promoción atómica de revisión vigente"
```

---

## Task 10: Helper de autorización `assertArticleCapability` (KH-13.7.01)

**Files:**
- Create: `src/lib/editorial-auth.ts`
- Test: `tests/kh13-workflow-acl.test.mjs` (ampliar)

**Interfaces:**
- Produces:
  - `assertArticleCapability(session: OperatorSession, capability: string): Response | null` — `null` si permitido; si no, respuesta 403 con `{ ok:false, code:'editorial_role_forbidden', error }`. Usa `normalizeEditorialRoles(session)` + `hasArticleCapability`.
  - Reexporta `requireOperator` y `opJson` desde `operacion-recursos-auth` para que los endpoints editoriales tengan una sola fuente de imports.
- Consumes: `OperatorSession` (`src/lib/auth.ts`), `hasArticleCapability` (Task 3), `opJson` (`operacion-recursos-auth.ts`).

- [ ] **Step 1: Write the failing test**

Añadir a `tests/kh13-workflow-acl.test.mjs`:

```js
test('assertArticleCapability: deniega por defecto y permite con rol correcto', async () => {
  // Import dinámico porque el helper es .ts; se ejercita vía el build/registro del repo.
  // Aquí validamos la lógica subyacente que el helper delega:
  const { hasArticleCapability, ARTICLE_CAPABILITIES } = await import('../src/lib/kh13-editorial-core.mjs');
  const { normalizeEditorialRoles } = await import('../src/lib/kh-governance-core.mjs');

  const sessionAutor = { role: 'operador', editorialRoles: ['autor_productor'] };
  const sessionRevisor = { role: 'revisor', editorialRoles: ['revisor'] };

  const rolesAutor = normalizeEditorialRoles(sessionAutor);
  const rolesRevisor = normalizeEditorialRoles(sessionRevisor);

  assert.equal(hasArticleCapability(rolesAutor, ARTICLE_CAPABILITIES.CREATE_DRAFT), true);
  assert.equal(hasArticleCapability(rolesAutor, ARTICLE_CAPABILITIES.APPROVE), false);
  assert.equal(hasArticleCapability(rolesRevisor, ARTICLE_CAPABILITIES.APPROVE), true);
});
```

- [ ] **Step 2: Run test to verify it fails/passes según estado**

Run: `node --test tests/kh13-workflow-acl.test.mjs`
Expected: PASS (el test ejercita la lógica ya implementada en Tasks 3 y 1). Si falla, revisar que `normalizeEditorialRoles` acepte `editorialRoles`.

- [ ] **Step 3: Write the helper**

Crear `src/lib/editorial-auth.ts`:

```ts
import type { OperatorSession } from './auth';
import { normalizeEditorialRoles } from './kh-governance-core.mjs';
import { hasArticleCapability } from './kh13-editorial-core.mjs';
import { opJson } from './operacion-recursos-auth';

export { opJson, requireOperator } from './operacion-recursos-auth';

export function assertArticleCapability(
  session: OperatorSession,
  capability: string,
): Response | null {
  const roles = normalizeEditorialRoles(session);
  if (hasArticleCapability(roles, capability)) {
    return null;
  }
  return opJson(
    {
      ok: false,
      code: 'editorial_role_forbidden',
      error: `Tu rol editorial (${roles.join(', ') || session.role}) no tiene permiso (${capability}).`,
    },
    403,
  );
}
```

- [ ] **Step 4: Typecheck**

Run: `npx tsc --noEmit -p tsconfig.json` (o el script de typecheck del repo si existe; si no, `npm run build`)
Expected: sin errores de tipos en `editorial-auth.ts`.

- [ ] **Step 5: Commit**

```bash
git add src/lib/editorial-auth.ts tests/kh13-workflow-acl.test.mjs
git commit -m "feat(kh13): helper assertArticleCapability con denegación por defecto"
```

---

## Task 11: Endpoints Studio de artículos y revisiones

**Files:**
- Create: `src/pages/api/operacion/editorial/articulos.ts` (GET listar, POST crear borrador)
- Create: `src/pages/api/operacion/editorial/articulos/[clave].ts` (GET detalle privado)
- Create: `src/pages/api/operacion/editorial/articulos/[clave]/revisiones.ts` (POST nueva revisión)
- Create: `src/pages/api/operacion/editorial/revisiones/[id].ts` (PUT editar borrador)
- Create: `src/pages/api/operacion/editorial/revisiones/[id]/transicion.ts` (POST transición)

**Interfaces:**
- Consumes: `requireOperator`, `opJson`, `assertArticleCapability` (Task 10); `strapiFetch/strapiFetchOne/strapiCreate/strapiUpdate/strapiAction` (`src/lib/strapi.ts`); funciones del core (Tasks 2-6).
- Produces: rutas HTTP que devuelven el envelope del repo. Nombres de endpoint Strapi: `articulos-editoriales`, `revisiones-articulo`, `registros-editoriales`.

> **Nota de testing:** estos endpoints son BFF delgados sobre el core ya probado y sobre Strapi. La lógica de decisión (ACL, transiciones, concurrencia, inmutabilidad) está cubierta por Tasks 3-6. La verificación de este task es de integración: `astro build` + smoke manual/staging. No se duplican pruebas unitarias del core aquí.

- [ ] **Step 1: `articulos.ts` (GET listar + POST crear borrador)**

```ts
import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../lib/kh13-editorial-core.mjs';
import { validarClaveEditorial, normalizarAudiencia } from '../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiCreate, strapiFetch } from '../../../../lib/strapi';

export const GET: APIRoute = async ({ request, url }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  try {
    const familia = url.searchParams.get('familia') || undefined;
    const res = await strapiFetch('articulos-editoriales', {
      filters: familia ? { familia } : undefined,
      pagination: { pageSize: Number(url.searchParams.get('pageSize') || 50) },
      sort: 'clave:asc',
    });
    return opJson({ ok: true, data: res.data, meta: res.meta });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error listando artículos' }, 500);
  }
};

export const POST: APIRoute = async ({ request }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  const clave = String(body.clave || '').trim().toUpperCase();
  const familia = String(body.familia || '').trim().toLowerCase();
  const v = validarClaveEditorial(clave, familia);
  if (!v.ok) return opJson({ ok: false, error: v.error }, 400);
  try {
    const created = await strapiCreate('articulos-editoriales', {
      clave: v.clave, familia: v.familia, idioma: body.idioma || 'es',
      titulo: String(body.titulo || '').trim(), slug: body.slug || undefined,
      alias_json: body.alias_json || null,
      audiencia: normalizarAudiencia(body.audiencia).join(', ') || null,
      contexto_json: body.contexto_json || null,
      propietario: auth.session.username, estado_documento: 'activo',
    });
    return opJson({ ok: true, data: created.data }, 201);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error creando artículo' }, 500);
  }
};
```

- [ ] **Step 2: `articulos/[clave].ts` (GET detalle privado con revisiones)**

```ts
import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES } from '../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

export const GET: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  const clave = String(params.clave || '').trim().toUpperCase();
  try {
    const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
    const art: any = arts.data?.[0];
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    const revs = await strapiFetch('revisiones-articulo', {
      filters: { articulo_document_id: art.documentId }, sort: 'numero:desc',
    });
    return opJson({ ok: true, data: { ...art, revisiones: revs.data } });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error cargando artículo' }, 500);
  }
};
```

- [ ] **Step 3: `articulos/[clave]/revisiones.ts` (POST nueva revisión)**

```ts
import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, buildNuevaRevision, buildAuditEntry } from '../../../../../../lib/kh13-editorial-core.mjs';
import { strapiCreate, strapiFetch } from '../../../../../../lib/strapi';

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.CREATE_DRAFT);
  if (denied) return denied;
  const clave = String(params.clave || '').trim().toUpperCase();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  try {
    const arts = await strapiFetch('articulos-editoriales', { filters: { clave } });
    const art: any = arts.data?.[0];
    if (!art) return opJson({ ok: false, error: 'Artículo no encontrado' }, 404);
    const existentes = await strapiFetch('revisiones-articulo', { filters: { articulo_document_id: art.documentId } });
    const numero = (existentes.data?.length || 0) + 1;
    const built = buildNuevaRevision({
      articuloClave: clave, numero, titulo: body.titulo || art.titulo,
      resumen: body.resumen, cuerpo: body.cuerpo, autorUsername: auth.session.username,
    });
    if (!built.ok) return opJson({ ok: false, error: built.error }, built.status);
    const created = await strapiCreate('revisiones-articulo', {
      ...built.data, articulo: art.documentId, articulo_document_id: art.documentId,
      fuentes_json: body.fuentes_json || null,
    });
    await strapiCreate('registros-editoriales', buildAuditEntry({
      accion: 'creacion_revision', actorUsername: auth.session.username,
      actorRole: auth.session.role, clave, estadoAnterior: null, estadoNuevo: 'borrador',
      motivo: body.motivo || null, metadata: { numero, lock_version: 0 },
    }));
    return opJson({ ok: true, data: created.data }, 201);
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error creando revisión' }, 500);
  }
};
```

- [ ] **Step 4: `revisiones/[id].ts` (PUT editar borrador)**

```ts
import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../lib/editorial-auth';
import { ARTICLE_CAPABILITIES, buildEdicionBorrador } from '../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetchOne, strapiUpdate } from '../../../../../lib/strapi';

export const PUT: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.EDIT_DRAFT);
  if (denied) return denied;
  const id = String(params.id || '').trim();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  try {
    const actual = (await strapiFetchOne('revisiones-articulo', id)).data as any;
    const r = buildEdicionBorrador({ actual, campos: body, lockVersion: Number(body.lock_version) });
    if (!r.ok) return opJson({ ok: false, error: r.error, ...(r.code ? { code: r.code } : {}) }, r.status);
    const updated = await strapiUpdate('revisiones-articulo', id, r.data);
    return opJson({ ok: true, data: updated.data });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error editando revisión' }, 500);
  }
};
```

- [ ] **Step 5: `revisiones/[id]/transicion.ts` (POST transición con auditoría estricta)**

```ts
import type { APIRoute } from 'astro';
import { assertArticleCapability, opJson, requireOperator } from '../../../../../../lib/editorial-auth';
import {
  ARTICLE_CAPABILITIES, validateTransition, computeDigest, buildAuditEntry,
} from '../../../../../../lib/kh13-editorial-core.mjs';
import { strapiFetchOne, strapiUpdate, strapiCreate, strapiAction } from '../../../../../../lib/strapi';

const AUDIT_POR_ACCION: Record<string, string> = {
  APPROVE: 'aprobacion_articulo',
  PUBLISH: 'publicacion_articulo',
  ARCHIVE: 'archivo_articulo',
};

export const POST: APIRoute = async ({ request, params }) => {
  const auth = await requireOperator(request);
  if (!auth.ok) return auth.response;
  const denied = assertArticleCapability(auth.session, ARTICLE_CAPABILITIES.VIEW_PRIVATE);
  if (denied) return denied;
  const id = String(params.id || '').trim();
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return opJson({ ok: false, error: 'JSON inválido' }, 400); }
  const accion = String(body.accion || '').trim().toUpperCase();
  const motivo = body.motivo ? String(body.motivo) : '';
  const publicEnabled = process.env.KH13_EDITORIAL_PUBLIC_ENABLED === 'true';
  try {
    const rev: any = (await strapiFetchOne('revisiones-articulo', id)).data;
    const v = validateTransition({
      estado: rev.estado, accion,
      actorRoles: auth.session.editorialRoles || [], actorUsername: auth.session.username,
      autorUsername: rev.autor, motivo,
      lockVersion: Number(body.lock_version), persistedLockVersion: Number(rev.lock_version),
      publicEnabled,
    });
    if (!v.ok) return opJson({ ok: false, error: v.error, ...(v.code ? { code: v.code } : {}) }, v.status);

    const patch: Record<string, any> = {
      estado: v.nextEstado,
      motivo,
      lock_version: Number(rev.lock_version) + 1,
    };
    // Al aprobar se fija el digest; al publicar se marca aprobador/fecha.
    if (accion === 'APPROVE') patch.digest = computeDigest(rev.cuerpo);
    if (accion === 'PUBLISH') {
      patch.aprobador = auth.session.username;
      patch.publicada_at = new Date().toISOString();
    }
    const updated = await strapiUpdate('revisiones-articulo', id, patch);

    // Auditoría estricta: si falla, se revierte la transición.
    try {
      await strapiCreate('registros-editoriales', buildAuditEntry({
        accion: AUDIT_POR_ACCION[accion] || 'transicion_articulo',
        actorUsername: auth.session.username, actorRole: auth.session.role,
        clave: rev.articulo_document_id ? String(rev.clave || rev.articulo_document_id) : '',
        estadoAnterior: rev.estado, estadoNuevo: v.nextEstado, motivo,
        metadata: { numero: rev.numero, lock_version: patch.lock_version, digest: patch.digest || rev.digest || null },
      }));
    } catch (auditErr) {
      await strapiUpdate('revisiones-articulo', id, { estado: rev.estado, lock_version: Number(rev.lock_version) })
        .catch(() => {});
      return opJson({ ok: false, error: 'Fallo la auditoría; transición revertida' }, 500);
    }

    // Al publicar, promover como única vigente.
    if (accion === 'PUBLISH' && rev.articulo_document_id) {
      await strapiAction('revisiones-articulo/promover-vigente', 'POST', {
        articuloDocumentId: rev.articulo_document_id, revisionDocumentId: (updated.data as any).documentId,
      }).catch(() => {});
    }
    return opJson({ ok: true, data: updated.data });
  } catch (err: any) {
    return opJson({ ok: false, error: err?.message || 'Error en la transición' }, 500);
  }
};
```

- [ ] **Step 6: Build de Astro**

Run: `npm run build`
Expected: build OK; rutas compiladas sin errores de tipos.

- [ ] **Step 7: Commit**

```bash
git add src/pages/api/operacion/editorial
git commit -m "feat(kh13): endpoints Studio de artículos, revisiones y transiciones"
```

---


## Task 12: Proyección pública gated por flag (KH-13.1.03)

**Files:**
- Modify: `src/lib/kh13-editorial-core.mjs` (añadir helper de gate)
- Modify: `src/lib/kh13-editorial-core.d.mts`
- Create: `src/pages/api/public/articulos/[familia]/[slug].ts`
- Test: `tests/kh13-proyeccion-publica.test.mjs`

**Interfaces:**
- Produces:
  - `proyeccionPermitida({ publicEnabled, revision }): { ok:true; revision } | { ok:false; status:404; code:string }` — permite solo si `publicEnabled===true` y `revision.estado==='publicada'` y `revision.es_vigente===true`; si no, 404 (sin revelar existencia).
- Consumes: nada nuevo.

> El lector público **nunca** lista borradores ni filtra por búsqueda; solo resuelve una revisión publicada+vigente por familia+slug, y solo con el flag activo. Borradores/privados no accesibles por ID/filtro/búsqueda (spec §5.4, §11 R2).

- [ ] **Step 1: Write the failing test**

Crear `tests/kh13-proyeccion-publica.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { proyeccionPermitida } from '../src/lib/kh13-editorial-core.mjs';

test('flag off → 404 aunque exista revisión publicada', () => {
  const r = proyeccionPermitida({
    publicEnabled: false,
    revision: { estado: 'publicada', es_vigente: true },
  });
  assert.equal(r.ok, false);
  assert.equal(r.status, 404);
  assert.equal(r.code, 'no_encontrado');
});

test('flag on → solo publicada y vigente', () => {
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'publicada', es_vigente: true } }).ok, true);
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'borrador', es_vigente: false } }).ok, false);
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: { estado: 'publicada', es_vigente: false } }).ok, false);
  assert.equal(proyeccionPermitida({ publicEnabled: true, revision: null }).ok, false);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-proyeccion-publica.test.mjs`
Expected: FAIL — `proyeccionPermitida` no exportado.

- [ ] **Step 3: Write minimal implementation**

Añadir a `src/lib/kh13-editorial-core.mjs`:

```js
export function proyeccionPermitida({ publicEnabled, revision }) {
  if (publicEnabled !== true) return { ok: false, status: 404, code: 'no_encontrado' };
  if (!revision) return { ok: false, status: 404, code: 'no_encontrado' };
  if (String(revision.estado || '').toLowerCase() !== 'publicada') return { ok: false, status: 404, code: 'no_encontrado' };
  if (revision.es_vigente !== true) return { ok: false, status: 404, code: 'no_encontrado' };
  return { ok: true, revision };
}
```

Añadir a `src/lib/kh13-editorial-core.d.mts`:

```ts
export function proyeccionPermitida(input: {
  publicEnabled: boolean; revision: Record<string, any> | null;
}): { ok: true; revision: Record<string, any> } | { ok: false; status: 404; code: string };
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-proyeccion-publica.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 5: Crear el endpoint lector**

`src/pages/api/public/articulos/[familia]/[slug].ts`:

```ts
import type { APIRoute } from 'astro';
import { proyeccionPermitida } from '../../../../../lib/kh13-editorial-core.mjs';
import { validarSlugEditorial, canonicalUrl } from '../../../../../lib/kh13-editorial-taxonomia.mjs';
import { strapiFetch } from '../../../../../lib/strapi';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ params }) => {
  const familia = String(params.familia || '').trim().toLowerCase();
  const slug = String(params.slug || '').trim().toLowerCase();
  const sv = validarSlugEditorial(slug);
  if (!sv.ok) return json({ ok: false, error: 'no_encontrado' }, 404);
  const publicEnabled = process.env.KH13_EDITORIAL_PUBLIC_ENABLED === 'true';
  try {
    // Búsqueda acotada: solo la revisión vigente y publicada de ESTA familia+slug.
    const res = await strapiFetch('revisiones-articulo', {
      filters: { estado: 'publicada', es_vigente: true, articulo: { familia, slug } },
      populate: ['articulo'], pagination: { pageSize: 1 },
    });
    const revision: any = res.data?.[0] || null;
    const gate = proyeccionPermitida({ publicEnabled, revision });
    if (!gate.ok) return json({ ok: false, error: 'no_encontrado' }, 404);
    const art = revision.articulo || {};
    return json({
      ok: true,
      data: {
        clave: art.clave, familia, slug, titulo: revision.titulo || art.titulo,
        resumen: revision.resumen || null, cuerpo: revision.cuerpo,
        digest: revision.digest || null, numero: revision.numero,
        canonical: canonicalUrl({ familia, slug }),
      },
    });
  } catch {
    // Nunca se filtra información de borradores/privados ante error.
    return json({ ok: false, error: 'no_encontrado' }, 404);
  }
};
```

- [ ] **Step 6: Build de Astro**

Run: `npm run build`
Expected: build OK; ruta pública compilada.

- [ ] **Step 7: Commit**

```bash
git add src/lib/kh13-editorial-core.mjs src/lib/kh13-editorial-core.d.mts src/pages/api/public/articulos tests/kh13-proyeccion-publica.test.mjs
git commit -m "feat(kh13): lector público gated por flag (solo publicada+vigente)"
```

---

## Task 13: Componentes compartidos de artículo (KH-13.1.04)

**Files:**
- Create: `src/components/editorial/ArticleView.astro`
- Create: `src/components/editorial/ArticleCard.astro`
- Create: `src/components/editorial/RevisionBadge.astro`

**Interfaces:**
- Consumes: primitivas existentes `src/components/ui/` (Container, StatusBadge, Icon) y `PortalLayout` (facade). No introduce frameworks cliente (ADR de congelación de runtime).
- Produces: componentes de presentación puros (props tipadas) reutilizables por Studio y por el lector.

- [ ] **Step 1: `RevisionBadge.astro`**

```astro
---
interface Props { estado: string; vigente?: boolean; }
const ESTILOS: Record<string, string> = {
  borrador: 'bg-neutral-100 text-neutral-700',
  en_revision: 'bg-amber-100 text-amber-800',
  aprobada: 'bg-emerald-100 text-emerald-800',
  publicada: 'bg-sky-100 text-sky-800',
  archivada: 'bg-neutral-200 text-neutral-600',
};
const { estado, vigente = false } = Astro.props;
const etiqueta = String(estado || '').replace(/_/g, ' ');
---
<span class={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs ${ESTILOS[estado] || 'bg-neutral-100 text-neutral-700'}`}>
  {vigente ? `vigente · ${etiqueta}` : etiqueta}
</span>
```

- [ ] **Step 2: `ArticleCard.astro`**

```astro
---
import { canonicalUrl } from '../../lib/kh13-editorial-taxonomia.mjs';
interface Props { clave: string; familia: string; slug: string; titulo: string; resumen?: string | null; }
const { clave, familia, slug, titulo, resumen } = Astro.props;
const href = canonicalUrl({ familia, slug });
---
<article class="rounded-lg border border-neutral-200 p-4">
  <h3 class="font-semibold"><a href={href} class="hover:underline">{titulo}</a></h3>
  <p class="text-xs text-neutral-500">{clave} · {familia}</p>
  {resumen && <p class="mt-2 text-sm text-neutral-700">{resumen}</p>}
</article>
```

- [ ] **Step 3: `ArticleView.astro`**

```astro
---
import RevisionBadge from './RevisionBadge.astro';
interface Props {
  titulo: string; cuerpo: string; clave?: string; familia?: string;
  estado?: string; vigente?: boolean; numero?: number;
}
const { titulo, cuerpo, clave, familia, estado = 'publicada', vigente = false, numero } = Astro.props;
---
<article class="prose max-w-none">
  <header class="mb-4">
    <h1 class="text-2xl font-bold">{titulo}</h1>
    <div class="mt-1 flex items-center gap-2 text-sm text-neutral-500">
      {clave && <span>{clave}</span>}
      {familia && <span>· {familia}</span>}
      {numero && <span>· rev. {numero}</span>}
      <RevisionBadge estado={estado} vigente={vigente} />
    </div>
  </header>
  <!-- cuerpo ya saneado en el core; se renderiza como HTML de confianza editorial -->
  <div set:html={cuerpo}></div>
</article>
```

- [ ] **Step 4: Build de Astro**

Run: `npm run build`
Expected: build OK; componentes compilan y resuelven sus imports.

- [ ] **Step 5: Commit**

```bash
git add src/components/editorial
git commit -m "feat(kh13): componentes compartidos de artículo (vista, tarjeta, badge)"
```

---

## Task 14: Importador idempotente de semillas (KH-13.1.05)

**Files:**
- Create: `src/lib/kh13-importar-core.mjs`
- Create: `src/lib/kh13-importar-core.d.mts`
- Create: `scripts/kh13-importar-editorial.mjs`
- Test: `tests/kh13-importador.test.mjs`

**Interfaces:**
- Produces:
  - `planImport({ items, existentes }): { crear: any[]; omitir: any[]; conflictos: Array<{ clave:string; motivo:string }> }` — idempotente por `clave`: lo ya existente se omite (preserva cambios manuales/estado); nada se marca para publicar; los ítems nuevos se preparan en `borrador`.
- Consumes: `validarClaveEditorial` (Task 2).

> El script `scripts/kh13-importar-editorial.mjs` es un envoltorio que lee un JSON, llama a `planImport`, y con `--dry-run` solo imprime el informe; sin el flag persiste vía Strapi **siempre en `borrador`** (nunca publica). Los fixtures son sintéticos.

- [ ] **Step 1: Write the failing test**

Crear `tests/kh13-importador.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { planImport } from '../src/lib/kh13-importar-core.mjs';

test('planImport: idempotente por clave, nada se publica', () => {
  const existentes = [{ clave: 'AY-001', estado: 'publicada' }];
  const items = [
    { clave: 'AY-001', familia: 'ayuda', titulo: 'cambia' }, // ya existe → omitir
    { clave: 'AY-002', familia: 'ayuda', titulo: 'nuevo' },  // se crea en borrador
  ];
  const plan = planImport({ items, existentes });
  assert.equal(plan.omitir.length, 1);
  assert.equal(plan.omitir[0].clave, 'AY-001');
  assert.equal(plan.crear.length, 1);
  assert.equal(plan.crear[0].clave, 'AY-002');
  assert.equal(plan.crear[0].estado_documento, 'borrador');
  assert.ok(plan.crear.every((x) => x.estado_documento !== 'publicada'));
});

test('planImport: reporta conflicto de clave malformada', () => {
  const plan = planImport({ items: [{ clave: 'zz-9', familia: 'ayuda', titulo: 'x' }], existentes: [] });
  assert.equal(plan.crear.length, 0);
  assert.ok(plan.conflictos.some((c) => c.motivo.includes('clave')));
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/kh13-importador.test.mjs`
Expected: FAIL — módulo no existe.

- [ ] **Step 3: Write minimal implementation**

Crear `src/lib/kh13-importar-core.mjs`:

```js
import { validarClaveEditorial } from './kh13-editorial-taxonomia.mjs';

export function planImport({ items, existentes }) {
  const porClave = new Map((existentes || []).map((e) => [String(e.clave || '').toUpperCase(), e]));
  const crear = [];
  const omitir = [];
  const conflictos = [];
  for (const it of items || []) {
    const v = validarClaveEditorial(it.clave, it.familia);
    if (!v.ok) { conflictos.push({ clave: String(it.clave || ''), motivo: v.error }); continue; }
    if (porClave.has(v.clave)) { omitir.push({ ...it, clave: v.clave }); continue; }
    crear.push({
      clave: v.clave, familia: v.familia, idioma: it.idioma || 'es',
      titulo: String(it.titulo || '').trim(), slug: it.slug || undefined,
      estado_documento: 'borrador',
    });
    porClave.set(v.clave, { clave: v.clave }); // evita duplicados dentro del mismo lote
  }
  return { crear, omitir, conflictos };
}
```

Crear `src/lib/kh13-importar-core.d.mts`:

```ts
export function planImport(input: {
  items: Array<Record<string, any>>;
  existentes: Array<Record<string, any>>;
}): {
  crear: any[];
  omitir: any[];
  conflictos: Array<{ clave: string; motivo: string }>;
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `node --test tests/kh13-importador.test.mjs`
Expected: PASS (2 tests).

- [ ] **Step 5: Escribir el script (envoltorio dry-run + persistencia en borrador)**

Crear `scripts/kh13-importar-editorial.mjs`:

```js
#!/usr/bin/env node
import fs from 'node:fs';
import { planImport } from '../src/lib/kh13-importar-core.mjs';
import { strapiCreate, strapiFetch } from '../src/lib/strapi.ts';

const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const file = args.find((a) => !a.startsWith('--'));
if (!file) {
  console.error('Uso: node scripts/kh13-importar-editorial.mjs <fixtures.json> [--dry-run]');
  process.exit(2);
}
const items = JSON.parse(fs.readFileSync(file, 'utf8'));
const existentesRes = await strapiFetch('articulos-editoriales', { pagination: { pageSize: 1000 } }).catch(() => ({ data: [] }));
const plan = planImport({ items, existentes: existentesRes.data || [] });

console.log(`[kh13-importar] crear=${plan.crear.length} omitir=${plan.omitir.length} conflictos=${plan.conflictos.length}`);
for (const c of plan.conflictos) console.log(`  conflicto: ${c.clave} → ${c.motivo}`);

if (dryRun) {
  console.log('[kh13-importar] dry-run: no se escribió nada.');
  process.exit(0);
}
for (const a of plan.crear) {
  // Siempre en borrador; nunca publica automáticamente (spec §9).
  await strapiCreate('articulos-editoriales', a).catch((e) => console.error(`  error ${a.clave}: ${e.message}`));
}
console.log('[kh13-importar] listo.');
```

- [ ] **Step 6: Dry-run con fixtures sintéticos**

Run: `node scripts/kh13-importar-editorial.mjs tests/fixtures/kh13-articulos.json --dry-run`
Expected: imprime conteos sin escribir. (Crear `tests/fixtures/kh13-articulos.json` con 2-3 entradas sintéticas si no existe.)

- [ ] **Step 7: Commit**

```bash
git add src/lib/kh13-importar-core.mjs src/lib/kh13-importar-core.d.mts scripts/kh13-importar-editorial.mjs tests/kh13-importador.test.mjs tests/fixtures/kh13-articulos.json
git commit -m "feat(kh13): importador idempotente de artículos (dry-run, sin publicación)"
```

---

## Task 15: Configuración y usuarios-rol de laboratorio (spec §10)

**Files:**
- Modify: `.env.example` (documentar flag + OPERADORES_JSON_B64 con usuarios-rol)

**Interfaces:**
- Produces: documentación de `KH13_EDITORIAL_PUBLIC_ENABLED=false` y de las identidades `username = rol` para laboratorio/staging en `OPERADORES_JSON_B64`.

- [ ] **Step 1: Documentar el flag y los usuarios-rol en `.env.example`**

Añadir (sin secretos reales; credenciales sintéticas):

```dotenv
# KH-13.1 — Publicación del lector editorial (default apagado; NO habilitar sin GN-3)
KH13_EDITORIAL_PUBLIC_ENABLED=false

# Usuarios-rol de laboratorio/staging (username = nombre de rol; una identidad por sombrero).
# Generar el base64 del JSON de operadores con credenciales SINTÉTICAS. Ejemplos de rol:
#   autor_productor, revisor, superadmin
# OPERADORES_JSON_B64=<base64 de [{"username":"autor_productor","editorialRoles":["autor_productor"],...}, ...]>
```

- [ ] **Step 2: Verificar que el default es seguro**

Run: `grep -n "KH13_EDITORIAL_PUBLIC_ENABLED" .env.example`
Expected: la línea muestra `=false` (o comentada con default false en el core/endpoint). Ninguna ruta lee el flag como "on" por defecto (`=== 'true'`).

- [ ] **Step 3: Commit**

```bash
git add .env.example
git commit -m "chore(kh13): documentar flag público y usuarios-rol de laboratorio"
```

---

## Task 16: Regresión completa y criterio de aceptación del gate

**Files:**
- Test: todas las suites KH-13 + regresión de gobernanza.

- [ ] **Step 1: Batería KH-13 completa**

Run: `node --test tests/kh13-editorial-taxonomia.test.mjs tests/kh13-editorial-core.test.mjs tests/kh13-workflow-acl.test.mjs tests/kh13-proyeccion-publica.test.mjs tests/kh13-importador.test.mjs`
Expected: PASS.

- [ ] **Step 2: Regresión proporcional por la adición de roles (Cond.4 / R1)**

Run: `node --test tests/kh07-governance-audit.test.mjs tests/kh10-roles-reflejo.test.mjs`
Expected: PASS (sin regresión).

- [ ] **Step 3: Builds**

Run: `npm run build && (cd strapi && npm run build)`
Expected: ambos PASS.

- [ ] **Step 4: Verificación del criterio de aceptación (spec §12 / §11)**

Confirmar, con evidencia de las pruebas anteriores:
- IDs estables únicos por `clave` (Task 2 + lifecycle Task 7).
- Borradores/privados no accesibles (Task 12).
- ACL con denegación por defecto + prueba de escalamiento (Task 3).
- Anti-autoaprobación sin excepción, incluso `superadmin` (Task 5).
- Concurrencia 409 por `lock_version` (Task 5).
- Auditoría trazable append-only (Task 6 + Task 9 enum).
- Transición inválida rechazada 409 (Task 5).
- Publicación deshabilitada por flag default off (Task 12 + Task 15).

> Si falta dependencia aislada para alguna verificación, el resultado es **BLOCKED**, no PASS (spec §12). Las 4 suites de navegador y los 2 escenarios Strapi/PG quedan como defecto aceptado diferido (Cond.4, E-13E-13); no bloquean este ciclo aditivo.

- [ ] **Step 5: Registrar evidencia de cierre de ciclo (append-only)**

Añadir fila a `docs/kh-13/GATE-KH-13-EVIDENCIAS.md` (p. ej. `E-13E-14`) con resultados de las baterías KH-13 y de la regresión de gobernanza, marcando explícitamente que NO cierra GN-2/GN-3/GN-4.

- [ ] **Step 6: Commit final**

```bash
git add docs/kh-13/GATE-KH-13-EVIDENCIAS.md
git commit -m "test(kh13): regresión núcleo editorial y registro de evidencia de ciclo"
```

---

## Self-Review (cobertura del plan vs. spec)

- **§1 alcance** → Tasks 1-16 (taxonomía .01=T2, persistencia .02=T7-9, proyección .03=T12, componentes .04=T13, semillas .05=T14; ACL 7.01=T3/T10/T11; workflow 7.03=T5/T6/T9). ✔
- **§2 DA-02 (dos colecciones + enum aditivo)** → Tasks 7, 8, 9. ✔
- **§3 roles/username=rol/anti-autoaprobación** → Tasks 1, 3, 5, 10. ✔
- **§4 máquina de estados** → Task 5. ✔
- **§5 concurrencia/proyección** → Tasks 5, 12. ✔
- **§6 endpoints** → Tasks 11, 12. ✔
- **§7 sanitización/digest** → Task 4. ✔
- **§8 componentes** → Task 13. ✔
- **§9 semillas/migración** → Task 14. ✔
- **§10 config/flag/usuarios-rol** → Task 15. ✔
- **§12 pruebas/regresión** → Tasks 2-6, 12, 14, 16. ✔
- **Sin placeholders**; tipos y firmas consistentes: `validateTransition`, `checkConcurrency`, `assertNotSelfApproval`, `buildEdicionBorrador`, `buildAuditEntry`, `proyeccionPermitida`, `planImport`, `hasArticleCapability` se definen y consumen con las mismas firmas. ✔
