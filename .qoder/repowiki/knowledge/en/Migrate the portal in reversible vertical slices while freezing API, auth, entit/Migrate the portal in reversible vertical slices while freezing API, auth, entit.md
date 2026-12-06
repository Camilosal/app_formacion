---
kind: design
name: Migrate the portal in reversible vertical slices while freezing API, auth, entitlement, and Strapi contracts
source: session
category: adr
---

# Migrate the portal in reversible vertical slices while freezing API, auth, entitlement, and Strapi contracts

_Source: coding plans from commit period 6b19c94 → ce0d287 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The portal contains fragile behavioral contracts: Studio scripts depend on stable IDs, classes, and `data-*` hooks; `aula/[programa]/[leccion].astro` is 1,072 lines mixing data loading, access gates, lesson navigation, content, progress, assessment, and submissions; `licencias.astro` loads broad license/enrollment/certificate datasets before determining scope; and source-string/file-size tests guard critical behavior.

## Decision drivers
- regression safety
- independent deployability per phase
- no change to API payloads or domain rules
- preservation of Reservas SSO redirects, magic-link return URLs, and Studio DOM hooks

## Considered options
- **One-shot visual and structural rewrite** _(rejected)_ — pros: fastest path to a uniform look; cons: too sensitive to change authentication, payments, downloads, editorial transitions, and Studio behavior simultaneously; high regression risk
- **Reversible vertical slices with frozen contracts** — pros: Phase 0 freezes routes, redirects, query parameters, session requirements, brand/program scope, and form/API interactions; each phase is independently deployable and revertible; behavioral tests replace brittle source-string assertions where possible; cons: migration takes more time and requires strict discipline to keep API payloads and DOM hooks untouched until consumers migrate

## Decision
Freeze `src/pages/api/**`, `src/lib/auth.ts`, `src/lib/portal-auth.ts`, `src/lib/kh-governance-core.mjs`, entitlement logic, and Strapi schemas as behaviorally frozen. Migrate in seven phases — baseline, tokens/primitives, shells/navigation, public discovery, student learning, operations/studio, allies/licenses — followed by accessibility/performance verification. Preserve every existing route, query parameter, form name, element ID, `.rich-content`, `.rich-editor-surface`, `.rt-*`, `.op-sidebar`, and `data-*` hook until its consumer migrates. Replace broad pre-scoped queries with scope-first reads (for example coordinator/license scope before institution-wide enrollments and certificates) and parallelize independent reads only where access semantics are unchanged.

## Consequences
Each phase can be deployed and reverted independently, reducing release risk. Tests must cover the navigation matrix, preserved URL/query contracts, E2E flows, and automated accessibility checks via `@axe-core/playwright` and Playwright. Performance wins come from explicit image sizing, conditional KaTeX loading, URL-driven Studio tabs that fetch only active tab data after compatibility passes, and scoped institutional queries. Catalog Redis caching, CSP migration, Strapi schema changes, and replacing the rich-text editor are explicitly deferred to a separate initiative.