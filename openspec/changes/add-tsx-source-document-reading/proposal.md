## Why

`danmd` currently opens Markdown files and directories only, but local technical reading often jumps from docs into adjacent implementation files. TSX components should be readable as whole source documents inside the same calm reader surface without executing React code or turning `danmd` into a dev server.

## What Changes

- Add `.tsx` as a supported source-document target for direct command-line launch.
- Introduce file/document kind metadata so Markdown documents and source documents can share the reader workspace without treating TSX as Markdown.
- Render TSX source documents through a source-reading layout with highlighted TSX, stable line numbers, contained horizontal overflow, whole-file copy, and existing reader identity/progress context.
- Keep TSX source reading in the Standard path; no TSX execution, transform, bundling, React preview, typechecking, editing, LSP, or HMR is introduced.
- Preserve readable fallback: when TSX highlighting is unavailable or fails, render escaped plain source while keeping the rest of the reader usable.
- Optionally include TS/TSX fenced Markdown code highlighting if it shares the same highlighter support without expanding the change scope.

## Capabilities

### New Capabilities

- `tsx-source-document-reading`: Covers direct `.tsx` launch, source-document file kind metadata, whole-file TSX source rendering, highlighting fallback, reading affordances, and non-execution boundaries.

### Modified Capabilities

- None.

## Impact

- Affects `src/files.mjs` for supported file kinds, launch context creation, file listing, and source-document read payloads.
- Affects `src/server.mjs` for the document API naming/shape if needed and for serving any additional Highlight.js TypeScript/TSX browser assets through the existing vendor allowlist.
- Affects `public/app.js` for document-kind routing, source-document rendering, TSX highlighter registration, copy behavior, reading list/related document handling, and context preservation.
- Affects `public/styles.css` for whole-file source document layout, line numbers, contained overflow, and theme-compatible TSX highlighting.
- Affects fixtures, demo content, and `scripts/verify.js` for direct `.tsx` launch, directory listing behavior, fallback behavior, mobile containment, and no-execution verification.
- Does not add React, TypeScript, esbuild, Vite, MDX, preview runtime, or project bundling dependencies.
