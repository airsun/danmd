## ADDED Requirements

### Requirement: Single-page reading workspace
The system SHALL maintain a single-page reading workspace for documents opened through the CLI, skill router, or reader UI.

#### Scenario: User opens a document from the command line
- **WHEN** the user runs `danmd` with a Markdown file path while a service is already running
- **THEN** the system adds or activates that document in the existing reading workspace
- **AND** the existing reader page reflects the new active document without requiring a separate browser page

#### Scenario: User opens a document from the reader
- **WHEN** the user selects a Markdown document from the reader UI
- **THEN** the system makes that document active in the same reading workspace

### Requirement: Persistent Reading List
The system SHALL provide a persistent, deduplicated Reading List representing documents the user is actively reading.

#### Scenario: First document is opened
- **WHEN** a Markdown document is opened and the Reading List is empty
- **THEN** the system adds that document to the Reading List
- **AND** marks it as the active document

#### Scenario: Same document is opened again
- **WHEN** a document already in the Reading List is opened again
- **THEN** the system does not add a duplicate entry
- **AND** activates the existing Reading List entry

#### Scenario: Reading List persists
- **WHEN** the user reloads the reader page or reopens `danmd`
- **THEN** the system restores the Reading List and active document when the referenced files are still available

#### Scenario: Reading List has a bounded shape
- **WHEN** documents are opened repeatedly
- **THEN** the system prevents unbounded Reading List growth through a documented limit or explicit close controls

### Requirement: Reading List switching and close controls
The system SHALL allow the user to switch between and close Reading List entries without stopping the local service.

#### Scenario: User switches active reading entry
- **WHEN** the user selects a document in the Reading List
- **THEN** the system displays that document as the active reading document
- **AND** preserves the Reading List entries without duplication

#### Scenario: User closes a non-active entry
- **WHEN** the user closes a non-active document in the Reading List
- **THEN** the system removes that entry from the Reading List
- **AND** keeps the active document unchanged

#### Scenario: User closes the active entry with other entries remaining
- **WHEN** the user closes the active document and at least one other Reading List entry remains
- **THEN** the system removes the closed entry
- **AND** activates a remaining entry using a predictable adjacent or recent-entry rule

#### Scenario: User closes the final entry
- **WHEN** the user closes the final Reading List entry
- **THEN** the system displays an empty reading workspace state
- **AND** keeps the local service running until the user explicitly stops it

### Requirement: Related Docs suggestions
The system SHALL present Related Docs suggestions derived from the active document without treating those suggestions as Reading List state.

#### Scenario: Active document has same-directory Markdown companions
- **WHEN** the active document is displayed
- **THEN** the system can suggest other Markdown documents from the same directory as Related Docs
- **AND** those suggestions are not added to the Reading List until opened by the user

#### Scenario: Active document belongs to an OpenSpec change
- **WHEN** the active document is an OpenSpec change artifact
- **THEN** the system can suggest companion artifacts from the same change as Related Docs

#### Scenario: Active document belongs to a Vibe run
- **WHEN** the active document is a Vibe run artifact
- **THEN** the system can suggest phase artifacts from the same run as Related Docs

#### Scenario: Related document is already in Reading List
- **WHEN** a related candidate already exists in the Reading List
- **THEN** the system does not display it as a duplicate ordinary suggestion

### Requirement: Reading rail presentation
The system SHALL present Reading List and Related Docs as a compact reading-oriented surface that remains secondary to the document body.

#### Scenario: Desktop reader displays the rail
- **WHEN** the reader is shown on a desktop-width viewport
- **THEN** the system displays a left reading rail with Reading List entries and Related Docs suggestions
- **AND** the Markdown document remains visually primary

#### Scenario: Mobile reader displays the rail
- **WHEN** the reader is shown on a mobile-width viewport
- **THEN** the system provides access to Reading List and Related Docs without causing horizontal overflow or obscuring the document by default

#### Scenario: Entry controls are visible
- **WHEN** a Reading List entry is displayed
- **THEN** the system provides a compact close affordance that is distinct from selecting the document
