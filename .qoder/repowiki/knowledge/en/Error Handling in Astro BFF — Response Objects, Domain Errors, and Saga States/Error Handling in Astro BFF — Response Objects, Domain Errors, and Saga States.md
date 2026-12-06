---
kind: error_handling
name: Error Handling in Astro BFF — Response Objects, Domain Errors, and Saga States
category: error_handling
scope:
    - '**'
source_files:
    - src/lib/strapi.ts
    - src/lib/portal-auth.ts
    - src/pages/api/assets/[assetKey]/download.ts
    - src/pages/api/agenda/[codigo].ics.ts
    - src/pages/api/certificados/[codigo]/pdf.ts
    - src/lib/kh11-booking-saga.mjs
    - src/lib/kh-ha-core.mjs
    - src/lib/kh11-commerce-core.mjs
    - src/lib/reservas-sync.ts
---

## Overview

The Formación Portal is an Astro-based BFF (Backend-for-Frontend) that exposes HTTP endpoints under `src/pages/api/**` and pure functions under `src/lib/**`. Error handling is **not centralized** through a framework or middleware; instead it follows three complementary conventions:

1. **API routes return `Response` objects** with explicit `status` codes and a JSON body shaped `{ ok: boolean, error?: string, code?: string }`.
2. **Domain libraries throw plain `Error` instances**, sometimes wrapped in small custom subclasses (e.g. `IdentityConflictError`).
3. **Long-running workflows (sagas) never throw**; they return structured result objects carrying `ok`, `state`, `requiresReconciliation`, `code`, and `error` fields.

There is no global error handler, no `try/catch`-free route wrapper, and no `panic`/`recover` equivalent. Uncaught exceptions bubble out of Astro API handlers and are surfaced as 500 responses by the runtime.

## Key Files and Packages

| Area | Representative file(s) | Role |
|------|------------------------|------|
| Strapi client | `src/lib/strapi.ts` | Central HTTP client; throws `Error` on non-`res.ok` with `Strapi <METHOD> /<path> HTTP <status>: ...` messages |
| Auth & sessions | `src/lib/portal-auth.ts` | Defines `IdentityConflictError`; returns `{ ok, reason?, sessionToken? }` tuples for login flows |
| Asset download | `src/pages/api/assets/[assetKey]/download.ts` | Local `jsonErr(status, message, code)` helper used consistently across error paths |
| Calendar export | `src/pages/api/agenda/[codigo].ics.ts` | Example route returning 401/400/403/404/500 with `{ ok:false, error }` |
| Certificate PDF | `src/pages/api/certificados/[codigo]/pdf.ts` | Returns plain text errors with status codes (400/404/410/500) |
| Booking saga | `src/lib/kh11-booking-saga.mjs` | Structured-result workflow (`pending_reconciliation`, `commit_failed_after_reservation`, …) |
| Commerce signing | `src/lib/kh11-commerce-core.mjs` | Throws `Error('Secreto HMAC requerido…')` / `Error('Snapshot requerido')` for invalid input |
| Reservas sync | `src/lib/reservas-sync.ts` | Throws `Error(msg)` from reconciliation loops |
| Home Assistant guard | `src/lib/kh-ha-core.mjs` | Throws `Error('Operación Home Assistant bloqueada…')` for disallowed methods |

## Architecture and Conventions

### 1. API Route Error Shape

Most routes follow this pattern (see `assets/[assetKey]/download.ts`):

```ts
const jsonErr = (status: number, error: string, code: string) =>
  new Response(JSON.stringify({ ok: false, error, code }), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' },
  });
```

A consistent response contract emerges:

- Success: `new Response(body, { status: 200, headers })` — body may be JSON, `text/calendar`, or `application/pdf`.
- Client error: `status` 400/401/403/404/410 with `{ ok: false, error: '<human message>' }`.
- Server error: `status` 500 with `{ ok: false, error: err?.message || 'generic fallback' }`.

Some older routes (e.g. `certificados/[codigo]/pdf.ts`, `aula/audio/[leccionId]/[itemIndex].ts`) return **plain strings** rather than JSON for errors — a mixed convention worth noting.

### 2. Authorization vs. Business Errors

Routes distinguish auth failures from business failures:

- Missing/invalid portal session → `401 Unauthorized` (`agenda/[codigo].ics.ts`).
- Subject mismatch → `403 Forbidden` (`agenda/[codigo].ics.ts`).
- Missing resource → `404 Not Found`.
- Revoked certificate → `410 Gone` (`certificados/[codigo]/pdf.ts`).

The asset download route additionally returns a machine-readable `code` field (`invalid_asset_key`, `asset_not_found`, `access_denied`, `private_file_unavailable`, `integrity_mismatch`, `internal_error`) alongside the human `error` message.

### 3. Domain Layer Throws `Error`

Pure library functions do not return `Response` objects. They throw:

- `strapi.ts`: every HTTP method (`strapiFetch`, `strapiFetchOne`, `strapiCreate`, `strapiUpdate`, `strapiDelete`, `strapiAction`, `strapiUploadFile`) throws `Error` when `!res.ok`, embedding the raw Strapi body (truncated to 250 chars).
- `portal-auth.ts`: `IdentityConflictError extends Error` with a `code = 'identity_conflict'` property, thrown from `upsertEstudiante` when identity resolution detects a conflict.
- `kh-ha-core.mjs`: throws for write operations against Home Assistant.
- `kh11-commerce-core.mjs`: throws for missing HMAC secret or snapshot.

Callers catch these and translate them into `Response` objects.

### 4. Saga / Workflow Result Objects

`kh11-booking-saga.mjs` is the clearest example of a non-throwing error model. Functions like `executePrepaidBookingSaga` and `reconcileUncertainBooking` return objects such as:

```ts
{
  ok: false,
  state: 'pending_reconciliation',
  requiresReconciliation: true,
  code: 'commit_failed_after_reservation',
  error: 'Reserva confirmada en Reservas pero falló el compromiso en el ledger; pendiente de reconciliación.',
  reservation: res.reservation || null,
  commit,
}
```

States include `hold_failed`, `confirmed`, `released_after_rejection`, `pending_reconciliation`, `committed`, `released`. The `requiresReconciliation` flag drives downstream retry/reconcile logic. This is the only place in the codebase where a dedicated error-state vocabulary exists.

### 5. Graceful Degradation

Several calls swallow errors intentionally:

- `getPortalSession` catches Redis parse failures and returns `null`.
- SSO auto-grant and notification calls use `.catch(() => {})` so that secondary side effects cannot block the primary flow.
- `strapiHealth()` returns `false` on any exception.

This reflects a design choice: **non-critical side effects fail silently**, while core data accessors propagate via `Error`.

### 6. No Global Middleware

There is no Astro middleware, no Express-style error handler, and no `try/catch` wrapper around every route. Each route owns its own `try/catch` block (or uses early returns). The `catch (err: any)` blocks typically log via `console.error` and return a 500.

## Conventions and Constraints Observed

- **Every API route returns a `Response` object** — never `throw` directly from the top level of a route without catching first.
- **Client-facing errors carry `{ ok: false, error: string }`**; richer routes add a `code: string` for programmatic handling.
- **Status codes are chosen explicitly per case**: 400 (bad input), 401 (no session), 403 (forbidden), 404 (not found), 410 (revoked), 500 (unexpected).
- **Library functions throw `Error`** (or a subclass); they never return `Response` objects.
- **Custom domain errors extend `Error`** and attach a stable `code` property (e.g. `IdentityConflictError.code === 'identity_conflict'`).
- **Sagas and multi-step workflows return structured result objects** with `ok`, `state`, `requiresReconciliation`, `code`, and `error` — they do not throw.
- **Non-critical side effects are caught and ignored** (`.catch(() => {})`) so they cannot abort the main request.
- **Strapi transport errors embed the remote status and truncated body** inside the thrown `Error.message`.
- **No `panic`/`recover` equivalent exists** — Node.js unhandled rejections will crash the process; there is no process-level recovery layer.
- **Error messages are written in Spanish** for user-facing `error` fields, while `code` values are lowercase snake_case English identifiers.