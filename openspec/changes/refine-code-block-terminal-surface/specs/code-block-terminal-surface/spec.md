## ADDED Requirements

### Requirement: Flat terminal inline code surface
The system SHALL present inline Code Figures as flat terminal-like reading panes rather than soft card-like document figures.

#### Scenario: Document contains an inline Code Figure
- **WHEN** the reader displays a non-Mermaid fenced code block
- **THEN** the Code Figure uses a flat terminal-like frame with hard visual edges, minimal or no shadow, and low-radius corners

#### Scenario: Inline Code Figure shows controls
- **WHEN** the reader displays inline code actions
- **THEN** the controls appear as compact command-style actions and not as large pill buttons or a heavy toolbar

#### Scenario: Inline code has long lines
- **WHEN** an inline Code Figure contains long lines
- **THEN** horizontal overflow remains contained inside the terminal surface without page-level horizontal overflow

### Requirement: Terminal Code Focus surface
The system SHALL present Code Focus as a terminal reading pane with clear document context, line coordinates, and bounded command controls.

#### Scenario: User opens Code Focus
- **WHEN** the user activates Focus on a Code Figure
- **THEN** Code Focus presents a terminal-like status area containing document, section, and language context

#### Scenario: Code Focus displays line numbers
- **WHEN** Code Focus displays code lines
- **THEN** line numbers read as stable terminal coordinates with a clear separator between line coordinate and code content

#### Scenario: Code Focus shows actions
- **WHEN** Code Focus displays wrap, density, copy, and close controls
- **THEN** those controls appear as compact command controls and do not resemble IDE toolbars, tabs, panes, or terminal prompts that imply execution

### Requirement: Retro syntax palette
The system SHALL tune syntax colors toward a restrained retro terminal palette while preserving readable contrast in light and dark themes.

#### Scenario: Code block has syntax highlighting in dark theme
- **WHEN** the resolved reader theme is dark
- **THEN** syntax colors remain legible on the terminal surface and avoid harsh neon saturation or near-black loss of detail

#### Scenario: Code block has syntax highlighting in light theme
- **WHEN** the resolved reader theme is light
- **THEN** syntax colors remain legible on the terminal surface and avoid low-contrast washed-out text

### Requirement: Reader behavior preservation
The system SHALL preserve existing code-reading behavior while changing the visual surface.

#### Scenario: User copies code
- **WHEN** the user copies from an inline Code Figure or Code Focus
- **THEN** the system continues to copy the original code text and not highlighted HTML

#### Scenario: User toggles Code Focus modes
- **WHEN** the user changes wrap or density in Code Focus
- **THEN** the system preserves highlighted code, line coordinates, contained overflow, and readable spacing

#### Scenario: User exits Code Focus
- **WHEN** the user exits Code Focus
- **THEN** the system returns to the original Code Figure location or nearest preserved reading position

### Requirement: No terminal emulator behavior
The system SHALL NOT introduce terminal-emulator, IDE, or code-execution behaviors as part of the terminal visual surface.

#### Scenario: Code surface renders
- **WHEN** inline Code Figures or Code Focus render
- **THEN** the UI does not include run, edit, shell prompt, command input, terminal cursor, tabs, split panes, diagnostics, formatting, search, folding, or generated explanation controls

#### Scenario: Code surface uses retro styling
- **WHEN** the terminal-like visual treatment is applied
- **THEN** decorative effects such as animated scanlines, blinking cursors, glitch effects, or strong CRT distortion do not reduce readability
