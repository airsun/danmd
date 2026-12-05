## MODIFIED Requirements

### Requirement: Soft Focus surface continuity
The system SHALL present Focus mode as a soft reading surface that remains visually connected to the main Markdown reader in both light and dark resolved themes.

#### Scenario: User opens Diagram Focus
- **WHEN** the user opens Diagram Focus from an embedded Mermaid figure
- **THEN** the Focus layer uses a soft reading-oriented surface rather than a near-black full-screen background

#### Scenario: User opens Table Focus
- **WHEN** the user opens Table Focus from an inline Markdown table
- **THEN** the Focus layer uses the same soft reading-oriented surface family as Diagram Focus

#### Scenario: Focus chrome is visible
- **WHEN** Focus mode displays its top and bottom controls
- **THEN** the controls appear as lightweight reader chrome with low-contrast boundaries rather than dark application toolbars

#### Scenario: Dark theme is resolved
- **WHEN** Focus mode is open and the resolved theme is dark
- **THEN** the Focus layer uses a soft dark reading surface rather than a black stage

### Requirement: Focused object clarity
The system SHALL keep the focused diagram or table visually primary and clearly bounded within the soft Focus surface in both light and dark resolved themes.

#### Scenario: Diagram is focused
- **WHEN** Diagram Focus displays a Mermaid diagram
- **THEN** the diagram remains on a readable object surface with clear separation from the surrounding Focus surface

#### Scenario: Table is focused
- **WHEN** Table Focus displays a Markdown table
- **THEN** the table remains on a readable object surface with visible row, column, and outer boundaries

#### Scenario: Visual hierarchy is established
- **WHEN** Focus mode is open
- **THEN** object boundaries, spacing, and subtle depth distinguish the focused object without relying on harsh black-and-white contrast

#### Scenario: Dark theme focused object
- **WHEN** Focus mode is open and the resolved theme is dark
- **THEN** focused objects use subdued dark-readable surfaces instead of bright white windows

### Requirement: Soft source surface
The system SHALL display source view within the same soft Focus surface language in both light and dark resolved themes.

#### Scenario: User views Mermaid source
- **WHEN** the user opens source view from Diagram Focus
- **THEN** the source content appears on a readable code surface that matches the resolved theme rather than a disconnected panel

#### Scenario: User views table source
- **WHEN** the user opens source view from Table Focus
- **THEN** the source content appears on the same readable code surface as Diagram Focus source view

#### Scenario: Dark theme source view
- **WHEN** source view is open and the resolved theme is dark
- **THEN** the source content remains readable without using a pure black background or harsh white text

### Requirement: Visual regression verification
The system SHALL verify that Focus mode no longer presents as a harsh dark surface while preserving focused-object readability across resolved themes.

#### Scenario: Browser verification checks Focus surface
- **WHEN** browser verification opens Diagram Focus and Table Focus
- **THEN** it verifies that the Focus layer and Focus chrome are not using near-black primary backgrounds in the light resolved theme

#### Scenario: Browser verification checks object readability
- **WHEN** browser verification inspects focused diagrams, focused tables, and source view
- **THEN** it verifies that object/source surfaces remain readable and visually separated from the surrounding Focus surface

#### Scenario: Browser verification captures updated screenshots
- **WHEN** browser verification runs with Focus scenarios
- **THEN** it captures updated desktop and mobile screenshots that include the softened Focus visual treatment

#### Scenario: Browser verification checks dark Focus surface
- **WHEN** browser verification opens Diagram Focus and Table Focus with the dark resolved theme
- **THEN** it verifies that Focus surfaces remain soft, readable, and do not return to a black-stage-with-white-window presentation
