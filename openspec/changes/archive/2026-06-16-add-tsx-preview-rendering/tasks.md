## 1. Runtime Dependencies And Vendor Assets

- [x] 1.1 Add React, ReactDOM, and Babel standalone dependencies.
- [x] 1.2 Serve preview runtime assets through a constrained vendor allowlist.

## 2. File-Level TSX Rendering

- [x] 2.1 Add rendered TSX document surface in the natural reader content slot.
- [x] 2.2 Build sandboxed iframe `srcdoc` that transforms TSX and renders default or named component exports.
- [x] 2.3 Remove default TSX source panel and copy controls from the rendered file-level path.
- [x] 2.4 Show local render errors for unsupported TSX while keeping source readable.

## 3. Verification

- [x] 3.1 Update demo TSX fixture to provide a renderable default component.
- [x] 3.2 Verify Markdown documents and Markdown TSX code fences do not load file-level TSX render runtime assets.
- [x] 3.3 Verify file-level TSX documents render in iframe and host window is not mutated.
- [x] 3.4 Run `npm run verify` and targeted browser preview smoke.
