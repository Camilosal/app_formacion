---
kind: logging_system
name: Logging System — Ad-hoc console.log with no framework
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
---

## What system/approach is used

The repository has **no dedicated logging framework**. There is no `pino`, `winston`, `bunyan`, `morgan`, `signale`, `chalk`, or `debug` dependency in `package.json` (only `@astrojs/node`, `astro`, `ioredis`, `katex`, `nanoid`, `nodemailer`, `pdf-lib`, `qrcode`, `react`, `react-dom`, `tailwindcss` as runtime deps, plus Playwright/axe/TS dev deps). No `log/` or `logging/` directory exists under `src/`. The only logging mechanism is the Node.js built-in `console.*` methods.

## Key files and packages

- `package.json` — declares no logging library; the app runs via `node ./dist/server/entry.mjs` (Astro server entry).
- `src/lib/correo.ts` — uses `console.info('[correo] ...')` when SMTP is not configured.
- `src/lib/free-acquisition-handler.ts` — uses `console.warn('[adquirir-gratis] ...')` on mail-send failure.
- `src/lib/reservas-grant-handler.ts` — uses `console.warn('[access-grant] ...')` and `console.error('[integrations/reservas/access-grant] Error:', err?.message || err)`.
- `src/pages/api/assets/[assetKey]/download.ts` — uses `console.error('[asset-download] SHA-256 mismatch ...')` and `console.error('[asset-download] Error inesperado:', ...)`. This is the most complete example of a structured-ish prefix + error message pattern.
- `src/pages/api/auth/magic-request.ts` — uses `console.error('[magic-request] Error enviando email:', err?.message || err)`.

## Architecture and conventions

- **No central logger module.** Each call site imports nothing for logging and calls `console` directly.
- **Tagged prefixes** are used consistently to identify the origin of a log line. The observed tags are `[correo]`, `[adquirir-gratis]`, `[access-grant]`, `[integrations/reservas/access-grant]`, `[asset-download]`, `[magic-request]`. These are string literals embedded in each call site rather than derived from a logger context.
- **Level usage is ad-hoc**: `console.error` is used for failures (mail send errors, SHA-256 mismatches, unexpected errors); `console.warn` is used for partial failures (grant activated but mail failed); `console.info` is used for informational skips (SMTP not configured). There is no `console.debug` usage observed.
- **Error payloads** are logged by extracting `err?.message || err` so that non-Error values still produce a readable string.
- **No log levels configuration**, no structured JSON output, no correlation IDs, no request-scoped context, and no sink routing (stdout/stderr/file) beyond what Node's default `console` provides.

## Conventions and constraints

Observed conventions (descriptive):
- Logging call sites use a bracketed tag prefix matching the module or feature (`[module-name]`) followed by a human-readable message.
- Errors are logged with `console.error` and include `err?.message || err` rather than the raw exception object.
- Non-fatal degradation paths (e.g., mail delivery failure after a successful grant) use `console.warn`; fatal/unexpected paths use `console.error`.

Enforced rules: none. There is no lint rule, test, or configuration that enforces the presence, format, or level of these logs. Because there is no logging abstraction, adding a real logger would require touching every call site individually.

## Infrastructure notes

- Nginx config (`nginx.conf`, `nginx/security-headers.conf`) does not add access/error log directives beyond defaults.
- Dockerfile / `docker-compose.staging.yml` do not mount or redirect Node stdout/stderr into a file; logs therefore go to the container runtime log driver.
- Strapi side (`strapi/config/server.ts`, `strapi/config/admin.ts`) is not part of this BFF logging concern; Strapi manages its own internal logs separately.