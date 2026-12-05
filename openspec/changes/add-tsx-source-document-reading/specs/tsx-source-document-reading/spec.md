## ADDED Requirements

### Requirement: TSX source document launch
The system SHALL allow a user to launch the local reader with a `.tsx` file path and treat that file as a source document.

#### Scenario: Launch with TSX file
- **WHEN** the user runs `danmd` with a `.tsx` file path
- **THEN** the system starts the local browser-based reader with that TSX file selected as the current source document

#### Scenario: Repeated launch switches to TSX file
- **WHEN** an existing `danmd` service is running and the user launches `danmd` with a `.tsx` file path
- **THEN** the reused service updates its context to that TSX file and exposes it as the active source document

### Requirement: Source document file kind
The system SHALL expose document kind metadata so Markdown documents and TSX source documents can be distinguished by the reader.

#### Scenario: File list contains Markdown and TSX
- **WHEN** the reader opens a directory containing Markdown files and `.tsx` files
- **THEN** the file list includes Markdown documents with kind `markdown` and TSX documents with kind `source`

#### Scenario: File payload for TSX
- **WHEN** the reader requests a `.tsx` file through the document API
- **THEN** the response includes source content, title, path, size, mtime, kind `source`, and language `tsx`

#### Scenario: File payload for Markdown
- **WHEN** the reader requests a Markdown file through the document API
- **THEN** the response continues to identify it as kind `markdown`

### Requirement: Markdown-first directory default
The system SHALL keep Markdown documents as the preferred initial document when a directory contains both Markdown and TSX files.

#### Scenario: Directory contains README and TSX
- **WHEN** the user opens a directory containing `README.md` and one or more `.tsx` files
- **THEN** the reader selects `README.md` as the initial document

#### Scenario: Directory contains only TSX documents
- **WHEN** the user opens a directory containing `.tsx` files but no Markdown documents
- **THEN** the reader selects the first available TSX source document

### Requirement: Whole-file TSX source rendering
The system SHALL render a TSX source document as a whole-file reading surface rather than parsing it as Markdown.

#### Scenario: Reader displays TSX source
- **WHEN** the active document is a TSX source document
- **THEN** the reader displays highlighted TSX source with stable line numbers and the current file identity

#### Scenario: TSX source has long lines
- **WHEN** a TSX source document contains lines wider than the reading column
- **THEN** horizontal overflow remains contained inside the source reading surface and does not create page-level horizontal overflow

#### Scenario: User copies TSX source
- **WHEN** the user activates the source document copy action
- **THEN** the system copies the original TSX source text and not highlighted HTML

### Requirement: TSX source highlighting fallback
The system SHALL keep TSX source documents readable when syntax highlighting is unavailable or fails.

#### Scenario: TSX highlighter is unavailable
- **WHEN** the TSX highlighter cannot be loaded
- **THEN** the reader displays escaped plain TSX source with line numbers

#### Scenario: Highlighting fails for TSX document
- **WHEN** TSX highlighting fails for the active source document
- **THEN** the reader displays escaped plain source for that document while the reader shell remains usable

### Requirement: TSX non-execution boundary
The system SHALL NOT execute, transform, bundle, typecheck, or mount TSX source documents as React components.

#### Scenario: TSX source contains component code
- **WHEN** a TSX source document exports a React component
- **THEN** the reader displays the source text and does not mount the component preview

#### Scenario: TSX source contains side-effect code
- **WHEN** a TSX source document contains module-level side effects such as alerts, timers, network calls, or DOM mutation code
- **THEN** opening the document does not run those side effects

### Requirement: Source documents in reading workspace
The system SHALL allow TSX source documents to participate in the existing reading workspace without breaking Markdown document behavior.

#### Scenario: User switches between Markdown and TSX
- **WHEN** a workspace contains both Markdown and TSX documents
- **THEN** the user can switch between them through the document switcher and reading rail

#### Scenario: Related documents include TSX neighbors
- **WHEN** the active document has nearby readable TSX source documents
- **THEN** the reader may suggest those TSX documents as related entries while excluding the current active document

#### Scenario: Existing Markdown behavior remains
- **WHEN** the active document is Markdown
- **THEN** Mermaid figures, tables, Code Figures, Focus modes, theme preference, rendering preference, and reading progress continue to behave as before
