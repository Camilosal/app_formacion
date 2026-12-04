---
kind: build_system
name: Build & Artifact Management — Astro Node BFF, Strapi Admin, Nginx Reverse Proxy
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - astro.config.mjs
    - Dockerfile
    - strapi/Dockerfile
    - docker-compose.staging.yml
    - nginx.conf
    - nginx/security-headers.conf
    - scripts/copy-katex.mjs
---

## What system/approach is used

The repository builds a three-component deployment stack:

1. **Astro BFF** (`src/`) compiled to a Node.js server via `@astrojs/node` adapter in `standalone` mode, producing `dist/server/entry.mjs`.
2. **Strapi v5 admin + API** under `strapi/`, built with its own Dockerfile and `npm run build`.
3. **Nginx reverse proxy** bundled into the Astro image that proxies `/admin`, `/uploads`, `/content-manager`, `/upload`, `/i18n`, `/email` to Strapi and everything else (including `/api/*`, `/operacion`, `/aula`, `/mi-aprendizaje`) to the Astro SSR process on port `4328`.

There is no Makefile or CI pipeline in the repository; the build surface is defined by `package.json` scripts, two `Dockerfile`s, `docker-compose.staging.yml`, and `nginx.conf`.

## Key files and packages

- Root `package.json` — declares `type: "module"`, `engines.node >= 26.0.0`, and the npm scripts that drive the whole flow.
- `astro.config.mjs` — sets `output: 'server'`, adapter `node({ mode: 'standalone' })`, React integration, Tailwind via Vite plugin, and `security.checkOrigin: false`.
- `Dockerfile` (root) — multi-stage build: `build` stage runs `npm ci --legacy-peer-deps` then `npm run build` then `npm prune --omit=dev`; `production` stage copies `dist`, `node_modules`, `public`, and Nginx config, creates an unprivileged `astro` user, and ships `/start.sh`.
- `strapi/Dockerfile` — builds Strapi with `NODE_OPTIONS=--max-old-space-size=4096`, then copies `schema.json` and component JSON from `src/` into `dist/src/` because `tsc` does not emit `.json` assets.
- `docker-compose.staging.yml` — defines `formacion_staging_db` (Postgres 16), `formacion_staging_redis` (Redis 7), `formacion_staging_sink` (local SMTP/webhook sink), `formacion_staging_strapi`, and `formacion_staging_app`, with healthchecks, memory limits, and shared volumes for uploads/private-files.
- `nginx.conf` — rate-limiting zones (`general: 300r/m`, `auth_magic: 20r/m`), security headers include, per-route proxy rules, and static asset caching.
- `nginx/security-headers.conf` — included by both Nginx and the Dockerfile.
- `scripts/copy-katex.mjs` — invoked as `prebuild` to copy KaTeX assets before Astro compilation.

## Architecture and conventions

### Build stages

Root `Dockerfile` uses a two-stage Alpine-based build:

- `build` stage: installs deps with `npm ci --legacy-peer-deps`, copies source, runs `npm run build` (which runs `prebuild` → `copy-katex.mjs` → `astro build`), then prunes dev dependencies.
- `production` stage: installs `nginx`, `libcap`, `curl`; copies only `dist`, `node_modules`, `package.json`, `public`; sets up `/app/private-files/recursos` and `/app/private-files/evidencias` owned by the `astro` user; grants `cap_net_bind_service` to nginx so it can bind port 80 without root; writes `/start.sh` which starts the Astro server as user `astro` on `HOST=127.0.0.1 PORT=4328`, waits 2s, then runs `nginx -g "daemon off;"`.

The `STAGING_NOINDEX` environment variable controls whether `/etc/nginx/snippets/staging-robots.conf` is populated with `noindex, nofollow, noarchive` (set to `1` in staging compose).

### Strapi build convention

`strapi/Dockerfile` sets `NODE_OPTIONS=--max-old-space-size=4096` specifically to handle the Strapi v5 admin panel build heap. It then runs a `find` loop to copy every `schema.json` and component JSON file from `src/` into `../dist/src/` — this is required because TypeScript compilation does not emit `.json` files but Strapi loads them at runtime from `dist/src/`.

### Astro output convention

`astro.config.mjs` targets `output: 'server'` with the `@astrojs/node` adapter in `standalone` mode, so the production entry point is `dist/server/entry.mjs`. The `start` script in `package.json` is `node ./dist/server/entry.mjs`, matching what `/start.sh` executes.

### Staging orchestration

`docker-compose.staging.yml` names the project `formacion_staging` and wires:

- `formacion_staging_db` (Postgres 16, healthcheck via `pg_isready`).
- `formacion_staging_redis` (Redis 7, healthcheck via `redis-cli ping`).
- `formacion_staging_sink` — mounts `scripts/staging-sink.mjs` as `/app/staging-sink.mjs` and exposes port `8025` locally on `127.0.0.1:8029`.
- `formacion_staging_strapi` — builds from `./strapi`, maps host port `127.0.0.1:1351:1337`, depends on the DB being healthy, memory limit 1536M.
- `formacion_staging_app` — builds from root context, maps `127.0.0.1:4338:80`, depends on Strapi, Redis, and sink being healthy, memory limit 512M.

All secrets are injected via `${STAGING_*}` env vars; the app sets `APP_ENV: "staging"`, `WOMPI_ENV: "sandbox"`, `REDIS_KEY_PREFIX: "frm_stg:"`, and distinct cookie names per environment.

### Nginx routing convention

`nginx.conf` defines a single `upstream astro_backend` pointing at `127.0.0.1:4328`. Routes are grouped by concern:

- `/api/health` — proxied directly, no rate limit, `Cache-Control: no-store`.
- `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` — proxied to `http://formacion_strapi:1337` (the Compose alias for the Strapi container).
- `/uploads` — proxied to Strapi with `expires 30d` and `public, immutable`.
- `/uploads/privado`, `/private-files`, `/app/private-files` — return 403.
- `/api/auth/magic-request` — rate-limited to `auth_magic` zone (20r/m, burst 10).
- Catch-all `/` — proxied to Astro backend with `general` zone (300r/m, burst 60).

Security headers come from `nginx/security-headers.conf`; a dynamically written `staging-robots.conf` is included when `STAGING_NOINDEX=1`.

### Test execution convention

`package.json` defines `test: node --test tests/*.test.mjs`, which is how unit tests are run against the ESM modules under `tests/`.

## Conventions and constraints

- **Node version**: `package.json` pins `engines.node >= 26.0.0`; all images use `node:26-alpine`.
- **Module format**: the project is `"type": "module"`; shared libraries in `src/lib` are authored as `.mjs` with hand-written `.d.mts` declarations (per author guidelines).
- **Build script chain**: `npm run build` → `prebuild` (`scripts/copy-katex.mjs`) → `astro build` → `dist/server/entry.mjs`.
- **Production entry**: `npm start` = `node ./dist/server/entry.mjs`; the container's `/start.sh` launches it as the `astro` user on port `4328` behind Nginx on port 80.
- **Strapi JSON assets**: `strapi/Dockerfile` must copy `schema.json` and component JSON into `dist/src/` after `tsc`; this is enforced by the explicit `find` commands in the Dockerfile.
- **Health probes**: the Astro image exposes `HEALTHCHECK` against `http://127.0.0.1/api/health`; Strapi is probed via `wget http://127.0.0.1:1337/_health`; Redis via `redis-cli ping`; Postgres via `pg_isready`.
- **Staging isolation**: `docker-compose.staging.yml` uses `STAGING_NOINDEX=1`, `WOMPI_ENV=sandbox`, `APP_ENV=staging`, and separate Redis DB index (`/1`) plus key prefix `frm_stg:`.
- **Private files ownership**: the Dockerfile creates `/app/private-files/recursos` and `/app/private-files/evidencias` owned by `astro:astro` with `chmod 750`, and `/start.sh` re-creates them at runtime.
- **Rate limiting policy**: global `300r/m` with burst 60; magic-link auth endpoint restricted to `20r/m` with burst 10.
- **No CI/Makefile**: there is no GitHub Actions, Jenkins, or Makefile in the repository; artifact creation is driven exclusively by the two Dockerfiles and `docker-compose.staging.yml`.