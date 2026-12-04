---
kind: dependency_management
name: Node.js Dependency Management (npm, package.json, Docker npm ci)
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - strapi/package.json
    - Dockerfile
    - strapi/Dockerfile
    - docker-compose.staging.yml
    - .gitignore
---

## What system/approach is used

The repository uses **npm** as the sole package manager for both the Astro BFF (`package.json` at the repo root) and the Strapi CMS (`strapi/package.json`). There is no `pnpm-lock.yaml`, `yarn.lock`, or `package-lock.json` committed to version control — the `.gitignore` excludes `node_modules/` and `strapi/node_modules/`, and the only lockfile reference found is a `COPY package-lock.json* ./` instruction inside `Dockerfile`. The `docs/ACTA-ACEPTACION-PILOTO-2026-12-03.md` entry records that the lockfile was regenerated with `node:26-alpine` and that `npm ci --legacy-peer-deps` produced a clean build, which indicates the lockfile is generated per-environment rather than checked in.

## Key files and packages

- `package.json` (root) — declares the Astro BFF dependencies: `astro ^7.1.3`, `@astrojs/node ^11.0.2`, `@astrojs/react ^4.2.0`, `tailwindcss ^4.3.3`, `@tailwindcss/vite ^4.3.3`, `react ^19.0.0`, `react-dom ^19.0.0`, `ioredis ^5.4.2`, `bcryptjs ^3.0.3`, `nanoid ^5.0.0`, `nodemailer ^10.6.0`, `pdf-lib ^1.17.1`, `qrcode ^1.5.6`, `katex ^0.16.21`; dev deps are `typescript ^5.7.0`, `@types/node ^22.0.0`, `@types/nodemailer ^6.4.17`, `@types/qrcode ^1.5.6`. Declares `"type": "module"` and `engines.node >=26.0.0`.
- `strapi/package.json` — declares Strapi v5 dependencies: `@strapi/strapi ^5.0.0`, `@strapi/plugin-users-permissions ^5.0.0`, `pg ^8.12.0`, plus React 18 / react-router-dom 6 / styled-components 6; `engines.node >=22.0.0 <=26.x.x`, `npm >=10.0.0`.
- `Dockerfile` (root) — build stage runs `npm ci --legacy-peer-deps` on `node:26-alpine`, then `npm prune --omit=dev`; production stage copies `dist`, `node_modules`, `package.json`, and `public` from the build stage.
- `strapi/Dockerfile` — runs `npm ci && npm cache clean --force`, sets `NODE_OPTIONS=--max-old-space-size=4096` for the Strapi v5 admin panel build, and copies `schema.json` / component JSON into `dist/src/` after `npm run build`.
- `docker-compose.staging.yml` — orchestrates PostgreSQL 16, Redis 7, a staging sink, Strapi, and the Astro app; all services use `node:26-alpine` images.
- `.gitignore` — excludes `node_modules/` and `strapi/node_modules/`.

## Architecture and conventions

- **Two independent npm workspaces**: the root project (Astro BFF) and `strapi/` (Strapi CMS) each have their own `package.json` and therefore their own dependency graph. They are not linked via npm workspaces; they are composed at runtime through HTTP (BFF calls Strapi REST) and shared only by environment variables in `docker-compose.staging.yml`.
- **Caret ranges only, no exact pins**: every dependency in both manifests uses `^` ranges (e.g. `astro ^7.1.3`, `@strapi/strapi ^5.0.0`). There is no `package-lock.json` committed, so versions are resolved at install time against the registry.
- **Lockfile is ephemeral**: `Dockerfile` references `package-lock.json*` but it is not present in the tree; the acceptance doc confirms it is regenerated per build with `node:26-alpine` and consumed by `npm ci --legacy-peer-deps`.
- **Peer dependency workaround**: `npm ci --legacy-peer-deps` is used in both Dockerfiles because `@astrojs/node` + `astro` + `tailwindcss`/`@tailwindcss/vite` produce peer conflicts that would fail a strict `npm ci`.
- **Engine pinning**: root requires `node >=26.0.0`; Strapi requires `node >=22.0.0 <=26.x.x` and `npm >=10.0.0`. Both Dockerfiles target `node:26-alpine`, keeping the runtime aligned with the declared engines.
- **No private registries or vendoring**: there is no `.npmrc`, no `GOPRIVATE`, no `vendor/` directory, and no private registry URL anywhere in the manifests or Dockerfiles. All packages come from the public npm registry.
- **Dev vs prod separation**: `npm prune --omit=dev` in the root `Dockerfile` removes devDependencies from the production image; Strapi's Dockerfile does not prune, relying on its own `npm run build` output.
- **Test harness**: `npm test` runs `node --test tests/*.test.mjs`, matching the author guideline that ESM `.mjs` modules under `src/lib` are verified with `node --test`.

## Conventions and constraints

- Dependencies are declared exclusively in `package.json` (root) and `strapi/package.json`; no other manifest format is used.
- Version ranges use caret (`^`) notation; exact versions are not pinned in manifests.
- `node_modules/` and `strapi/node_modules/` are ignored from Git; lockfiles are generated per build and not committed.
- Production builds always go through `npm ci --legacy-peer-deps` (root) or `npm ci && npm cache clean --force` (Strapi), never `npm install`.
- Runtime Node version is constrained to `>=26.0.0` for the BFF and `>=22.0.0 <=26.x.x` for Strapi, enforced by `engines` fields and `node:26-alpine` base images.
- No private npm registry, scoped token, or vendoring strategy is configured.