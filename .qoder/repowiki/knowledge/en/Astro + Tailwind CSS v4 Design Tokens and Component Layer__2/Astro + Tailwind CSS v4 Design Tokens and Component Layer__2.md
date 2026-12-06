---
kind: frontend_style
name: Astro + Tailwind CSS v4 Design Tokens and Component Layer
category: frontend_style
scope:
    - '**'
source_files:
    - src/styles/global.css
    - src/styles/tokens.css
    - src/styles/base.css
    - src/styles/components.css
    - src/styles/rich-content.css
    - src/styles/operacion.css
    - astro.config.mjs
    - package.json
    - src/components/ui/Button.astro
---

## What system/approach is used

The portal is an **Astro server-rendered** application (`astro.config.mjs`, `output: 'server'`, adapter `@astrojs/node` in standalone mode) with a small React integration for interactive widgets. Styling is built on **Tailwind CSS v4** loaded through `@tailwindcss/vite` as a Vite plugin, with no `tailwind.config.*` file — configuration lives in CSS via `@theme inline`.

The styling stack has three layers:
1. **Design tokens** — `src/styles/tokens.css` defines primitive color/typography/space/radius/shadow/motion variables plus semantic aliases (`--color-surface`, `--color-brand`, `--color-text`, etc.).
2. **Base & global resets** — `src/styles/base.css` imports Tailwind, maps token variables into Tailwind's `@theme inline` (font families, surface/brand colors), and sets global HTML/body rules, focus-visible outlines, skip-link, reduced-motion handling.
3. **Component primitives** — `src/styles/components.css` declares `.ui-*` classes inside `@layer components` (container, display/title typography, hero with scrim, buttons, cards, badges, alerts, tables, drawers, tooltips).
4. **Rich content / editor styles** — `src/styles/rich-content.css` styles the WYSIWYG output (`.rich-content`) and editor surface (`.rich-editor-surface`) including callouts, accordions, math blocks, toolbar, and column layouts.
5. **Operations shell styles** — `src/styles/operacion.css` adds help badges, tooltips, and the collapsible operations sidebar.

All layers are aggregated by `src/styles/global.css` which `@import`s them in order.

## Key files and packages

- `package.json` — dependencies include `tailwindcss ^4.3.3`, `@tailwindcss/vite ^4.3.3`, `@astrojs/react ^4.2.0`.
- `astro.config.mjs` — registers `@tailwindcss/vite` plugin; site URL from `APP_URL`; security `checkOrigin: false`.
- `src/styles/global.css` — single entry point that imports base → tokens → components → rich-content → operacion.
- `src/styles/tokens.css` — design token root (`:root { ... }`) with forest/clay/ink palette, brand overrides via `--brand-primary`, `--brand-on-primary`, `--brand-soft`, `--brand-border`, `--brand-accent`, focus ring `--focus-ring`, container widths, spacing scale, radius, shadows, motion timings.
- `src/styles/base.css` — `@import "tailwindcss"`, `@theme inline` mapping of tokens to Tailwind theme keys, global HTML/body/reset rules, `prefers-reduced-motion`.
- `src/styles/components.css` — `@layer components` block with `.ui-container`, `.ui-display`, `.ui-title`, `.ui-section-title`, `.ui-card-title`, `.ui-hero` (with `data-size="default|editorial|band"` variants), `.ui-button` / `.ui-button-secondary` / `.ui-button-ghost`, `.ui-card`, `.ui-badge[data-tone]`, `.ui-alert[data-tone]`, `.ui-nav-link`, `.ui-table`, `.ui-drawer`, `.ui-tooltip-trigger` / `.ui-tooltip`, plus embed/focus-mode body attributes.
- `src/styles/rich-content.css` — full rich-text rendering stylesheet for `.rich-content` and `.rich-editor-surface` (headings, lists, blockquote, code, mark, hr, figure/img, table, sup/sub, alignment/indentation utilities `rt-align-*`, `rt-indent-*`, size/color classes `rt-size-*`, `rt-color-*`, background chips `rt-bg-*`, callout variants, accordion, two-column grid, CTA link, math blocks, fullscreen editor shell, unified toolbar with `rt-toolbar`, `rt-toolbar-row`, `rt-group`, `rt-btn`, `rt-select`, accent/media/block button variants).
- `src/styles/operacion.css` — `.help-badge`, `.help-var-chip`, `.hub-tooltip`, and responsive collapsed sidebar behavior.
- `src/components/ui/Button.astro` — example component mapping `variant` prop (`primary` | `secondary` | `ghost`) to `.ui-button`, `.ui-button-secondary`, `.ui-button-ghost` class names.

## Architecture and conventions

- **Token-first, semantic layer**: `tokens.css` comment states "Primitive and semantic tokens. Components must consume the semantic layer." Branding is injected at runtime via CSS custom properties `--brand-primary`, `--brand-on-primary`, `--brand-soft`, `--brand-border`, `--brand-accent` so different brands can override without touching component CSS.
- **Tailwind v4 `@theme inline`**: Base font families and surface/brand colors are exposed to Tailwind utilities through `@theme inline` rather than a config file, keeping everything in CSS.
- **Layered CSS organization**: `global.css` is the only import consumers should use; it chains base → tokens → components → rich-content → operacion. This ordering ensures Tailwind utilities can override component primitives (documented in `components.css` header comment).
- **`.ui-*` naming convention for shared primitives**: All cross-cutting UI primitives live under the `.ui-` namespace in `components.css` (buttons, cards, badges, alerts, nav links, tables, drawers, tooltips). Components like `Button.astro` compose these classes rather than defining new ones.
- **Data-attribute variant pattern**: Variants are expressed via `data-*` attributes on elements — e.g. `.ui-hero[data-size="default|editorial|band"]`, `.ui-badge[data-tone="success|warning|danger|info"]`, `.ui-alert[data-tone=...]`, `.op-sidebar[data-collapsed="true"]`, `body[data-embed="1"]`, `body[data-focus-mode="1"]`.
- **Hero scrim strategy**: The hero uses a solid backdrop color (`--color-image-backdrop`) so text remains legible even if the image fails to load, then applies layered gradients (`--hero-scrim-strong`, `--hero-scrim-soft`) and a directional gradient. Title classes re-override their color to `--color-on-image` when nested inside `.ui-hero__content`.
- **Responsive strategy**: Uses `clamp()` for fluid typography (`--text-lg` through `--text-6xl`) and hero heights, `clamp()` for horizontal padding, `min(24rem, 92vw)` for drawer width, and `@media (min-width: 1024px)` for the operations sidebar collapse. A single page width token `--container-page: 76rem` is documented as the uniform page width across all pages.
- **Accessibility defaults**: Global `:focus-visible` outline using `--color-focus`, `skip-link` utility, `.sr-only-focusable`, `prefers-reduced-motion` media query disabling animations/transitions/scroll-behavior, and `::selection` styled with brand soft.
- **Rich content isolation**: Rich content styles target both `.rich-content` (rendered output) and `.rich-editor-surface` (editor input) so the same visual language applies in both contexts.

## Conventions and constraints

- **Components consume semantic tokens, not raw colors**: `tokens.css` explicitly documents this rule; component CSS references `--color-*` and `--brand-*` variables instead of hard-coded hex values.
- **Brand overrides via CSS custom properties**: Runtime brand injection is done by setting `--brand-primary`, `--brand-on-primary`, `--brand-soft`, `--brand-border`, `--brand-accent` on `:root` or a parent element; `tokens.css` falls back to `var(--brand-primary, var(--forest-900))` etc.
- **Single typography voice**: `components.css` comment notes a single voice for headings across the portal, with the serif font reserved exclusively for the home hero.
- **Uniform page width**: `--container-page: 76rem` is documented as the uniform page width — all pages use the homepage's width.
- **Embed and focus modes**: `body[data-embed="1"]` hides the shell chrome; `body[data-focus-mode="1"]` hides the header, footer, and hero for distraction-free lesson reading.
- **Reduced motion respected**: `base.css` disables scroll-behavior and all transitions/animations when `prefers-reduced-motion: reduce` is set.
- **Tailwind utilities override component primitives**: `components.css` is placed inside `@layer components` so Tailwind's utility layer takes precedence, allowing per-component overrides.
- **No `tailwind.config.js`**: Configuration is entirely CSS-based via `@theme inline` in `base.css`.
- **Global entry point**: Consumers import `global.css`; individual style files are not imported directly elsewhere.