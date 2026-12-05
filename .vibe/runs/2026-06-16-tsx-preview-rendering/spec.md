# Spec: TSX Preview Rendering

## Accepted Requirements

- Supported `.tsx` files render as visible TSX documents in the natural reader content slot.
- Rendered TSX files do not show TSX-specific chrome, a source panel, or source copy controls below the document by default.
- File-level TSX render code executes only inside a sandboxed iframe.
- Markdown documents, including Markdown `tsx` code fences, do not attach file-level TSX runtime surface.
- File-level TSX rendering uses lazy local runtime assets.
- Unsupported TSX shows a local render error in the natural TSX document surface.
- The feature does not resolve arbitrary project imports or provide bundler/dev-server behavior.

## Acceptance Evidence

- OpenSpec delta spec: `openspec/changes/add-tsx-preview-rendering/specs/tsx-preview-rendering/spec.md`
- Modified source-reading requirement: `openspec/changes/add-tsx-preview-rendering/specs/tsx-source-document-reading/spec.md`
