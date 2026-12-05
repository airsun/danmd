## ADDED Requirements

### Requirement: Host-aware skill handoff
The system SHALL let the `danmd-open-docs` skill start or retarget the reader without forcing an operating-system browser launch.

#### Scenario: Skill opens a selected document
- **WHEN** the skill router resolves a Markdown document target
- **THEN** it invokes `danmd` with browser opening suppressed by default
- **AND** the command output still exposes the service URL for the host to display or navigate.

#### Scenario: Caller requests platform browser opening
- **WHEN** the skill router is called with an explicit open option
- **THEN** it allows `danmd` to use its platform browser open behavior

### Requirement: Stable generated docsets
The system SHALL use stable generated docset directories for repeated multi-document selections.

#### Scenario: Same project and same selected documents are opened again
- **WHEN** the skill router selects the same set of multiple Markdown documents for the same project
- **THEN** it writes the aggregate document to the same generated docset directory
- **AND** repeated opens can reuse the same browser storage scope.

#### Scenario: Selected document set changes
- **WHEN** the skill router selects a different group of Markdown documents
- **THEN** it writes the aggregate document to a different generated docset directory.
