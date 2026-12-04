---
kind: error_handling
name: Error Handling — BFF Response Contracts, Result Objects, and Graceful Degradation
category: error_handling
scope:
    - '**'
source_files:
    - src/pages/api/health.ts
    - src/lib/strapi.ts
    - src/lib/kh-rag-qdrant.ts
    - src/lib/kh-ha.ts
    - src/lib/private-storage.mjs
    - src/lib/kh-governance-audit.ts
    - src/pages/api/aula/entregas.ts
---

## What system/approach is used

The repository has no centralized error framework (no `zod`-style result types, no custom `DomainError` class hierarchy, no global middleware). Error handling is a **per-endpoint convention** layered on top of Astro's native `APIRoute` / `Response` contract:

1. **BFF endpoints** (`src/pages/api/**/*.ts`) return `new Response(JSON.stringify(...), { status, headers })` with a uniform `{ ok: boolean, error?: string }` body for failures.
2. **Shared core libraries** (`src/lib/*.mjs`, `src/lib/*.ts`) return **result objects** instead of throwing for recoverable failures: `{ ok: boolean; ...; error?: string }`. Throwing is reserved for programming errors or unrecoverable I/O.
3. **External calls** (Strapi, Qdrant, Home Assistant) use `AbortSignal.timeout(...)` plus `try/catch` that convert network/parse failures into structured result objects or `null`.
4. **Side effects** (email, telemetry, notifications) are fire-and-forget via `.catch(() => {})` so they never bubble up as endpoint failures.
5. **Health checks** (`src/pages/api/health.ts`) report degraded dependencies without failing the request.

There is **no `panic`/`recover`** equivalent in Node.js usage; uncaught exceptions propagate to the Astro runtime, which returns a generic 500.

## Key files and packages

- `src/pages/api/health.ts` — single health probe returning 200/503 based on Strapi + Redis availability.
- `src/lib/strapi.ts` — HTTP wrapper around Strapi REST; throws `Error('Strapi ... HTTP <code>: <body>')` on non-OK responses; `strapiHealth()` returns `boolean`.
- `src/lib/kh-rag-qdrant.ts` — canonical example of result-object pattern: every function returns `{ ok, error?, ... }` with explicit `status: 'ok' | 'degraded' | 'missing_collection'` and `reason` strings like `qdt_unreachable`, `collection_not_found`, `qdt_timeout_or_unreachable`.
- `src/lib/kh-ha.ts` — Home Assistant telemetry returns `{ available, readOnly, reason, cached, summaries }`; reasons include `not_configured`, `ha_http_<code>`, `ha_unreachable_fallback`, `no_whitelisted_metrics`.
- `src/lib/private-storage.mjs` — path traversal guard returns `{ ok: false, status: 403, error: 'Ruta inválida' }` from `resolvePrivateFilePath`; `writePrivateBinary` throws `Error(resolved.error || 'Ruta privada inválida')` only after validation fails.
- `src/lib/kh-governance-audit.ts` — `recordGovernanceAudit` accepts `{ strict?: boolean }`; when `strict` is false it swallows the exception and returns `{ ok: false, error: ... }`, otherwise rethrows.
- `src/pages/api/aula/entregas.ts` — representative endpoint: local JSON helper `json(body, status)`, input parsing wrapped in `try/catch` → 400, auth check → 401, business rule → 409, outer `try/catch` → 500.
- `nginx/security-headers.conf` — security headers only; no custom error pages defined.

## Architecture and conventions

### Endpoint layer (`src/pages/api/**`)

Every endpoint defines a local `json(body, status)` helper that sets `Content-Type: application/json` and `Cache-Control: no-store`, then returns `new Response(JSON.stringify(body), ...)`. The failure shape is consistently:

```
{ ok: false, error: '<human message>' }
```

Status codes observed across endpoints:

| Status | Meaning | Example |
|--------|---------|---------|
| 400 | Invalid payload / missing required fields | `'Formato de solicitud inválido.'`, `'matriculaDocumentId y leccionDocumentId son requeridos.'` |
| 401 | Unauthenticated | `'Inicia sesión para enviar tu entrega práctica.'` |
| 403 | Authenticated but not authorized | `'La matrícula no pertenece al estudiante autenticado.'` |
| 404 | Not found | `'Registro no encontrado'` |
| 409 | Conflict (duplicate state) | `'Tu entrega práctica en esta lección ya fue aprobada.'` |
| 500 | Unexpected server error | `err?.message || 'Error guardando la entrega práctica.'` |

Validation is delegated to shared validators (`validateEntregaPayload`, `validateEntregaPedagogicaFields`) which return `{ ok, error }` consumed by the same `json(...)` helper.

### Core library layer (`src/lib/**`)

Two distinct styles coexist:

- **Result-object style (preferred)** — functions return plain objects with an `ok` flag and optional `error`/`reason` fields. Examples: `kh-rag-qdrant.ts`, `kh-ha.ts`, `private-storage.mjs` (read path), `kh-governance-audit.ts` (non-strict mode).
- **Throw-on-error style** — `src/lib/strapi.ts` throws `Error(...)` for any non-OK HTTP response; callers must catch. This is the main source of untyped exceptions bubbling into endpoints.

A third hybrid exists: `private-storage.mjs` validates inputs and returns `{ ok: false, status, error }` from `resolvePrivateFilePath`, but `writePrivateBinary` throws if that validation failed — meaning the throw is reached only after the caller already decided to write.

### External dependency degradation

All external calls wrap `fetch` in `try/catch` and use `AbortSignal.timeout(...)`: Qdrant (3.5–6s timeouts), Strapi (10–15s), Home Assistant (3.5s). Failures are converted to descriptive `reason` strings rather than propagated. Non-critical side effects (`notificarEventoFormacion`, `emitLearningEvent`, `destroyPortalSession`) are invoked with `.catch(() => {})` so they cannot fail the request.

### Health & readiness

`src/pages/api/health.ts` runs `Promise.all([strapiHealth(), pingRedis()])` and returns 503 when Strapi is down while still reporting both statuses. Redis is treated as soft-degradable (comment: *"Redis degrada silenciosamente si no está disponible, Strapi es requerido para datos"*). `checkQdrantHealth()` and `getQdrantCollectionStats()` expose `status: 'ok' | 'degraded' | 'missing_collection'`.

## Conventions and constraints

Observed conventions (descriptive):

- Endpoints do not throw; they return `new Response(JSON.stringify({ ok: false, error }), { status })`.
- Shared cores prefer result objects over thrown errors for recoverable conditions.
- Every `fetch` call uses `AbortSignal.timeout(...)` to avoid hanging requests.
- Fire-and-forget side effects swallow their rejection with `.catch(() => {})`.
- Validation helpers return `{ ok, error }` consumed uniformly by the endpoint's `json` helper.
- Human-readable Spanish messages are embedded directly in the `error` field; no error-code enumeration exists.
- No custom error classes, no `zod` schemas at the boundary, no global error middleware.

Constraints enforced by the code itself:

- `private-storage.mjs` rejects any path containing `\0`, backslashes, absolute prefixes, `/../`, or escaping the configured base directory — returning `403` with `error: 'Ruta inválida'`.
- `kh-ha-core.mjs` asserts read-only access: `assertReadOnlyHaMethod('GET')` throws `Error('Operación Home Assistant bloqueada (...) solo se permite lectura GET.')` for any other method.
- `strapi.ts` always attaches `Authorization: Bearer <token>` when `STRAPI_TOKEN` is set and always sets `Content-Type: application/json`.
- `recordGovernanceAudit` in `kh-governance-audit.ts` only rethrows when explicitly passed `{ strict: true }`; default behavior is silent degradation.

No documented policy governs these choices; they emerge from the implementation.