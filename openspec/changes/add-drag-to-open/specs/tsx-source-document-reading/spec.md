## MODIFIED Requirements

### Requirement: Source documents in reading workspace
The system SHALL allow TSX source documents to participate in the existing Reading workspace without breaking Markdown document behavior.

#### Scenario: User switches between Markdown and TSX
- **WHEN** Reading or Related contains both Markdown and TSX documents
- **THEN** the user can switch between them through the Reading rail

#### Scenario: Related documents include TSX neighbors
- **WHEN** the active document has nearby readable TSX source documents
- **THEN** the reader may suggest those TSX documents as Related entries while excluding the current active document

#### Scenario: Existing Markdown behavior remains
- **WHEN** the active document is Markdown
- **THEN** Mermaid figures, tables, Code Figures, Focus modes, theme preference, rendering preference, and reading progress continue to behave as before
