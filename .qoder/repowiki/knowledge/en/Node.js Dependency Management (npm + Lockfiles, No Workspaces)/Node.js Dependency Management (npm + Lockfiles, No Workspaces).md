---
kind: dependency_management
name: Node.js Dependency Management (npm + Lockfiles, No Workspaces)
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - strapi/package.json
    - Dockerfile
    - strapi/Dockerfile
    - scripts/copy-katex.mjs
---

## System / Approach

The repository uses **npm** as the package manager for both the Astro BFF (`package.json` at repo root) and the Strapi content hub (`strapi/package.json`). There is no `pnpm-lock.yaml`, `yarn.lock`, or `package-lock.json` committed to the repo — the Dockerfile references `package-lock.json*` but the tree shows only a `node_modules/` directory at the root. Dependencies are declared with caret ranges (`^`) in `dependencies` and `devDependencies`.

There is **no npm workspaces configuration** — the two packages (`app_formacion` and `formacion-strapi`) are independent npm projects installed separately, not a single workspace graph.

## Key Files

- `package.json` — root BFF manifest: declares `astro`, `@astrojs/node`, `@astrojs/react`, `react` 19, `tailwindcss` 4, `ioredis`, `bcryptjs`, `nodemailer`, `pdf-lib`, `katex`, `nanoid`, `qrcode`; dev deps include `@playwright/test`, `@axe-core/playwright`, `typescript`, `@types/*`.
- `strapi/package.json` — Strapi v5 manifest: declares `@strapi/strapi`, `@strapi/plugin-users-permissions`, `pg`, `react` 18, `react-router-dom`, `styled-components`.
- `Dockerfile` — build stage runs `npm ci --legacy-peer-deps`, then `npm run build`, then `npm prune --omit=dev` to drop dev dependencies from the production image.
- `strapi/Dockerfile` — runs `npm ci && npm cache clean --force`, sets `NODE_OPTIONS=--max-old-space-size=4096` for Strapi v5 admin panel build, copies `.json` schema/component files into `dist/src/` after `tsc`.
- `scripts/copy-katex.mjs` — prebuild step that copies KaTeX assets; it errors if `node_modules/katex/dist` is missing, implying `npm install` must have run first.
- `.dockerignore` / `strapi/.dockerignore` — control what is copied into images.

## Architecture and Conventions

- **Two independent npm projects**: the BFF (`type: "module"`, ESM) and Strapi are separate directories with their own manifests, lockfiles, and Node engine constraints.
- **Engine pinning**: root `package.json` requires `node >=26.0.0`; `strapi/package.json` requires `node >=22.0.0 <=26.x.x` and `npm >=10.0.0`. The Dockerfiles use `node:26-alpine`.
- **Peer dependency handling**: the build uses `npm ci --legacy-peer-deps` to avoid peer-resolution failures between Astro 7, React 19, Tailwind CSS 4, and Strapi's bundled React 18.
- **No private registry or `GOPRIVATE`**: no `.npmrc`, no `registry` overrides, no scoped private packages observed in either manifest.
- **Lockfile strategy**: the Dockerfile expects `package-lock.json*` to exist alongside `package.json` for reproducible installs via `npm ci`; the presence of `node_modules/` in the tree indicates local installs were performed outside the container.
- **Dev vs prod split**: `npm prune --omit=dev` removes dev dependencies after build so the runtime image only contains runtime deps.
- **Scripts as entry points**: `npm start` → `node ./dist/server/entry.mjs` (BFF); `npm start` → `strapi start` (Strapi).

## Conventions and Constraints Observed

- Dependencies are pinned with `^` semver ranges in both manifests; exact versions are not enforced in source.
- Node version is constrained via `engines` fields and mirrored by `FROM node:26-alpine` in both Dockerfiles.
- Peer dependencies are resolved with `--legacy-peer-deps` during CI/container builds.
- Dev-only tooling (`@playwright/test`, `@axe-core/playwright`, `typescript`, `@types/*`) is separated into `devDependencies` and pruned from production images.
- No workspace monorepo setup exists; each sub-project manages its own dependency graph independently.