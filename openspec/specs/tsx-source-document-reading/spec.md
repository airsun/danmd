## Purpose

`tsx-source-document-reading` defines how `.tsx` files participate in the local reading workspace and how the reader distinguishes whole-file TSX documents from TSX code blocks inside Markdown.

## Requirements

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

### Requirement: Whole-file TSX document routing
The system SHALL route whole `.tsx` files to a rendered TSX document surface while keeping TSX inside Markdown code fences as code-reading content.

#### Scenario: Reader displays file-level TSX document
- **WHEN** the active document is a TSX source document that can be rendered
- **THEN** the reader displays the rendered TSX document as the natural document surface without TSX-specific chrome or a source panel below it

#### Scenario: Markdown document contains TSX code fence
- **WHEN** the active document is Markdown with a fenced `tsx` code block
- **THEN** the fenced block is displayed as highlighted code with normal code-reading controls

#### Scenario: TSX document has wide rendered content
- **WHEN** a rendered TSX document contains content wider than the reading column
- **THEN** horizontal overflow remains contained and does not create page-level horizontal overflow

### Requirement: TSX non-execution boundary
The system SHALL NOT execute, transform, bundle, typecheck, or mount TSX source documents in the host reader page.

#### Scenario: TSX source contains component code
- **WHEN** a TSX source document exports a React component
- **THEN** the reader may render the TSX file only inside the sandboxed TSX document surface and not in the host reader page

#### Scenario: TSX source contains side-effect code
- **WHEN** a TSX source document contains module-level side effects such as alerts, timers, network calls, or DOM mutation code
- **THEN** opening the document does not run those side effects in the host reader page

#### Scenario: Rendered TSX document is unavailable
- **WHEN** file-level TSX rendering is unsupported or fails
- **THEN** the reader shows a local unavailable state in the TSX document surface while preserving the original source in the document API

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
