## Context

`danmd` currently models every readable file as Markdown. `src/files.mjs` accepts only Markdown extensions, `/api/files` returns Markdown entries, `/api/file` calls `readMarkdownFile`, and `public/app.js` always renders the returned payload through `markdown-it`. The reader already has strong code-reading primitives: Code Figures, Code Focus, Highlight.js vendor loading, copy feedback, line numbering in Focus, and terminal-like code surfaces.

This change adds a narrow source-document lane for `.tsx` files. The source lane must share the reader workspace, but it must not execute TSX, transform JSX, import project modules, or preview React components.

## Goals / Non-Goals

**Goals:**

- Allow direct `danmd Component.tsx` launch.
- Let directory workspaces list `.tsx` files as source documents while keeping Markdown as the preferred initial document.
- Add document kind metadata so frontend rendering can route Markdown and source documents separately.
- Render TSX source as a whole-file reading surface with highlighting, line numbers, contained overflow, copy original source, and readable fallback.
- Keep existing Markdown rendering and Focus behavior unchanged.
- Add verification for server APIs, CLI handoff, browser source rendering, fallback, and non-execution.

**Non-Goals:**

- Executing TSX, mounting React components, bundling, transpiling, importing project modules, typechecking, HMR, LSP, editing, formatting, diagnostics, minimaps, folding, or source search.
- Generalizing immediately to every source extension.
- Replacing `markdown-it` or changing Markdown document semantics.
- Adding React, TypeScript, esbuild, Vite, MDX, or a preview runtime.

## Decisions

### 1. Add explicit document kinds instead of treating TSX as Markdown

The backend should introduce a small file-kind model:

```text
markdown: .md, .markdown, .mdown, .mkd
source:   .tsx
```

File entries and document payloads should include `kind`. Source payloads should also include `language: "tsx"` and a readable title. Existing Markdown payloads should include `kind: "markdown"` so the frontend can route deterministically.

Alternative considered: add `.tsx` to `MARKDOWN_EXTENSIONS`. That would let the file pass the server guard, but the frontend would incorrectly parse TSX as Markdown and could interpret Markdown-like syntax inside source.

### 2. Keep directory startup Markdown-first

Directory mode should include `.tsx` documents in the file list, but `selectInitialDocument` should still prefer README/index Markdown files before source files. If no Markdown documents exist, the first TSX source document may become the default.

Alternative considered: only include TSX when directly opened. That is safer against list noise, but it weakens the reading-workspace use case where docs and implementation sit together. The V1 extension is narrow enough because only `.tsx` is added.

### 3. Route source documents through a dedicated renderer

`loadDocument()` can continue using the existing `/api/file?path=` endpoint if the payload includes `kind`. `renderReader()` should route:

```text
kind === "markdown" -> renderMarkdown(...)
kind === "source"   -> renderSourceDocument(...)
```

The source renderer should clear Markdown object state (`diagrams`, `tables`, `codes`) or leave it empty, then render a source surface with one row per line. It should preserve the normal reader shell, reading bar, reading rail, switcher, theme controls, and scroll persistence.

Alternative considered: render the source as a synthetic fenced code block inside Markdown. That would reuse Code Figure markup, but it makes whole-file source reading feel like one embedded object rather than the document itself.

### 4. Reuse Highlight.js with a curated TSX path

The current highlighter loads a curated asset set through `/vendor/highlight/...`. Add TypeScript language support and aliases for `ts`, `tsx`, and `typescript`. If Highlight.js does not provide a separate TSX grammar in the installed package, use the TypeScript grammar for TSX source and rely on escaped fallback for unsupported constructs.

Alternative considered: add Shiki or a TypeScript parser. That adds weight and async complexity without being necessary for a reading-first V1.

### 5. Render source lines as valid DOM rows

Whole-file source documents should render each source line independently:

```text
line number | highlighted or escaped line content
```

This matches Code Focus's stable line-number priority. Per-line highlighting can be less semantically accurate for multi-line tokens, but it keeps line alignment and DOM structure simple. The renderer should preserve empty files and final empty lines gracefully.

### 6. Copy source from original content only

The source document copy action must use the original payload content. Highlighted HTML is display-only. Copy feedback can reuse the existing lightweight feedback pattern from inline Code Figures and Focus copy actions.

### 7. No TSX execution path exists in V1

The implementation must not create script tags from TSX content, call a transformer, evaluate modules, use dynamic import on the source file, or mount React. Browser verification can include a TSX file with obvious side-effect strings and assert that no side-effect marker is set after opening.

## Risks / Trade-offs

- [Risk] Directory document lists become noisier. -> Mitigation: include only `.tsx` source files in this change and keep Markdown defaults first.
- [Risk] Source document UI drifts toward an editor. -> Mitigation: limit controls to reading identity, line numbers, contained scroll, and copy; no edit/run/search/fold controls.
- [Risk] TypeScript highlighting may not fully cover JSX syntax. -> Mitigation: use best-effort Highlight.js TypeScript support and preserve plain escaped fallback.
- [Risk] Existing frontend code assumes Markdown state. -> Mitigation: route by `document.kind`, reset object maps for source documents, and keep Markdown render path untouched.
- [Risk] Browser copy may be unavailable in some environments. -> Mitigation: preserve existing clipboard helper behavior and surface lightweight failure feedback where already supported.

## Migration Plan

1. Add TSX/source fixtures for direct file launch, mixed directory listing, long lines, and non-execution.
2. Update `src/files.mjs` with document kind helpers, `.tsx` support, source entries, source payloads, and Markdown-first default selection.
3. Update `src/server.mjs` to use the generalized listing/read APIs and serve any required TypeScript Highlight.js asset.
4. Update `public/app.js` to register TS/TSX highlighting, route source payloads, render source documents, copy original source, and keep reading workspace interactions working.
5. Add source document styles to `public/styles.css`, reusing the code terminal palette where appropriate.
6. Extend `scripts/verify.js` for server/CLI/browser coverage.

Rollback is straightforward: remove `.tsx` from supported source kinds and the source renderer path; Markdown behavior remains intact.

## Open Questions

- Should additional source extensions such as `.ts`, `.jsx`, `.js`, or `.css` be added later as separate source-document capabilities?
- Should source documents eventually get a lightweight outline from exported symbols or headings? V1 should avoid this unless it falls out trivially.
