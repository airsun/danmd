## ADDED Requirements

### Requirement: Visible Reading rail is the drag-to-open target
The reader SHALL keep drag-to-open feedback hidden at rest and SHALL present `Drop to open` across the visible Reading rail when a filesystem file transfer enters that rail.

#### Scenario: Reader is idle
- **WHEN** no filesystem transfer is over the Reading rail
- **THEN** the rail shows Reading and Related without a permanent drop row or button

#### Scenario: Supported file enters the visible rail
- **WHEN** one supported file is dragged over the visible Reading rail
- **THEN** the rail visibly indicates that dropping will open the file

#### Scenario: Rail is hidden
- **WHEN** the Reading rail is hidden in Zen or mobile layout
- **THEN** the hidden rail does not act as an invisible drop target

### Requirement: Duplicate Documents surface is removed
The reader SHALL use Reading and Related as its document navigation surface and SHALL NOT render the top-right Documents entry, Document switcher, or complete Documents catalog.

#### Scenario: Reader shows document navigation
- **WHEN** the reader displays its ordinary document workspace
- **THEN** document switching and closing are available through the Reading rail
- **AND** no parallel Documents icon or switcher is present in the reading bar

### Requirement: A supported dropped file opens immediately
The reader SHALL accept exactly one file whose extension is `.md`, `.markdown`, `.mdown`, `.mkd`, or `.tsx`, read its browser-provided content, and render it immediately through the existing document renderer. When reads overlap, the reader MUST commit only the most recent Reading-rail drop and ignore earlier pending reads.

#### Scenario: User drops a Markdown file
- **WHEN** the user drops one supported Markdown file on the visible Reading rail
- **THEN** its content becomes the active rendered document without changing the server root

#### Scenario: User drops a TSX file
- **WHEN** the user drops one `.tsx` file on the visible Reading rail
- **THEN** its content becomes the active TSX document using the existing TSX rendering path

#### Scenario: A newer drop finishes before an older read
- **WHEN** an earlier dropped file is still being read and a newer supported drop finishes first
- **THEN** the newer file remains active and the earlier pending read is not registered

### Requirement: Dropped documents are session-only Reading entries
The reader SHALL add every successfully dropped file as an independent temporary entry in Reading, keep it switchable during the current page lifetime, and remove its content and entry when it is closed or the page reloads.

#### Scenario: User switches away and returns
- **WHEN** the user opens another document after dropping a supported file and then selects the temporary Reading entry
- **THEN** the dropped content renders again without reading from the server

#### Scenario: User closes a temporary entry
- **WHEN** the user closes a temporary Reading entry
- **THEN** the reader removes the entry and releases its in-memory document

#### Scenario: Page reloads
- **WHEN** the page reloads after a temporary document was opened
- **THEN** the temporary entry is absent and the previous persistent root and reading state remain available

#### Scenario: Same-name files are dropped
- **WHEN** two supported files with the same name are dropped separately in one page lifetime
- **THEN** Reading contains two independent temporary entries

### Requirement: Invalid drops fail in the Reading rail
The reader MUST leave the active document unchanged and show a brief error in the Reading rail when the transfer contains multiple files, an unsupported file extension, or a file that cannot be read. The error SHALL clear after two seconds unless a new file drag clears it sooner.

#### Scenario: Multiple files are dropped
- **WHEN** the user drops more than one file on the visible Reading rail
- **THEN** no file opens and the rail reports that one file is required

#### Scenario: Unsupported file is dropped
- **WHEN** the user drops a file with an unsupported extension on the visible Reading rail
- **THEN** no file opens and the rail reports the supported format boundary

#### Scenario: File read fails
- **WHEN** the browser cannot read the accepted file
- **THEN** no file opens and the rail reports that the file could not be read

#### Scenario: Error feedback expires
- **WHEN** an invalid-drop error has remained visible for two seconds without another file drag
- **THEN** the rail returns to its ordinary Reading and Related presentation

### Requirement: File drops outside the target cannot navigate away
The reader MUST suppress the browser's default file-drop navigation across the danmd page while opening files only when they are dropped on the visible Reading rail.

#### Scenario: File is dropped outside the visible Reading rail
- **WHEN** a filesystem file is dropped elsewhere on the danmd page
- **THEN** the current document remains active and the browser stays on danmd
