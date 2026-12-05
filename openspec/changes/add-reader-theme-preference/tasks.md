## 1. Theme State And Resolution

- [x] 1.1 Add theme preference and resolved theme state to the reader.
- [x] 1.2 Load and persist `system`, `light`, and `dark` preferences per opened root.
- [x] 1.3 Resolve `system` from `prefers-color-scheme`.
- [x] 1.4 Listen for system appearance changes and update only when preference is `system`.
- [x] 1.5 Apply resolved theme and preference attributes to the document root.

## 2. Appearance Controls

- [x] 2.1 Add an Appearance section to the transient document switcher.
- [x] 2.2 Add `System`, `Light`, and `Dark` controls with current preference indication.
- [x] 2.3 Handle theme preference actions without changing the active document or scroll state.
- [x] 2.4 Ensure no persistent theme controls appear in the main reading bar.

## 3. Theme Tokens And Surfaces

- [x] 3.1 Convert existing reader and Focus color tokens to support light and dark resolved themes.
- [x] 3.2 Apply dark theme tokens to body, reading bar, document switcher, Markdown text, links, code, and inline object surfaces.
- [x] 3.3 Apply dark theme tokens to Markdown tables, table headers, sticky columns, and active table states.
- [x] 3.4 Apply dark theme tokens to Diagram Focus, Table Focus, minimap, and source view while preserving soft surfaces.
- [x] 3.5 Ensure dark theme does not create near-black Focus stages or bright white object windows.

## 4. Mermaid Theme Awareness

- [x] 4.1 Reinitialize Mermaid with a theme matching the resolved reader theme.
- [x] 4.2 Rerender current document diagrams when the resolved theme changes.
- [x] 4.3 Preserve existing Mermaid error isolation and source fallback behavior.

## 5. Verification

- [x] 5.1 Extend browser verification for default `System` preference and resolved theme attributes.
- [x] 5.2 Verify Light and Dark controls apply and persist preferences.
- [x] 5.3 Verify System preference responds to emulated system light/dark changes.
- [x] 5.4 Verify Mermaid diagrams rerender after resolved theme changes.
- [x] 5.5 Verify dark theme applies across reader, switcher, inline tables, Focus surfaces, and source view.
- [x] 5.6 Verify existing Diagram Focus and Table Focus interactions still pass.
- [x] 5.7 Capture updated light and dark screenshots for desktop and mobile.
- [x] 5.8 Run syntax checks, default verification, strict OpenSpec validation, and browser verification.
