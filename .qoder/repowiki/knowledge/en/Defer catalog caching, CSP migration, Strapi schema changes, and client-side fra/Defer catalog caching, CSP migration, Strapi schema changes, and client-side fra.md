---
kind: design
name: Defer catalog caching, CSP migration, Strapi schema changes, and client-side framework adoption
source: session
category: adr
---

# Defer catalog caching, CSP migration, Strapi schema changes, and client-side framework adoption

_Source: coding plans from commit period 5b52b2a → 5a762f1 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The redesign touches `catalog_and_aula`, `community`, `enrollment_checkout`, `external_integrations`, `identity_access`, `infra_delivery`, `operations_panel`, `submissions_evidence`, and related admin/API endpoints. Broad catalog caching would require a Redis read model and invalidation layer; moving away from inline scripts requires a CSP migration; changing Strapi schemas or API payloads would break external Reservas flows and existing tests such as `tests/portal-layout-security.test.mjs`, `tests/kh05-studio-rubric-cert.test.mjs`, and `tests/operacion-help.test.mjs`.

## Decision drivers
- regression safety
- separation of UX scope from backend infrastructure work
- preservation of existing API and authentication contracts

## Considered options
- **Include catalog caching and CSP migration in this plan** _(rejected)_ — pros: addresses performance and security concerns now; cons: requires invalidation/security work beyond the UX scope and increases regression risk
- **Replace the rich-text editor and introduce a client-side application framework** _(rejected)_ — pros: modernizes the editor and interactive surface; cons: rewrites stable Astro screens and introduces a new runtime component model
- **Keep these concerns out of scope** — pros: keeps the UX migration focused, incremental, and low-risk; defers them to separate initiatives; cons: performance and CSP improvements remain pending

## Decision
Explicitly defer the full public-catalog Redis read model and cache invalidation layer, broad CSP migration away from inline scripts, Strapi schema or API contract changes, replacement of the rich-text editor, and introduction of a new client-side application framework. Treat `src/pages/api/**`, `src/lib/auth.ts`, `src/lib/portal-auth.ts`, `src/lib/kh-governance-core.mjs`, entitlement logic, and Strapi schemas as behaviorally frozen.

## Consequences
Performance and security improvements must be delivered by a separate initiative. The UX migration can proceed without risking Reservas SSO, payment, download, editorial transition, or Studio behavior. Backlog items are tracked separately rather than expanding this plan’s regression surface.