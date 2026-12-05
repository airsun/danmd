## Context

`add-tsx-source-document-reading` introduced `.tsx` as a readable source document with line numbers, highlighting, copy, and no execution in the host reader. The user clarified the simpler product rule: if the opened file itself is `.tsx`, user intent is to render the TSX and view the resulting document. If TSX appears inside a Markdown code fence, it remains code-reading content. Rendering file-level TSX requires controlled execution, so this change adds a sandboxed render lane rather than weakening the reader-shell boundary.

## Goals / Non-Goals

**Goals:**

- Render self-contained TSX files as visible documents.
- Preserve Markdown TSX code fences as code-reading blocks.
- Keep source reading available and unchanged.
- Confine preview execution to a sandboxed iframe.
- Lazy-load React, ReactDOM, and Babel standalone only for TSX source documents.
- Show file-level TSX render errors locally.

**Non-Goals:**

- Project import graph resolution, app routing, Vite/Webpack behavior, HMR, source editing, typechecking, diagnostics, LSP, CSS modules, image loaders, or full MDX support.
- Running TSX in the host reader window.
- Guaranteeing every arbitrary project component can render.

## Decisions

### 1. Use sandboxed iframe file rendering

The rendered TSX document should be an iframe with `sandbox="allow-scripts"` and `srcdoc`. The iframe gets React, ReactDOM, Babel standalone, and the source text. Any `window` writes occur in iframe scope, not the host reader.

Alternative considered: transform and execute inside the host page. This is simpler but violates the reader-shell safety boundary.

### 2. Use Babel standalone for V1 transformation

The no-build browser SPA can lazily serve `@babel/standalone/babel.min.js` and use `Babel.transform()` with TypeScript and React presets plus CommonJS module transform. The iframe provides a tiny `require()` shim for `react`, `react-dom`, and `react-dom/client`.

Alternative considered: add a project bundler or Vite dev server. That is outside `danmd`'s reader shape.

### 3. Support self-contained exports first

V1 should support:

- `export default function Component()`
- `export default Component`
- named component exports when no default exists

Unsupported local imports should fail locally with a TSX document render error. Source remains readable.

### 4. Keep rendered TSX document above source

The TSX file should occupy the same reader content slot as Markdown. The rendered document should not have TSX-specific chrome, and the source should not be shown below it by default. This matches the user's file-level intent: opening a `.tsx` file means viewing the rendered document.

## Risks / Trade-offs

- [Risk] Babel standalone and React add package weight. -> Mitigation: lazy-load only for file-level TSX rendering and serve from local vendor allowlist.
- [Risk] Arbitrary components may import unsupported modules. -> Mitigation: fail locally and keep source readable.
- [Risk] TSX render code can still run side effects inside iframe. -> Mitigation: sandbox iframe and verify host window is not mutated.
- [Risk] No project CSS means previews may look plain. -> Mitigation: provide basic iframe CSS for readable component defaults.

## Migration Plan

1. Install React, ReactDOM, and Babel standalone dependencies.
2. Serve TSX render runtime files through the vendor allowlist.
3. Add natural rendered TSX document markup in the Markdown body slot with an iframe `srcdoc` builder.
4. Remove the default TSX source panel from the rendered file-level path.
5. Add demo TSX default export and verification for file-level rendering, Markdown TSX code-fence routing, sandbox confinement, runtime lazy loading, and render fallback.
