## ADDED Requirements

### Requirement: Compact reader preference access
The system SHALL expose low-frequency reader preferences through compact controls inside the transient document switcher rather than persistent reading-bar controls or expanded switcher sections.

#### Scenario: Theme preference is available in switcher header
- **WHEN** the user opens the document switcher
- **THEN** the switcher header displays a compact theme preference control showing the current preference

#### Scenario: Theme preference menu opens on demand
- **WHEN** the user activates the compact theme preference control
- **THEN** the system displays `System`, `Light`, and `Dark` theme options without reserving a fixed Appearance section in the switcher body

#### Scenario: User changes theme preference
- **WHEN** the user selects a theme option from the compact menu
- **THEN** the reader applies the selected theme preference and keeps the user in the document switcher

#### Scenario: User is reading normally
- **WHEN** the document switcher is closed
- **THEN** theme controls are not shown as persistent controls in the main reading bar

## MODIFIED Requirements

### Requirement: Current document centered reading
The system SHALL make the current Markdown document the primary visual focus of the reader interface while providing quiet orientation signals for document identity and reading position.

#### Scenario: Reader opens a document
- **WHEN** the reader displays a Markdown document
- **THEN** the document content is visually dominant over file navigation, tab controls, server status, and system controls

#### Scenario: Reader shows document identity
- **WHEN** the user reads a document
- **THEN** the reader-column bar, left reading rail, and document content provide the current document name or title with visible relative path context sufficient to distinguish repeated filenames

#### Scenario: Reader shows lightweight position
- **WHEN** the user scrolls through a document
- **THEN** the reading bar provides a simple single-line progress signal without presenting current-section text, heading tick marks, progress digits inside the open-docs control, or a full outline by default

#### Scenario: Reading bar is constrained to content column
- **WHEN** the reading bar is visible alongside the left reading rail
- **THEN** the reading bar is visually constrained to the reader column and does not overlay the reading rail

#### Scenario: Reading rail aligns with content
- **WHEN** the left reading rail is visible beside the reader column
- **THEN** the rail's document list starts on the same horizontal baseline as the Markdown content rather than above the reading surface

#### Scenario: Wide object scrolls beneath sticky reading bar
- **WHEN** a wide reading object such as a table scrolls underneath the sticky reading bar
- **THEN** the reading bar provides an opaque overlap surface with bottom breathing room so object borders and header cells do not visually crowd the document identity or progress line

#### Scenario: User closes every open document
- **WHEN** the user closes the final document from the Reading list
- **THEN** the reading bar shows an explicit empty identity rather than the launch target, stored active document, or last opened file path
- **AND** the document switcher reports zero open documents with no current document selected

#### Scenario: Reader avoids persistent preference controls
- **WHEN** the user reads normally with the document switcher closed
- **THEN** the reading bar does not display persistent theme controls, outline controls, hoverable document identity controls, or document-management controls beyond the compact document switcher entry

### Requirement: Secondary document navigation
The system SHALL support switching between local Markdown documents without making document navigation the persistent primary interface.

#### Scenario: User switches document
- **WHEN** the user invokes document switching
- **THEN** the system presents available or recently opened Markdown documents as a compact transient popover anchored near the reading bar controls

#### Scenario: User sees open document count
- **WHEN** one or more documents are open in the current reader instance
- **THEN** the reading bar exposes the number of open documents as a compact signal associated with document switching

#### Scenario: User identifies open documents
- **WHEN** the document switcher displays opened documents
- **THEN** each opened document is identifiable by filename or title and relative path context

#### Scenario: Current document is emphasized in switcher
- **WHEN** the document switcher is open
- **THEN** the currently selected document is visually emphasized over other open or available documents

#### Scenario: User selects another document
- **WHEN** the user selects a document from the switcher
- **THEN** the system closes the switcher and returns to the reading interface with the selected document as current

#### Scenario: User clicks outside switcher
- **WHEN** the document switcher popover is open and the user clicks outside the popover and reading bar controls
- **THEN** the system closes the switcher and returns to the reading interface without changing the current document

### Requirement: Explicit file launch priority
The system SHALL honor an explicitly opened Markdown file over stored active document state for the same root.

#### Scenario: File launch has stored active document
- **WHEN** the user launches `danmd` with a Markdown file path and local reader state already stores another active document for that file's directory
- **THEN** the reader opens the explicitly requested Markdown file

#### Scenario: File launch parent directory cannot be scanned
- **WHEN** the user launches `danmd` with a Markdown file path and the file's parent directory denies directory scanning
- **THEN** the reader still opens the explicitly requested Markdown file
- **AND** the available document list contains that requested file without requiring sibling discovery

#### Scenario: Directory launch has stored active document
- **WHEN** the user launches `danmd` with a directory path and local reader state stores a valid active document for that directory
- **THEN** the reader may restore the stored active document
