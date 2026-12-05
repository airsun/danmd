# TSX Rendering Exploration Concepts

## Concept Map

| Concept | Working Definition | Boundary | Open Questions |
|---|---|---|---|
| TSX source document reading | Open `.tsx` as a whole readable document with source-oriented layout | No execution, no transform | Which source-reading affordances are V1? |
| Source document | A non-Markdown file opened as a readable artifact | Not parsed through `markdown-it`; not edited | Should directory mode include source documents by default? |
| Document kind | API/UI classification such as `markdown` or `source` | Not just extension spoofing | How much of the frontend state needs kind awareness? |
| TSX preview | Transform and execute explicit TSX to produce visible component output | Must be opt-in, sandboxed, and fallback-first | Self-contained only, or local imports too? |
| Preview target | A block or file region that the planner recognizes as compatible with a renderer | Not every `tsx` block is a preview target | What info-string convention marks preview intent? |
| Sandbox | Isolated execution/rendering surface for preview code | Must not mutate the reader shell | iframe attributes, origin, import policy, CSP? |
| Deluxe renderer | Lazy async enhancement over Standard readable output | Never blocks source readability | Should TSX preview be Deluxe-only? |

## Terms

### `tsx`

- definition: TypeScript JSX source, commonly used for React components.
- not: Markdown, MDX, a guaranteed standalone app module, or a component preview by default.
- examples: `Button.tsx`, fenced ` ```tsx ` snippets.
- related scenarios: direct TSX source document, TSX in directory workspace, Markdown TSX preview as deferred future work.

### `render`

- definition: For the selected direction, source rendering for reading: highlighted text, layout, line orientation, and reading affordances.
- not: automatically safe execution.
- examples: render `Component.tsx` as a source document; syntax-highlight a TSX block.
- related scenarios: direct TSX source document, TSX in directory workspace.

### `Standard`

- definition: Immediate readable baseline rendering.
- not: live TSX execution.
- examples: TSX source shown as a whole source document or Code Figure.
- related scenarios: fallback, source reading.

### `Deluxe`

- definition: Opt-in async enhancement profile for higher-cost renderers.
- not: a promise that every block becomes visual.
- examples: D2 target planning; future TSX preview target planning.
- related scenarios: Markdown TSX preview.

## Object Relationships

```text
opened root
  -> files/documents
  -> source document (.tsx)
    -> source renderer
      -> highlighted TSX
      -> line numbers
      -> copy/read affordances

opened root
  -> files/documents
  -> markdown document
    -> fenced code block
      -> Code Figure in Standard

opened root
  -> future source document
    -> optional future analysis/preview target
```

## Naming Decisions

- Use "TSX source document reading" for the selected whole-file direction.
- Use "TSX preview" when component code is transformed and mounted.
- Avoid saying "render TSX" in specs without qualifying which meaning is intended.
