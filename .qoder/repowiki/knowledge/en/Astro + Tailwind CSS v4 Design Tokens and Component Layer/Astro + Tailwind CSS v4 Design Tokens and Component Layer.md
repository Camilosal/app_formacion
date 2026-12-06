---
kind: frontend_style
name: Astro + Tailwind CSS v4 Design Tokens and Component Layer
category: frontend_style
scope:
    - '**'
source_files:
    - astro.config.mjs
    - src/styles/global.css
    - src/styles/base.css
    - src/styles/tokens.css
    - src/styles/components.css
    - src/styles/rich-content.css
    - src/styles/operacion.css
    - src/lib/tema-marca.ts
    - src/lib/tema-contraste.mjs
    - src/components/PortalLayout.astro
---

## System overview

The portal is an Astro application (SSR, `output: 'server'`, Node adapter) whose visual layer is built on **Tailwind CSS v4** (`@tailwindcss/vite` plugin in `astro.config.mjs`) combined with a hand-authored CSS token/component layer under `src/styles/`. There is no SCSS, Sass, PostCSS, or external component library — styling is pure CSS + Tailwind utilities.

## Entry point and import order

All styles are aggregated by `src/styles/global.css`, which `@import`s the files in a strict order:

1. `base.css` — imports `tailwindcss` and `tokens.css`, then defines `@theme inline { ... }` that maps semantic tokens to Tailwind's theme keys (`--font-sans`, `--font-display`, `--color-surface`, `--color-ink`, `--color-muted`, `--color-line`, `--color-brand`, `--color-brand-soft`, `--color-on-brand`).
2. `tokens.css` — primitive and semantic CSS custom properties on `:root`.
3. `components.css` — the `@layer components` block of UI primitives.
4. `rich-content.css` — rich-text / editor surface styles.
5. `operacion.css` — operator panel only.

`global.css` is imported exactly once, from `src/components/PortalLayout.astro`, so every page inherits the same base.

## Token system (`src/styles/tokens.css`)

Tokens are split into two layers:

- **Primitives**: brand palette (`--forest-900`, `--clay-600`, `--ink-900`, `--paper`, `--white`), functional colors (`--color-success`, `--color-warning`, `--color-danger`, `--color-info`), focus ring (`--focus-ring`), image backdrop (`--color-image-backdrop`, `--color-on-image`).
- **Semantic aliases**: `--color-surface`, `--color-surface-raised`, `--color-text`, `--color-text-muted`, `--color-border`, `--color-brand`, `--color-brand-hover`, `--color-on-brand`, `--color-brand-soft`, `--color-brand-border`, `--color-accent`.

Typography uses a single monotonic scale (`--text-xs` … `--text-6xl`) where larger sizes use `clamp()` for fluid scaling; spacing (`--space-*`), container widths (`--container-sm` … `--container-page`), radii (`--radius-*`), shadows, control height, and motion durations (`--motion-fast`, `--motion-normal`) are all declared here. The comment in the file states the intent: *"Components must consume the semantic layer."*

Brand theming is resolved at runtime via `src/lib/tema-marca.ts`, which holds `BRAND_THEMES` per brand slug (e.g. `iwage_cafe`, `iwage_hospeda`, `espacios_plus`, `app_iwagranja`) plus `DEFAULT_HUB_THEME`. `resolveBrandTheme()` merges a brand with any `customTema`, and `themeStyleVars()` emits a CSS string of `--brand-primary`, `--brand-accent`, `--brand-surface`, `--brand-badge-text` plus derived tokens from `accessibleBrandTokens()` in `src/lib/tema-contraste.mjs`. That helper computes `--brand-on-primary` via WCAG luminance (`readableForeground`) and derives `--brand-soft` / `--brand-border` with `color-mix()`. Pages such as `src/pages/marca/[marca].astro` inject these variables inline on the root element.

## Component primitives (`src/styles/components.css`)

A single `@layer components` block defines the shared UI vocabulary:

- Layout: `.ui-container` (max-width `var(--container-page)`, centered).
- Typography: `.ui-display`, `.ui-title`, `.ui-section-title`, `.ui-card-title`, `.ui-eyebrow`.
- Hero: `.ui-hero` with three sizes (`default`, `editorial`, `band`), media layer, scrim gradients, and content overrides for white text over images.
- Controls: `.ui-button`, `.ui-button-secondary`, `.ui-button-ghost`, `.ui-control`, `.ui-field`, `.ui-nav-link`.
- Feedback: `.ui-alert[data-tone]`, `.ui-badge[data-tone]` (success/warning/danger/info).
- Data: `.ui-table-wrap`, `.ui-table`, `.ui-drawer`, `.ui-tooltip-trigger`, `.ui-tooltip`.

These classes are used across both the public portal and the operation studio (e.g. `src/components/operacion/ResourceStructureEditor.astro` mixes `ui-card`, `ui-button`, `ui-button-secondary`, `ui-control`, `ui-alert`).

## Rich content layer (`src/styles/rich-content.css`)

Styling for `.rich-content` and `.rich-editor-surface` covers headings, lists, links, blockquotes, code, tables, figures, callouts (`rt-callout-info|tip|warning|danger`), accordions, columns (`rt-cols-2` / `rt-col`), math blocks, and the unified editor toolbar (`.rt-toolbar`, `.rt-group`, `.rt-btn`, `.rt-select`). This layer is intentionally scoped to those class names so it does not leak into the rest of the app.

## Operator-only styles (`src/styles/operacion.css`)

Defines `.help-badge`, `.help-var-chip`, `.hub-tooltip`, and the collapsible sidebar behavior (`.op-sidebar[data-collapsed="true"]`) gated behind `@media (min-width: 1024px)`.

## Responsive strategy

- Fluid typography via `clamp()` in tokens.
- Container width fixed by `--container-page` (76rem); `.ui-container` centers it.
- Focus-visible outline, `prefers-reduced-motion` handling in `base.css` (disables scroll-behavior, animations, transitions).
- Embed mode (`body[data-embed="1"] .ui-shell-chrome { display: none }`) and focus mode (`body[data-focus-mode="1"]`) hide chrome for modal/embedded contexts.
- No explicit mobile-first breakpoints beyond the 1024px operator sidebar rule — responsive behavior comes from Tailwind utilities applied in templates.

## Conventions observed

- Components consume semantic tokens (`--color-brand`, `--color-surface`, `--control-height`, `--radius-*`) rather than raw hex values.
- Brand-specific colors are injected via `style="... var(--brand-primary)"` or through `themeStyleVars()` on the document root; there is no CSS-in-JS framework.
- Tailwind utilities are composed alongside the `ui-*` primitives (e.g. `class="ui-card p-3.5"`, `class="ui-button-secondary text-xs cursor-pointer"`).
- The `@layer components` block is the single place for shared component CSS; global resets live in `base.css`.
- Rich content and editor styles are isolated under `.rich-content` / `.rich-editor-surface` selectors.
- The operator panel has its own stylesheet (`operacion.css`) kept separate from the public portal.