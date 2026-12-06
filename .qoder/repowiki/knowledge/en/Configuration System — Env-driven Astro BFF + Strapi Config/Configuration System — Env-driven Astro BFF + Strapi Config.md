---
kind: configuration_system
name: Configuration System — Env-driven Astro BFF + Strapi Config
category: configuration_system
scope:
    - '**'
source_files:
    - .env.example
    - astro.config.mjs
    - package.json
    - src/lib/strapi.ts
    - src/lib/redis.ts
    - src/lib/auth.ts
    - src/lib/correo.ts
    - src/lib/certificado-emision.ts
    - src/lib/free-acquisition-handler.ts
    - src/lib/kh-ha.ts
    - src/lib/kh-rag-qdrant.ts
    - strapi/config/server.ts
    - strapi/config/database.ts
    - strapi/config/admin.ts
    - strapi/config/plugins.ts
    - strapi/config/middlewares.ts
    - strapi/config/api.ts
    - nginx.conf
    - nginx/security-headers.conf
    - Dockerfile
    - docker-compose.staging.yml
---

## What system/approach is used

The project has **no centralized configuration library**. Runtime configuration is loaded directly from `process.env` at module load time across both the Astro BFF (`src/lib/*.ts`) and the Strapi content hub (`strapi/config/*.ts`). The `.env.example` file documents every supported variable; there is no `.env` committed, so values are supplied by Docker / docker-compose or the deployment environment.

Two parallel configuration surfaces exist:

1. **Astro BFF** — `astro.config.mjs`, `package.json` scripts, and ~20 modules under `src/lib/` read `process.env` directly (e.g. `STRAPI_URL`, `REDIS_URL`, `APP_URL`, `SMTP_*`, `RESERVAS_*`, `FORMACION_*`, `BIOCORRAL_*`, `ADMIN_*`, `QDRANT_*`).
2. **Strapi hub** — standard Strapi v5 config files under `strapi/config/` (`server.ts`, `database.ts`, `admin.ts`, `plugins.ts`, `middlewares.ts`, `api.ts`) using Strapi's `env()` helper with typed defaults.

Environment variables are also injected into the container via `docker-compose.staging.yml` and baked into the image through the `Dockerfile` ARGs (`GIT_SHA` → `APP_GIT_SHA`) and runtime env vars (`STAGING_NOINDEX`, `NODE_ENV`, `HOST`, `PORT`).

## Key files and packages

- `.env.example` — canonical inventory of all supported env vars for the BFF.
- `astro.config.mjs` — Astro site URL, server output mode, Node adapter, Tailwind integration, security origin check.
- `package.json` — `type: "module"`, `engines.node >=26`, `start: node ./dist/server/entry.mjs`, `test: node --test tests/*.test.mjs`.
- `src/lib/strapi.ts` — reads `STRAPI_URL` / `STRAPI_TOKEN`; builds headers, query params, timeouts, and error messages for all Strapi REST calls.
- `src/lib/redis.ts` — reads `REDIS_URL`, `REDIS_KEY_PREFIX` (default `frm:`); singleton client with retry strategy and silent degradation on connection failure.
- `src/lib/auth.ts` — reads `ADMIN_USER`, `ADMIN_PASS_HASH`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS`, `ADMIN_COOKIE_NAME`, `OPERADORES_JSON_B64`.
- `src/lib/correo.ts` — reads `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_IGNORE_TLS`.
- `src/lib/certificado-emision.ts` — reads `APP_URL`, `FORMACION_CACHE_SECRET`, `FORMACION_RESERVAS_HMAC_SECRET`.
- `src/lib/free-acquisition-handler.ts` — reads `RESERVAS_API_URL`, `APP_URL`.
- `src/lib/kh-ha.ts` — reads `HOME_ASSISTANT_URL`, `HOME_ASSISTANT_TOKEN`, `HOME_ASSISTANT_ENTITY_ALLOWLIST`.
- `src/lib/kh-rag-qdrant.ts` — reads `QDRANT_URL`.
- `strapi/config/server.ts` — `HOST`, `PORT`, `APP_KEYS`, `APP_URL`, `proxy: true`.
- `strapi/config/database.ts` — `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USERNAME`, `DATABASE_PASSWORD`, `DATABASE_SSL`, pool min/max.
- `strapi/config/admin.ts` — `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY`.
- `strapi/config/plugins.ts` — `JWT_SECRET` for `users-permissions` (fallback `formacion-jwt-secret-change-me`).
- `strapi/config/middlewares.ts` — body limits (`formLimit: 100mb`, `jsonLimit: 10mb`, `textLimit: 10mb`, `maxFileSize: 100MB`), session, CORS, security.
- `strapi/config/api.ts` — `rest.defaultLimit: 50`, `maxLimit: 200`, `withCount: true`.
- `nginx.conf` — rate limiting zones (`general: 300r/m`, `auth_magic: 20r/m`), proxy rules, private path blocking, gzip, health endpoint.
- `nginx/security-headers.conf` — included by nginx and Dockerfile.
- `Dockerfile` — build stage (`node:26-alpine`, `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`), production stage installs nginx/poppler-utils, copies `nginx.conf` to `/etc/nginx/http.d/default.conf`, creates `/app/private-files/recursos` and `.../evidencias`, sets `APP_GIT_SHA`, writes `/start.sh` which conditionally emits `X-Robots-Tag: noindex, nofollow, noarchive` when `STAGING_NOINDEX=1`, then runs nginx + Astro entry.
- `docker-compose.staging.yml` — defines `formacion_staging_db`, `formacion_staging_redis`, `formacion_staging_sink`, `formacion_staging_strapi`, `formacion_staging_app`; maps all env vars per service; aliases `formacion_strapi` DNS name.

## Architecture and conventions

- **Single source of truth = `.env.example` + docker-compose.** No schema validation library is used; defaults are duplicated in code and in compose. New env vars must be added to `.env.example` and to the relevant compose block.
- **Defaults are defensive.** Every `process.env.X || '...'` call provides a safe default (e.g. `REDIS_URL || 'redis://redis_app:6379'`, `STRAPI_URL || 'http://formacion_strapi:1337'`, `SMTP_PORT || '587'`). This lets the app start even without a full env file.
- **Secrets vs. non-secrets naming.** Secrets use `*_SECRET` / `*_TOKEN` / `*_PASSWORD` suffixes (`STRAPI_TOKEN`, `FORMACION_CACHE_SECRET`, `FORMACION_RESERVAS_HMAC_SECRET`, `FORMACION_RESERVAS_SSO_SECRET`, `FORMACION_BIOCORRAL_SSO_SECRET`, `BIOCORRAL_PROJECT_HMAC_SECRET`, `ADMIN_PASS_HASH`, `SMTP_PASS`, `QDRANT_API_KEY`, `STAGING_*_SECRET`). Non-secrets use plain names (`APP_URL`, `STRAPI_URL`, `REDIS_URL`, `SMTP_HOST`, `QDRANT_URL`).
- **Per-environment isolation via key prefixes.** Redis keys are prefixed by `REDIS_KEY_PREFIX` (default `frm:`, staging overrides to `frm_stg:`) so staging and prod share one Redis instance safely.
- **Silent degradation for optional services.** Redis connection failures set `connectionFailed = true` and return `null` from `getRedis()`, so cache misses degrade to live calls rather than errors. SMTP is similarly guarded by presence checks.
- **Strapi env() typing.** All Strapi configs import `@strapi/utils` env type and use `env('KEY', default)` / `env.int(...)` / `env.bool(...)` / `env.array(...)` for typed access.
- **Nginx as the single ingress.** `nginx.conf` proxies `/` to Astro on port 4328, `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` to Strapi on `http://formacion_strapi:1337`, blocks `users-permissions` and `content-type-builder` with 403, and blocks `/uploads/privado`, `/private-files`, `/app/private-files`. Rate limiting is applied globally (`general`) and per-endpoint (`auth_magic`).
- **Staging toggle via env.** `STAGING_NOINDEX=1` causes `/start.sh` to emit an `X-Robots-Tag: noindex, nofollow, noarchive` header; `STAGING_DB_PASSWORD` and other `STAGING_*` vars are substituted from the host shell.
- **Health endpoints.** Astro exposes `/api/health`; Docker HEALTHCHECK probes it via `wget -q --spider http://127.0.0.1/api/health`. Strapi exposes `/_health` probed by compose.

## Conventions and constraints

- **No dotenv parsing at runtime.** Modules read `process.env` directly; there is no `.env` loader. Values must be present in the process environment (Docker/env file/shell).
- **All env vars documented in `.env.example`.** Any new configuration point should be added there alongside its default value.
- **Strapi config files are the only place to configure Strapi.** `server.ts`, `database.ts`, `admin.ts`, `plugins.ts`, `middlewares.ts`, `api.ts` follow the Strapi v5 convention of exporting a function receiving `{ env }`.
- **Redis is optional and prefix-scoped.** Consumers must go through `src/lib/redis.ts` (`cacheGet`/`cacheSet`/`cacheInvalidatePattern`) rather than instantiating ioredis directly, ensuring consistent prefixing and degradation.
- **Strapi client goes through `src/lib/strapi.ts`.** It normalizes URLs (trailing slash removal), attaches `Authorization: Bearer <STRAPI_TOKEN>` only when set, and applies uniform `AbortSignal.timeout` (10s GET/PUT/POST/DELETE, 15s action, 25s upload, 3s health).
- **Nginx security policy is enforced at the edge.** Direct access to Strapi admin routes and private uploads is blocked at the nginx layer regardless of application config.
- **Image reproducibility.** `Dockerfile` pins `node:26-alpine`, sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1`, uses `npm ci --legacy-peer-deps`, and `npm prune --omit=dev` to drop dev deps from the production image.
- **Test runner expects ESM.** `package.json` script `test: node --test tests/*.test.mjs` requires `.mjs` test files; this is the enforced convention for running unit tests.