---
kind: build_system
name: Build, Packaging & Deployment — Astro BFF + Strapi via Docker/Nginx
category: build_system
scope:
    - '**'
source_files:
    - Dockerfile
    - strapi/Dockerfile
    - package.json
    - astro.config.mjs
    - nginx.conf
    - docker-compose.staging.yml
    - scripts/kh11-staging/staging.sh
    - scripts/kh11-staging/docker-compose.yml
    - scripts/kh11-staging/snapshot.py
    - scripts/kh11-staging/proxy.cjs
    - scripts/kh11-staging/formacion.cjs
    - scripts/kh11-staging/reservas.cjs
    - scripts/kh11-staging/verify-kh11-acceptance.mjs
    - scripts/copy-katex.mjs
    - nginx/security-headers.conf
---

## Overview

The Formación Portal is built as a single-node Astro application (SSR) that serves both the public catalog and the operator panel, with nginx in front of it and a sibling Strapi instance providing content. The build pipeline is driven by npm scripts, two Dockerfiles (root `Dockerfile` for the Astro BFF, `strapi/Dockerfile` for Strapi), a staging `docker-compose.staging.yml`, an nginx configuration, and a set of helper scripts under `scripts/`.

## Build toolchain

- **Astro** (`astro.config.mjs`) is configured with `output: 'server'` and the `@astrojs/node` adapter in `standalone` mode, producing a self-contained `dist/server/entry.mjs` plus `dist/public`. React is enabled through `@astrojs/react`; Tailwind v4 is wired via `@tailwindcss/vite`.
- **npm scripts** in `package.json`:
  - `prebuild`: runs `node scripts/copy-katex.mjs` to copy KaTeX assets into the build tree before Astro compiles.
  - `build`: `astro build`.
  - `start`: `node ./dist/server/entry.mjs`.
  - `test`: `node --test tests/*.test.mjs` (Node's built-in test runner).
  - `e2e` / `e2e:install`: Playwright test runner and Chromium install.
- **TypeScript**: `tsconfig.json` at the root; `.d.mts` declaration files are hand-written alongside each `.mjs` module in `src/lib` (a convention documented by the author guidelines).
- **Engine constraint**: `engines.node >= 26.0.0` pins the runtime to Node 26.

## Container image construction

### Root `Dockerfile` (Astro BFF)

Two-stage Alpine build on `node:26-alpine`:

1. **Build stage** — copies `package.json`/`package-lock.json*`, runs `npm ci --legacy-peer-deps`, then `npm run build`, then `npm prune --omit=dev` to drop dev dependencies from the final image.
2. **Production stage** — installs `nginx`, `libcap`, `curl`, `su-exec`, `poppler-utils`; sets up `/app/private-files/recursos` and `/app/private-files/evidencias` owned by a non-root `astro` user (uid 1001); copies `dist`, `node_modules`, `package.json`, `public`, and the nginx configs (`nginx.conf` → `/etc/nginx/http.d/default.conf`, `nginx/security-headers.conf` → `/etc/nginx/snippets/security-headers.conf`).

Runtime behavior is defined by `/start.sh`:

- Creates private-files directories and fixes ownership.
- If `STAGING_NOINDEX=1`, writes a `staging-robots.conf` snippet that adds `X-Robots-Tag: noindex, nofollow, noarchive`; otherwise creates an empty file.
- Starts nginx in the background, waits 2s, then execs `node ./dist/server/entry.mjs` under `su-exec astro`.
- Exposes port 80; healthcheck probes `http://127.0.0.1/api/health`.
- `HEALTHCHECK` uses `wget --spider`.
- `ARG GIT_SHA` is injected as `APP_GIT_SHA` so the running process can report its commit.

### `strapi/Dockerfile`

- Base `node:26-alpine`, copies `package*.json`, runs `npm ci && npm cache clean --force`, copies source, creates upload dirs.
- Sets `NODE_OPTIONS=--max-old-space-size=4096` (commented as required for the Strapi v5 admin panel build).
- Runs `npm run build` (tsc), then copies `schema.json` and `components/**/*.json` into `dist/src/` because tsc does not emit JSON by default.
- Exposes 1337 and runs `npm start`.

## Runtime composition

### Staging compose (`docker-compose.staging.yml`)

Defines four services on a bridge network `formacion_staging_net`:

- `formacion_staging_db` — `postgres:16-alpine`, database `formacion_staging`, user `formacion_stg_user`, healthcheck via `pg_isready`.
- `formacion_staging_redis` — `redis:7-alpine`, healthcheck via `redis-cli ping`.
- `formacion_staging_sink` — `node:26-alpine` running `scripts/staging-sink.mjs` (SMTP/mailhog-like sink on 8025, healthcheck on `/health`).
- `formacion_staging_strapi` — builds from `./strapi`, binds `127.0.0.1:1351:1337`, mounts `public/uploads` and `private-files`, environment variables for Postgres, JWT secrets, `FORMACION_CACHE_URL=http://formacion_staging_app:80/api/internal/cache-invalidate`, `RESERVAS_API_URL`, `NODE_ENV=production`, memory limit 1536M.
- `formacion_staging_app` — builds from the repo root, binds `127.0.0.1:4338:80`, mounts `private-files`, sets `APP_ENV=staging`, `STAGING_NOINDEX=1`, `WOMPI_ENV=sandbox`, `APP_URL`, `STRAPI_URL`, `REDIS_URL`, cookie names suffixed `_staging`, `PRIVATE_FILES_DIR=/app/private-files`, SMTP pointing at the sink, Qdrant URL/collection, `NODE_ENV=production`, memory limit 512M. Depends on strapi, redis, and sink being healthy.

Volumes: `formacion_staging_pgdata`, `formacion_staging_uploads`, `formacion_staging_private_files`. An external network `negocio_negocio_default` is also attached.

### Nginx reverse proxy (`nginx.conf`)

- Upstream `astro_backend` points at `127.0.0.1:4328`.
- Rate limiting zones: `general` (300r/m) and `auth_magic` (20r/m).
- Real IP resolution from Cloudflare tunnel / Docker bridge via `set_real_ip_from` and `CF-Connecting-IP`.
- Includes `security-headers.conf` and `staging-robots.conf` snippets.
- Gzip enabled for text/json/js/css/svg/font.
- Special locations:
  - `/api/health` proxied without rate limiting or cache headers.
  - 301 redirects for legacy slug renames (`mp-5-principios-tecnologia-consciente`, `escuela-operacion-iwagranja` → `biocorral`).
  - Blocks `users-permissions` and `content-type-builder` with 403.
  - Blocks `/uploads/privado`, `/private-files`, `/app/private-files` with 403.
  - Proxies `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` to `http://formacion_strapi:1337` with `client_max_body_size 100m` and long read timeouts.
  - Proxies `/uploads` to Strapi with `expires 30d` and `Cache-Control: public, immutable`.
  - `/api/auth/magic-request` gets the stricter `auth_magic` rate limit.
  - Catch-all `/` proxies to Astro backend with `limit_req zone=general burst=60 nodelay`.

## Local isolated staging (`scripts/kh11-staging/`)

A self-contained script (`staging.sh`) that provisions an isolated, offline staging environment for KH-11 acceptance testing:

- Uses pinned images (`sha256:...`) for `form_image` and `web_image` and requires them to exist locally (`docker image inspect`).
- Requires both `app_formacion` and `app_reservas` checkouts to be on branch `main`.
- Validates ≥ 8 GiB free on `/tmp` and that ports 4338/4339 are free.
- Creates a per-user runtime directory under `/tmp/kh11-staging-$(id -u)` with `umask 077`, guarded by a `.owned-kh11-staging` marker containing uid and form_root.
- Takes snapshots of both repos via `snapshot.py`, builds Astro and Strapi inside sandboxed containers (`--network none --cap-drop ALL --security-opt no-new-privileges --memory 2g --cpus 2 --user $(id -u):$(id -g) --tmpfs /tmp`), and verifies the Strapi lockfile SHA against `KH11_EXPECTED_LOCK_SHA`.
- Brings up synthetic Postgres databases (`kh11_formacion_test`, `kh11_reservas_test`) on `ancla` (isolated network), verifies isolation by attempting a TCP connect to `192.0.2.1:443` and expecting `ENETUNREACH`/`EHOSTUNREACH`.
- Starts `reservas`, then `formacion`, then a tmux-backed `proxy.cjs` that exposes local access.
- Healthchecks: polls `http://127.0.0.1:4338/api/health` and validates `{ strapi: true, redis: true }`.
- Commands: `up`, `status`, `down` (with cleanup of proxy, compose project, and runtime dir).

## Conventions observed

- **ESM modules with hand-written declarations**: every `src/lib/*.mjs` has a sibling `src/lib/*.d.mts` (author guideline enforced by the presence of ~86 such pairs).
- **Test execution**: unit tests run via `node --test tests/*.test.mjs`; e2e tests via Playwright (`playwright test`).
- **Environment-driven builds**: `APP_URL`, `STAGING_NOINDEX`, `GIT_SHA`, `NODE_OPTIONS`, and many `STAGING_*` / `QDRANT_*` / `WOMPI_*` variables control build/runtime behavior.
- **Non-root runtime**: the production container runs nginx as root but switches to `astro` (uid 1001) for the Astro process via `su-exec`; private files are created with `chmod 750`.
- **Staging vs production robots**: `STAGING_NOINDEX=1` toggles a `noindex` header via a generated nginx snippet.
- **Health endpoints**: Astro exposes `/api/health`; Strapi exposes `/_health`; the compose and Docker healthchecks probe these.
- **Lockfile pinning**: the KH-11 staging script compares `package-lock.json` SHA against an expected value to force image updates when dependencies change.