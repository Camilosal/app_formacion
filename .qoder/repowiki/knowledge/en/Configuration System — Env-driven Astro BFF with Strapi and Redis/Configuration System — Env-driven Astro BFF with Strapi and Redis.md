---
kind: configuration_system
name: Configuration System — Env-driven Astro BFF with Strapi and Redis
category: configuration_system
scope:
    - '**'
source_files:
    - .env.example
    - package.json
    - Dockerfile
    - astro.config.mjs
    - nginx.conf
    - nginx/security-headers.conf
    - docker-compose.staging.yml
    - strapi/config/server.ts
    - strapi/config/database.ts
    - src/lib/redis.ts
    - src/lib/auth.ts
    - src/lib/correo.ts
    - src/lib/free-acquisition-handler.ts
    - src/lib/kh-ha.ts
    - src/lib/kh-rag-qdrant.ts
    - src/lib/certificado-emision.ts
---

## What system/approach is used

The repository has no dedicated configuration library (no `dotenv`, no `.env` loader, no YAML/TOML config files for the app). Runtime configuration is loaded directly from Node `process.env` at module load time across the Astro BFF (`src/lib/*.ts`) and the Strapi instance (`strapi/config/*.ts`). The only declarative configuration files are:
- `astro.config.mjs` — Astro runtime site URL and adapter settings.
- `nginx.conf` + `nginx/security-headers.conf` — reverse proxy, rate limits, security headers, and staging robots header injection.
- `docker-compose.staging.yml` — the single source of truth for environment variables per service in staging.
- `.env.example` — a template listing every expected env var (not consumed by the code).

Secrets and connection strings are passed as Docker/container environment variables; there is no secret manager or encrypted file in the repo.

## Key files and packages

- `package.json` — declares `"type": "module"`, `engines.node >=26.0.0`, and scripts `dev`/`build`/`start` (`node ./dist/server/entry.mjs`).
- `Dockerfile` — two-stage build (Node 26 Alpine), copies `dist`, `node_modules`, `public`, `nginx.conf`, `nginx/security-headers.conf`; creates `/app/private-files` dirs owned by `astro:astro` with mode `750`; runs Astro on port `4328` behind nginx on port `80` via `/start.sh`.
- `astro.config.mjs` — reads `APP_URL` for `site`, sets `output: 'server'`, adapter `@astrojs/node` in `standalone` mode, Tailwind plugin, and `security.checkOrigin: false`.
- `nginx.conf` — upstream `astro_backend` at `127.0.0.1:4328`, `limit_req_zone` for `general` (300r/m) and `auth_magic` (20r/m), blocks `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files`, `/app/private-files`; proxies `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` to Strapi at `http://formacion_strapi:1337`.
- `nginx/security-headers.conf` — X-Frame-Options, X-Content-Type-Options, XSS-Protection, Referrer-Policy, Permissions-Policy, HSTS, CSP.
- `docker-compose.staging.yml` — defines `formacion_staging_db` (postgres), `formacion_staging_redis`, `formacion_staging_sink`, `formacion_staging_strapi`, `formacion_staging_app`; maps all secrets through `${STAGING_*}` vars.
- `strapi/config/server.ts` — `host`, `port`, `app.keys` (from `APP_KEYS` array), `url`, `proxy: true`.
- `strapi/config/database.ts` — Postgres client with `DATABASE_HOST/PORT/NAME/USERNAME/PASSWORD` and pool min/max.
- `src/lib/redis.ts` — singleton ioredis client built from `REDIS_URL` with `REDIS_KEY_PREFIX` (`frm:` default); graceful degradation when Redis is unreachable.
- `.env.example` — documents the full env surface: `APP_URL`, `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL`, `RESERVAS_API_URL`, `RESERVAS_PUBLIC_URL`, `RESERVAS_SYNC_TOKEN`, `FORMACION_CACHE_SECRET`, `FORMACION_RESERVAS_HMAC_SECRET`, `FORMACION_RESERVAS_SSO_SECRET`, `FORMACION_IWAGRANJA_SSO_SECRET`, `ADMIN_USER`, `ADMIN_PASS_HASH`, `SMTP_*`, `N8N_FORMACION_WEBHOOK_URL`.

## Architecture and conventions

**Single env-var surface.** Every runtime value is read from `process.env` inside the consuming module. There is no central config object. Examples observed:
- `src/lib/auth.ts` reads `ADMIN_COOKIE_NAME`, `ADMIN_USER`, `ADMIN_PASS_HASH`, `OPERADORES_JSON_B64` / `OPERADORES_JSON`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS`, `ADMIN_PASS`.
- `src/lib/correo.ts` reads `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_IGNORE_TLS`.
- `src/lib/free-acquisition-handler.ts` reads `RESERVAS_API_URL`, `APP_URL`.
- `src/lib/kh-ha.ts` reads `HOME_ASSISTANT_URL`, `HOME_ASSISTANT_TOKEN`, `HOME_ASSISTANT_ENTITY_ALLOWLIST`.
- `src/lib/kh-rag-qdrant.ts` reads `QDRANT_URL`.
- `src/lib/certificado-emision.ts` reads `APP_URL`, `FORMACION_CACHE_SECRET` / `FORMACION_RESERVAS_HMAC_SECRET`.

**Default fallbacks per var.** Each `process.env.X || '<default>'` pattern provides a safe local/default value (e.g. `REDIS_URL` defaults to `redis://redis_app:6379`, `SMTP_PORT` to `587`, `ADMIN_USER` to `admin`). This means the app can start without any env vars, but production requires them.

**Staging-only toggles.** `docker-compose.staging.yml` injects `APP_ENV=staging`, `STAGING_NOINDEX=1`, `WOMPI_ENV=sandbox`, plus per-service cookie names (`PORTAL_COOKIE_NAME`, `ADMIN_COOKIE_NAME`), `REDIS_KEY_PREFIX=frm_stg:`, and SMTP sink addresses. These are not referenced anywhere in `src/lib` except where generic names like `APP_URL`/`REDIS_URL` are used — the prefixing is isolated to compose.

**Redis key isolation.** `REDIS_KEY_PREFIX` (default `frm:`) is prepended to every cache key in `cacheGet`/`cacheSet`/`cacheInvalidatePattern`, allowing separate environments to share a Redis instance safely.

**Strapi env via `@strapi/utils.env`.** Strapi configs use `env('VAR', default)` and `env.int('VAR', default)` rather than raw `process.env`, which is the Strapi-recommended way to read container env.

**Nginx runtime toggle.** The Dockerfile's `/start.sh` writes `/etc/nginx/snippets/staging-robots.conf` based on `STAGING_NOINDEX=1`, adding `X-Robots-Tag: noindex, nofollow, noarchive` for staging builds.

**Security posture.** `nginx/security-headers.conf` enforces HSTS, CSP, frame options, referrer policy, permissions policy. `nginx.conf` blocks Strapi admin endpoints and private file paths at the edge. `astro.config.mjs` disables `checkOrigin` (intended for dev/local).

## Conventions and constraints

- **All application configuration is via environment variables.** No `.env` loader is imported; values are read from `process.env` at import time in each module.
- **Every env var has a documented default** in the consuming module (`|| '<default>'`), so missing vars degrade gracefully rather than crash.
- **Environment-specific overrides live exclusively in `docker-compose.staging.yml`** (and the root `Dockerfile`'s `ENV APP_GIT_SHA`); there is no per-environment config file convention beyond that.
- **Secrets are never committed.** Only `.env.example` (with empty values) is tracked; real values come from compose or the deployment platform.
- **Redis keys are namespaced** by `REDIS_KEY_PREFIX` (default `frm:`) to isolate environments sharing one Redis instance.
- **Strapi configuration uses `env()` helpers** from `@strapi/utils` instead of direct `process.env` access.
- **Node engine constraint:** `package.json` requires `node >=26.0.0`; the Dockerfile uses `node:26-alpine` consistently.
- **Build-time vs run-time split:** `APP_GIT_SHA` is injected at build time via `ARG GIT_SHA` and exposed as an env var; runtime config is entirely post-build via env/compose.