# TSX Rendering Exploration Evidence

## Evidence Index

| Evidence | Source | Relevance | Confidence |
|---|---|---|---|
| Markdown-only file model | `src/files.mjs` | Direct `.tsx` opening is not a small renderer-only change. | high |
| Markdown rendering pipeline | `public/app.js` | Current document content is always processed by `markdown-it`. | high |
| Existing code figures | `public/app.js`, code-block specs | TSX source reading can reuse the Code Figure model. | high |
| Curated highlighter languages | `public/app.js`, `src/server.mjs` | TSX language support is absent and would need explicit vendor serving. | high |
| Deluxe enhancement lifecycle | `public/app.js`, reader-rendering-mode specs | TSX preview could fit as a lazy renderer target. | high |
| No build framework | `.vibe/project-overlay.md`, `package.json` | TSX preview needs a transform/runtime strategy. | high |
| User clarified whole-file reading | conversation, 2026-06-10 | Selected direction is direct `.tsx` source document reading. | high |

## Code / Repo Evidence

- `src/files.mjs` defines `MARKDOWN_EXTENSIONS` as `.md`, `.markdown`, `.mdown`, and `.mkd`.
- `createLaunchContext()` rejects a file target that is not Markdown.
- `readMarkdownFile()` rejects non-Markdown paths.
- `/api/files` returns Markdown entries only.
- `renderMarkdown()` in `public/app.js` resets diagram/table/code maps and renders the whole payload with `markdown-it`.
- `CODE_LANGUAGES` currently includes bash, css, diff, javascript, json, markdown, xml, and yaml, with aliases such as `jsx` for JavaScript.
- `planDeluxeEnhancements()` currently plans only code blocks whose raw language is `d2`.
- `package.json` dependencies do not include React, TypeScript, esbuild, Vite, Sucrase, MDX, or a preview runtime.
- Because no preview execution is in scope, React/transform dependencies are not needed for the selected source-document slice.

## Prior Workflow Evidence

- `add-code-block-focused-reading` established non-Mermaid fenced code as Code Figures with highlighting, copy, Focus, and per-block fallback.
- `add-reader-rendering-mode` established `Standard` and `Deluxe`, Standard-first rendering, async enhancement lifecycle, per-block fallback, and lazy renderer planning.
- `refine-code-block-terminal-surface` explicitly kept code blocks as reading objects, not execution or IDE surfaces.

## User Feedback

- 2026-06-10: User asked in explore mode that `danmd` can render TSX files.
- 2026-06-10: User clarified: "说直接把 tsx 当做一整份文档来渲染阅读".

## External References

- None loaded during this exploration turn.

## Implications

- Selected direction is whole-file TSX source document reading.
- Direct `.tsx` file support should introduce file kinds rather than weakening the Markdown-only API checks.
- TSX preview should remain deferred and out of scope for the next change.
- Implementation should focus on source payloads, source renderer layout, highlighter support, and fallback behavior.
