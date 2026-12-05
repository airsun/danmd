## MODIFIED Requirements

### Requirement: TSX non-execution boundary
The system SHALL NOT execute, transform, bundle, typecheck, or mount TSX source documents in the host reader page.

#### Scenario: TSX source contains component code
- **WHEN** a TSX source document exports a React component
- **THEN** the reader may render the TSX file only inside the sandboxed TSX document surface and not in the host reader page

#### Scenario: TSX source contains side-effect code
- **WHEN** a TSX source document contains module-level side effects such as alerts, timers, network calls, or DOM mutation code
- **THEN** opening the document does not run those side effects in the host reader page

#### Scenario: Rendered TSX document is unavailable
- **WHEN** file-level TSX rendering is unsupported or fails
- **THEN** the source document remains readable as highlighted or escaped source

### Requirement: Whole-file TSX source rendering
The system SHALL route whole `.tsx` files to a rendered TSX document surface, while TSX inside Markdown code fences remains a code-reading surface.

#### Scenario: Reader displays TSX source
- **WHEN** the active document is a TSX source document
- **THEN** the reader displays highlighted TSX source with stable line numbers and the current file identity

#### Scenario: Reader displays file-level TSX document
- **WHEN** the active TSX source document can be rendered
- **THEN** the reader displays the rendered TSX document as the natural document surface without TSX-specific chrome or a source panel below it

#### Scenario: TSX source has long lines
- **WHEN** a TSX source document contains lines wider than the reading column
- **THEN** horizontal overflow remains contained inside the source reading surface and does not create page-level horizontal overflow

#### Scenario: User copies TSX source
- **WHEN** the user activates the source document copy action
- **THEN** the system copies the original TSX source text and not highlighted HTML
