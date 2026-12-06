---
kind: design
name: Adopt a semantic design system built from native Astro components and Tailwind v4 tokens instead of a runtime UI framework
source: session
category: adr
---

# Adopt a semantic design system built from native Astro components and Tailwind v4 tokens instead of a runtime UI framework

_Source: coding plans from commit period 6b19c94 → ce0d287 — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
Visual decisions are scattered across `src/styles/global.css` and hard-coded utilities; only four runtime brand variables exist in `src/lib/tema-marca.ts`. Typography, spacing, controls, surfaces, status colors, focus rings, and motion are not tokenized, and rich-content/editor rules are mixed with global styles.

## Decision drivers
- no new runtime dependency
- incremental adoption per phase
- accessible primitives with explicit tokens
- preserved rich-content and editor contracts

## Considered options
- **CSS-only restyle of existing pages** _(rejected)_ — pros: lowest implementation cost; cons: improves appearance only; leaves actor paths, role-specific homes, and task navigation confusing
- **React/shadcn/Radix component library** _(rejected)_ — pros: pre-built accessible primitives; cons: adds a client-side runtime and requires rewriting stable Astro screens; conflicts with the server-rendered strategy
- **Native Astro components plus Tailwind v4 tokens** — pros: zero new runtime; tokens centralize surfaces, brand, text, borders, focus, spacing, radii, shadows, motion, and breakpoints; components accept serialized data rather than Strapi objects; can be adopted page by page; cons: primitives must be implemented and maintained in-house; initial split of `global.css` risks breaking stored rich content if selectors are not preserved exactly

## Decision
Split `src/styles/global.css` into `tokens.css`, `base.css`, `components.css`, `rich-content.css`, and `operacion.css`, moving existing selectors unchanged. Extend `src/lib/tema-marca.ts` with derived tokens such as `--brand-on-primary`, `--brand-soft`, `--brand-border`, and `--focus-ring`. Build reusable primitives under `src/components/ui/` (Container, PageHeader, Button, ActionLink, Field, Alert, StatusBadge, EmptyState, Tabs, DataTable, Pagination, Dialog, Drawer, Disclosure) and `src/components/media/ResourceImage.astro` with explicit dimensions, responsive `sizes`, lazy loading below the fold, and high fetch priority only for LCP images.

## Consequences
Tokens and primitives become the single source of visual truth and can be adopted incrementally per phase. Brand themes must validate contrast for every built-in and custom theme. Rich-content and editor contracts survive the stylesheet split because selectors are moved verbatim. Components consume serialized payloads, keeping Strapi coupling out of the UI layer.