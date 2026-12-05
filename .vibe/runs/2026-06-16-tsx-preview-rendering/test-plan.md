# Test Plan: TSX Preview Rendering

## Commands

- `npm run verify`
- `env NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --tsx-preview`
- `openspec validate add-tsx-preview-rendering --strict`

## Coverage

- Server API and static/vendor assets.
- Vendor allowlist rejection for non-allowlisted React, ReactDOM, and Babel paths.
- CLI launch and TSX document handoff.
- Markdown document and Markdown TSX code fence without file-level TSX runtime surface.
- Complex TSX file renders as a document in iframe.
- File-level TSX renders without TSX-specific chrome, source panel, or source copy controls.
- Iframe has React, ReactDOM, and Babel runtime globals.
- TSX side effects mutate iframe window only, not host reader window.
- Unsupported local import reports a local render error in the TSX document surface.
