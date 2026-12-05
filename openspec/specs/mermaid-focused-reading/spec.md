## Purpose

`mermaid-focused-reading` defines the V1 behavior for `danmd` as a local browser-based Markdown reader that keeps the current document primary while giving Mermaid diagrams a dedicated readable focus mode.

## Requirements

### Requirement: Command-line local reader launch
The system SHALL allow a user to launch the local Markdown reader from the command line with either a Markdown file path or a directory path, using a single reusable local service instance.

#### Scenario: Launch with Markdown file
- **WHEN** the user runs `danmd` with a Markdown file path
- **THEN** the system starts a local browser-based reader with that file selected as the current document

#### Scenario: Launch with directory
- **WHEN** the user runs `danmd` with a directory path
- **THEN** the system starts a local browser-based reader rooted at that directory and selects an initial Markdown document when one is available

#### Scenario: Command returns after launch
- **WHEN** the user runs `danmd` with a file or directory path
- **THEN** the command prints one line containing the current local service address and returns to the command line

#### Scenario: Repeated launch reuses one service
- **WHEN** the user runs `danmd` multiple times with different Markdown files or directories
- **THEN** the system reuses the same local service instance and updates it to the latest requested target

#### Scenario: User stops the service
- **WHEN** the user runs `danmd --stop`
- **THEN** the system stops the running background service when one exists

### Requirement: Current document centered reading
The system SHALL make the current Markdown document the primary visual focus of the reader interface.

#### Scenario: Reader opens a document
- **WHEN** the reader displays a Markdown document
- **THEN** the document content is visually dominant over file navigation, tab controls, server status, and system controls

#### Scenario: Reader shows location context
- **WHEN** the user reads a document
- **THEN** the system displays lightweight current-document context such as document name, current section, or reading progress without creating a heavy application toolbar

### Requirement: Product-like trial entry
The system SHALL provide a mature demo-oriented usage path so MVP testing feels like using a real Markdown reader rather than only running engineering fixtures.

#### Scenario: User starts the demo
- **WHEN** the user runs the product demo command
- **THEN** the system opens a realistic local Markdown workspace suitable for reading and Mermaid-focused inspection

#### Scenario: User reads setup guidance
- **WHEN** the user reads the project documentation
- **THEN** the documentation explains how to try the product demo, open personal Markdown files or directories, and run verification

### Requirement: Secondary document navigation
The system SHALL support switching between local Markdown documents without making document navigation the persistent primary interface.

#### Scenario: User switches document
- **WHEN** the user invokes document switching
- **THEN** the system presents available or recently opened Markdown documents as a transient navigation surface

#### Scenario: User selects another document
- **WHEN** the user selects a document from the switcher
- **THEN** the system closes the switcher and returns to the reading interface with the selected document as current

### Requirement: Low-distraction Mermaid figures
The system SHALL render Markdown fenced `mermaid` code blocks as Mermaid figures in the document reading flow.

#### Scenario: Document contains valid Mermaid block
- **WHEN** the current document contains a valid fenced `mermaid` code block
- **THEN** the system renders that block as a diagram figure embedded in the document

#### Scenario: User reads around a Mermaid figure
- **WHEN** the user scrolls through a document containing a Mermaid figure
- **THEN** the figure remains part of the reading flow and does not show a heavy persistent editing or configuration toolbar

### Requirement: Diagram Focus entry
The system SHALL allow the user to enter a focused diagram-reading state from an embedded Mermaid figure.

#### Scenario: User focuses a Mermaid figure
- **WHEN** the user activates the focus action on an embedded Mermaid figure
- **THEN** the system opens Diagram Focus with that Mermaid diagram as the primary visual object

#### Scenario: Diagram Focus opens with document context
- **WHEN** Diagram Focus opens
- **THEN** the system preserves lightweight context for the source document and source section or figure

### Requirement: Readable-first diagram viewing
The system SHALL prioritize diagram legibility over fitting the entire diagram in Diagram Focus.

#### Scenario: Full diagram remains legible
- **WHEN** Diagram Focus can show the entire diagram while preserving readable text, nodes, and edges
- **THEN** the system displays the full diagram

#### Scenario: Full diagram would be illegible
- **WHEN** fitting the entire diagram would make diagram text, nodes, or edges hard to read
- **THEN** the system displays a clear local view instead of forcing full-diagram fit

#### Scenario: User requests readable view
- **WHEN** the user requests the readable view from Diagram Focus
- **THEN** the system restores a scale intended for reading diagram labels and structure clearly

### Requirement: Whole-diagram context while focused
The system SHALL provide whole-diagram context when Diagram Focus cannot show the full diagram clearly.

#### Scenario: Focus view shows a local region
- **WHEN** Diagram Focus displays only a local region of a larger diagram
- **THEN** the system provides an overview, minimap, or equivalent context that communicates the user's position within the whole diagram

#### Scenario: User requests overview
- **WHEN** the user requests whole-diagram overview from Diagram Focus
- **THEN** the system shows the full diagram as an overview without making illegible overview scale the default reading state

### Requirement: Diagram interaction controls
The system SHALL provide basic controls for inspecting a Mermaid diagram in Diagram Focus.

#### Scenario: User pans or zooms
- **WHEN** the user pans or zooms in Diagram Focus
- **THEN** the system updates the diagram viewport without leaving Diagram Focus

#### Scenario: User views source
- **WHEN** the user requests source view in Diagram Focus
- **THEN** the system displays the Mermaid source for the focused diagram

### Requirement: Return to reading context
The system SHALL return the user from Diagram Focus to the source document near the original Mermaid figure.

#### Scenario: User exits Diagram Focus
- **WHEN** the user exits Diagram Focus
- **THEN** the system restores the source document as current and returns to the original figure location or the nearest preserved reading position

### Requirement: Mermaid render failure isolation
The system SHALL isolate Mermaid render failures to the affected figure.

#### Scenario: Mermaid block fails to render
- **WHEN** a Mermaid block cannot be rendered
- **THEN** the system displays an error state and the Mermaid source for that figure

#### Scenario: Document contains other content
- **WHEN** one Mermaid block fails to render
- **THEN** the rest of the Markdown document remains readable
