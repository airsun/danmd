# Implementation Plan: TSX Preview Rendering

1. Add runtime dependencies for React, ReactDOM, and Babel standalone.
2. Serve only required file-level TSX render runtime files through server vendor allowlists.
3. Add rendered TSX document output in the same reader slot used by Markdown.
4. Build sandboxed iframe `srcdoc` with transform, require shim, export selection, mount, and error fallback.
5. Preserve source reader, line numbering, highlighting, overflow containment, and copy action.
6. Add demo and verification coverage for file-level TSX rendering, Markdown TSX code-fence routing, no source panel, lazy runtime surface, iframe confinement, and fallback errors.
