---
kind: error_handling
name: Error Handling in Astro BFF and Strapi Content Hub
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/strapi.ts
    - src/lib/portal-auth.ts
    - src/pages/api/aula/entregas.ts
    - src/pages/api/descargas/[leccionId]/[bloqueIndex].ts
    - src/pages/api/auth/magic-request.ts
    - src/pages/api/checkout/iniciar.ts
    - src/pages/api/health.ts
    - strapi/config/middlewares.ts
    - strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts
    - strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts
---

## Overview

The repository has no centralized error library. Error handling is implemented ad-hoc at two layers: the Astro BFF (`src/pages/api/**`) and the Strapi content hub (`strapi/src/api/**`). The dominant pattern is **returning `Response` objects with explicit HTTP status codes** from every API route, combined with a small number of custom `Error` subclasses for domain-level failures.

## Patterns observed

### 1. Per-route JSON envelope (`ok` / `error`)
Most `src/pages/api/**/*.ts` routes define a local helper:

```ts
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
```

and return `{ ok: false, error: '<human message>' }` with the appropriate status code. Examples: `aula/entregas.ts`, `aula/peer-review.ts`, `auth/magic-request.ts`, `auth/ir-portal.ts`, `aula/asistente.ts`, `aula/progreso.ts`. Some routes also attach a machine-readable `code` field (e.g. `code: 'auth_required'` in `aula/peer-review.ts`).

### 2. Plain-text `new Response('...', { status })` for non-JSON endpoints
Endpoints that stream binary or plain text — `agenda/[codigo].ics.ts`, `aula/audio/[leccionId]/[itemIndex].ts`, `descargas/[leccionId]/[bloqueIndex].ts`, `certificados/[codigo]/pdf.ts` — return `new Response('message', { status })` directly, using statuses 400, 401, 403, 404, 500.

### 3. Centralized Strapi client throws typed errors
`src/lib/strapi.ts` wraps every HTTP call to Strapi and throws on non-`res.ok`:

- `strapiFetch`, `strapiFetchOne`, `strapiCreate`, `strapiUpdate`, `strapiDelete`, `strapiAction`, `strapiUploadFile` all throw `new Error(`Strapi <METHOD> /<path> HTTP <status>: ...`)` when the response is not OK.
- `strapiHealth()` returns `boolean` and swallows network errors.

Callers catch these as generic `Error` and translate them into user-facing messages (e.g. `err?.message || 'Error guardando la entrega práctica.'`).

### 4. Custom domain error class
Only one named error type exists in the BFF layer:

- `IdentityConflictError extends Error` in `src/lib/portal-auth.ts` with `code = 'identity_conflict'`, thrown by `upsertEstudiante` when multiple identity sources resolve to different students.

Other domain validation helpers (e.g. `bloques-builder-core.mjs`, `kh-competencias-rubrica.mjs`) return `{ ok: false, error: '...' }` tuples rather than throwing.

### 5. Top-level try/catch per route
Every mutating or I/O-heavy route wraps its body in `try { ... } catch (err: any) { return json({ ok: false, error: err?.message || '... fallback' }, 500); }`. Examples: `aula/entregas.ts`, `aula/peer-review.ts`, `auth/magic-request.ts`, `descargas/[leccionId]/[bloqueIndex].ts`, `aula/audio/[leccionId]/[itemIndex].ts`, `checkout/iniciar.ts` (returns 502 for upstream connection failures).

### 6. Graceful degradation of side effects
Fire-and-forget side effects are wrapped in `.catch(() => {})` or `.catch((err) => console.error(...))` so they never bubble up to the caller:

- `notificarEventoFormacion(...).catch(() => {})` in `aula/entregas.ts`
- `emitLearningEvent(...).catch(() => {})` in `aula/entregas.ts`
- `sendMagicLinkEmail(...).catch(...)` in `auth/magic-request.ts`
- `strapiAction(...).catch(() => null)` in `portal-auth.ts`
- `badges-sync.ts` uses `.catch(() => ({ data: [] }))` throughout.

### 7. Health endpoint as system probe
`src/pages/api/health.ts` aggregates `strapiHealth()` and `pingRedis()`, returning status 200 only when both are healthy, otherwise 503. Redis degrades silently; Strapi is treated as required.

### 8. Strapi middleware and controllers
`strapi/config/middlewares.ts` registers `strapi::errors`, `strapi::security`, `strapi::cors`, `strapi::query`, plus a custom `strapi::body` with `formLimit: '100mb'`, `jsonLimit: '10mb'`, `textLimit: '10mb'`, `maxFileSize: 100MB`.

Strapi controllers use a mix of patterns:
- `throw new Error(...)` for fatal conditions (`concesion-acceso/controllers/concesion-acceso.ts`, `version-recurso/controllers/version-recurso.ts`).
- Returning `{ ok: false, status, code, error }` tuples for business-not-found cases (`derecho-acompanamiento/controllers/derecho-acompanamiento.ts` returns `status: 404, code: 'entitlement_not_found'`).
- `strapi/src/index.ts` catches lifecycle errors and logs them.

### 9. No global error middleware in Astro
There is no Astro middleware file under `src/middleware.ts` or similar; error handling lives inside each route handler. There is no `panic`/`recover` equivalent (Node.js does not have it); uncaught exceptions propagate to the runtime.

## Conventions

- Client-facing errors use a human-readable Spanish message inside `{ ok: false, error: '...' }` with an explicit HTTP status.
- Machine-readable error codes are attached via an optional `code` field (e.g. `'auth_required'`, `'identity_conflict'`, `'entitlement_not_found'`) but are not consistently used across routes.
- Validation failures return 400; missing resources return 404; authorization failures return 401/403; downstream failures return 500 or 502.
- Side-effect calls (email, events, notifications) are always fire-and-forget with `.catch(() => {})`.
- Strapi client errors are surfaced as generic `Error` messages containing the HTTP method, path, and status; callers must catch them.
- The health check treats Redis as optional and Strapi as mandatory.

## Key files

- `src/lib/strapi.ts` — central Strapi HTTP client; throws on non-OK responses.
- `src/lib/portal-auth.ts` — defines `IdentityConflictError`; session/magic-link/Sso logic.
- `src/pages/api/aula/entregas.ts` — canonical example of the `json` envelope + try/catch pattern.
- `src/pages/api/descargas/[leccionId]/[bloqueIndex].ts` — binary download error handling.
- `src/pages/api/auth/magic-request.ts` — rate-limited magic link request with graceful email failure.
- `src/pages/api/checkout/iniciar.ts` — upstream Reservas Hub error propagation (502).
- `src/pages/api/health.ts` — service health probe.
- `strapi/config/middlewares.ts` — Strapi error/security/CORS/body middlewares.
- `strapi/src/api/derecho-acompanamiento/controllers/derecho-acompanamiento.ts` — `{ ok, status, code, error }` tuple convention.
- `strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts` — `throw new Error(...)` convention.