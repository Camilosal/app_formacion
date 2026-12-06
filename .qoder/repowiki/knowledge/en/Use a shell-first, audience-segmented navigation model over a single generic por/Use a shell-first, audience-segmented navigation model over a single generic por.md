---
kind: design
name: Use a shell-first, audience-segmented navigation model over a single generic portal shell
source: session
category: adr
---

# Use a shell-first, audience-segmented navigation model over a single generic portal shell

_Source: coding plans from commit period 6b19c94 → ce0d287 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The existing `PortalLayout.astro` mixes public, student, and operator navigation in one component, shows “Mi Biblioteca” unconditionally, and treats `activeNav === 'operacion'` as authorization. Operators see the full five-stage workflow regardless of role, and users with multiple identities get competing navigation bars.

## Decision drivers
- clear actor journeys per persona
- navigation must not be mistaken for authorization
- preserve every existing route, query parameter, session cookie, and entitlement check
- mobile-first accessibility

## Considered options
- **Single generic shell with conditional blocks** _(rejected)_ — pros: minimal refactor surface; keeps current props contract; cons: mixes unrelated actors, encourages hiding links instead of enforcing access, hard to scale new roles
- **Audience shells behind a compatibility facade** — pros: keeps `PortalLayout.astro` props and security-test contracts intact; each actor gets a dedicated shell (PublicShell, LearningShell, OperationsShell, AuthShell); navigation is presentation-only while server-side guards stay authoritative; cons: requires a migration layer and careful prop forwarding across phases
- **Full React/shadcn application rewrite** — pros: modern component model; cons: introduces a new runtime framework and rewrites stable Astro screens without solving the core navigation problem; too risky alongside authentication, payments, downloads, editorial transitions, and Studio behavior

## Decision
Refactor `PortalLayout.astro` into a thin compatibility facade that selects one of four audience shells (`PublicShell`, `LearningShell`, `OperationsShell`, `AuthShell`) based on resolved session and path. Navigation may hide irrelevant links but never replaces existing server-side session, capability, brand scope, or entitlement checks. A context switcher is used when a user holds both student and operator identities.

## Consequences
Each actor gains an obvious landing page and 3–5 primary destinations. Direct URLs remain protected by unchanged authorization logic, so tests must assert that hidden links are still denied. The facade preserves all existing props and security-test contracts during incremental rollout. Mobile navigation uses one accessible drawer pattern with focus containment, Escape handling, scroll locking, backdrop behavior, and focus restoration.