---
kind: configuration_system
name: Configuration System — Env-driven Astro BFF, Strapi, Nginx & Docker
category: configuration_system
scope:
    - '**'
source_files:
    - .env.example
    - astro.config.mjs
    - package.json
    - src/lib/redis.ts
    - src/lib/private-storage.mjs
    - src/lib/auth.ts
    - src/lib/correo.ts
    - src/lib/kh-ha.ts
    - src/lib/kh-rag-qdrant.ts
    - src/lib/certificado-emision.ts
    - strapi/config/server.ts
    - strapi/config/database.ts
    - strapi/config/admin.ts
    - strapi/config/plugins.ts
    - strapi/Dockerfile
    - nginx.conf
    - Dockerfile
    - docker-compose.staging.yml
---

## What system/approach is used

The repository has **no centralized configuration library**. Runtime configuration is loaded directly from `process.env` at module load time across three layers:

1. **Astro BFF** (`src/`) — every service reads its own env vars via `process.env.X || default`. There is no `.env` loader; `.env.example` documents the surface.
2. **Strapi content hub** (`strapi/config/*.ts`) — uses Strapi's built-in `env()` helper with typed defaults (`env('KEY', 'default')`, `env.int()`, `env.bool()`, `env.array()`).
3. **Nginx + Docker** — `nginx.conf` and `Dockerfile` / `docker-compose.staging.yml` inject environment variables into containers and generate runtime snippets (e.g. `staging-robots.conf`).

There are **no feature flags, no config files per environment, no YAML/TOML manifests** for the application itself. Secrets are passed as plain environment variables (JWT secrets, HMAC keys, SMTP passwords). The only "typed" layer is Strapi's `env()` helper.

## Key files and packages

- `.env.example` — canonical inventory of all env vars consumed by the BFF (22 keys: `APP_URL`, `STRAPI_URL`, `STRAPI_TOKEN`, `REDIS_URL`, `RESERVAS_*`, `FORMACION_*`, `BIOCORRAL_*`, `ADMIN_*`, `SMTP_*`, `N8N_FORMACION_WEBHOOK_URL`).
- `astro.config.mjs` — reads `process.env.APP_URL` for `site`; sets `output: 'server'`, adapter `@astrojs/node` in `standalone` mode, Tailwind via Vite plugin.
- `package.json` — ESM-only (`"type": "module"`), `engines.node >= 26.0.0`, scripts `dev`/`build`/`start`/`test` (`node --test tests/*.test.mjs`).
- `src/lib/redis.ts` — singleton Redis client from `ioredis`, keyed by `REDIS_URL` (default `redis://redis_app:6379`), global prefix `REDIS_KEY_PREFIX` (default `frm:`); graceful degradation on connection failure.
- `src/lib/private-storage.mjs` — filesystem storage rooted at `PRIVATE_FILES_DIR` (default `/app/private-files`); writes under `recursos/<slug>/<semver>` and `evidencias/<subject>/<entregaId>` with `sha256` checksums and `0o640` file mode.
- `src/lib/auth.ts` — admin operator auth from `ADMIN_USER`, `ADMIN_PASS_HASH` (or plaintext `ADMIN_PASS`), `ADMIN_COOKIE_NAME`, `OPERADORES_JSON_B64`, `ADMIN_ROLE`, `ADMIN_EDITORIAL_ROLE`, `ADMIN_CAN_REVIEW_EVIDENCIAS`, `ADMIN_MARCAS`, `ADMIN_PROGRAMAS`.
- `src/lib/correo.ts` — SMTP via `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`, `SMTP_IGNORE_TLS`.
- `src/lib/kh-ha.ts` — Home Assistant integration via `HOME_ASSISTANT_URL`, `HOME_ASSISTANT_TOKEN`, `HOME_ASSISTANT_ENTITY_ALLOWLIST`.
- `src/lib/kh-rag-qdrant.ts` — vector store via `QDRANT_URL`, `QDRANT_COLLECTION`, `QDRANT_API_KEY`.
- `src/lib/certificado-emision.ts` — cache secret fallback chain `FORMACION_CACHE_SECRET || FORMACION_RESERVAS_HMAC_SECRET || 'hub-cert'`.
- `strapi/config/server.ts` — `HOST`, `PORT`, `APP_KEYS`, `APP_URL`, `proxy: true`.
- `strapi/config/database.ts` — Postgres via `DATABASE_HOST|PORT|NAME|USERNAME|PASSWORD|SSL` plus pool min/max.
- `strapi/config/admin.ts` — `ADMIN_JWT_SECRET`, `API_TOKEN_SALT`, `TRANSFER_TOKEN_SALT`, `ENCRYPTION_KEY`.
- `strapi/config/plugins.ts` — `users-permissions.jwtSecret` from `JWT_SECRET` (fallback `formacion-jwt-secret-change-me`).
- `strapi/Dockerfile` — builds Strapi v5 admin panel with `NODE_OPTIONS=--max-old-space-size=4096`, copies JSON schemas/components into `dist/src/`.
- `nginx.conf` — reverse proxy to Astro backend on port 4328, rate-limiting zones (`general: 300r/m`, `auth_magic: 20r/m`), blocks Strapi admin endpoints (`/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files`, `/app/private-files`), proxies `/admin` and `/content-manager|/upload|/i18n|/email` to Strapi.
- `nginx/security-headers.conf` — included by nginx and Dockerfile.
- `Dockerfile` — two-stage build (`node:26-alpine`), installs nginx + poppler-utils, creates `astro` user (uid 1001), mounts `/app/private-files`, generates `staging-robots.conf` based on `STAGING_NOINDEX`, runs nginx then `node ./dist/server/entry.mjs`.
- `docker-compose.staging.yml` — defines `formacion_staging_db`, `formacion_staging_redis`, `formacion_staging_sink`, `formacion_staging_strapi`, `formacion_staging_app`; maps all env vars listed above; exposes healthchecks and resource limits.

## Architecture and conventions

- **Single source of truth = `process.env`**. Each module declares its own defaults inline (`process.env.X || 'default'`). No shared config object is constructed.
- **Defaults are defensive**: every critical var has a sensible local default so the app can start without external services (Redis degrades silently, SMTP falls back to a placeholder sender, Strapi DB defaults to `sostenibilidad_db`).
- **Secrets are flat env vars**, never files or mounted configs. Examples: `FORMACION_CACHE_SECRET`, `FORMACION_RESERVAS_HMAC_SECRET`, `FORMACION_RESERVAS_SSO_SECRET`, `FORMACION_BIOCORRAL_SSO_SECRET`, `BIOCORRAL_PROJECT_HMAC_SECRET`, `ADMIN_PASS_HASH`, `STRAPI_TOKEN`.
- **Per-environment isolation** is achieved through compose overrides and variable prefixes rather than config files: staging compose sets `APP_ENV=staging`, `STAGING_NOINDEX=1`, `WOMPI_ENV=sandbox`, and renames cookies (`PORTAL_COOKIE_NAME`, `ADMIN_COOKIE_NAME`) to avoid collisions.
- **Strapi uses its own env abstraction** (`env('KEY', default)`) inside `strapi/config/*.ts`, which is separate from Node's `process.env`. Strapi also reads standard `DATABASE_*` and `APP_*` vars.
- **Runtime snippet generation**: `Dockerfile` writes `staging-robots.conf` at container start based on `STAGING_NOINDEX`, showing that even nginx behavior is driven by env.
- **No `.env` file is committed**; only `.env.example` exists. Production values come from compose/env injection.

## Conventions and constraints

- **Convention**: each service/module owns its own env var names and defaults; there is no central registry. New integrations add their own `process.env.*` lines (see `kh-ha.ts`, `kh-rag-qdrant.ts`, `correo.ts`).
- **Convention**: sensitive values use `_SECRET` / `_TOKEN` / `_HASH` suffixes (`*_SECRET`, `*_TOKEN`, `*_HASH`) and are documented in `.env.example`.
- **Convention**: Redis keys are globally prefixed via `REDIS_KEY_PREFIX` (default `frm:`) and composed as `${PREFIX}${key}`.
- **Convention**: private files live under `PRIVATE_FILES_DIR` (default `/app/private-files`) with subdirectories `recursos/<slug>/<semver>` and `evidencias/<subject>/<entregaId>`; files written with mode `0o640`, directories `0o750`.
- **Constraint enforced by Dockerfile**: the production image requires `node:26-alpine` (matches `engines.node >= 26.0.0` in `package.json`); dev tools are pruned via `npm prune --omit=dev`.
- **Constraint enforced by nginx**: paths `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files`, `/app/private-files` return 403; `/admin` and `/content-manager|/upload|/i18n|/email` are proxied to Strapi on port 1337.
- **Constraint enforced by docker-compose.staging.yml**: Strapi depends on `formacion_staging_db` being healthy before starting; app depends on strapi, redis, and sink being healthy.
- **Constraint enforced by `astro.config.mjs`**: `security.checkOrigin` is explicitly set to `false` (needed behind reverse proxy).
- **Constraint enforced by `strapi/config/plugins.ts`**: `users-permissions.jwtSecret` defaults to `formacion-jwt-secret-change-me` if `JWT_SECRET` is unset — a deliberate insecure default for local/dev.
- **Testing convention**: unit tests run via `node --test tests/*.test.mjs` (declared in `package.json` `scripts.test`); e2e via Playwright.