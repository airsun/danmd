## ADDED Requirements

### Requirement: Reader theme preference modes
The system SHALL support a reader theme preference with `System`, `Light`, and `Dark` modes.

#### Scenario: New reader root starts with system preference
- **WHEN** the reader opens a root that has no stored theme preference
- **THEN** the system uses `System` as the active theme preference

#### Scenario: User selects light preference
- **WHEN** the user selects `Light` in the appearance controls
- **THEN** the reader resolves and applies the light theme regardless of system appearance

#### Scenario: User selects dark preference
- **WHEN** the user selects `Dark` in the appearance controls
- **THEN** the reader resolves and applies the dark theme regardless of system appearance

#### Scenario: User selects system preference
- **WHEN** the user selects `System` in the appearance controls
- **THEN** the reader resolves its theme from the current browser or operating system appearance

### Requirement: System theme response
The system SHALL respond to browser or operating system appearance changes while the theme preference is `System`.

#### Scenario: System changes to dark
- **WHEN** the theme preference is `System` and the system appearance changes to dark
- **THEN** the reader applies the dark theme without requiring a page reload

#### Scenario: System changes to light
- **WHEN** the theme preference is `System` and the system appearance changes to light
- **THEN** the reader applies the light theme without requiring a page reload

#### Scenario: Explicit preference ignores system change
- **WHEN** the theme preference is `Light` or `Dark` and the system appearance changes
- **THEN** the reader keeps the explicitly selected resolved theme

### Requirement: Theme preference persistence
The system SHALL persist the user's theme preference per opened root.

#### Scenario: Preference is saved
- **WHEN** the user changes the theme preference
- **THEN** the system stores the selected preference with the current root reader state

#### Scenario: Reader reloads same root
- **WHEN** the reader opens the same root again
- **THEN** the system restores the stored theme preference for that root

#### Scenario: Reader opens different root
- **WHEN** the reader opens a different root without a stored theme preference
- **THEN** the system uses the default `System` preference for that root

### Requirement: Transient appearance controls
The system SHALL expose theme selection through the transient document switcher rather than a persistent reading toolbar.

#### Scenario: User opens document switcher
- **WHEN** the document switcher is open
- **THEN** it displays an Appearance control with `System`, `Light`, and `Dark` options

#### Scenario: User is reading normally
- **WHEN** the document switcher is closed
- **THEN** theme controls are not shown as persistent controls in the main reading bar

#### Scenario: Current preference is displayed
- **WHEN** the document switcher displays the Appearance control
- **THEN** the currently selected theme preference is visually indicated

### Requirement: Whole-reader theme application
The system SHALL apply the resolved theme across normal reading, document switching, inline objects, Focus surfaces, and source views.

#### Scenario: Light theme is resolved
- **WHEN** the resolved theme is light
- **THEN** the reader uses light color tokens across the page, switcher, figures, tables, Focus surfaces, and source views

#### Scenario: Dark theme is resolved
- **WHEN** the resolved theme is dark
- **THEN** the reader uses dark color tokens across the page, switcher, figures, tables, Focus surfaces, and source views

#### Scenario: Theme changes while Focus is open
- **WHEN** the resolved theme changes while Diagram Focus or Table Focus is open
- **THEN** the visible Focus surface updates to the new resolved theme without leaving Focus

### Requirement: Theme-aware Mermaid rendering
The system SHALL render Mermaid diagrams using a theme appropriate to the current resolved reader theme.

#### Scenario: Reader resolves light theme
- **WHEN** the reader resolves the light theme
- **THEN** Mermaid diagrams are rendered with a light-compatible Mermaid theme

#### Scenario: Reader resolves dark theme
- **WHEN** the reader resolves the dark theme
- **THEN** Mermaid diagrams are rendered with a dark-compatible Mermaid theme

#### Scenario: Theme changes after diagrams render
- **WHEN** the resolved theme changes after Mermaid diagrams have already rendered
- **THEN** the system rerenders visible Mermaid diagrams so their colors match the new resolved theme
