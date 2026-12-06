---
kind: configuration_system
name: Configuration System — Env-driven Astro BFF, Strapi and Nginx
category: configuration_system
scope:
    - '**'
source_files:
    - .env.example
    - astro.config.mjs
    - package.json
    - Dockerfile
    - docker-compose.staging.yml
    - nginx.conf
    - nginx/security-headers.conf
    - strapi/config/server.ts
    - strapi/config/database.ts
    - strapi/config/admin.ts
    - src/lib/redis.ts
    - src/lib/auth.ts
    - src/lib/correo.ts
    - src/lib/kh-ha.ts
    - src/lib/kh-rag-qdrant.ts
    - src/lib/free-acquisition-handler.ts
---

## What system/approach is used

The repository has no dedicated configuration library. Runtime configuration is loaded directly from Node.js `process.env` at module load time across three layers:

1. **Astro BFF** (`src/lib/*.ts`, `astro.config.mjs`) reads `process.env` variables such as `APP_URL`, `STRAPI_URL`, `REDIS_URL`, `RESERVAS_API_URL`, `FORMACION_CACHE_SECRET`, `BIOCORRAL_*_SSO_SECRET`, `ADMIN_USER`, `ADMIN_PASS_HASH`, `SMTP_*`, `QDRANT_URL`, `HOME_ASSISTANT_*`, `WOMPI_ENV`, `PRIVATE_FILES_DIR`, `PORTAL_COOKIE_NAME`, `ADMIN_COOKIE_NAME`, `OPERADORES_JSON_B64`, `N8N_FORMACION_WEBHOOK_URL`.
2. **Strapi** (`strapi/config/server.ts`, `database.ts`, `admin.ts`) uses Strapi's built-in `env()` helper to read `HOST`, `PORT`, `APP_KEYS`, `APP_URL`, `DATABASE_*`, `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY`, `NODE_ENV`.
3. **Nginx** (`nginx.conf`, `nginx/security-headers.conf`) is configured statically; the only runtime switch is the `STAGING_NOINDEX` environment variable consumed by the Docker entrypoint script.

There is no `.env` file committed (only `.env.example`); secrets are injected via Docker Compose `environment:` blocks or container runtime env vars.

## Key files and packages

- `.env.example` — canonical inventory of every expected env var with defaults.
- `astro.config.mjs` — sets `site: process.env.APP_URL || 'https://formacion.iwage.co'` and disables `checkOrigin`.
- `package.json` — declares `type: "module"`, `engines.node >= 26.0.0`, and `start: node ./dist/server/entry.mjs`.
- `Dockerfile` — two-stage build; entrypoint `/start.sh` writes a conditional `staging-robots.conf` based on `STAGING_NOINDEX`, then runs nginx + `node ./dist/server/entry.mjs`.
- `docker-compose.staging.yml` — single source of truth for staging env vars (DB, Redis, Strapi tokens, SMTP, Qdrant, Wompi sandbox, cookie names, cache secret).
- `nginx.conf` — rate-limit zones, proxy rules, health check path, Strapi admin proxy, static asset caching.
- `nginx/security-headers.conf` — CSP, HSTS, X-Frame-Options, Referrer-Policy, Permissions-Policy.
- `strapi/config/server.ts`, `database.ts`, `admin.ts` — Strapi env-backed config.
- `src/lib/redis.ts` — singleton Redis client built from `REDIS_URL` + `REDIS_KEY_PREFIX` (default `frm:`), with silent degradation when connection fails.
- `src/lib/auth.ts` — operator auth config from `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_ROLE`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS`, `ADMIN_COOKIE_NAME`, `OPERADORES_JSON_B64`.
- `src/lib/correo.ts` — SMTP config from `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_IGNORE_TLS`.
- `src/lib/kh-ha.ts` — Home Assistant config from `HOME_ASSISTANT_URL`, `HOME_ASSISTANT_TOKEN`, `HOME_ASSISTANT_ENTITY_ALLOWLIST`.
- `src/lib/kh-rag-qdrant.ts` — Qdrant config from `QDRANT_URL`.
- `src/lib/free-acquisition-handler.ts` — `RESERVAS_API_URL`, `APP_URL`.

## Architecture and conventions

- **Environment-first, no config loader.** Every module reads `process.env` directly at import time; there is no central config object, schema validation, or typed config store. Defaults are provided inline via `||` fallbacks.
- **`.env.example` as the contract.** The example file lists all supported keys with sensible defaults; it is the authoritative reference for what can be overridden in any deployment.
- **Per-service env namespaces.** Variables are grouped by consumer: `FORMACION_*` (cache/HMAC/SSO secrets), `BIOCORRAL_*` (brand-specific HMAC/slugs/SSO), `RESERVAS_*` (reservations API URL, public URL, sync token), `SMTP_*` (mail), `QDRANT_*` (vector DB), `HOME_ASSISTANT_*` (IoT), `ADMIN_*` / `PORTAL_*` (operator session cookies and roles), `PRIVATE_FILES_DIR` (local storage root).
- **Staging vs production distinguished by env, not by branch.** `APP_ENV=staging` and `STAGING_NOINDEX=1` plus distinct `REDIS_KEY_PREFIX` (`frm_stg:`) and cookie names (`formacion_staging_session`, `formacion_staging_op_session`) isolate staging state from production.
- **Secrets never committed.** Only `.env.example` is tracked; real values come from `docker-compose.staging.yml` `environment:` blocks or host-level env injection.
- **Redis degrades gracefully.** `src/lib/redis.ts` sets `connectionFailed = true` after retries and returns `null`; callers that use `getRedis()` must handle nullability, so missing Redis does not crash the app.
- **Nginx is the only non-env runtime switch.** `STAGING_NOINDEX=1` causes the entrypoint to write an `X-Robots-Tag: noindex, nofollow, noarchive` header into `/etc/nginx/snippets/staging-robots.conf` before starting nginx.
- **Strapi uses its own env abstraction.** `strapi/config/*.ts` call `env('KEY', default)` rather than `process.env`, keeping Strapi config decoupled from the BFF pattern.

## Conventions and constraints

- All application code is ESM (`"type": "module"` in `package.json`); config modules are plain `.ts` files imported at startup.
- Default values are always supplied inline next to each `process.env` read, so the app starts even without an `.env` file (see `astro.config.mjs` `site`, `src/lib/redis.ts` `REDIS_URL`, `src/lib/correo.ts` `SMTP_PORT`, etc.).
- Cookie names are configurable per environment via `ADMIN_COOKIE_NAME` / `PORTAL_COOKIE_NAME` instead of being hard-coded, allowing staging and production sessions to coexist.
- Redis key prefix is configurable via `REDIS_KEY_PREFIX` (default `frm:`) so staging and production caches never collide.
- `astro.config.mjs` explicitly sets `security.checkOrigin: false`, which relaxes Astro's origin validation — this is intentional for reverse-proxy deployments behind nginx.
- The Dockerfile requires `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` during build to avoid downloading Playwright browsers, and sets `APP_GIT_SHA` from a build arg for traceability.
- Health probing is centralized: `HEALTHCHECK` in `Dockerfile` calls `http://127.0.0.1/api/health`, and nginx exposes the same path without rate limiting.
- Strapi database pool defaults are `min: 2, max: 10` unless overridden by `DATABASE_POOL_MIN` / `DATABASE_POOL_MAX`.
- The author guidelines require that knowledge cards group by business domain and cross both BFF endpoints and Strapi content-types; configuration itself is therefore documented here as a cross-cutting concern shared by those domains.