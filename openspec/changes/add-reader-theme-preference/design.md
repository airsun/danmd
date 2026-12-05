## Context

`danmd` currently has a single light palette defined in `public/styles.css`. The reader state in `public/app.js` already persists per opened root through `localStorage`, and Mermaid diagrams are rendered client-side with `mermaid.initialize({ theme: "neutral" })`.

Adding theme preference is cross-cutting because it touches the reading surface, transient document switcher, inline Mermaid/table rendering, Focus surfaces, source views, and browser verification. It should stay small enough for MVP and avoid turning appearance into a persistent toolbar or settings product.

## Goals / Non-Goals

**Goals:**

- Provide a three-state theme preference: `system`, `light`, and `dark`.
- Default new roots to `system`.
- Resolve `system` from `window.matchMedia("(prefers-color-scheme: dark)")`.
- Update the resolved theme live when the system appearance changes and preference is `system`.
- Persist theme preference per opened root using the existing stored state.
- Apply theme through CSS variables on a root theme attribute.
- Re-render Mermaid diagrams when the resolved theme changes.
- Keep dark mode soft and reader-oriented across normal reading and Focus surfaces.

**Non-Goals:**

- Additional named themes such as sepia, solarized, or high contrast.
- User-configurable typography, font size, diagram theme, or custom color picking.
- Server-side theme persistence.
- CLI flags for theme.
- Redesigning document navigation, Focus interactions, or Markdown rendering.

## Decisions

### 1. Store preference separately from resolved theme

The stored value should be one of `system`, `light`, or `dark`. The resolved theme should be derived at runtime as `light` or `dark` and applied to the document root.

Alternative considered: store only the resolved theme. That would make `system` impossible to preserve when the OS changes later.

### 2. Apply theme at the document root

Set `document.documentElement.dataset.theme` to the resolved theme and `document.documentElement.dataset.themePreference` to the user preference. CSS should switch variables with `[data-theme="dark"]`.

Alternative considered: add theme classes to every major component. That would be noisier and easier to miss as the reader grows.

### 3. Put controls in the transient switcher

Theme controls should live in the document switcher under an Appearance section. They should be visible when the user is already opening navigation/preferences, but not persist in the main reading bar.

Alternative considered: add a top-bar theme button. This makes theme feel like a frequent reading action and competes with the current document signal.

### 4. Use CSS variables for all reader surfaces

The dark theme should be defined by replacing existing reader tokens and focus tokens. Component rules should continue to reference tokens instead of adding parallel one-off dark rules wherever possible.

Alternative considered: add dark-specific component overrides only where needed. This can work for a small patch but becomes fragile across Mermaid figures, tables, source blocks, and Focus surfaces.

### 5. Reinitialize and rerender Mermaid on resolved theme changes

When the resolved theme changes, re-run `mermaid.initialize` with an appropriate Mermaid theme and rerender diagrams in the current document. The reader should not reload the document or lose open document state just to update diagrams.

Alternative considered: leave Mermaid in a neutral theme. That avoids rerender complexity but produces diagrams that can look mismatched or too bright in dark mode.

### 6. Keep dark Focus soft

Dark mode should not undo the Soft Focus Surface work. Focus surfaces should become soft dark surfaces with subdued object surfaces, not near-black stages with bright white objects.

Alternative considered: keep Focus light even in dark mode. That preserves diagram readability but creates the same "white window" discontinuity the previous change removed.

## Risks / Trade-offs

- [Risk] Mermaid theme switching may cause stale SVGs or render races. -> Mitigation: reuse the existing render run guard and rerender diagrams after applying the resolved theme.
- [Risk] Dark table and active-cell colors can lose boundary clarity. -> Mitigation: verify table borders, sticky headers, and active row/column in dark mode.
- [Risk] System preference tests can be brittle in headless browsers. -> Mitigation: use Playwright color-scheme emulation and assert both stored preference and resolved DOM attributes.
- [Risk] Theme controls in the switcher may be too hidden. -> Mitigation: keep labels direct and grouped under Appearance in the transient switcher.

## Migration Plan

1. Add theme state fields and helpers in `public/app.js`.
2. Load stored theme preference during boot and apply the resolved theme before rendering.
3. Add a system appearance listener that updates only when preference is `system`.
4. Add appearance controls to the document switcher.
5. Convert CSS tokens to support `[data-theme="dark"]`.
6. Update Mermaid initialization and rerender diagrams on resolved theme changes.
7. Extend browser verification for System/Light/Dark, persistence, Mermaid rerendering, and dark Focus continuity.

No data migration is required. Existing stored states without a theme preference should behave as `system`.

## Open Questions

- Should the main reader expose the resolved theme anywhere for debugging, or should verification rely only on DOM attributes?
- Should the default Mermaid dark theme use Mermaid's built-in `dark` theme or a custom theme variable set later?
