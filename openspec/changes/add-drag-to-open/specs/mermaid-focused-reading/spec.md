## MODIFIED Requirements

### Requirement: Secondary document navigation
The system SHALL support switching between local Markdown documents through Reading and Related without making document navigation the persistent primary interface or exposing a parallel complete-document catalog.

#### Scenario: User selects a Reading document
- **WHEN** the user selects another document already present in Reading
- **THEN** the selected document becomes current in the existing reading interface

#### Scenario: User selects a Related document
- **WHEN** the user selects a contextual document from Related
- **THEN** the selected document becomes current and joins Reading

#### Scenario: Reader shows navigation controls
- **WHEN** the user reads normally
- **THEN** the Reading rail provides document navigation
- **AND** the reading bar does not expose a separate Documents icon or switcher
