## Context

`danmd` V1 is a new local reader surface. The repository currently has OpenSpec scaffolding but no established application architecture, so this change can choose a small, direct stack without compatibility pressure. The proposal frames the product as a current-document-centered Markdown reader with Mermaid-focused reading, not as an editor, IDE preview, or file manager.

The main design pressure is product shape: the implementation must make reading feel primary while still supporting local file access, multiple open documents, Mermaid rendering, and a focused diagram inspection mode.

## Goals / Non-Goals

**Goals:**

- Launch from the command line with a Markdown file or directory and open a browser-based local reader.
- Keep the current document as the primary visual focus.
- Render Mermaid blocks as low-distraction figures in the reading flow.
- Provide a Diagram Focus state for inspecting one Mermaid diagram at a time.
- Prefer readable diagram scale over fitting the entire diagram when both cannot be achieved.
- Preserve reading context when entering and exiting Diagram Focus.
- Keep the MVP architecture small enough to implement and iterate locally.

**Non-Goals:**

- Markdown editing, Mermaid editing, or diagram layout authoring.
- Electron packaging or native desktop window management.
- Git integration, comments, collaboration, remote URLs, or full-text search.
- Heavy file management, permanent sidebars, or dashboard-style UI.
- Server-side Mermaid rendering in V1.

## Decisions

### 1. Use a Node CLI with a local HTTP server

The CLI will parse `danmd <file-or-directory>`, resolve the local root, and ensure there is exactly one reusable loopback HTTP service. The first invocation starts a detached background service, writes its service address to a runtime state file, opens the browser, prints one line with the address, and returns to the shell. Later invocations ping the state file's service, send the new target through a local control endpoint, open the same address, print the same address, and return.

Alternative considered: static file opening without a server. This is simpler at first, but browser file access limitations make directory listing, safe file reads, and future watch behavior awkward.

Alternative considered: Electron. Electron would give native packaging but adds weight that conflicts with the MVP goal and the browser-first product shape.

Alternative considered: foreground server process per command. This was simpler, but it made repeated commands create multiple instances and kept the terminal occupied, which conflicts with the expected command-line usage.

### 2. Keep file access on the server and reading interaction in the browser

The server should expose a small local API:

- `GET /api/context`: startup path, root, default document, and mode.
- `GET /api/files`: Markdown files available under the opened root.
- `GET /api/file?path=...`: Markdown content for a root-relative path.
- `POST /api/open`: control endpoint used by the CLI to retarget the single background service.
- `POST /api/shutdown`: control endpoint used by `danmd --stop`.
- `GET /api/watch` or equivalent: optional file change events after the first reading path works.

The browser UI owns Markdown rendering, Mermaid rendering, tabs, scroll position, focus state, and diagram transforms.

This keeps the server as a local file adapter and avoids turning it into an application backend.

### 3. Build the UI as a browser SPA

The recommended MVP stack is:

- Vite + React for the frontend.
- `markdown-it` or a comparable Markdown parser for predictable Markdown block handling.
- `mermaid` in the browser for diagram rendering.
- Minimal custom state with `localStorage` for recent/open documents and scroll positions.

Alternative considered: server-side rendered HTML. It would reduce client build complexity, but Mermaid focus, pan/zoom, source toggling, and reading-state restoration are naturally client-side interactions.

### 4. Model the product as two primary reading states

The UI should have two explicit states:

- `Read Mode`: current Markdown document is primary; Mermaid diagrams appear as figures with low visual weight.
- `Diagram Focus`: one Mermaid diagram becomes primary; the document becomes context and return target.

This avoids an intermediate "wide mode" in V1. The product should make a direct switch between reading text and inspecting a diagram.

### 5. Make document navigation secondary and transient

The default layout should not be a permanent file explorer. The reader should expose current document identity, current section or progress, and a light document switcher for changing documents. Multiple open documents can be represented as reading context, but should not become a heavy IDE-style tab strip.

This decision protects the current document from being visually subordinated to navigation chrome.

### 6. Render Mermaid as client-side SVG and reuse it in focus

The Markdown renderer should identify fenced `mermaid` blocks and render each as a `MermaidFigure` component. The component calls `mermaid.render()` in the browser and stores one of three states:

- rendered SVG
- render error
- source view

Read Mode displays the SVG as an inline figure. Diagram Focus reuses the rendered SVG for pan/zoom and source inspection. A failure in one figure must remain local to that figure and must not break the rest of the document.

### 7. Use readable-first focus scaling

Diagram Focus should not default to fitting the whole diagram if doing so makes text illegible. The MVP can use an approximate rule based on SVG viewBox and viewport size:

```text
fitScale = min(viewportWidth / svgWidth, viewportHeight / svgHeight)

if fitScale >= readableMinScale:
  use fitScale
else:
  use readableMinScale and show a local clear view
```

`readableMinScale` can start as a product constant around `0.85` to `1.0` and be tuned through testing. When the focused view cannot show the full diagram clearly, it should provide whole-diagram context through a minimap or an explicit overview state.

### 8. Preserve reading continuity explicitly

Before entering Diagram Focus, the UI should capture:

- active document path
- source Mermaid block id
- current scroll position or anchor position

On `Esc`, back action, or close, the UI returns to the same document and restores the original position near the figure. This is part of the core reading experience, not a polish item.

## Risks / Trade-offs

- [Risk] Client-side Mermaid rendering may be slow for large diagrams. -> Mitigation: render per figure, isolate failures, and defer advanced optimization until large-diagram test cases expose concrete limits.
- [Risk] Readable-first scaling may be imprecise because SVG dimensions do not directly tell whether text is legible. -> Mitigation: start with a conservative threshold and validate with real Mermaid-heavy documents.
- [Risk] A minimap can become implementation-heavy. -> Mitigation: implement a simple overview toggle first if needed, then add viewport rectangle minimap once pan/zoom state is stable.
- [Risk] Document switching can drift toward a file-manager UI. -> Mitigation: keep navigation transient by default and use design review against the "current document first" constraint.
- [Risk] Browser local storage can become stale if files move. -> Mitigation: treat stored tabs and scroll positions as best-effort reading convenience, not canonical state.

## Migration Plan

This is a new application surface, so no data migration is required. Implementation should proceed in thin vertical slices:

1. CLI starts a local server and opens the browser.
2. Browser loads one Markdown file and renders it.
3. Mermaid blocks render as inline figures with local error fallback.
4. Diagram Focus supports readable view, pan/zoom, source, and return-to-document.
5. Directory mode adds document switcher and lightweight multi-document reading context.
6. Optional file watch refreshes the active document after the main reading loop is stable.

Rollback is simple during MVP: remove or disable the CLI entrypoint and local server surface.

## Open Questions

- Should V1 require automatic browser opening, or allow a `--no-open` mode from the start?
- Should the document switcher list all Markdown files recursively by default, or only top-level plus recently opened files?
- Should `readableMinScale` be fixed for V1, configurable through a hidden setting, or tuned only after testing real documents?
- Is file watching part of the first acceptance path, or a follow-up after the reader and Diagram Focus are usable?
