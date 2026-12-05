# Exploration Report: TSX Rendering

## Summary

TSX support is feasible, and the user has selected the source-reading interpretation: direct `.tsx` files should be treated as whole documents for reading.

This is not React component preview. It is a source-document lane beside the existing Markdown-document lane.

## Current Architecture Findings

- File discovery and file reads are Markdown-only.
- The frontend assumes document content is Markdown.
- Code Figures already support syntax highlighting, copy, Focus, and fallback.
- Deluxe mode already provides a Standard-first async enhancement lifecycle.
- There is no existing TSX transform or React runtime dependency, and the selected direction does not require one.

## Candidate Direction

Recommended change:

1. `add-tsx-source-document-reading`

Adjacent optional work:

1. Fold TS/TSX fenced block highlighting into the same change if it is small.
2. Defer any live TSX preview renderer.

## Open Decision

The next design decisions are:

- Should directory mode include `.tsx` files by default, or only direct `.tsx` launch?
- Should V1 source document reading include an export/component outline?
- Should whole-file source reading reuse Code Focus styling or get a distinct source document layout?

## Artifacts

- `openspec/explorations/tsx-rendering/brief.md`
- `openspec/explorations/tsx-rendering/scenarios.md`
- `openspec/explorations/tsx-rendering/change-candidates.md`
- `openspec/explorations/tsx-rendering/concepts.md`
- `openspec/explorations/tsx-rendering/evidence.md`
