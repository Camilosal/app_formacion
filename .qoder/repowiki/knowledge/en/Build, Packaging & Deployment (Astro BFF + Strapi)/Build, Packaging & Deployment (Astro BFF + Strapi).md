---
kind: build_system
name: Build, Packaging & Deployment (Astro BFF + Strapi)
category: build_system
scope:
    - '**'
source_files:
    - Dockerfile
    - strapi/Dockerfile
    - package.json
    - strapi/package.json
    - astro.config.mjs
    - nginx.conf
    - nginx/security-headers.conf
    - docker-compose.staging.yml
    - playwright.config.ts
    - scripts/copy-katex.mjs
    - .tmp-ux/run-preview.sh
---

## What system/approach is used

The project is a two-service Node.js application composed of:
- **Astro BFF** (`src/`) — server-rendered portal with SSR via `@astrojs/node` in `standalone` mode, outputting to `dist/server/entry.mjs`.
- **Strapi v5 content hub** (`strapi/`) — custom CMS with 25+ content-types under `strapi/src/api/*`, built into `dist/` and served on port 1337.

Packaging is done with **Docker multi-stage builds** (Alpine + `node:26-alpine`). The Astro image also ships **Nginx** as an edge proxy that reverse-proxies `/admin`, `/content-manager`, `/upload`, `/i18n`, `/email` to the Strapi container and everything else to the Astro SSR process. There is no Makefile; orchestration is via `docker-compose.staging.yml` plus ad-hoc shell scripts under `scripts/` and `.tmp-ux/`.

## Key files and packages

| Concern | File | Role |
|---|---|---|
| Astro build config | `astro.config.mjs` | `output: 'server'`, `adapter: node({ mode: 'standalone' })`, React integration, Tailwind via `@tailwindcss/vite` |
| Root package manifest | `package.json` | Scripts `dev`, `prebuild` (copy-katex), `build` (`astro build`), `preview`, `start`, `test` (`node --test tests/*.test.mjs`), `e2e` (`playwright test`) |
| Astro Dockerfile | `Dockerfile` | Multi-stage: `build` stage runs `npm ci --legacy-peer-deps` then `npm run build` then `npm prune --omit=dev`; `production` stage installs nginx, poppler-utils, sets up `private-files`, exposes 80, healthchecks `/api/health`, starts Nginx then `node ./dist/server/entry.mjs` via `su-exec astro` |
| Strapi Dockerfile | `strapi/Dockerfile` | `npm ci`, `NODE_OPTIONS=--max-old-space-size=4096` for Strapi v5 admin panel build, copies `schema.json` and component JSONs into `dist/src/` after `strapi build` |
| Nginx config | `nginx.conf` | Upstream `astro_backend` on `127.0.0.1:4328`, rate-limit zones `general` (300r/m) and `auth_magic` (20r/m), blocks Strapi admin endpoints, proxies `/admin` and `/content-manager|upload|i18n|email` to `http://formacion_strapi:1337`, serves `/uploads` with `public, immutable` cache |
| Security headers | `nginx/security-headers.conf` | Included by all locations |
| Staging compose | `docker-compose.staging.yml` | Services: `formacion_staging_db` (Postgres 16), `formacion_staging_redis`, `formacion_staging_sink` (MailHog-like on :8025), `formacion_staging_strapi`, `formacion_staging_app`. Uses named volumes and bridge network `formacion_staging_net` |
| E2E config | `playwright.config.ts` | Tests under `tests/e2e`, three projects (desktop/tablet/mobile), webServer command `bash .tmp-ux/run-preview.sh` |
| Preview helpers | `.tmp-ux/run-preview.sh`, `.tmp-ux/build-con.log`, `.tmp-ux/build-limpio.log` | Local preview wrapper used by Playwright's `webServer` hook |
| Build-time script | `scripts/copy-katex.mjs` | Run via `prebuild` to copy KaTeX assets before `astro build` |
| Strapi package | `strapi/package.json` | `develop`, `start`, `build`, `strapi`, `seed:marcas` scripts; depends on `@strapi/strapi ^5.0.0`, `pg`, React 18 |

## Architecture and conventions

### Two-container deployment model
The production image is self-contained: Nginx listens on port 80, proxies Strapi admin routes to the sibling Strapi container (`formacion_strapi:1337`), and proxies all other traffic to the Astro SSR process on port 4328. The Astro process binds to `127.0.0.1` only (see `docker-compose.staging.yml` `HOST: "127.0.0.1"`, `PORT: "4328"`), so it is never directly reachable from outside Nginx.

### Multi-stage build discipline
- The `build` stage uses `npm ci --legacy-peer-deps` (required by peer dependency conflicts) and sets `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` so Playwright browsers are not downloaded during build.
- After `astro build`, `npm prune --omit=dev` removes dev dependencies from the runtime image.
- The `production` stage re-copies only `dist`, `node_modules`, `package.json`, and `public` from the build stage.
- `GIT_SHA` is injected via `ARG GIT_SHA=unknown` and exposed as `APP_GIT_SHA` for observability.

### Private file ownership
The entrypoint `/start.sh` creates `/app/private-files/recursos` and `/app/private-files/evidencias`, chowns them to `astro:astro`, and sets `chmod 750`. This mirrors the volume mount strategy in `docker-compose.staging.yml` where both `formacion_staging_strapi` and `formacion_staging_app` share the `formacion_staging_private_files` volume.

### Environment-driven configuration
All secrets and URLs are passed through environment variables (no `.env` committed). Notable ones include `STAGING_DB_PASSWORD`, `STAGING_APP_KEYS`, `STAGING_API_TOKEN_SALT`, `STAGING_ADMIN_JWT_SECRET`, `STAGING_ENCRYPTION_KEY`, `STAGING_CACHE_SECRET`, `STAGING_RESERVAS_HMAC_SECRET`, `BIOCORRAL_INCLUDED_SLUGS`, `QDRANT_URL`, `QDRANT_COLLECTION`, `SMTP_*`, `WOMPI_ENV`, `APP_ENV`, `STAGING_NOINDEX`.

### Staging-only behavior
When `STAGING_NOINDEX=1`, `/start.sh` writes `staging-robots.conf` containing `X-Robots-Tag: noindex, nofollow, noarchive` which Nginx includes via `include /etc/nginx/snippets/staging-robots.conf`. This is how staging avoids indexing.

### Health checks
- Astro image: `HEALTHCHECK` calls `wget -q --spider http://127.0.0.1/api/health`.
- Strapi compose service: `wget -q --spider http://127.0.0.1:1337/_health`.
- Redis: `redis-cli ping`.
- Postgres: `pg_isready -U formacion_stg_user -d formacion_staging`.
- Sink: `wget -q --spider http://127.0.0.1:8025/health`.

### Test execution
- Unit tests run via `node --test tests/*.test.mjs` (Node's built-in test runner).
- E2E tests run via `playwright test` using Chromium profiles for desktop/tablet/mobile viewports.
- The `playwright.config.ts` launches the local preview via `.tmp-ux/run-preview.sh` unless `E2E_BASE_URL` is set.

### Strapi asset copying convention
Because `tsc` does not copy `.json` files into `dist/`, the Strapi Dockerfile runs `find` commands post-build to copy `schema.json` and component JSONs into `dist/src/` — this is a documented workaround baked into the build.

## Conventions and constraints

- **ESM modules**: root `package.json` declares `"type": "module"`; source code uses `.mjs` for Node scripts and `.ts` for TypeScript, with hand-written `.d.mts` type declarations alongside each `.mjs` module in `src/lib/` (as noted in the author guidelines).
- **Test discovery**: unit tests live under `tests/*.test.mjs` and are executed by `node --test tests/*.test.mjs` — there is no Jest/Vitest configuration.
- **Node version constraint**: root `engines.node >=26.0.0`; Strapi `engines.node >=22.0.0 <=26.x.x`.
- **Dependency installation flag**: `npm ci --legacy-peer-deps` is mandatory in the Astro build stage due to peer dependency conflicts.
- **SSR adapter**: Astro is configured with `output: 'server'` and `adapter: node({ mode: 'standalone' })`, producing a standalone `dist/server/` bundle started by `node ./dist/server/entry.mjs`.
- **Nginx as the sole public entry point**: port 80 is the only exposed port; the Astro process binds to `127.0.0.1:4328` and Strapi to `127.0.0.1:1337` inside the container.
- **Rate limiting**: global zone `general` at 300 req/min and a dedicated `auth_magic` zone at 20 req/min applied to `/api/auth/magic-request`.
- **Security hardening**: `server_tokens off`, `set_real_ip_from` for Cloudflare/Docker bridges, `cap_net_bind_service=+ep` on nginx, `su-exec astro` to drop privileges, and explicit 403 blocks for `/users-permissions`, `/content-type-builder`, `/uploads/privado`, `/private-files`, `/app/private-files`.
- **Staging isolation**: separate DB name `formacion_staging`, user `formacion_stg_user`, Redis DB index `/1`, and `REDIS_KEY_PREFIX: frm_stg:` to avoid collisions with other environments.