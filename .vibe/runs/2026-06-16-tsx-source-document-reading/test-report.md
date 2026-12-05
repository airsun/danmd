# Test Report: TSX Source Document Reading

## Commands

```bash
npm run verify
```

Result: pass.

```text
PASS Server API, fixture discovery, file reads, and static assets
PASS Single-file launch context
PASS TSX-only directory launch context
PASS Single-file launch includes explicit hidden Markdown targets
PASS Single-file launch survives denied sibling-directory scan
PASS Product demo workspace launch context
PASS CLI single background instance, one-line URL output, and context handoff
SKIP Browser verification not requested; pass --browser to run it.
```

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules npm run verify -- --browser
```

Result: failed on an existing non-TSX assertion:

```text
Assertion failed: rendering mode control is a compact icon button
```

The current UI renders rendering/theme controls as text buttons, while the existing browser test still expects <=40px icon buttons. This was not introduced by the TSX source-document change.

```bash
NODE_PATH=/Users/gunegg/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules node --input-type=module -e '<targeted TSX source browser smoke>'
```

Result: pass.

Covered:

- Desktop TSX source document opens.
- Mobile TSX source document opens.
- Document kind is `source`, language is `tsx`.
- Highlighted TSX tokens render.
- Long lines scroll inside the source surface without page-level horizontal overflow.
- Copy writes original TSX source and not highlighted HTML.
- Opening TSX source does not execute the module-level sentinel.

```bash
openspec validate add-tsx-source-document-reading --strict
```

Result: pass.
