# TSX Rendering Exploration Scenarios

## Primary User

A local technical reader using `danmd` to inspect implementation-adjacent TSX files as documents, with the same calm reading posture used for Markdown.

## First User Picture

The user runs `danmd Component.tsx` or opens a workspace containing TSX files. The first screen should feel like a source document reader: file identity, highlighted TSX, stable line numbers, contained horizontal overflow, and reading-oriented navigation. It should not mount the React component or run project code.

## Scenario Map

| Scenario | User Intent | Trigger | Expected Outcome | Notes |
|---|---|---|---|---|
| Direct TSX source document | Read a whole `.tsx` file as a document | CLI target is a `.tsx` file | Reader opens the file, highlights TSX, shows line numbers, and keeps source readable | Selected primary scenario. |
| TSX in directory workspace | Browse TSX files near Markdown docs | CLI target is a directory containing Markdown and TSX | `.tsx` files are available as source documents without breaking Markdown-first reading | Needs file-kind-aware listing. |
| TSX related reading | Move between docs and implementation | Active Markdown doc has nearby TSX, or active TSX has nearby Markdown | Related rail can suggest nearby readable docs/source files | Nice-to-have if low cost. |
| Unsupported syntax/highlighting | TSX highlighter unavailable or fails | Source document contains difficult syntax | Reader falls back to escaped plain source, not a broken page | Must preserve fallback-first contract. |

## Main Flow

```text
user opens a .tsx file or workspace
  -> server classifies the file as a source document
  -> frontend routes the payload to a source-document renderer
  -> renderer displays highlighted TSX with line-oriented reading affordances
  -> reader preserves source readability when highlighting is unavailable
```

## Edge Cases

- Very large TSX files.
- Long JSX prop lines wider than the reading column.
- TSX file has no final newline or unusual encoding.
- TSX highlighter module cannot be loaded.
- Directory contains many non-Markdown source files; `.tsx` inclusion should not flood the reader.
- Existing Markdown-only OpenSpec/Vibe companion logic should not misclassify source files.

## Acceptance Observations

- `.tsx` can be opened directly as a document.
- TSX source documents are not parsed as Markdown.
- TSX source documents render with stable source-reading affordances.
- Standard mode must never execute TSX.
- Highlighting failures fall back to escaped plain source.
- File APIs expose a document kind instead of pretending TSX is Markdown.

## Open Questions

- Should directory mode include `.tsx` by default, or only when directly opened?
- Should the first source document view reuse Code Focus styling or have a distinct whole-file source layout?
- Should the source document provide an outline from exported symbols/components in V1?
- Should TSX fenced blocks in Markdown be included in the same change, or kept as a smaller adjacent task?
