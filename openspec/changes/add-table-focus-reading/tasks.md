## 1. Table Fixtures And Demo Content

- [x] 1.1 Add fixture Markdown documents covering normal, wide, dense, and long Markdown tables.
- [x] 1.2 Add product-like demo workspace content that includes a table-heavy document.
- [x] 1.3 Update verification expectations so table behavior is checked against both fixtures and demo content.

## 2. Markdown Table Identification

- [x] 2.1 Extend the Markdown rendering path to identify each rendered Markdown table with a stable table id.
- [x] 2.2 Capture Markdown source lines for each table using parser token line maps where available.
- [x] 2.3 Store table metadata separately from Mermaid diagram metadata without mixing their Focus state.

## 3. Inline Table Reading

- [x] 3.1 Wrap each Markdown table in an inline table figure with contained overflow.
- [x] 3.2 Style inline tables with visible boundaries, readable cell spacing, row/column separation, and distinct headers.
- [x] 3.3 Add a lightweight table Focus affordance without introducing a heavy persistent toolbar.
- [x] 3.4 Ensure wide inline tables scroll inside their figure and do not create page-level horizontal overflow.

## 4. Table Focus

- [x] 4.1 Implement Table Focus entry from an inline table with source document and source section context.
- [x] 4.2 Render the focused table as the primary object in the existing Focus layer pattern.
- [x] 4.3 Implement sticky header behavior for focused tables with header rows.
- [x] 4.4 Implement sticky first column behavior for horizontal scrolling.
- [x] 4.5 Implement horizontal and vertical scrolling inside the focused table area.
- [x] 4.6 Implement Esc/close behavior that returns to the original table location or preserved reading position.

## 5. Active Cell And Density

- [x] 5.1 Implement click-based active cell selection in Table Focus.
- [x] 5.2 Apply subtle active row and active column highlighting for the selected cell.
- [x] 5.3 Apply a stronger active cell style without showing tooltips, lens panels, or other information blocks.
- [x] 5.4 Implement comfortable and compact density modes for Table Focus.
- [x] 5.5 Ensure density changes preserve visible row and column boundaries.

## 6. Source And Copy

- [x] 6.1 Implement source view for the focused table using captured Markdown source.
- [x] 6.2 Implement copy markdown action for the focused table source when clipboard access is available.
- [x] 6.3 Add lightweight copy feedback that does not become a persistent information panel.

## 7. Verification

- [x] 7.1 Verify inline table rendering has clear boundaries and no page-level horizontal overflow.
- [x] 7.2 Verify Table Focus opens from an inline table and preserves document context.
- [x] 7.3 Verify sticky header and sticky first column behavior in Table Focus.
- [x] 7.4 Verify active cell, active row, and active column styling changes after clicking cells.
- [x] 7.5 Verify no tooltip, lens panel, visible-column strip, sorting, filtering, editing, charting, or export controls appear in Table Focus.
- [x] 7.6 Verify comfortable/compact density modes.
- [x] 7.7 Verify source view, copy markdown action, and Esc return behavior.
- [x] 7.8 Run default verification and browser verification, including desktop and mobile table screenshots.
