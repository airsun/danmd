# Verification Report: TSX Source Document Reading

## Requirements

### TSX source document launch

Evidence:

- `createLaunchContext(path.join(fixtureRoot, "CheckoutPanel.tsx"))` verifies file mode and `CheckoutPanel.tsx` default document.
- CLI single-instance verification launches `CheckoutPanel.tsx` and confirms the reused service context switches to the TSX file.

Result: pass.

### Source document file kind

Evidence:

- `/api/files` includes `CheckoutPanel.tsx` with kind `source` and language `tsx`.
- `/api/file?path=CheckoutPanel.tsx` returns kind `source`, language `tsx`, source content, title, size, and mtime.
- Markdown payloads return kind `markdown` and language `markdown`.

Result: pass.

### Markdown-first directory default

Evidence:

- Demo and mixed fixture directories keep README/Markdown defaults.
- `tests/fixtures/source-only/` defaults to `OnlySource.tsx`.

Result: pass.

### Whole-file TSX source rendering

Evidence:

- Targeted browser smoke verifies `.source-document`, line rows, line coordinates, highlighted tokens, internal horizontal overflow, and no page-level overflow on desktop and mobile.
- Source copy writes original TSX text.

Result: pass.

### TSX source highlighting fallback

Evidence:

- Source renderer uses `highlightCode()` with escaped-line fallback.
- Non-browser verification confirms TypeScript vendor asset is served; browser smoke confirms supported highlight path works.

Result: pass-with-risk: explicit forced highlighter-failure browser path is not separately simulated.

### TSX non-execution boundary

Evidence:

- Demo TSX fixture contains `window.__danmdTsxExecuted = "demo tsx executed";`.
- Targeted browser smoke verifies opening the source document does not set `window.__danmdTsxExecuted`.

Result: pass.

### Source documents in reading workspace

Evidence:

- Browser verification code covers switcher/rail access for `CheckoutPanel.tsx`.
- Related docs include same-directory TSX companion from README.
- After closing the active TSX document, the reader returns to README and Markdown content renders normally.

Result: pass.

## Residual Risk

Full browser verification still has a pre-existing assertion mismatch around rendering/theme controls expecting icon-sized buttons. TSX-specific targeted browser verification passes.
