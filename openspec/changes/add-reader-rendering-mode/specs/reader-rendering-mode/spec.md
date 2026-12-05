## ADDED Requirements

### Requirement: Reader rendering preference
The system SHALL provide a Reader-level rendering preference with Standard and Deluxe modes.

#### Scenario: Reader starts with default rendering preference
- **WHEN** no stored rendering preference exists for the current reader state
- **THEN** the reader uses Standard rendering mode

#### Scenario: User sees rendering mode
- **WHEN** the user reads a Markdown document
- **THEN** the main reader bar displays a compact rendering mode control showing the current Standard or Deluxe preference

#### Scenario: User changes rendering mode
- **WHEN** the user selects a different rendering mode from the compact rendering mode control
- **THEN** the reader updates the rendering preference for the current document view without reloading the page

#### Scenario: Rendering preference persists
- **WHEN** the user changes rendering mode and later returns to the same stored reader context
- **THEN** the reader restores the stored rendering preference

### Requirement: Standard rendering remains the fast baseline
The system SHALL render the current Markdown document through the Standard rendering path before running any Deluxe enhancement work.

#### Scenario: Document opens in Standard mode
- **WHEN** the reader opens a Markdown document in Standard mode
- **THEN** the document uses existing Markdown, Mermaid, table, and code rendering behavior without loading Deluxe-only renderers

#### Scenario: Document opens with stored Deluxe preference
- **WHEN** the reader opens a Markdown document and the stored rendering preference is Deluxe
- **THEN** the reader first displays the Standard-rendered Markdown document before starting Deluxe enhancements

#### Scenario: Standard rendering remains available
- **WHEN** the user switches from Deluxe mode back to Standard mode
- **THEN** the reader returns to Standard-rendered document surfaces and ignores pending Deluxe enhancement results

### Requirement: Deluxe enhancement lifecycle
The system SHALL run Deluxe rendering as an asynchronous enhancement lifecycle over the current Standard-rendered document.

#### Scenario: Deluxe mode starts enhancement
- **WHEN** the user enables Deluxe mode for a document
- **THEN** the reader starts an enhancement lifecycle for the current document after Standard content is visible

#### Scenario: Reader shows enhancement state
- **WHEN** Deluxe enhancement is planning, running, partially complete, complete, or failed
- **THEN** the reader exposes a compact non-blocking state indicator associated with rendering mode

#### Scenario: User changes document during enhancement
- **WHEN** the active document changes while Deluxe enhancement work is still pending
- **THEN** pending enhancement results from the previous document do not mutate the newly active document

#### Scenario: User changes rendering mode during enhancement
- **WHEN** the user switches back to Standard mode while Deluxe enhancement work is still pending
- **THEN** pending Deluxe enhancement results are cancelled or ignored

### Requirement: Deluxe renderer planning
The system SHALL plan compatible enhancement targets before loading expensive Deluxe renderers.

#### Scenario: Document has no Deluxe-compatible targets
- **WHEN** Deluxe mode is active and the current document contains no blocks compatible with available Deluxe renderers
- **THEN** the reader completes the enhancement lifecycle without loading expensive renderer assets

#### Scenario: Document has explicit D2 target
- **WHEN** Deluxe mode is active and the current document contains an explicit fenced `d2` block
- **THEN** the reader may plan a D2 enhancement target for that block

#### Scenario: Document has ordinary ASCII code block
- **WHEN** Deluxe mode is active and the current document contains an unlabeled or non-D2 ASCII code block
- **THEN** the reader does not automatically treat that block as D2 source

### Requirement: Per-block enhancement fallback
The system SHALL preserve readable Standard output for each block when a Deluxe enhancement cannot be completed.

#### Scenario: Deluxe block enhancement succeeds
- **WHEN** a Deluxe renderer successfully enhances a compatible block
- **THEN** the reader displays the enhanced block while preserving access to the original Standard source or fallback state

#### Scenario: Deluxe block enhancement fails
- **WHEN** a Deluxe renderer fails for a compatible block
- **THEN** the reader keeps the Standard-rendered block readable and marks the enhancement failure locally without replacing the block with an error-only surface

#### Scenario: Deluxe block enhancement times out
- **WHEN** a Deluxe renderer does not complete within the allowed block enhancement time
- **THEN** the reader keeps the Standard-rendered block readable and continues processing other independent enhancement targets when possible

### Requirement: D2 remains an explicit Deluxe renderer
The system SHALL treat D2 as an explicit Deluxe renderer rather than a default replacement for ASCII diagrams.

#### Scenario: Explicit D2 block in Deluxe mode
- **WHEN** Deluxe mode is active and an explicit `d2` block is supported by the installed renderer
- **THEN** the reader may render that block as a D2 diagram through the Deluxe enhancement pipeline

#### Scenario: Explicit D2 block in Standard mode
- **WHEN** Standard mode is active and a document contains an explicit `d2` block
- **THEN** the reader keeps that block in the Standard code-reading path unless a future requirement explicitly enables Standard-mode D2 rendering

#### Scenario: ASCII architecture diagram in Deluxe mode
- **WHEN** Deluxe mode is active and a document contains a plain ASCII architecture diagram without D2 source
- **THEN** the reader preserves it as a Standard code block unless an explicit conversion source or user action supplies D2 semantics

