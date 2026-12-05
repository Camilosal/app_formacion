---
kind: design
name: Use a shell-first, audience-scoped navigation model over a single generic portal shell
source: session
category: adr
---

# Use a shell-first, audience-scoped navigation model over a single generic portal shell

_Source: coding plans from commit period 5039da1 → 5b52b2a — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The existing `PortalLayout.astro` and `OperacionSidebar.astro` mix public marketing navigation with operator workflows, show the full five-stage workflow to every operator, and treat `activeNav === 'operacion'` as authorization. Public visitors, students, editors, reviewers, facilitators, administrators, allies, and institutional coordinators all share one dense navigation surface.

## Decision drivers
- clear actor journeys per audience
- navigation must not imply authorization
- mobile-first accessibility
- reversible incremental migration

## Considered options
- **Single generic shell for all actors** _(rejected)_ — pros: minimal new code; keeps current behavior; cons: confuses public and operational paths; hides role-specific homes; forces one-size-fits-all navigation
- **Shell-first facade plus `PublicShell`, `LearningShell`, `OperationsShell`, `AuthShell`** — pros: preserves `PortalLayout` props and security-test contracts; gives each actor a dedicated home and landmarks; separates visible navigation from server-side session/entitlement checks; cons: requires refactoring shared layout and sidebar logic; needs tests for the navigation matrix
- **CSS-only restyle of the existing shell** _(rejected)_ — pros: lowest implementation cost; cons: does not fix actor paths, role-specific homes, or task-oriented navigation

## Decision
Keep `PortalLayout.astro` as a compatibility facade that selects an audience shell (`PublicShell`, `LearningShell`, `OperationsShell`, `AuthShell`). Navigation is presentation-only; every existing server-side session, capability, brand, program, and entitlement check remains authoritative. A single accessible mobile pattern with correct focus containment, Escape handling, backdrop behavior, scroll locking, and focus restoration replaces the current global sidebar.

## Consequences
Each actor gets an obvious landing page and 3–5 primary destinations. Operators see task-oriented groups (Inicio, Cursos y recursos, Aprendices y seguimiento, Comunidad y asistente, Aliados y licencias, Gobernanza y administración) instead of the full taxonomy. Direct URLs remain protected by existing guards, but tests must prove navigation hiding is not mistaken for authorization. The change is independently deployable and revertible phase by phase.