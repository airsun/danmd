## Why

The TSX source-document reader made component files readable as code, but that overstates the product model. The simpler routing rule is file-level: when the opened file is `.tsx`, the reader should render the TSX and let the user view the generated document. When TSX appears as a fenced code block inside Markdown, it remains code-reading content.

## What Changes

- Add a file-level TSX rendered document surface for source documents that can be transformed and mounted.
- Render TSX documents inside a sandboxed iframe so TSX code does not mutate the reader shell.
- Do not show TSX-specific chrome or the TSX source below the rendered document by default.
- Add lazy vendor assets for React, ReactDOM, and a browser TSX transform runtime.
- Support self-contained TSX files that export a default component or named component.
- Show local render errors in the natural document surface when rendering fails.
- Explicitly avoid project bundling, local import graph resolution, dev-server behavior, HMR, editing, typechecking, and arbitrary host-page execution.

## Capabilities

### New Capabilities

- `tsx-preview-rendering`: Covers file-level TSX document rendering, sandboxed iframe execution, lazy runtime loading, fallback, and no-host-mutation boundaries.

### Modified Capabilities

- `tsx-source-document-reading`: File-level `.tsx` documents become rendered documents, while Markdown `tsx` fences remain ordinary code-reading content.

## Impact

- Adds runtime dependencies for React, ReactDOM, and browser-side TSX transformation.
- Affects `src/server.mjs` for serving a small allowlist of preview runtime vendor files.
- Affects `public/app.js` for file-level TSX routing, iframe construction, transformed component mounting, and error handling.
- Affects `public/styles.css` for rendered TSX document surface layout and status/error styling.
- Affects demo TSX fixtures and `scripts/verify.js` for file-level TSX rendering, Markdown code-fence routing, sandbox, fallback, and non-host-mutation verification.
