# Delivery Summary: TSX Preview Rendering

## Delivered

- OpenSpec change `add-tsx-preview-rendering` is apply-complete.
- Whole `.tsx` files now render as TSX documents in the same natural reader slot as Markdown when supported.
- Rendered TSX files do not show a TSX-specific outer frame or source panel below the document.
- Markdown `tsx` code fences remain code-reading blocks and do not trigger file-level rendering.
- TSX file rendering is sandboxed in an iframe and does not mutate the host reader window.
- Source reading, line numbering, highlighting, horizontal containment, and copy behavior remain available.
- Unsupported TSX render cases show local iframe errors in the document surface.

## Verification

- `npm run verify`: pass.
- Targeted file-level TSX render browser smoke: pass.
- `openspec validate add-tsx-preview-rendering --strict`: pass.

## Known Boundaries

- V1 supports self-contained TSX component exports as file-level rendered documents. Local project imports, required external props, CSS modules, asset loaders, typechecking, HMR, and full bundler behavior remain out of scope.
