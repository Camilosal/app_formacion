---
kind: design
name: Adopt native Astro components and Tailwind v4 tokens instead of a runtime UI framework
source: session
category: adr
---

# Adopt native Astro components and Tailwind v4 tokens instead of a runtime UI framework

_Source: coding plans from commit period 5039da1 → 5b52b2a — records intent at planning time; the implementation may lag or differ._

**Status:** accepted

## Context
The redesign targets a coherent, modern, mobile-first product across many large pages such as `src/pages/mi-aprendizaje/index.astro`, `src/pages/aula/[programa]/[leccion].astro`, and `src/pages/operacion/cursos/[slug].astro`. Introducing React, shadcn, Radix, or another runtime component system would add a new runtime layer and rewrite stable Astro screens without solving the core navigation problem.

## Decision drivers
- no new runtime dependency
- preserve existing Strapi models, API contracts, and server-rendered behavior
- incremental adoption through reusable primitives
- performance via server rendering

## Considered options
- **Full React/shadcn rewrite** _(rejected)_ — pros: rich prebuilt component ecosystem; cons: new runtime, hydration cost, rewrites stable screens, increases regression risk for authentication, payments, downloads, editorial transitions, and Studio behavior
- **Native Astro components + Tailwind v4 tokenized design system** — pros: no client runtime, preserves SSR, allows phased adoption of `Container`, `Button`, `Field`, `Tabs`, `Dialog`, `Drawer`, `DataTable`, `Pagination`, `ResourceImage`, and other primitives under `src/components/ui/`; keeps `tema-marca.ts` compatible while adding derived tokens; cons: team must build accessible primitives rather than importing them
- **CSS-only restyle** _(rejected)_ — pros: fastest visual update; cons: leaves actor paths and task navigation confusing

## Decision
Build the redesign with native Astro components and HTML using Tailwind v4. Split `src/styles/global.css` into `tokens.css`, `base.css`, `components.css`, `rich-content.css`, and `operacion.css`, and extend `src/lib/tema-marca.ts` with accessible derived tokens while retaining `MarcaTheme`, the four existing CSS variables, `resolveBrandTheme()`, and `themeStyleVars()`. Components accept serialized data and never Strapi client objects.

## Consequences
No new client-side framework to ship or hydrate. Visual consistency comes from a finite set of token-driven primitives. Rich-content selectors, editor contracts, `.rich-content`, `.rich-editor-surface`, `.rt-*`, and Studio DOM hooks are preserved so existing tests and scripts continue working. Catalog caching, CSP migration, Strapi schema changes, and replacing the rich-text editor are explicitly deferred to a separate initiative.