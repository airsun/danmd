# Task Brief: TSX Preview Rendering

## Request

The user clarified the simpler product route: if the opened file itself is `.tsx`, user intent is to render the TSX and view the result. If TSX appears inside a Markdown code fence, it remains code-reading content.

## Scope

- Render supported self-contained TSX React components in the natural reader content slot.
- Do not show TSX-specific outer chrome or the TSX source panel below the rendered file by default.
- Confine TSX execution to a sandboxed iframe.
- Avoid project bundling, import graph resolution, HMR, editing, typechecking, or host-page TSX execution.

## Source Of Truth

- OpenSpec change: `add-tsx-preview-rendering`
