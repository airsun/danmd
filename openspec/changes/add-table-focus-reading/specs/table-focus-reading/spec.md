## ADDED Requirements

### Requirement: Readable inline table rendering
The system SHALL render Markdown tables with clear visual boundaries in the normal document reading flow.

#### Scenario: Document contains Markdown table
- **WHEN** the current Markdown document contains a Markdown table
- **THEN** the system displays the table with visible table framing, readable cell spacing, clear row/column separation, and distinct header styling

#### Scenario: Inline table is wider than the reading column
- **WHEN** an inline table is wider than the document reading column
- **THEN** the system contains horizontal overflow inside the table area without creating page-level horizontal overflow

### Requirement: Table Focus entry
The system SHALL allow a user to enter Table Focus from an inline Markdown table.

#### Scenario: User focuses a table
- **WHEN** the user activates the focus action on an inline table
- **THEN** the system opens Table Focus with that table as the primary reading object

#### Scenario: Table Focus opens with document context
- **WHEN** Table Focus opens
- **THEN** the system preserves lightweight context for the source document and source section or table

### Requirement: Table Focus row and column anchoring
The system SHALL preserve row and column orientation while the user reads a table in Table Focus.

#### Scenario: User scrolls vertically in Table Focus
- **WHEN** the user scrolls vertically through a table with a header row
- **THEN** the table header remains visible as a sticky header

#### Scenario: User scrolls horizontally in Table Focus
- **WHEN** the user scrolls horizontally through a table
- **THEN** the first column remains visible as a sticky first column

### Requirement: Active cell relationship highlighting
The system SHALL visually strengthen the row and column relationship for a clicked table cell without showing an extra information panel.

#### Scenario: User clicks a table cell
- **WHEN** the user clicks a table cell in Table Focus
- **THEN** the system marks that cell as active and subtly highlights its row and column

#### Scenario: Active cell changes
- **WHEN** the user clicks a different table cell in Table Focus
- **THEN** the system updates the active cell, active row, and active column highlights to the newly clicked cell

#### Scenario: No extra interpretation block appears
- **WHEN** the user activates a table cell
- **THEN** the system does not show a tooltip, lens panel, visible-column strip, generated summary, or other explanatory information block

### Requirement: Table Focus density controls
The system SHALL provide simple density controls for table reading in Table Focus.

#### Scenario: User selects compact density
- **WHEN** the user selects compact density in Table Focus
- **THEN** the system reduces table spacing while preserving visible row and column boundaries

#### Scenario: User selects comfortable density
- **WHEN** the user selects comfortable density in Table Focus
- **THEN** the system restores the default table spacing for reading

### Requirement: Table source and copy actions
The system SHALL provide source and copy actions for the focused Markdown table.

#### Scenario: User views table source
- **WHEN** the user requests source view in Table Focus
- **THEN** the system displays the Markdown source for the focused table

#### Scenario: User copies table source
- **WHEN** the user requests copy markdown in Table Focus
- **THEN** the system copies the Markdown source for the focused table when clipboard access is available

### Requirement: Return to table reading context
The system SHALL return the user from Table Focus to the source document near the original table.

#### Scenario: User exits Table Focus
- **WHEN** the user exits Table Focus
- **THEN** the system restores the source document as current and returns to the original table location or the nearest preserved reading position

### Requirement: Reader-only table behavior
The system SHALL keep table interactions scoped to reading support rather than data analysis or editing.

#### Scenario: Table Focus is open
- **WHEN** the user reads a table in Table Focus
- **THEN** the system does not provide sorting, filtering, search, column hiding, column reordering, cell editing, formulas, charts, CSV export, or spreadsheet-style controls
