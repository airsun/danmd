## Why

Current Focus mode uses a near-black layer while diagrams and tables remain bright paper surfaces. The result feels like a hard mode switch or a white window cut into a dark stage, which weakens `danmd`'s reader-first tone and makes focused reading feel less integrated with the document.

This change should make Focus feel like a larger reading surface for diagrams, tables, and source views rather than a separate dark viewer.

## What Changes

- Replace the dark Focus visual surface with a softer reading-oriented surface that stays visually connected to the main document.
- Unify Diagram Focus, Table Focus, and source view around the same soft surface language.
- Preserve strong object readability through boundaries, spacing, shadows, and contrast hierarchy instead of black/white contrast.
- Keep existing Focus interactions unchanged: diagram zoom/overview/source, table sticky header/first column, active cell highlighting, density controls, copy, and Esc return.
- Ensure focused diagrams and tables still stand out as primary reading objects without feeling like separate apps.
- No breaking changes to CLI, server APIs, Markdown rendering semantics, or document navigation.

## Capabilities

### New Capabilities

- `soft-focus-surface`: Shared visual behavior for focused reading objects, covering the Focus layer background, tool chrome, source surface, and object contrast for diagrams and tables.

### Modified Capabilities

None. Existing object-specific Focus capabilities keep their interaction requirements; this change adds a shared visual surface contract around them.

## Impact

- Affects Focus-layer rendering and styling in `public/app.js` and `public/styles.css`.
- Affects browser verification expectations and screenshots in `scripts/verify.js`.
- No new runtime dependencies.
- No changes to local server behavior, CLI behavior, file discovery, Markdown parsing, or persisted reader state.
