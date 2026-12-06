---
kind: design
name: Use audience shells and a tokenized design system instead of a single shared shell
source: session
category: adr
---

# Use audience shells and a tokenized design system instead of a single shared shell

_Source: coding plans from commit period 5b52b2a → 5a762f1 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
`src/components/PortalLayout.astro` is the only shell for public, student, and operational pages; it duplicates desktop/mobile navigation, always shows “Mi Biblioteca,” and can expose operation navigation on the login page because `activeNav === 'operacion'` is treated as authorization. The global sidebar in `src/components/OperacionSidebar.astro` exposes the full five-stage workflow to every operator with emoji icons, no role filtering, and incomplete mobile drawer behavior. Most visual decisions are hard-coded Tailwind utilities in `src/styles/global.css`, which also mixes Tailwind, rich-content rendering, editor contracts, tooltips, and sidebar behavior.

## Decision drivers
- role-specific primary actions
- mobile-first accessibility
- incremental migration without breaking existing routes or Studio DOM hooks
- no new runtime UI framework

## Considered options
- **Single generic shell with conditional blocks** _(rejected)_ — pros: minimal structural change; cons: public visitors, students, operators, allies, and coordinators still share one confusing navigation; does not solve the core problem
- **Full React/shadcn rewrite** _(rejected)_ — pros: modern component model; cons: introduces a new runtime component system and rewrites stable Astro screens without improving the navigation problem enough to justify the risk
- **CSS-only restyle** _(rejected)_ — pros: low implementation cost; cons: improves appearance but leaves actor paths, role-specific homes, and task navigation confusing
- **Audience shells plus tokenized primitives** — pros: gives each actor a clear home, keeps `PortalLayout.astro` as a compatibility facade, preserves behavioral contracts, and allows reversible vertical slices; cons: requires splitting `global.css`, introducing `PublicShell`, `LearningShell`, `OperationsShell`, `AuthShell`, and a token layer under `src/lib/tema-marca.ts`

## Decision
Refactor `src/components/PortalLayout.astro` into a thin compatibility facade that selects `PublicShell`, `LearningShell`, `OperationsShell`, or `AuthShell`; split `src/styles/global.css` into `tokens.css`, `base.css`, `components.css`, `rich-content.css`, and `operacion.css`; extend `src/lib/tema-marca.ts` while retaining `MarcaTheme`, `resolveBrandTheme()`, and `themeStyleVars()`; build navigation through `src/lib/ui-navigation.ts` using `normalizeEditorialRoles`, `hasOperatorCapability`, and `operatorMatchesResourceBrand` from `src/lib/kh-governance-core.mjs`.

## Consequences
Navigation becomes presentation-only and must never be mistaken for authorization; every server-side session, capability, brand, program, and entitlement check remains authoritative. Existing routes, query parameters, form names, element IDs, `.rich-content`, `.rich-editor-surface`, `.rt-*`, `.op-sidebar`, and `data-*` hooks must be preserved until consumers migrate. Each phase is independently deployable and revertible, but the migration leaves mixed visual styles until all audiences adopt the new shells.