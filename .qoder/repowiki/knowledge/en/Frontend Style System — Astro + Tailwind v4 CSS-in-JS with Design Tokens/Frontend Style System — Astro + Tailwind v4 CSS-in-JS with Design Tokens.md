---
kind: frontend_style
name: Frontend Style System — Astro + Tailwind v4 CSS-in-JS with Design Tokens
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
    - src/lib/ui-iconos.mjs
    - src/lib/tema-marca.ts
    - src/lib/tema-contraste.mjs
---

## What system/approach is used

The portal is an **Astro** application (server output, `@astrojs/node` adapter) that styles its UI with **Tailwind CSS v4 via the Vite plugin** (`@tailwindcss/vite`) and a hand-authored CSS layering strategy. There is no SCSS, Sass, or PostCSS pipeline — only plain `.css` files imported through `@import`, compiled by Tailwind's native engine.

The styling stack consists of:
- `astro.config.mjs` — registers `react()` integration and the Tailwind Vite plugin; `output: 'server'` means styles are inlined into server-rendered HTML.
- `src/styles/global.css` — single entry point that `@import`s `base.css`, `tokens.css`, `components.css`, `rich-content.css`, and `operacion.css`.
- `src/styles/base.css` — imports Tailwind (`@import "tailwindcss"`) and `tokens.css`, then declares `@theme inline { ... }` variables that map semantic tokens onto Tailwind's theme keys (`--font-sans`, `--color-brand`, `--color-surface`, etc.).
- `src/styles/tokens.css` — primitive and semantic design tokens as CSS custom properties on `:root`.
- `src/styles/components.css` — component primitives inside `@layer components`.
- `src/styles/rich-content.css` — typography and layout for rich-text content produced by the editor.
- `src/styles/operacion.css` — operational studio-specific helpers (help badges, tooltips, collapsible sidebar).

## Key files and packages

- `astro.config.mjs` — Tailwind plugin registration, React integration, site URL.
- `src/styles/global.css` — master import manifest.
- `src/styles/tokens.css` — color palette (`forest-*`, `clay-600`, `ink-*`, `paper`, `white`), surfaces, text, borders, brand/accent/focus, spacing scale (`--space-*`), container widths (`--container-sm` … `--container-page`), radii, shadows, motion durations, font families (`--font-sans`, `--font-display`), and clamp-based responsive type scale (`--text-lg` … `--text-6xl`).
- `src/styles/base.css` — Tailwind `@theme inline` mapping, global resets (`html`, `body`, headings, `p`, `img`), focus-visible ring, skip-link, reduced-motion handling.
- `src/styles/components.css` — `ui-container`, `ui-display`, `ui-title`, `ui-section-title`, `ui-card-title`, hero primitives (`.ui-hero`, `.ui-hero__media`, `.ui-hero__scrim`, `.ui-hero__content`), buttons (`.ui-button`, `.ui-button-secondary`, `.ui-button-ghost`), cards, badges, fields, controls, alerts, tables, drawers, tooltips, and embed/focus-mode overrides.
- `src/styles/rich-content.css` — `.rich-content` / `.rich-editor-surface` typography, callouts, code blocks, math blocks, accordion, columns, CTA links, and the unified `.rt-toolbar` / `.rt-group` / `.rt-btn` / `.rt-select` editor surface.
- `src/styles/operacion.css` — `.help-badge`, `.hub-tooltip`, `.op-sidebar[data-collapsed]` responsive collapse.
- `src/lib/ui-iconos.mjs` — 24x24 SVG path registry (`ICONOS`) plus category→icon mapping (`CATEGORIA_ICONO`); consumed by `Icon.astro`.
- `src/lib/tema-marca.ts` — `MarcaTheme` interface, `DEFAULT_HUB_THEME`, `BRAND_THEMES` map keyed by slug (e.g. `iwage_granja`, `iwage_cafe`, `espacios_plus`, `marca_personal`), `resolveBrandTheme()`, and `themeStyleVars()` which emits CSS variables.
- `src/lib/tema-contraste.mjs` — `readableForeground(hex)` luminance helper and `accessibleBrandTokens({ primary })` deriving `--brand-on-primary`, `--brand-soft`, `--brand-border`, `--focus-ring` from a brand primary.

## Architecture and conventions

1. **Two-layer token model.** `tokens.css` defines *primitives* (`--forest-950`, `--clay-600`, `--ink-900`, `--paper`, `--white`) and *semantic* aliases (`--color-surface`, `--color-text`, `--color-brand`, `--color-accent`, `--color-focus`, `--color-success`, `--color-warning`, `--color-danger`, `--color-info`). The comment in `tokens.css` states the rule explicitly: "Components must consume the semantic layer." Brand overrides are injected at runtime via `--brand-primary`, `--brand-accent`, `--brand-surface`, `--brand-badge-text` emitted by `themeStyleVars()` in `tema-marca.ts`, which calls `accessibleBrandTokens()` to compute accessible foregrounds.

2. **Tailwind `@theme inline` bridge.** `base.css` maps semantic tokens onto Tailwind's built-in theme keys so utility classes like `bg-brand`, `text-ink`, `border-line` resolve against CSS variables rather than static values. This lets brand themes be swapped without recompiling Tailwind.

3. **Layered CSS organization.** `global.css` is the single import manifest; `base.css` handles reset + Tailwind theme; `components.css` uses `@layer components` so Tailwind utilities can override them; `rich-content.css` and `operacion.css` are domain-scoped additions. Components reference these layers by class name, not by file.

4. **Component primitives over ad-hoc classes.** Reusable visual building blocks live in `components.css` under the `ui-` namespace: `ui-container`, `ui-display`, `ui-title`, `ui-section-title`, `ui-card-title`, `ui-hero`, `ui-button`, `ui-button-secondary`, `ui-button-ghost`, `ui-card`, `ui-badge`, `ui-field`, `ui-control`, `ui-alert`, `ui-table`, `ui-drawer`, `ui-nav-link`, `ui-tooltip-trigger`, `ui-tooltip`. Components in `src/components/**` compose these primitives together with Tailwind utilities (e.g. `class="ui-card p-4 space-y-4"`).

5. **Responsive strategy via CSS variables + clamp.** Type scale uses `clamp()` expressions (`--text-lg: clamp(1.05rem, 1rem + 0.35vw, 1.1875rem)`, etc.) so there are no explicit breakpoint media queries for typography. Container width is fixed to `--container-page: 76rem` across all pages. A single `@media (prefers-reduced-motion: reduce)` block disables animations globally. The `ui-hero` sizes use `clamp(...vh...)` for fluid heights.

6. **Brand/theme per slug.** `tema-marca.ts` exposes `BRAND_THEMES` keyed by slug and `resolveBrandTheme(slug?, customTema?)` merges defaults with overrides; `themeStyleVars(theme)` serializes the resolved theme into a CSS variable string. `tokens.css` reads `--brand-primary`, `--brand-accent`, `--brand-surface`, `--brand-badge-text` and derives `--color-brand`, `--color-brand-hover`, `--color-on-brand`, `--color-brand-soft`, `--color-brand-border`, `--color-accent` from them. This makes brand theming a runtime CSS-variable swap.

7. **Accessibility baked into tokens.** `tokens.css` documents contrast ratios (e.g. `--ink-500: #5f6b63 /* ≥4.5:1 sobre --color-surface-muted (AA texto) */`). `tema-contraste.mjs` computes `--brand-on-primary` from luminance so brand backgrounds always have readable text. Focus ring is standardized via `--color-focus` and `:focus-visible` in `base.css`. Skip-link and `.sr-only-focusable` utilities are provided.

8. **Icons as inline SVG paths.** `ui-iconos.mjs` stores raw SVG path strings keyed by name; `Icon.astro` renders them as `<svg>` elements. Unknown names return `''` so no empty box is painted — text remains the source of truth.

9. **Rich content isolation.** `rich-content.css` targets `.rich-content` and `.rich-editor-surface` selectors so editor output and rendered content share one style surface without leaking into the app shell.

10. **Operational mode isolation.** `operacion.css` adds studio-only helpers; `components.css` provides `body[data-embed="1"] .ui-shell-chrome` and `body[data-focus-mode="1"]` overrides to hide chrome in embedded/focus modes.

## Conventions and constraints observed

- **All CSS lives in `src/styles/*.css`; nothing else owns styles.** Stylesheets are composed through `global.css` and imported by Astro pages/components.
- **Components consume semantic tokens, never primitives.** The comment in `tokens.css` prescribes this; components reference `var(--color-brand)`, `var(--color-text)`, `var(--control-height)`, etc.
- **UI primitives use the `ui-` prefix** (e.g. `ui-card`, `ui-button`, `ui-badge`, `ui-control`, `ui-field`, `ui-alert`, `ui-drawer`, `ui-nav-link`, `ui-tooltip-trigger`, `ui-tooltip`). New shared UI should follow this naming.
- **Brand colors are overridden via CSS variables**, not by editing `tokens.css`. Runtime themes come from `themeStyleVars()` in `tema-marca.ts`.
- **Typography is scale-driven via `--text-*` clamp variables**; new headings should reuse `ui-display`, `ui-title`, `ui-section-title`, or `ui-card-title` rather than inventing new sizes.
- **Spacing uses `--space-*` tokens** (0.25rem … 4rem) and Tailwind spacing utilities derived from them.
- **Focus visibility uses the standardized `--color-focus` ring** defined in `tokens.css` and applied in `base.css`.
- **Reduced motion is respected globally** via `@media (prefers-reduced-motion: reduce)` in `base.css`.
- **Icons are registered centrally** in `ui-iconos.mjs`; new icons must be added there and referenced by name.
- **Rich content styling is scoped to `.rich-content` / `.rich-editor-surface`** to avoid polluting the app shell.
- **Operational UI is isolated** in `operacion.css` and uses `data-collapsed` attributes on `.op-sidebar` for responsive collapse.