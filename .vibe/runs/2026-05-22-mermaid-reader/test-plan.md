# Test Plan

## Strategy

- Use fixture Markdown documents to cover plain Markdown, valid Mermaid, large Mermaid, and invalid Mermaid.
- Use `examples/demo-workspace/` for product-like browser verification.
- Verify local server APIs directly through Node `fetch`.
- Verify repeated CLI commands reuse a single background instance and update context.
- Verify browser behavior with Playwright when `--browser` is requested.
- Capture desktop/mobile screenshots during browser verification.

## Commands

```bash
npm run verify
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

## Coverage

- Directory launch default document selection
- Single-file launch context
- Markdown file discovery
- Markdown file read API
- Static and vendor asset serving
- Current document visual priority
- Mermaid inline render
- Mermaid render error isolation
- Diagram Focus readable scale
- Diagram Focus zoom/source/overview/Esc return
- Mobile viewport page fit
- Product demo workspace launch context
- Single-instance CLI URL reuse and context handoff
