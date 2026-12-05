## Why

Markdown code blocks currently render as basic `pre` surfaces, so long snippets, configuration examples, CLI sessions, and source excerpts do not receive the same reader-first treatment as Mermaid diagrams and tables. `danmd` should treat non-Mermaid fenced code blocks as first-class reading objects with syntax highlighting and Focus support, while staying clearly in Markdown reader territory rather than becoming an editor or notebook.

## What Changes

- Add readable inline Code Figure rendering for non-Mermaid fenced code blocks, including language labels, contained horizontal overflow, syntax highlighting, and quiet object boundaries.
- Preserve Mermaid fenced blocks as Mermaid figures; they must not be rendered as ordinary highlighted code.
- Add Code Focus for expanded code reading with highlighted source, line numbers, wrap/no-wrap mode, comfortable/compact density, copy action, and return-to-document behavior.
- Add syntax highlighting with a browser-compatible highlighter that works with the existing no-build SPA shape.
- Provide safe fallback rendering for unknown, unsupported, or empty language identifiers.
- Ensure copy actions always copy the original code text, not highlighted HTML.
- Explicitly avoid code editing, execution, LSP behavior, diff views, notebooks, terminal emulation, and generated explanations.

## Capabilities

### New Capabilities

- `code-block-focused-reading`: Covers highlighted inline code block rendering, Code Focus entry/exit, line numbering, wrap and density controls, copy original code, safe language fallback, and reading-context preservation.

### Modified Capabilities

- None.

## Impact

- Extends the browser Markdown rendering path to recognize non-Mermaid fenced code blocks as interactive reading figures.
- Adds a syntax highlighting dependency and serves its browser assets through the existing local server vendor path.
- Adds code-specific reader UI and styling in Read Mode and Focus mode.
- Adds fixture/demo content and browser verification for common code languages, long lines, unknown languages, copy behavior, theme compatibility, and mobile fit.
- Does not change CLI launch semantics, server document APIs, Mermaid rendering behavior, table focus behavior, or Markdown editing capabilities.
