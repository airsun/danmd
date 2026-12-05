## ADDED Requirements

### Requirement: Highlighted code figures in reading flow
The system SHALL render non-Mermaid fenced Markdown code blocks as low-distraction Code Figures with syntax highlighting when a supported language is declared.

#### Scenario: Document contains a supported fenced code block
- **WHEN** the current document contains a fenced code block with a supported language identifier
- **THEN** the system renders the block as a Code Figure with highlighted code, a visible language label, and a Focus action

#### Scenario: Document contains a Mermaid fenced block
- **WHEN** the current document contains a fenced code block whose language identifier is `mermaid`
- **THEN** the system renders the block as a Mermaid figure and does not render it as an ordinary Code Figure

#### Scenario: Document contains an unsupported language identifier
- **WHEN** the current document contains a fenced code block with an unsupported language identifier
- **THEN** the system renders the block as escaped plain code inside a Code Figure with a fallback language label

#### Scenario: Document contains an unlabeled fenced code block
- **WHEN** the current document contains a fenced code block without a language identifier
- **THEN** the system renders the block as escaped plain code inside a Code Figure labeled as plain text

### Requirement: Contained inline code reading
The system SHALL keep inline Code Figures readable without causing document-level horizontal overflow.

#### Scenario: Code block has long lines
- **WHEN** the current document contains a Code Figure with lines wider than the reading column
- **THEN** the system contains horizontal scrolling inside the Code Figure rather than expanding the whole page

#### Scenario: User reads around a Code Figure
- **WHEN** the user scrolls through a document containing a Code Figure
- **THEN** the figure remains part of the reading flow and does not show a heavy persistent editing, execution, or configuration toolbar

### Requirement: Code Focus entry
The system SHALL allow the user to enter a focused code-reading state from an inline Code Figure.

#### Scenario: User focuses a Code Figure
- **WHEN** the user activates the Focus action on an inline Code Figure
- **THEN** the system opens Code Focus with that code block as the primary reading object

#### Scenario: Code Focus opens with document context
- **WHEN** Code Focus opens
- **THEN** the system preserves lightweight context for the source document and source section or figure

### Requirement: Code Focus reading controls
The system SHALL provide code-specific controls for reading highlighted code in Focus mode.

#### Scenario: Code Focus displays highlighted code
- **WHEN** Code Focus opens for a supported language
- **THEN** the focused code remains syntax highlighted and readable against the resolved reader theme

#### Scenario: Code Focus displays line numbers
- **WHEN** Code Focus opens
- **THEN** the system displays stable line numbers aligned with the code lines

#### Scenario: User toggles line wrapping
- **WHEN** the user toggles wrapping in Code Focus
- **THEN** the system switches between wrapped lines and horizontally scrollable unwrapped lines without leaving Code Focus

#### Scenario: User changes density
- **WHEN** the user selects compact or comfortable density in Code Focus
- **THEN** the system updates code spacing while preserving syntax highlighting, line numbers, and readable contrast

### Requirement: Copy original code
The system SHALL allow users to copy the original code text from inline and focused code views.

#### Scenario: User copies from inline Code Figure
- **WHEN** the user activates the copy action on an inline Code Figure
- **THEN** the system writes the original code text to the clipboard and provides lightweight copy feedback

#### Scenario: User copies from Code Focus
- **WHEN** the user activates the copy action in Code Focus
- **THEN** the system writes the original code text to the clipboard and not the highlighted HTML markup

### Requirement: Return to reading context
The system SHALL return the user from Code Focus to the source document near the original Code Figure.

#### Scenario: User exits Code Focus
- **WHEN** the user exits Code Focus
- **THEN** the system restores the source document as current and returns to the original Code Figure location or the nearest preserved reading position

### Requirement: Code highlighting isolation
The system SHALL isolate code highlighting failures to the affected code block.

#### Scenario: Highlighting fails for one block
- **WHEN** a Code Figure cannot be syntax highlighted due to language or highlighter failure
- **THEN** the system displays escaped plain code for that figure and keeps the rest of the document readable

#### Scenario: Document contains other highlighted code blocks
- **WHEN** one Code Figure falls back to plain rendering
- **THEN** other Code Figures in the same document continue to render with syntax highlighting when supported
