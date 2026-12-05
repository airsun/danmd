## ADDED Requirements

### Requirement: Top-level Reader preference controls
The system SHALL expose whole-reader preferences through compact controls in the main reader bar.

#### Scenario: Reader preferences are visible while reading
- **WHEN** the user reads a Markdown document
- **THEN** the main reader bar displays compact controls for rendering mode and theme preference

#### Scenario: Reader preference controls are compact
- **WHEN** rendering and theme preference controls are visible in the main reader bar
- **THEN** they remain visually subordinate to the document reading surface and do not create a heavy application toolbar

#### Scenario: Theme preference is available without document switcher
- **WHEN** the document switcher is closed
- **THEN** the user can still see and open the theme preference control from the main reader bar

## MODIFIED Requirements

### Requirement: Current document centered reading
The system SHALL make the current Markdown document the primary visual focus of the reader interface while providing quiet orientation signals for document identity, reading position, and whole-reader preferences.

#### Scenario: Reader opens a document
- **WHEN** the reader displays a Markdown document
- **THEN** the document content is visually dominant over file navigation, tab controls, server status, and system controls

#### Scenario: Reader shows document identity
- **WHEN** the user reads a document
- **THEN** the left reading rail and document content provide the current document name or title with visible relative path context sufficient to distinguish repeated filenames

#### Scenario: Reader shows lightweight position
- **WHEN** the user scrolls through a document
- **THEN** the reading bar provides a simple single-line progress signal without presenting current-section text, heading tick marks, progress digits inside the open-docs control, or a full outline by default

#### Scenario: Reading bar is constrained to content column
- **WHEN** the reading bar is visible alongside the left reading rail
- **THEN** the reading bar is visually constrained to the reader column and does not overlay the reading rail

#### Scenario: Reader exposes compact whole-reader preferences
- **WHEN** the user reads normally with the document switcher closed
- **THEN** the reading bar may display compact theme and rendering preference controls, but does not display outline controls, hoverable document identity controls, or document-management controls beyond the compact document switcher entry

