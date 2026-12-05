# soft-focus-surface Specification

## Purpose
TBD - created by archiving change soften-focus-visual-surface. Update Purpose after archive.
## Requirements
### Requirement: Soft Focus surface continuity
The system SHALL present Focus mode as a soft reading surface that remains visually connected to the main Markdown reader.

#### Scenario: User opens Diagram Focus
- **WHEN** the user opens Diagram Focus from an embedded Mermaid figure
- **THEN** the Focus layer uses a soft reading-oriented surface rather than a near-black full-screen background

#### Scenario: User opens Table Focus
- **WHEN** the user opens Table Focus from an inline Markdown table
- **THEN** the Focus layer uses the same soft reading-oriented surface family as Diagram Focus

#### Scenario: Focus chrome is visible
- **WHEN** Focus mode displays its top and bottom controls
- **THEN** the controls appear as lightweight reader chrome with low-contrast boundaries rather than dark application toolbars

### Requirement: Focused object clarity
The system SHALL keep the focused diagram or table visually primary and clearly bounded within the soft Focus surface.

#### Scenario: Diagram is focused
- **WHEN** Diagram Focus displays a Mermaid diagram
- **THEN** the diagram remains on a readable light object surface with clear separation from the surrounding Focus surface

#### Scenario: Table is focused
- **WHEN** Table Focus displays a Markdown table
- **THEN** the table remains on a readable light object surface with visible row, column, and outer boundaries

#### Scenario: Visual hierarchy is established
- **WHEN** Focus mode is open
- **THEN** object boundaries, spacing, and subtle depth distinguish the focused object without relying on harsh black-and-white contrast

### Requirement: Soft source surface
The system SHALL display source view within the same soft Focus surface language.

#### Scenario: User views Mermaid source
- **WHEN** the user opens source view from Diagram Focus
- **THEN** the source content appears on a light readable code surface rather than a dark panel

#### Scenario: User views table source
- **WHEN** the user opens source view from Table Focus
- **THEN** the source content appears on the same light readable code surface as Diagram Focus source view

### Requirement: Focus interactions preserved
The system SHALL preserve existing Diagram Focus and Table Focus interactions while changing the visual surface.

#### Scenario: Diagram Focus controls remain available
- **WHEN** the user opens Diagram Focus after the visual surface change
- **THEN** readable view, zoom controls, overview, source view, and close behavior remain available

#### Scenario: Table Focus controls remain available
- **WHEN** the user opens Table Focus after the visual surface change
- **THEN** sticky header, sticky first column, active cell highlighting, density controls, source view, copy action, and close behavior remain available

#### Scenario: User exits Focus mode
- **WHEN** the user exits Diagram Focus or Table Focus
- **THEN** the system returns to the original reading context as before

### Requirement: Visual regression verification
The system SHALL verify that Focus mode no longer presents as a harsh dark surface while preserving focused-object readability.

#### Scenario: Browser verification checks Focus surface
- **WHEN** browser verification opens Diagram Focus and Table Focus
- **THEN** it verifies that the Focus layer and Focus chrome are not using near-black primary backgrounds

#### Scenario: Browser verification checks object readability
- **WHEN** browser verification inspects focused diagrams, focused tables, and source view
- **THEN** it verifies that object/source surfaces remain readable and visually separated from the surrounding Focus surface

#### Scenario: Browser verification captures updated screenshots
- **WHEN** browser verification runs with Focus scenarios
- **THEN** it captures updated desktop and mobile screenshots that include the softened Focus visual treatment

