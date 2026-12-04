The root is an Astro application (`astro.config.mjs`) built with the `@astrojs/node` adapter in standalone mode, producing a single `dist/server/entry.mjs` server. All business domains are split into sibling modules (identity_access, catalog_and_classroom, enrollment_checkout, certification, deliverables_evidence, events_agenda, community, governance_audit, allies_licenses, operation_studio_panel, external_integrations, infrastructure_delivery) and each contributes:
- API entry points under `src/pages/api/<domain>/...` (and a few top-level `.ts` pages like `auth/login.astro`, `operacion/...`, `aula/[programa]/[leccion].astro`).
- Pure ESM business cores under `src/lib/*.mjs` plus hand-written `*.d.mts` type declarations.
- Corresponding Strapi content-types under `strapi/src/api/...` whose lifecycles emit audit/outbox events consumed by other domains.

Cross-child wiring happens through three shared boundaries defined at this level:
1. `src/lib/strapi.ts` — centralized Strapi client used by every domain core to read/write content-types.
2. `src/lib/redis.ts` — ioredis connection used for session storage (identity_access), outbox queues (governance_audit), and cross-process state.
3. `src/lib/auth.ts` / `portal-auth.ts` — shared cookie/token/session helpers consumed by identity_access, enrollment_checkout, deliverables_evidence, and operation_studio_panel.

The `package.json` scripts (`dev`, `build`, `start`, `test`) and `tsconfig.json` (extends `astro/tsconfigs/strict`, JSX React, `@/*` path alias) apply uniformly across all children. The `infrastructure_delivery` child owns Dockerfile, `strapi/Dockerfile`, `docker-compose.staging.yml`, `nginx.conf`, `nginx/security-headers.conf`, and `scripts/`, which boot the whole stack: Nginx reverse proxy → Astro Node server → Strapi admin → Redis.