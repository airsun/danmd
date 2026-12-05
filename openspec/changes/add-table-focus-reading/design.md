## Context

`danmd` already renders Markdown in a browser SPA and gives Mermaid diagrams a dedicated Focus mode. Tables currently fall through to default Markdown/table rendering, which gives them weak boundaries and no interaction model for wide or dense table reading. This change extends the same reader-first philosophy to Markdown tables: tables become readable document objects with a Focus state, without turning `danmd` into a spreadsheet or analysis tool.

The existing implementation uses `markdown-it` in `public/app.js`, custom renderer rules for Mermaid fenced blocks, a shared document reading shell, and a modal-like Focus layer for diagrams. Table Focus should reuse these patterns where possible.

## Goals / Non-Goals

**Goals:**

- Render Markdown tables with clear inline boundaries in Read Mode.
- Treat each table as a focusable reading object.
- Provide Table Focus for stable row/column reading of wide and dense tables.
- Preserve document context and return-to-reading behavior.
- Support sticky header and sticky first column in Focus mode.
- Support click-based active cell selection with subtle active row and column highlighting.
- Support comfortable/compact density in Focus mode.
- Support table source view and copy Markdown action.

**Non-Goals:**

- Sorting, filtering, search, editing, column hiding, column reordering, formulas, charts, CSV export, or analytics.
- Extra explanatory panels, lens blocks, visible-column strips, tooltips, or generated summaries.
- Replacing Markdown table semantics with a custom data model beyond what is needed for reading.
- Adding new runtime dependencies.

## Decisions

### 1. Use the existing Markdown renderer to identify table objects

`markdown-it` already parses Markdown tables. The implementation should customize table-related renderer rules so each rendered table is wrapped in a stable figure-like container with a table id, a Focus affordance, and captured source lines when available.

Alternative considered: post-process DOM tables after render. This would be simpler for styling, but it makes source/copy and stable table identity more fragile.

Alternative considered: introduce a full Markdown AST pipeline. This is too large for the MVP and would add unnecessary architectural churn.

### 2. Keep Read Mode table styling inline and quiet

Read Mode tables should have:

- visible table frame
- clear cell borders or separators
- readable cell padding
- visually distinct header cells
- horizontal overflow contained inside the table figure
- a lightweight Focus affordance

The table should remain part of the document flow, not become a dashboard widget.

### 3. Add Table Focus as a reading state, not a data state

Table Focus should reuse the existing Focus layer pattern, but with table-specific content and tools. It should show:

- source document name and section
- the focused table as the primary object
- sticky header
- sticky first column
- horizontal and vertical scrolling
- active cell, active row, and active column styling
- density toggle
- source view
- copy Markdown action
- close/Esc return to the original reading position

No explanatory block should appear when a cell is active. The UI should "light the row/column relationship" through styling only.

### 4. Represent active cell with DOM state

When a user clicks a table cell in Focus mode, the UI should track its row and column index and apply classes to:

- the active cell
- cells in the active row
- cells in the active column

This keeps the behavior simple and visual. It avoids extra data panels and does not require transforming the table into a spreadsheet-like model.

### 5. Use two density modes

Focus mode should provide:

- `comfortable`: default reading mode with generous padding and line height.
- `compact`: denser mode for scanning larger tables while preserving row/column boundaries.

Additional typography controls are intentionally out of scope.

### 6. Capture table source for source/copy

The Markdown renderer should capture the source slice for each table when `markdown-it` provides token line maps. If source lines are unavailable, the implementation may provide a fallback generated from rendered cell text, but the primary path should preserve the original Markdown table source.

### 7. Preserve reading continuity

Before entering Table Focus, the UI should capture:

- active document path
- source table id
- current scroll position or figure anchor

Exiting Table Focus should return to the source table location or nearest preserved reading position, matching Diagram Focus behavior.

## Risks / Trade-offs

- [Risk] Markdown table source capture may be imperfect for edge cases. -> Mitigation: rely on `markdown-it` token maps first and add fixture coverage for normal Markdown pipe tables.
- [Risk] Sticky first column can visually fight with sticky header. -> Mitigation: use subtle backgrounds and border layering, and verify both desktop and mobile.
- [Risk] Table Focus could drift toward spreadsheet behavior. -> Mitigation: exclude sorting/filtering/editing/export and avoid extra explanatory panels.
- [Risk] Wide tables can still feel cramped on small screens. -> Mitigation: prioritize scrollable Focus with fixed anchors over shrinking the table to fit.
- [Risk] Active column highlighting can become visually noisy. -> Mitigation: use low-contrast background changes and a stronger active-cell treatment only at the clicked cell.

## Migration Plan

This is an additive UI enhancement. No data migration is required.

Implementation should proceed in slices:

1. Add table fixtures/demo docs.
2. Add Markdown table identification and source capture.
3. Add Read Mode table frame styling and Focus affordance.
4. Add Table Focus rendering with sticky header/first column.
5. Add active cell/row/column styling.
6. Add density, source, copy, and Esc return.
7. Extend verification to cover inline table rendering, wide table Focus, active cell highlighting, density, source/copy, and mobile fit.

## Open Questions

- Should compact density persist per browser session, or reset each Focus entry?
- Should copy feedback be visual-only inside Focus, or is silent clipboard copy enough for V1?
- Should tables without a header row support sticky first row, or should Focus only apply sticky header when Markdown generated a `thead`?
