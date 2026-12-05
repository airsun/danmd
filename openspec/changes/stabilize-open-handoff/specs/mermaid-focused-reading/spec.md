## MODIFIED Requirements

### Requirement: Command-line local reader launch
The system SHALL allow a user to launch the local Markdown reader from the command line with either a Markdown file path or a directory path, using a single reusable local service instance.

#### Scenario: Launch with Markdown file
- **WHEN** the user runs `danmd` with a Markdown file path and no live service exists
- **THEN** the system starts a local browser-based reader with that file selected as the current document
- **AND** opens the browser unless `--no-open` is supplied

#### Scenario: Launch with directory
- **WHEN** the user runs `danmd` with a directory path and no live service exists
- **THEN** the system starts a local browser-based reader rooted at that directory and selects an initial Markdown document when one is available
- **AND** opens the browser unless `--no-open` is supplied

#### Scenario: Command returns after launch
- **WHEN** the user runs `danmd` with a file or directory path
- **THEN** the command prints one line containing the current local service address and returns to the command line

#### Scenario: Repeated launch reuses one service
- **WHEN** the user runs `danmd` multiple times with different Markdown files or directories while a service is already running
- **THEN** the system reuses the same local service instance and updates it to the latest requested target
- **AND** does not invoke the platform browser open command by default

#### Scenario: User explicitly requests browser opening
- **WHEN** the user runs `danmd` with `--open` while a service is already running
- **THEN** the system updates the existing local service instance
- **AND** invokes the platform browser open command for the current service URL

#### Scenario: User explicitly suppresses browser opening
- **WHEN** the user runs `danmd` with `--no-open`
- **THEN** the system starts or retargets the local reader without invoking the platform browser open command

#### Scenario: User stops the service
- **WHEN** the user runs `danmd --stop`
- **THEN** the system stops the running background service when one exists
