# Design: TSX Preview Rendering

## Decisions

- Use a borderless iframe with `sandbox="allow-scripts"` and `srcdoc` inside the natural reader content slot for the rendered TSX document.
- Serve React, ReactDOM, and Babel standalone through constrained `/vendor/...` allowlists.
- Transform TSX in the iframe with Babel standalone using TypeScript, React, and CommonJS module transform.
- Provide a tiny iframe-local `require()` shim for `react`, `react-dom`, and `react-dom/client`.
- Render default exports first, then named component exports as fallback.
- Do not render a TSX-specific outer frame or source reader below the file-level TSX document.

## Explicit Non-Goals

- No project import graph resolution.
- No bundler, dev server, HMR, typechecking, editing, or diagnostics.
- No host-window TSX execution.
