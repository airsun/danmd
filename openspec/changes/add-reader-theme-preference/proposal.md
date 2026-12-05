## Why

`danmd` is now a real reading surface, but it has a fixed light palette. A Markdown reader should respect the user's environment and reading context, especially for long reading sessions where the system appearance may already indicate whether light or dark surfaces are appropriate.

This change adds a small, reader-first theme preference model: follow the system by default, with explicit Light and Dark overrides when the user wants them.

## What Changes

- Add a reader theme preference with three modes: `System`, `Light`, and `Dark`.
- Default to `System`, resolving from the browser/OS `prefers-color-scheme`.
- React to system appearance changes while `System` is selected.
- Persist the user's theme preference per opened root using the existing local reader storage pattern.
- Add a lightweight appearance control in the transient document switcher, not as a persistent reading toolbar.
- Apply resolved theme tokens across the full reader: reading page, document switcher, inline figures, tables, Focus surfaces, and source views.
- Re-render Mermaid diagrams when the resolved theme changes so diagram colors match the reader theme.
- Keep dark theme soft and readable; it must not reintroduce a black-stage Focus mode or harsh white object windows.
- No breaking changes to CLI, server APIs, Markdown parsing, document navigation, or Focus interactions.

## Capabilities

### New Capabilities

- `reader-theme-preference`: User-facing theme preference behavior, including System/Light/Dark modes, persistence, system-change response, and whole-reader theme application.

### Modified Capabilities

- `soft-focus-surface`: Focus surfaces become theme-aware while preserving the soft surface contract in both light and dark resolved themes.

## Impact

- Affects `public/app.js` for theme preference state, system preference listeners, storage, UI controls, and Mermaid re-rendering.
- Affects `public/styles.css` for light/dark CSS variable sets and theme-aware component surfaces.
- Affects `scripts/verify.js` for browser verification of System/Light/Dark behavior, persistence, Mermaid re-rendering, and Focus surface continuity in dark mode.
- No new runtime dependencies.
- No server-side or CLI behavior changes.
