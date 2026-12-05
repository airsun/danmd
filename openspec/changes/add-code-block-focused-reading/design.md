## Context

`danmd` already treats Mermaid diagrams and Markdown tables as first-class reading objects. Both are discovered during `markdown-it` rendering in `public/app.js`, stored in reader state, framed in Read Mode, and expanded through the shared Focus layer. Non-Mermaid fenced code blocks currently fall through to default Markdown rendering and only receive basic `pre`/`code` styling in `public/styles.css`.

This change extends the same reader-first object model to code blocks. The implementation must fit the current browser SPA without adding a frontend build step. It also must preserve Mermaid behavior, table behavior, theme preference behavior, and the existing local server model.

## Goals / Non-Goals

**Goals:**

- Render non-Mermaid fenced code blocks as Code Figures in Read Mode.
- Provide syntax highlighting for supported languages.
- Keep unsupported or unlabeled code safe and readable through escaped plain rendering.
- Provide Code Focus with line numbers, highlighted source, wrap/no-wrap, density controls, copy action, and reading-context return.
- Make syntax colors theme-aware and visually compatible with the existing soft reader surfaces.
- Keep long lines contained inside code objects on desktop and mobile.
- Add focused browser verification for highlighting, fallback, copy, controls, theme compatibility, and mobile fit.

**Non-Goals:**

- Code editing, execution, terminal emulation, notebook cells, LSP, hover docs, diagnostics, formatting, diffing, folding, minimaps, search, or generated explanations.
- Replacing `markdown-it` with a new Markdown AST pipeline.
- Applying syntax highlighting to inline Markdown code spans beyond existing styling.
- Changing Mermaid fenced block behavior.

## Decisions

### 1. Treat code blocks as reading objects

The `markdown-it` fence renderer should continue to special-case `mermaid`, then handle all other fenced blocks as Code Figures. Each Code Figure should receive a stable id, language metadata, original source text, highlighted HTML, fallback status, inline copy action, and Focus action.

Alternative considered: keep default fence rendering and post-process DOM `pre` nodes. That would be simpler for styling, but it makes original source preservation, stable identity, copy behavior, and Focus state more fragile.

Alternative considered: replace Markdown parsing with an AST pipeline. That is too much architectural churn for this change.

### 2. Use `highlight.js` as the V1 highlighter

Add `highlight.js` as the syntax highlighting dependency. It is synchronous, broadly used, and can fit the existing local no-build browser shape through package-served vendor assets or a small local adapter. This matches `markdown-it` rendering better than an async highlighter.

Alternative considered: Shiki. Shiki can produce excellent VS Code-like highlighting, but it is heavier, more async-oriented in browser use, and would complicate the current synchronous render path.

Alternative considered: Prism. Prism is lighter, but highlight.js has a straightforward language-support and fallback model for this reader use case.

### 3. Use an explicit supported-language path with safe fallback

The renderer should normalize common aliases from fence info strings and call the highlighter only when the language is supported. Unknown or empty language identifiers should render escaped plain code. Highlighting errors should be caught per block and fall back to escaped plain code without affecting the rest of the document.

Auto-detection should not be the default for unlabeled blocks in V1. It can be surprising in documentation and can produce inconsistent colors for short snippets.

### 4. Keep copy source separate from highlighted HTML

Every Code Figure should store the original `token.content` as source of truth. Inline and Focus copy actions must use that original text. Highlighted HTML is display-only and must never be used as clipboard content.

This mirrors Table Focus source/copy behavior, but the fallback path is simpler because fenced code already provides exact source content.

### 5. Render Code Focus with stable line numbers

Code Focus should reuse the shared Focus layer with `kind: "code"`. Its state should include:

- `codeId`
- `source`
- `language`
- `languageLabel`
- `highlightedHtml`
- `documentPath`
- `section`
- `wrap`
- `density`
- `copyStatus`

For Focus line numbers, render one visual row per source line with a separate line-number column. To avoid invalid markup from splitting whole-block highlighted HTML, the Focus view should highlight each line independently using the same language and fallback rules.

Trade-off: line-level highlighting can be less accurate for multi-line strings or comments. That is acceptable for V1 because stable line alignment and valid DOM matter more for a reader. Inline Code Figures can still use whole-block highlighting.

### 6. Own syntax colors in `styles.css`

Do not import a stock highlight.js theme directly. Define syntax color variables in the existing light and dark theme token sets, then style common highlight.js scopes such as comments, keywords, strings, numbers, attributes, titles, literals, additions, and deletions.

This keeps code blocks visually integrated with the current warm/soft reader palette and avoids harsh light windows in dark theme.

### 7. Keep controls familiar and bounded

Inline Code Figures should expose:

- language label
- Copy
- Focus

Code Focus should expose:

- Wrap / No Wrap
- Comfort / Compact
- Copy Code
- close/Esc

Line numbers should be visible by default in Focus and not require a separate toggle in V1. The controls should not include edit, run, search, fold, explain, diff, or format actions.

### 8. Serve highlighter assets through the existing vendor boundary

`src/server.mjs` already has a vendor route for `markdown-it` and Mermaid assets. The implementation should extend that route for the chosen highlight.js browser assets while preserving path containment checks.

The preferred implementation is to serve a small, known subset of package assets rather than exposing arbitrary `node_modules` paths. If the installed package layout makes direct browser import awkward, add a tiny local adapter module under `public/` that imports or receives the highlighter from served vendor assets.

## Risks / Trade-offs

- [Risk] The highlight.js browser/package asset layout may not match the existing vendor route assumptions. -> Mitigation: verify package layout during implementation and add server tests for every served highlighter asset.
- [Risk] Highlighting can increase bundle and page weight. -> Mitigation: use the common browser bundle or a small registered language set, and avoid loading multiple themes.
- [Risk] Syntax colors can clash with the reader palette or fail contrast in dark mode. -> Mitigation: own syntax CSS variables and extend browser verification for light/dark source surfaces.
- [Risk] Per-line highlighting in Focus is less accurate for multi-line tokens. -> Mitigation: accept this in V1 for stable line numbers; document it as an implementation trade-off and keep whole-block highlighting inline.
- [Risk] Code Focus can drift toward IDE behavior. -> Mitigation: keep controls limited to reading, wrapping, density, copy, and close.
- [Risk] Copy feedback duplicates table copy logic. -> Mitigation: factor a small shared copy-feedback helper only if it reduces local duplication without broad refactoring.

## Migration Plan

This is an additive UI enhancement. No document data migration is required.

Implementation should proceed in slices:

1. Add code-heavy fixture/demo Markdown content covering JavaScript, JSON, shell, long lines, unsupported language, and unlabeled code.
2. Add `highlight.js` dependency and serve or adapt the required browser assets through the local vendor boundary.
3. Add code block state and renderer support for non-Mermaid fenced blocks.
4. Add inline Code Figure markup, syntax highlighting fallback, language labels, contained overflow, inline copy, and Focus affordance.
5. Add Code Focus rendering with line numbers, wrap/no-wrap, density controls, copy feedback, and Esc return.
6. Add theme-aware syntax token styles for light and dark themes.
7. Extend verification for inline highlighting, Mermaid exclusion, unknown language fallback, copy original text, Focus controls, desktop/mobile fit, and theme contrast.

Rollback is straightforward: remove Code Figure renderer handling and highlighter asset serving, then non-Mermaid fences can fall back to the default Markdown renderer.

## Open Questions

- Should the supported language set be the highlight.js common set, or should `danmd` register a smaller curated set for documentation-heavy local reading?
- Should inline Code Figures show line numbers in a later version, or should line numbers remain Focus-only to keep Read Mode quiet?
- Should Code Focus eventually support search inside the focused block, or would that push the surface too far toward editor behavior?
