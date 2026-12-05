# Task Brief: TSX Rendering Exploration

## Request

`/opsx:explore 可以渲染 tsx 文件`

## Workflow

- phase: spec explore
- topic: `tsx-rendering`
- durable exploration path: `openspec/explorations/tsx-rendering/`

## Boundary

This run explores the product and technical shape of TSX rendering in `danmd`. It does not implement code changes.

## Initial Read

The request was initially ambiguous, then clarified by the user:

- direct `.tsx` file opening
- treat the TSX file as a whole document for reading
- do not execute/render the React component output

## Relevant Project Facts

- `danmd` is currently a local Mermaid-focused Markdown reader.
- The app is a browser SPA without a frontend build framework.
- Server APIs and launch context are Markdown-only.
- Code Figure and Deluxe rendering mode provide likely integration paths.

## Selected Direction

Promote `add-tsx-source-document-reading`: a source-document lane that opens `.tsx` files directly, classifies them separately from Markdown, and renders highlighted source with reading affordances.
