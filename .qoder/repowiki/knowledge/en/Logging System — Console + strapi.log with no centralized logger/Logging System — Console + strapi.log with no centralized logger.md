---
kind: logging_system
name: Logging System — Console + strapi.log with no centralized logger
category: logging_system
scope:
    - '**'
source_files:
    - strapi/config/middlewares.ts
    - strapi/src/index.ts
    - strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts
    - strapi/src/api/matricula/controllers/matricula.ts
    - src/lib/correo.ts
    - src/lib/free-acquisition-handler.ts
    - src/lib/reservas-grant-handler.ts
    - src/pages/api/assets/[assetKey]/download.ts
    - src/pages/api/auth/magic-request.ts
---

## What system/approach is used

The repository has **no dedicated logging framework**. There is no `winston`, `pino`, `bunyan`, `signale`, `debug`, or similar dependency in any manifest, and no shared logger module under `src/lib`. Logging is split across two independent mechanisms:

1. **Astro BFF (Node runtime)** — uses bare `console.log` / `console.info` / `console.warn` / `console.error` directly from `.ts` API routes and `src/lib/*.ts` modules.
2. **Strapi content hub** — uses Strapi's built-in `strapi.log` logger (enabled via the `strapi::logger` middleware) inside custom controllers, services, and the bootstrap hook in `strapi/src/index.ts`.

There is no structured log format, no log-level configuration file, no sink/destination abstraction, and no cross-process correlation between the Astro process and the Strapi process.

## Key files and packages

- `strapi/config/middlewares.ts` — registers `'strapi::logger'` as the first middleware; this is the only place the Strapi logger is wired up.
- `strapi/src/index.ts` — bootstrap hook that writes `strapi.log.warn` / `strapi.log.info` during DDL migration and token-permission provisioning (`[kh-02 bootstrap]` prefix).
- `strapi/src/api/concesion-acceso/controllers/concesion-acceso.ts` — `strapi.log.error('[concesion-acceso.procesarEvento] Error:', err)` on event processing failure.
- `strapi/src/api/matricula/controllers/matricula.ts` — `strapi.log.error('[matricula.activarDesdeEvento] Error:', err)` when activating a matriculation from an event.
- `src/lib/correo.ts` — `console.info('[correo] SMTP no configurado; ...')` when magic-link / welcome email is skipped because SMTP is not configured.
- `src/lib/free-acquisition-handler.ts` — `console.warn('[adquirir-gratis] Concesión registrada pero falló correo de verificación:', ...)`.
- `src/lib/reservas-grant-handler.ts` — `console.warn('[access-grant] ...')` and `console.error('[integrations/reservas/access-grant] Error:', ...)`. These are the primary error sinks for the commerce/integration path.
- `src/pages/api/assets/[assetKey]/download.ts` — `console.error('[asset-download] SHA-256 mismatch ...')` and `console.error('[asset-download] Error inesperado:', ...)`. The asset download endpoint is the most verbose console-error site in the BFF.
- `src/pages/api/auth/magic-request.ts` — `console.error('[magic-request] Error enviando email:', ...)`. Magic-link request failures are logged here.
- `scripts/*.mjs` — seed/reconcile/reindex scripts use `console.log(JSON.stringify(...))` for machine-readable reports and `console.error('Falta STRAPI_TOKEN ...')` for missing env vars.

## Architecture and conventions

### Prefix convention
Every log line starts with a bracketed tag identifying the subsystem: `[correo]`, `[adquirir-gratis]`, `[access-grant]`, `[integrations/reservas/access-grant]`, `[asset-download]`, `[magic-request]`, `[kh-02 bootstrap]`, `[concesion-acceso.procesarEvento]`, `[matricula.activarDesdeEvento]`. This is the only consistent structural convention across both runtimes.

### Level usage pattern
- `console.error` / `strapi.log.error` — used for unexpected failures (SHA mismatch, integration errors, event-processing exceptions).
- `console.warn` / `strapi.log.warn` — used for degraded-but-not-fatal conditions (SMTP not configured, permission sync failed, concession registered but mail failed).
- `console.info` / `strapi.log.info` — used for bootstrap milestones and successful grants.
- `console.log` — reserved for stdout output of scripts and test harnesses.

### No level filtering
There is no environment variable controlling verbosity, no `DEBUG=*` style toggle, and no per-module logger instance. All calls go straight to the runtime default sink.

### No structured fields
Log messages are concatenated strings, not JSON objects. Errors are passed as the second argument so the runtime prints the object representation, but there is no schema for log records.

### Two isolated sinks
Astro API routes and `src/lib` code never import anything related to logging; they call `console.*` directly. Strapi code never calls `console.*`; it uses `strapi.log.*`. The two processes therefore have completely independent log streams with no shared context.

## Conventions and constraints

- **Observed convention**: every log line begins with a `[subsystem]` bracketed tag (verified across all 8 BFF sites and all 5 Strapi sites).
- **Observed convention**: error paths pass `err?.message || err` rather than the raw exception object, to avoid leaking stack traces into logs (seen in `reservas-grant-handler.ts`, `assets/download.ts`, `auth/magic-request.ts`).
- **Observed convention**: Strapi bootstrap operations use the `[kh-02 bootstrap]` tag consistently across `warn` and `info` calls in `strapi/src/index.ts`.
- **Constraint enforced by configuration**: the Strapi logger is enabled only because `'strapi::logger'` is listed first in `strapi/config/middlewares.ts`; removing it disables `strapi.log` entirely.
- **Constraint enforced by runtime**: `strapi.log` is only available inside the Strapi process; calling it from Astro code would throw at runtime. The two runtimes must be kept separate.
- **No documented rule exists** for choosing between `console` and `strapi.log` beyond the implicit boundary of which process owns the code.
- **No rule exists** for log levels, message shape, or rotation; these are purely observational patterns.