## MODIFIED Requirements

### Requirement: Command-line local reader launch
The system SHALL allow a user to launch the local Markdown reader from the command line with either a Markdown file path or a directory path, using a single reusable local service instance and a single active reading workspace.

#### Scenario: Launch with Markdown file
- **WHEN** the user runs `danmd` with a Markdown file path
- **THEN** the system starts or reuses a local browser-based reader with that file selected as the current document
- **AND** adds or activates that file in the reading workspace

#### Scenario: Launch with directory
- **WHEN** the user runs `danmd` with a directory path
- **THEN** the system starts or reuses a local browser-based reader rooted at that directory and selects an initial Markdown document when one is available

#### Scenario: Command returns after launch
- **WHEN** the user runs `danmd` with a file or directory path
- **THEN** the command prints one line containing the current local service address and returns to the command line

#### Scenario: Repeated launch reuses one service
- **WHEN** the user runs `danmd` multiple times with different Markdown files or directories
- **THEN** the system reuses the same local service instance
- **AND** updates the single reader page and reading workspace to the latest requested target

#### Scenario: Repeated launch with an existing reading document
- **WHEN** the user runs `danmd` for a document already present in the reading workspace
- **THEN** the system activates the existing reading entry rather than creating a duplicate

#### Scenario: User stops the service
- **WHEN** the user runs `danmd --stop`
- **THEN** the system stops the running background service when one exists
