---
kind: dependency_management
name: Node.js Dependency Management via npm with Lockfiles and Dockerized Builds
category: dependency_management
scope:
    - '**'
source_files:
    - package.json
    - strapi/package.json
    - Dockerfile
    - strapi/Dockerfile
    - .gitignore
    - scripts/kh11-staging/staging.sh
    - docs/kh-11/laboratorio/comprobar-dependencias-strapi-imagen.sh
    - docs/kh-11/laboratorio/comprobar-dependencias.py
---

## System / Approach

The repository uses **npm** as the package manager for two independent Node.js projects: the Astro BFF at the repository root (`package.json`, name `app_formacion`) and the Strapi CMS under `strapi/` (`strapi/package.json`, name `formacion-strapi`). There is no monorepo tool (no `pnpm workspace`, `yarn workspaces`, or Lerna); each project declares its own dependencies and has its own lockfile.

Both projects pin versions with caret ranges in `dependencies` / `devDependencies` and rely on a generated `package-lock.json` to freeze transitive resolution. The root `Dockerfile` copies `package.json` and `package-lock.json*` before running `npm ci --legacy-peer-deps`, and the Strapi `Dockerfile` runs `npm ci && npm cache clean --force`. This makes `npm ci` the only supported install path in CI/container builds, guaranteeing reproducibility from the lockfile rather than ad-hoc installs.

There is **no vendoring** of third-party JS code into source control beyond the standard `node_modules/` tree (which is gitignored). Private registries are not configured anywhere in the manifest files; no `.npmrc`, `NPM_CONFIG_REGISTRY`, or scoped registry overrides were found in the checked-in files.

## Key Files

- `package.json` — root Astro BFF manifest: runtime deps (`astro`, `@astrojs/node`, `@astrojs/react`, `react`, `react-dom`, `ioredis`, `bcryptjs`, `nodemailer`, `pdf-lib`, `qrcode`, `katex`, `nanoid`, `tailwindcss`, `@tailwindcss/vite`), dev deps (`@playwright/test`, `@axe-core/playwright`, `typescript`, `@types/*`), and scripts (`dev`, `prebuild`, `build`, `preview`, `start`, `test`, `e2e`, `e2e:install`).
- `strapi/package.json` — Strapi v5 manifest: `@strapi/strapi`, `@strapi/plugin-users-permissions`, `pg`, `react` 18.x, `react-router-dom`, `styled-components`, plus `@types/node` and `typescript` as dev deps.
- `Dockerfile` — multi-stage build using `node:26-alpine`; copies `package.json` + `package-lock.json*`, runs `npm ci --legacy-peer-deps`, then `npm run build`, then `npm prune --omit=dev` to drop dev deps from the image.
- `strapi/Dockerfile` — builds the Strapi image with `npm ci`, `npm run build`, and starts via `npm run start`.
- `.gitignore` — excludes `node_modules/` and `strapi/node_modules/`.
- `docs/kh-11/laboratorio/comprobar-dependencias-strapi-imagen.sh` and `docs/kh-11/laboratorio/comprobar-dependencias.py` — validation scripts that compare the SHA-256 of `strapi/package-lock.json` against the lockfile baked into the candidate container image and diff declared vs installed packages.
- `scripts/kh11-staging/staging.sh` — enforces an expected lockfile SHA (`KH11_EXPECTED_LOCK_SHA`) during staging deployment and fails if the runtime lockfile does not match.

## Architecture and Conventions

- **Two separate manifests**: the BFF and Strapi are decoupled dependency graphs. The BFF targets ESM (`"type": "module"`) and requires `node >=26.0.0`; Strapi requires `node >=22.0.0 <=26.x.x` and `npm >=10.0.0`.
- **Lockfile-driven installs**: both Dockerfiles use `npm ci` (not `npm install`), so builds are reproducible from the committed lockfile. The root Dockerfile additionally passes `--legacy-peer-deps` to tolerate peer-resolution differences between Astro's dependency graph and the current npm resolver.
- **Dev-only pruning**: after building, the root `Dockerfile` runs `npm prune --omit=dev` so production images contain only runtime dependencies.
- **Browser download suppression**: `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1` is set in the build stage so `@playwright/test` does not pull Chromium during `npm ci`.
- **No private registry configuration**: there is no `.npmrc` or registry override in the repo; all packages resolve from the default public registry.
- **Lockfile integrity checks**: the kh-11 verification scripts assert that the `package-lock.json` inside the built Strapi image matches the one checked into the repository, treating the lockfile hash as part of the image identity.

## Conventions and Constraints

- Dependencies are declared exclusively in `package.json` / `strapi/package.json` using caret (`^`) version ranges; transitive versions are frozen by the generated `package-lock.json`.
- Container builds must use `npm ci` (enforced by `Dockerfile` commands); `npm install` is not used in any checked-in script.
- The root `Dockerfile` requires `--legacy-peer-deps` with `npm ci`, indicating peer dependency conflicts exist in the resolved graph and must be accepted explicitly.
- `node_modules/` and `strapi/node_modules/` are gitignored; lockfiles are committed and treated as authoritative for reproducibility.
- Staging deployments enforce lockfile identity: `scripts/kh11-staging/staging.sh` compares the runtime `strapi/package-lock.json` SHA against `KH11_EXPECTED_LOCK_SHA` and aborts on mismatch.
- No private npm registry, scoped registry, or `.npmrc` is present in the repository.