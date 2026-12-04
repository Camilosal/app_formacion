---
kind: logging_system
name: Logging System — Plain console.log with no framework
category: logging_system
scope:
    - '**'
source_files:
    - package.json
    - src/lib/correo.ts
    - src/lib/free-acquisition-handler.ts
    - src/lib/reservas-grant-handler.ts
    - src/pages/api/assets/[assetKey]/download.ts
    - src/pages/api/auth/magic-request.ts
    - scripts/staging-sink.mjs
    - scripts/reconcile-kh05.mjs
---

## What system/approach is used

The repository has **no logging framework**. There is no Winston, Pino, Bunyan, loglevel, signale, debug, or any other logger dependency declared in `package.json` (only `@astrojs/node`, `astro`, `ioredis`, `nodemailer`, `pdf-lib`, `qrcode`, `bcryptjs`, `katex`, `nanoid`, `react`, `tailwindcss`, plus dev-only `typescript` and `@types/*`). All runtime output goes through Node's built-in `console.*` methods.

## Key files and packages

- `src/lib/correo.ts` — uses `console.info` for SMTP-not-configured warnings when sending magic links / welcome emails.
- `src/lib/free-acquisition-handler.ts` — uses `console.warn` when a grant was recorded but verification email delivery failed.
- `src/lib/reservas-grant-handler.ts` — uses `console.warn` for failed welcome mail and `console.error` for access-grant integration failures.
- `src/pages/api/assets/[assetKey]/download.ts` — uses `console.error` for SHA-256 mismatch and unexpected download errors.
- `src/pages/api/auth/magic-request.ts` — uses `console.error` when the magic-link email cannot be sent.
- `scripts/*.mjs` — every operational script (`copy-katex.mjs`, `generate-biocorral-field-sheets.mjs`, `reconcile-kh05.mjs`, `reindex-qdrant.mjs`, `seed-kh-backfill.mjs`, `seed-ruta-maestra-biocorral.mjs`, `staging-sink.mjs`, `verify-kh*.mjs`) prints status via `console.log` and failures via `console.error`. The verify scripts also capture browser-side `page.on('console', ...)` messages as part of their E2E pass/fail reporting.

## Architecture and conventions

- **No central logger module.** There is no `lib/logger.ts`, no singleton, no configuration file, and no initialization step that wires a logger into the Astro request lifecycle. Each call site logs directly.
- **Tagged prefix convention.** Call sites consistently prepend a bracketed tag identifying the subsystem, e.g. `[correo]`, `[adquirir-gratis]`, `[access-grant]`, `[integrations/reservas/access-grant]`, `[asset-download]`, `[magic-request]`, `[copy-katex]`, `[staging-sink]`. This is the de-facto way to distinguish sources since there is no structured `module`/`component` field.
- **Level usage follows the standard four:**
  - `console.log` — informational / progress output, mostly in `scripts/` (e.g. `PASS [${id}] ${detail}`, `ALL_E2E_CHECKS_PASSED: …`, JSON reports).
  - `console.warn` — recoverable problems where the operation continues (mail send failure after a grant was recorded).
  - `console.error` — failures that surface to the caller or indicate an integrity problem (SHA-256 mismatch, missing env vars like `STRAPI_TOKEN`, unhandled exceptions).
  - `console.info` — used sparingly in `correo.ts` for non-error conditions (SMTP not configured).
- **No structured fields.** Messages are plain template strings; there is no JSON envelope, no timestamp, no correlation id, no request id, and no log level metadata beyond the method name itself.
- **No sinks or rotation.** Output is written to stdout/stderr only. There is no file sink, no syslog, no HTTP exporter, and no log aggregation library. In staging, `nginx.conf` + `nginx/security-headers.conf` proxy requests but do not configure log formatting; containerized output is expected to be collected by the orchestrator.
- **Error propagation vs logging.** Most API routes throw rather than log; the `console.error` calls above are specifically for *secondary* side effects (email) or for diagnosing asset integrity. Business errors bubble up to Astro's error handler.

## Conventions and constraints

- Observed convention: tag every console message with a `[subsystem]` prefix so operators can grep stderr for a domain (e.g. `[asset-download]`, `[correo]`, `[staging-sink]`).
- Observed convention: use `console.error` for anything that indicates a failed external call or a data-integrity check (missing env vars, SHA mismatch), and `console.warn` for degraded-but-continuing behavior (mail delivery failure after successful DB write).
- Constraint enforced by the project structure: because there is no logger abstraction, adding a new logging framework would require touching every one of the ~8 call sites across `src/lib`, `src/pages/api`, and `scripts`; there is currently no single place to change levels or add a sink.
- No documented rule exists in this repo about which level to pick; the pattern is inferred from the existing call sites described above.