---
kind: logging_system
name: Logging System — Ad-hoc console.log with no framework
category: logging_system
scope:
    - '**'
source_files:
    - package.json
    - astro.config.mjs
    - nginx.conf
    - nginx/security-headers.conf
    - Dockerfile
    - strapi/Dockerfile
    - scripts/staging-sink.mjs
    - src/lib/correo.ts
    - src/lib/free-acquisition-handler.ts
    - src/lib/reservas-grant-handler.ts
    - src/pages/api/assets/[assetKey]/download.ts
    - src/pages/api/auth/magic-request.ts
---

## What system/approach is used

The repository has **no dedicated logging framework or logger abstraction**. There is no `winston`, `pino`, `bunyan`, `log4js`, `morgan`, `signale`, or similar dependency in the application code, and no import of a logger module anywhere under `src/`.

All runtime output is produced directly via Node's built-in `console` API (`console.log`, `console.error`, `console.warn`, `console.info`). No central logger initialization file exists; there is no `log/` or `logging/` directory in the source tree.

## Key files and packages

- `package.json` / `astro.config.mjs` — no logging library declared as a dependency.
- `nginx.conf` + `nginx/security-headers.conf` — nginx-level access/error logs are configured at the reverse-proxy layer (outside the Node app).
- `Dockerfile` and `strapi/Dockerfile` — containerize the Astro BFF and Strapi; stdout/stderr from the processes is the only structured log sink.
- `scripts/staging-sink.mjs` — a staging-only SMTP/HTTP sink that prints `[staging-sink] ...` messages via `console.log`; not part of production runtime.

Representative production usages found in `src/`:
- `src/lib/correo.ts` — `console.info('[correo] SMTP no configurado; ...')` when magic-link or welcome email is skipped.
- `src/lib/free-acquisition-handler.ts` — `console.warn('[adquirir-gratis] Concesión registrada pero falló correo de verificación:', ...)`. 
- `src/lib/reservas-grant-handler.ts` — `console.warn('[access-grant] ...')` and `console.error('[integrations/reservas/access-grant] Error:', err?.message || err)`.
- `src/pages/api/assets/[assetKey]/download.ts` — `console.error('[asset-download] SHA-256 mismatch para assetKey:', assetKey)` and `console.error('[asset-download] Error inesperado:', err?.message || err)`.
- `src/pages/api/auth/magic-request.ts` — `console.error('[magic-request] Error enviando email:', err?.message || err)`.

Scripts under `scripts/` and `docs/kh-11/laboratorio/` use the same pattern extensively (e.g. `scripts/reconcile-kh05.mjs`, `scripts/seed-kh-backfill.mjs`, `scripts/kh11-staging/formacion.cjs`, `scripts/kh11-staging/proxy.cjs`, `scripts/kh11-staging/reservas.cjs`, `scripts/kh11-staging/verify-kh11-acceptance.mjs`, `docs/kh-11/laboratorio/runner-formacion.cjs`, `runner-reservas-servicio.cjs`, `runner-strapi-real.cjs`).

## Architecture and conventions

- **No shared logger.** Each call site writes its own string, typically prefixed with a bracketed module tag such as `[correo]`, `[adquirir-gratis]`, `[access-grant]`, `[integrations/reservas/access-grant]`, `[asset-download]`, `[magic-request]`, `[staging-sink]`, `[copy-katex]`, `RECONCILE_KH05_ERROR:`, `BACKFILL_FAILED:`.
- **Level usage is ad-hoc:** `console.error` is used for failures and unexpected conditions; `console.warn` for degraded-but-non-fatal cases (e.g. mail send failure after granting access); `console.info` for informational skips (SMTP not configured); `console.log` for normal progress/status lines.
- **No structured fields.** Messages are plain template strings; there is no JSON envelope, no correlation/request ID, no timestamp injected by the application, and no log level field.
- **No log rotation or sink configuration** inside the Node process. Output goes to stdout/stderr, which Docker/nginx capture.
- **Strapi side** uses Strapi's default internal logging (not instrumented by this repo's code) — the repo configures Strapi via `strapi/config/server.ts`, `strapi/config/admin.ts`, `strapi/config/database.ts`, `strapi/config/plugins.ts`, `strapi/config/middlewares.ts`, but does not install or configure an external logger.

## Conventions and constraints

Observed patterns (descriptive):
- Call sites prefix messages with a short `[module-name]` tag so that raw stdout can be grepped per subsystem.
- Errors include `err?.message || err` to avoid printing `undefined` when the caught value is not an `Error` object.
- Staging scripts emit sentinel strings like `READY-KH11-FORMACION`, `READY-KH11-PROXY`, `READY-KH11-RESERVAS`, `ALL_E2E_CHECKS_PASSED:`, `ALL_KH02_E2E_PASSED:` that downstream orchestrators parse.

Enforced rules (none found): there is no lint rule, no shared logger module, no documented logging convention, and no CI check that enforces structured logging or forbids `console.log`. The author guidelines do not mention logging either, so no policy applies here beyond the observed ad-hoc convention.