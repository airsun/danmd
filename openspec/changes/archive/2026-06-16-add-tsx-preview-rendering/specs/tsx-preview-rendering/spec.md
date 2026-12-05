## ADDED Requirements

### Requirement: File-level TSX rendered document surface
The system SHALL render supported `.tsx` files as visible TSX documents in the natural reader content slot.

#### Scenario: TSX file has default component export
- **WHEN** the active source document is a `.tsx` file that exports a default React component
- **THEN** the reader displays a rendered TSX document from that component

#### Scenario: TSX file has named component export
- **WHEN** the active source document is a `.tsx` file with a named exported component and no default export
- **THEN** the reader attempts to render a TSX document from a suitable named component export

#### Scenario: No TSX-specific chrome
- **WHEN** a rendered TSX document is shown
- **THEN** the reader does not show a TSX-specific outer frame, TSX document chrome, or a TSX source panel below the rendered document

### Requirement: Sandboxed TSX file execution
The system SHALL execute file-level TSX render code only inside a sandboxed iframe.

#### Scenario: Render code mutates globals
- **WHEN** file-level TSX render code writes to `window` during render setup
- **THEN** the mutation is confined to the render iframe and does not appear on the reader window

#### Scenario: TSX file is rendered
- **WHEN** the reader displays a rendered TSX document
- **THEN** the render iframe uses sandboxing that prevents direct mutation of the host reader DOM

### Requirement: File-level TSX runtime loading
The system SHALL load TSX render runtime assets only when a `.tsx` file needs rendering.

#### Scenario: Reader opens Markdown document
- **WHEN** the active document is Markdown
- **THEN** TSX render runtime assets are not loaded

#### Scenario: Reader opens TSX source document
- **WHEN** the active document is a TSX source document
- **THEN** the reader may load the runtime assets needed to transform and render the TSX document

#### Scenario: Markdown contains TSX code fence
- **WHEN** the active document is Markdown with a fenced `tsx` code block
- **THEN** the fenced block remains a code-reading surface and does not trigger file-level TSX document rendering

### Requirement: TSX render fallback
The system SHALL show render failures in the natural TSX document surface when a rendered TSX document cannot be produced.

#### Scenario: TSX transform fails
- **WHEN** TSX source cannot be transformed into a rendered document
- **THEN** the reader shows a local render error in the TSX document surface

#### Scenario: No renderable export exists
- **WHEN** a TSX source document has no supported component export
- **THEN** the reader shows a local render unavailable state in the TSX document surface

### Requirement: TSX render scope boundary
The system SHALL NOT resolve arbitrary project import graphs, start a dev server, perform typechecking, edit source files, or provide HMR as part of file-level TSX rendering.

#### Scenario: TSX imports local project modules
- **WHEN** file-level TSX source imports unsupported local project modules
- **THEN** rendering fails locally or remains unavailable without exposing editing, bundler, or source panels by default

#### Scenario: User opens TSX file
- **WHEN** the TSX document surface renders
- **THEN** the reader does not expose editing, HMR, typechecking, diagnostics, or bundler controls
