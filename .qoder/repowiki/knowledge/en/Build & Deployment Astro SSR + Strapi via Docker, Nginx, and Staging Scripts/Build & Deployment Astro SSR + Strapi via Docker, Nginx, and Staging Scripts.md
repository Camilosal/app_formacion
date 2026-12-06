---
kind: build_system
name: 'Build & Deployment: Astro SSR + Strapi via Docker, Nginx, and Staging Scripts'
category: build_system
scope:
    - '**'
source_files:
    - package.json
    - astro.config.mjs
    - Dockerfile
    - strapi/Dockerfile
    - nginx.conf
    - nginx/security-headers.conf
    - docker-compose.staging.yml
    - playwright.config.ts
    - scripts/copy-katex.mjs
    - scripts/kh11-staging/staging.sh
    - scripts/kh11-staging/docker-compose.yml
    - scripts/staging-sink.mjs
---

## What system/approach is used

The project is built as a **Node.js ESM application** (Astro server-side rendering) with a companion **Strapi v5 content hub**, both containerized with multi-stage Docker images and served through **Nginx**. Build orchestration lives in `package.json` scripts plus a set of shell/Node scripts under `scripts/`, including an isolated KH-11 staging harness. There is no Makefile; npm scripts are the single entry point for dev, build, preview, test, and e2e.

## Key files and packages

- `package.json` — declares `type: module`, Node `>=26.0.0`, and all scripts (`dev`, `prebuild`, `build`, `preview`, `start`, `test`, `e2e`, `e2e:install`).
- `astro.config.mjs` — Astro config using `@astrojs/node` adapter in `standalone` mode, React integration, Tailwind via `@tailwindcss/vite`, output to `server`, and `security.checkOrigin: false`.
- `Dockerfile` — two-stage Alpine image: `node:26-alpine` build stage runs `npm ci --legacy-peer-deps`, `npm run build`, then `npm prune --omit=dev`; production stage installs nginx, poppler-utils, su-exec, copies `dist`, `public`, `node_modules`, and nginx configs, creates `astro` user, sets capabilities, and runs `/start.sh` which starts nginx then `node ./dist/server/entry.mjs`.
- `strapi/Dockerfile` — builds Strapi admin panel with `NODE_OPTIONS=--max-old-space-size=4096`, then copies `schema.json` and component JSONs into `dist/src/` because `tsc` does not emit `.json` files.
- `nginx.conf` — reverse proxy: rate-limit zones (`general: 300r/m`, `auth_magic: 20r/m`), health endpoint, canonical redirects, blocks for Strapi admin paths (`users-permissions`, `content-type-builder`), private uploads, proxies `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` to Strapi on port 1337, proxies everything else to Astro on port 4328.
- `nginx/security-headers.conf` — included by both nginx.conf and the Dockerfile.
- `docker-compose.staging.yml` — defines `formacion_staging_db` (Postgres 16), `formacion_staging_redis` (Redis 7), `formacion_staging_sink` (mail/sink), `formacion_staging_strapi` (built from `./strapi`), and `formacion_staging_app` (built from root `Dockerfile`); uses named volumes and bridge networks.
- `playwright.config.ts` — E2E suite under `tests/e2e`, three projects (desktop/tablet/mobile), default base URL `http://127.0.0.1:4399`, launches `bash .tmp-ux/run-preview.sh` as the web server when `E2E_BASE_URL` is unset.
- `scripts/copy-katex.mjs` — copied by `prebuild` to place KaTeX assets into `public/vendor/katex`.
- `scripts/kh11-staging/staging.sh` — orchestrates an isolated staging environment: snapshots both repos, builds Astro and Strapi inside locked-down containers (`--network none --cap-drop ALL --security-opt no-newprivileges`), verifies network isolation, starts Postgres/Redis, then `formacion` and `reservas` services, and a tmux proxy.
- `scripts/kh11-staging/docker-compose.yml` — defines `ancla` (isolated anchor container with `network_mode: none`), `formacion_db`, `reservas_db`, `formacion_redis`, `reservas_redis`, `reservas`, and `formacion`, all sharing the anchor's network namespace.
- `scripts/staging-sink.mjs` — mail/webhook sink service mounted into the compose stack.

## Architecture and conventions

### Build pipeline

1. `npm install` (or `npm ci`) resolves dependencies.
2. `npm run prebuild` executes `scripts/copy-katex.mjs` to copy KaTeX CSS/JS/fonts into `public/vendor/katex`.
3. `npm run build` runs `astro build`, producing `dist/server/entry.mjs` (SSR) and static assets.
4. Production Docker image prunes dev deps and bundles nginx + the Astro runtime.
5. `npm start` runs `node ./dist/server/entry.mjs` (Astro Node adapter).

### Containerization

- Root `Dockerfile` produces a single image that serves both the Astro SSR app and the Nginx reverse proxy on port 80; the Astro process listens on 4328 internally.
- `strapi/Dockerfile` produces a separate image exposing port 1337.
- `docker-compose.staging.yml` composes DB, Redis, Strapi, and the app together, mounting `public/uploads` and `private-files` as named volumes.
- `scripts/kh11-staging/` provides a fully self-contained, air-gapped staging harness that pins exact image digests (`sha256:...`) and enforces `main` branch checkouts before building.

### Reverse proxy and security

- `nginx.conf` centralizes rate limiting, canonical redirects, and access control: it returns 403 for `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files`, and `/app/private-files`.
- Strapi admin routes (`/admin`, `/content-manager`, `/upload`, `/i18n`, `/email`) are proxied to `http://formacion_strapi:1337` with `client_max_body_size 100m` and long read timeouts.
- Static uploads get `Cache-Control: public, immutable` with 30-day expiry; API and auth endpoints use `no-store`.
- `HEALTHCHECK` in the Dockerfile probes `http://127.0.0.1/api/health`.

### Testing

- Unit tests: `npm test` runs `node --test tests/*.test.mjs` (Node native test runner).
- E2E tests: `npm run e2e` runs Playwright against the built SSR server; `playwright.config.ts` auto-launches `.tmp-ux/run-preview.sh` unless `E2E_BASE_URL` is set.
- Staging acceptance: `scripts/kh11-staging/staging.sh up|status|down` manages the isolated staging lifecycle.

### Conventions observed

- All source modules in `src/lib` are ESM (`.mjs`) with hand-written `.d.mts` declaration files paired alongside them.
- Tests mirror this convention: unit tests live in `tests/*.test.mjs` and are executed via `node --test`.
- Environment variables drive build/runtime behavior: `APP_URL`, `STAGING_NOINDEX`, `WOMPI_ENV`, `STRAPI_URL`, `REDIS_URL`, `REDIS_KEY_PREFIX`, `PRIVATE_FILES_DIR`, `RESERVAS_API_URL`, `FORMACION_CACHE_SECRET`, `QDRANT_URL`, etc., are wired through `docker-compose.staging.yml`.
- The staging harness requires at least 8 GiB free in `/tmp`, pins image digests, validates lockfile SHA (`KH11_EXPECTED_LOCK_SHA`), and asserts network isolation of the `ancla` container.
- The production container runs as non-root user `astro` (uid 1001) and grants only `cap_net_bind_service` to nginx so it can bind port 80.