---
kind: frontend_style
name: Astro + Tailwind CSS v4 Design System with Per-Brand Theme Tokens
category: frontend_style
scope:
    - '**'
source_files:
    - src/styles/global.css
    - src/components/PortalLayout.astro
    - src/lib/tema-marca.ts
    - astro.config.mjs
    - package.json
---

## What system/approach is used

The frontend styling of the Formación Hub BFF is built on **Astro** (server-rendered `.astro` pages) with **Tailwind CSS v4** loaded through `@tailwindcss/vite` and imported via a single global stylesheet. There is no component-scoped CSS framework, CSS-in-JS library, or design-token package — styling is composed from:

1. **Tailwind utility classes** applied directly in Astro templates (e.g. `PortalLayout.astro`, `OperacionSidebar.astro`, `FieldLabel.astro`).
2. **One global stylesheet** at `src/styles/global.css` that imports Tailwind (`@import "tailwindcss"`) and declares all custom component styles.
3. **CSS custom properties** for per-brand theming, injected at runtime by `src/lib/tema-marca.ts`.

No SCSS, PostCSS plugins beyond Tailwind, or third-party UI kit (no shadcn, MUI, Radix) are present in `package.json`.

## Key files and packages

- `astro.config.mjs` — registers `@astrojs/node` adapter, `@astrojs/react`, and the Tailwind v4 Vite plugin; sets `output: 'server'`.
- `package.json` — dependencies include `astro`, `@astrojs/node`, `@astrojs/react`, `tailwindcss`, `@tailwindcss/vite`, `react`, `react-dom`; no CSS framework dependency.
- `src/styles/global.css` — the single global stylesheet (~524 lines). Imports Tailwind and defines all custom classes.
- `src/components/PortalLayout.astro` — the root layout that imports `../styles/global.css` once and injects brand theme variables into `<body style={...}>`.
- `src/lib/tema-marca.ts` — runtime theme resolver exposing `DEFAULT_HUB_THEME`, `BRAND_THEMES`, `resolveBrandTheme()`, and `themeStyleVars()` which serializes `--brand-primary`, `--brand-accent`, `--brand-surface`, `--brand-badge-text` as inline CSS variables.
- `src/components/OperacionSidebar.astro` — uses the `op-sidebar[data-collapsed]` hook styled in `global.css`.

## Architecture and conventions

### Global stylesheet strategy
All non-Tailwind styles live in `src/styles/global.css`. It is imported exactly once, from `PortalLayout.astro`, so every page inherits it. The file is organized into logical blocks:

- Utility helpers: `.help-badge`, `.help-var-chip`, `.hub-tooltip`.
- Rich content rendering: `.rich-content`, `.rich-editor-surface` with nested rules for `h1..h4`, `p`, `ul/ol`, `blockquote`, `pre/code`, `mark`, `hr`, `figure/img`, `table`, `sup/sub`.
- Editor surface tokens: `.rt-*` prefixed classes for the rich-text editor toolbar and callouts (`rt-callout-info/tip/warning/danger`, `rt-cols-2/col`, `rt-align-*`, `rt-indent-*`, `rt-size-*`, `rt-color-*`, `rt-bg-*`).
- Operator sidebar responsive behavior under `@media (min-width: 1024px)` using `[data-collapsed="true"]` attribute selectors.
- Toolbar button primitives: `.rt-toolbar`, `.rt-toolbar-row`, `.rt-group`, `.rt-btn`, `.rt-select`, `.rt-btn-accent`, `.rt-btn-media`, `.rt-btn-block`.

### Brand theming via CSS custom properties
`src/lib/tema-marca.ts` defines a `MarcaTheme` interface (`primary`, `accent`, `surface`, `badgeText`) and a `BRAND_THEMES` map keyed by slug (`iwage_granja`, `iwage_meliponas`, `iwage_naturaleza`, `iwage_cafe`, `iwage_hospeda`, `iwage_tierras`, `app_iwagranja`, `espacios_plus`, `marca_personal`), falling back to `DEFAULT_HUB_THEME`. `themeStyleVars(theme)` returns a string of CSS variables consumed in `PortalLayout.astro` via `style={themeStyleVars(theme)}` on `<body>`. Components reference these through `var(--brand-primary, #166534)` (used in `.rich-content a.rt-cta-link`).

### Responsive strategy
Responsive behavior is expressed almost entirely with Tailwind's breakpoint prefixes (`sm:`, `md:`, `lg:`) inside Astro templates, plus one media query block in `global.css` for the collapsible operator sidebar. No dedicated responsive breakpoints are configured in Tailwind; the default Tailwind v4 breakpoints are used.

### Component-level styling
Components use Tailwind utilities inline rather than separate CSS modules. Examples observed in `PortalLayout.astro`: `bg-white/95 backdrop-blur sticky top-0 z-30`, `max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4`, `hidden sm:inline-block`, `hover:bg-slate-100`, etc. The only exception is the rich-text editor surface, whose styles are centralized in `global.css` because they must match both rendered output and editor input.

### Typography and color palette
Typography uses Tailwind defaults plus explicit overrides in `global.css` for rich content headings (`font-weight: 800/700`, `letter-spacing: -0.015em`, `line-height: 1.25`). Color usage is predominantly Tailwind's `slate-*` scale (`#0f172a`, `#1e293b`, `#334155`, `#64748b`, `#cbd5e1`, `#e2e8f0`, `#f1f5f9`, `#f8fafc`) with semantic accent colors (`#166534` / `#047857` emerald, `#d97706` amber, `#0284c7` sky, `#be123c` rose) reserved for callouts, badges, and CTAs.

## Conventions and constraints

- **Single entry point for styles**: `src/styles/global.css` is the only place where `@import "tailwindcss"` appears; it is imported from `PortalLayout.astro`. Adding new global styles belongs here, not in component files.
- **Tailwind-first, custom-CSS-second**: All layout, spacing, typography, and responsive behavior is written as Tailwind utility classes in `.astro` templates. Custom CSS is reserved for shared visual primitives (`.rt-*`, `.rich-content`, `.hub-tooltip`, `.help-badge`) and editor surfaces.
- **Brand themes are runtime CSS variables**: New brands are added by extending `BRAND_THEMES` in `src/lib/tema-marca.ts` and passing the resulting `MarcaTheme` to `PortalLayout` props; components consume values via `var(--brand-primary, ...)` rather than hard-coded hex literals.
- **Editor surface class names are stable**: Classes prefixed `rt-*` and the `.rich-content` / `.rich-editor-surface` wrappers are part of the rich-text contract between the editor and renderer; renaming them would break both sides.
- **Operator sidebar uses attribute-based state**: Collapsed state is driven by `data-collapsed="true"` on `.op-sidebar` and styled via an `@media (min-width: 1024px)` block — this pattern should be reused for other collapsible panels.
- **No Tailwind config file exists**: There is no `tailwind.config.*` in the repository; customization happens purely through the global stylesheet and CSS variables, not Tailwind configuration.