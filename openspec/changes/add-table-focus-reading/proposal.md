## Why

Markdown tables currently render without enough visual boundary or interaction support for dense and wide table reading, which makes cells feel crowded and makes row/column relationships hard to follow. `danmd` should treat tables as first-class reading objects, similar to Mermaid figures, while staying firmly in Markdown reader territory rather than becoming a data analysis tool.

## What Changes

- Add readable table styling for Markdown tables in Read Mode, including clear boundaries, header treatment, cell spacing, and contained overflow.
- Treat each Markdown table as a focusable reading object with a lightweight Focus affordance.
- Add Table Focus for stable table review with sticky header, sticky first column, horizontal/vertical scrolling, and return-to-document behavior.
- Add active cell selection in Table Focus, with subtle active row and column highlighting and a stronger active cell state.
- Add density controls for comfortable and compact table reading.
- Add source and copy actions for Markdown table content.
- Explicitly avoid spreadsheet/data-tool behaviors such as sorting, filtering, editing, column hiding, charts, CSV export, and explanatory panels.

## Capabilities

### New Capabilities

- `table-focus-reading`: Covers readable inline table rendering, Table Focus entry/exit, row/column anchoring, active cell/row/column highlighting, density controls, table source view, copy markdown, and reading-context preservation.

### Modified Capabilities

- None.

## Impact

- Extends the browser Markdown rendering path to recognize rendered tables as interactive reading figures.
- Adds table-specific reader UI and styling in Read Mode and Focus mode.
- Adds tests/demo content for regular, wide, dense, and malformed-or-edge-case table reading.
- Does not add table editing, sorting, filtering, analytics, spreadsheet behavior, or data export in this change.
