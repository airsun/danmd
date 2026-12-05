# Verification Report: TSX Preview Rendering

## Requirement Mapping

- File-level TSX rendered document surface: verified by targeted browser smoke opening `ComplexCheckoutWorkspace.tsx` and finding `Checkout Route Intelligence` in the iframe inside `.markdown-body.tsx-document`.
- Sandboxed file-level TSX execution: verified by iframe sandbox assertions and host global isolation for `__danmdComplexTsxExecuted`.
- Markdown TSX code-fence routing: verified by Markdown `tsx` fence containing `InlineTsxExample` without a file-level TSX document panel, iframe, or TSX runtime scripts.
- Lazy TSX runtime loading: verified by Markdown page having no TSX document panel, iframe, or TSX runtime scripts attached.
- No TSX chrome/source panel: verified by absence of `.source-document`, `[data-copy-source]`, and visible iframe border for file-level TSX.
- Render fallback: verified by `BrokenPreview.tsx` unsupported local import showing `TSX document render unavailable` in the TSX document surface.
- Preview scope boundary: unsupported local import fails locally; no bundler/dev-server controls were added.
- Markdown TSX code remains readable as code through the normal code-fence path.

## Gate Result

Pass.
