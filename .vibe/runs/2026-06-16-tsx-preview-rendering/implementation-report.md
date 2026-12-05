# Implementation Report: TSX Preview Rendering

## Completed

- Added `react`, `react-dom`, and `@babel/standalone` dependencies.
- Added server allowlist handling for file-level TSX render runtime assets:
  - `/vendor/react/umd/react.production.min.js`
  - `/vendor/react-dom/umd/react-dom.production.min.js`
  - `/vendor/babel/babel.min.js`
- Added rendered TSX document rendering in the natural `markdown-body` reader slot.
- Added sandboxed iframe `srcdoc` transform and mount flow.
- Added iframe-local unsupported import and missing export error handling.
- Removed the default TSX source panel and source copy controls below rendered file-level TSX.
- Added complex TSX demo file and made the existing demo TSX file default-export renderable.
- Added non-browser vendor allowlist checks and targeted browser file-level TSX render smoke, including Markdown TSX code-fence routing.

## Main Files

- `package.json`
- `package-lock.json`
- `src/server.mjs`
- `public/app.js`
- `public/styles.css`
- `scripts/verify.js`
- `examples/demo-workspace/CheckoutPanel.tsx`
- `examples/demo-workspace/ComplexCheckoutWorkspace.tsx`
- `openspec/changes/add-tsx-preview-rendering/tasks.md`
