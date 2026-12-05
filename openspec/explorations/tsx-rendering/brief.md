# TSX Rendering Exploration Brief

## Topic

- topic id: `tsx-rendering`
- run id: `2026-06-10-tsx-rendering`
- started at: 2026-06-10
- current owner: Dan / Codex

## Why Explore

User prompt: `/opsx:explore 可以渲染 tsx 文件`.

The idea is attractive because `danmd` is already becoming a technical reading surface. The user clarified the intended meaning:

- open a `.tsx` file directly
- treat the whole TSX file as a readable source document
- render it for reading, not execute it as a React component preview

This narrows the exploration away from live component execution. The main product question becomes how `danmd` can expand from Markdown documents to source documents without becoming an IDE or dev server.

## Object

Explore how `danmd` should support `.tsx` as a first-class source document for reading while preserving its local, no-build, reader-first shape.

## Current Understanding

- `danmd` currently accepts Markdown files or directories only.
- Server file APIs enforce Markdown extensions through `MARKDOWN_EXTENSIONS` and `readMarkdownFile`.
- Markdown fenced code blocks already become Code Figures, with Highlight.js support for a small curated language set.
- `tsx` is not currently in the supported Highlight.js language aliases.
- The reader has a `Standard` / `Deluxe` rendering preference and an async enhancement lifecycle.
- Deluxe enhancement currently only plans explicit `d2` fenced code blocks, and D2 rendering is deferred.
- The project intentionally has no frontend build framework; the browser app is an ES-module SPA served by the local Node server.
- User clarified that the target is whole-file TSX reading, not TSX preview execution.

## Questions

- What is the minimal source-document model needed for `.tsx` without overgeneralizing into all source files?
- Should a directory open include `.tsx` files alongside Markdown, or should `.tsx` only appear when directly opened?
- What reading affordances should a whole-file source document have beyond Code Focus: line numbers, sticky file bar, outline by exports/components, copy whole file?
- Should TSX source documents participate in Reading and Related rails with Markdown documents?
- Should `Standard` mode handle all TSX source reading, with `Deluxe` reserved for future optional analysis/preview?

## Scope

### In Scope

- Define TSX whole-file source reading as the selected direction.
- Identify integration points in file discovery, API shape, frontend document routing, and source rendering.
- Produce candidate OpenSpec changes that can be promoted later.

### Out of Scope

- Implement TSX support during exploration.
- Add React, TypeScript, esbuild, Vite, MDX, or any renderer dependency in this exploration turn.
- Execute TSX or render live React component output.
- Turn `danmd` into a general app dev server, IDE, notebook, or editor.

## Maturity

| Dimension | Status | Notes |
|---|---|---|
| user scenarios | selected | Primary direction is whole-file TSX source document reading. |
| core concepts | selected | Source document is distinct from Markdown document and TSX preview. |
| change candidates | ready | Candidate should promote `add-tsx-source-document-reading`. |
| implementation readiness | proposal-ready | Ready to create a formal OpenSpec change before implementation. |

## Links

- vibe run: `.vibe/runs/2026-06-10-tsx-rendering/`
- related evidence: `openspec/explorations/tsx-rendering/evidence.md`
- related changes: `openspec/changes/add-reader-rendering-mode/`, `openspec/changes/add-code-block-focused-reading/`
