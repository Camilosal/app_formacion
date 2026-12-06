---
kind: error_handling
name: Error Handling Conventions in Astro BFF and Strapi Content Hub
category: error_handling
scope:
    - '**'
source_files:
    - src/pages/api/health.ts
    - src/pages/api/aula/asistente.ts
    - src/pages/api/aula/entregas.ts
    - src/pages/api/auth/magic-request.ts
    - src/pages/api/auth/ir-portal.ts
    - src/pages/api/auth/logout.ts
    - src/lib/certificado-emision.ts
    - src/lib/free-acquisition-handler.ts
    - src/lib/kh-rag-qdrant.ts
    - src/lib/kh11-reservas-client.ts
    - strapi/src/utils/kh-lifecycles.ts
    - strapi/src/index.ts
---

## Overview

The repository is an Astro BFF (`src/pages/api/*`) backed by a Strapi content hub (`strapi/src`). Error handling is **not centralized** into a single framework or middleware; instead, each route and core module applies its own pattern. Three distinct styles coexist:

1. **`try/catch` + `json({ ok, error }, status)`** — the dominant pattern in Astro API routes.
2. **Result objects `{ ok: true|false, ... }`** — used inside `src/lib` business cores (e.g. `certificado-emision.ts`, `free-acquisition-handler.ts`).
3. **Strapi `ValidationError`** — thrown from `strapi/src/utils/kh-lifecycles.ts` for input validation.

There is no global error handler, no custom error class hierarchy, and no `panic`/`recover` equivalent in this Node/Astro codebase.

## Key Files

- `src/pages/api/health.ts` — health probe returning `200`/`503` based on `strapiHealth()` and `pingRedis()`. Redis failures degrade silently; Strapi failure returns 503.
- `src/pages/api/aula/asistente.ts` — defines a local `json(body, status = 200)` helper used throughout aula routes.
- `src/pages/api/aula/entregas.ts` — canonical example of the `json({ ok:false, error, status })` contract with 400/401/403/409/500 codes.
- `src/pages/api/auth/magic-request.ts`, `auth/ir-portal.ts`, `auth/logout.ts` — show `.catch(() => {})` fire-and-forget for side effects.
- `src/lib/certificado-emision.ts` — returns discriminated union `{ ok:true,... } | { ok:false, status:number, error:string, missingReasons?:string[] }`.
- `src/lib/free-acquisition-handler.ts` — returns `json({ ok:false, error:'...' }, 400/404/500)` directly.
- `src/lib/kh-rag-qdrant.ts` — returns `{ ok:false, error: err?.message || 'qdrant_unreachable' }` for external service failures.
- `src/lib/kh11-reservas-client.ts` — throws `new Error('FORMACION_RESERVAS_HMAC_SECRET no configurado...')` when HMAC secret is missing; uses `AbortSignal.timeout(12_000)` for outbound calls.
- `strapi/src/utils/kh-lifecycles.ts` — exports `throwValidation(message)` wrapping Strapi's `errors.ValidationError`; validates payloads like `momentos_necesidad`, `contextos_uso`, `objetivos_aplicacion_json`, `competencias_tags_json`, and `ruta_privada`.
- `strapi/src/index.ts` — top-level lifecycle hooks wrap initialization in `try/catch` blocks.

## Architecture & Conventions Observed

### Astro API routes (`src/pages/api/**`)

- Each route is an `APIRoute` export. There is **no shared middleware** that catches unhandled rejections; every route wraps its body in `try/catch`.
- The common response shape is `{ ok: boolean, error: string }` plus an HTTP status. A local `json(body, status)` helper is defined per-file (e.g. `aula/asistente.ts`) rather than imported from a shared module.
- Status codes are chosen per domain:
  - `400` — invalid JSON / missing fields (`matriculaDocumentId y leccionDocumentId son requeridos.`).
  - `401` — not authenticated (`Inicia sesión para enviar tu entrega práctica.`).
  - `403` — authorization failure (`La matrícula no pertenece al estudiante autenticado.` / `La matrícula no está activa.`).
  - `409` — conflict (`Tu entrega práctica en esta lección ya fue aprobada.`).
  - `500` — fallback for unexpected errors (`err?.message || 'Error guardando la entrega práctica.'`).
- Side-effect calls (email, telemetry, notifications) are chained with `.catch(() => {})` so they never bubble up as route failures.

### Business cores (`src/lib/*.ts`)

- Cores return **result objects** instead of throwing, e.g. `issueCertificateForMatricula` returns `{ ok:true, existing, codigo_verificacion, verifyUrl, pdfUrl }` or `{ ok:false, status:409|422, error, missingReasons? }`.
- Validation/business-rule failures use `status` numbers (`409`, `422`) and human-readable `error` strings; `missingReasons` carries machine-readable reasons (e.g. `['Modalidad o programa no certificable según D-06.']`).
- External I/O helpers (`kh-rag-qdrant.ts`, `kh11-reservas-client.ts`) either return `{ ok:false, error }` or throw a descriptive `Error` when configuration is missing (HMAC secret). Outbound `fetch` calls use `AbortSignal.timeout(...)` and `.catch(() => ({}))` to avoid leaking network noise.

### Strapi layer (`strapi/src/**`)

- Input validation is centralized in `strapi/src/utils/kh-lifecycles.ts` via `throwValidation(message)` which throws `@strapi/utils.errors.ValidationError`. This is the only place where a dedicated error type is used.
- Controllers call `throwValidation` for schema violations (blocked VAK attributes, disallowed enum values, path traversal checks on `ruta_privada`).
- Lifecycle hooks in `strapi/src/index.ts` wrap startup logic in `try/catch` blocks.

### Health & observability

- `src/pages/api/health.ts` aggregates `strapiHealth()` and `pingRedis()` and returns `200`/`503` accordingly. Redis is treated as optional/degradable; Strapi is required.

## Conventions Summary

- **No global error middleware**: error handling is inline per route/function.
- **Response contract**: `{ ok: boolean, error: string }` with explicit HTTP status; success responses may include extra payload fields.
- **Status-code discipline**: 400/401/403/409/422/500 are used consistently across routes.
- **Fire-and-forget side effects**: `.catch(() => {})` is used liberally for non-critical callbacks (email, telemetry, notifications).
- **Cores vs controllers**: business cores return result objects; controllers translate them into HTTP responses.
- **Strapi validation**: `throwValidation` → `ValidationError` is the sole typed error mechanism in the Strapi layer.
- **Configuration errors**: missing env vars cause explicit `throw new Error('...')` (e.g. HMAC secret) rather than silent defaults.
- **Timeouts**: outbound calls use `AbortSignal.timeout(...)` to bound latency.