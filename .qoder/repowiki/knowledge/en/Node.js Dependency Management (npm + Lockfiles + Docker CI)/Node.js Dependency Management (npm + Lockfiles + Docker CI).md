---
kind: dependency_management
name: Node.js Dependency Management (npm + Lockfiles + Docker CI)
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - strapi/package.json
    - Dockerfile
    - strapi/Dockerfile
    - scripts/kh11-staging/staging.sh
    - docs/kh-11/laboratorio/comprobar-dependencias-strapi-imagen.sh
    - docs/kh-11/laboratorio/comprobar-dependencias.py
---

## What system/approach is used

The repository uses **npm** as the sole Node.js package manager for both the Astro BFF (`package.json` at repo root) and the Strapi content hub (`strapi/package.json`). There is no yarn, pnpm, or bun usage anywhere in the tree. Dependencies are declared with caret ranges (`^`) in `dependencies` / `devDependencies`, and a lockfile (`package-lock.json`) is expected to be committed alongside each manifest — the build and verification tooling explicitly copy and hash it.

## Key files and packages

- `package.json` — root BFF manifest: declares `astro`, `@astrojs/node`, `@astrojs/react`, `tailwindcss`, `@tailwindcss/vite`, `react`/`react-dom`, `ioredis`, `bcryptjs`, `nanoid`, `nodemailer`, `pdf-lib`, `qrcode`, `katex`; dev deps include `@playwright/test`, `@axe-core/playwright`, `typescript`, `@types/*`.
- `strapi/package.json` — Strapi v5 manifest: declares `@strapi/strapi`, `@strapi/plugin-users-permissions`, `pg`, `react`/`react-dom`, `react-router-dom`, `styled-components`; dev deps `@types/node`, `typescript`.
- `Dockerfile` (root) — two-stage build on `node:26-alpine`: copies `package.json` and `package-lock.json*`, runs `npm ci --legacy-peer-deps`, builds, then `npm prune --omit=dev` before copying `node_modules` into the production stage.
- `strapi/Dockerfile` — copies `package*.json`, runs `npm ci && npm cache clean --force`, sets `NODE_OPTIONS=--max-old-space-size=4096` for the Strapi v5 admin panel build, then `npm run build`.
- `docs/kh-11/laboratorio/comprobar-dependencias-strapi-imagen.sh` and `docs/kh-11/laboratorio/comprobar-dependencias.py` — scripts that compare `package-lock.json` SHA-256 against `/app/package-lock.json` inside a candidate image and diff installed vs. declared packages via `.package-lock.json`.
- `scripts/kh11-staging/staging.sh` — asserts `sha256sum /app/package-lock.json` equals an expected `$KH11_EXPECTED_LOCK_SHA`, failing the build if the lockfile differs from the checkout.

## Architecture and conventions

- **Two manifests, one ecosystem.** The Astro BFF and Strapi CMS are separate npm projects with independent `package.json` files; there is no monorepo workspace configuration, so each directory is installed independently.
- **Lockfile-first reproducibility.** Both Dockerfiles use `npm ci` (not `npm install`), which requires a committed lockfile and fails fast when it is missing or out of sync. The root `Dockerfile` also copies `package-lock.json*` explicitly before installing.
- **Pruned production images.** After building, the root `Dockerfile` runs `npm prune --omit=dev` so only runtime dependencies ship into the final image; the Strapi image does not prune but cleans its cache after `npm ci`.
- **Engine pinning per project.** Root `package.json` pins `engines.node >=26.0.0`; `strapi/package.json` pins `engines.node >=22.0.0 <=26.x.x` and `engines.npm >=10.0.0`. Both Dockerfiles target `node:26-alpine`.
- **Peer-dep tolerance in CI.** The root Dockerfile passes `--legacy-peer-deps` to `npm ci`, indicating peer dependency conflicts between Astro/Tailwind/React tooling are resolved by relaxing peer checks rather than aligning versions.
- **No private registry or vendoring.** No `.npmrc`, `GOPRIVATE`, private registry config, or vendored third-party JS exists under `public/vendor` (it is empty). All packages come from the public npm registry.
- **Verification-as-contract.** The Kh-11 staging scripts treat the lockfile hash as an immutable contract: `staging.sh` refuses to proceed unless the running image's `package-lock.json` matches the checked-in hash, and `comprobar-dependencias-*` scripts validate that the installed set matches the manifest.

## Conventions and constraints

- **Declare dependencies in `package.json` only** — both `package.json` files list every runtime and dev dependency explicitly; there is no dynamic `require` of arbitrary packages at runtime.
- **Commit `package-lock.json` alongside `package.json`.** Enforced by `npm ci` in both Dockerfiles and by the lockfile-hash assertion in `scripts/kh11-staging/staging.sh`.
- **Use `npm ci` in all automated installs.** Observed in `Dockerfile` (root) and `strapi/Dockerfile`; `npm install` is not used in any build script.
- **Run tests with `node --test tests/*.test.mjs`.** Declared in `package.json` scripts (`"test": "node --test tests/*.test.mjs"`) and documented in `docs/kh-00/01-inventario-tecnico-as-is.md`.
- **Keep dev deps out of production.** Enforced by `npm prune --omit=dev` in the root `Dockerfile` after build.
- **Pin Node engine ranges in each manifest.** Root requires `>=26.0.0`; Strapi requires `>=22.0.0 <=26.x.x`.
- **Treat lockfile hash as immutable for staging.** `scripts/kh11-staging/staging.sh` compares `sha256sum /app/package-lock.json` against `$KH11_EXPECTED_LOCK_SHA` and exits non-zero on mismatch.
- **Audit as part of gate checks.** Gate evidence documents reference running `npm audit` (including `npm audit --omit=dev`) as part of KH-01/KH-06 acceptance criteria.