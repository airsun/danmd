## 1. Fixtures And Highlighter Support

- [x] 1.1 Add TSX fixture files covering direct launch, mixed directory listing, long lines, and non-execution sentinel text.
- [x] 1.2 Add TypeScript/TSX Highlight.js vendor allowlist and frontend language aliases.

## 2. Backend Document Kinds

- [x] 2.1 Introduce document kind helpers for Markdown and TSX source files.
- [x] 2.2 Update launch context, directory listing, and initial document selection to support `.tsx` while keeping Markdown-first defaults.
- [x] 2.3 Update file read payloads so Markdown returns kind `markdown` and TSX returns kind `source` with language `tsx`.

## 3. Frontend Source Document Reading

- [x] 3.1 Route document rendering by payload kind and keep Markdown rendering behavior unchanged.
- [x] 3.2 Render TSX source documents with line numbers, highlighted or escaped source, contained overflow, and current file identity.
- [x] 3.3 Add whole-source copy behavior with lightweight feedback and original-source clipboard content.
- [x] 3.4 Keep source documents in the reading rail, switcher, related suggestions, scroll persistence, theme, and rendering preference shell.

## 4. Styling

- [x] 4.1 Add whole-file source document CSS using the existing code terminal palette.
- [x] 4.2 Verify source document layout avoids page-level horizontal overflow on desktop and mobile.

## 5. Verification

- [x] 5.1 Extend server and CLI verification for direct `.tsx` launch, mixed directory listing, TSX-only directory defaults, and source payload metadata.
- [x] 5.2 Extend browser verification for TSX source rendering, copy original source, non-execution, Markdown switching, and mobile containment.
- [x] 5.3 Run `npm run verify` and, when practical, browser verification.
